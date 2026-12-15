'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Circle,
  Disc3,
  Gift,
  Package,
  PackageOpen,
  PlayCircle,
  Share2,
  Sparkles,
  Star,
  Ticket,
  Timer,
  Trophy,
  Truck,
  Users,
  X,
} from 'lucide-react'
import WebLoginModal from '@/components/auth/WebLoginModal'
import { BannerImageUploader } from '@/components/BannerImageUploader'
import { RouletteWheelModal } from '@/components/RouletteWheelModal'
import { sanitizeWebImageUrl } from '@/lib/normalize'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/components/ui/use-toast'
import {
  adStepEventCampaign,
  chargeAdSpinCampaign,
  claimEventCampaign,
  claimEventPartyOrder,
  createEventRaffleReview,
  getActiveEvents,
  getEndedEvents,
  getEventPartyStatus,
  getEventProgress,
  getEventRaffleStatus,
  getWebRewardsStatus,
  getWebWeeklyRaffle,
  openEventRaffleCapsule,
  openWebRewardCapsule,
  spinEventCampaign,
  startEventPartyRound,
  verifyEventPartyAd,
  type EventCampaignItem,
  type EventPartyStatus,
  type EventProgressItem,
  type EventRaffleStatus,
  type Party100ProductItem,
  type WebRewardsStatus,
} from '@/lib/api'
import { useWebAuth } from '@/lib/auth-context'

function formatDDay(endAt: string): string {
  const diffMs = new Date(endAt).getTime() - Date.now()
  if (diffMs <= 0) return '종료됨'
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24))
  if (days >= 180) return '상시 진행'
  return `D-${days}`
}

