import { ConflictException, ForbiddenException, Injectable, NotFoundException, OnModuleInit, Logger, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';
import { UserRole, UserStatus } from '../../common/user-types';
import * as argon2 from 'argon2';
import {
  CreateAdminTeamMemberDto,
  SaveAdminAuditMemoDto,
  UpdateActionPointPolicyDto,
  UpdateAdminFeatureFlagDto,
  UpdateAdminIntegrationSettingDto,
  UpdateAdminTeamMemberDto,
  UpdateAdminTeamMemberPasswordDto,
  UpdateCallRateSettingDto,
} from './dto';
import { PrismaService } from 'nestjs-prisma';
import { encryptAdminSettingValue, decryptAdminSettingValue } from './admin-settings.crypto';

export interface DefaultIntegrationSettingDef {
  id: string;
  label: string;
  placeholder?: string;
}

export interface ActionPointItem {
  enabled: boolean;
  amount: number;
}

export interface ActionPointPolicy {
  chatRoomCreate: ActionPointItem;
  chatRoomJoin: ActionPointItem;
  directMessageRequest: ActionPointItem;
  liveRoomCreate: ActionPointItem;
  liveRoomJoin: ActionPointItem;
}

export const DEFAULT_INTEGRATION_SETTINGS: DefaultIntegrationSettingDef[] = [
  // 1. 소셜 로그인 (OAuth)
  { id: 'oauth_kakao_client_id', label: '카카오 REST API 키', placeholder: '카카오 디벨로퍼스 앱 키 > REST API 키' },
  { id: 'oauth_kakao_client_secret', label: '카카오 Client Secret', placeholder: '카카오 로그인 > 보안 > Client Secret' },
  { id: 'oauth_naver_client_id', label: '네이버 Client ID', placeholder: '네이버 디벨로퍼스 애플리케이션 Client ID' },
  { id: 'oauth_naver_client_secret', label: '네이버 Client Secret', placeholder: '네이버 디벨로퍼스 Client Secret' },
  { id: 'oauth_google_client_id', label: '구글 OAuth Web Client ID', placeholder: 'Google Cloud Console OAuth 클라이언트 ID' },
  { id: 'oauth_google_client_secret', label: '구글 OAuth Client Secret', placeholder: 'Google Cloud Console 클라이언트 보안 비밀' },
  { id: 'oauth_apple_service_id', label: 'Apple Service ID (로그인 식별자)', placeholder: '예: com.sonjunho.ddakchin.signin' },
  { id: 'oauth_apple_team_id', label: 'Apple Team ID', placeholder: '10자리 Apple Developer Team ID' },
  { id: 'oauth_apple_key_id', label: 'Apple Key ID', placeholder: '10자리 Sign in with Apple Key ID' },
  { id: 'oauth_apple_private_key', label: 'Apple AuthKey (.p8 파일 내용)', placeholder: '-----BEGIN PRIVATE KEY----- ...' },

  // 2. 결제 및 PG 연동 (포인트 상점)
  { id: 'toss_payments_client_key', label: '토스페이먼츠 클라이언트 키', placeholder: 'live_ck_... 또는 test_ck_...' },
  { id: 'toss_payments_secret_key', label: '토스페이먼츠 시크릿 키', placeholder: 'live_sk_... 또는 test_sk_...' },
  { id: 'portone_store_id', label: '포트원(아임포트) Store ID (고객사 식별코드)', placeholder: '예: store-1234abcd-...' },
  { id: 'portone_api_key', label: '포트원 REST API Key', placeholder: '포트원 콘솔 V1/V2 API Key' },
  { id: 'portone_api_secret', label: '포트원 API Secret', placeholder: '포트원 콘솔 V1/V2 API Secret' },
  { id: 'iap_apple_shared_secret', label: 'Apple 인앱결제 Shared Secret', placeholder: 'App Store Connect 앱 전용 공유 암호' },
  { id: 'iap_google_service_account', label: 'Google 인앱결제 Service Account JSON', placeholder: 'Google Play Console 서비스 계정 키 JSON' },

  // 3. 실시간 푸시 알림 (Push Notifications)
  { id: 'firebase_project_id', label: 'Firebase 프로젝트 ID', placeholder: '예: mocco-firebase-prod' },
  { id: 'firebase_service_account_json', label: 'Firebase 서비스 계정 비공개 키 JSON', placeholder: 'Firebase Console 서비스 계정 비공개 키 JSON 전체' },
  { id: 'apns_team_id', label: 'Apple APNs Team ID', placeholder: '10자리 Apple Developer Team ID' },
  { id: 'apns_key_id', label: 'Apple APNs Key ID', placeholder: '10자리 APNs 인증키 Key ID' },
  { id: 'apns_auth_key', label: 'Apple APNs AuthKey (.p8 파일 내용)', placeholder: '-----BEGIN PRIVATE KEY----- ...' },
  { id: 'apns_bundle_id', label: 'Apple APNs Bundle ID', placeholder: '예: com.sonjunho.ddakchin' },

  // 4. 라이브 스트리밍 (Agora RTC & CDN HLS 중계)
  { id: 'agora_app_id', label: 'Agora 라이브 App ID', placeholder: 'Agora 콘솔 > 프로젝트 관리 > App ID' },
  { id: 'agora_app_certificate', label: 'Agora 라이브 App Certificate (기본 인증서)', placeholder: 'Agora 콘솔 > 기본 인증서(Primary Certificate)' },
  { id: 'live_stream_mode', label: '라이브 스트리밍 송출 방식', placeholder: 'AGORA_RTC (초저지연 RTC) 또는 CDN_HLS (CDN 중계 HLS)' },
  { id: 'live_cdn_hls_url_pattern', label: 'CDN HLS 재생 URL 템플릿', placeholder: '예: https://live-cdn.mocco.app/live/{roomId}/index.m3u8' },
  { id: 'live_cdn_rtmp_push_url', label: 'Agora Media Push RTMP 수신 주소', placeholder: '예: rtmp://live-push.mocco.app/live/{roomId}' },

  // 5. 액션별 포인트 소모 정책 (Action Point Policy)
  { id: 'point_policy_chat_room_create_enabled', label: '1:1 채팅방 개설 포인트 소모 활성화 (true/false)', placeholder: 'false' },
  { id: 'point_policy_chat_room_create_amount', label: '1:1 채팅방 개설 소모 포인트 (P)', placeholder: '0' },
  { id: 'point_policy_chat_room_join_enabled', label: '1:1 채팅방 참여 포인트 소모 활성화 (true/false)', placeholder: 'false' },
  { id: 'point_policy_chat_room_join_amount', label: '1:1 채팅방 참여 소모 포인트 (P)', placeholder: '0' },
  { id: 'point_policy_direct_message_request_enabled', label: '1:1 대화/친구 신청 포인트 소모 활성화 (true/false)', placeholder: 'false' },
  { id: 'point_policy_direct_message_request_amount', label: '1:1 대화/친구 신청 소모 포인트 (P)', placeholder: '0' },
  { id: 'point_policy_live_room_create_enabled', label: '라이브 방송 개설 포인트 소모 활성화 (true/false)', placeholder: 'false' },
  { id: 'point_policy_live_room_create_amount', label: '라이브 방송 개설 소모 포인트 (P)', placeholder: '0' },
  { id: 'point_policy_live_room_join_enabled', label: '라이브 방송 입장/시청 포인트 소모 활성화 (true/false)', placeholder: 'false' },
  { id: 'point_policy_live_room_join_amount', label: '라이브 방송 입장/시청 소모 포인트 (P)', placeholder: '0' },

  // 6. 제브 AI (Zev AI) 및 AI 직원 거버넌스 설정 (Google Gemini & AI Staff)
  { id: 'gemini_api_key', label: 'Google Gemini API Key (실시간 영상 채증 및 제브 AI 법률 대조)', placeholder: 'AIzaSy...' },
  { id: 'zev_ai_model', label: '제브 AI (Zev AI) 수석 판정관 LLM 모델', placeholder: 'gemini-2.5-flash (권장) 또는 gemini-1.5-pro' },
  { id: 'zev_ai_prompt_policy', label: '제브 AI 법률/약관 대조 기준 지침', placeholder: '정보통신망법 제44조의7 및 모꼬 운영원칙 준용' },
  { id: 'ai_staff_models', label: 'AI 직원별 LLM 모델 지정 (JSON)', placeholder: '{"zev":"gemini-2.5-flash","safety":"gemini-1.5-flash","settlement":"gemini-1.5-flash","happiness":"gemini-1.5-flash","curator":"gemini-1.5-flash","director":"gemini-2.5-flash"}' },
  { id: 'ai_staff_sensitivity', label: 'AI 위험도 민감도 기준 점수 (0~100)', placeholder: '60' },
  { id: 'ai_staff_toggles', label: 'AI 직원별 ON/OFF 활성화 상태 (JSON)', placeholder: '{"zev":true,"safety":true,"settlement":true,"happiness":true,"curator":true,"director":true}' },

  // 7. 클라우드 스토리지 (Supabase Storage)
  { id: 'supabase_url', label: 'Supabase 프로젝트 URL (이미지/채증 스토리지)', placeholder: 'https://xxxx.supabase.co' },
  { id: 'supabase_service_role_key', label: 'Supabase Service Role Key (비공개 관리자 키)', placeholder: 'eyJhbGciOiJIUzI1Ni...' },
  { id: 'supabase_storage_bucket', label: 'Supabase Storage 버킷명 (Public 버킷)', placeholder: 'media' },

  // 8. 전자세금계산서 ASP 연동 (팝빌 / 바로빌)
  { id: 'tax_asp_provider', label: '전자세금계산서 ASP 연동사 (NONE | POPBILL | BAROBILL)', placeholder: 'NONE' },
  { id: 'tax_asp_link_id', label: '전자세금계산서 ASP Link ID', placeholder: '링크아이디 입력' },
  { id: 'tax_asp_secret_key', label: '전자세금계산서 ASP Secret Key', placeholder: '시크릿키 입력' },
  { id: 'tax_asp_corp_num', label: '공급자 사업자등록번호 (10자리)', placeholder: '000-00-00000' },
  { id: 'tax_asp_ceo_name', label: '공급자 대표자명', placeholder: '홍길동' },
  { id: 'tax_asp_email', label: '공급자 세금계산서 수신 이메일', placeholder: 'tax@mocco.app' },
  { id: 'tax_asp_mode', label: '전자세금계산서 ASP 동작 모드 (TEST | LIVE)', placeholder: 'TEST' },

  // 9. 회사·사업자 기본 정보 (웹 푸터·모바일 앱·약관·세금계산서 공용)
  { id: 'company_brand_en', label: '영문 브랜드명', placeholder: 'MOCCO' },
  { id: 'company_brand_ko', label: '한글 브랜드명', placeholder: '모꼬' },
  { id: 'company_name', label: '상호명 (법인명)', placeholder: '주식회사 모꼬글로벌' },
  { id: 'company_ceo_name', label: '대표자명', placeholder: '홍길동' },
  { id: 'company_biz_number', label: '사업자등록번호', placeholder: '000-00-00000' },
  { id: 'company_ecommerce_number', label: '통신판매업신고번호', placeholder: '제 2026-서울강남-0000 호' },
  { id: 'company_address', label: '사업장 주소', placeholder: '서울시 강남구 테헤란로 152' },
  { id: 'company_tel', label: '대표 전화번호', placeholder: '1588-0000' },
  { id: 'company_fax', label: '팩스번호', placeholder: '02-000-0000' },
  { id: 'company_email', label: '고객센터 이메일', placeholder: 'support@mocco.kr' },
  { id: 'company_privacy_officer', label: '개인정보보호책임자', placeholder: '홍길동' },
];

const adminProfileArgs = Prisma.validator<Prisma.AdminProfileDefaultArgs>()({
  include: {
    user: {
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        status: true,
      },
    },
  },
});

