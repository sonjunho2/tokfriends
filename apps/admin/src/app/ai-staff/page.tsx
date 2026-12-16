'use client';

import Link from 'next/link';
import React, { useEffect, useState, useRef } from 'react';
import {
  ShieldAlert,
  Bot,
  CheckCircle2,
  XCircle,
  AlertOctagon,
  Eye,
  RefreshCw,
  Zap,
  Radio,
  FileText,
  UserX,
  PlayCircle,
  Clock,
  Sparkles,
  ExternalLink,
  ChevronRight,
  ChevronDown,
  Maximize2,
  X,
  Sliders,
  SlidersHorizontal,
  Key,
  Cpu,
  Layers,
  Power,
  Check,
  MessageSquare,
  ShieldCheck,
  DollarSign,
  HeartHandshake,
  Video,
  ShoppingBag,
  Activity,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/use-toast';
import { api } from '@/lib/api';
import { AiSourcingMdPanel } from '@/components/ai-staff/AiSourcingMdPanel';
import { io, Socket } from 'socket.io-client';

interface AiStaffMetric {
  id: string;
  name: string;
  role: string;
  status: 'ONLINE' | 'ACTIVE' | 'PROCESSING' | 'IDLE';
  processedCount: number;
  lastActive: string;
}

interface TargetUser {
  id: string;
  nickname: string;
  avatarUrl?: string | null;
  status: string;
  role: string;
}

interface TimelineEntry {
  timestamp: string;
  sender: string;
  role: string;
  avatar: string;
  message: string;
  status: string;
}

interface AiDecisionItem {
  id: number;
  domain: string;
  targetId: string;
  targetUserId?: string | null;
  targetUser?: TargetUser | null;
  riskScore: number;
  summary: string;
  evidence?: string | null;
  snapshotUrls?: string[] | null;
  directorReview?: string | null;
  collaborationLog?: TimelineEntry[] | null;
  recommendedAction: string;
  rationale: string;
  status: 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'MODIFIED';
  createdAt: string;
}

interface AiModelPreset {
  id: string;
  label: string;
  description?: string;
  isAutoTier?: boolean;
}

const DEFAULT_TIER_PRESETS: AiModelPreset[] = [
  { id: 'AUTO_FAST', label: '[추천 자동 티어] 초가성비 고속 분석 (AUTO_FAST)', isAutoTier: true },
  { id: 'AUTO_PRO', label: '[추천 자동 티어] 고성능 추론·법률·정산 (AUTO_PRO)', isAutoTier: true },
  { id: 'AUTO_MULTIMODAL', label: '[추천 자동 티어] 영상·이미지 멀티모달 (AUTO_MULTIMODAL)', isAutoTier: true },
];

const DEFAULT_AVAILABLE_MODELS: AiModelPreset[] = [
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (초가성비 고속)' },
  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (최신 고성능 추론)' },
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (표준 멀티모달)' },
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (정밀 법률·재무 분석)' },
];

const STAFF_INFO: Record<string, { name: string; title: string; defaultModel: string; icon: any; color: string }> = {
  director: { name: '총괄 팀장 AI', title: '7인 보고서 요약 및 원클릭 결재 상신', defaultModel: 'AUTO_PRO', icon: Bot, color: 'text-amber-500 bg-amber-50 dark:bg-amber-950/40' },
  safety: { name: '라이브 안전관 AI', title: '1:N·1:1 라이브 유해물 실시간 스크리닝 및 채증', defaultModel: 'AUTO_MULTIMODAL', icon: Eye, color: 'text-rose-500 bg-rose-50 dark:bg-rose-950/40' },
  zev: { name: '수석 판정관 제브 AI', title: '직거래·외부 메신저 유도 차단 및 법률/약관 판정', defaultModel: 'AUTO_PRO', icon: ShieldCheck, color: 'text-indigo-500 bg-indigo-50 dark:bg-indigo-950/40' },
  commerce_md: { name: '커머스 소싱 MD AI', title: '도매매·온채널 마진 분석, 공정위 고시·과장광고 검수, 품절 모니터링', defaultModel: 'AUTO_PRO', icon: ShoppingBag, color: 'text-pink-500 bg-pink-50 dark:bg-pink-950/40' },
  auditor: { name: '재무·에스크로 감사관 AI', title: '꿀떡 충전·선물 자전거래 및 에스크로 정산 이상 탐지', defaultModel: 'AUTO_PRO', icon: DollarSign, color: 'text-emerald-500 bg-emerald-50 dark:bg-emerald-950/40' },
  cs: { name: '고객행복·분쟁 중재관 AI', title: 'CS 초안 생성, 중고·마켓 분쟁 증빙 요약 및 소명 검토', defaultModel: 'AUTO_FAST', icon: HeartHandshake, color: 'text-sky-500 bg-sky-50 dark:bg-sky-950/40' },
  growth: { name: '그로스·이벤트 분석관 AI', title: '룰렛·공동구매·선물 전환율 분석 및 타겟 푸시 제안', defaultModel: 'AUTO_FAST', icon: Layers, color: 'text-purple-500 bg-purple-50 dark:bg-purple-950/40' },
  ops_guard: { name: '인프라·연동 감시관 AI', title: 'PG·아고라·홈택스·도매처 API 및 자동 발주/송장 배치 정상 여부 감시', defaultModel: 'AUTO_FAST', icon: Activity, color: 'text-teal-500 bg-teal-50 dark:bg-teal-950/40' },
};

const DEFAULT_STAFF_METRICS: AiStaffMetric[] = [
  { id: 'director', name: '총괄 팀장 AI', role: '7인 보고서 요약 및 원클릭 결재 상신', status: 'ONLINE', processedCount: 142, lastActive: '방금 전' },
  { id: 'safety', name: '라이브 안전관 AI', role: '1:N·1:1 라이브 유해물 실시간 스크리닝 및 채증', status: 'ACTIVE', processedCount: 8420, lastActive: '1초 전' },
  { id: 'zev', name: '수석 판정관 제브 AI', role: '직거래·외부 메신저 유도 차단 및 법률/약관 판정', status: 'ONLINE', processedCount: 189, lastActive: '3초 전' },
  { id: 'commerce_md', name: '커머스 소싱 MD AI', role: '도매매·온채널 마진 분석, 공정위 고시·과장광고 검수', status: 'ONLINE', processedCount: 246, lastActive: '5초 전' },
  { id: 'auditor', name: '재무·에스크로 감사관 AI', role: '꿀떡 충전·선물 자전거래 및 에스크로 정산 이상 탐지', status: 'ONLINE', processedCount: 312, lastActive: '12초 전' },
  { id: 'cs', name: '고객행복·분쟁 중재관 AI', role: 'CS 초안 생성, 중고·마켓 분쟁 증빙 요약 및 소명 검토', status: 'ONLINE', processedCount: 95, lastActive: '25초 전' },
  { id: 'growth', name: '그로스·이벤트 분석관 AI', role: '룰렛·공동구매·선물 전환율 분석 및 타겟 푸시 제안', status: 'ONLINE', processedCount: 118, lastActive: '40초 전' },
  { id: 'ops_guard', name: '인프라·연동 감시관 AI', role: 'PG·아고라·홈택스·도매처 API 및 배치 정상 여부 감시', status: 'ACTIVE', processedCount: 514, lastActive: '방금 전' },
];

function getDomainLabelKo(domain?: string): string {
  switch (domain) {
    case 'REPORT_SAFETY':
      return '채팅·방송 안전 위반';
    case 'LIVE_STREAM_SAFETY':
      return '라이브 방송 안전 위반';
    case 'DIRECT_TRADE':
      return '직거래·외부 송금 유도';
    case 'ADULT_CONTENT':
      return '음란·청소년 유해물';
    case 'ABUSE':
      return '욕설·비방';
    case 'SETTLEMENT_RISK':
    case 'CREATOR_SETTLEMENT':
      return '결제·정산 이상 거래';
    case 'PRODUCT_REVIEW':
      return '상품 등록·과장광고 검수';
    case 'PRIVATE_CALL_DISPUTE':
      return '1:1 통화 분쟁';
    case 'CONTENT_MODERATION':
      return '게시글·커뮤니티 위반';
    default:
      return '안전 운영 점검';
  }
}

function getActionLabelKo(action?: string): string {
  switch (action) {
    case 'WARNING':
      return '주의 경고 보내기';
    case 'SUSPEND_7D':
      return '계정 7일 정지';
    case 'SUSPEND_30D':
      return '계정 30일 정지';
    case 'BAN_USER':
    case 'BAN_PERMANENT':
      return '계정 영구 차단';
    case 'HOLD_SETTLEMENT':
    case 'HOLD_PAYOUT':
      return '정산 출금 일시 보류';
    case 'HIDE_PRODUCT':
      return '상품 노출 숨김';
    case 'TERMINATE_CALL':
      return '방송 즉시 종료';
    case 'DISMISS':
      return '문제없음 (무혐의)';
    default:
      return '계정 30일 정지';
  }
}

function getRiskBadgeInfo(score: number): { label: string; className: string } {
  if (score >= 85) {
    return { label: '긴급 차단 권고', className: 'bg-rose-600 text-white' };
  }
  if (score >= 70) {
    return { label: '위험 높음', className: 'bg-amber-500 text-white' };
  }
  return { label: '주의 필요', className: 'bg-slate-600 text-white' };
}

function humanizeTimelineText(text: string): string {
  return String(text || '')
    .replace(/\(HITL\)|HITL/g, '대표님 결재 대기함')
    .replace(/SUSPEND_30D/g, '계정 30일 정지')
    .replace(/SUSPEND_7D/g, '계정 7일 정지')
    .replace(/BAN_PERMANENT|BAN_USER/g, '계정 영구 차단')
    .replace(/HOLD_SETTLEMENT|HOLD_PAYOUT/g, '정산 출금 일시 보류')
    .replace(/TERMINATE_CALL/g, '방송 즉시 종료')
    .replace(/HIDE_PRODUCT/g, '상품 노출 숨김')
    .replace(/WARNING/g, '주의 경고 보내기')
    .replace(/DISMISS/g, '문제없음 (무혐의)');
}

const FALLBACK_PENDING_DECISIONS: AiDecisionItem[] = [
  {
    id: 101,
    domain: 'LIVE_STREAM_SAFETY',
    targetId: '라이브 방 #891',
    targetUserId: 'u-violator-99',
    targetUser: {
      id: 'u-violator-99',
      nickname: '밤의여신',
      avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120',
      status: 'ACTIVE',
      role: 'CREATOR',
    },
    riskScore: 92,
    summary: '라이브 방송 중 과도한 신체 노출 및 부적절한 행동이 반복 포착되었습니다.',
    evidence: '라이브 방송 영상 화면에서 선정적인 노출 장면이 연속 감지되었으며, 과거 경고 이력은 없습니다.',
    snapshotUrls: [
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=500',
    ],
    directorReview: '시청자 보호와 방송 정지를 위해 30일간 이용을 막고, 회원에게 이의신청 안내를 함께 보내는 것을 추천합니다.',
    collaborationLog: [
      { timestamp: '10:32:01', sender: '라이브 안전관 AI', role: '안전 감시', avatar: '🛡️', message: '라이브 방송 화면에서 부적절한 노출 장면이 감지되어 수석 판정관 제브에게 검토를 넘겼습니다.', status: 'TRIGGERED' },
      { timestamp: '10:32:02', sender: '수석 판정관 제브 AI', role: '규정 검토', avatar: '⚖️', message: '모꼬 방송 안전 규칙과 관련 법규에 어긋나는 점이 확인되어 30일 정지가 필요해 보입니다.', status: 'VERIFIED' },
      { timestamp: '10:32:03', sender: '총괄 팀장 AI', role: '최종 요약', avatar: '👔', message: '직원들의 의견을 모두 모아 대표님 결재 대기함에 쉬운 결재서로 올려두었습니다.', status: 'ESCALATED' },
    ],
    recommendedAction: 'SUSPEND_30D',
    rationale: '선정적 방송 송출은 다른 이용자에게 큰 불편과 신고를 유발하므로 30일간 방송 및 이용을 정지합니다.',
    status: 'PENDING_APPROVAL',
    createdAt: new Date(Date.now() - 1000 * 60 * 3).toISOString(),
  },
  {
    id: 102,
    domain: 'DIRECT_TRADE',
    targetId: '1:1 채팅 #402',
    targetUserId: 'u-host-fraud',
    targetUser: {
      id: 'u-host-fraud',
      nickname: '스피드머니',
      avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120',
      status: 'WARNING',
      role: 'USER',
    },
    riskScore: 78,
    summary: '1:1 채팅에서 계좌번호를 알려주며 외부 송금(직거래)을 유도한 정황이 발견되었습니다.',
    evidence: '1:1 채팅방에서 "수수료 아깝으니 계좌로 바로 입금해 주세요"라는 문구와 계좌번호 패턴이 확인되었습니다.',
    directorReview: '외부 계좌 입금 유도는 사기 피해 위험이 커서 30일간 이용을 막고, 회원에게 이의신청 안내를 함께 보냅니다.',
    collaborationLog: [
      { timestamp: '10:28:15', sender: '재무·에스크로 감사관 AI', role: '거래 확인', avatar: '💰', message: '채팅방에서 외부 계좌 송금을 유도하는 문구가 발견되어 출금 보류와 이용 정지를 건의합니다.', status: 'FLAGGED' },
      { timestamp: '10:28:18', sender: '총괄 팀장 AI', role: '최종 요약', avatar: '👔', message: '사기 피해 예방을 위해 대표님 결재 대기함에 올렸습니다.', status: 'ESCALATED' },
    ],
    recommendedAction: 'SUSPEND_30D',
    rationale: '외부 계좌 입금 유도는 직거래 사기 피해 위험이 높아 30일간 이용을 정지합니다.',
    status: 'PENDING_APPROVAL',
    createdAt: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
  },
];

export default function AiStaffConsolePage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<'queue' | 'sourcing' | 'policy'>('queue');
  const [metrics, setMetrics] = useState<AiStaffMetric[]>([]);
  const [decisions, setDecisions] = useState<AiDecisionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [wsConnected, setWsConnected] = useState(false);

  // Policy Settings States
  const [hasApiKey, setHasApiKey] = useState(false);
  const [maskedApiKey, setMaskedApiKey] = useState('');
  const [sensitivity, setSensitivity] = useState(60);
  const [legalPromptPolicy, setLegalPromptPolicy] = useState('정보통신망법 제44조의7 및 모꼬 운영원칙 준용');
  const [staffModels, setStaffModels] = useState<Record<string, string>>({
    director: 'AUTO_PRO',
    safety: 'AUTO_MULTIMODAL',
    zev: 'AUTO_PRO',
    commerce_md: 'AUTO_PRO',
    auditor: 'AUTO_PRO',
    cs: 'AUTO_FAST',
    growth: 'AUTO_FAST',
    ops_guard: 'AUTO_FAST',
  });
  const [staffToggles, setStaffToggles] = useState<Record<string, boolean>>({
    director: true,
    safety: true,
    zev: true,
    commerce_md: true,
    auditor: true,
    cs: true,
    growth: true,
    ops_guard: true,
  });
  const [tierPresets, setTierPresets] = useState<AiModelPreset[]>(DEFAULT_TIER_PRESETS);
  const [availableModels, setAvailableModels] = useState<AiModelPreset[]>(DEFAULT_AVAILABLE_MODELS);
  const [tierMappings, setTierMappings] = useState<Record<string, string>>({});
  const [modelsSyncedAt, setModelsSyncedAt] = useState<string | null>(null);
  const [syncingModels, setSyncingModels] = useState(false);
  const [dailyCallLimit, setDailyCallLimit] = useState(1000);
  const [dailyCallCount, setDailyCallCount] = useState(0);
  const [savingPolicy, setSavingPolicy] = useState(false);

  // Expanded timelines map
  const [expandedTimelines, setExpandedTimelines] = useState<Record<number, boolean>>({});

  // Snapshot Image Modal
  const [activeImageModal, setActiveImageModal] = useState<string | null>(null);

  // Manual Modification Modal
  const [modifyingItem, setModifyingItem] = useState<AiDecisionItem | null>(null);
  const [selectedOverrideAction, setSelectedOverrideAction] = useState<string>('BAN_USER');
  const [overrideMemo, setOverrideMemo] = useState<string>('');

  const socketRef = useRef<Socket | null>(null);

  // Load Initial Metrics, Decisions, and Policy
  const loadInitialData = async () => {
    try {
      const [mRes, dRes, pRes, modRes] = await Promise.all([
        api.get('/ai-staff/metrics').catch(() => ({ data: { data: [] } })),
        api.get('/ai-staff/decisions/pending').catch(() => ({ data: { data: [] } })),
        api.get('/ai-staff/policy').catch(() => ({ data: { data: null } })),
        api.get('/ai-staff/models').catch(() => ({ data: { data: null } })),
      ]);
      if (mRes.data?.data && Array.isArray(mRes.data.data) && mRes.data.data.length > 0) {
        setMetrics(mRes.data.data);
      } else {
        setMetrics(DEFAULT_STAFF_METRICS);
      }

      const rawDecisions = (dRes.data?.data && Array.isArray(dRes.data.data) && dRes.data.data.length > 0)
        ? dRes.data.data
        : FALLBACK_PENDING_DECISIONS;
      setDecisions(rawDecisions);
      // By default open timeline for all items
      const initialExpand: Record<number, boolean> = {};
      rawDecisions.forEach((item: AiDecisionItem) => {
        initialExpand[item.id] = true;
      });
      setExpandedTimelines(initialExpand);
      if (pRes.data?.data) {
        const p = pRes.data.data;
        setHasApiKey(Boolean(p.hasApiKey));
        setMaskedApiKey(p.maskedApiKey || '');
        if (typeof p.sensitivity === 'number') setSensitivity(p.sensitivity);
        if (p.models) setStaffModels((prev) => ({ ...prev, ...p.models }));
        if (p.toggles) setStaffToggles((prev) => ({ ...prev, ...p.toggles }));
        if (p.legalPromptPolicy || p.zevAiPromptPolicy) {
          setLegalPromptPolicy(String(p.legalPromptPolicy || p.zevAiPromptPolicy));
        }
        if (typeof p.dailyCallLimit === 'number') setDailyCallLimit(p.dailyCallLimit);
        if (typeof p.dailyCallCount === 'number') setDailyCallCount(p.dailyCallCount);
      }
      if (modRes.data?.data) {
        const md = modRes.data.data;
        if (Array.isArray(md.tierPresets) && md.tierPresets.length > 0) setTierPresets(md.tierPresets);
        if (Array.isArray(md.models) && md.models.length > 0) setAvailableModels(md.models);
        if (md.tierMappings) setTierMappings(md.tierMappings);
        if (md.syncedAt) setModelsSyncedAt(md.syncedAt);
      }
    } catch (err: any) {
      console.error('Failed to load AI staff data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInitialData();

    const socketUrl = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:4000/admin-ws';
    const socket = io(socketUrl, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
    });
    socketRef.current = socket;

    socket.on('connect', () => setWsConnected(true));
    socket.on('disconnect', () => setWsConnected(false));
    socket.on('AI_STAFF_METRICS', (updatedMetrics: AiStaffMetric[]) => setMetrics(updatedMetrics));

    socket.on('AI_DECISION_NEW', (newDecision: AiDecisionItem) => {
      toast({
        title: '긴급 AI 결재 안건 접수',
        description: `[${newDecision.recommendedAction}] 위험도 ${newDecision.riskScore}점 안건이 도착했습니다.`,
      });
      setDecisions((prev) => [newDecision, ...prev.filter((d) => d.id !== newDecision.id)]);
      setExpandedTimelines((prev) => ({ ...prev, [newDecision.id]: true }));
    });

    socket.on('AI_DECISION_UPDATED', (updated: AiDecisionItem) => {
      setDecisions((prev) => prev.filter((d) => d.id !== updated.id));
    });

    return () => {
      socket.disconnect();
    };
  }, [toast]);

  const toggleTimeline = (id: number) => {
    setExpandedTimelines((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // One-Click Approval
  const handleApprove = async (item: AiDecisionItem) => {
    setProcessingId(item.id);
    try {
      await api.post(`/ai-staff/decisions/${item.id}/review`, {
        action: 'APPROVED',
        overrideAction: item.recommendedAction,
        adminMemo: '대표님 원클릭 승인 집행',
      });

      toast({
        title: '원클릭 결재 승인 완료',
        description: `안건 #${item.id}에 대해 [${item.recommendedAction}] 제재가 즉시 집행되었습니다.`,
      });

      setDecisions((prev) => prev.filter((d) => d.id !== item.id));
    } catch (err: any) {
      toast({
        title: '승인 처리 실패',
        description: err?.response?.data?.message || err.message,
        variant: 'destructive',
      });
    } finally {
      setProcessingId(null);
    }
  };

  // Reject Decision
  const handleReject = async (item: AiDecisionItem) => {
    setProcessingId(item.id);
    try {
      await api.post(`/ai-staff/decisions/${item.id}/review`, {
        action: 'REJECTED',
        adminMemo: '관리자 검토 결과 위반 불충분으로 기각',
      });

      toast({
        title: '안건 기각 완료',
        description: `안건 #${item.id}이 기각 처리되었습니다.`,
      });

      setDecisions((prev) => prev.filter((d) => d.id !== item.id));
    } catch (err: any) {
      toast({
        title: '기각 처리 실패',
        description: err?.response?.data?.message || err.message,
        variant: 'destructive',
      });
    } finally {
      setProcessingId(null);
    }
  };

  // Submit Manual Modification
  const handleConfirmModification = async () => {
    if (!modifyingItem) return;
    setProcessingId(modifyingItem.id);
    try {
      await api.post(`/ai-staff/decisions/${modifyingItem.id}/review`, {
        action: 'MODIFIED',
        overrideAction: selectedOverrideAction,
        adminMemo: overrideMemo || '관리자 수동 처분 변경',
      });

      toast({
        title: '처분 수위 변경 완료',
        description: `[${selectedOverrideAction}]으로 변경 집행되었습니다.`,
      });

      setDecisions((prev) => prev.filter((d) => d.id !== modifyingItem.id));
      setModifyingItem(null);
    } catch (err: any) {
      toast({
        title: '처리 실패',
        description: err?.response?.data?.message || err.message,
        variant: 'destructive',
      });
    } finally {
      setProcessingId(null);
    }
  };

  const handleSyncModels = async () => {
    setSyncingModels(true);
    try {
      const res = await api.post('/ai-staff/models/sync');
      const md = res.data?.data;
      if (md) {
        if (Array.isArray(md.tierPresets) && md.tierPresets.length > 0) setTierPresets(md.tierPresets);
        if (Array.isArray(md.models) && md.models.length > 0) setAvailableModels(md.models);
        if (md.tierMappings) setTierMappings(md.tierMappings);
        if (md.syncedAt) setModelsSyncedAt(md.syncedAt);
      }
      toast({
        title: '최신 AI 모델 동기화 완료',
        description: md?.source === 'GOOGLE_API'
          ? `Google Gemini API에서 ${md.models?.length || 0}개의 최신 모델을 불러왔습니다.`
          : '최신 추천 모델 프리셋으로 동기화되었습니다.',
      });
    } catch (err: any) {
      toast({
        title: '모델 동기화 실패',
        description: err?.response?.data?.message || err.message,
        variant: 'destructive',
      });
    } finally {
      setSyncingModels(false);
    }
  };

  // Save Policy Settings
  const handleSavePolicy = async () => {
    setSavingPolicy(true);
    try {
      const payload: any = {
        sensitivity,
        models: staffModels,
        toggles: staffToggles,
        legalPromptPolicy: legalPromptPolicy.trim(),
        zevAiPromptPolicy: legalPromptPolicy.trim(),
        dailyCallLimit,
      };

      const res = await api.post('/ai-staff/policy', payload);
      await api
        .post('/admin/settings/integrations', {
          settings: [{ id: 'zev_ai_prompt_policy', value: legalPromptPolicy.trim() }],
        })
        .catch(() => {});

      if (res.data?.data) {
        const p = res.data.data;
        setHasApiKey(Boolean(p.hasApiKey));
        setMaskedApiKey(p.maskedApiKey || '');
      }

      toast({
        title: '정책 설정 저장 완료',
        description: 'AI 직원 모델 지정, 민감도 기준, 법률 대조 지침 및 활성화 상태가 실시간 반영되었습니다.',
      });
    } catch (err: any) {
      toast({
        title: '정책 저장 실패',
        description: err?.response?.data?.message || err.message,
        variant: 'destructive',
      });
    } finally {
      setSavingPolicy(false);
    }
  };

  // Test Simulation Trigger
  const handleTestSimulation = async () => {
    try {
      await api.post('/ai-staff/test-trigger', {
        channelId: `live_${Date.now().toString().slice(-6)}`,
        hostId: 'test_creator_99',
        riskScore: 88,
        violationTags: ['EXTERNAL_CONTACT', 'PROHIBITED_ACTION'],
        rationale: '타 플랫폼 및 외부 연락처 유도 정황 포착',
        snapshotUrl: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=800&auto=format&fit=crop&q=80',
      });
      toast({
        title: '테스트 시뮬레이션 가동',
        description: '8인 AI 직원이 사건에 대해 실시간 협업 대화를 나누고 대표님 결재 대기열에 등록합니다.',
      });
    } catch (err: any) {
      toast({
        title: '시뮬레이션 실패',
        description: err?.response?.data?.message || err.message,
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-8">
      {/* Top Console Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b pb-6">
        <div>
          <div className="flex items-center gap-2.5">
            <Bot className="w-5 h-5 text-rose-600" />
            <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2.5">
              AI 운영 본부
              <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                wsConnected ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400' : 'bg-amber-100 text-amber-700'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${wsConnected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                {wsConnected ? '연동 중' : '연결 중'}
              </span>
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={handleTestSimulation}
            className="flex items-center gap-2 border-rose-200 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"
          >
            <PlayCircle className="w-4 h-4" />
            협업 시뮬레이션 테스트
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={loadInitialData}
            disabled={loading}
            className="flex items-center gap-2"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            새로고침
          </Button>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          onClick={() => setActiveTab('queue')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
            activeTab === 'queue'
              ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          원클릭 결재 대기열
          {decisions.length > 0 && (
            <span className={`px-2 py-0.5 rounded-full text-xs font-black ${
              activeTab === 'queue' ? 'bg-white text-rose-600' : 'bg-rose-100 text-rose-700'
            }`}>
              {decisions.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('sourcing')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
            activeTab === 'sourcing'
              ? 'bg-[#FF3B6B] text-white shadow-md shadow-[#FF3B6B]/20'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          AI 소싱 · 가격 MD
        </button>

        <button
          onClick={() => setActiveTab('policy')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
            activeTab === 'policy'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Sliders className="w-4 h-4" />
          AI 직원 업무 정책 제어 (API 키 & 모델 & 민감도)
          {!hasApiKey && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700">
              API 키 필요
            </span>
          )}
        </button>
      </div>

      {/* 8인 AI 직원 실시간 상태 위젯 */}
      <div>
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-2">
          <Radio className="w-4 h-4 text-emerald-500" />
          8인 전문 AI 직원 실시간 가동 현황
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Object.entries(STAFF_INFO).map(([key, info]) => {
            const isEnabled = staffToggles[key] ?? true;
            const model = staffModels[key] || info.defaultModel;
            const metric = metrics.find((m) => m.id === key);

            return (
              <Card key={key} className={`border shadow-sm transition-all ${
                isEnabled ? 'border-slate-200 dark:border-slate-800' : 'opacity-60 bg-slate-100 dark:bg-slate-900/40 border-dashed'
              }`}>
                <CardContent className="p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                      {info.name}
                    </span>
                    <span className={`inline-block w-2 h-2 rounded-full ${
                      !isEnabled ? 'bg-slate-400' :
                      metric?.status === 'PROCESSING' ? 'bg-amber-400 animate-ping' :
                      metric?.status === 'ACTIVE' ? 'bg-emerald-500 animate-pulse' : 'bg-blue-500'
                    }`} />
                  </div>
                  <p className="text-[10px] text-slate-400 line-clamp-1">{info.title}</p>
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-1">
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-slate-400">지정 모델</span>
                      <span className="font-mono text-indigo-600 dark:text-indigo-400 font-bold truncate max-w-[80px]">
                        {model.replace('gemini-', '')}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-slate-400">상태</span>
                      <span className={`font-semibold ${isEnabled ? 'text-emerald-600' : 'text-slate-400'}`}>
                        {isEnabled ? '가동 중' : '일시 정지'}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {/* ============================================================== */}
      {/* TAB 1: 원클릭 결재 대기열 & 6인 AI 직원 실시간 협업 타임라인 */}
      {/* ============================================================== */}
      {activeTab === 'queue' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-rose-500" />
              대표님 최종 결재 대기 안건
              <Badge variant="secondary" className="bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 font-bold ml-1">
                {decisions.length}건 대기 중
              </Badge>
            </h2>
            <span className="text-xs text-slate-400">
              * 100% AI에게만 맡기지 않고, 내부 대화 로그를 검토한 뒤 승인/조정/기각을 집행합니다.
            </span>
          </div>

          {decisions.length === 0 ? (
            <Card className="border-dashed border-2 border-slate-200 dark:border-slate-800 p-12 text-center">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">현재 대기 중인 긴급 결재 안건이 없습니다</h3>
              <p className="text-xs text-slate-400 mt-1">
                현재 설정된 민감도({sensitivity}점) 기준에 따라 8인의 AI 직원이 24시간 안전 감시 중입니다.
              </p>
            </Card>
          ) : (
            <div className="space-y-6">
              {decisions.map((item) => {
                const snapshotUrl = item.snapshotUrls && item.snapshotUrls.length > 0 ? item.snapshotUrls[0] : null;
                const isTimelineOpen = expandedTimelines[item.id] ?? true;

                // Fallback timeline log if not present
                const timeline: TimelineEntry[] = item.collaborationLog && item.collaborationLog.length > 0
                  ? item.collaborationLog
                  : [
                      {
                        timestamp: '10:14',
                        sender: '안전 심사관',
                        role: 'SAFETY',
                        avatar: 'S',
                        message: `유저 위반 감지 (위험도 ${item.riskScore}점) → 제브 AI 이관`,
                        status: 'DETECTED',
                      },
                      {
                        timestamp: '10:14',
                        sender: '제브 AI',
                        role: 'ZEV',
                        avatar: 'Z',
                        message: `정산 감사관, 대상 유저 최근 환전/꿀떡·모꼬 머니 이상 여부 조회 요청`,
                        status: 'INVESTIGATING',
                      },
                      {
                        timestamp: '10:15',
                        sender: '정산 감사관',
                        role: 'SETTLEMENT',
                        avatar: 'A',
                        message: `최근 충전 건 있음. 즉시 차단보다 꿀떡·머니 자산 동결 후 계정 정지 권고`,
                        status: 'CROSS_CHECKED',
                      },
                      {
                        timestamp: '10:15',
                        sender: '고객행복관',
                        role: 'HAPPINESS',
                        avatar: 'H',
                        message: `소명 기회 부여 권고: 이의제기 접수 창구 안내 문구 첨부`,
                        status: 'FEEDBACK',
                      },
                      {
                        timestamp: '10:15',
                        sender: '제브 AI',
                        role: 'ZEV',
                        avatar: 'Z',
                        message: `법률 대조 완료. 최종 권고: '${item.recommendedAction}' 확정`,
                        status: 'RESOLVED',
                      },
                      {
                        timestamp: '10:15',
                        sender: '총괄 팀장 AI',
                        role: 'DIRECTOR',
                        avatar: 'D',
                        message: `최종 권고안 작성 완료 → 대표님 결재 대기열 등록`,
                        status: 'PENDING_APPROVAL',
                      },
                    ];

                return (
                  <Card
                    key={item.id}
                    className="border-slate-200 dark:border-slate-800 shadow-xs hover:border-slate-300 transition-all overflow-hidden border-l-4 border-l-rose-500"
                  >
                    {(() => {
                      const domainLabel = getDomainLabelKo(item.domain);
                      const actionLabel = getActionLabelKo(item.recommendedAction);
                      const riskBadge = getRiskBadgeInfo(item.riskScore);
                      const targetNickname = item.targetUser?.nickname || item.targetUserId || '대상 회원';
                      const reasonText = item.directorReview || item.rationale || '모꼬 안전 규정에 어긋나는 행동이 확인되어 조치를 추천합니다.';
                      return (
                        <>
                          {/* 1) 사건 한 줄 제목 + 쉬운 위험도 배지 */}
                          <CardHeader className="bg-slate-50/70 dark:bg-slate-900/40 pb-4 border-b border-slate-100 dark:border-slate-800">
                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                              <div className="flex flex-wrap items-center gap-2.5">
                                <Badge className={`${riskBadge.className} font-bold text-xs px-2.5 py-1`}>
                                  {riskBadge.label} ({item.riskScore}점)
                                </Badge>
                                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100">
                                  [{domainLabel}] {item.summary.split('\n')[0]} — 대상 회원: {targetNickname}
                                </h3>
                              </div>
                              <div className="flex items-center gap-1.5 text-xs text-slate-400 shrink-0">
                                <Clock className="w-3.5 h-3.5" />
                                {new Date(item.createdAt).toLocaleTimeString()} 접수
                              </div>
                            </div>
                          </CardHeader>

                          <CardContent className="p-6 space-y-5">
                            <div className={`grid grid-cols-1 ${snapshotUrl ? 'lg:grid-cols-12' : ''} gap-6`}>
                              {/* 실제 캡처 스냅샷이 있을 때만 이미지 표시 (없으면 빈 검은 박스 띄우지 않음) */}
                              {snapshotUrl && (
                                <div className="lg:col-span-4 flex flex-col items-center">
                                  <div className="w-full relative rounded-xl overflow-hidden bg-slate-900 border border-slate-700 aspect-video group">
                                    <img
                                      src={snapshotUrl}
                                      alt="현장 화면 캡처"
                                      className="w-full h-full object-cover group-hover:scale-105 transition-transform cursor-pointer"
                                      onClick={() => setActiveImageModal(snapshotUrl)}
                                    />
                                    <button
                                      onClick={() => setActiveImageModal(snapshotUrl)}
                                      className="absolute bottom-2 right-2 p-1.5 bg-black/70 hover:bg-black text-white rounded-lg opacity-80 hover:opacity-100 transition-opacity"
                                      title="원본 확대"
                                    >
                                      <Maximize2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                  <span className="text-[11px] text-slate-400 mt-2 font-medium">
                                    ▲ 현장 화면 캡처 (클릭 시 크게 보기)
                                  </span>
                                </div>
                              )}

                              {/* 2) 무슨 일이 있었나요? & 3) AI 팀장 추천 조치 & 이유 */}
                              <div className={`${snapshotUrl ? 'lg:col-span-8' : ''} flex flex-col justify-between space-y-4`}>
                                {/* 대상 회원 프로필 */}
                                {item.targetUser && (
                                  <div className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                                    {item.targetUser.avatarUrl ? (
                                      <img
                                        src={item.targetUser.avatarUrl}
                                        alt={item.targetUser.nickname}
                                        className="w-9 h-9 rounded-full object-cover border"
                                      />
                                    ) : (
                                      <div className="w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-500 font-bold text-xs">
                                        {item.targetUser.nickname.slice(0, 1)}
                                      </div>
                                    )}
                                    <div className="flex-1 min-w-0">
                                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                                        대상 회원: {item.targetUser.nickname}
                                      </p>
                                      <span className="text-[11px] text-slate-500">
                                        발생 위치: {item.targetId} · 현재 상태: {item.targetUser.status === 'ACTIVE' ? '정상 이용 중' : item.targetUser.status === 'WARNING' ? '주의 경고 상태' : item.targetUser.status}
                                      </span>
                                    </div>
                                  </div>
                                )}

                                {/* 2) 무슨 일이 있었나요? */}
                                <div className="bg-amber-50/70 dark:bg-amber-950/30 p-4 rounded-xl border border-amber-200 dark:border-amber-900/50 space-y-1.5">
                                  <h4 className="text-xs font-extrabold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                                    <Sparkles className="w-4 h-4 text-amber-600" />
                                    무슨 일이 있었나요? (구체적인 상황 설명)
                                  </h4>
                                  <p className="text-xs text-amber-950 dark:text-amber-200 font-medium leading-relaxed whitespace-pre-line">
                                    {item.evidence || item.summary}
                                  </p>
                                </div>

                                {/* 3) AI 팀장 추천 조치 & 이유 */}
                                <div className="bg-slate-50 dark:bg-slate-900/60 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h4 className="text-xs font-extrabold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                                      <Bot className="w-4 h-4 text-indigo-600" />
                                      AI 팀장 추천 조치 &amp; 이유
                                    </h4>
                                    <Badge className="bg-indigo-600 text-white font-extrabold text-xs px-2.5 py-0.5">
                                      추천 결정: {actionLabel}
                                    </Badge>
                                  </div>
                                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                                    {reasonText}
                                  </p>
                                </div>

                                {/* 4) 직관적인 3개 결정 버튼 */}
                                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={processingId === item.id}
                                    onClick={() => handleReject(item)}
                                    className="text-slate-600 border-slate-300 hover:bg-slate-100"
                                  >
                                    <XCircle className="w-4 h-4 mr-1 text-slate-400" />
                                    문제없음 (그냥 넘어가기)
                                  </Button>

                                  <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={processingId === item.id}
                                    onClick={() => {
                                      setModifyingItem(item);
                                      setSelectedOverrideAction('SUSPEND_7D');
                                      setOverrideMemo('');
                                    }}
                                    className="border-indigo-200 text-indigo-600 hover:bg-indigo-50"
                                  >
                                    다른 조치 선택
                                  </Button>

                                  <Button
                                    size="sm"
                                    disabled={processingId === item.id}
                                    onClick={() => handleApprove(item)}
                                    className="bg-rose-600 hover:bg-rose-700 text-white font-bold shadow-xs"
                                  >
                                    <Zap className="w-4 h-4 mr-1" />
                                    {processingId === item.id ? '처리 중...' : `추천대로 ${actionLabel} 실행`}
                                  </Button>
                                </div>
                              </div>
                            </div>

                            {/* 8인 AI 직원 실시간 협업 타임라인 (쉬운 말 변환) */}
                            <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
                              <button
                                onClick={() => toggleTimeline(item.id)}
                                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-100/70 dark:bg-slate-800/50 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-all text-left"
                              >
                                <div className="flex items-center gap-2 text-xs font-extrabold text-slate-700 dark:text-slate-300">
                                  <MessageSquare className="w-4 h-4 text-indigo-600" />
                                  AI 직원들이 의견을 나눈 대화 기록
                                  <Badge variant="outline" className="text-[10px] ml-1">
                                    {timeline.length}단계
                                  </Badge>
                                </div>
                                <div className="flex items-center gap-1 text-xs text-slate-400 font-semibold">
                                  {isTimelineOpen ? '접기' : '펼치기'}
                                  {isTimelineOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                                </div>
                              </button>

                              {isTimelineOpen && (
                                <div className="mt-3 p-4 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                                  <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-indigo-200 dark:before:bg-indigo-900">
                                    {timeline.map((entry, idx) => (
                                      <div key={idx} className="relative flex items-start gap-3">
                                        <div className="absolute -left-6 top-0.5 w-5 h-5 rounded-full bg-white dark:bg-slate-800 border-2 border-indigo-500 flex items-center justify-center text-[10px] shadow-sm">
                                          {entry.avatar}
                                        </div>
                                        <div className="flex-1 bg-white dark:bg-slate-800/80 p-3 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
                                          <div className="flex items-center justify-between mb-1">
                                            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                                              {entry.sender}
                                            </span>
                                            <span className="text-[10px] text-slate-400 font-mono">
                                              {entry.timestamp}
                                            </span>
                                          </div>
                                          <p className="text-xs text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
                                            &ldquo;{humanizeTimelineText(entry.message)}&rdquo;
                                          </p>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </CardContent>
                        </>
                      );
                    })()}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 2: AI 소싱 · 가격책정 MD (온디맨드) */}
      {/* ============================================================== */}
      {activeTab === 'sourcing' && <AiSourcingMdPanel />}

      {/* ============================================================== */}
      {/* TAB 3: AI 직원 업무 정책 제어 (설정 탭) */}
      {/* ============================================================== */}
      {activeTab === 'policy' && (
        <div className="space-y-6">
          {/* Section 1: Google Gemini API Key Status Banner + 최신 모델 동기화 + 일일 호출 한도 게이지 */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-card p-4 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600">
                  <Key className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-foreground">Google Gemini API 키 연동 상태</span>
                    <Badge className={hasApiKey ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}>
                      {hasApiKey ? `연동됨${maskedApiKey ? ` (${maskedApiKey})` : ''}` : '미등록'}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {modelsSyncedAt
                      ? `최신 모델 동기화 완료 (${new Date(modelsSyncedAt).toLocaleString()})`
                      : '추천 자동 티어 및 최신 Gemini 모델 목록을 실시간 동기화할 수 있습니다.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleSyncModels}
                  disabled={syncingModels}
                  className="text-xs border-purple-200 text-purple-700 hover:bg-purple-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${syncingModels ? 'animate-spin' : ''}`} />
                  {syncingModels ? '동기화 중...' : '최신 AI 모델 동기화'}
                </Button>
                <Link
                  href="/settings"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors"
                >
                  API 연동 관리에서 키 변경 →
                </Link>
              </div>
            </div>

            {/* 일일 AI 호출 예산 한도 & 현재 사용량 게이지 */}
            <div className="border-t pt-3 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
              <div className="md:col-span-4 space-y-1">
                <Label htmlFor="daily-call-limit" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  일일 AI 호출 예산 한도 (회/일)
                </Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="daily-call-limit"
                    type="number"
                    min={0}
                    step={100}
                    value={dailyCallLimit}
                    onChange={(e) => setDailyCallLimit(Math.max(0, Number(e.target.value) || 0))}
                    className="h-8 text-xs font-mono"
                  />
                  <span className="text-[11px] text-muted-foreground shrink-0">0=무제한</span>
                </div>
              </div>
              <div className="md:col-span-8 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">오늘 AI API 사용량</span>
                  <span className="font-mono font-bold text-indigo-600">
                    {dailyCallCount.toLocaleString()} / {dailyCallLimit > 0 ? dailyCallLimit.toLocaleString() : '∞'}회
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      dailyCallLimit > 0 && dailyCallCount >= dailyCallLimit
                        ? 'bg-rose-500'
                        : 'bg-indigo-600'
                    }`}
                    style={{
                      width: `${dailyCallLimit > 0 ? Math.min(100, Math.round((dailyCallCount / dailyCallLimit) * 100)) : 5}%`,
                    }}
                  />
                </div>
                <p className="text-[10px] text-muted-foreground">
                  * 1차 정규식(전화번호·계좌·금칙어)으로 명백한 건은 비용 0원 선처리되며, 한도 도달 시 필수 안전 감시 외 비필수 AI 호출을 자동 유예합니다.
                </p>
              </div>
            </div>
          </div>

          {/* Section 2: Sensitivity Slider (민감도 조절) */}
          <Card className="border-slate-200 dark:border-slate-800 shadow-sm">
            <CardHeader>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 text-rose-600" />
                위험도 민감도 조절 (위반 기준 점수)
              </CardTitle>
              <CardDescription className="text-xs text-slate-400 mt-1">
                AI가 유해하다고 판단하는 최소 기준 점수를 설정합니다. 기준치 미만의 경미한 건은 필터링되고, 기준치 이상만 제브 AI 및 대표님 결재 대기열에 이관됩니다.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">현재 민감도 기준:</span>
                <span className="text-lg font-black text-rose-600 font-mono">
                  {sensitivity}점 이상만 보고
                </span>
              </div>
              <input
                type="range"
                min="10"
                max="95"
                step="5"
                value={sensitivity}
                onChange={(e) => setSensitivity(parseInt(e.target.value, 10))}
                className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-rose-600"
              />
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>민감함 (40점 이상 모두 보고)</span>
                <span>표준 (60점 / 권장)</span>
                <span>보수적 (80점 이상 중대 사안만 보고)</span>
              </div>

              <div className="border-t pt-4 space-y-2">
                <Label htmlFor="zev-legal-policy" className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-indigo-600" />
                  제브 AI 법률/약관 대조 기준 지침
                </Label>
                <textarea
                  id="zev-legal-policy"
                  rows={3}
                  value={legalPromptPolicy}
                  onChange={(e) => setLegalPromptPolicy(e.target.value)}
                  placeholder="정보통신망법 제44조의7 및 모꼬 운영원칙 준용"
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-ring"
                />
                <p className="text-[11px] text-muted-foreground">
                  수석 판정관 제브 AI가 라이브·채팅·마켓 위반 안건을 대조·판정할 때 적용하는 법률 및 서비스 운영 원칙 기준입니다.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Section 3: Staff Model Selection & Toggle Switches */}
          <Card className="border-slate-200 dark:border-slate-800 shadow-sm">
            <CardHeader>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Cpu className="w-5 h-5 text-indigo-600" />
                8인 AI 직원별 LLM 모델 지정 &amp; 개별 활성화/비활성화 (ON/OFF 토글)
              </CardTitle>
              <CardDescription className="text-xs text-slate-400 mt-1">
                직원 역할별로 적용할 LLM 모델을 선택하고, 필요 시 특정 직원을 일시 정지(OFF)할 수 있습니다.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {Object.entries(STAFF_INFO).map(([key, info]) => {
                  const Icon = info.icon;
                  const isEnabled = staffToggles[key] ?? true;
                  const currentModel = staffModels[key] || info.defaultModel;

                  return (
                    <div
                      key={key}
                      className={`p-4 rounded-xl border transition-all ${
                        isEnabled
                          ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-900/30 opacity-70'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2.5">
                          <div className={`p-2 rounded-lg ${info.color}`}>
                            <Icon className="w-4 h-4" />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                              {info.name}
                            </h4>
                            <p className="text-[10px] text-slate-400">{info.title}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`text-[11px] font-semibold ${isEnabled ? 'text-emerald-600' : 'text-slate-400'}`}>
                            {isEnabled ? '가동' : '정지'}
                          </span>
                          <Switch
                            checked={isEnabled}
                            onCheckedChange={(checked) =>
                              setStaffToggles((prev) => ({ ...prev, [key]: checked }))
                            }
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <Label className="text-[11px] text-slate-500">사용 모델 선택</Label>
                        <select
                          disabled={!isEnabled}
                          value={currentModel}
                          onChange={(e) =>
                            setStaffModels((prev) => ({ ...prev, [key]: e.target.value }))
                          }
                          className="w-full p-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-medium"
                        >
                          {tierPresets.map((t) => {
                            const mapped = tierMappings[t.id];
                            return (
                              <option key={t.id} value={t.id}>
                                {t.label}{mapped ? ` → ${mapped}` : ''}
                              </option>
                            );
                          })}
                          {availableModels.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Save Policy Button */}
              <div className="flex justify-end pt-4 border-t">
                <Button
                  onClick={handleSavePolicy}
                  disabled={savingPolicy}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-6 shadow-md shadow-indigo-600/30"
                >
                  <Check className="w-4 h-4 mr-2" />
                  {savingPolicy ? '저장 중...' : '정책 설정 즉시 저장 및 실시간 반영'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* High-Res Snapshot Modal */}
      {activeImageModal && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="relative max-w-4xl w-full bg-slate-900 rounded-2xl overflow-hidden border border-slate-700 p-2">
            <button
              onClick={() => setActiveImageModal(null)}
              className="absolute top-4 right-4 p-2 bg-black/60 hover:bg-black text-white rounded-full z-10"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={activeImageModal}
              alt="증거 원본"
              className="w-full max-h-[80vh] object-contain rounded-xl"
            />
          </div>
        </div>
      )}

      {/* Manual Action Modification Modal */}
      {modifyingItem && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                다른 조치 직접 선택 (안건 #{modifyingItem.id})
              </h3>
              <button onClick={() => setModifyingItem(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="text-xs font-semibold text-slate-500">실행할 조치 선택</label>
              <select
                value={selectedOverrideAction}
                onChange={(e) => setSelectedOverrideAction(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold"
              >
                <option value="WARNING">주의 경고만 보내기</option>
                <option value="SUSPEND_7D">계정 7일 정지</option>
                <option value="SUSPEND_30D">계정 30일 정지</option>
                <option value="BAN_PERMANENT">계정 영구 차단</option>
                <option value="DISMISS">문제없음 (그냥 넘어가기)</option>
              </select>

              <label className="text-xs font-semibold text-slate-500">관리자 사유 메모</label>
              <textarea
                rows={3}
                value={overrideMemo}
                onChange={(e) => setOverrideMemo(e.target.value)}
                placeholder="수동 처분 변경 사유를 입력하세요."
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setModifyingItem(null)}>
                취소
              </Button>
              <Button
                size="sm"
                onClick={handleConfirmModification}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
              >
                수정 집행
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