function formatCountdown(sec: number): string {
  const d = Math.floor(sec / 86400)
  const h = Math.floor((sec % 86400) / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  return `${d}일 ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function SafeProductImage({
  src,
  alt,
  className = 'w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0',
  fallbackClassName = 'w-12 h-12 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0',
}: {
  src?: string | null
  alt: string
  className?: string
  fallbackClassName?: string
}) {
  const safeSrc = sanitizeWebImageUrl(src)
  const [broken, setBroken] = useState(false)
  useEffect(() => {
    setBroken(false)
  }, [safeSrc])

  if (!safeSrc || broken) {
    return (
      <div className={fallbackClassName}>
        <Package className="w-5 h-5 text-slate-400" />
      </div>
    )
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={safeSrc} alt={alt} onError={() => setBroken(true)} className={className} />
  )
}

function EventBannerGraphic({ ev, badgeText }: { ev: EventCampaignItem; badgeText: string }) {
  const [imgBroken, setImgBroken] = useState(false)
  const safeBannerUrl = sanitizeWebImageUrl(ev.bannerImageUrl)
  const accent = ev.themeColor || '#FF3B6B'

  return (
    <div className="aspect-[2/1] bg-slate-100 relative overflow-hidden border-b border-slate-100">
      {safeBannerUrl && !imgBroken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={safeBannerUrl}
          alt={ev.title}
          className="w-full h-full object-cover"
          onError={() => setImgBroken(true)}
        />
      ) : (
        <div
          className="w-full h-full flex items-center justify-between px-6 py-4 text-white"
          style={{ backgroundColor: accent }}
        >
          <div className="space-y-1 max-w-[75%]">
            <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-white/20">
              MOCCO EVENT
            </span>
            <div className="text-base sm:text-lg font-extrabold leading-snug line-clamp-2">{ev.title}</div>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
            {ev.engineType === 'WELCOME_SPIN' ? (
              <Disc3 className="w-7 h-7 text-white" />
            ) : ev.engineType === 'PARTY_GROUP_BUY' ? (
              <Users className="w-7 h-7 text-white" />
            ) : ev.engineType === 'RAFFLE_CAPSULE' ? (
              <Trophy className="w-7 h-7 text-white" />
            ) : (
              <Gift className="w-7 h-7 text-white" />
            )}
          </div>
        </div>
      )}
      <Badge className="absolute top-3 left-3 bg-slate-900/85 text-white border-none text-[11px] font-bold">
        {badgeText}
      </Badge>
    </div>
  )
}

export default function WebEventsHubPage() {
  const { toast } = useToast()
  const { isAuthenticated, openLoginModal } = useWebAuth()

  const [tab, setTab] = useState<'ACTIVE' | 'ENDED'>('ACTIVE')
  const [activeList, setActiveList] = useState<EventCampaignItem[]>([])
  const [endedList, setEndedList] = useState<EventCampaignItem[]>([])
  const [progressMap, setProgressMap] = useState<Record<string, EventProgressItem>>({})
  const [partyStatusMap, setPartyStatusMap] = useState<Record<string, EventPartyStatus>>({})
  const [raffleStatusMap, setRaffleStatusMap] = useState<Record<string, EventRaffleStatus>>({})
  const [loading, setLoading] = useState(true)

  // Pure roulette modal state
  const [spinModalEvent, setSpinModalEvent] = useState<EventCampaignItem | null>(null)
  const [partyDetailModal, setPartyDetailModal] = useState<{
    campaignId: string
    product: Party100ProductItem
    requiredInvites: number
    specialPrice: number
    canStart: boolean
    hasActiveRound: boolean
  } | null>(null)
  const [detailImageIdx, setDetailImageIdx] = useState(0)

  // Raffle & reward status
  const [rewardStatus, setRewardStatus] = useState<WebRewardsStatus | null>(null)
  const [raffleInfo, setRaffleInfo] = useState<any>(null)
  const [countdownSec, setCountdownSec] = useState(0)
  const [busyCampaignId, setBusyCampaignId] = useState<string | null>(null)
  const [openingCapsule, setOpeningCapsule] = useState(false)
  const [capsuleResult, setCapsuleResult] = useState<any>(null)
  const [capsuleAnimModal, setCapsuleAnimModal] = useState<{
    campaignId: string
    title: string
    phase: 'SHAKING' | 'OPENED'
    ticketGained: number
    bonusHoney: number
    myTickets: number
    estimatedWinRatePct: number
  } | null>(null)
  const [reviewModal, setReviewModal] = useState<{
    campaignId: string
    rankLabel: string
    prizeName: string
    bonusHoney: number
  } | null>(null)
  const [reviewRating, setReviewRating] = useState(5)
  const [reviewContent, setReviewContent] = useState('')
  const [reviewImageUrl, setReviewImageUrl] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)

const WEB_EVENTS_SWR_KEY = 'mocco_web_events_swr_v1'

  const loadAll = useCallback(async () => {
    let hasCache = false
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(WEB_EVENTS_SWR_KEY)
        if (raw) {
          const parsed = JSON.parse(raw)
          if (Array.isArray(parsed?.activeList) && parsed.activeList.length > 0) {
            setActiveList(parsed.activeList)
            if (Array.isArray(parsed?.endedList)) setEndedList(parsed.endedList)
            setLoading(false)
            hasCache = true
          }
        }
      } catch {
        // Ignore storage errors
      }
    }
    if (!hasCache) setLoading(true)

    try {
      // 1. active 이벤트를 최우선 조회해 즉시 렌더링 (ended/부가 API 대기 안 함)
      const activePromise = getActiveEvents(false).catch(() => [] as EventCampaignItem[])
      const endedPromise = getEndedEvents().catch(() => [] as EventCampaignItem[])
      const statusPromise = getWebRewardsStatus().catch(() => null)
      const rafflePromise = getWebWeeklyRaffle().catch(() => null)

      const act = await activePromise
      setActiveList(act)
      setLoading(false)

      const [endedRes, statusRes, raffleRes] = await Promise.allSettled([
        endedPromise,
        statusPromise,
        rafflePromise,
      ])

      const end = endedRes.status === 'fulfilled' ? endedRes.value : []
      if (endedRes.status === 'fulfilled') setEndedList(end)
      if (statusRes.status === 'fulfilled') setRewardStatus(statusRes.value)
      if (raffleRes.status === 'fulfilled' && raffleRes.value) {
        setRaffleInfo(raffleRes.value)
        setCountdownSec(Number(raffleRes.value.remainingSeconds ?? 0))
      }

      if (typeof window !== 'undefined' && act.length > 0) {
        try {
          window.localStorage.setItem(
            WEB_EVENTS_SWR_KEY,
            JSON.stringify({ activeList: act, endedList: end, savedAt: Date.now() }),
          )
        } catch {
          // Ignore quota errors
        }
      }

      // 2. 진행도 / 파티 / 래플 상태는 단일 병렬 Promise.allSettled로 동시 갱신
      const [progressEntries, partyEntries, raffleEntries] = await Promise.all([
        Promise.all(
          act
            .filter((ev) => ev.engineType === 'WELCOME_SPIN')
            .map(async (ev) => [ev.id, await getEventProgress(ev.id).catch(() => null)] as const),
        ),
        Promise.all(
          act
            .filter((ev) => ev.engineType === 'PARTY_GROUP_BUY')
            .map(async (ev) => [ev.id, await getEventPartyStatus(ev.id).catch(() => null)] as const),
        ),
        Promise.all(
          act
            .filter((ev) => ev.engineType === 'RAFFLE_CAPSULE')
            .map(async (ev) => [ev.id, await getEventRaffleStatus(ev.id).catch(() => null)] as const),
        ),
      ])

      const nextMap: Record<string, EventProgressItem> = {}
      for (const [id, p] of progressEntries) {
        if (p) nextMap[id] = p
      }
      setProgressMap(nextMap)

      const nextPartyMap: Record<string, EventPartyStatus> = {}
      for (const [id, st] of partyEntries) {
        if (st) nextPartyMap[id] = st
      }
      setPartyStatusMap(nextPartyMap)

      const nextRaffleMap: Record<string, EventRaffleStatus> = {}
      for (const [id, st] of raffleEntries) {
        if (st) nextRaffleMap[id] = st
      }
      setRaffleStatusMap(nextRaffleMap)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAll()
  }, [loadAll, isAuthenticated])

  useEffect(() => {
    if (countdownSec <= 0) return
    const t = setInterval(() => {
      setCountdownSec((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(t)
  }, [countdownSec])

  const requireLogin = (fn: () => void) => {
    if (!isAuthenticated) {
      toast({ title: '로그인이 필요합니다', description: '이벤트 참여를 위해 로그인해주세요.' })
      openLoginModal()
      return
    }
    fn()
  }

  const handleOpenSpinModal = (ev: EventCampaignItem) => {
    requireLogin(() => {
      setSpinModalEvent(ev)
    })
  }

  const handleRunPureSpin = async () => {
    if (!spinModalEvent) return null
    try {
      const res = await spinEventCampaign(spinModalEvent.id)
      if (res?.progress) {
        setProgressMap((prev) => ({ ...prev, [spinModalEvent.id]: res.progress }))
      }
      return res
    } catch (err: any) {
      toast({
        title: '스핀 안내',
        description: err?.response?.data?.message || '룰렛 스핀을 진행할 수 없습니다.',
        variant: 'destructive',
      })
      throw err
    }
  }

  const handleChargeAdSpin = async () => {
    if (!spinModalEvent) return null
    try {
      const res = await chargeAdSpinCampaign(spinModalEvent.id)
      if (res?.progress) {
        setProgressMap((prev) => ({ ...prev, [spinModalEvent.id]: res.progress }))
      }
      toast({ title: '스핀 충전 완료', description: res?.message || '스핀 기회가 충전되었습니다.' })
      return res
    } catch (err: any) {
      toast({
        title: '충전 안내',
        description: err?.response?.data?.message || '광고 스핀 충전을 진행할 수 없습니다.',
        variant: 'destructive',
      })
      throw err
    }
  }

  const handleCloseSpinModal = async () => {
    setSpinModalEvent(null)
    await loadAll()
  }

  const handleAdStep = (ev: EventCampaignItem) => {
    requireLogin(async () => {
      setBusyCampaignId(ev.id)
      try {
        const res = await adStepEventCampaign(ev.id)
        if (res?.progress) {
          setProgressMap((prev) => ({ ...prev, [ev.id]: res.progress }))
        }
        toast({ title: '광고 시청 미션', description: res?.message || '게이지가 적립되었습니다.' })
      } catch (err: any) {
        toast({
          title: '미션 안내',
          description: err?.response?.data?.message || '광고 미션 처리 중 오류가 발생했습니다.',
          variant: 'destructive',
        })
      } finally {
        setBusyCampaignId(null)
      }
    })
  }

  const handleClaimReward = (ev: EventCampaignItem) => {
    requireLogin(async () => {
      setBusyCampaignId(ev.id)
      try {
        const res = await claimEventCampaign(ev.id)
        if (res?.progress) {
          setProgressMap((prev) => ({ ...prev, [ev.id]: res.progress }))
        }
        toast({
          title: '최종 보상 수령 완료',
          description: res?.rewardedText || '보상이 지급되었습니다.',
        })
        await loadAll()
      } catch (err: any) {
        toast({
          title: '보상 수령 안내',
          description: err?.response?.data?.message || '아직 보상 조건을 달성하지 못했습니다.',
          variant: 'destructive',
        })
      } finally {
        setBusyCampaignId(null)
      }
    })
  }

  const handleShareInvite = async () => {
    const code = rewardStatus?.referral?.referralCode || ''
    const url = `${window.location.origin}/?ref=${code}`
    if (navigator.share) {
      await navigator.share({ title: '모꼬(MOCCO) 이벤트 초대', url }).catch(() => {})
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(url)
      toast({ title: '초대 링크 복사 완료', description: '친구에게 링크를 공유해보세요.' })
    }
  }

  const handleOpenCapsule = () => {
    requireLogin(async () => {
      setOpeningCapsule(true)
      try {
        const res = await openWebRewardCapsule()
        setCapsuleResult(res)
        toast({ title: '모꼬 캡슐 오픈', description: res.message })
        await loadAll()
      } catch (err: any) {
        toast({
          title: '캡슐 오픈 안내',
          description: err?.response?.data?.message || '무료 꿀떡 충전소에서 출석 또는 광고 시청 후 열 수 있습니다.',
          variant: 'destructive',
        })
      } finally {
        setOpeningCapsule(false)
      }
    })
  }

  const displayList = tab === 'ACTIVE' ? activeList : endedList

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <WebLoginModal />

      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900">
              <ArrowLeft className="w-4 h-4" />
              홈으로
            </Link>
            <span className="text-slate-300">|</span>
            <h1 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
              <Gift className="w-4 h-4 text-[#FF3B6B]" />
              모꼬 이벤트 허브
            </h1>
          </div>
          <Link href="/web/rewards">
            <Button variant="outline" size="sm" className="h-8 text-xs font-semibold border-slate-200">
              무료 꿀떡 충전소
            </Button>
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setTab('ACTIVE')}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors ${
              tab === 'ACTIVE'
                ? 'bg-[#FF3B6B] text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            진행 중인 이벤트 ({activeList.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('ENDED')}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors ${
              tab === 'ENDED'
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            종료된 이벤트 ({endedList.length})
          </button>
        </div>

        {loading ? (
          <div className="space-y-6">
            {[1, 2].map((idx) => (
              <Card key={idx} className="border-slate-200 bg-white overflow-hidden animate-pulse">
                <div className="aspect-[2/1] bg-slate-200/80" />
                <CardContent className="p-5 space-y-3">
                  <div className="h-5 w-2/3 bg-slate-200 rounded" />
                  <div className="h-4 w-full bg-slate-100 rounded" />
                  <div className="h-10 w-40 bg-slate-200 rounded-xl" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : displayList.length === 0 ? (
          <Card className="border-slate-200 bg-white">
            <CardContent className="py-14 text-center text-sm text-slate-500">
              {tab === 'ACTIVE' ? '현재 진행 중인 이벤트가 없습니다.' : '종료된 이벤트가 없습니다.'}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {displayList.map((ev) => {
              const prog = progressMap[ev.id]
              const cfg = (ev.configJson || {}) as Record<string, any>
              const pct = prog?.progressPct ?? 0

              return (
                <Card key={ev.id} className={`border-slate-200 bg-white overflow-hidden ${tab === 'ENDED' ? 'opacity-75' : ''}`}>
                  <EventBannerGraphic ev={ev} badgeText={tab === 'ACTIVE' ? formatDDay(ev.endAt) : '종료'} />

                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <CardTitle className="text-lg font-bold text-slate-900">{ev.title}</CardTitle>
                        <CardDescription className="text-xs text-slate-600 mt-1">{ev.subtitle}</CardDescription>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-400 shrink-0">
                        <Calendar className="w-3.5 h-3.5" />
                        {String(ev.startAt).slice(0, 10)} ~ {String(ev.endAt).slice(0, 10)}
                      </span>
                    </div>
                  </CardHeader>

                  {tab === 'ACTIVE' && (
                    <CardContent className="pt-2 space-y-4">
                      {/* Engine 1: Inline Mission Track */}
                      {ev.engineType === 'WELCOME_SPIN' && (
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4">
                          {/* Live Gauge Bar */}
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-xs font-bold">
                              <span className="text-slate-700">
                                {cfg.rewardType === 'PRODUCT'
                                  ? `목표 보상: ${cfg.productName || ev.title}`
                                  : `목표 보상: ${Number(cfg.rewardHoney ?? 1000).toLocaleString()} 무료 꿀떡`}
                              </span>
                              <span className="text-[#FF3B6B]">{pct}% 달성</span>
                            </div>
                            <div className="w-full h-3 rounded-full bg-slate-200 overflow-hidden">
                              <div
                                className="h-full bg-[#FF3B6B] rounded-full transition-all duration-700 ease-out"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {pct >= 100
                                ? '목표 100%를 달성했습니다! 아래에서 최종 보상을 수령하세요.'
                                : `보상 수령까지 ${100 - pct}% 남았습니다.`}
                            </div>
                          </div>

                          {/* Dynamic Step Checklist Track */}
                          {(() => {
                            const hasSpin = prog?.enableSpin ?? cfg.enableSpin !== false
                            const hasAd = prog?.enableAdMission ?? cfg.enableAdMission === true
                            const hasInvite = prog?.enableInviteMission ?? cfg.enableInviteMission === true
                            const stepOrder: Array<'SPIN' | 'AD' | 'INVITE'> = []
                            if (hasSpin) stepOrder.push('SPIN')
                            if (hasAd) stepOrder.push('AD')
                            if (hasInvite) stepOrder.push('INVITE')
                            const stepNum = (key: 'SPIN' | 'AD' | 'INVITE') => stepOrder.indexOf(key) + 1
                            const finalStepNum = stepOrder.length + 1
                            const colClass =
                              stepOrder.length === 1
                                ? 'lg:grid-cols-2'
                                : stepOrder.length === 2
                                ? 'lg:grid-cols-3'
                                : 'lg:grid-cols-4'

                            return (
                              <div className={`grid grid-cols-1 sm:grid-cols-2 ${colClass} gap-2.5`}>
                                {hasSpin && (
                                  <div className="rounded-lg border border-slate-200 bg-white p-3 flex flex-col justify-between gap-2">
                                    <div className="flex items-center justify-between">
                                      <span className="text-[11px] font-bold text-slate-500">STEP {stepNum('SPIN')}</span>
                                      {prog?.spinDone ? (
                                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                      ) : (
                                        <Circle className="w-4 h-4 text-slate-300" />
                                      )}
                                    </div>
                                    <div>
                                      <div className="text-xs font-bold text-slate-900">룰렛 돌리기</div>
                                      <div className="text-[11px] text-slate-500">남은 기회 {prog?.remainingSpins ?? 1}회</div>
                                    </div>
                                    <Button
                                      size="sm"
                                      disabled={(prog?.remainingSpins ?? 1) <= 0 && !prog?.canChargeAdSpin}
                                      onClick={() => handleOpenSpinModal(ev)}
                                      className="h-8 text-xs font-bold bg-[#FF3B6B] hover:bg-[#E02956] text-white disabled:bg-slate-200 disabled:text-slate-500"
                                    >
                                      {(prog?.remainingSpins ?? 1) > 0
                                        ? `룰렛 돌리기 (${prog?.remainingSpins ?? 1}회)`
                                        : prog?.canChargeAdSpin
                                        ? '광고로 스핀 충전'
                                        : '완료됨'}
                                    </Button>
                                  </div>
                                )}

                                {hasAd && (
                                  <div className="rounded-lg border border-slate-200 bg-white p-3 flex flex-col justify-between gap-2">
                                    <div className="flex items-center justify-between">
                                      <span className="text-[11px] font-bold text-slate-500">STEP {stepNum('AD')}</span>
                                      {(prog?.adViewsCount ?? 0) >= (prog?.requiredAds ?? cfg.requiredAds ?? 2) ? (
                                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                      ) : (
                                        <PlayCircle className="w-4 h-4 text-[#FF3B6B]" />
                                      )}
                                    </div>
                                    <div>
                                      <div className="text-xs font-bold text-slate-900">
                                        광고 {prog?.requiredAds ?? cfg.requiredAds ?? 2}회 보기 ({prog?.adViewsCount ?? 0}/{prog?.requiredAds ?? cfg.requiredAds ?? 2})
                                      </div>
                                      <div className="text-[11px] text-slate-500">회당 +{prog?.adPercentPerView ?? cfg.adPercentPerView ?? 15}%</div>
                                    </div>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      disabled={
                                        busyCampaignId === ev.id ||
                                        (prog?.adViewsCount ?? 0) >= (prog?.requiredAds ?? cfg.requiredAds ?? 2)
                                      }
                                      onClick={() => handleAdStep(ev)}
                                      className="h-8 text-xs font-bold border-slate-200"
                                    >
                                      {(prog?.adViewsCount ?? 0) >= (prog?.requiredAds ?? cfg.requiredAds ?? 2)
                                        ? '완료됨'
                                        : '광고 보고 적립'}
                                    </Button>
                                  </div>
                                )}

                                {hasInvite && (
                                  <div className="rounded-lg border border-slate-200 bg-white p-3 flex flex-col justify-between gap-2">
                                    <div className="flex items-center justify-between">
                                      <span className="text-[11px] font-bold text-slate-500">STEP {stepNum('INVITE')}</span>
                                      {(prog?.inviteCount ?? 0) >= (prog?.requiredInvites ?? cfg.requiredInvites ?? 1) ? (
                                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                      ) : (
                                        <Share2 className="w-4 h-4 text-[#FF3B6B]" />
                                      )}
                                    </div>
                                    <div>
                                      <div className="text-xs font-bold text-slate-900">
                                        친구 {prog?.requiredInvites ?? cfg.requiredInvites ?? 1}명 초대 ({prog?.inviteCount ?? 0}/{prog?.requiredInvites ?? cfg.requiredInvites ?? 1})
                                      </div>
                                      <div className="text-[11px] text-slate-500">인당 +{prog?.invitePercentPerUser ?? cfg.invitePercentPerUser ?? 20}%</div>
                                    </div>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => void handleShareInvite()}
                                      className="h-8 text-xs font-bold border-slate-200"
                                    >
                                      초대 링크 공유
                                    </Button>
                                  </div>
                                )}

                                <div className="rounded-lg border border-slate-200 bg-white p-3 flex flex-col justify-between gap-2">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-bold text-slate-500">STEP {finalStepNum}</span>
                                    {prog?.claimedAt ? (
                                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                    ) : (
                                      <Gift className="w-4 h-4 text-[#FF3B6B]" />
                                    )}
                                  </div>
                                  <div>
                                    <div className="text-xs font-bold text-slate-900">최종 보상 받기</div>
                                    <div className="text-[11px] text-slate-500">100% 달성 시 활성화</div>
                                  </div>
                                  <Button
                                    size="sm"
                                    disabled={!prog?.canClaim || busyCampaignId === ev.id}
                                    onClick={() => handleClaimReward(ev)}
                                    className="h-8 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white disabled:bg-slate-200 disabled:text-slate-500"
                                  >
                                    {prog?.claimedAt ? '수령 완료' : '최종 보상 받기'}
                                  </Button>
                                </div>
                              </div>
                            )
                          })()}
                        </div>
                      )}

                      {/* Engine 2: PARTY_GROUP_BUY */}
                      {ev.engineType === 'PARTY_GROUP_BUY' && (() => {
                        const party = partyStatusMap[ev.id]
                        const requiredInvites = party?.requiredInvites ?? Number(cfg.requiredInvites ?? cfg.inviteRequiredCount ?? 2)
                        const specialPrice = party?.specialPrice ?? Number(cfg.specialPrice ?? cfg.dealPriceKrw ?? 100)
                        const maxComp = party?.maxCompletionsPerUser ?? Number(cfg.maxCompletionsPerUser ?? 3)
                        const completedRounds = party?.completedRounds ?? 0
                        const activeRound = party?.activeRound || null
                        const catalog = party?.catalog || []
                        const canStart = party?.canStartNewRound ?? true
                        const isBusy = busyCampaignId === ev.id

                        return (
                          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="font-bold text-xs sm:text-sm text-slate-900 flex items-center gap-1.5">
                                <Users className="w-4 h-4 text-[#FF3B6B]" />
                                신규 CI 인증 친구 {requiredInvites}명 초대 시 {specialPrice.toLocaleString()}원 특가
                              </div>
                              <Badge className="bg-white text-slate-800 border-slate-200 text-[11px] font-bold">
                                {completedRounds}/{maxComp === 0 ? '무제한' : `${maxComp}회`} 완료
                                {maxComp === 0 || completedRounds < maxComp ? ' · 다른 상품으로 추가 도전 가능' : ' · 참여 한도 도달'}
                              </Badge>
                            </div>

                            {activeRound && (
                              <div className="rounded-xl border border-[#FF3B6B]/30 bg-white p-3.5 space-y-3">
                                <div className="flex items-center justify-between gap-3">
                                  <div className="flex items-center gap-3 min-w-0">
                                    <SafeProductImage
                                      src={activeRound.product?.thumbnailUrl}
                                      alt={activeRound.product?.title || '100원 공구 상품'}
                                    />
                                    <div className="min-w-0">
                                      <div className="text-[11px] font-bold text-[#FF3B6B]">
                                        진행 중 라운드 #{activeRound.roundNumber}
                                      </div>
                                      <div className="text-xs font-bold text-slate-900 truncate">
                                        {activeRound.product?.title || '100원 공구 선택 상품'}
                                      </div>
                                      <div className="text-[11px] text-slate-500">
                                        초대 현황: <b className="text-slate-900">{activeRound.invitedCount}</b> / {activeRound.requiredInvites}명
                                      </div>
                                    </div>
                                  </div>
                                  <div className="text-right shrink-0">
                                    <div className="text-sm font-extrabold text-[#FF3B6B]">
                                      {activeRound.specialPrice.toLocaleString()}원
                                    </div>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      requireLogin(() => {
                                        const code = rewardStatus?.referral?.referralCode || ''
                                        const inviteUrl =
                                          typeof window !== 'undefined'
                                            ? `${window.location.origin}/?ref=${encodeURIComponent(code)}`
                                            : ''
                                        if (typeof navigator !== 'undefined' && navigator.clipboard && inviteUrl) {
                                          void navigator.clipboard.writeText(inviteUrl)
                                          toast({
                                            title: '초대 링크 복사 완료',
                                            description: '친구가 이 링크로 가입하고 CI 본인인증을 완료하면 현재 라운드에 반영됩니다.',
                                          })
                                        }
                                      })
                                    }
                                    className="h-8 text-xs font-bold border-slate-300"
                                  >
                                    <Share2 className="w-3.5 h-3.5 mr-1.5" />
                                    초대 링크 공유
                                  </Button>

                                  {party?.requireAdView && !activeRound.adVerified && (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      disabled={isBusy}
                                      onClick={() =>
                                        requireLogin(async () => {
                                          setBusyCampaignId(ev.id)
                                          try {
                                            const res = await verifyEventPartyAd(ev.id)
                                            setPartyStatusMap((prev) => ({ ...prev, [ev.id]: res }))
                                            toast({ title: '광고 조건 완료', description: '추가 광고 시청 조건이 충족되었습니다.' })
                                          } catch (err: any) {
                                            toast({
                                              title: '처리 실패',
                                              description: err?.response?.data?.message || '잠시 후 다시 시도해주세요.',
                                              variant: 'destructive',
                                            })
                                          } finally {
                                            setBusyCampaignId(null)
                                          }
                                        })
                                      }
                                      className="h-8 text-xs font-bold border-slate-300"
                                    >
                                      <PlayCircle className="w-3.5 h-3.5 mr-1.5 text-[#FF3B6B]" />
                                      광고 시청 조건 완료
                                    </Button>
                                  )}

                                  <Button
                                    size="sm"
                                    disabled={
                                      isBusy ||
                                      activeRound.invitedCount < activeRound.requiredInvites ||
                                      (Boolean(party?.requireAdView) && !activeRound.adVerified)
                                    }
                                    onClick={() =>
                                      requireLogin(async () => {
                                        setBusyCampaignId(ev.id)
                                        try {
                                          const res = await claimEventPartyOrder(ev.id)
                                          if (res?.status) {
                                            setPartyStatusMap((prev) => ({ ...prev, [ev.id]: res.status }))
                                          }
                                          toast({
                                            title: '100원 공구 주문 확정!',
                                            description: `주문번호 ${res.orderNumber}가 생성되었습니다.`,
                                          })
                                        } catch (err: any) {
                                          toast({
                                            title: '주문 확정 실패',
                                            description: err?.response?.data?.message || '초대 인원 달성 후 주문 가능합니다.',
                                            variant: 'destructive',
                                          })
                                        } finally {
                                          setBusyCampaignId(null)
                                        }
                                      })
                                    }
                                    className="h-8 bg-[#FF3B6B] hover:bg-[#E02956] text-white text-xs font-bold disabled:opacity-40"
                                  >
                                    {specialPrice.toLocaleString()}원 주문 확정
                                  </Button>
                                </div>
                              </div>
                            )}

                            {catalog.length === 0 ? (
                              <div className="rounded-lg border border-dashed border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
                                현재 등록된 100원 공구 상품이 없습니다.
                              </div>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                {catalog.map((prod) => (
                                  <div
                                    key={prod.id}
                                    className="rounded-xl border border-slate-200 bg-white p-3 flex flex-col justify-between gap-2.5"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setDetailImageIdx(0)
                                        setPartyDetailModal({
                                          campaignId: ev.id,
                                          product: prod,
                                          requiredInvites,
                                          specialPrice,
                                          canStart,
                                          hasActiveRound: Boolean(activeRound),
                                        })
                                      }}
                                      className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-90 transition-opacity"
                                    >
                                      <SafeProductImage src={prod.thumbnailUrl} alt={prod.title} />
                                      <div className="min-w-0">
                                        <div className="text-xs font-bold text-slate-900 line-clamp-2">{prod.title}</div>
                                        <div className="flex items-center gap-1.5 mt-0.5">
                                          <span className="text-[11px] text-slate-400 line-through">
                                            {prod.originalPrice.toLocaleString()}원
                                          </span>
                                          <Badge className="bg-[#FF3B6B] text-white border-none text-[10px] font-extrabold px-1.5 py-0">
                                            {specialPrice.toLocaleString()}원
                                          </Badge>
                                        </div>
                                        <div className="text-[10px] font-semibold text-slate-500 mt-0.5">
                                          상품 상세 보기 &gt;
                                        </div>
                                      </div>
                                    </button>
                                    <div className="flex items-center gap-1.5">
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => {
                                          setDetailImageIdx(0)
                                          setPartyDetailModal({
                                            campaignId: ev.id,
                                            product: prod,
                                            requiredInvites,
                                            specialPrice,
                                            canStart,
                                            hasActiveRound: Boolean(activeRound),
                                          })
                                        }}
                                        className="h-8 px-2.5 text-[11px] font-semibold border-slate-200 text-slate-700 shrink-0"
                                      >
                                        상세 보기
                                      </Button>
                                      <Button
                                        size="sm"
                                        disabled={!canStart || isBusy}
                                        onClick={() =>
                                          requireLogin(async () => {
                                            setBusyCampaignId(ev.id)
                                            try {
                                              const res = await startEventPartyRound(ev.id, prod.id)
                                              setPartyStatusMap((prev) => ({ ...prev, [ev.id]: res }))
                                              toast({
                                                title: '100원 공구 시작!',
                                                description: '초대 링크를 공유해 신규 친구를 초대해보세요.',
                                              })
                                            } catch (err: any) {
                                              toast({
                                                title: '시작 실패',
                                                description: err?.response?.data?.message || '잠시 후 다시 시도해주세요.',
                                                variant: 'destructive',
                                              })
                                            } finally {
                                              setBusyCampaignId(null)
                                            }
                                          })
                                        }
                                        className="flex-1 h-8 bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold disabled:opacity-40"
                                      >
                                        {activeRound ? '라운드 진행 중' : `${specialPrice.toLocaleString()}원 공구 시작`}
                                      </Button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )
                      })()}

                      {/* Engine 3: RAFFLE_CAPSULE */}
                      {ev.engineType === 'RAFFLE_CAPSULE' && (() => {
                        const rStatus = raffleStatusMap[ev.id]
                        const prizes = rStatus?.prizes || [
                          {
                            rankLabel: '1등',
                            prizeName: cfg.prizeName || raffleInfo?.prizeTitle || '주간 경품',
                            prizeType: 'GIFTISHOW',
                            winnerCount: cfg.winnerCount ?? 3,
                          },
                        ]
                        const remSec = rStatus ? rStatus.remainingSeconds : countdownSec
                        const remainingToday = rStatus?.remainingCapsulesToday ?? Number(cfg.dailyMaxCapsules ?? 3)
                        const showTotal = rStatus ? rStatus.showTotalTickets : cfg.showTotalTickets !== false

                        return (
                          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                                <Timer className="w-4 h-4 text-[#FF3B6B]" />
                                <span>{rStatus?.roundNo ?? 1}회차 추첨까지 {formatCountdown(remSec)}</span>
                              </div>
                              {showTotal && (
                                <Badge className="bg-slate-900 text-white border-none text-[11px] font-bold">
                                  총 {(rStatus?.totalTickets ?? 0).toLocaleString()}장 응모 중
                                </Badge>
                              )}
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                              <div className="rounded-xl border border-slate-200 bg-white p-3">
                                <div className="text-[11px] text-slate-500">내 보유 응모 티켓</div>
                                <div className="text-lg font-black text-[#FF3B6B] mt-0.5 flex items-center gap-1">
                                  <Ticket className="w-4 h-4" />
                                  {rStatus?.myTickets ?? 0}장
                                </div>
                              </div>
                              <div className="rounded-xl border border-slate-200 bg-white p-3">
                                <div className="text-[11px] text-slate-500">예상 당첨 확률</div>
                                <div className="text-lg font-black text-slate-900 mt-0.5">
                                  {rStatus?.estimatedWinRatePct ?? 0}%
                                </div>
                              </div>
                              <div className="col-span-2 sm:col-span-1 rounded-xl border border-slate-200 bg-white p-3">
                                <div className="text-[11px] text-slate-500">오늘 남은 캡슐 기회</div>
                                <div className="text-lg font-black text-slate-900 mt-0.5">
                                  {remainingToday} / {rStatus?.dailyMaxCapsules ?? 3}회
                                </div>
                              </div>
                            </div>

                            <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
                              <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                                <Trophy className="w-3.5 h-3.5 text-[#FF3B6B]" />
                                등수별 경품 라인업
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                {prizes.map((p, idx) => (
                                  <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                      <span className="inline-block text-[10px] font-extrabold text-[#FF3B6B]">{p.rankLabel}</span>
                                      <div className="text-xs font-bold text-slate-900 truncate">{p.prizeName}</div>
                                    </div>
                                    <Badge variant="outline" className="text-[10px] shrink-0 bg-white">
                                      {p.winnerCount}명
                                    </Badge>
                                  </div>
                                ))}
                              </div>
                            </div>

                            <div className="rounded-xl border border-[#FF3B6B]/30 bg-white p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-2xl bg-[#FF3B6B]/10 border border-[#FF3B6B]/20 flex items-center justify-center shrink-0">
                                  <PackageOpen className="w-6 h-6 text-[#FF3B6B]" />
                                </div>
                                <div className="text-xs">
                                  <div className="font-bold text-slate-900">모꼬 캡슐 열고 티켓 &amp; 꿀떡 받기</div>
                                  <div className="text-slate-500 mt-0.5">
                                    캡슐 1회 오픈 시 응모 티켓 +1장
                                    {(rStatus?.maxBonusHoney ?? 50) > 0 &&
                                      ` + ${rStatus?.minBonusHoney ?? 5}~${rStatus?.maxBonusHoney ?? 50} 무료 꿀떡 랜덤 지급`}
                                  </div>
                                </div>
                              </div>
                              <Button
                                size="sm"
                                disabled={openingCapsule || remainingToday <= 0}
                                onClick={() =>
                                  requireLogin(async () => {
                                    setOpeningCapsule(true)
                                    setCapsuleAnimModal({
                                      campaignId: ev.id,
                                      title: ev.title,
                                      phase: 'SHAKING',
                                      ticketGained: 1,
                                      bonusHoney: 0,
                                      myTickets: rStatus?.myTickets ?? 0,
                                      estimatedWinRatePct: rStatus?.estimatedWinRatePct ?? 0,
                                    })
                                    try {
                                      const [res] = await Promise.all([
                                        openEventRaffleCapsule(ev.id),
                                        new Promise((r) => setTimeout(r, 1100)),
                                      ])
                                      if (res?.status) {
                                        setRaffleStatusMap((prev) => ({ ...prev, [ev.id]: res.status }))
                                      }
                                      setCapsuleAnimModal({
                                        campaignId: ev.id,
                                        title: ev.title,
                                        phase: 'OPENED',
                                        ticketGained: res.ticketGained ?? 1,
                                        bonusHoney: res.bonusHoney ?? 0,
                                        myTickets: res.status?.myTickets ?? (rStatus?.myTickets ?? 0) + 1,
                                        estimatedWinRatePct: res.status?.estimatedWinRatePct ?? rStatus?.estimatedWinRatePct ?? 0,
                                      })
                                    } catch (err: any) {
                                      setCapsuleAnimModal(null)
                                      toast({
                                        title: '캡슐 오픈 실패',
                                        description: err?.response?.data?.message || '오늘의 캡슐 횟수를 확인해주세요.',
                                        variant: 'destructive',
                                      })
                                    } finally {
                                      setOpeningCapsule(false)
                                    }
                                  })
                                }
                                className="h-10 px-5 bg-[#FF3B6B] hover:bg-[#E02956] text-white text-xs font-extrabold shrink-0 disabled:opacity-40"
                              >
                                <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                                {remainingToday <= 0 ? '오늘 캡슐 완료' : `캡슐 열기 (${remainingToday}회 남음)`}
                              </Button>
                            </div>

                            {rStatus?.pendingReviewWin && (
                              <div className="rounded-xl border border-[#FF3B6B] bg-[#FFF1F2] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="text-xs">
                                  <div className="font-extrabold text-[#FF3B6B]">
                                    축하합니다! {rStatus.pendingReviewWin.rankLabel} ({rStatus.pendingReviewWin.prizeName}) 당첨자입니다!
                                  </div>
                                  <div className="text-slate-700 mt-0.5">
                                    당첨 인증 후기를 작성하시면{' '}
                                    {rStatus.reviewBonusHoney > 0
                                      ? `보너스 ${rStatus.reviewBonusHoney.toLocaleString()} 무료 꿀떡이 즉시 지급됩니다.`
                                      : '다른 회원들에게 생생한 후기가 공유됩니다.'}
                                  </div>
                                </div>
                                <Button
                                  size="sm"
                                  onClick={() => {
                                    setReviewRating(5)
                                    setReviewContent('')
                                    setReviewImageUrl('')
                                    setReviewModal({
                                      campaignId: ev.id,
                                      rankLabel: rStatus.pendingReviewWin!.rankLabel,
                                      prizeName: rStatus.pendingReviewWin!.prizeName,
                                      bonusHoney: rStatus.reviewBonusHoney,
                                    })
                                  }}
                                  className="h-9 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shrink-0"
                                >
                                  당첨 인증 후기 작성하기
                                </Button>
                              </div>
                            )}

                            {(rStatus?.winners?.length || 0) > 0 && (
                              <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
                                <div className="text-xs font-bold text-slate-900">최근 회차 당첨자 발표</div>
                                <div className="flex flex-wrap gap-1.5">
                                  {rStatus!.winners.slice(0, 12).map((w) => (
                                    <Badge key={w.id} variant="outline" className="text-[11px] bg-slate-50 border-slate-200 text-slate-700">
                                      {w.rankLabel} · {w.maskedNickname} ({w.prizeName})
                                    </Badge>
                                  ))}
                                </div>
                              </div>
                            )}

                            <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5">
                              <div className="text-xs font-bold text-slate-900">실제 당첨자 인증 후기</div>
                              {!rStatus?.reviews || rStatus.reviews.length === 0 ? (
                                <div className="text-xs text-slate-400 py-3 text-center">
                                  아직 등록된 당첨 인증 후기가 없습니다. 첫 당첨의 주인공이 되어보세요!
                                </div>
                              ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  {rStatus.reviews.map((rev) => (
                                    <div key={rev.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                                      <div className="flex items-center justify-between text-[11px]">
                                        <span className="font-bold text-slate-900">
                                          {rev.maskedNickname} · <span className="text-[#FF3B6B]">{rev.rankLabel}</span>
                                        </span>
                                        <span className="text-amber-500 font-bold">{'★'.repeat(rev.rating)}</span>
                                      </div>
                                      {rev.imageUrl && (
                                        <SafeProductImage
                                          src={rev.imageUrl}
                                          alt={rev.prizeName}
                                          className="w-full h-32 rounded-lg object-cover border border-slate-200"
                                          fallbackClassName="hidden"
                                        />
                                      )}
                                      <p className="text-xs text-slate-700 leading-relaxed">{rev.content}</p>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        )
                      })()}

                      {/* Engine 4: PROMO_BANNER */}
                      {ev.engineType === 'PROMO_BANNER' && (
                        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
                          <span className="text-xs text-slate-600">{ev.description || ev.subtitle}</span>
                          {cfg.targetUrl && (
                            <Link href={String(cfg.targetUrl)} className="shrink-0">
                              <Button size="sm" className="h-8 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold">
                                바로가기
                                <ArrowRight className="w-3.5 h-3.5 ml-1" />
                              </Button>
                            </Link>
                          )}
                        </div>
                      )}
                    </CardContent>
                  )}
                </Card>
              )
            })}
          </div>
        )}
      </main>

      {/* Multi-Sector Roulette Wheel Modal */}
      <RouletteWheelModal
        event={spinModalEvent}
        progress={spinModalEvent ? progressMap[spinModalEvent.id] ?? null : null}
        onClose={() => void handleCloseSpinModal()}
        onSpin={handleRunPureSpin}
        onChargeAdSpin={handleChargeAdSpin}
      />

      {/* 100원 공구 전용 상품 상세 보기 모달 */}
      <Dialog open={Boolean(partyDetailModal)} onOpenChange={(open) => { if (!open) setPartyDetailModal(null) }}>
        <DialogContent className="max-w-lg max-h-[88vh] flex flex-col p-0 overflow-hidden">
          {partyDetailModal && (() => {
            const p = partyDetailModal.product
            const allImages =
              p.images && p.images.length > 0 ? p.images : p.thumbnailUrl ? [p.thumbnailUrl] : []
            const activeSrc = allImages[detailImageIdx] || p.thumbnailUrl || null
            const discountPct =
              p.originalPrice > 0
                ? Math.max(1, Math.min(99, Math.round(((p.originalPrice - partyDetailModal.specialPrice) / p.originalPrice) * 100)))
                : 99

            return (
              <>
                <DialogHeader className="px-5 pt-4 pb-3 border-b border-slate-100">
                  <DialogTitle className="text-sm font-bold text-slate-900 pr-6 line-clamp-1">
                    {p.title}
                  </DialogTitle>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
                  {/* 이미지 갤러리 */}
                  <div className="space-y-2">
                    <div className="relative aspect-square w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                      <SafeProductImage
                        src={activeSrc}
                        alt={p.title}
                        className="w-full h-full object-cover"
                        fallbackClassName="w-full h-full bg-slate-100 flex items-center justify-center"
                      />
                      <Badge className="absolute top-3 left-3 bg-[#FF3B6B] text-white border-none text-xs font-extrabold px-2.5 py-1">
                        {discountPct}% OFF · {partyDetailModal.specialPrice.toLocaleString()}원 특가
                      </Badge>
                    </div>
                    {allImages.length > 1 && (
                      <div className="flex items-center gap-2 overflow-x-auto pb-1">
                        {allImages.map((imgUrl, idx) => (
                          <button
                            key={`${imgUrl}-${idx}`}
                            type="button"
                            onClick={() => setDetailImageIdx(idx)}
                            className={`rounded-lg overflow-hidden border-2 shrink-0 ${
                              idx === detailImageIdx ? 'border-[#FF3B6B]' : 'border-slate-200'
                            }`}
                          >
                            <SafeProductImage src={imgUrl} alt={`${p.title} ${idx + 1}`} className="w-14 h-14 object-cover" fallbackClassName="w-14 h-14 bg-slate-100 flex items-center justify-center" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 가격 및 혜택 */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      {p.category && (
                        <Badge variant="outline" className="text-[11px] border-slate-200 text-slate-600">
                          {p.category}
                        </Badge>
                      )}
                      {typeof p.party100Stock === 'number' && (
                        <Badge className="bg-slate-900 text-white border-none text-[11px]">
                          남은 이벤트 수량 {p.party100Stock}개
                        </Badge>
                      )}
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900 leading-snug">{p.title}</h3>
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-black text-[#FF3B6B]">
                        {partyDetailModal.specialPrice.toLocaleString()}원
                      </span>
                      <span className="text-sm text-slate-400 line-through">
                        {p.originalPrice.toLocaleString()}원
                      </span>
                    </div>
                  </div>

                  {/* 배송 및 참여 조건 */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2 text-xs text-slate-700">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600">
                        <Truck className="w-3.5 h-3.5 text-slate-500" />
                        배송비
                      </span>
                      <span className="font-bold text-slate-900">
                        {Number(p.shippingFee || 0) === 0 ? '무료배송' : `${Number(p.shippingFee).toLocaleString()}원`}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600">
                        <Users className="w-3.5 h-3.5 text-[#FF3B6B]" />
                        참여 조건
                      </span>
                      <span className="font-bold text-slate-900">
                        신규 CI 인증 친구 {partyDetailModal.requiredInvites}명 초대 시 {partyDetailModal.specialPrice.toLocaleString()}원 구매 가능
                      </span>
                    </div>
                  </div>

                  {/* 상품 상세 설명 & HTML */}
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <div className="text-xs font-bold text-slate-900">상품 상세 정보</div>
                    {p.description && (
                      <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">{p.description}</p>
                    )}
                    {p.detailHtml && (
                      <div
                        className="prose prose-sm max-w-none text-xs text-slate-700 [&_img]:rounded-lg [&_img]:max-w-full [&_img]:h-auto [&_img]:my-2"
                        onErrorCapture={(e) => {
                          if (e.target instanceof HTMLImageElement) {
                            e.target.style.display = 'none'
                          }
                        }}
                        dangerouslySetInnerHTML={{ __html: p.detailHtml }}
                      />
                    )}
                    {!p.description && !p.detailHtml && (
                      <p className="text-xs text-slate-400">등록된 상세 설명이 없습니다.</p>
                    )}
                  </div>
                </div>

                <DialogFooter className="px-5 py-3 border-t border-slate-100 bg-white">
                  <Button
                    disabled={!partyDetailModal.canStart || busyCampaignId === partyDetailModal.campaignId}
                    onClick={() =>
                      requireLogin(async () => {
                        const target = partyDetailModal
                        setBusyCampaignId(target.campaignId)
                        try {
                          const res = await startEventPartyRound(target.campaignId, target.product.id)
                          setPartyStatusMap((prev) => ({ ...prev, [target.campaignId]: res }))
                          setPartyDetailModal(null)
                          toast({
                            title: '100원 공구 시작!',
                            description: '초대 링크를 공유해 신규 친구를 초대해보세요.',
                          })
                        } catch (err: any) {
                          toast({
                            title: '시작 실패',
                            description: err?.response?.data?.message || '잠시 후 다시 시도해주세요.',
                            variant: 'destructive',
                          })
                        } finally {
                          setBusyCampaignId(null)
                        }
                      })
                    }
                    className="w-full h-11 bg-[#FF3B6B] hover:bg-[#E02956] text-white text-sm font-extrabold disabled:opacity-40"
                  >
                    {partyDetailModal.hasActiveRound
                      ? '진행 중인 라운드 완료 후 도전 가능'
                      : `이 상품 ${partyDetailModal.specialPrice.toLocaleString()}원 공구 시작하기`}
                  </Button>
                </DialogFooter>
              </>
            )
          })()}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(capsuleAnimModal)} onOpenChange={(open) => { if (!open && capsuleAnimModal?.phase === 'OPENED') setCapsuleAnimModal(null) }}>
        <DialogContent
          className="max-w-md border-slate-800 p-0 overflow-hidden text-white"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.96)' }}
        >
          <style>{`
            @keyframes moccoCapsuleShake {
              0%, 100% { transform: translateX(0) rotate(0deg) scale(1); }
              15% { transform: translateX(-9px) rotate(-7deg) scale(1.03); }
              30% { transform: translateX(9px) rotate(7deg) scale(1.04); }
              45% { transform: translateX(-8px) rotate(-6deg) scale(1.05); }
              60% { transform: translateX(8px) rotate(6deg) scale(1.05); }
              75% { transform: translateX(-5px) rotate(-4deg) scale(1.03); }
            }
            @keyframes moccoBurstPop {
              0% { transform: scale(0.35); opacity: 0; }
              65% { transform: scale(1.08); opacity: 1; }
              100% { transform: scale(1); opacity: 1; }
            }
            @keyframes moccoSunburstSpin {
              from { transform: rotate(0deg); }
              to { transform: rotate(360deg); }
            }
            @keyframes moccoConfettiBurst {
              0% { transform: translate(0, 0) scale(0.3) rotate(0deg); opacity: 1; }
              100% { transform: translate(var(--tx), var(--ty)) scale(1) rotate(var(--rot)); opacity: 0; }
            }
          `}</style>
          {capsuleAnimModal && (
            <div className="relative flex flex-col items-center justify-center px-6 py-7 text-center overflow-hidden min-h-[420px]">
              {/* Spotlight Glow */}
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    capsuleAnimModal.phase === 'OPENED'
                      ? 'radial-gradient(circle at 50% 42%, rgba(251, 191, 36, 0.34), rgba(255, 59, 107, 0.16) 40%, rgba(15, 23, 42, 0) 72%)'
                      : 'radial-gradient(circle at 50% 45%, rgba(255, 59, 107, 0.28), rgba(15, 23, 42, 0) 68%)',
                }}
              />

              <Badge className="relative z-10 bg-white/10 text-amber-300 border-white/15 text-[11px] font-bold mb-4">
                {capsuleAnimModal.title}
              </Badge>

              {/* 2-Piece 3D Gacha Capsule Stage */}
              <div className="relative z-10 flex items-center justify-center w-64 h-56 my-1">
                {capsuleAnimModal.phase === 'OPENED' && (
                  <>
                    {/* Sunburst Rays */}
                    <div
                      className="pointer-events-none absolute w-64 h-64 rounded-full opacity-40"
                      style={{
                        background:
                          'repeating-conic-gradient(from 0deg, rgba(253, 224, 71, 0.5) 0deg 12deg, transparent 12deg 24deg)',
                        animation: 'moccoSunburstSpin 12s linear infinite',
                        maskImage: 'radial-gradient(circle, black 25%, transparent 72%)',
                        WebkitMaskImage: 'radial-gradient(circle, black 25%, transparent 72%)',
                      }}
                    />
                    {/* 44 Confetti Particles */}
                    {Array.from({ length: 44 }).map((_, idx) => {
                      const angle = (idx / 44) * Math.PI * 2 + (idx % 3) * 0.14
                      const dist = 85 + ((idx * 19) % 85)
                      const tx = `${Math.round(Math.cos(angle) * dist)}px`
                      const ty = `${Math.round(Math.sin(angle) * dist)}px`
                      const rot = `${(idx % 2 === 0 ? 1 : -1) * (160 + (idx % 5) * 45)}deg`
                      const colors = ['#FF3B6B', '#FBBF24', '#34D399', '#60A5FA', '#F472B6', '#FDE047']
                      const bg = colors[idx % colors.length]
                      const size = idx % 3 === 0 ? 'w-2.5 h-2.5 rounded-full' : 'w-2.5 h-1.5 rounded-sm'
                      return (
                        <span
                          key={idx}
                          className={`pointer-events-none absolute ${size}`}
                          style={{
                            backgroundColor: bg,
                            ['--tx' as any]: tx,
                            ['--ty' as any]: ty,
                            ['--rot' as any]: rot,
                            animation: 'moccoConfettiBurst 1.15s cubic-bezier(0.16, 1, 0.3, 1) forwards',
                          }}
                        />
                      )
                    })}
                  </>
                )}

                {/* 3D Capsule Assembly */}
                <div
                  className="relative flex flex-col items-center justify-center"
                  style={
                    capsuleAnimModal.phase === 'SHAKING'
                      ? { animation: 'moccoCapsuleShake 0.45s ease-in-out infinite' }
                      : undefined
                  }
                >
                  {/* Top Coral-Pink Dome */}
                  <div
                    className={`relative w-32 h-16 rounded-t-full border-2 border-white/40 shadow-xl transition-all duration-500 ${
                      capsuleAnimModal.phase === 'OPENED' ? '-translate-y-12 -rotate-12 opacity-90' : ''
                    }`}
                    style={{
                      background: 'linear-gradient(155deg, #FF7A9A 0%, #FF3B6B 55%, #B91C47 100%)',
                    }}
                  >
                    <div className="absolute top-2.5 left-5 w-10 h-3.5 rounded-full bg-white/35 -rotate-12" />
                  </div>

                  {/* Center Golden Lock Ring (visible during shaking, splits open on OPENED) */}
                  <div
                    className={`relative z-20 -my-2 flex items-center justify-center w-36 h-4 rounded-full border border-amber-200/80 shadow-md transition-all duration-300 ${
                      capsuleAnimModal.phase === 'OPENED' ? 'scale-110 opacity-0' : 'opacity-100'
                    }`}
                    style={{
                      background: 'linear-gradient(90deg, #D97706 0%, #FDE68A 45%, #F59E0B 80%, #B45309 100%)',
                    }}
                  >
                    <div className="w-6 h-6 rounded-full bg-gradient-to-br from-amber-200 to-amber-500 border-2 border-white shadow" />
                  </div>

                  {/* Bottom Translucent Glow Shell */}
                  <div
                    className={`relative w-32 h-16 rounded-b-full border-2 border-white/50 shadow-xl transition-all duration-500 ${
                      capsuleAnimModal.phase === 'OPENED' ? 'translate-y-11 rotate-6 opacity-90' : ''
                    }`}
                    style={{
                      background: 'linear-gradient(180deg, rgba(255,255,255,0.95) 0%, rgba(226,232,240,0.9) 100%)',
                    }}
                  />

                  {/* Center Burst Reward Cards (Phase 2/3) */}
                  {capsuleAnimModal.phase === 'OPENED' && (
                    <div
                      className="absolute z-30 flex flex-col items-center gap-2 w-60"
                      style={{ animation: 'moccoBurstPop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) forwards' }}
                    >
                      <div
                        className="w-full rounded-xl border-2 border-amber-300 px-3.5 py-2.5 shadow-2xl text-slate-950"
                        style={{
                          background: 'linear-gradient(135deg, #FEF3C7 0%, #FBBF24 55%, #F59E0B 100%)',
                        }}
                      >
                        <div className="text-[10px] font-black tracking-wider uppercase text-amber-900">
                          RAFFLE TICKET +{capsuleAnimModal.ticketGained}
                        </div>
                        <div className="text-sm font-black">황금 래플 응모권 획득</div>
                      </div>
                      {capsuleAnimModal.bonusHoney > 0 && (
                        <div className="rounded-full bg-[#FF3B6B] border border-pink-300 px-4 py-1 text-xs font-extrabold text-white shadow-lg">
                          +{capsuleAnimModal.bonusHoney.toLocaleString()} 무료 꿀떡 지급!
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {capsuleAnimModal.phase === 'SHAKING' ? (
                <div className="relative z-10 mt-3 space-y-1">
                  <div className="text-base font-black text-white">모꼬 캡슐 충전 중...</div>
                  <div className="text-xs text-slate-300">황금 티켓과 보너스 꿀떡이 곧 터집니다!</div>
                </div>
              ) : (
                <div className="relative z-10 w-full mt-3 space-y-3">
                  <div className="rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 flex items-center justify-around text-xs">
                    <div>
                      <div className="text-slate-300 text-[11px]">내 누적 티켓</div>
                      <div className="text-base font-black text-amber-300">{capsuleAnimModal.myTickets}장</div>
                    </div>
                    <div className="h-7 w-px bg-white/15" />
                    <div>
                      <div className="text-slate-300 text-[11px]">예상 당첨 확률</div>
                      <div className="text-base font-black text-white">{capsuleAnimModal.estimatedWinRatePct}%</div>
                    </div>
                  </div>
                  <Button
                    onClick={() => setCapsuleAnimModal(null)}
                    className="w-full h-11 bg-[#FF3B6B] hover:bg-[#E02956] text-white text-sm font-extrabold"
                  >
                    확인
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(reviewModal)} onOpenChange={(open) => { if (!open) setReviewModal(null) }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">당첨 인증 후기 작성</DialogTitle>
          </DialogHeader>
          {reviewModal && (
            <div className="space-y-3 py-1">
              <div className="rounded-lg bg-[#FFF1F2] border border-[#FF3B6B]/20 px-3 py-2 text-xs font-semibold text-[#FF3B6B]">
                {reviewModal.rankLabel} · {reviewModal.prizeName}
                {reviewModal.bonusHoney > 0 && ` (작성 즉시 +${reviewModal.bonusHoney} 무료 꿀떡 지급)`}
              </div>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    className="p-1"
                  >
                    <Star
                      className={`w-6 h-6 ${star <= reviewRating ? 'text-amber-400 fill-amber-400' : 'text-slate-300'}`}
                    />
                  </button>
                ))}
              </div>
              <Textarea
                rows={4}
                value={reviewContent}
                onChange={(e) => setReviewContent(e.target.value)}
                placeholder="당첨 소감 및 인증 후기를 5자 이상 남겨주세요."
                className="text-xs"
              />
              <BannerImageUploader
                value={reviewImageUrl}
                onChange={setReviewImageUrl}
                specPreset="SQUARE_CARD"
                accentColor="#FF3B6B"
                emptyTitle="인증 사진 첨부 (선택)"
              />
            </div>
          )}
          <DialogFooter className="border-t border-slate-100 pt-3">
            <Button variant="outline" size="sm" onClick={() => setReviewModal(null)} className="h-9 text-xs">
              취소
            </Button>
            <Button
              size="sm"
              disabled={submittingReview || reviewContent.trim().length < 5}
              onClick={async () => {
                if (!reviewModal) return
                setSubmittingReview(true)
                try {
                  const res = await createEventRaffleReview(reviewModal.campaignId, {
                    rating: reviewRating,
                    content: reviewContent.trim(),
                    imageUrl: reviewImageUrl.trim() || undefined,
                  })
                  const refreshed = await getEventRaffleStatus(reviewModal.campaignId).catch(() => null)
                  if (refreshed) {
                    setRaffleStatusMap((prev) => ({ ...prev, [reviewModal.campaignId]: refreshed }))
                  }
                  toast({
                    title: '당첨 후기 등록 완료!',
                    description:
                      res.bonusHoney > 0
                        ? `보너스 ${res.bonusHoney.toLocaleString()} 무료 꿀떡이 지급되었습니다.`
                        : '소중한 후기가 등록되었습니다.',
                  })
                  setReviewModal(null)
                } catch (err: any) {
                  toast({
                    title: '등록 실패',
                    description: err?.response?.data?.message || '잠시 후 다시 시도해주세요.',
                    variant: 'destructive',
                  })
                } finally {
                  setSubmittingReview(false)
                }
              }}
              className="h-9 bg-[#FF3B6B] hover:bg-[#E02956] text-white text-xs font-bold"
            >
              {submittingReview ? '등록 중...' : '후기 등록하기'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