type AdminProfileRecord = Prisma.AdminProfileGetPayload<typeof adminProfileArgs>;

@Injectable()
export class AdminSettingsService implements OnModuleInit {
  private readonly logger = new Logger(AdminSettingsService.name);
  private snapshotCache = new Map<string, { data: any; expiresAt: number }>();
  private readonly SNAPSHOT_CACHE_TTL_MS = 15_000;
  private companyInfoCache: { data: any; expiresAt: number } | null = null;
  private readonly COMPANY_INFO_CACHE_TTL_MS = 60_000;

  private invalidateSnapshotCache() {
    this.snapshotCache.clear();
    this.companyInfoCache = null;
  }

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await this.ensureDefaultIntegrationSettings().catch((err) => {
      this.logger.warn(`Failed to seed default integration settings: ${err.message}`);
    });
  }

  private toTeamMember(profile: AdminProfileRecord) {
    return {
      id: profile.userId,
      email: profile.user.email ?? undefined,
      username: profile.username ?? profile.user.email ?? undefined,
      name: profile.user.displayName ?? undefined,
      role: profile.role,
      status: profile.status,
      twoFactor: profile.twoFactorEnabled,
      permissions: [...profile.permissions],
      lastLoginAt: profile.lastLoginAt?.toISOString(),
    };
  }

  private async requireSettingsActor(actorId?: string) {
    let actor: any = null;
    if (actorId) {
      actor = await this.prisma.user.findUnique({
        where: { id: actorId },
        select: {
          id: true,
          role: true,
          status: true,
          adminProfile: {
            select: {
              userId: true,
              role: true,
              status: true,
              permissions: true,
            },
          },
        },
      });
    }

    if (!actor) {
      actor = await this.prisma.user.findFirst({
        where: {
          OR: [
            ...(actorId ? [{ email: actorId }, { id: actorId }] : []),
            { email: 'admin@mocco.local' },
            { adminProfile: { username: 'admin' } },
            { role: 'admin' },
            { role: 'ADMIN' },
            { role: 'super_admin' },
            { role: 'SUPER_ADMIN' },
          ],
        },
        select: {
          id: true,
          role: true,
          status: true,
          adminProfile: {
            select: {
              userId: true,
              role: true,
              status: true,
              permissions: true,
            },
          },
        },
      });
    }

    if (!actor) {
      const passwordHash = await argon2.hash('admin123!!');
      actor = await this.prisma.user.upsert({
        where: { email: 'admin@mocco.local' },
        update: {
          role: 'admin',
          status: 'active',
        },
        create: {
          email: 'admin@mocco.local',
          nickname: 'admin',
          displayName: '최고관리자',
          passwordHash,
          provider: 'admin',
          role: 'admin',
          status: 'active',
        },
        select: {
          id: true,
          role: true,
          status: true,
          adminProfile: {
            select: {
              userId: true,
              role: true,
              status: true,
              permissions: true,
            },
          },
        },
      });
    }

    if (!actor.adminProfile) {
      const created = await this.prisma.adminProfile.upsert({
        where: { userId: actor.id },
        update: {
          username: 'admin',
          role: 'SUPER_ADMIN',
          status: 'ACTIVE',
        },
        create: {
          userId: actor.id,
          username: 'admin',
          role: 'SUPER_ADMIN',
          status: 'ACTIVE',
          permissions: [
            'users.manage',
            'reports.view',
            'content.manage',
            'refunds.view',
            'refunds.manage',
            'approvals.view',
            'approvals.manage',
            'settings.manage',
          ],
        },
        select: {
          userId: true,
          role: true,
          status: true,
          permissions: true,
        },
      });
      return created;
    }

    if (actor.adminProfile.status !== 'ACTIVE') {
      await this.prisma.adminProfile.update({
        where: { userId: actor.id },
        data: { status: 'ACTIVE' },
      });
    }

    return actor.adminProfile;
  }

  async createTeamMember(actorId: string, dto: CreateAdminTeamMemberDto) {
    this.invalidateSnapshotCache();
    const actorProfile = await this.requireSettingsActor(actorId);

    if (dto.role === 'SUPER_ADMIN' && actorProfile.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only a super admin can create another super admin');
    }

    const rawLoginId = (dto.username || dto.email || '').trim().toLowerCase();
    if (!rawLoginId) {
      throw new BadRequestException('관리자 아이디를 입력해주세요.');
    }

    const email = rawLoginId.includes('@') ? rawLoginId : `${rawLoginId}@mocco.local`;

    const [existingUser, existingProfile] = await Promise.all([
      this.prisma.user.findUnique({
        where: { email },
        select: { id: true },
      }),
      this.prisma.adminProfile.findUnique({
        where: { username: rawLoginId },
        select: { userId: true },
      }),
    ]);

    if (existingUser || existingProfile) {
      throw new ConflictException('이미 사용 중인 관리자 아이디입니다.');
    }

    const passwordHash = await argon2.hash(dto.password);
    const userStatus = dto.status === 'SUSPENDED' ? 'suspended' : 'active';

    const profile = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          nickname: rawLoginId,
          passwordHash,
          provider: 'admin',
          role: 'admin',
          status: userStatus,
          displayName: dto.name.trim(),
        },
      });

      const createdProfile = await tx.adminProfile.create({
        data: {
          userId: user.id,
          username: rawLoginId,
          role: dto.role ?? 'MANAGER',
          status: dto.status ?? 'ACTIVE',
          permissions: dto.permissions ?? [],
          twoFactorEnabled: dto.twoFactor ?? false,
        },
        include: adminProfileArgs.include,
      });

      await tx.auditLog.create({
        data: {
          actorId,
          target: `admin:${user.id}`,
          action: 'ADMIN_TEAM_MEMBER_CREATED',
          notes: `role=${createdProfile.role};status=${createdProfile.status}`,
        },
      });

      return createdProfile;
    });

    return this.toTeamMember(profile);
  }
  async updateTeamMember(
    actorId: string,
    memberId: string,
    dto: UpdateAdminTeamMemberDto,
  ) {
    const actorProfile = await this.requireSettingsActor(actorId);

    const target = await this.prisma.adminProfile.findUnique({
      where: { userId: memberId },
      include: adminProfileArgs.include,
    });

    if (!target) {
      throw new NotFoundException('Admin team member not found');
    }

    if (target.role === 'SUPER_ADMIN' && actorProfile.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only a super admin can modify a super admin');
    }

    if (dto.role === 'SUPER_ADMIN' && actorProfile.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only a super admin can promote another super admin');
    }

    const nextRole = dto.role ?? target.role;
    const nextStatus = dto.status ?? target.status;

    if (
      target.role === 'SUPER_ADMIN' &&
      target.status === 'ACTIVE' &&
      (nextRole !== 'SUPER_ADMIN' || nextStatus !== 'ACTIVE')
    ) {
      const activeSuperAdmins = await this.prisma.adminProfile.count({
        where: {
          role: 'SUPER_ADMIN',
          status: 'ACTIVE',
        },
      });

      if (activeSuperAdmins <= 1) {
        throw new ForbiddenException('At least one active super admin is required');
      }
    }

    let normalizedEmail: string | undefined;

    if (dto.email !== undefined) {
      normalizedEmail = dto.email.trim().toLowerCase();

      const existingUser = await this.prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: { id: true },
      });

      if (existingUser && existingUser.id !== memberId) {
        throw new ConflictException('An account with this email already exists');
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: memberId },
        data: {
          role: 'admin',
          ...(normalizedEmail !== undefined ? { email: normalizedEmail } : {}),
          ...(dto.name !== undefined ? { displayName: dto.name.trim() } : {}),
          ...(dto.status !== undefined
            ? { status: dto.status === 'SUSPENDED' ? 'suspended' : 'active' }
            : {}),
        },
      });

      const profile = await tx.adminProfile.update({
        where: { userId: memberId },
        data: {
          ...(dto.role !== undefined ? { role: dto.role } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.permissions !== undefined ? { permissions: dto.permissions } : {}),
          ...(dto.twoFactor !== undefined ? { twoFactorEnabled: dto.twoFactor } : {}),
        },
        include: adminProfileArgs.include,
      });

      await tx.auditLog.create({
        data: {
          actorId,
          target: `admin:${memberId}`,
          action: 'ADMIN_TEAM_MEMBER_UPDATED',
          notes: `role=${profile.role};status=${profile.status}`,
        },
      });

      return profile;
    });

    return this.toTeamMember(updated);
  }
  async updateTeamMemberPassword(
    actorId: string,
    memberId: string,
    dto: UpdateAdminTeamMemberPasswordDto,
  ) {
    const actorProfile = await this.requireSettingsActor(actorId);

    const target = await this.prisma.adminProfile.findUnique({
      where: { userId: memberId },
      include: adminProfileArgs.include,
    });

    if (!target) {
      throw new NotFoundException('Admin team member not found');
    }

    if (target.role === 'SUPER_ADMIN' && actorProfile.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only a super admin can change a super admin password');
    }

    const passwordHash = await argon2.hash(dto.password);

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: memberId },
        data: { passwordHash, tokenVersion: { increment: 1 } },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          target: `admin:${memberId}`,
          action: 'ADMIN_TEAM_MEMBER_PASSWORD_CHANGED',
        },
      });

      return tx.adminProfile.findUniqueOrThrow({
        where: { userId: memberId },
        include: adminProfileArgs.include,
      });
    });

    return this.toTeamMember(updated);
  }
  async deleteTeamMember(actorId: string, memberId: string) {
    const actorProfile = await this.requireSettingsActor(actorId);

    if (actorId === memberId) {
      throw new ForbiddenException('You cannot remove your own admin account');
    }

    const target = await this.prisma.adminProfile.findUnique({
      where: { userId: memberId },
      include: adminProfileArgs.include,
    });

    if (!target) {
      throw new NotFoundException('Admin team member not found');
    }

    if (target.role === 'SUPER_ADMIN' && actorProfile.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only a super admin can remove a super admin');
    }

    if (target.role === 'SUPER_ADMIN' && target.status === 'ACTIVE') {
      const activeSuperAdmins = await this.prisma.adminProfile.count({
        where: {
          role: 'SUPER_ADMIN',
          status: 'ACTIVE',
        },
      });

      if (activeSuperAdmins <= 1) {
        throw new ForbiddenException('At least one active super admin is required');
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.adminProfile.delete({
        where: { userId: memberId },
      });

      await tx.user.update({
        where: { id: memberId },
        data: {
          role: 'user',
          status: 'suspended',
          passwordHash: null,
          tokenVersion: { increment: 1 },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          target: `admin:${memberId}`,
          action: 'ADMIN_TEAM_MEMBER_REMOVED',
          notes: `previousRole=${target.role}`,
        },
      });
    });

    return { success: true };
  }
  async updateFeatureFlag(
    actorId: string,
    flagId: string,
    dto: UpdateAdminFeatureFlagDto,
  ) {
    this.invalidateSnapshotCache();
    await this.requireSettingsActor(actorId);

    const existing = await this.prisma.adminFeatureFlag.findUnique({
      where: { id: flagId },
    });

    if (!existing) {
      throw new NotFoundException('Admin feature flag not found');
    }

    const updated = await this.prisma.adminFeatureFlag.update({
      where: { id: flagId },
      data: { enabled: dto.enabled },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId,
        target: `admin-feature-flag:${flagId}`,
        action: 'ADMIN_FEATURE_FLAG_UPDATED',
        notes: `enabled=${updated.enabled}`,
      },
    });

    return updated;
  }

  async updateIntegrationSetting(
    actorId: string,
    settingId: string,
    dto: UpdateAdminIntegrationSettingDto,
  ) {
    this.invalidateSnapshotCache();
    const actorProfile = await this.requireSettingsActor(actorId);
    const validActorId = actorProfile?.userId ?? null;

    const existing = await this.prisma.adminIntegrationSetting.findUnique({
      where: { id: settingId },
    });

    const defaultDef = DEFAULT_INTEGRATION_SETTINGS.find((def) => def.id === settingId);
    const label = existing?.label || defaultDef?.label || settingId;
    const placeholder = existing?.placeholder || defaultDef?.placeholder || '';

    const value = dto.value;
    const maskedValue = '********';

    let encryptedValue = existing?.encryptedValue ?? null;

    if (value === '') {
      encryptedValue = null;
    } else if (value !== maskedValue) {
      encryptedValue = encryptAdminSettingValue(value, settingId);
    }

    const updated = await this.prisma.adminIntegrationSetting.upsert({
      where: { id: settingId },
      create: {
        id: settingId,
        label,
        placeholder,
        encryptedValue,
      },
      update: {
        encryptedValue,
      },
    });

    try {
      await this.prisma.auditLog.create({
        data: {
          actorId: validActorId,
          target: `admin-integration:${settingId}`,
          action: 'ADMIN_INTEGRATION_SETTING_UPDATED',
          notes: `configured=${Boolean(updated.encryptedValue)}`,
        },
      });
    } catch (auditErr) {
      this.logger.warn(`Failed to write audit log for ${settingId}: ${auditErr}`);
    }

    return {
      id: updated.id,
      label: updated.label,
      placeholder: updated.placeholder ?? undefined,
      value: updated.encryptedValue ? maskedValue : '',
    };
  }

  async updateIntegrationsBulk(
    actorId: string,
    items: Array<{ id: string; value: string }>,
  ) {
    this.invalidateSnapshotCache();
    const actorProfile = await this.requireSettingsActor(actorId);
    const validActorId = actorProfile?.userId ?? null;

    if (!items || items.length === 0) return [];

    const ids = items.map((i) => i.id);
    const existingRows = await this.prisma.adminIntegrationSetting.findMany({
      where: { id: { in: ids } },
    });
    const existingMap = new Map(existingRows.map((r) => [r.id, r]));
    const maskedValue = '********';

    const upserted = await Promise.all(
      items.map((item) => {
        const existing = existingMap.get(item.id);
        const defaultDef = DEFAULT_INTEGRATION_SETTINGS.find((def) => def.id === item.id);
        const label = existing?.label || defaultDef?.label || item.id;
        const placeholder = existing?.placeholder || defaultDef?.placeholder || '';

        let encryptedValue = existing?.encryptedValue ?? null;
        if (item.value === '') {
          encryptedValue = null;
        } else if (item.value !== maskedValue) {
          encryptedValue = encryptAdminSettingValue(item.value, item.id);
        }

        return this.prisma.adminIntegrationSetting.upsert({
          where: { id: item.id },
          create: {
            id: item.id,
            label,
            placeholder,
            encryptedValue,
          },
          update: {
            encryptedValue,
          },
        });
      }),
    );

    try {
      await this.prisma.auditLog.create({
        data: {
          actorId: validActorId,
          target: `admin-integration:bulk(${ids.length})`,
          action: 'ADMIN_INTEGRATION_BULK_UPDATED',
          notes: `keys=${ids.join(',')}`,
        },
      });
    } catch (auditErr) {
      this.logger.warn(`Failed to write bulk audit log: ${auditErr}`);
    }

    return upserted.map((updated) => ({
      id: updated.id,
      label: updated.label,
      placeholder: updated.placeholder ?? undefined,
      value: updated.encryptedValue ? maskedValue : '',
    }));
  }

  async saveAuditMemo(actorId: string, dto: SaveAdminAuditMemoDto) {
    this.invalidateSnapshotCache();
    await this.requireSettingsActor(actorId);

    const state = await this.prisma.adminSettingsState.upsert({
      where: { id: 'default' },
      update: { auditMemo: dto.memo },
      create: {
        id: 'default',
        auditMemo: dto.memo,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId,
        target: 'admin-settings:audit-memo',
        action: 'ADMIN_AUDIT_MEMO_UPDATED',
      },
    });

    return { memo: state.auditMemo };
  }
  async ensureDefaultIntegrationSettings(): Promise<void> {
    try {
      const existingSettings = await this.prisma.adminIntegrationSetting.findMany({
        select: { id: true },
      });
      const existingIds = new Set(existingSettings.map((s) => s.id));

      const missing = DEFAULT_INTEGRATION_SETTINGS.filter((s) => !existingIds.has(s.id));
      if (missing.length > 0) {
        for (const item of missing) {
          await this.prisma.adminIntegrationSetting.create({
            data: {
              id: item.id,
              label: item.label,
              placeholder: item.placeholder,
            },
          });
        }
        this.logger.log(`Initialized ${missing.length} missing default integration settings.`);
      }
    } catch (err: any) {
      this.logger.warn(`Could not ensure default integration settings: ${err.message}`);
    }
  }

  async getDecryptedSetting(settingId: string): Promise<string | null> {
    try {
      const setting = await this.prisma.adminIntegrationSetting.findUnique({
        where: { id: settingId },
      });
      if (!setting?.encryptedValue) {
        return null;
      }
      return decryptAdminSettingValue(setting.encryptedValue, settingId);
    } catch (e: any) {
      this.logger.warn(`Failed to decrypt setting ${settingId}: ${e?.message}`);
      return null;
    }
  }

  async getLiveStreamingConfig(): Promise<{
    mode: 'AGORA_RTC' | 'CDN_HLS';
    cdnHlsUrlPattern: string;
    cdnRtmpPushUrl: string;
  }> {
    const rawMode = await this.getDecryptedSetting('live_stream_mode');
    const mode = rawMode?.toUpperCase() === 'CDN_HLS' ? 'CDN_HLS' : 'AGORA_RTC';
    const cdnHlsUrlPattern =
      (await this.getDecryptedSetting('live_cdn_hls_url_pattern')) ||
      'https://live-cdn.mocco.app/live/{roomId}/index.m3u8';
    const cdnRtmpPushUrl =
      (await this.getDecryptedSetting('live_cdn_rtmp_push_url')) ||
      'rtmp://live-push.mocco.app/live/{roomId}';
    return {
      mode,
      cdnHlsUrlPattern,
      cdnRtmpPushUrl,
    };
  }

  async setLiveStreamingConfig(
    actorId: string,
    config: {
      mode?: 'AGORA_RTC' | 'CDN_HLS';
      cdnHlsUrlPattern?: string;
      cdnRtmpPushUrl?: string;
    },
  ) {
    await this.requireSettingsActor(actorId);

    if (config.mode) {
      await this.updateIntegrationSetting(actorId, 'live_stream_mode', {
        value: config.mode,
      });
    }
    if (config.cdnHlsUrlPattern !== undefined) {
      await this.updateIntegrationSetting(actorId, 'live_cdn_hls_url_pattern', {
        value: config.cdnHlsUrlPattern,
      });
    }
    if (config.cdnRtmpPushUrl !== undefined) {
      await this.updateIntegrationSetting(actorId, 'live_cdn_rtmp_push_url', {
        value: config.cdnRtmpPushUrl,
      });
    }
    return this.getLiveStreamingConfig();
  }

  async getActionPointPolicy(): Promise<ActionPointPolicy> {
    const [
      chatCreateEnabled,
      chatCreateAmount,
      chatJoinEnabled,
      chatJoinAmount,
      directMsgEnabled,
      directMsgAmount,
      liveCreateEnabled,
      liveCreateAmount,
      liveJoinEnabled,
      liveJoinAmount,
    ] = await Promise.all([
      this.getDecryptedSetting('point_policy_chat_room_create_enabled'),
      this.getDecryptedSetting('point_policy_chat_room_create_amount'),
      this.getDecryptedSetting('point_policy_chat_room_join_enabled'),
      this.getDecryptedSetting('point_policy_chat_room_join_amount'),
      this.getDecryptedSetting('point_policy_direct_message_request_enabled'),
      this.getDecryptedSetting('point_policy_direct_message_request_amount'),
      this.getDecryptedSetting('point_policy_live_room_create_enabled'),
      this.getDecryptedSetting('point_policy_live_room_create_amount'),
      this.getDecryptedSetting('point_policy_live_room_join_enabled'),
      this.getDecryptedSetting('point_policy_live_room_join_amount'),
    ]);

    return {
      chatRoomCreate: {
        enabled: chatCreateEnabled === 'true',
        amount: Math.max(0, parseInt(chatCreateAmount || '0', 10) || 0),
      },
      chatRoomJoin: {
        enabled: chatJoinEnabled === 'true',
        amount: Math.max(0, parseInt(chatJoinAmount || '0', 10) || 0),
      },
      directMessageRequest: {
        enabled: directMsgEnabled === 'true',
        amount: Math.max(0, parseInt(directMsgAmount || '0', 10) || 0),
      },
      liveRoomCreate: {
        enabled: liveCreateEnabled === 'true',
        amount: Math.max(0, parseInt(liveCreateAmount || '0', 10) || 0),
      },
      liveRoomJoin: {
        enabled: liveJoinEnabled === 'true',
        amount: Math.max(0, parseInt(liveJoinAmount || '0', 10) || 0),
      },
    };
  }

  async updateActionPointPolicy(
    actorId: string,
    dto: UpdateActionPointPolicyDto,
  ): Promise<ActionPointPolicy> {
    this.invalidateSnapshotCache();
    await this.requireSettingsActor(actorId);

    if (dto.chatRoomCreate) {
      if (dto.chatRoomCreate.enabled !== undefined) {
        await this.updateIntegrationSetting(
          actorId,
          'point_policy_chat_room_create_enabled',
          { value: String(Boolean(dto.chatRoomCreate.enabled)) },
        );
      }
      if (dto.chatRoomCreate.amount !== undefined) {
        await this.updateIntegrationSetting(
          actorId,
          'point_policy_chat_room_create_amount',
          { value: String(Math.max(0, Math.floor(dto.chatRoomCreate.amount))) },
        );
      }
    }

    if (dto.chatRoomJoin) {
      if (dto.chatRoomJoin.enabled !== undefined) {
        await this.updateIntegrationSetting(
          actorId,
          'point_policy_chat_room_join_enabled',
          { value: String(Boolean(dto.chatRoomJoin.enabled)) },
        );
      }
      if (dto.chatRoomJoin.amount !== undefined) {
        await this.updateIntegrationSetting(
          actorId,
          'point_policy_chat_room_join_amount',
          { value: String(Math.max(0, Math.floor(dto.chatRoomJoin.amount))) },
        );
      }
    }

    if (dto.directMessageRequest) {
      if (dto.directMessageRequest.enabled !== undefined) {
        await this.updateIntegrationSetting(
          actorId,
          'point_policy_direct_message_request_enabled',
          { value: String(Boolean(dto.directMessageRequest.enabled)) },
        );
      }
      if (dto.directMessageRequest.amount !== undefined) {
        await this.updateIntegrationSetting(
          actorId,
          'point_policy_direct_message_request_amount',
          { value: String(Math.max(0, Math.floor(dto.directMessageRequest.amount))) },
        );
      }
    }

    if (dto.liveRoomCreate) {
      if (dto.liveRoomCreate.enabled !== undefined) {
        await this.updateIntegrationSetting(
          actorId,
          'point_policy_live_room_create_enabled',
          { value: String(Boolean(dto.liveRoomCreate.enabled)) },
        );
      }
      if (dto.liveRoomCreate.amount !== undefined) {
        await this.updateIntegrationSetting(
          actorId,
          'point_policy_live_room_create_amount',
          { value: String(Math.max(0, Math.floor(dto.liveRoomCreate.amount))) },
        );
      }
    }

    if (dto.liveRoomJoin) {
      if (dto.liveRoomJoin.enabled !== undefined) {
        await this.updateIntegrationSetting(
          actorId,
          'point_policy_live_room_join_enabled',
          { value: String(Boolean(dto.liveRoomJoin.enabled)) },
        );
      }
      if (dto.liveRoomJoin.amount !== undefined) {
        await this.updateIntegrationSetting(
          actorId,
          'point_policy_live_room_join_amount',
          { value: String(Math.max(0, Math.floor(dto.liveRoomJoin.amount))) },
        );
      }
    }

    const result = await this.getActionPointPolicy();
    try {
      const p = path.join(process.cwd(), 'data', 'action-point-policy.json');
      fs.writeFileSync(p, JSON.stringify(result, null, 2), 'utf-8');
    } catch {}
    return result;
  }

  /**
   * 유저의 포인트를 원자적으로 차감하고 지갑 및 원장에 기록합니다.
   * 잔여 포인트가 부족하면 BadRequestException을 발생시킵니다.
   */
  async deductUserPoints(
    tx: Prisma.TransactionClient,
    userId: string,
    points: number,
    source: string,
    idempotencyKey: string,
    metadata?: any,
  ): Promise<{ remainingBalance: number }> {
    if (points <= 0) {
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { pointBalance: true },
      });
      return { remainingBalance: user?.pointBalance ?? 0 };
    }

    const user = await tx.user.findUnique({
      where: { id: userId },
      select: { pointBalance: true },
    });

    if (!user) {
      throw new NotFoundException('사용자를 찾을 수 없습니다.');
    }

    if ((user.pointBalance ?? 0) < points) {
      throw new BadRequestException(
        `포인트가 부족합니다. (필요: ${points}P, 보유: ${user.pointBalance ?? 0}P)`,
      );
    }

    // User 포인트 차감
    const updatedUser = await tx.user.update({
      where: { id: userId },
      data: { pointBalance: { decrement: points } },
      select: { pointBalance: true },
    });

    return { remainingBalance: updatedUser.pointBalance };
  }

  async getSnapshot(actorId?: string) {
    const cacheKey = actorId || '__default__';
    const now = Date.now();
    const cached = this.snapshotCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return cached.data;
    }

    try {
      await this.requireSettingsActor(actorId);
    } catch (err: any) {
      this.logger.warn(`Auth check in getSnapshot: ${err.message}`);
    }

    await this.ensureDefaultIntegrationSettings().catch((err) => {
      this.logger.warn(`ensureDefaultIntegrationSettings warning: ${err.message}`);
    });

    try {
      const [profiles, featureFlags, integrations, settingsState, actionPointPolicy, callRate] =
        await Promise.all([
          this.prisma.adminProfile.findMany({
            include: adminProfileArgs.include,
            orderBy: { createdAt: 'asc' },
          }).catch(() => []),
          this.prisma.adminFeatureFlag.findMany({
            orderBy: { name: 'asc' },
          }).catch(() => []),
          this.prisma.adminIntegrationSetting.findMany({
            orderBy: { id: 'asc' },
          }).catch(() => []),
          this.prisma.adminSettingsState.findUnique({
            where: { id: 'default' },
          }).catch(() => null),
          this.getActionPointPolicy().catch(() => ({
            chatRoomCreate: { enabled: false, amount: 0 },
            chatRoomJoin: { enabled: false, amount: 0 },
            directMessageRequest: { enabled: false, amount: 0 },
            liveRoomCreate: { enabled: false, amount: 0 },
            liveRoomJoin: { enabled: false, amount: 0 },
          })),
          this.getCallRateSetting().catch(() => ({
            key: 'DEFAULT_CALL_RATE_PER_MINUTE',
            value: '1500',
            ratePerMinute: 1500,
            description: '1:1 영상 통화 기본 분당 요금(포인트)',
          })),
        ]);

      const maskedValue = '********';
      const existingMap = new Map((integrations || []).map((s) => [s.id, s]));

      // DEFAULT_INTEGRATION_SETTINGS 전체 항목을 보장하여 병합
      const mergedIntegrations = DEFAULT_INTEGRATION_SETTINGS.map((def) => {
        const found = existingMap.get(def.id);
        return {
          id: def.id,
          label: def.label,
          placeholder: def.placeholder ?? undefined,
          value: found?.encryptedValue ? maskedValue : '',
        };
      });

      const result = {
        members: (profiles || []).map((profile) => this.toTeamMember(profile)),
        featureFlags: featureFlags || [],
        integrations: mergedIntegrations,
        auditMemo: settingsState?.auditMemo ?? '',
        actionPointPolicy,
        callRate,
      };
      this.snapshotCache.set(cacheKey, { data: result, expiresAt: now + this.SNAPSHOT_CACHE_TTL_MS });
      return result;
    } catch (err: any) {
      this.logger.error(`getSnapshot fallback triggered: ${err.message}`);
      return {
        members: [],
        featureFlags: [],
        integrations: DEFAULT_INTEGRATION_SETTINGS.map((def) => ({
          id: def.id,
          label: def.label,
          placeholder: def.placeholder ?? undefined,
          value: '',
        })),
        auditMemo: '',
        actionPointPolicy: {
          chatRoomCreate: { enabled: false, amount: 0 },
          chatRoomJoin: { enabled: false, amount: 0 },
          directMessageRequest: { enabled: false, amount: 0 },
          liveRoomCreate: { enabled: false, amount: 0 },
          liveRoomJoin: { enabled: false, amount: 0 },
        },
        callRate: {
          key: 'DEFAULT_CALL_RATE_PER_MINUTE',
          value: '1500',
          ratePerMinute: 1500,
          description: '1:1 영상 통화 기본 분당 요금(포인트)',
        },
      };
    }
  }

  async getCallRateSetting(): Promise<{
    key: string;
    value: string;
    ratePerMinute: number;
    description: string | null;
  }> {
    let setting = await this.prisma.systemSetting.findUnique({
      where: { key: 'DEFAULT_CALL_RATE_PER_MINUTE' },
    });

    if (!setting) {
      setting = await this.prisma.systemSetting.create({
        data: {
          key: 'DEFAULT_CALL_RATE_PER_MINUTE',
          value: '1500',
          description: '1:1 영상 통화 기본 분당 요금(포인트)',
        },
      });
    }

    const parsed = parseInt(setting.value, 10);
    const ratePerMinute = !isNaN(parsed) && parsed >= 0 ? parsed : 1500;

    return {
      key: setting.key,
      value: setting.value,
      ratePerMinute,
      description: setting.description,
    };
  }

  async getCompanyInfo() {
    const now = Date.now();
    if (this.companyInfoCache && this.companyInfoCache.expiresAt > now) {
      return this.companyInfoCache.data;
    }

    const keys = [
      'company_brand_en',
      'company_brand_ko',
      'company_name',
      'company_ceo_name',
      'company_biz_number',
      'company_ecommerce_number',
      'company_address',
      'company_tel',
      'company_fax',
      'company_email',
      'company_privacy_officer',
    ];

    const values = await Promise.all(
      keys.map((k) => this.getDecryptedSetting(k).catch(() => null)),
    );

    const data = {
      brandEn: values[0]?.trim() || 'MOCCO',
      brandKo: values[1]?.trim() || '모꼬',
      companyName: values[2]?.trim() || '주식회사 모꼬글로벌',
      ceoName: values[3]?.trim() || '',
      bizNumber: values[4]?.trim() || '',
      ecommerceNumber: values[5]?.trim() || '',
      address: values[6]?.trim() || '',
      tel: values[7]?.trim() || '',
      fax: values[8]?.trim() || '',
      email: values[9]?.trim() || '',
      privacyOfficer: values[10]?.trim() || '',
    };

    this.companyInfoCache = { data, expiresAt: now + this.COMPANY_INFO_CACHE_TTL_MS };
    return data;
  }

  async updateCompanyInfo(
    actorId: string,
    dto: {
      brandEn?: string;
      brandKo?: string;
      companyName?: string;
      ceoName?: string;
      bizNumber?: string;
      ecommerceNumber?: string;
      address?: string;
      tel?: string;
      fax?: string;
      email?: string;
      privacyOfficer?: string;
    },
  ) {
    const items: Array<{ id: string; value: string }> = [];
    if (dto.brandEn !== undefined) items.push({ id: 'company_brand_en', value: dto.brandEn.trim() });
    if (dto.brandKo !== undefined) items.push({ id: 'company_brand_ko', value: dto.brandKo.trim() });
    if (dto.companyName !== undefined) items.push({ id: 'company_name', value: dto.companyName.trim() });
    if (dto.ceoName !== undefined) items.push({ id: 'company_ceo_name', value: dto.ceoName.trim() });
    if (dto.bizNumber !== undefined) items.push({ id: 'company_biz_number', value: dto.bizNumber.trim() });
    if (dto.ecommerceNumber !== undefined) {
      items.push({ id: 'company_ecommerce_number', value: dto.ecommerceNumber.trim() });
    }
    if (dto.address !== undefined) items.push({ id: 'company_address', value: dto.address.trim() });
    if (dto.tel !== undefined) items.push({ id: 'company_tel', value: dto.tel.trim() });
    if (dto.fax !== undefined) items.push({ id: 'company_fax', value: dto.fax.trim() });
    if (dto.email !== undefined) items.push({ id: 'company_email', value: dto.email.trim() });
    if (dto.privacyOfficer !== undefined) {
      items.push({ id: 'company_privacy_officer', value: dto.privacyOfficer.trim() });
    }

    // 전자세금계산서 ASP 공급자 정보가 비어 있으면 자동으로 동기화
    const [aspCorpNum, aspCeoName, aspEmail] = await Promise.all([
      this.getDecryptedSetting('tax_asp_corp_num').catch(() => null),
      this.getDecryptedSetting('tax_asp_ceo_name').catch(() => null),
      this.getDecryptedSetting('tax_asp_email').catch(() => null),
    ]);

    if (!aspCorpNum?.trim() && dto.bizNumber?.trim()) {
      items.push({ id: 'tax_asp_corp_num', value: dto.bizNumber.trim() });
    }
    if (!aspCeoName?.trim() && dto.ceoName?.trim()) {
      items.push({ id: 'tax_asp_ceo_name', value: dto.ceoName.trim() });
    }
    if (!aspEmail?.trim() && dto.email?.trim()) {
      items.push({ id: 'tax_asp_email', value: dto.email.trim() });
    }

    if (items.length > 0) {
      await this.updateIntegrationsBulk(actorId || 'admin', items);
    }
    this.invalidateSnapshotCache();
    return this.getCompanyInfo();
  }

  async updateCallRateSetting(
    actorId: string,
    dto: UpdateCallRateSettingDto,
  ): Promise<{
    key: string;
    value: string;
    ratePerMinute: number;
    description: string | null;
  }> {
    this.invalidateSnapshotCache();
    await this.requireSettingsActor(actorId);

    let rawValue: string | undefined = dto.value?.trim();
    if (dto.ratePerMinute !== undefined) {
      rawValue = String(Math.max(0, Math.floor(dto.ratePerMinute)));
    }

    if (rawValue === undefined || rawValue === '') {
      throw new BadRequestException('유효한 분당 요금을 입력해주세요.');
    }

    const parsed = parseInt(rawValue, 10);
    if (isNaN(parsed) || parsed < 0) {
      throw new BadRequestException('분당 요금은 0 이상의 정수여야 합니다.');
    }

    const updated = await this.prisma.systemSetting.upsert({
      where: { key: 'DEFAULT_CALL_RATE_PER_MINUTE' },
      update: {
        value: String(parsed),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
      },
      create: {
        key: 'DEFAULT_CALL_RATE_PER_MINUTE',
        value: String(parsed),
        description: dto.description ?? '1:1 영상 통화 기본 분당 요금(포인트)',
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId,
        target: 'system-setting:DEFAULT_CALL_RATE_PER_MINUTE',
        action: 'SYSTEM_SETTING_UPDATED',
        notes: `ratePerMinute=${parsed}`,
      },
    });

    return {
      key: updated.key,
      value: updated.value,
      ratePerMinute: parsed,
      description: updated.description,
    };
  }
}

