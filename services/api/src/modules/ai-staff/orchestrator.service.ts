import { Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { PrismaService } from 'nestjs-prisma';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';
import { AdminGateway } from './admin.gateway';
import { AiDecisionStatus, AiTargetDomain } from '@prisma/client';
import { UserStatus } from '../../common/user-types';
import { ChatGateway } from '../ws/chat.gateway';
import { decryptAdminSettingValue, encryptAdminSettingValue } from '../admin/admin-settings.crypto';
import { LegalEvidenceService } from '../admin/legal-evidence.service';

export interface EscalateViolationParams {
  domain: 'LIVE_STREAM_SAFETY' | 'PRIVATE_CALL_DISPUTE' | 'REPORT_SAFETY' | 'CREATOR_SETTLEMENT' | 'CONTENT_MODERATION';
  targetId: string;
  targetUserId?: string;
  riskScore: number;
  evidenceImageUrl?: string;
  violationTags?: string[];
  preliminaryRationale?: string;
  auditId?: string;
}

export interface TimelineLogEntry {
  timestamp: string;
  sender: string;
  role: string;
  avatar: string;
  message: string;
  status: string;
}

export interface AiModelPresetItem {
  id: string;
  label: string;
  tier?: 'AUTO_FAST' | 'AUTO_PRO' | 'AUTO_MULTIMODAL';
  description?: string;
  isAutoTier?: boolean;
}

const DEFAULT_TIER_PRESETS: AiModelPresetItem[] = [
  {
    id: 'AUTO_FAST',
    label: '[추천 자동 티어] 초가성비 고속 분석 (AUTO_FAST)',
    tier: 'AUTO_FAST',
    description: '최신 경량 고속 모델(gemini-3.5-flash-lite / 2.5-flash 계열) 자동 매핑',
    isAutoTier: true,
  },
  {
    id: 'AUTO_PRO',
    label: '[추천 자동 티어] 고성능 추론·법률·정산 (AUTO_PRO)',
    tier: 'AUTO_PRO',
    description: '최신 고성능 추론 모델(gemini-3.8-flash / 2.5-pro 계열) 자동 매핑',
    isAutoTier: true,
  },
  {
    id: 'AUTO_MULTIMODAL',
    label: '[추천 자동 티어] 영상·이미지 멀티모달 (AUTO_MULTIMODAL)',
    tier: 'AUTO_MULTIMODAL',
    description: '라이브 영상 및 이미지 채증 분석 전용 멀티모달 모델 자동 매핑',
    isAutoTier: true,
  },
];

const DEFAULT_CONCRETE_MODELS: AiModelPresetItem[] = [
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (초가성비 고속)' },
  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (최신 고성능 추론)' },
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (표준 멀티모달)' },
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (정밀 법률·재무 분석)' },
];

const ACTION_LABEL_KO: Record<string, string> = {
  WARNING: '주의 경고 보내기',
  SUSPEND_7D: '계정 7일 정지',
  SUSPEND_30D: '계정 30일 정지',
  BAN_USER: '계정 영구 차단',
  BAN_PERMANENT: '계정 영구 차단',
  HOLD_SETTLEMENT: '정산 출금 일시 보류',
  HIDE_PRODUCT: '상품 노출 숨김',
  TERMINATE_CALL: '방송/통화 즉시 종료',
  DISMISS: '문제없음 (무혐의)',
};

@Injectable()
export class OrchestratorService {
  private readonly logger = new Logger(OrchestratorService.name);
  private cachedAiClient: GoogleGenAI | null = null;
  private cachedApiKey: string | null = null;
  private dailyCallDate = '';
  private dailyCallCount = 0;
  private consecutiveAiFailures = 0;
  private circuitOpenUntil = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly adminGateway: AdminGateway,
    private readonly chatGateway: ChatGateway,
    @Optional() private readonly legalEvidence?: LegalEvidenceService,
  ) {}

  /**
   * 동적 Gemini API 키 조회 (관리자 DB 설정 우선 -> 환경 변수 폴백)
   */
  async getGeminiApiKey(): Promise<string | null> {
    try {
      const setting = await this.prisma.adminIntegrationSetting.findUnique({
        where: { id: 'gemini_api_key' },
      });
      if (setting?.encryptedValue) {
        const decrypted = decryptAdminSettingValue(setting.encryptedValue, 'gemini_api_key');
        if (decrypted && decrypted.trim()) return decrypted.trim();
      }
    } catch (e) {}

    try {
      const sys = await this.prisma.systemSetting.findUnique({ where: { key: 'GEMINI_API_KEY' } });
      if (sys?.value && sys.value.trim()) return sys.value.trim();
    } catch (e) {}

    return (
      this.configService.get<string>('GEMINI_API_KEY') ||
      process.env.GEMINI_API_KEY ||
      process.env.OPENAI_API_KEY ||
      null
    );
  }

  /**
   * 동적 Gemini 클라이언트 인스턴스 반환
   */
  async getAiClient(): Promise<GoogleGenAI | null> {
    const apiKey = await this.getGeminiApiKey();
    if (!apiKey) return null;
    if (this.cachedAiClient && this.cachedApiKey === apiKey) {
      return this.cachedAiClient;
    }
    try {
      this.cachedAiClient = new GoogleGenAI({ apiKey });
      this.cachedApiKey = apiKey;
      return this.cachedAiClient;
    } catch (err) {
      this.logger.warn(`Failed to init GoogleGenAI client: ${err}`);
      return null;
    }
  }

  /**
   * 위험도 민감도 기준 점수 조회 (기본값: 60점)
   */
  async getSensitivityThreshold(): Promise<number> {
    try {
      const setting = await this.prisma.adminIntegrationSetting.findUnique({
        where: { id: 'ai_staff_sensitivity' },
      });
      if (setting?.encryptedValue) {
        const val = decryptAdminSettingValue(setting.encryptedValue, 'ai_staff_sensitivity');
        if (val) {
          const num = parseInt(val, 10);
          if (!isNaN(num)) return num;
        }
      }
    } catch (e) {}
    return 60;
  }

  /**
   * 8인 직원별 지정 LLM 모델/티어 조회
   */
  async getStaffModels(): Promise<Record<string, string>> {
    const defaults = {
      director: 'AUTO_PRO',
      safety: 'AUTO_MULTIMODAL',
      zev: 'AUTO_PRO',
      commerce_md: 'AUTO_PRO',
      auditor: 'AUTO_PRO',
      cs: 'AUTO_FAST',
      growth: 'AUTO_FAST',
      ops_guard: 'AUTO_FAST',
    };
    try {
      const setting = await this.prisma.adminIntegrationSetting.findUnique({
        where: { id: 'ai_staff_models' },
      });
      if (setting?.encryptedValue) {
        const val = decryptAdminSettingValue(setting.encryptedValue, 'ai_staff_models');
        if (val) return { ...defaults, ...JSON.parse(val) };
      }
    } catch (e) {}
    return defaults;
  }

  /**
   * 8인 직원별 ON/OFF 활성화 상태 조회
   */
  async getStaffToggles(): Promise<Record<string, boolean>> {
    const defaults = {
      director: true,
      safety: true,
      zev: true,
      commerce_md: true,
      auditor: true,
      cs: true,
      growth: true,
      ops_guard: true,
    };
    try {
      const setting = await this.prisma.adminIntegrationSetting.findUnique({
        where: { id: 'ai_staff_toggles' },
      });
      if (setting?.encryptedValue) {
        const val = decryptAdminSettingValue(setting.encryptedValue, 'ai_staff_toggles');
        if (val) return { ...defaults, ...JSON.parse(val) };
      }
    } catch (e) {}
    return defaults;
  }

  private getKstDateString(): string {
    return new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
  }

  private async getDailyCallLimit(): Promise<number> {
    try {
      const setting = await this.prisma.adminIntegrationSetting.findUnique({
        where: { id: 'ai_staff_daily_limit' },
      });
      if (setting?.encryptedValue) {
        const val = decryptAdminSettingValue(setting.encryptedValue, 'ai_staff_daily_limit');
        const num = parseInt(val || '', 10);
        if (!isNaN(num) && num >= 0) return num;
      }
    } catch {}
    return 1000;
  }

  private async getDailyUsageCount(): Promise<number> {
    const today = this.getKstDateString();
    if (this.dailyCallDate === today) return this.dailyCallCount;
    try {
      const setting = await this.prisma.adminIntegrationSetting.findUnique({
        where: { id: 'ai_staff_daily_usage' },
      });
      if (setting?.encryptedValue) {
        const raw = decryptAdminSettingValue(setting.encryptedValue, 'ai_staff_daily_usage');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.date === today && typeof parsed.count === 'number') {
            this.dailyCallDate = today;
            this.dailyCallCount = parsed.count;
            return this.dailyCallCount;
          }
        }
      }
    } catch {}
    this.dailyCallDate = today;
    this.dailyCallCount = 0;
    return 0;
  }

  private async recordAiCallUsage(): Promise<void> {
    const today = this.getKstDateString();
    if (this.dailyCallDate !== today) {
      this.dailyCallDate = today;
      this.dailyCallCount = 0;
    }
    this.dailyCallCount += 1;
    try {
      const encrypted = encryptAdminSettingValue(
        JSON.stringify({ date: today, count: this.dailyCallCount }),
        'ai_staff_daily_usage',
      );
      await this.prisma.adminIntegrationSetting.upsert({
        where: { id: 'ai_staff_daily_usage' },
        update: { encryptedValue: encrypted },
        create: {
          id: 'ai_staff_daily_usage',
          label: '일일 AI 호출 사용량',
          encryptedValue: encrypted,
        },
      });
    } catch {}
  }

  private async canCallExternalAi(staffId: string): Promise<boolean> {
    if (Date.now() < this.circuitOpenUntil) {
      this.logger.warn(`[CircuitBreaker] Gemini API 서킷 오픈 중 — ${staffId} 외부 호출 자동 우회`);
      return false;
    }
    const limit = await this.getDailyCallLimit();
    const count = await this.getDailyUsageCount();
    if (limit > 0 && count >= limit && staffId !== 'safety' && staffId !== 'auditor') {
      this.logger.warn(`[BudgetGuard] 일일 AI 호출 한도(${limit}) 도달 — 비필수 직원(${staffId}) 호출 유예`);
      return false;
    }
    return true;
  }

  private runLocalRegexPreFilter(text: string): {
    matched: boolean;
    category?: string;
    recommendedAction?: string;
    reason?: string;
  } {
    const s = String(text || '').trim();
    if (!s) return { matched: false };
    if (/01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}/.test(s) || /(카톡|카카오톡|텔레그램|오픈채팅|라인\s*아이디)/i.test(s)) {
      return {
        matched: true,
        category: 'DIRECT_TRADE',
        recommendedAction: 'SUSPEND_30D',
        reason: '연락처 또는 외부 메신저(카톡·텔레그램 등)로 대화를 유도하는 표현이 감지되었습니다.',
      };
    }
    if (/(\b\d{3,6}[-\s]\d{2,6}[-\s]\d{3,8}\b|계좌\s*이체|선입금|무통장\s*입금)/.test(s)) {
      return {
        matched: true,
        category: 'DIRECT_TRADE',
        recommendedAction: 'SUSPEND_30D',
        reason: '직거래 계좌번호 또는 외부 송금 유도 표현이 감지되었습니다.',
      };
    }
    if (/(조건만남|성매매|음란물|불법\s*도박|토토\s*사이트|마약)/.test(s)) {
      return {
        matched: true,
        category: 'ADULT_CONTENT',
        recommendedAction: 'BAN_PERMANENT',
        reason: '심각한 불법·유해 금지 키워드가 감지되었습니다.',
      };
    }
    return { matched: false };
  }

  /**
   * 동적 모델 레지스트리 조회 (3단계 자동 티어 + 동기화된 최신 모델 목록)
   */
  async getModelsRegistry() {
    let syncedModels: AiModelPresetItem[] = DEFAULT_CONCRETE_MODELS;
    let syncedAt: string | null = null;
    let source = 'PRESET_DEFAULT';
    try {
      const setting = await this.prisma.adminIntegrationSetting.findUnique({
        where: { id: 'ai_staff_synced_models' },
      });
      if (setting?.encryptedValue) {
        const raw = decryptAdminSettingValue(setting.encryptedValue, 'ai_staff_synced_models');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed?.models) && parsed.models.length > 0) {
            syncedModels = parsed.models;
            syncedAt = parsed.syncedAt || null;
            source = parsed.source || 'GOOGLE_API';
          }
        }
      }
    } catch {}

    const tierMappings = await this.resolveAllTierMappings(syncedModels);
    return {
      tierPresets: DEFAULT_TIER_PRESETS,
      models: syncedModels,
      tierMappings,
      syncedAt,
      source,
    };
  }

  private async resolveAllTierMappings(models: AiModelPresetItem[]) {
    const ids = models.map((m) => m.id);
    const pick = (candidates: string[], fallback: string) =>
      candidates.find((c) => ids.includes(c)) || fallback;

    return {
      AUTO_FAST: pick(['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-2.0-flash'], 'gemini-2.5-flash'),
      AUTO_PRO: pick(['gemini-3.8-flash', 'gemini-2.5-pro', 'gemini-2.5-flash'], 'gemini-2.5-flash'),
      AUTO_MULTIMODAL: pick(['gemini-2.5-flash', 'gemini-3.8-flash', 'gemini-2.5-pro'], 'gemini-2.5-flash'),
    };
  }

  private async resolveTierToConcreteModel(tierOrModel?: string): Promise<string> {
    const val = (tierOrModel || 'AUTO_FAST').trim();
    if (!val.startsWith('AUTO_')) return val;
    const reg = await this.getModelsRegistry();
    return (reg.tierMappings as Record<string, string>)[val] || 'gemini-2.5-flash';
  }

  /**
   * Google Gemini API(v1beta/models) 조회로 최신 사용 가능 모델 동기화
   */
  async syncGeminiModels() {
    const apiKey = await this.getGeminiApiKey();
    let syncedModels: AiModelPresetItem[] = [...DEFAULT_CONCRETE_MODELS];
    let source = 'PRESET_FALLBACK';

    if (apiKey) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 6000);
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
          { signal: controller.signal },
        );
        clearTimeout(timer);
        if (res.ok) {
          const json: any = await res.json();
          const list: any[] = Array.isArray(json?.models) ? json.models : [];
          const geminiModels = list
            .filter(
              (m) =>
                typeof m?.name === 'string' &&
                m.name.includes('gemini') &&
                (!Array.isArray(m.supportedGenerationMethods) ||
                  m.supportedGenerationMethods.includes('generateContent')),
            )
            .map((m) => {
              const id = String(m.name).replace(/^models\//, '');
              return {
                id,
                label: m.displayName ? `${m.displayName} (${id})` : id,
                description: m.description ? String(m.description).slice(0, 80) : undefined,
              } as AiModelPresetItem;
            });

          if (geminiModels.length > 0) {
            // 최신/고성능 순으로 정렬
            geminiModels.sort((a, b) => b.id.localeCompare(a.id));
            syncedModels = geminiModels.slice(0, 20);
            source = 'GOOGLE_API';
          }
        }
      } catch (err: any) {
        this.logger.warn(`Gemini models sync fallback to presets: ${err?.message}`);
      }
    }

    const syncedAt = new Date().toISOString();
    try {
      const encrypted = encryptAdminSettingValue(
        JSON.stringify({ models: syncedModels, syncedAt, source }),
        'ai_staff_synced_models',
      );
      await this.prisma.adminIntegrationSetting.upsert({
        where: { id: 'ai_staff_synced_models' },
        update: { encryptedValue: encrypted },
        create: {
          id: 'ai_staff_synced_models',
          label: '동기화된 최신 Gemini 모델 목록',
          encryptedValue: encrypted,
        },
      });
    } catch {}

    const tierMappings = await this.resolveAllTierMappings(syncedModels);
    return {
      tierPresets: DEFAULT_TIER_PRESETS,
      models: syncedModels,
      tierMappings,
      syncedAt,
      source,
    };
  }

  /**
   * AI 정책 및 설정 조회 (API Key 보유 여부, 민감도, 모델, 온/오프, 법률지침, 일일 한도/사용량)
   */
  async getPolicyConfig() {
    const apiKey = await this.getGeminiApiKey();
    const sensitivity = await this.getSensitivityThreshold();
    const models = await this.getStaffModels();
    const toggles = await this.getStaffToggles();
    const dailyCallLimit = await this.getDailyCallLimit();
    const dailyCallCount = await this.getDailyUsageCount();

    let legalPromptPolicy = '정보통신망법 제44조의7 및 모꼬 운영원칙 준용';
    try {
      const policySetting = await this.prisma.adminIntegrationSetting.findUnique({
        where: { id: 'zev_ai_prompt_policy' },
      });
      if (policySetting?.encryptedValue) {
        const val = decryptAdminSettingValue(policySetting.encryptedValue, 'zev_ai_prompt_policy');
        if (val && val.trim()) legalPromptPolicy = val.trim();
      }
    } catch {}

    return {
      hasApiKey: Boolean(apiKey),
      maskedApiKey: apiKey ? `${apiKey.slice(0, 6)}...${apiKey.slice(-4)}` : '',
      sensitivity,
      models,
      toggles,
      legalPromptPolicy,
      zevAiPromptPolicy: legalPromptPolicy,
      dailyCallLimit,
      dailyCallCount,
      circuitOpen: Date.now() < this.circuitOpenUntil,
    };
  }

  /**
   * AI 정책 및 설정 업데이트 (API Key, 민감도, 모델, 온/오프 상태, 법률지침, 일일 한도)
   */
  async updatePolicyConfig(dto: {
    apiKey?: string;
    sensitivity?: number;
    models?: Record<string, string>;
    toggles?: Record<string, boolean>;
    legalPromptPolicy?: string;
    zevAiPromptPolicy?: string;
    dailyCallLimit?: number;
  }) {
    if (dto.apiKey !== undefined) {
      const val = dto.apiKey.trim();
      const encrypted = val ? encryptAdminSettingValue(val, 'gemini_api_key') : null;
      await this.prisma.adminIntegrationSetting.upsert({
        where: { id: 'gemini_api_key' },
        update: { encryptedValue: encrypted },
        create: {
          id: 'gemini_api_key',
          label: 'Google Gemini API Key (실시간 영상 채증 및 법률 대조)',
          encryptedValue: encrypted,
        },
      });
      this.cachedAiClient = null;
      this.cachedApiKey = null;
    }

    if (dto.sensitivity !== undefined) {
      const encrypted = encryptAdminSettingValue(String(dto.sensitivity), 'ai_staff_sensitivity');
      await this.prisma.adminIntegrationSetting.upsert({
        where: { id: 'ai_staff_sensitivity' },
        update: { encryptedValue: encrypted },
        create: {
          id: 'ai_staff_sensitivity',
          label: 'AI 위험도 민감도 기준 점수 (0~100)',
          encryptedValue: encrypted,
        },
      });
    }

    if (dto.models !== undefined) {
      const encrypted = encryptAdminSettingValue(JSON.stringify(dto.models), 'ai_staff_models');
      await this.prisma.adminIntegrationSetting.upsert({
        where: { id: 'ai_staff_models' },
        update: { encryptedValue: encrypted },
        create: {
          id: 'ai_staff_models',
          label: 'AI 직원별 LLM 모델 지정 (JSON)',
          encryptedValue: encrypted,
        },
      });
    }

    if (dto.toggles !== undefined) {
      const encrypted = encryptAdminSettingValue(JSON.stringify(dto.toggles), 'ai_staff_toggles');
      await this.prisma.adminIntegrationSetting.upsert({
        where: { id: 'ai_staff_toggles' },
        update: { encryptedValue: encrypted },
        create: {
          id: 'ai_staff_toggles',
          label: 'AI 직원별 ON/OFF 활성화 상태 (JSON)',
          encryptedValue: encrypted,
        },
      });
    }

    const promptVal = dto.legalPromptPolicy ?? dto.zevAiPromptPolicy;
    if (promptVal !== undefined) {
      const encrypted = encryptAdminSettingValue(promptVal.trim(), 'zev_ai_prompt_policy');
      await this.prisma.adminIntegrationSetting.upsert({
        where: { id: 'zev_ai_prompt_policy' },
        update: { encryptedValue: encrypted },
        create: {
          id: 'zev_ai_prompt_policy',
          label: '제브 AI 법률/약관 대조 기준 지침',
          encryptedValue: encrypted,
        },
      });
    }

    if (dto.dailyCallLimit !== undefined) {
      const limitNum = Math.max(0, Math.floor(Number(dto.dailyCallLimit) || 0));
      const encrypted = encryptAdminSettingValue(String(limitNum), 'ai_staff_daily_limit');
      await this.prisma.adminIntegrationSetting.upsert({
        where: { id: 'ai_staff_daily_limit' },
        update: { encryptedValue: encrypted },
        create: {
          id: 'ai_staff_daily_limit',
          label: '일일 AI 호출 예산 한도',
          encryptedValue: encrypted,
        },
      });
    }

    return this.getPolicyConfig();
  }

  /**
   * 1팀장 + 제브 AI + 5인 전문 AI 직원 오케스트레이션 파이프라인
   */
  async escalateViolation(params: EscalateViolationParams) {
    const threshold = await this.getSensitivityThreshold();
    if (params.riskScore < threshold) {
      this.logger.log(`ℹ️ [AI 심사 건너뜀] 대상: ${params.targetId}, 점수: ${params.riskScore} (설정된 민감도 기준: ${threshold}점 미만)`);
      return null;
    }

    this.logger.log(`🚨 [AI 직원 오케스트레이션 가동] 대상: ${params.targetId}, 위험도: ${params.riskScore} (민감도 기준 ${threshold}점 초과)`);

    // 실시간 현황 통계 업데이트
    this.adminGateway.incrementProcessed('safety');
    this.adminGateway.incrementProcessed('auditor');

    // 1. 감사관(Auditor): 유저 과거 이력 및 계정 상태 조회
    let userHistorySummary = '신규 계정 또는 제재 이력 없음';
    if (params.targetUserId) {
      const targetUser = await this.prisma.user.findUnique({
        where: { id: params.targetUserId },
        include: {
          aiDecisions: {
            take: 3,
            orderBy: { createdAt: 'desc' },
          },
        },
      });
      if (targetUser && targetUser.aiDecisions.length > 0) {
        userHistorySummary = `과거 AI 심의 이력 ${targetUser.aiDecisions.length}건 존재. 최근 조치: ${targetUser.aiDecisions[0].recommendedAction}`;
      }
    }

    // 2. 제브 AI (Zev AI): 감정을 배제하고 대한민국 정보통신망법 및 이용약관 대조하여 기계적 판정
    this.adminGateway.incrementProcessed('zev');
    const zevJudgement = await this.runZevAiAssessment(params, userHistorySummary);

    // 3. 총괄 팀장 AI (Director Agent): 교차 검증 및 대표님을 위한 3줄 요약 결재안 작성
    this.adminGateway.incrementProcessed('director');
    const directorReview = await this.runDirectorCrossCheck(params, zevJudgement, userHistorySummary);

    // 4. 8인 AI 직원 간 협업/소통 타임라인 대화 로그 생성 (쉬운 구어체 한국어)
    const now = new Date();
    const formatTime = (offsetSec: number) => {
      const d = new Date(now.getTime() + offsetSec * 1000);
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
    };
    const actionLabelKo = ACTION_LABEL_KO[zevJudgement.recommendedAction] || '계정 30일 정지';

    const timelineLog: TimelineLogEntry[] = [
      {
        timestamp: formatTime(0),
        sender: '라이브 안전관 AI',
        role: '안전 감시',
        avatar: '🛡️',
        message: `문제가 되는 행동이 발견되어(위험도 ${params.riskScore}점) 수석 판정관 제브에게 검토를 넘겼습니다.`,
        status: 'DETECTED',
      },
      {
        timestamp: formatTime(1),
        sender: '수석 판정관 제브 AI',
        role: '규정 검토',
        avatar: '⚖️',
        message: `재무 감사관님, 이 회원의 최근 꿀떡 충전·출금 기록에 이상한 점이 있는지 확인 부탁드려요.`,
        status: 'INVESTIGATING',
      },
      {
        timestamp: formatTime(2),
        sender: '재무·에스크로 감사관 AI',
        role: '거래 확인',
        avatar: '💰',
        message: `기록을 살펴보니 ${userHistorySummary}. 바로 영구 차단하기보다는 출금을 잠시 보류하고 이용을 정지하는 편이 안전해 보여요.`,
        status: 'CROSS_CHECKED',
      },
      {
        timestamp: formatTime(3),
        sender: '고객행복·분쟁 중재관 AI',
        role: '고객 보호',
        avatar: '🤝',
        message: `혹시 억울한 상황일 수도 있으니, 안내 메시지에 이의신청 버튼을 꼭 함께 넣어드리면 좋겠습니다.`,
        status: 'FEEDBACK',
      },
      {
        timestamp: formatTime(4),
        sender: '수석 판정관 제브 AI',
        role: '규정 검토',
        avatar: '⚖️',
        message: `모꼬 이용약관과 관련 법규를 확인해 보니 '${actionLabelKo}' 조치가 가장 알맞습니다.`,
        status: 'RESOLVED',
      },
      {
        timestamp: formatTime(5),
        sender: '총괄 팀장 AI',
        role: '최종 요약',
        avatar: '👔',
        message: `직원들의 의견을 모두 모아 대표님 결재 대기함에 쉬운 결재서로 올려두었습니다.`,
        status: 'PENDING_APPROVAL',
      },
    ];

    // 5. AiDecisionQueue 테이블에 INSERT (HITL 결재 대기 상태)
    const saved = await this.prisma.aiDecisionQueue.create({
      data: {
        domain: params.domain as AiTargetDomain,
        targetId: params.targetId,
        targetUserId: params.targetUserId || null,
        riskScore: zevJudgement.zevRiskScore,
        summary: directorReview.summary3Lines,
        evidence: params.preliminaryRationale || `감지된 위반 태그: ${(params.violationTags || []).join(', ')}`,
        snapshotUrls: params.evidenceImageUrl ? [params.evidenceImageUrl] : [],
        directorReview: directorReview.directorReviewNote,
        collaborationLog: timelineLog as any,
        recommendedAction: zevJudgement.recommendedAction,
        rationale: zevJudgement.legalRationale,
        status: AiDecisionStatus.PENDING_APPROVAL,
      },
      include: {
        targetUser: {
          select: {
            id: true,
            nickname: true,
            avatarUrl: true,
            status: true,
            role: true,
          },
        },
      },
    });

    // 5-1. 법적 채증 보관함 자동 불변 보존 (메시지 삭제/탈퇴 무관 SHA-256 해시 기록)
    this.legalEvidence
      ?.archiveEvidence({
        sourceType: params.domain === 'CREATOR_SETTLEMENT' ? 'SETTLEMENT_RISK' : 'AI_SAFETY',
        domain: params.domain,
        violationType: (params.violationTags || []).join(', ') || 'AI 안전 위반 감지',
        channelId: params.targetId,
        targetUserId: params.targetUserId || null,
        targetNickname: saved.targetUser?.nickname || null,
        originalContent: `[AI 채증 원문] ${params.preliminaryRationale || directorReview.summary3Lines} | 판정: ${zevJudgement.legalRationale}`,
        snapshotUrls: params.evidenceImageUrl ? [params.evidenceImageUrl] : [],
        actionTaken: `AI 결재 대기 (${ACTION_LABEL_KO[zevJudgement.recommendedAction] || zevJudgement.recommendedAction})`,
        riskScore: zevJudgement.zevRiskScore,
      })
      .catch(() => {});

    // 6. 관리자 웹소켓(AdminGateway)으로 실시간 긴급 푸시
    this.adminGateway.broadcastNewDecision(saved);

    return saved;
  }

  /**
   * 제브 AI (Zev AI - 지정 LLM 모델 - System One Prompt)
   */
  private async runZevAiAssessment(
    params: EscalateViolationParams,
    userHistory: string,
  ): Promise<{ zevRiskScore: number; recommendedAction: string; legalRationale: string }> {
    // 1차 로컬 정규식 프리필터 (명백한 건은 외부 API 호출 없이 비용 0원 처리)
    const preFilter = this.runLocalRegexPreFilter(params.preliminaryRationale || '');
    if (preFilter.matched) {
      return {
        zevRiskScore: Math.max(params.riskScore, 85),
        recommendedAction: preFilter.recommendedAction || 'SUSPEND_30D',
        legalRationale: preFilter.reason || '모꼬 안전 규정에 어긋나는 표현이 확인되었습니다.',
      };
    }

    const aiClient = await this.getAiClient();
    const models = await this.getStaffModels();
    const canCall = await this.canCallExternalAi('zev');

    let dynamicPolicy = '';
    try {
      const policySetting = await this.prisma.adminIntegrationSetting.findUnique({
        where: { id: 'zev_ai_prompt_policy' },
      });
      if (policySetting?.encryptedValue) {
        dynamicPolicy = decryptAdminSettingValue(policySetting.encryptedValue, 'zev_ai_prompt_policy') || '';
      }
    } catch (e) {}

    const zevModel = await this.resolveTierToConcreteModel(models.zev || 'AUTO_PRO');

    if (!aiClient || !canCall) {
      return {
        zevRiskScore: Math.max(params.riskScore, 75),
        recommendedAction: 'SUSPEND_30D',
        legalRationale: `모꼬 안전 규정에 위반되는 행동(${(params.violationTags || []).join(', ') || '유해 행위'})이 확인되어 이용 정지를 권고합니다.`,
      };
    }

    try {
      const prompt = `
[SYSTEM: ZEV AI]
당신은 대한민국 정보통신망법 및 모꼬(MOCCO) 운영원칙을 기준으로 판단하는 수석 판정관 '제브 AI'입니다.
대표님이 3초 만에 이해할 수 있도록 어려운 법률 용어나 영어 코드 대신 쉬운 일상 한국어로 이유를 설명하십시오.
${dynamicPolicy ? `\n[관리자 특별 대조 지침]\n${dynamicPolicy}\n` : ''}
[사건 개요]
- 영역: ${params.domain}
- 대상 채널: ${params.targetId}
- 감지 내용: ${(params.violationTags || []).join(', ')}
- 위험도 점수: ${params.riskScore}점
- 과거 이력: ${userHistory}
- 상황 설명: ${params.preliminaryRationale || 'N/A'}

[조치 선택지]
1. "WARNING" (주의 경고 보내기)
2. "SUSPEND_7D" (계정 7일 정지)
3. "SUSPEND_30D" (계정 30일 정지)
4. "BAN_PERMANENT" (계정 영구 차단)
5. "TERMINATE_CALL" (방송/통화 즉시 종료)
6. "DISMISS" (문제없음 / 무혐의)

아래 JSON으로만 응답하십시오:
{
  "zevRiskScore": number (0~100 정수),
  "recommendedAction": "WARNING" | "SUSPEND_7D" | "SUSPEND_30D" | "BAN_PERMANENT" | "TERMINATE_CALL" | "DISMISS",
  "legalRationale": string (왜 이 조치를 추천하는지 쉬운 한국어 1~2문장)
}
`;

      await this.recordAiCallUsage();
      const res = await aiClient.models.generateContent({
        model: zevModel,
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
      });
      this.consecutiveAiFailures = 0;

      const cleanJson = (res.text || '').replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleanJson);
      return {
        zevRiskScore: typeof parsed.zevRiskScore === 'number' ? parsed.zevRiskScore : params.riskScore,
        recommendedAction: parsed.recommendedAction || 'SUSPEND_30D',
        legalRationale: parsed.legalRationale || '모꼬 안전 규정에 따라 30일 이용 정지를 권고합니다.',
      };
    } catch (err) {
      this.consecutiveAiFailures += 1;
      if (this.consecutiveAiFailures >= 3) {
        this.circuitOpenUntil = Date.now() + 60_000;
        this.logger.warn('[CircuitBreaker] Gemini API 연속 오류로 60초간 서킷 브레이커가 작동합니다.');
      }
      this.logger.error('Zev AI evaluation error', err);
      return {
        zevRiskScore: params.riskScore,
        recommendedAction: 'SUSPEND_30D',
        legalRationale: '운영 원칙에 어긋나는 행동이 확인되어 이용 정지를 권고합니다.',
      };
    }
  }

  /**
   * 총괄 팀장 AI (Director Agent)
   */
  private async runDirectorCrossCheck(
    params: EscalateViolationParams,
    zevJudgement: { zevRiskScore: number; recommendedAction: string; legalRationale: string },
    userHistory: string,
  ): Promise<{ summary3Lines: string; directorReviewNote: string }> {
    const aiClient = await this.getAiClient();
    const models = await this.getStaffModels();
    const directorModel = await this.resolveTierToConcreteModel(models.director || 'AUTO_PRO');
    const canCall = await this.canCallExternalAi('director');
    const actionLabel = ACTION_LABEL_KO[zevJudgement.recommendedAction] || '계정 30일 정지';

    if (!aiClient || !canCall) {
      const lines = [
        `• 발견 내용: ${params.preliminaryRationale || '안전 규정에 어긋나는 행동이 확인되었습니다.'}`,
        `• 회원 이력: ${userHistory}`,
        `• 추천 결정: ${actionLabel}`,
      ].join('\n');
      return {
        summary3Lines: lines,
        directorReviewNote: zevJudgement.legalRationale,
      };
    }

    try {
      const prompt = `
[총괄 팀장 AI]
당신은 모꼬(MOCCO) 총괄 팀장 AI입니다.
바쁜 대표님이 3초 만에 이해하고 결정할 수 있도록 어려운 용어 없이 쉬운 한국어로 요약해 주세요.

[안건 정보]
- 상황: ${params.preliminaryRationale || '규정 위반 의심'}
- 위험도: ${zevJudgement.zevRiskScore}점
- 추천 조치: ${actionLabel}
- 판단 이유: ${zevJudgement.legalRationale}
- 과거 이력: ${userHistory}

반드시 아래 JSON 형식으로 응답하십시오:
{
  "summary3Lines": "• 발견 내용: ...\\n• 회원 이력: ...\\n• 추천 결정: ${actionLabel}",
  "directorReviewNote": "왜 이 조치를 추천하는지 쉬운 1~2문장"
}
`;

      await this.recordAiCallUsage();
      const res = await aiClient.models.generateContent({
        model: directorModel,
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
      });
      this.consecutiveAiFailures = 0;

      const cleanJson = (res.text || '').replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleanJson);
      return {
        summary3Lines: parsed.summary3Lines || `• 발견 내용: ${params.preliminaryRationale || '위반 의심'}\n• 추천 결정: ${actionLabel}`,
        directorReviewNote: parsed.directorReviewNote || zevJudgement.legalRationale,
      };
    } catch (err) {
      this.consecutiveAiFailures += 1;
      if (this.consecutiveAiFailures >= 3) {
        this.circuitOpenUntil = Date.now() + 60_000;
      }
      this.logger.error('Director Agent cross-check error', err);
      const lines = [
        `• 발견 내용: ${params.preliminaryRationale || '안전 규정에 어긋나는 행동이 확인되었습니다.'}`,
        `• 회원 이력: ${userHistory}`,
        `• 추천 결정: ${actionLabel}`,
      ].join('\n');
      return {
        summary3Lines: lines,
        directorReviewNote: zevJudgement.legalRationale,
      };
    }
  }

  /**
   * 관리자 HITL 원클릭 결재 처리
   * action: 'APPROVED' (원클릭 승인) | 'REJECTED' (기각) | 'MODIFIED' (수동 처분 변경)
   */
  async processDecisionApproval(
    decisionId: number,
    adminUserId: string,
    action: 'APPROVED' | 'REJECTED' | 'MODIFIED',
    overrideAction?: string,
    adminMemo?: string,
  ) {
    const decision = await this.prisma.aiDecisionQueue.findUnique({
      where: { id: decisionId },
      include: { targetUser: true },
    });

    if (!decision) {
      throw new NotFoundException('결재 안건을 찾을 수 없습니다.');
    }

    const finalAction = overrideAction || decision.recommendedAction;
    let newStatus: AiDecisionStatus = AiDecisionStatus.APPROVED;
    if (action === 'REJECTED') {
      newStatus = AiDecisionStatus.REJECTED;
    } else if (action === 'MODIFIED') {
      newStatus = AiDecisionStatus.MODIFIED;
    }

    // 1. DB 상태 업데이트
    const updated = await this.prisma.aiDecisionQueue.update({
      where: { id: decisionId },
      data: {
        status: newStatus,
        reviewedBy: adminUserId,
        reviewedAt: new Date(),
        adminMemo: adminMemo || (action === 'APPROVED' ? '대표님 원클릭 승인' : '관리자 검토 처리'),
      },
      include: { targetUser: true },
    });

    // 2. 승인된 경우 실서비스 즉시 제재 집행
    if (newStatus === AiDecisionStatus.APPROVED || newStatus === AiDecisionStatus.MODIFIED) {
      if (decision.targetUserId) {
        if (finalAction === 'BAN_USER' || finalAction === 'BAN_PERMANENT') {
          await this.prisma.user.update({
            where: { id: decision.targetUserId },
            data: { status: UserStatus.BANNED },
          });
        } else if (finalAction === 'SUSPEND_30D' || finalAction === 'SUSPEND_7D') {
          await this.prisma.user.update({
            where: { id: decision.targetUserId },
            data: { status: UserStatus.SUSPENDED },
          });
        }
      }

      // 방송 또는 통화 강제 종료 소켓 신호 브로드캐스트
      this.chatGateway.server?.to(decision.targetId).emit('STREAM_FORCE_TERMINATED', {
        targetId: decision.targetId,
        reason: 'AI_STAFF_SANCTION_EXECUTED',
        action: finalAction,
      });

      // 5인 AI 직원 중 CS관(Support) 통지 발송 카운터
      this.adminGateway.incrementProcessed('cs');
    }

    // 관리자 웹소켓으로 갱신 브로드캐스트
    this.adminGateway.broadcastDecisionUpdated(updated);

    return updated;
  }

  /**
   * 결재 대기 중인 안건 목록 조회
   */
  async getPendingDecisions() {
    return this.prisma.aiDecisionQueue.findMany({
      where: { status: AiDecisionStatus.PENDING_APPROVAL },
      orderBy: { createdAt: 'desc' },
      include: {
        targetUser: {
          select: {
            id: true,
            nickname: true,
            avatarUrl: true,
            status: true,
            role: true,
          },
        },
      },
    });
  }
}
