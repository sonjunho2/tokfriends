'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Disc3,
  Gift,
  PackageOpen,
  Share2,
  Ticket,
  Timer,
  Trophy,
  Users,
} from 'lucide-react'
import WebLoginModal from '@/components/auth/WebLoginModal'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useToast } from '@/components/ui/use-toast'
import {
  claimWebWelcomeSpin,
  getActiveEvents,
  getEndedEvents,
  getWebRewardsStatus,
  getWebWeeklyRaffle,
  openWebRewardCapsule,
  type EventCampaignItem,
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

export default function WebEventsHubPage() {
  const { toast } = useToast()
  const { isAuthenticated, openLoginModal } = useWebAuth()

  const [tab, setTab] = useState<'ACTIVE' | 'ENDED'>('ACTIVE')
  const [activeList, setActiveList] = useState<EventCampaignItem[]>([])
  const [endedList, setEndedList] = useState<EventCampaignItem[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedEvent, setSelectedEvent] = useState<EventCampaignItem | null>(null)

  // Engine states
  const [rewardStatus, setRewardStatus] = useState<WebRewardsStatus | null>(null)
  const [raffleInfo, setRaffleInfo] = useState<any>(null)
  const [countdownSec, setCountdownSec] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [spinDeg, setSpinDeg] = useState(0)
  const [spinResult, setSpinResult] = useState<string | null>(null)
  const [openingCapsule, setOpeningCapsule] = useState(false)
  const [capsuleResult, setCapsuleResult] = useState<any>(null)

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const [act, end, status, raffle] = await Promise.all([
        getActiveEvents(false).catch(() => []),
        getEndedEvents().catch(() => []),
        getWebRewardsStatus().catch(() => null),
        getWebWeeklyRaffle().catch(() => null),
      ])
      setActiveList(act)
      setEndedList(end)
      setRewardStatus(status)
      if (raffle) {
        setRaffleInfo(raffle)
        setCountdownSec(Number(raffle.remainingSeconds ?? 0))
      }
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
  }, [countdownSec > 0])

  const requireLogin = (fn: () => void) => {
    if (!isAuthenticated) {
      toast({ title: '로그인이 필요합니다', description: '이벤트 참여를 위해 로그인해주세요.' })
      openLoginModal()
      return
    }
    fn()
  }

  const handleOpenEvent = (ev: EventCampaignItem) => {
    setSpinResult(null)
    setCapsuleResult(null)
    setSelectedEvent(ev)
  }

  const handleRunSpin = () => {
    requireLogin(async () => {
      if (spinning) return
      setSpinning(true)
      setSpinDeg((prev) => prev + 1440)
      try {
        const res = await claimWebWelcomeSpin()
        setTimeout(async () => {
          setSpinResult(res.message)
          toast({ title: '웰컴 룰렛 당첨', description: res.message })
          await loadAll()
          setSpinning(false)
        }, 1100)
      } catch (err: any) {
        setSpinning(false)
        toast({
          title: '참여 안내',
          description: err?.response?.data?.message || '본인인증 완료 후 1회 참여할 수 있습니다.',
          variant: 'destructive',
        })
      }
    })
  }

  const handleOpenCapsule = () => {
    requireLogin(async () => {
      setOpeningCapsule(true)
      try {
        const res = await openWebRewardCapsule('WEB_EVENT_HUB')
        setCapsuleResult(res)
        toast({ title: '모꼬 캡슐 오픈', description: res.message })
        await loadAll()
      } catch (err: any) {
        toast({
          title: '캡슐 안내',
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
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <WebLoginModal />

      <header className="sticky top-0 z-40 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>홈으로</span>
            </Link>
            <span className="text-slate-300">|</span>
            <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 flex items-center gap-1.5">
              <Gift className="w-4 h-4 text-[#FF3B6B]" />
              모꼬 이벤트 허브
            </h1>
          </div>

          <Button asChild variant="outline" size="sm" className="h-9 text-xs font-bold border-slate-200">
            <Link href="/web/rewards">무료 꿀떡 충전소</Link>
          </Button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Segment Tabs */}
        <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200/80">
          <button
            type="button"
            onClick={() => setTab('ACTIVE')}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors ${
              tab === 'ACTIVE'
                ? 'bg-white text-[#FF3B6B] shadow-2xs border border-slate-200/50'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            진행 중인 이벤트 ({activeList.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('ENDED')}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors ${
              tab === 'ENDED'
                ? 'bg-white text-[#FF3B6B] shadow-2xs border border-slate-200/50'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            종료된 이벤트 ({endedList.length})
          </button>
        </div>

        {/* Event Cards Grid */}
        {loading ? (
          <div className="py-16 text-center text-sm text-slate-400">이벤트 목록을 불러오는 중입니다...</div>
        ) : displayList.length === 0 ? (
          <Card className="border-slate-200 bg-white">
            <CardContent className="py-14 text-center text-sm text-slate-500">
              {tab === 'ACTIVE' ? '현재 진행 중인 이벤트가 없습니다.' : '종료된 이벤트가 없습니다.'}
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {displayList.map((ev) => (
              <Card
                key={ev.id}
                onClick={() => tab === 'ACTIVE' && handleOpenEvent(ev)}
                className={`border-slate-200 bg-white overflow-hidden transition-all ${
                  tab === 'ACTIVE' ? 'cursor-pointer hover:border-[#FF3B6B]/60 hover:shadow-sm' : 'opacity-75'
                }`}
              >
                {ev.bannerImageUrl && (
                  <div className="aspect-[16/7] bg-slate-100 relative overflow-hidden">
                    <img
                      src={ev.bannerImageUrl}
                      alt={ev.title}
                      className="w-full h-full object-cover"
                    />
                    <Badge className="absolute top-3 left-3 bg-slate-900/80 text-white border-none text-[11px] font-bold">
                      {tab === 'ACTIVE' ? formatDDay(ev.endAt) : '종료'}
                    </Badge>
                  </div>
                )}
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-base font-bold text-slate-900">{ev.title}</CardTitle>
                    {!ev.bannerImageUrl && (
                      <Badge variant="outline" className="text-[11px] font-bold border-pink-200 bg-[#FFF0F5] text-[#FF3B6B]">
                        {tab === 'ACTIVE' ? formatDDay(ev.endAt) : '종료'}
                      </Badge>
                    )}
                  </div>
                  <CardDescription className="text-xs text-slate-600">{ev.subtitle}</CardDescription>
                </CardHeader>
                <CardContent className="pt-0 flex items-center justify-between text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Calendar className="w-3.5 h-3.5" />
                    {String(ev.startAt).slice(0, 10)} ~ {String(ev.endAt).slice(0, 10)}
                  </span>
                  {tab === 'ACTIVE' && (
                    <span className="inline-flex items-center gap-1 font-bold text-[#FF3B6B]">
                      참여하기
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>

      {/* Event Interactive Detail Modal */}
      <Dialog open={Boolean(selectedEvent)} onOpenChange={() => setSelectedEvent(null)}>
        <DialogContent className="max-w-md bg-white border-slate-200">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              {selectedEvent?.title}
            </DialogTitle>
          </DialogHeader>

          {selectedEvent && (
            <div className="space-y-4 py-2">
              <p className="text-xs text-slate-600 leading-relaxed">
                {selectedEvent.description || selectedEvent.subtitle}
              </p>

              {/* Engine 1: WELCOME_SPIN */}
              {selectedEvent.engineType === 'WELCOME_SPIN' && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span>첫 기프티콘 목표 게이지</span>
                      <span className="text-[#FF3B6B]">
                        {rewardStatus?.welcomeMission?.progressPercent ?? 0}%
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full bg-[#FF3B6B] rounded-full transition-all duration-500"
                        style={{ width: `${rewardStatus?.welcomeMission?.progressPercent ?? 0}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-slate-500">
                      현재 {(rewardStatus?.freeHoneyBalance ?? 0).toLocaleString()} /{' '}
                      {Number(selectedEvent.configJson?.targetHoney ?? 2000).toLocaleString()} 꿀떡
                    </div>
                  </div>

                  <div className="flex justify-center py-2">
                    <div
                      className="w-36 h-36 rounded-full border-4 border-[#FF3B6B] bg-[#FFF0F5] flex items-center justify-center transition-transform duration-1000 ease-out"
                      style={{ transform: `rotate(${spinDeg}deg)` }}
                    >
                      <div className="text-center">
                        <Disc3 className="w-5 h-5 text-[#FF3B6B] mx-auto mb-1" />
                        <div className="text-lg font-extrabold text-[#FF3B6B]">
                          {Number(selectedEvent.configJson?.rewardHoney ?? 1000).toLocaleString()}
                        </div>
                        <div className="text-[11px] font-bold text-slate-700">무료 꿀떡</div>
                      </div>
                    </div>
                  </div>

                  {spinResult ? (
                    <div className="rounded-xl border border-pink-200 bg-[#FFF0F5] p-3 text-center text-xs font-bold text-[#E02956]">
                      {spinResult}
                    </div>
                  ) : (
                    <Button
                      onClick={handleRunSpin}
                      disabled={spinning || Boolean(rewardStatus?.welcomeMission?.claimed)}
                      className="w-full h-11 bg-[#FF3B6B] hover:bg-[#E02956] text-white font-bold text-sm"
                    >
                      {rewardStatus?.welcomeMission?.claimed
                        ? '이미 참여 완료한 웰컴 룰렛입니다'
                        : spinning
                          ? '룰렛 회전 중...'
                          : '룰렛 돌리고 보상 받기'}
                    </Button>
                  )}
                </div>
              )}

              {/* Engine 2: RAFFLE_CAPSULE */}
              {selectedEvent.engineType === 'RAFFLE_CAPSULE' && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <Trophy className="w-4 h-4 text-[#FF3B6B]" />
                        {selectedEvent.configJson?.prizeName || raffleInfo?.prizeName}
                      </span>
                      <Badge variant="outline" className="text-[11px] font-mono bg-white">
                        <Timer className="w-3 h-3 mr-1 text-[#FF3B6B]" />
                        {formatCountdown(countdownSec)}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center pt-1">
                      <div className="bg-white rounded-lg border border-slate-200 p-2">
                        <div className="text-[10px] text-slate-500">내 응모권</div>
                        <div className="text-sm font-extrabold text-[#FF3B6B]">
                          {raffleInfo?.myTickets ?? rewardStatus?.raffle?.tickets ?? 0}매
                        </div>
                      </div>
                      <div className="bg-white rounded-lg border border-slate-200 p-2">
                        <div className="text-[10px] text-slate-500">전체 참여자</div>
                        <div className="text-sm font-extrabold text-slate-900">
                          {raffleInfo?.totalParticipants ?? 0}명
                        </div>
                      </div>
                      <div className="bg-white rounded-lg border border-slate-200 p-2">
                        <div className="text-[10px] text-slate-500">열 수 있는 캡슐</div>
                        <div className="text-sm font-extrabold text-slate-900">
                          {rewardStatus?.capsule?.availableCount ?? 0}개
                        </div>
                      </div>
                    </div>
                  </div>

                  {capsuleResult ? (
                    <div className="rounded-xl border border-pink-200 bg-[#FFF0F5] p-3 text-center space-y-1">
                      <Ticket className="w-5 h-5 text-[#FF3B6B] mx-auto" />
                      <div className="text-sm font-extrabold text-slate-900">
                        +{capsuleResult.bonusHoney} 무료 꿀떡 &amp; 응모권 1매 획득
                      </div>
                      <div className="text-xs text-slate-600">{capsuleResult.message}</div>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <Button
                        onClick={handleOpenCapsule}
                        disabled={openingCapsule || (rewardStatus?.capsule?.availableCount ?? 0) <= 0}
                        className="flex-1 h-10 bg-[#FF3B6B] hover:bg-[#E02956] text-white font-bold text-xs gap-1.5"
                      >
                        <PackageOpen className="w-4 h-4" />
                        {openingCapsule ? '여는 중...' : '모꼬 캡슐 열기'}
                      </Button>
                      <Button asChild variant="outline" className="h-10 text-xs font-semibold border-slate-200">
                        <Link href="/web/rewards">충전소 미션하기</Link>
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {/* Engine 3: PARTY_GROUP_BUY */}
              {selectedEvent.engineType === 'PARTY_GROUP_BUY' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-xl border border-[#FF3B6B] bg-[#FFF0F5] py-3 text-center text-xs font-bold text-[#FF3B6B]">
                      나 (결제)
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 py-3 text-center text-xs font-semibold text-slate-500">
                      빈 슬롯 1
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 py-3 text-center text-xs font-semibold text-slate-500">
                      빈 슬롯 2
                    </div>
                  </div>
                  <Button asChild className="w-full h-11 bg-[#FF3B6B] hover:bg-[#E02956] text-white font-bold text-sm gap-1.5">
                    <Link
                      href={
                        selectedEvent.configJson?.linkedProductId
                          ? `/market/${selectedEvent.configJson.linkedProductId}`
                          : '/?tab=MARKET'
                      }
                    >
                      <Users className="w-4 h-4" />
                      100원 공구 상품 보러가기
                    </Link>
                  </Button>
                </div>
              )}

              {/* Engine 4: PROMO_BANNER */}
              {selectedEvent.engineType === 'PROMO_BANNER' && (
                <div className="space-y-3">
                  {selectedEvent.configJson?.targetUrl ? (
                    <Button asChild className="w-full h-11 bg-[#FF3B6B] hover:bg-[#E02956] text-white font-bold text-sm">
                      <Link href={String(selectedEvent.configJson.targetUrl)}>자세히 이동하기</Link>
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      onClick={async () => {
                        await navigator.clipboard?.writeText(window.location.href).catch(() => {})
                        toast({ title: '이벤트 링크 복사 완료' })
                      }}
                      className="w-full h-10 text-xs font-semibold gap-1.5"
                    >
                      <Share2 className="w-4 h-4" />
                      이벤트 공유하기
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
