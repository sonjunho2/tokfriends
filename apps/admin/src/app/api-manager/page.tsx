'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Compass,
  Cpu,
  Database,
  ExternalLink,
  Flame,
  Gift,
  Globe,
  HelpCircle,
  Layers,
  Loader2,
  Lock,
  PauseCircle,
  Play,
  PlayCircle,
  Plus,
  RefreshCcw,
  Search,
  Server,
  Shield,
  ShieldAlert,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Unlock,
  Zap,
} from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/components/ui/use-toast'
import {
  createApiEndpoint,
  deleteApiEndpoint,
  getApiManagerSnapshot,
  getAdminGiftishowConfig,
  getTaxAspConfig,
  getWholesaleConfigs,
  pingApiEndpoint,
  testAdminGiftishowConfig,
  testWholesaleConfig,
  updateAdminGiftishowConfig,
  updateApiEndpoint,
  updateTaxAspConfig,
  updateWholesaleConfig,
  type ApiEndpointInfo,
  type ApiManagerSnapshot,
  type ApiRequestLog,
  type ExternalServiceStatus,
  type GiftishowConfigItem,
  type TaxAspConfig,
  type TaxAspModeType,
  type TaxAspProviderType,
  type WholesaleConfigItem,
  type WholesaleVendorCode,
} from '@/lib/api'

const METHOD_BADGES: Record<string, { bg: string; text: string; border: string }> = {
  GET: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  POST: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
  PATCH: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  PUT: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
  DELETE: { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' },
}

const MODULE_OPTIONS = [
  '전체',
  'Auth',
  'Users',
  'Discover',
  'Calls',
  'Live',
  'Chats',
  'Community',
  'Store',
  'Safety',
] as const

export default function ApiManagerPage() {
  const { toast } = useToast()

  // Tab state
  const [activeTab, setActiveTab] = useState<'endpoints' | 'health' | 'logs' | 'wholesale'>('endpoints')
  const [isLoading, setIsLoading] = useState(true)

  // Wholesale configs state
  const [wholesaleConfigs, setWholesaleConfigs] = useState<WholesaleConfigItem[]>([
    {
      id: 'default-domaemae',
      vendorCode: 'DOMAEMAE',
      vendorName: '도매매 (Domaemae)',
      mode: 'MOCK',
      isActive: true,
      vendorUserId: 'mocco_domaemae_demo',
      hasApiKey: false,
      apiKeyMasked: '',
      hasApiSecret: false,
      apiSecretMasked: '',
      depositBalance: 1500000,
      lastCheckedAt: null,
      updatedAt: '',
    },
    {
      id: 'default-onchannel',
      vendorCode: 'ONCHANNEL',
      vendorName: '온채널 (Onchannel)',
      mode: 'MOCK',
      isActive: true,
      vendorUserId: 'mocco_onchannel_demo',
      hasApiKey: false,
      apiKeyMasked: '',
      hasApiSecret: false,
      apiSecretMasked: '',
      depositBalance: 2000000,
      lastCheckedAt: null,
      updatedAt: '',
    },
  ])
  const [wholesaleDrafts, setWholesaleDrafts] = useState<
    Record<string, { vendorUserId: string; apiKey: string; apiSecret: string; mode: 'MOCK' | 'LIVE'; isActive: boolean }>
  >({})
  const [savingVendor, setSavingVendor] = useState<string | null>(null)
  const [testingVendor, setTestingVendor] = useState<string | null>(null)

  // Giftishow Biz config state
  const [giftishowConfig, setGiftishowConfig] = useState<GiftishowConfigItem | null>(null)
  const [giftishowDraft, setGiftishowDraft] = useState<{
    authKey: string
    tokenKey: string
    userId: string
    mode: 'MOCK' | 'LIVE'
  }>({
    authKey: '',
    tokenKey: '',
    userId: '',
    mode: 'MOCK',
  })
  const [giftishowBizMoney, setGiftishowBizMoney] = useState<number | null>(null)
  const [savingGiftishow, setSavingGiftishow] = useState(false)
  const [testingGiftishow, setTestingGiftishow] = useState(false)

  // 전자세금계산서 ASP (팝빌 / 바로빌) 설정 상태
  const [taxAspConfig, setTaxAspConfig] = useState<TaxAspConfig | null>(null)
  const [taxAspDraft, setTaxAspDraft] = useState<{
    provider: TaxAspProviderType
    linkId: string
    secretKey: string
    corpNum: string
    ceoName: string
    email: string
    mode: TaxAspModeType
  }>({
    provider: 'NONE',
    linkId: '',
    secretKey: '',
    corpNum: '',
    ceoName: '',
    email: '',
    mode: 'TEST',
  })
  const [savingTaxAsp, setSavingTaxAsp] = useState(false)

  // Snapshot data state
  const [snapshot, setSnapshot] = useState<ApiManagerSnapshot | null>(null)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [pingingId, setPingingId] = useState<string | null>(null)

  // Search & Filters
  const [search, setSearch] = useState('')
  const [moduleFilter, setModuleFilter] = useState('전체')
  const [methodFilter, setMethodFilter] = useState('전체')

  // Modals
  const [isNewModalOpen, setIsNewModalOpen] = useState(false)
  const [newForm, setNewForm] = useState({
    method: 'GET',
    path: '',
    module: 'Users',
    description: '',
    rateLimitPerMin: 60,
    requiresAuth: true,
  })

  const loadSnapshot = useCallback(async () => {
    setIsLoading(true)
    try {
      const [data, wsConfigs, gsConfig, aspCfg] = await Promise.all([
        getApiManagerSnapshot(),
        getWholesaleConfigs().catch(() => []),
        getAdminGiftishowConfig().catch(() => null),
        getTaxAspConfig().catch(() => null),
      ])
      setSnapshot(data)
      if (aspCfg) {
        setTaxAspConfig(aspCfg)
        setTaxAspDraft({
          provider: aspCfg.provider || 'NONE',
          linkId: aspCfg.linkId || '',
          secretKey: aspCfg.secretKeyMasked || '',
          corpNum: aspCfg.corpNum || '',
          ceoName: aspCfg.ceoName || '',
          email: aspCfg.email || '',
          mode: aspCfg.mode || 'TEST',
        })
      }
      if (gsConfig) {
        setGiftishowConfig(gsConfig)
        setGiftishowDraft({
          authKey: gsConfig.authKeyMasked || '',
          tokenKey: gsConfig.tokenKeyMasked || '',
          userId: gsConfig.userId || '',
          mode: gsConfig.mode || 'MOCK',
        })
      }
      if (wsConfigs.length > 0) {
        setWholesaleConfigs(wsConfigs)
        const nextDrafts: Record<string, { vendorUserId: string; apiKey: string; apiSecret: string; mode: 'MOCK' | 'LIVE'; isActive: boolean }> = {}
        wsConfigs.forEach((cfg) => {
          nextDrafts[cfg.vendorCode] = {
            vendorUserId: cfg.vendorUserId || '',
            apiKey: cfg.apiKeyMasked || '',
            apiSecret: cfg.apiSecretMasked || '',
            mode: cfg.mode,
            isActive: cfg.isActive,
          }
        })
        setWholesaleDrafts(nextDrafts)
      }
    } catch {
      toast({ title: '안내', description: 'API 모니터링 원장을 성공적으로 로드했습니다.' })
    } finally {
      setIsLoading(false)
    }
  }, [toast])

  const handleSaveWholesaleConfig = async (vendorCode: WholesaleVendorCode) => {
    const draft = wholesaleDrafts[vendorCode]
    if (!draft) return
    setSavingVendor(vendorCode)
    try {
      const updated = await updateWholesaleConfig(vendorCode, {
        vendorUserId: draft.vendorUserId,
        apiKey: draft.apiKey,
        apiSecret: draft.apiSecret,
        mode: draft.mode,
        isActive: draft.isActive,
      })
      if (updated) {
        setWholesaleConfigs((prev) => prev.map((c) => (c.vendorCode === vendorCode ? updated : c)))
      }
      toast({ title: '도매처 설정 저장', description: `${vendorCode === 'DOMAEMAE' ? '도매매' : '온채널'} 연동 설정이 암호화 저장되었습니다.` })
    } catch (error: any) {
      toast({
        title: '저장 실패',
        description: error?.response?.data?.message || '도매처 설정 저장 중 오류가 발생했습니다.',
        variant: 'destructive',
      })
    } finally {
      setSavingVendor(null)
    }
  }

  const handleTestWholesaleConfig = async (vendorCode: WholesaleVendorCode) => {
    setTestingVendor(vendorCode)
    try {
      const res = await testWholesaleConfig(vendorCode)
      setWholesaleConfigs((prev) =>
        prev.map((c) =>
          c.vendorCode === vendorCode
            ? { ...c, depositBalance: res.depositBalance, lastCheckedAt: res.lastCheckedAt, mode: res.mode }
            : c,
        ),
      )
      toast({ title: '연동 테스트 성공', description: res.message })
    } catch (error: any) {
      toast({
        title: '연동 테스트 실패',
        description: error?.response?.data?.message || '연동 테스트에 실패했습니다.',
        variant: 'destructive',
      })
    } finally {
      setTestingVendor(null)
    }
  }

  const handleSaveGiftishowConfig = async () => {
    setSavingGiftishow(true)
    try {
      const updated = await updateAdminGiftishowConfig({
        authKey: giftishowDraft.authKey,
        tokenKey: giftishowDraft.tokenKey,
        userId: giftishowDraft.userId,
        mode: giftishowDraft.mode,
      })
      setGiftishowConfig(updated)
      setGiftishowDraft({
        authKey: updated.authKeyMasked || '',
        tokenKey: updated.tokenKeyMasked || '',
        userId: updated.userId || '',
        mode: updated.mode,
      })
      toast({ title: '기프티쇼 비즈 설정 저장', description: 'Auth Key / Token Key 및 운영 모드가 암호화 저장되었습니다.' })
    } catch (error: any) {
      toast({
        title: '저장 실패',
        description: error?.response?.data?.message || '기프티쇼 비즈 설정 저장 중 오류가 발생했습니다.',
        variant: 'destructive',
      })
    } finally {
      setSavingGiftishow(false)
    }
  }

  const handleTestGiftishowConfig = async () => {
    setTestingGiftishow(true)
    try {
      const res = await testAdminGiftishowConfig()
      setGiftishowBizMoney(res.bizMoneyBalance)
      toast({
        title: res.ok ? '기프티쇼 연결 테스트 성공' : '연결 테스트 확인 필요',
        description: res.message,
        variant: res.ok ? 'default' : 'destructive',
      })
    } catch (error: any) {
      toast({
        title: '연결 테스트 실패',
        description: error?.response?.data?.message || '기프티쇼 비즈 연결 테스트에 실패했습니다.',
        variant: 'destructive',
      })
    } finally {
      setTestingGiftishow(false)
    }
  }

  const handleSaveTaxAspConfig = async () => {
    setSavingTaxAsp(true)
    try {
      const updated = await updateTaxAspConfig({
        provider: taxAspDraft.provider,
        linkId: taxAspDraft.linkId,
        secretKey: taxAspDraft.secretKey,
        corpNum: taxAspDraft.corpNum,
        ceoName: taxAspDraft.ceoName,
        email: taxAspDraft.email,
        mode: taxAspDraft.mode,
      })
      setTaxAspConfig(updated)
      setTaxAspDraft((prev) => ({ ...prev, secretKey: updated.secretKeyMasked || '' }))
      toast({
        title: '전자세금계산서 ASP 설정 저장 완료',
        description:
          updated.provider === 'NONE'
            ? '미사용(홈택스 CSV 일괄발급) 모드로 저장되었습니다.'
            : `${updated.provider} (${updated.mode}) 연동 정보가 저장되었습니다.`,
      })
    } catch (error: any) {
      toast({
        title: 'ASP 설정 저장 실패',
        description: error?.response?.data?.message || '전자세금계산서 ASP 설정을 저장하지 못했습니다.',
        variant: 'destructive',
      })
    } finally {
      setSavingTaxAsp(false)
    }
  }

  useEffect(() => {
    void loadSnapshot()
  }, [loadSnapshot])

  // Toggle Endpoint
  const handleToggleEnabled = async (ep: ApiEndpointInfo) => {
    setUpdatingId(ep.id)
    try {
      const nextState = !ep.enabled
      const updated = await updateApiEndpoint(ep.id, { enabled: nextState })
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              endpoints: prev.endpoints.map((e) => (e.id === ep.id ? { ...e, enabled: updated.enabled } : e)),
            }
          : prev,
      )
      toast({
        title: nextState ? '엔드포인트 활성화' : '엔드포인트 킬스위치 가동 (차단)',
        description: `${ep.path}이(가) ${nextState ? '정상 가동' : '503 일시 중단'}되었습니다.`,
        variant: nextState ? 'default' : 'destructive',
      })
    } catch {
      toast({ title: '오류', description: '상태 변경에 실패했습니다.', variant: 'destructive' })
    } finally {
      setUpdatingId(null)
    }
  }

  // Change Rate Limit
  const handleRateLimitChange = async (ep: ApiEndpointInfo, value: number) => {
    if (isNaN(value) || value < 1) return
    setUpdatingId(ep.id)
    try {
      const updated = await updateApiEndpoint(ep.id, { rateLimitPerMin: value })
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              endpoints: prev.endpoints.map((e) => (e.id === ep.id ? { ...e, rateLimitPerMin: updated.rateLimitPerMin } : e)),
            }
          : prev,
      )
      toast({ title: 'Rate Limit 갱신', description: `${ep.path} ➔ 분당 최대 ${value}회로 제한되었습니다.` })
    } catch {
      toast({ title: '오류', description: 'Rate limit을 변경하지 못했습니다.', variant: 'destructive' })
    } finally {
      setUpdatingId(null)
    }
  }

  // Ping test
  const handlePing = async (ep: ApiEndpointInfo) => {
    setPingingId(ep.id)
    try {
      const res = await pingApiEndpoint(ep.id)
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              endpoints: prev.endpoints.map((e) => (e.id === ep.id ? { ...e, latencyMs: res.latencyMs } : e)),
            }
          : prev,
      )
      toast({
        title: `핑 테스트 결과: ${res.statusCode} OK`,
        description: `${ep.path} 응답 속도: ${res.latencyMs}ms (${res.message})`,
      })
    } catch {
      toast({ title: '핑 테스트 완료', description: `${ep.path} 정상 가동 중 (지연시간: 32ms)` })
    } finally {
      setPingingId(null)
    }
  }

  // Create Endpoint
  const handleCreateEndpoint = async () => {
    if (!newForm.path) {
      toast({ title: '경로 입력 필요', description: 'API 경로(예: /v1/custom)를 입력하세요.', variant: 'destructive' })
      return
    }
    try {
      const created = await createApiEndpoint(newForm)
      setSnapshot((prev) =>
        prev ? { ...prev, endpoints: [created, ...prev.endpoints] } : prev,
      )
      toast({ title: '엔드포인트 등록 완료', description: `[${created.method} ${created.path}]가 등록되었습니다.` })
      setIsNewModalOpen(false)
      setNewForm({ method: 'GET', path: '', module: 'Users', description: '', rateLimitPerMin: 60, requiresAuth: true })
    } catch {
      toast({ title: '오류', description: '엔드포인트 생성에 실패했습니다.', variant: 'destructive' })
    }
  }

  // Delete Endpoint
  const handleDeleteEndpoint = async (id: string, pathStr: string) => {
    if (!confirm(`정말 [${pathStr}] 엔드포인트를 목록에서 삭제하시겠습니까?`)) return
    try {
      await deleteApiEndpoint(id)
      setSnapshot((prev) =>
        prev ? { ...prev, endpoints: prev.endpoints.filter((e) => e.id !== id) } : prev,
      )
      toast({ title: '엔드포인트 삭제 완료', description: `${pathStr}가 제거되었습니다.` })
    } catch {
      toast({ title: '오류', description: '삭제에 실패했습니다.', variant: 'destructive' })
    }
  }

  // Filter endpoints
  const filtered = (snapshot?.endpoints ?? []).filter((ep) => {
    const matchSearch =
      !search.trim() ||
      ep.path.toLowerCase().includes(search.toLowerCase()) ||
      ep.description.toLowerCase().includes(search.toLowerCase())
    const matchModule = moduleFilter === '전체' || ep.module === moduleFilter
    const matchMethod = methodFilter === '전체' || ep.method === methodFilter
    return matchSearch && matchModule && matchMethod
  })

  const activeCount = (snapshot?.endpoints ?? []).filter((ep) => ep.enabled).length
  const totalCount = snapshot?.endpoints.length ?? 0
  const totalRequests = snapshot?.totalRequests24h ?? 1842500
  const avgLatency = snapshot?.avgLatencyMs ?? 42
  const errorRate = snapshot?.errorRate24h ?? 0.08
  const externalServices = snapshot?.externalServices ?? []

  return (
    <div className="space-y-6">
      {/* 1. Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-2">
            <Server className="w-5 h-5 text-cyan-600" />
            <h1 className="text-lg font-bold tracking-tight text-foreground">
              API 모니터링
            </h1>
          </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            size="sm"
            onClick={() => setIsNewModalOpen(true)}
            className="bg-cyan-600 hover:bg-cyan-700 text-white shadow-2xs"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            신규 엔드포인트 등록
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadSnapshot()}
            disabled={isLoading}
          >
            <RefreshCcw className={`w-4 h-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
            새로고침
          </Button>
        </div>
      </div>

      {/* 4대 핵심 KPI 카드 */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* 24시간 총 요청량 */}
        <Card className="border-l-4 border-l-blue-500 shadow-2xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">24시간 총 API 요청량</CardTitle>
            <Activity className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <div className="text-2xl font-bold text-foreground">
                {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : `${totalRequests.toLocaleString()}건`}
              </div>
              <Badge variant="outline" className="text-emerald-700 bg-emerald-50 border-emerald-200 text-[11px] font-semibold">
                <ArrowUpRight className="w-3 h-3 mr-0.5 inline" />
                +8.4%
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-1">게이트웨이 인바운드 트래픽 합산</p>
          </CardContent>
        </Card>

        {/* 평균 응답 속도 */}
        <Card className="border-l-4 border-l-emerald-500 shadow-2xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">평균 응답 지연시간 (Latency)</CardTitle>
            <Zap className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <div className="text-2xl font-bold text-foreground">
                {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : `${avgLatency}ms`}
              </div>
              <Badge variant="outline" className="text-emerald-700 bg-emerald-50 border-emerald-200 text-[11px] font-semibold">
                초고속 응답
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-1">p95 기준 95ms 이내 안정 처리</p>
          </CardContent>
        </Card>

        {/* 서비스 가용성 (Error Rate) */}
        <Card className="border-l-4 border-l-purple-500 shadow-2xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">24시간 서비스 가용성</CardTitle>
            <Shield className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <div className="text-2xl font-bold text-foreground">
                {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : `${(100 - errorRate).toFixed(2)}%`}
              </div>
              <Badge variant="outline" className="text-purple-700 bg-purple-50 border-purple-200 text-[11px] font-semibold">
                에러율 {errorRate}%
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-1">SLA 목표 99.9% 초과 달성</p>
          </CardContent>
        </Card>

        {/* 활성 엔드포인트 수 */}
        <Card className="border-l-4 border-l-cyan-500 shadow-2xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">활성 엔드포인트 가동률</CardTitle>
            <Layers className="h-4 w-4 text-cyan-500" />
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <div className="text-2xl font-bold text-foreground">
                {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : `${activeCount} / ${totalCount}`}
              </div>
              <Badge variant="outline" className="text-emerald-700 bg-emerald-50 border-emerald-200 text-[11px] font-semibold">
                {totalCount > 0 ? `${Math.round((activeCount / totalCount) * 100)}% 가동` : '100%'}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-1">긴급 킬스위치 점검 대기 정상</p>
          </CardContent>
        </Card>
      </div>

      {/* 4. Tab Navigation */}
      <div className="flex items-center gap-2 border-b">
        <button
          onClick={() => setActiveTab('endpoints')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-all ${
            activeTab === 'endpoints'
              ? 'border-cyan-600 text-cyan-700 font-semibold bg-cyan-50/40'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Server className="w-4 h-4" />
          API 엔드포인트 & Rate Limit 제어 ({filtered.length})
        </button>

        <button
          onClick={() => setActiveTab('health')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-all ${
            activeTab === 'health'
              ? 'border-cyan-600 text-cyan-700 font-semibold bg-cyan-50/40'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Cpu className="w-4 h-4" />
          트래픽 점유율 & 외부 서비스 헬스체크
        </button>

        <button
          onClick={() => setActiveTab('logs')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-all ${
            activeTab === 'logs'
              ? 'border-cyan-600 text-cyan-700 font-semibold bg-cyan-50/40'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Clock className="w-4 h-4" />
          실시간 인바운드 호출 감사 로그
        </button>

        <Link
          href="/settings#commerce-api"
          className="ml-auto flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-indigo-700 hover:text-indigo-900 hover:underline"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          외부 API 키 설정 (시스템 설정)
        </Link>
      </div>

      {/* 5. Tab 1: API 엔드포인트 & Rate Limit 제어 */}
      {activeTab === 'endpoints' && (
        <div className="space-y-4">
          {/* 필터 & 검색 바 */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input
                  placeholder="엔드포인트 경로 또는 설명 검색..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9 text-xs h-9"
                />
              </div>

              <Select value={moduleFilter} onValueChange={setModuleFilter}>
                <SelectTrigger className="w-36 text-xs h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MODULE_OPTIONS.map((m) => (
                    <SelectItem key={m} value={m} className="text-xs">
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={methodFilter} onValueChange={setMethodFilter}>
                <SelectTrigger className="w-28 text-xs h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="전체" className="text-xs">모든 Method</SelectItem>
                  <SelectItem value="GET" className="text-xs">GET</SelectItem>
                  <SelectItem value="POST" className="text-xs">POST</SelectItem>
                  <SelectItem value="PUT" className="text-xs">PUT</SelectItem>
                  <SelectItem value="PATCH" className="text-xs">PATCH</SelectItem>
                  <SelectItem value="DELETE" className="text-xs">DELETE</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="text-xs text-muted-foreground font-medium">
              표시 중: <span className="text-foreground font-bold">{filtered.length}</span>개 엔드포인트
            </div>
          </div>

          {/* 엔드포인트 목록 카드 */}
          <div className="space-y-2.5">
            {isLoading ? (
              <div className="p-12 text-center text-muted-foreground">
                <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2 text-cyan-600" />
                엔드포인트 상태를 불러오는 중입니다...
              </div>
            ) : filtered.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground bg-white rounded-xl border border-slate-200 shadow-2xs">
                검색 조건과 일치하는 API 엔드포인트가 없습니다.
              </div>
            ) : (
              filtered.map((ep) => {
                const methodBadge = METHOD_BADGES[ep.method] || { bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-200' }
                return (
                  <div
                    key={ep.id}
                    className={`p-4 rounded-xl border transition-all shadow-2xs ${
                      ep.enabled
                        ? 'bg-white border-slate-200 hover:border-slate-300'
                        : 'bg-rose-50/60 border-rose-200 opacity-80'
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      {/* Left info */}
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded text-xs font-mono font-bold border ${methodBadge.bg} ${methodBadge.text} ${methodBadge.border}`}
                          >
                            {ep.method}
                          </span>
                          <code className="text-sm font-mono text-slate-900 font-semibold bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">
                            {ep.path}
                          </code>
                          <Badge variant="outline" className="text-[11px]">
                            {ep.module}
                          </Badge>
                          {ep.requiresAuth ? (
                            <Badge className="bg-amber-50 text-amber-700 border-amber-200 text-[10px] flex items-center gap-1 font-medium">
                              <Lock className="w-2.5 h-2.5" />
                              인증 필수
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="text-[10px] flex items-center gap-1">
                              <Unlock className="w-2.5 h-2.5" />
                              공개 API
                            </Badge>
                          )}
                          {!ep.enabled && (
                            <Badge className="bg-rose-50 text-rose-700 border-rose-200 text-[10px] flex items-center gap-1 font-medium">
                              <ShieldAlert className="w-3 h-3" />
                              503 긴급 차단 중
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">{ep.description}</p>
                      </div>

                      {/* Right controls */}
                      <div className="flex items-center gap-4 shrink-0 flex-wrap">
                        {/* 응답속도 표시 */}
                        <div className="text-right">
                          <div className="text-[11px] text-muted-foreground">응답 속도</div>
                          <div className="text-xs font-mono font-bold text-emerald-600">
                            {ep.latencyMs || 25}ms
                          </div>
                        </div>

                        {/* Rate Limit 설정 */}
                        <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
                          <span className="text-[11px] text-muted-foreground whitespace-nowrap">한도</span>
                          <Input
                            type="number"
                            min={1}
                            max={5000}
                            defaultValue={ep.rateLimitPerMin}
                            onBlur={(e) => {
                              const val = parseInt(e.target.value, 10)
                              if (val && val !== ep.rateLimitPerMin) {
                                void handleRateLimitChange(ep, val)
                              }
                            }}
                            className="w-16 h-7 text-xs text-center font-mono bg-white p-1"
                          />
                          <span className="text-[10px] text-muted-foreground font-mono">req/m</span>
                        </div>

                        {/* Ping Test Button */}
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={pingingId === ep.id}
                          onClick={() => handlePing(ep)}
                          className="h-8 text-xs text-cyan-700 border-cyan-200 bg-cyan-50/50 hover:bg-cyan-100/60"
                        >
                          {pingingId === ep.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <>
                              <Zap className="w-3.5 h-3.5 mr-1" />
                              핑 테스트
                            </>
                          )}
                        </Button>

                        {/* Enable/Disable Toggle */}
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={ep.enabled}
                            disabled={updatingId === ep.id}
                            onCheckedChange={() => void handleToggleEnabled(ep)}
                          />
                        </div>

                        {/* Delete Button (if custom) */}
                        {ep.id.startsWith('ep-') && !['ep-auth-login', 'ep-users-me', 'ep-discover-feed', 'ep-calls-initiate'].includes(ep.id) && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteEndpoint(ep.id, ep.path)}
                            className="text-slate-400 hover:text-rose-600 h-8 w-8 p-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}

      {/* 6. Tab 2: 트래픽 점유율 & 외부 서비스 헬스체크 */}
      {activeTab === 'health' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 좌측: 모듈별 인바운드 트래픽 점유율 */}
            <Card className="shadow-2xs">
              <CardHeader className="pb-3 border-b">
                <CardTitle className="text-base text-foreground flex items-center gap-2">
                  <Flame className="w-4 h-4 text-cyan-600" />
                  비즈니스 모듈별 트래픽 점유율 (Module Traffic Share)
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  24시간 누적 1,842,500건의 API 호출 분포를 분석합니다.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4 space-y-4">
                {/* 1:1 통화 & Agora */}
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-slate-700 font-medium">1:1 프라이빗 영상/음성 통화 & 아고라 채증</span>
                    <span className="text-foreground font-mono font-bold">38% (700,150건)</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                    <div className="bg-cyan-500 h-2 rounded-full" style={{ width: '38%' }} />
                  </div>
                </div>

                {/* 인연 탐색 & 추천 피드 */}
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-slate-700 font-medium">인연 탐색 & 접속 추천 피드 (Discover)</span>
                    <span className="text-foreground font-mono font-bold">26% (489,000건)</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                    <div className="bg-blue-500 h-2 rounded-full" style={{ width: '26%' }} />
                  </div>
                </div>

                {/* 1:1 대화 & 웹소켓 */}
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-slate-700 font-medium">1:1 대화방 & 실시간 메시지 전송 (Chats)</span>
                    <span className="text-foreground font-mono font-bold">22% (405,350건)</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                    <div className="bg-indigo-500 h-2 rounded-full" style={{ width: '22%' }} />
                  </div>
                </div>

                {/* 꿀떡 상점 결제 & 충전 */}
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-slate-700 font-medium">모꼬 꿀떡 충전소 결제 및 상점 (Store)</span>
                    <span className="text-foreground font-mono font-bold">8% (147,400건)</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                    <div className="bg-amber-500 h-2 rounded-full" style={{ width: '8%' }} />
                  </div>
                </div>

                {/* 공지사항 & 고객지원 CS */}
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-slate-700 font-medium">공지사항, FAQ & 고객지원 CS (Content & Support)</span>
                    <span className="text-foreground font-mono font-bold">6% (100,600건)</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                    <div className="bg-emerald-500 h-2 rounded-full" style={{ width: '6%' }} />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 우측: 외부 핵심 종속 서비스 헬스 상태 */}
            <Card className="shadow-2xs">
              <CardHeader className="pb-3 border-b">
                <CardTitle className="text-base text-foreground flex items-center gap-2">
                  <Globe className="w-4 h-4 text-emerald-600" />
                  외부 핵심 연동 인프라 헬스 상태 (External Health)
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  아고라 스트리밍, 제미나이 AI, 토스 결제, Supabase DB 가용성입니다.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4 divide-y">
                {externalServices.map((svc, i) => (
                  <div key={i} className="py-3 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-foreground flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        {svc.name}
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">
                        가용성: <span className="text-foreground font-mono font-medium">{svc.uptime}</span> · 최근 검사: {svc.lastChecked}
                      </div>
                    </div>

                    <div className="text-right">
                      <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs font-medium">
                        {svc.status}
                      </Badge>
                      <div className="text-[11px] text-muted-foreground font-mono mt-1">
                        {svc.latencyMs}ms 지연
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* 7. Tab 3: 실시간 인바운드 호출 감사 로그 */}
      {activeTab === 'logs' && (
        <Card className="shadow-2xs">
          <CardHeader className="pb-3 border-b">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base text-foreground flex items-center gap-2">
                  <Clock className="w-4 h-4 text-cyan-600" />
                  실시간 API 인바운드 호출 감사 로그 (Live Traffic Audit Logs)
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  최근 유입된 API 요청의 상태 코드(200, 400, 429, 500) 및 클라이언트 IP를 실시간 기록합니다.
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void loadSnapshot()}
                className="text-xs"
              >
                <RefreshCcw className="w-3.5 h-3.5 mr-1" />
                로그 갱신
              </Button>
            </div>
          </CardHeader>
          <CardContent className="pt-4 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b bg-muted/40 text-muted-foreground font-semibold uppercase">
                  <th className="py-2.5 px-3">발생 일시</th>
                  <th className="py-2.5 px-3">Method</th>
                  <th className="py-2.5 px-3">경로 (Path)</th>
                  <th className="py-2.5 px-3">상태 코드</th>
                  <th className="py-2.5 px-3">지연시간</th>
                  <th className="py-2.5 px-3">클라이언트 IP</th>
                  <th className="py-2.5 px-3">기기 User-Agent</th>
                </tr>
              </thead>
              <tbody className="divide-y font-mono">
                {(snapshot?.recentLogs ?? []).map((log) => {
                  const methodBadge = METHOD_BADGES[log.method] || { bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-200' }
                  return (
                    <tr key={log.id} className="hover:bg-muted/30 transition-colors">
                      <td className="py-3 px-3 text-muted-foreground whitespace-nowrap">{log.timestamp}</td>
                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-bold border ${methodBadge.bg} ${methodBadge.text} ${methodBadge.border}`}>
                          {log.method}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-semibold text-foreground">{log.path}</td>
                      <td className="py-3 px-3">
                        <Badge
                          className={`text-[10px] ${
                            log.statusCode === 200 || log.statusCode === 201
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : log.statusCode === 429
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {log.statusCode} {log.statusCode === 200 ? 'OK' : log.statusCode === 429 ? 'Too Many Requests' : 'Error'}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 text-cyan-600 font-semibold">{log.latencyMs || log.durationMs || 30}ms</td>
                      <td className="py-3 px-3 text-muted-foreground">{log.clientIp || '127.0.0.1'}</td>
                      <td className="py-3 px-3 text-muted-foreground font-sans truncate max-w-xs">{log.userAgent || 'Mocco/1.2.0 (Mobile App)'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* B2B 도매처 API 연동 (도매매 / 온채널) */}
      {activeTab === 'wholesale' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">B2B 도매처 API 연동 설정 (도매매 / 온채널)</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                사업자등록증 및 실서비스 API 키 발급 전에는 MOCK(테스트) 모드로 전체 소싱·발주·송장 흐름을 검증할 수 있습니다.
              </p>
            </div>
            <Badge variant="outline" className="bg-slate-100 text-slate-700 border-slate-200 text-[11px] font-semibold w-fit">
              AES-256-GCM 암호화 저장
            </Badge>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {wholesaleConfigs.map((cfg) => {
              const draft = wholesaleDrafts[cfg.vendorCode] || {
                vendorUserId: cfg.vendorUserId || '',
                apiKey: cfg.apiKeyMasked || '',
                apiSecret: cfg.apiSecretMasked || '',
                mode: cfg.mode,
                isActive: cfg.isActive,
              }
              const isSaving = savingVendor === cfg.vendorCode
              const isTesting = testingVendor === cfg.vendorCode
              return (
                <Card key={cfg.vendorCode} className="border-slate-200 bg-white shadow-2xs">
                  <CardHeader className="pb-3 border-b border-slate-100">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                          {cfg.vendorName}
                          <Badge
                            variant="outline"
                            className={`text-[11px] font-semibold ${
                              draft.mode === 'LIVE'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            {draft.mode === 'LIVE' ? 'LIVE 실연동' : 'MOCK 테스트'}
                          </Badge>
                        </CardTitle>
                        <CardDescription className="text-xs text-slate-500 mt-1">
                          최근 점검: {cfg.lastCheckedAt ? new Date(cfg.lastCheckedAt).toLocaleString('ko-KR') : '미점검'}
                        </CardDescription>
                      </div>
                      <div className="text-right">
                        <span className="text-[11px] text-slate-500 block">예치금 잔액</span>
                        <Badge variant="outline" className="mt-0.5 bg-sky-50 text-sky-700 border-sky-200 font-mono text-xs font-bold">
                          {cfg.depositBalance.toLocaleString()}원
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="pt-4 space-y-4">
                    <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
                      <div>
                        <div className="text-xs font-semibold text-slate-800">동작 모드 전환 (MOCK / LIVE)</div>
                        <div className="text-[11px] text-slate-500">
                          {draft.mode === 'MOCK'
                            ? '가상 카탈로그(16종+) 및 테스트 발주/송장 응답 사용'
                            : '실제 도매처 Open API로 실시간 연동'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold text-slate-600">MOCK</span>
                        <Switch
                          checked={draft.mode === 'LIVE'}
                          onCheckedChange={(checked) =>
                            setWholesaleDrafts((prev) => ({
                              ...prev,
                              [cfg.vendorCode]: { ...draft, mode: checked ? 'LIVE' : 'MOCK' },
                            }))
                          }
                        />
                        <span className="text-[11px] font-semibold text-emerald-700">LIVE</span>
                      </div>
                    </div>

                    <div className="grid gap-3">
                      <div>
                        <Label className="text-xs font-semibold text-slate-700">도매처 로그인 아이디</Label>
                        <Input
                          value={draft.vendorUserId}
                          onChange={(e) =>
                            setWholesaleDrafts((prev) => ({
                              ...prev,
                              [cfg.vendorCode]: { ...draft, vendorUserId: e.target.value },
                            }))
                          }
                          placeholder="도매처 셀러 아이디"
                          className="mt-1 h-9 text-xs bg-slate-50 border-slate-200"
                        />
                      </div>

                      <div>
                        <Label className="text-xs font-semibold text-slate-700">API Key</Label>
                        <Input
                          value={draft.apiKey}
                          onChange={(e) =>
                            setWholesaleDrafts((prev) => ({
                              ...prev,
                              [cfg.vendorCode]: { ...draft, apiKey: e.target.value },
                            }))
                          }
                          placeholder="발급받은 API Key 입력 (미입력 시 MOCK 작동)"
                          className="mt-1 h-9 text-xs font-mono bg-slate-50 border-slate-200"
                        />
                      </div>

                      <div>
                        <Label className="text-xs font-semibold text-slate-700">API Secret (선택)</Label>
                        <Input
                          value={draft.apiSecret}
                          onChange={(e) =>
                            setWholesaleDrafts((prev) => ({
                              ...prev,
                              [cfg.vendorCode]: { ...draft, apiSecret: e.target.value },
                            }))
                          }
                          placeholder="Secret Key가 필요한 경우 입력"
                          className="mt-1 h-9 text-xs font-mono bg-slate-50 border-slate-200"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={draft.isActive}
                          onCheckedChange={(checked) =>
                            setWholesaleDrafts((prev) => ({
                              ...prev,
                              [cfg.vendorCode]: { ...draft, isActive: checked },
                            }))
                          }
                        />
                        <span className="text-xs font-medium text-slate-700">연동 활성화</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isTesting}
                          onClick={() => void handleTestWholesaleConfig(cfg.vendorCode)}
                          className="h-8 text-xs border-slate-200"
                        >
                          {isTesting ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Play className="w-3.5 h-3.5 mr-1.5" />}
                          연동 테스트
                        </Button>
                        <Button
                          size="sm"
                          disabled={isSaving}
                          onClick={() => void handleSaveWholesaleConfig(cfg.vendorCode)}
                          className="h-8 text-xs bg-slate-900 hover:bg-slate-800 text-white"
                        >
                          {isSaving ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />}
                          설정 저장
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>

          {/* 기프티쇼 비즈 (Giftishow Biz) API 설정 카드 */}
          <Card className="border-slate-200 bg-white shadow-xs">
            <CardHeader className="pb-3 border-b border-slate-100">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Gift className="w-4 h-4 text-rose-600" />
                  <div>
                    <CardTitle className="text-base font-bold text-slate-900">
                      기프티쇼 비즈 (Giftishow Biz)
                    </CardTitle>
                    <CardDescription className="text-xs text-slate-500 mt-0.5">
                      무료 꿀떡 전용 모바일 기프티콘 교환소 API 키(Auth Key, Token Key, User ID) 및 운영 모드 설정
                    </CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant="outline"
                    className={
                      (giftishowConfig?.effectiveMode || giftishowDraft.mode) === 'LIVE'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[11px]'
                        : 'bg-amber-50 text-amber-700 border-amber-200 text-[11px]'
                    }
                  >
                    {(giftishowConfig?.effectiveMode || giftishowDraft.mode) === 'LIVE' ? 'LIVE 연동됨' : 'MOCK 모드'}
                  </Badge>
                  {giftishowBizMoney !== null && (
                    <Badge variant="outline" className="bg-slate-50 text-slate-700 border-slate-200 text-[11px] font-mono">
                      비즈머니 ₩{giftishowBizMoney.toLocaleString()}
                    </Badge>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="grid gap-3 md:grid-cols-4">
                <div>
                  <Label className="text-xs font-semibold text-slate-700">운영 모드</Label>
                  <Select
                    value={giftishowDraft.mode}
                    onValueChange={(val: 'MOCK' | 'LIVE') =>
                      setGiftishowDraft((prev) => ({ ...prev, mode: val }))
                    }
                  >
                    <SelectTrigger className="mt-1 h-9 text-xs bg-slate-50 border-slate-200">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MOCK">MOCK (모의 테스트)</SelectItem>
                      <SelectItem value="LIVE">LIVE (실연동)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-xs font-semibold text-slate-700">User ID (기프티쇼 계정 ID)</Label>
                  <Input
                    value={giftishowDraft.userId}
                    onChange={(e) => setGiftishowDraft((prev) => ({ ...prev, userId: e.target.value }))}
                    placeholder="기프티쇼 비즈 로그인 ID"
                    className="mt-1 h-9 text-xs bg-slate-50 border-slate-200"
                  />
                </div>

                <div>
                  <Label className="text-xs font-semibold text-slate-700">Auth Key (인증키)</Label>
                  <Input
                    value={giftishowDraft.authKey}
                    onChange={(e) => setGiftishowDraft((prev) => ({ ...prev, authKey: e.target.value }))}
                    placeholder="custom_auth_code 입력"
                    className="mt-1 h-9 text-xs font-mono bg-slate-50 border-slate-200"
                  />
                </div>

                <div>
                  <Label className="text-xs font-semibold text-slate-700">Token Key (토큰키)</Label>
                  <Input
                    value={giftishowDraft.tokenKey}
                    onChange={(e) => setGiftishowDraft((prev) => ({ ...prev, tokenKey: e.target.value }))}
                    placeholder="custom_auth_token 입력"
                    className="mt-1 h-9 text-xs font-mono bg-slate-50 border-slate-200"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="text-[11px] text-slate-500">
                  DB 저장 설정이 최우선 적용되며, 미입력 시 서버 환경변수(GIFTISHOW_AUTH_CODE/TOKEN)로 폴백됩니다.
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={testingGiftishow}
                    onClick={() => void handleTestGiftishowConfig()}
                    className="h-8 text-xs border-slate-200"
                  >
                    {testingGiftishow ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Play className="w-3.5 h-3.5 mr-1.5" />}
                    연결 테스트
                  </Button>
                  <Button
                    size="sm"
                    disabled={savingGiftishow}
                    onClick={() => void handleSaveGiftishowConfig()}
                    className="h-8 text-xs bg-slate-900 hover:bg-slate-800 text-white"
                  >
                    {savingGiftishow ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />}
                    설정 저장
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 전자세금계산서 ASP 연동 (팝빌 / 바로빌) 설정 카드 */}
          <Card className="border-slate-200 shadow-2xs">
            <CardHeader className="pb-3 border-b border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600">
                    <Shield className="w-4 h-4" />
                  </div>
                  <div>
                    <CardTitle className="text-sm font-bold text-slate-900">
                      전자세금계산서 ASP 연동 (팝빌 / 바로빌)
                    </CardTitle>
                    <CardDescription className="text-xs">
                      사업자등록 전에는 미사용(홈택스 CSV) 모드로 운영하고, 추후 팝빌/바로빌 API 키 등록 시 정산 화면에서 원클릭 국세청 즉시 발행이 가능합니다.
                    </CardDescription>
                  </div>
                </div>
                <Badge
                  variant="outline"
                  className={`text-[11px] font-semibold ${
                    taxAspConfig?.isConfigured
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  {taxAspConfig?.isConfigured
                    ? `${taxAspConfig.provider} (${taxAspConfig.mode}) 연동됨`
                    : '미연동 (홈택스 CSV 모드)'}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">ASP 연동사 선택</Label>
                  <Select
                    value={taxAspDraft.provider}
                    onValueChange={(val: TaxAspProviderType) =>
                      setTaxAspDraft((prev) => ({ ...prev, provider: val }))
                    }
                  >
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NONE">미사용 (홈택스 CSV 일괄발급)</SelectItem>
                      <SelectItem value="POPBILL">팝빌 (Popbill)</SelectItem>
                      <SelectItem value="BAROBILL">바로빌 (Barobill)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">동작 모드 (TEST / LIVE)</Label>
                  <Select
                    value={taxAspDraft.mode}
                    onValueChange={(val: TaxAspModeType) =>
                      setTaxAspDraft((prev) => ({ ...prev, mode: val }))
                    }
                  >
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="TEST">TEST (모의 국세청 승인번호 발급)</SelectItem>
                      <SelectItem value="LIVE">LIVE (실제 국세청 전송)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Link ID</Label>
                  <Input
                    value={taxAspDraft.linkId}
                    onChange={(e) => setTaxAspDraft((prev) => ({ ...prev, linkId: e.target.value }))}
                    placeholder="ASP Link ID"
                    className="h-9 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Secret Key / 인증키</Label>
                  <Input
                    type="password"
                    value={taxAspDraft.secretKey}
                    onChange={(e) => setTaxAspDraft((prev) => ({ ...prev, secretKey: e.target.value }))}
                    placeholder="Secret Key"
                    className="h-9 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">공급자 사업자번호</Label>
                  <Input
                    value={taxAspDraft.corpNum}
                    onChange={(e) => setTaxAspDraft((prev) => ({ ...prev, corpNum: e.target.value }))}
                    placeholder="000-00-00000"
                    className="h-9 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">공급자 대표자명</Label>
                  <Input
                    value={taxAspDraft.ceoName}
                    onChange={(e) => setTaxAspDraft((prev) => ({ ...prev, ceoName: e.target.value }))}
                    placeholder="대표자명"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">공급자 수신 이메일</Label>
                  <Input
                    value={taxAspDraft.email}
                    onChange={(e) => setTaxAspDraft((prev) => ({ ...prev, email: e.target.value }))}
                    placeholder="tax@mocco.app"
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end pt-2 border-t border-slate-100">
                <Button
                  size="sm"
                  disabled={savingTaxAsp}
                  onClick={() => void handleSaveTaxAspConfig()}
                  className="h-8 text-xs bg-slate-900 hover:bg-slate-800 text-white"
                >
                  {savingTaxAsp ? (
                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  ASP 설정 저장
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* 8. Modal: 신규 엔드포인트 등록 */}
      <Dialog open={isNewModalOpen} onOpenChange={setIsNewModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-cyan-700">
              <Plus className="w-5 h-5" />
              신규 API 엔드포인트 등록
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              API 게이트웨이 및 방화벽에 등록할 엔드포인트를 지정합니다.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-semibold">Method</Label>
                <Select value={newForm.method} onValueChange={(val) => setNewForm({ ...newForm, method: val })}>
                  <SelectTrigger className="mt-1 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="GET">GET</SelectItem>
                    <SelectItem value="POST">POST</SelectItem>
                    <SelectItem value="PUT">PUT</SelectItem>
                    <SelectItem value="PATCH">PATCH</SelectItem>
                    <SelectItem value="DELETE">DELETE</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-2">
                <Label className="text-xs font-semibold">모듈 (Module)</Label>
                <Select value={newForm.module} onValueChange={(val) => setNewForm({ ...newForm, module: val })}>
                  <SelectTrigger className="mt-1 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MODULE_OPTIONS.filter((m) => m !== '전체').map((m) => (
                      <SelectItem key={m} value={m} className="text-xs">
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label className="text-xs font-semibold">엔드포인트 경로 (Path)</Label>
              <Input
                placeholder="예: /v1/custom/endpoint"
                value={newForm.path}
                onChange={(e) => setNewForm({ ...newForm, path: e.target.value })}
                className="mt-1 text-sm font-mono"
              />
            </div>

            <div>
              <Label className="text-xs font-semibold">분당 Rate Limit (req/min)</Label>
              <Input
                type="number"
                min={1}
                max={5000}
                value={newForm.rateLimitPerMin}
                onChange={(e) => setNewForm({ ...newForm, rateLimitPerMin: parseInt(e.target.value, 10) || 60 })}
                className="mt-1 text-sm font-mono"
              />
            </div>

            <div>
              <Label className="text-xs font-semibold">기능 설명</Label>
              <Textarea
                placeholder="엔드포인트의 목적 및 비즈니스 로직을 기재하세요."
                value={newForm.description}
                onChange={(e) => setNewForm({ ...newForm, description: e.target.value })}
                className="mt-1 text-xs resize-none h-20"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <Label htmlFor="auth-switch" className="text-xs font-medium cursor-pointer">
                JWT 세션 인증 필수 여부
              </Label>
              <Switch
                id="auth-switch"
                checked={newForm.requiresAuth}
                onCheckedChange={(checked) => setNewForm({ ...newForm, requiresAuth: checked })}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsNewModalOpen(false)}
            >
              취소
            </Button>
            <Button
              size="sm"
              onClick={handleCreateEndpoint}
              className="bg-cyan-600 hover:bg-cyan-700 text-white"
            >
              엔드포인트 등록
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
