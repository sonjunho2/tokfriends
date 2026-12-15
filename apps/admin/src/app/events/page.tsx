'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import {
  Calendar,
  Check,
  Copy,
  Edit2,
  ExternalLink,
  Gift,
  Home,
  Loader2,
  Package,
  Play,
  Plus,
  RefreshCcw,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { createDefaultSlots } from '@/components/RouletteConfigBuilder'
const BannerImageUploader = dynamic(
  () => import('@/components/BannerImageUploader').then((m) => m.BannerImageUploader),
  { ssr: false },
)
const RouletteConfigBuilder = dynamic(
  () => import('@/components/RouletteConfigBuilder').then((m) => m.RouletteConfigBuilder),
  { ssr: false },
)
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/components/ui/use-toast'
import {
  createAdminEvent,
  deleteAdminEvent,
  drawAdminRaffleNow,
  duplicateAdminEvent,
  getAdminEvents,
  getAdminPartyProducts,
  resetAdminEventProgress,
  simulateAdminEvent,
  updateAdminEvent,
  updateAdminPartyProductThumbnail,
  type EventCampaignItem,
  type EventEngineType,
  type Party100ProductItem,
  type RafflePrizeConfig,
  type RouletteSlotConfig,
} from '@/lib/api'
import { sanitizeWebImageUrl } from '@/lib/normalize'

const ENGINE_LABELS: Record<EventEngineType, string> = {
  WELCOME_SPIN: '룰렛·게이지형',
  PARTY_GROUP_BUY: '3인 파티 공구형',
  RAFFLE_CAPSULE: '주간 추첨·캡슐형',
  PROMO_BANNER: '일반 안내·배너형',
}

function toDateInputValue(iso?: string) {
  if (!iso) return ''
  return String(iso).slice(0, 10)
}

function PartyProductThumb({ src, alt, sizeClass = 'w-9 h-9' }: { src?: string | null; alt: string; sizeClass?: string }) {
  const safeSrc = sanitizeWebImageUrl(src)
  const [broken, setBroken] = useState(false)
  useEffect(() => {
    setBroken(false)
  }, [safeSrc])

  if (!safeSrc || broken) {
    return (
      <div className={`${sizeClass} rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0`}>
        <Package className="w-4 h-4 text-slate-400" />
      </div>
    )
  }
  return (
    <img
      src={safeSrc}
      alt={alt}
      onError={() => setBroken(true)}
      className={`${sizeClass} rounded-lg object-cover border border-slate-200 shrink-0`}
    />
  )
}

export default function AdminEventsPage() {
  const { toast } = useToast()
  const [items, setItems] = useState<EventCampaignItem[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editing, setEditing] = useState<EventCampaignItem | null>(null)

  // Form states
  const [title, setTitle] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [description, setDescription] = useState('')
  const [bannerImageUrl, setBannerImageUrl] = useState('')
  const [themeColor, setThemeColor] = useState('#FF3B6B')
  const [engineType, setEngineType] = useState<EventEngineType>('WELCOME_SPIN')
  const [isActive, setIsActive] = useState(true)
  const [showOnHomeBanner, setShowOnHomeBanner] = useState(true)
  const [sortOrder, setSortOrder] = useState(1)
  const [startAt, setStartAt] = useState('')
  const [endAt, setEndAt] = useState('')
  const [monthlyBudgetLimit, setMonthlyBudgetLimit] = useState('1300000')

  // Engine-specific configJson fields
  const [rewardType, setRewardType] = useState<'POINT' | 'PRODUCT'>('POINT')
  const [rewardHoney, setRewardHoney] = useState('1000')
  const [targetHoney, setTargetHoney] = useState('2000')
  const [productId, setProductId] = useState('')
  const [productName, setProductName] = useState('')
  const [productImageUrl, setProductImageUrl] = useState('')
  const [enableSpin, setEnableSpin] = useState(true)
  const [spinPercent, setSpinPercent] = useState('50')
  const [enableAdMission, setEnableAdMission] = useState(true)
  const [requiredAds, setRequiredAds] = useState('2')
  const [adPercentPerView, setAdPercentPerView] = useState('15')
  const [enableInviteMission, setEnableInviteMission] = useState(true)
  const [requiredInvites, setRequiredInvites] = useState('1')
  const [invitePercentPerUser, setInvitePercentPerUser] = useState('20')
  const [inviteRequiredCount, setInviteRequiredCount] = useState('2')
  const [dealPriceKrw, setDealPriceKrw] = useState('100')
  const [maxCompletionsPerUser, setMaxCompletionsPerUser] = useState('3')
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([])
  const [partyPool, setPartyPool] = useState<Party100ProductItem[]>([])
  const [pickerOpen, setPickerOpen] = useState(false)
  const [thumbEditTarget, setThumbEditTarget] = useState<Party100ProductItem | null>(null)
  const [thumbEditUrl, setThumbEditUrl] = useState('')
  const [savingThumb, setSavingThumb] = useState(false)
  const [simTarget, setSimTarget] = useState<EventCampaignItem | null>(null)
  const [simRunning, setSimRunning] = useState(false)
  const [simResult, setSimResult] = useState<any>(null)
  const [simProductId, setSimProductId] = useState('')
  const [linkedProductId, setLinkedProductId] = useState('')
  const [requireAdWatch, setRequireAdWatch] = useState(false)
  const [entryConditions, setEntryConditions] = useState<string[]>(['ATTENDANCE', 'AD_WATCH'])
  const [prizeName, setPrizeName] = useState('교촌치킨 허니콤보 + 콜라 1.25L')
  const [winnerCount, setWinnerCount] = useState('3')
  const [bonusMin, setBonusMin] = useState('5')
  const [bonusMax, setBonusMax] = useState('50')
  const [dailyMaxCapsules, setDailyMaxCapsules] = useState('3')
  const [showTotalTickets, setShowTotalTickets] = useState(true)
  const [rafflePrizes, setRafflePrizes] = useState<RafflePrizeConfig[]>([
    { rankLabel: '1등', prizeName: '교촌치킨 허니콤보 + 콜라 1.25L', prizeType: 'GIFTISHOW', winnerCount: 3, goodsCode: '', honeyAmount: 0, unitCost: 20000 },
    { rankLabel: '2등', prizeName: '스타벅스 아메리카노 T', prizeType: 'GIFTISHOW', winnerCount: 20, goodsCode: '', honeyAmount: 0, unitCost: 4500 },
    { rankLabel: '3등', prizeName: '500 무료 꿀떡', prizeType: 'POINT', winnerCount: 100, goodsCode: '', honeyAmount: 500, unitCost: 500 },
  ])
  const [drawAtLocal, setDrawAtLocal] = useState('')
  const [autoNotifyWinner, setAutoNotifyWinner] = useState(true)
  const [autoSendReward, setAutoSendReward] = useState(true)
  const [reviewBonusHoney, setReviewBonusHoney] = useState('100')
  const [drawingNow, setDrawingNow] = useState(false)
  const [simAdRevenuePerView, setSimAdRevenuePerView] = useState('25')
  const [simTargetTickets, setSimTargetTickets] = useState('5000')
  const [targetUrl, setTargetUrl] = useState('')
  const [rouletteMode, setRouletteMode] = useState<'PROBABILITY' | 'SEQUENCE'>('PROBABILITY')
  const [rouletteSlots, setRouletteSlots] = useState<RouletteSlotConfig[]>(() => createDefaultSlots(6, 50))
  const [rouletteSequence, setRouletteSequence] = useState<number[]>([0, 2, 3])
  const [maxSpinsPerUser, setMaxSpinsPerUser] = useState(1)
  const [enableAdSpin, setEnableAdSpin] = useState(false)
  const [adSpinsPerAdView, setAdSpinsPerAdView] = useState(1)
  const [maxAdSpinsPerDay, setMaxAdSpinsPerDay] = useState(3)

  const loadEvents = useCallback(async () => {
    const CACHE_KEY = 'mocco_admin_events_swr_v1'
    let hasCache = false
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(CACHE_KEY)
        if (raw) {
          const parsed = JSON.parse(raw)
          if (Array.isArray(parsed) && parsed.length > 0) {
            setItems(parsed)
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
      const list = await getAdminEvents()
      setItems(list)
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(CACHE_KEY, JSON.stringify(list))
        } catch {
          // Ignore quota errors
        }
      }
    } catch {
      if (!hasCache) {
        toast({ title: '조회 실패', description: '이벤트 캠페인 목록을 불러오지 못했습니다.', variant: 'destructive' })
      }
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    void loadEvents()
  }, [loadEvents])

  const openCreateModal = () => {
    const today = new Date()
    const nextMonth = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000)
    setEditing(null)
    setTitle('')
    setSubtitle('')
    setDescription('')
    setBannerImageUrl('')
    setThemeColor('#FF3B6B')
    setEngineType('WELCOME_SPIN')
    setIsActive(true)
    setShowOnHomeBanner(true)
    setSortOrder(items.length + 1)
    setStartAt(today.toISOString().slice(0, 10))
    setEndAt(nextMonth.toISOString().slice(0, 10))
    setMonthlyBudgetLimit('1300000')
    setRewardType('POINT')
    setRewardHoney('1000')
    setTargetHoney('2000')
    setProductId('')
    setProductName('')
    setProductImageUrl('')
    setEnableSpin(true)
    setSpinPercent('50')
    setEnableAdMission(true)
    setRequiredAds('2')
    setAdPercentPerView('15')
    setEnableInviteMission(true)
    setRequiredInvites('1')
    setInvitePercentPerUser('20')
    setInviteRequiredCount('2')
    setDealPriceKrw('100')
    setMaxCompletionsPerUser('3')
    setSelectedProductIds([])
    setLinkedProductId('')
    setRequireAdWatch(false)
    void getAdminPartyProducts().then((res) => setPartyPool(res.items || [])).catch(() => {})
    setEntryConditions(['ATTENDANCE', 'AD_WATCH'])
    setPrizeName('교촌치킨 허니콤보 + 콜라 1.25L')
    setWinnerCount('3')
    setBonusMin('5')
    setBonusMax('50')
    setDailyMaxCapsules('3')
    setShowTotalTickets(true)
    setRafflePrizes([
      { rankLabel: '1등', prizeName: '교촌치킨 허니콤보 + 콜라 1.25L', prizeType: 'GIFTISHOW', winnerCount: 3, goodsCode: '', honeyAmount: 0, unitCost: 20000 },
      { rankLabel: '2등', prizeName: '스타벅스 아메리카노 T', prizeType: 'GIFTISHOW', winnerCount: 20, goodsCode: '', honeyAmount: 0, unitCost: 4500 },
      { rankLabel: '3등', prizeName: '500 무료 꿀떡', prizeType: 'POINT', winnerCount: 100, goodsCode: '', honeyAmount: 500, unitCost: 500 },
    ])
    setDrawAtLocal('')
    setAutoNotifyWinner(true)
    setAutoSendReward(true)
    setReviewBonusHoney('100')
    setTargetUrl('')
    setRouletteMode('PROBABILITY')
    setRouletteSlots(createDefaultSlots(6, 50))
    setRouletteSequence([0, 2, 3])
    setMaxSpinsPerUser(1)
    setEnableAdSpin(false)
    setAdSpinsPerAdView(1)
    setMaxAdSpinsPerDay(3)
    setDialogOpen(true)
  }

  const openEditModal = (item: EventCampaignItem) => {
    const cfg = (item.configJson || {}) as Record<string, any>
    setEditing(item)
    setTitle(item.title)
    setSubtitle(item.subtitle)
    setDescription(item.description || '')
    setBannerImageUrl(item.bannerImageUrl || '')
    setThemeColor(item.themeColor || '#FF3B6B')
    setEngineType(item.engineType)
    setIsActive(item.isActive)
    setShowOnHomeBanner(item.showOnHomeBanner)
    setSortOrder(item.sortOrder ?? 0)
    setStartAt(toDateInputValue(item.startAt))
    setEndAt(toDateInputValue(item.endAt))
    setMonthlyBudgetLimit(item.monthlyBudgetLimit ? String(item.monthlyBudgetLimit) : '')
    setRewardType(cfg.rewardType === 'PRODUCT' ? 'PRODUCT' : 'POINT')
    setRewardHoney(String(cfg.rewardHoney ?? 1000))
    setTargetHoney(String(cfg.targetHoney ?? 2000))
    setProductId(String(cfg.productId ?? ''))
    setProductName(String(cfg.productName ?? ''))
    setProductImageUrl(String(cfg.productImageUrl ?? ''))
    setEnableSpin(cfg.enableSpin !== false)
    setSpinPercent(String(cfg.spinPercent ?? 50))
    setEnableAdMission(cfg.enableAdMission !== false)
    setRequiredAds(String(cfg.requiredAds ?? 2))
    setAdPercentPerView(String(cfg.adPercentPerView ?? 15))
    setEnableInviteMission(cfg.enableInviteMission !== false)
    setRequiredInvites(String(cfg.requiredInvites ?? 1))
    setInvitePercentPerUser(String(cfg.invitePercentPerUser ?? 20))
    setInviteRequiredCount(String(cfg.requiredInvites ?? cfg.inviteRequiredCount ?? 2))
    setDealPriceKrw(String(cfg.specialPrice ?? cfg.dealPriceKrw ?? 100))
    setMaxCompletionsPerUser(String(cfg.maxCompletionsPerUser ?? 3))
    setSelectedProductIds(Array.isArray(cfg.selectedProductIds) ? cfg.selectedProductIds : [])
    setLinkedProductId(String(cfg.linkedProductId ?? ''))
    setRequireAdWatch(Boolean(cfg.requireAdView ?? cfg.requireAdWatch))
    void getAdminPartyProducts().then((res) => setPartyPool(res.items || [])).catch(() => {})
    setEntryConditions(Array.isArray(cfg.entryConditions) ? cfg.entryConditions : ['ATTENDANCE', 'AD_WATCH'])
    setPrizeName(String(cfg.prizeName ?? '교촌치킨 허니콤보 + 콜라 1.25L'))
    setWinnerCount(String(cfg.winnerCount ?? 3))
    setBonusMin(String(cfg.minBonusHoney ?? cfg.bonusMin ?? 5))
    setBonusMax(String(cfg.maxBonusHoney ?? cfg.bonusMax ?? 50))
    setDailyMaxCapsules(String(cfg.dailyMaxCapsules ?? 3))
    setShowTotalTickets(cfg.showTotalTickets !== false)
    setRafflePrizes(
      Array.isArray(cfg.prizes) && cfg.prizes.length > 0
        ? cfg.prizes
        : [
            {
              rankLabel: '1등',
              prizeName: String(cfg.prizeName ?? '교촌치킨 허니콤보 + 콜라 1.25L'),
              prizeType: 'GIFTISHOW',
              winnerCount: Number(cfg.winnerCount ?? 3),
              goodsCode: '',
              honeyAmount: 0,
            },
          ],
    )
    setDrawAtLocal(cfg.drawAt ? new Date(new Date(cfg.drawAt).getTime() + 9 * 3600 * 1000).toISOString().slice(0, 16) : '')
    setAutoNotifyWinner(cfg.autoNotifyWinner !== false)
    setAutoSendReward(cfg.autoSendReward !== false)
    setReviewBonusHoney(String(cfg.reviewBonusHoney ?? 100))
    setTargetUrl(String(cfg.targetUrl ?? ''))
    setRouletteMode(cfg.rouletteMode === 'SEQUENCE' ? 'SEQUENCE' : 'PROBABILITY')
    setRouletteSlots(
      Array.isArray(cfg.rouletteSlots) && cfg.rouletteSlots.length >= 4
        ? cfg.rouletteSlots
        : createDefaultSlots(6, Number(cfg.spinPercent ?? 50)),
    )
    setRouletteSequence(Array.isArray(cfg.rouletteSequence) ? cfg.rouletteSequence : [0, 2, 3])
    setMaxSpinsPerUser(Number(cfg.maxSpinsPerUser ?? 1))
    setEnableAdSpin(Boolean(cfg.enableAdSpin))
    setAdSpinsPerAdView(Number(cfg.adSpinsPerAdView ?? 1))
    setMaxAdSpinsPerDay(Number(cfg.maxAdSpinsPerDay ?? 3))
    setDialogOpen(true)
  }

  const raffleBepSummary = useMemo(() => {
    const adRev = Math.max(0, Number(simAdRevenuePerView || 0))
    const targetTickets = Math.max(0, Number(simTargetTickets || 0))
    const minB = Math.max(0, Number(bonusMin || 0))
    const maxB = Math.max(minB, Number(bonusMax || 0))
    const span = maxB - minB
    const weightedAvgBonus =
      maxB <= 0
        ? 0
        : 0.8 * (minB + span * 0.1) + 0.15 * (minB + span * 0.355) + 0.05 * (minB + span * 0.755)
    const expectedAdRevenue = Math.round(targetTickets * adRev)
    const totalPrizeCost = rafflePrizes.reduce((sum, p) => {
      const unit = Number(p.unitCost ?? (p.prizeType === 'POINT' ? p.honeyAmount || 0 : 0))
      return sum + unit * Math.max(1, Number(p.winnerCount || 1))
    }, 0)
    const expectedBonusCost = Math.round(targetTickets * weightedAvgBonus)
    const totalWinners = rafflePrizes.reduce((sum, p) => sum + Math.max(1, Number(p.winnerCount || 1)), 0)
    const expectedReviewCost = totalWinners * Math.max(0, Number(reviewBonusHoney || 0))
    const totalCost = totalPrizeCost + expectedBonusCost + expectedReviewCost
    const netProfit = expectedAdRevenue - totalCost
    return {
      weightedAvgBonus: Number(weightedAvgBonus.toFixed(1)),
      expectedAdRevenue,
      totalPrizeCost,
      expectedBonusCost,
      expectedReviewCost,
      totalCost,
      netProfit,
    }
  }, [simAdRevenuePerView, simTargetTickets, bonusMin, bonusMax, rafflePrizes, reviewBonusHoney])

  const missionSummary = useMemo(() => {
    const rewardSlots = rouletteSlots.filter((s) => s.slotType === 'REWARD')
    const maxSlotPct = rewardSlots.length > 0 ? Math.max(...rewardSlots.map((s) => Number(s.valuePercent || 0))) : 0
    const possibleSpins = maxSpinsPerUser + (enableAdSpin ? adSpinsPerAdView * maxAdSpinsPerDay : 0)
    const maxSpinPct = enableSpin && possibleSpins > 0 ? Math.min(100, maxSlotPct * possibleSpins) : 0
    const adTotalPct = enableAdMission ? Number(requiredAds || 0) * Number(adPercentPerView || 0) : 0
    const inviteTotalPct = enableInviteMission ? Number(requiredInvites || 0) * Number(invitePercentPerUser || 0) : 0
    const total = maxSpinPct + adTotalPct + inviteTotalPct

    const parts: string[] = []
    if (enableSpin) parts.push(`룰렛 최대 ${maxSpinPct}%`)
    if (enableAdMission) parts.push(`광고 ${Number(requiredAds || 0)}회×${Number(adPercentPerView || 0)}% (${adTotalPct}%)`)
    if (enableInviteMission) parts.push(`초대 ${Number(requiredInvites || 0)}명×${Number(invitePercentPerUser || 0)}% (${inviteTotalPct}%)`)

    return {
      hasActiveMission: enableSpin || enableAdMission || enableInviteMission,
      maxSpinPct,
      adTotalPct,
      inviteTotalPct,
      total,
      text: parts.length > 0 ? `${parts.join(' + ')} = 최대 ${total}%` : '활성화된 미션이 없습니다.',
    }
  }, [
    enableSpin,
    rouletteSlots,
    maxSpinsPerUser,
    enableAdSpin,
    adSpinsPerAdView,
    maxAdSpinsPerDay,
    enableAdMission,
    requiredAds,
    adPercentPerView,
    enableInviteMission,
    requiredInvites,
    invitePercentPerUser,
  ])

  const buildConfigJson = (): Record<string, any> => {
    const rewardPayload =
      rewardType === 'PRODUCT'
        ? {
            rewardType: 'PRODUCT',
            productId: productId.trim(),
            productName: productName.trim(),
            productImageUrl: productImageUrl.trim(),
          }
        : {
            rewardType: 'POINT',
            rewardHoney: Number(rewardHoney || 1000),
            targetHoney: Number(targetHoney || 2000),
          }

    if (engineType === 'WELCOME_SPIN') {
      return {
        ...rewardPayload,
        enableSpin,
        spinPercent: Number(spinPercent || 50),
        enableAdMission,
        requiredAds: Number(requiredAds || 0),
        adPercentPerView: Number(adPercentPerView || 0),
        enableInviteMission,
        requiredInvites: Number(requiredInvites || 0),
        invitePercentPerUser: Number(invitePercentPerUser || 0),
        rouletteMode,
        rouletteSlots,
        rouletteSequence,
        maxSpinsPerUser,
        enableAdSpin,
        adSpinsPerAdView,
        maxAdSpinsPerDay,
      }
    }
    if (engineType === 'PARTY_GROUP_BUY') {
      const reqInv = Math.max(1, Math.min(5, Number(inviteRequiredCount || 2)))
      const spPrice = Math.max(0, Number(dealPriceKrw ?? 100))
      const maxComp = Math.max(0, Number(maxCompletionsPerUser ?? 3))
      return {
        requiredInvites: reqInv,
        specialPrice: spPrice,
        maxCompletionsPerUser: maxComp,
        requireAdView: requireAdWatch,
        selectedProductIds,
        inviteRequiredCount: reqInv,
        dealPriceKrw: spPrice,
        requireAdWatch,
        targetTab: 'B2C_GROUP',
      }
    }
    if (engineType === 'RAFFLE_CAPSULE') {
      const existingCfg = (editing?.configJson || {}) as Record<string, any>
      return {
        entryConditions,
        dailyMaxCapsules: Math.max(1, Number(dailyMaxCapsules || 3)),
        minBonusHoney: Math.max(0, Number(bonusMin || 0)),
        maxBonusHoney: Math.max(Number(bonusMin || 0), Number(bonusMax || 0)),
        showTotalTickets,
        prizes: rafflePrizes,
        drawAt: drawAtLocal ? new Date(`${drawAtLocal}:00+09:00`).toISOString() : undefined,
        autoNotifyWinner,
        autoSendReward,
        reviewBonusHoney: Math.max(0, Number(reviewBonusHoney || 0)),
        currentRoundNo: existingCfg.currentRoundNo ?? 1,
        drawnRoundNos: Array.isArray(existingCfg.drawnRoundNos) ? existingCfg.drawnRoundNos : [],
      }
    }
    return {
      ...rewardPayload,
      targetUrl: targetUrl.trim(),
    }
  }

  const handleSave = async () => {
    if (!title.trim() || !subtitle.trim()) {
      toast({ title: '입력 오류', description: '이벤트명과 한 줄 요약을 입력해주세요.', variant: 'destructive' })
      return
    }
    if (engineType === 'WELCOME_SPIN') {
      if (!missionSummary.hasActiveMission) {
        toast({
          title: '미션 설정 오류',
          description: '최소 1개 이상의 미션(룰렛/광고/친구초대)을 활성화해주세요.',
          variant: 'destructive',
        })
        return
      }
      if (missionSummary.total < 100) {
        toast({
          title: '게이지 설계 부족',
          description: `활성화된 미션들의 최대 달성 가능 게이지가 100% 이상이어야 합니다. (현재 ${missionSummary.total}%)`,
          variant: 'destructive',
        })
        return
      }
      if (enableSpin && rouletteMode === 'PROBABILITY') {
        const probSum = rouletteSlots.reduce((acc, s) => acc + Number(s.probability || 0), 0)
        if (probSum !== 100) {
          toast({
            title: '확률 합계 오류',
            description: `전체 룰렛 칸의 당첨 확률 합계가 100%여야 합니다. (현재 ${probSum}%)`,
            variant: 'destructive',
          })
          return
        }
      }
    }
    setSaving(true)
    try {
      const payload: Partial<EventCampaignItem> = {
        title: title.trim(),
        subtitle: subtitle.trim(),
        description: description.trim() || null,
        bannerImageUrl: bannerImageUrl.trim() || null,
        themeColor: themeColor.trim() || '#FF3B6B',
        engineType,
        configJson: buildConfigJson(),
        isActive,
        showOnHomeBanner,
        sortOrder: Number(sortOrder || 0),
        startAt: startAt ? new Date(`${startAt}T00:00:00+09:00`).toISOString() : undefined,
        endAt: endAt ? new Date(`${endAt}T23:59:59+09:00`).toISOString() : undefined,
        monthlyBudgetLimit: monthlyBudgetLimit ? Number(monthlyBudgetLimit) : null,
      }
      if (editing) {
        await updateAdminEvent(editing.id, payload)
        toast({ title: '이벤트 수정 완료', description: `'${title}' 캠페인이 업데이트되었습니다.` })
      } else {
        await createAdminEvent(payload)
        toast({ title: '이벤트 생성 완료', description: `'${title}' 캠페인이 등록되었습니다.` })
      }
      setDialogOpen(false)
      await loadEvents()
    } catch {
      toast({ title: '저장 실패', description: '이벤트 저장 중 오류가 발생했습니다.', variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }

  const handleToggleActive = async (item: EventCampaignItem) => {
    try {
      await updateAdminEvent(item.id, { isActive: !item.isActive })
      setItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, isActive: !it.isActive } : it)))
    } catch {
      toast({ title: '상태 변경 실패', variant: 'destructive' })
    }
  }

  const handleToggleHomeBanner = async (item: EventCampaignItem) => {
    try {
      await updateAdminEvent(item.id, { showOnHomeBanner: !item.showOnHomeBanner })
      setItems((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, showOnHomeBanner: !it.showOnHomeBanner } : it)),
      )
    } catch {
      toast({ title: '배너 설정 변경 실패', variant: 'destructive' })
    }
  }

  const handleDuplicate = async (item: EventCampaignItem) => {
    try {
      await duplicateAdminEvent(item.id)
      toast({ title: '복제 완료', description: `'${item.title} (복사본)'이 비활성 상태로 생성되었습니다.` })
      await loadEvents()
    } catch {
      toast({ title: '복제 실패', variant: 'destructive' })
    }
  }

  const handleDelete = async (item: EventCampaignItem) => {
    try {
      await deleteAdminEvent(item.id)
      toast({ title: '삭제 완료', description: `'${item.title}' 캠페인이 삭제되었습니다.` })
      setItems((prev) => prev.filter((it) => it.id !== item.id))
    } catch {
      toast({ title: '삭제 실패', variant: 'destructive' })
    }
  }

  const handleResetProgress = async (item?: EventCampaignItem) => {
    const label = item ? `'${item.title}'` : '전체 이벤트'
    if (typeof window !== 'undefined' && !window.confirm(`${label}의 참여·소진 현황 데이터를 모두 초기화하시겠습니까?`)) {
      return
    }
    try {
      const res = await resetAdminEventProgress(item?.id)
      toast({ title: '초기화 완료', description: res?.message || `${label} 현황이 초기화되었습니다.` })
      await loadEvents()
    } catch {
      toast({ title: '초기화 실패', variant: 'destructive' })
    }
  }

  const stats = useMemo(() => {
    const now = Date.now()
    const activeCount = items.filter(
      (i) => i.isActive && new Date(i.startAt).getTime() <= now && new Date(i.endAt).getTime() >= now,
    ).length
    const homeBannerCount = items.filter((i) => i.isActive && i.showOnHomeBanner).length
    const endedCount = items.length - activeCount
    return { total: items.length, activeCount, homeBannerCount, endedCount }
  }, [items])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <Gift className="w-5 h-5 text-slate-700" />
            통합 이벤트 캠페인 관리
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            시즌별·테마별 이벤트를 생성·복제하고 앱/웹 이벤트 허브 및 홈 배너 노출을 실시간 제어합니다.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void handleResetProgress()} disabled={loading} className="h-9 text-xs text-rose-600 border-rose-200 hover:bg-rose-50">
            <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
            참여 현황 전체 초기화
          </Button>
          <Button variant="outline" size="sm" onClick={() => void loadEvents()} disabled={loading} className="h-9 text-xs">
            <RefreshCcw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            새로고침
          </Button>
          <Button size="sm" onClick={openCreateModal} className="h-9 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold">
            <Plus className="w-3.5 h-3.5 mr-1.5" />
            새 이벤트 만들기
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-slate-200 bg-white shadow-2xs">
          <CardHeader className="pb-1.5">
            <CardTitle className="text-xs font-medium text-slate-500">전체 캠페인</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-extrabold text-slate-900 font-mono">{stats.total}</div>
          </CardContent>
        </Card>
        <Card className="border-slate-200 bg-white shadow-2xs">
          <CardHeader className="pb-1.5">
            <CardTitle className="text-xs font-medium text-slate-500">진행 중 (ON)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-extrabold text-emerald-700 font-mono">{stats.activeCount}</div>
          </CardContent>
        </Card>
        <Card className="border-slate-200 bg-white shadow-2xs">
          <CardHeader className="pb-1.5">
            <CardTitle className="text-xs font-medium text-slate-500">홈 배너 노출</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-extrabold text-slate-900 font-mono">{stats.homeBannerCount}</div>
          </CardContent>
        </Card>
        <Card className="border-slate-200 bg-white shadow-2xs">
          <CardHeader className="pb-1.5">
            <CardTitle className="text-xs font-medium text-slate-500">중단 / 종료</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-extrabold text-slate-500 font-mono">{stats.endedCount}</div>
          </CardContent>
        </Card>
      </div>

      {/* Campaign Table */}
      <Card className="border-slate-200 bg-white overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-slate-50 border-b border-slate-200">
              <TableRow>
                <TableHead className="text-[11px] font-semibold text-slate-500">정렬</TableHead>
                <TableHead className="text-[11px] font-semibold text-slate-500">이벤트명 / 요약</TableHead>
                <TableHead className="text-[11px] font-semibold text-slate-500">엔진 유형</TableHead>
                <TableHead className="text-[11px] font-semibold text-slate-500">참여 / 소진 현황</TableHead>
                <TableHead className="text-[11px] font-semibold text-slate-500">운영 기간</TableHead>
                <TableHead className="text-[11px] font-semibold text-slate-500 text-center">진행 (ON/OFF)</TableHead>
                <TableHead className="text-[11px] font-semibold text-slate-500 text-center">홈 배너</TableHead>
                <TableHead className="text-[11px] font-semibold text-slate-500 text-right">관리</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id} className="border-b border-slate-100 hover:bg-slate-50/70">
                  <TableCell className="text-xs font-mono text-slate-500">{item.sortOrder}</TableCell>
                  <TableCell>
                    <div className="font-semibold text-xs text-slate-900">{item.title}</div>
                    <div className="text-[11px] text-slate-500 line-clamp-1">{item.subtitle}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-[11px] font-semibold border-slate-200 bg-slate-50 text-slate-700">
                      {ENGINE_LABELS[item.engineType] || item.engineType}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.engineType === 'WELCOME_SPIN' && (
                        <>
                          <Badge variant="outline" className="text-[11px] font-mono border-slate-200 bg-white text-slate-700">
                            참여 {(item.engineMetrics?.participantCount ?? item.participantCount ?? 0).toLocaleString()}명 · 스핀 {(item.engineMetrics?.totalSpins ?? 0).toLocaleString()}회
                          </Badge>
                          <Badge variant="outline" className="text-[11px] font-mono border-pink-200 bg-[#FFF0F5] text-[#FF3B6B]">
                            지급 {(item.engineMetrics?.completedCount ?? item.completedCount ?? 0).toLocaleString()}건 · 소진 ₩{(item.engineMetrics?.budgetSpent ?? item.spentBudget ?? 0).toLocaleString()}
                          </Badge>
                        </>
                      )}
                      {item.engineType === 'PARTY_GROUP_BUY' && (
                        <>
                          <Badge variant="outline" className="text-[11px] font-mono border-slate-200 bg-white text-slate-700">
                            진행 {(item.engineMetrics?.activeRounds ?? 0).toLocaleString()}팀 · 성사 {(item.engineMetrics?.completedOrders ?? 0).toLocaleString()}건
                          </Badge>
                          <Badge variant="outline" className="text-[11px] font-mono border-pink-200 bg-[#FFF0F5] text-[#FF3B6B]">
                            상품 {(item.engineMetrics?.productCount ?? 0).toLocaleString()}종 · 지원 ₩{(item.engineMetrics?.subsidySpent ?? 0).toLocaleString()}
                          </Badge>
                        </>
                      )}
                      {item.engineType === 'RAFFLE_CAPSULE' && (
                        <>
                          <Badge variant="outline" className="text-[11px] font-mono border-slate-200 bg-white text-slate-700">
                            응모 {(item.engineMetrics?.participantCount ?? 0).toLocaleString()}명 · 티켓 {(item.engineMetrics?.totalTickets ?? 0).toLocaleString()}장
                          </Badge>
                          <Badge variant="outline" className="text-[11px] font-mono border-pink-200 bg-[#FFF0F5] text-[#FF3B6B]">
                            {item.engineMetrics?.isDrawn
                              ? `추첨 완료 · 당첨 ${(item.engineMetrics?.drawnWinners ?? 0).toLocaleString()}명`
                              : `경품 ${(item.engineMetrics?.prizeCount ?? 1).toLocaleString()}종 · 추첨 대기`}
                          </Badge>
                        </>
                      )}
                      {item.engineType === 'PROMO_BANNER' && (
                        <Badge variant="outline" className="text-[11px] border-slate-200 bg-white text-slate-500">
                          배너 노출형
                        </Badge>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleResetProgress(item)}
                        className="h-6 px-1.5 text-[10px] text-slate-500 hover:text-rose-600"
                        title="이 캠페인 참여·소진 현황 초기화"
                      >
                        <RotateCcw className="w-3 h-3 mr-0.5" />
                        초기화
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-slate-600 font-mono">
                    <div className="flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      {toDateInputValue(item.startAt)} ~ {toDateInputValue(item.endAt)}
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <Switch checked={item.isActive} onCheckedChange={() => void handleToggleActive(item)} />
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="inline-flex items-center gap-1.5">
                      <Switch checked={item.showOnHomeBanner} onCheckedChange={() => void handleToggleHomeBanner(item)} />
                      <Home className={`w-3.5 h-3.5 ${item.showOnHomeBanner ? 'text-slate-800' : 'text-slate-300'}`} />
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSimTarget(item)
                          setSimResult(null)
                          setSimProductId('')
                          if (item.engineType === 'PARTY_GROUP_BUY') {
                            void getAdminPartyProducts().then((res) => setPartyPool(res.items || [])).catch(() => {})
                          }
                        }}
                        className="h-7 px-2 text-[11px] border-[#FF3B6B]/40 text-[#FF3B6B] hover:bg-[#FF3B6B]/5 font-semibold"
                        title="이벤트 동작 시뮬레이션 및 미리보기"
                      >
                        <Play className="w-3 h-3 mr-1" />
                        테스트
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void handleDuplicate(item)}
                        className="h-7 px-2 text-[11px] border-slate-200"
                        title="복제해서 새 이벤트 만들기"
                      >
                        <Copy className="w-3 h-3 mr-1" />
                        복제
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEditModal(item)}
                        className="h-7 px-2 text-[11px] border-slate-200"
                      >
                        <Edit2 className="w-3 h-3 mr-1" />
                        수정
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleDelete(item)}
                        className="h-7 px-2 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {items.length === 0 && !loading && (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-10 text-xs text-slate-400">
                    등록된 이벤트 캠페인이 없습니다.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="w-[95vw] max-w-5xl bg-white border-slate-200 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              {editing ? '이벤트 캠페인 수정' : '새 이벤트 캠페인 만들기'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">이벤트 엔진 선택</Label>
                <Select value={engineType} onValueChange={(v) => setEngineType(v as EventEngineType)}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="WELCOME_SPIN">룰렛·게이지형 (WELCOME_SPIN)</SelectItem>
                    <SelectItem value="PARTY_GROUP_BUY">3인 파티 공구형 (PARTY_GROUP_BUY)</SelectItem>
                    <SelectItem value="RAFFLE_CAPSULE">주간 추첨·캡슐형 (RAFFLE_CAPSULE)</SelectItem>
                    <SelectItem value="PROMO_BANNER">일반 안내·배너형 (PROMO_BANNER)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">정렬 순서</Label>
                <Input
                  type="number"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(Number(e.target.value))}
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">이벤트명</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="예: 빼빼로데이 스페셜 룰렛"
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">한 줄 요약</Label>
              <Input
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="배너와 카드에 표시될 핵심 요약 문구"
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">상세 안내</Label>
              <Textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="이벤트 허브 상세 모달에 표시될 참여 방법 및 유의사항"
                className="text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">시작일</Label>
                <Input type="date" value={startAt} onChange={(e) => setStartAt(e.target.value)} className="h-9 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">종료일</Label>
                <Input type="date" value={endAt} onChange={(e) => setEndAt(e.target.value)} className="h-9 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">월간 예산 상한 (원)</Label>
                <Input
                  type="number"
                  value={monthlyBudgetLimit}
                  onChange={(e) => setMonthlyBudgetLimit(e.target.value)}
                  placeholder="1300000"
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">홈 히어로 &amp; 이벤트 메인 배너 이미지 (선택)</Label>
              <BannerImageUploader
                value={bannerImageUrl}
                onChange={setBannerImageUrl}
                specPreset="HERO_BANNER"
                accentColor={themeColor || '#FF3B6B'}
                emptyTitle="배너 이미지를 드래그하거나 클릭하여 업로드하세요"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">테마 포인트 컬러</Label>
              <div className="flex items-center gap-2">
                <Input
                  value={themeColor}
                  onChange={(e) => setThemeColor(e.target.value)}
                  placeholder="#FF3B6B"
                  className="h-9 text-xs font-mono"
                />
                <div className="h-9 w-9 shrink-0 rounded-md border border-slate-200" style={{ backgroundColor: themeColor || '#FF3B6B' }} />
              </div>
            </div>

            {/* 블록 1: 최종 보상 설정 (3인 파티 공구형 · 주간 추첨형에서는 숨김) */}
            {engineType !== 'PARTY_GROUP_BUY' && engineType !== 'RAFFLE_CAPSULE' && (
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">블록 1. 최종 보상 설정</span>
                <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
                  <button
                    type="button"
                    onClick={() => setRewardType('POINT')}
                    className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                      rewardType === 'POINT' ? 'bg-slate-900 text-white' : 'text-slate-600'
                    }`}
                  >
                    무료 꿀떡 (POINT)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRewardType('PRODUCT')}
                    className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                      rewardType === 'PRODUCT' ? 'bg-slate-900 text-white' : 'text-slate-600'
                    }`}
                  >
                    기프티콘 / 실물 상품 (PRODUCT)
                  </button>
                </div>
              </div>

              {rewardType === 'POINT' ? (
                <div className="space-y-1 max-w-xs">
                  <Label className="text-xs">100% 달성 시 지급 꿀떡 (무료 꿀떡)</Label>
                  <Input type="number" value={rewardHoney} onChange={(e) => setRewardHoney(e.target.value)} className="h-8 text-xs" />
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs">경품 / 상품명</Label>
                      <Input value={productName} onChange={(e) => setProductName(e.target.value)} placeholder="예: 스타벅스 아메리카노 T" className="h-8 text-xs" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">연결 상품 ID (선택)</Label>
                      <Input value={productId} onChange={(e) => setProductId(e.target.value)} placeholder="상품 또는 기프티콘 코드" className="h-8 text-xs font-mono" />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">경품 썸네일 직접 업로드</Label>
                    <BannerImageUploader
                      value={productImageUrl}
                      onChange={setProductImageUrl}
                      specPreset="SQUARE_CARD"
                      accentColor={themeColor || '#FF3B6B'}
                      emptyTitle="경품 썸네일을 업로드하세요 (1:1)"
                    />
                  </div>
                </div>
              )}
              </div>
            )}

            {/* Engine-specific Config */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-900">엔진별 세부 설정 ({ENGINE_LABELS[engineType]})</div>
                {engineType === 'WELCOME_SPIN' && (
                  <Badge
                    className={
                      missionSummary.hasActiveMission && missionSummary.total >= 100
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-rose-100 text-rose-800 border-rose-200 hover:bg-rose-100'
                    }
                  >
                    {missionSummary.hasActiveMission && missionSummary.total >= 100
                      ? `설계 완료 (최대 ${missionSummary.total}%)`
                      : `달성 가능 ${missionSummary.total}% (100% 이상 필수)`}
                  </Badge>
                )}
              </div>

              {engineType === 'WELCOME_SPIN' && (
                <div className="space-y-3">
                  {/* 블록 2: 미션 1 (룰렛 스핀) */}
                  <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">블록 2. 미션 1 — 룰렛 스핀</span>
                      <Switch checked={enableSpin} onCheckedChange={setEnableSpin} />
                    </div>
                    {enableSpin && (
                      <RouletteConfigBuilder
                        rouletteMode={rouletteMode}
                        onChangeMode={setRouletteMode}
                        rouletteSlots={rouletteSlots}
                        onChangeSlots={setRouletteSlots}
                        rouletteSequence={rouletteSequence}
                        onChangeSequence={setRouletteSequence}
                        maxSpinsPerUser={maxSpinsPerUser}
                        onChangeMaxSpinsPerUser={setMaxSpinsPerUser}
                        enableAdSpin={enableAdSpin}
                        onChangeEnableAdSpin={setEnableAdSpin}
                        adSpinsPerAdView={adSpinsPerAdView}
                        onChangeAdSpinsPerAdView={setAdSpinsPerAdView}
                        maxAdSpinsPerDay={maxAdSpinsPerDay}
                        onChangeMaxAdSpinsPerDay={setMaxAdSpinsPerDay}
                      />
                    )}
                  </div>

                  {/* 블록 3: 미션 2 (광고 시청) & 미션 3 (친구 초대) */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">블록 3-1. 미션 2 — 광고 시청</span>
                        <Switch checked={enableAdMission} onCheckedChange={setEnableAdMission} />
                      </div>
                      {enableAdMission && (
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1">
                              <Label className="text-[11px] text-slate-500">필요 횟수 (1~20회)</Label>
                              <Input
                                type="number"
                                min={1}
                                max={20}
                                value={requiredAds}
                                onChange={(e) => setRequiredAds(String(Math.max(1, Math.min(20, Number(e.target.value || 1)))))}
                                className="h-8 text-xs"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-[11px] text-slate-500">회당 게이지 (%)</Label>
                              <Input
                                type="number"
                                min={1}
                                max={100}
                                value={adPercentPerView}
                                onChange={(e) => setAdPercentPerView(e.target.value)}
                                className="h-8 text-xs"
                              />
                            </div>
                          </div>
                          <div className="text-[11px] font-semibold text-[#FF3B6B]">
                            광고 합산: {Number(requiredAds || 0)}회 × {Number(adPercentPerView || 0)}% = {missionSummary.adTotalPct}%
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">블록 3-2. 미션 3 — 친구 초대</span>
                        <Switch checked={enableInviteMission} onCheckedChange={setEnableInviteMission} />
                      </div>
                      {enableInviteMission && (
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1">
                              <Label className="text-[11px] text-slate-500">필요 인원 (1~10명)</Label>
                              <Input
                                type="number"
                                min={1}
                                max={10}
                                value={requiredInvites}
                                onChange={(e) => setRequiredInvites(String(Math.max(1, Math.min(10, Number(e.target.value || 1)))))}
                                className="h-8 text-xs"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-[11px] text-slate-500">인당 게이지 (%)</Label>
                              <Input
                                type="number"
                                min={1}
                                max={100}
                                value={invitePercentPerUser}
                                onChange={(e) => setInvitePercentPerUser(e.target.value)}
                                className="h-8 text-xs"
                              />
                            </div>
                          </div>
                          <div className="text-[11px] font-semibold text-[#FF3B6B]">
                            초대 합산: {Number(requiredInvites || 0)}명 × {Number(invitePercentPerUser || 0)}% = {missionSummary.inviteTotalPct}%
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 하단 설계 요약 바 */}
                  <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">미션 설계 요약</span>
                    <span className="font-bold text-slate-900">{missionSummary.text}</span>
                  </div>
                </div>
              )}

              {engineType === 'PARTY_GROUP_BUY' && (
                <div className="space-y-3">
                  <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-3">
                    <div className="text-xs font-bold text-slate-900">100원 파티 공구 규칙 및 상품 설정</div>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                      <div className="space-y-1">
                        <Label className="text-xs">필요 초대 인원 (1~5명)</Label>
                        <Input
                          type="number"
                          min={1}
                          max={5}
                          value={inviteRequiredCount}
                          onChange={(e) => setInviteRequiredCount(e.target.value)}
                          className="h-8 bg-white text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">특가 판매가 (원)</Label>
                        <Input
                          type="number"
                          min={0}
                          value={dealPriceKrw}
                          onChange={(e) => setDealPriceKrw(e.target.value)}
                          className="h-8 bg-white text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">1인당 최대 성공 횟수 (0=무제한)</Label>
                        <Input
                          type="number"
                          min={0}
                          value={maxCompletionsPerUser}
                          onChange={(e) => setMaxCompletionsPerUser(e.target.value)}
                          className="h-8 bg-white text-xs"
                        />
                      </div>
                      <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 h-8">
                        <span className="text-[11px] font-medium text-slate-700">추가 광고 시청 필수</span>
                        <Switch checked={requireAdWatch} onCheckedChange={setRequireAdWatch} />
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-slate-800">100원 공구 대상 상품</div>
                          <div className="text-[11px] text-slate-500">
                            도매 소싱/상품 등록에서 &apos;이벤트 100원 공구&apos;로 체크된 상품은 자동 연동되며, 여기서 추가 지정할 수 있습니다.
                          </div>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            void getAdminPartyProducts().then((res) => setPartyPool(res.items || [])).catch(() => {})
                            setPickerOpen(true)
                          }}
                          className="h-8 text-xs border-[#FF3B6B] text-[#FF3B6B] hover:bg-[#FF3B6B]/5"
                        >
                          <Plus className="w-3.5 h-3.5 mr-1" />
                          100원 공구 상품 선택 피커 ({selectedProductIds.length}개 선택)
                        </Button>
                      </div>

                      {selectedProductIds.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {selectedProductIds.map((pid) => {
                            const prod = partyPool.find((p) => p.id === pid)
                            return (
                              <div
                                key={pid}
                                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <PartyProductThumb src={prod?.thumbnailUrl} alt={prod?.title || pid} sizeClass="w-9 h-9" />
                                  <div className="min-w-0">
                                    <div className="text-xs font-semibold text-slate-800 truncate">
                                      {prod?.title || pid}
                                    </div>
                                    <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                                      {prod ? (
                                        <>
                                          <span className="line-through">{prod.originalPrice.toLocaleString()}원</span>
                                          <span className="font-bold text-[#FF3B6B]">{Number(dealPriceKrw || 100)}원</span>
                                          {prod.vendorCode && (
                                            <Badge variant="outline" className="text-[10px] px-1 py-0">
                                              {prod.vendorCode}
                                            </Badge>
                                          )}
                                        </>
                                      ) : (
                                        <span>ID: {pid}</span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setSelectedProductIds((prev) => prev.filter((id) => id !== pid))}
                                  className="p-1 text-slate-400 hover:text-rose-600"
                                  title="제거"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )
                          })}
                        </div>
                      )}

                      {partyPool.filter((p) => p.isParty100Event && !selectedProductIds.includes(p.id)).length > 0 && (
                        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-3 py-2 text-[11px] text-slate-600">
                          소싱/등록에서 자동 연동된 100원 공구 상품:{' '}
                          <span className="font-semibold text-slate-800">
                            {partyPool.filter((p) => p.isParty100Event && !selectedProductIds.includes(p.id)).length}개
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {engineType === 'RAFFLE_CAPSULE' && (
                <div className="space-y-3">
                  {/* 카드 1: 모꼬 캡슐 & 티켓 획득 설정 */}
                  <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-3">
                    <div className="text-xs font-bold text-slate-900">카드 1. 모꼬 캡슐 &amp; 티켓 획득 설정</div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">응모 조건 (복수 선택)</Label>
                      <div className="flex flex-wrap gap-2">
                        {[
                          { key: 'AD_WATCH', label: '보상형 광고 시청' },
                          { key: 'ATTENDANCE', label: '일일 출석체크' },
                          { key: 'INVITE', label: '신규 친구 초대' },
                        ].map((cond) => {
                          const active = entryConditions.includes(cond.key)
                          return (
                            <button
                              key={cond.key}
                              type="button"
                              onClick={() =>
                                setEntryConditions((prev) =>
                                  prev.includes(cond.key) ? prev.filter((c) => c !== cond.key) : [...prev, cond.key],
                                )
                              }
                              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                                active
                                  ? 'border-[#FF3B6B] bg-[#FF3B6B]/10 text-[#FF3B6B]'
                                  : 'border-slate-200 bg-white text-slate-600'
                              }`}
                            >
                              {cond.label}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                      <div className="space-y-1">
                        <Label className="text-xs">1일 최대 캡슐 오픈 횟수</Label>
                        <Input
                          type="number"
                          min={1}
                          max={50}
                          value={dailyMaxCapsules}
                          onChange={(e) => setDailyMaxCapsules(e.target.value)}
                          className="h-8 bg-white text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">최소 보너스 꿀떡 (0=미지급)</Label>
                        <Input
                          type="number"
                          min={0}
                          value={bonusMin}
                          onChange={(e) => setBonusMin(e.target.value)}
                          className="h-8 bg-white text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">최대 보너스 꿀떡</Label>
                        <Input
                          type="number"
                          min={0}
                          value={bonusMax}
                          onChange={(e) => setBonusMax(e.target.value)}
                          className="h-8 bg-white text-xs"
                        />
                      </div>
                      <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 h-8">
                        <span className="text-[11px] font-medium text-slate-700">총 응모 티켓 수 노출</span>
                        <Switch checked={showTotalTickets} onCheckedChange={setShowTotalTickets} />
                      </div>
                    </div>
                  </div>

                  {/* 카드 2: 다중 경품 & 등수별 당첨자 구성 */}
                  <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">카드 2. 다중 경품 &amp; 등수별 당첨자 구성</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setRafflePrizes((prev) => [
                            ...prev,
                            {
                              rankLabel: `${prev.length + 1}등`,
                              prizeName: '새 경품',
                              prizeType: 'GIFTISHOW',
                              winnerCount: 5,
                              goodsCode: '',
                              honeyAmount: 0,
                            },
                          ])
                        }
                        className="h-7 text-[11px] border-[#FF3B6B] text-[#FF3B6B] hover:bg-[#FF3B6B]/5"
                      >
                        <Plus className="w-3 h-3 mr-1" />
                        경품 추가
                      </Button>
                    </div>
                    <div className="space-y-2">
                      {rafflePrizes.map((prize, idx) => (
                        <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                          <div className="sm:col-span-2">
                            <Input
                              value={prize.rankLabel}
                              onChange={(e) =>
                                setRafflePrizes((prev) => prev.map((p, i) => (i === idx ? { ...p, rankLabel: e.target.value } : p)))
                              }
                              placeholder="1등"
                              className="h-8 bg-white text-xs font-bold"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <select
                              value={prize.prizeType}
                              onChange={(e) =>
                                setRafflePrizes((prev) =>
                                  prev.map((p, i) =>
                                    i === idx ? { ...p, prizeType: e.target.value as 'GIFTISHOW' | 'POINT' | 'PRODUCT' } : p,
                                  ),
                                )
                              }
                              className="w-full h-8 rounded-md border border-slate-200 bg-white px-2 text-xs"
                            >
                              <option value="GIFTISHOW">기프티콘</option>
                              <option value="POINT">무료 꿀떡</option>
                              <option value="PRODUCT">실물 상품</option>
                            </select>
                          </div>
                          <div className="sm:col-span-3">
                            <Input
                              value={prize.prizeName}
                              onChange={(e) =>
                                setRafflePrizes((prev) => prev.map((p, i) => (i === idx ? { ...p, prizeName: e.target.value } : p)))
                              }
                              placeholder="경품명 (예: 교촌치킨)"
                              className="h-8 bg-white text-xs"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            {prize.prizeType === 'POINT' ? (
                              <Input
                                type="number"
                                min={1}
                                value={prize.honeyAmount || 500}
                                onChange={(e) =>
                                  setRafflePrizes((prev) =>
                                    prev.map((p, i) => (i === idx ? { ...p, honeyAmount: Number(e.target.value || 0) } : p)),
                                  )
                                }
                                placeholder="꿀떡 수"
                                className="h-8 bg-white text-xs"
                              />
                            ) : (
                              <Input
                                value={prize.goodsCode || ''}
                                onChange={(e) =>
                                  setRafflePrizes((prev) => prev.map((p, i) => (i === idx ? { ...p, goodsCode: e.target.value } : p)))
                                }
                                placeholder="상품코드(선택)"
                                className="h-8 bg-white text-xs font-mono"
                              />
                            )}
                          </div>
                          <div className="sm:col-span-2">
                            <Input
                              type="number"
                              min={0}
                              value={prize.unitCost ?? 0}
                              onChange={(e) =>
                                setRafflePrizes((prev) =>
                                  prev.map((p, i) => (i === idx ? { ...p, unitCost: Math.max(0, Number(e.target.value || 0)) } : p)),
                                )
                              }
                              placeholder="1개 원가(원)"
                              title="경품 1개 원가(원)"
                              className="h-8 bg-white text-xs"
                            />
                          </div>
                          <div className="sm:col-span-1 flex items-center gap-1">
                            <Input
                              type="number"
                              min={1}
                              value={prize.winnerCount}
                              onChange={(e) =>
                                setRafflePrizes((prev) =>
                                  prev.map((p, i) => (i === idx ? { ...p, winnerCount: Math.max(1, Number(e.target.value || 1)) } : p)),
                                )
                              }
                              className="h-8 bg-white text-xs text-center px-1"
                              title="당첨 인원"
                            />
                            {rafflePrizes.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setRafflePrizes((prev) => prev.filter((_, i) => i !== idx))}
                                className="p-1 text-slate-400 hover:text-rose-600"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 카드 3: 자동 추첨 일시 & 발송 · 후기 보상 */}
                  <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">카드 3. 자동 추첨 일시 &amp; 발송 · 후기 보상</span>
                      {editing && (
                        <Button
                          type="button"
                          size="sm"
                          disabled={drawingNow}
                          onClick={async () => {
                            if (!editing) return
                            setDrawingNow(true)
                            try {
                              const res = await drawAdminRaffleNow(editing.id)
                              toast({
                                title: '즉시 추첨 완료',
                                description: `${res.roundNo}회차 당첨자 ${res.winnersCount}명이 선정되었습니다.`,
                              })
                              await loadEvents()
                            } catch (err: any) {
                              toast({
                                title: '추첨 실패',
                                description: err?.response?.data?.message || '응모 티켓이 있는지 확인해주세요.',
                                variant: 'destructive',
                              })
                            } finally {
                              setDrawingNow(false)
                            }
                          }}
                          className="h-7 bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold"
                        >
                          {drawingNow && <Loader2 className="w-3 h-3 mr-1 animate-spin" />}
                          지금 즉시 추첨 실행 (테스트)
                        </Button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">추첨 예정 일시 (KST)</Label>
                        <Input
                          type="datetime-local"
                          value={drawAtLocal}
                          onChange={(e) => setDrawAtLocal(e.target.value)}
                          className="h-8 bg-white text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">당첨 후기 작성 시 보너스 꿀떡</Label>
                        <Input
                          type="number"
                          min={0}
                          value={reviewBonusHoney}
                          onChange={(e) => setReviewBonusHoney(e.target.value)}
                          className="h-8 bg-white text-xs"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                        <span className="text-xs font-medium text-slate-700">정시 자동 추첨 &amp; 당첨자 공지</span>
                        <Switch checked={autoNotifyWinner} onCheckedChange={setAutoNotifyWinner} />
                      </div>
                      <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                        <span className="text-xs font-medium text-slate-700">당첨 경품/쿠폰 자동 발송</span>
                        <Switch checked={autoSendReward} onCheckedChange={setAutoSendReward} />
                      </div>
                    </div>

                    {/* 실시간 손익(BEP) 방어 계산기 */}
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">실시간 손익(BEP) 방어 계산기 (가중치 지급 80/15/5% 기준)</span>
                        <Badge
                          className={
                            raffleBepSummary.netProfit >= 0
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-rose-100 text-rose-800 border-rose-200 hover:bg-rose-100'
                          }
                        >
                          {raffleBepSummary.netProfit >= 0
                            ? `흑자 안전 구조 +₩${raffleBepSummary.netProfit.toLocaleString()}`
                            : `적자 주의 -₩${Math.abs(raffleBepSummary.netProfit).toLocaleString()} — 목표 티켓을 늘리거나 보너스 범위를 낮추세요`}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-[11px] text-slate-600">광고 1회당 예상 수익 (원)</Label>
                          <Input
                            type="number"
                            min={0}
                            value={simAdRevenuePerView}
                            onChange={(e) => setSimAdRevenuePerView(e.target.value)}
                            className="h-8 bg-white text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[11px] text-slate-600">목표 총 응모 티켓 수 (장)</Label>
                          <Input
                            type="number"
                            min={0}
                            value={simTargetTickets}
                            onChange={(e) => setSimTargetTickets(e.target.value)}
                            className="h-8 bg-white text-xs"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                        <div className="rounded bg-white border border-slate-200 px-2.5 py-1.5">
                          <div className="text-slate-500">예상 총 광고 수익</div>
                          <div className="font-bold text-slate-900">₩{raffleBepSummary.expectedAdRevenue.toLocaleString()}</div>
                        </div>
                        <div className="rounded bg-white border border-slate-200 px-2.5 py-1.5">
                          <div className="text-slate-500">총 경품 원가</div>
                          <div className="font-bold text-slate-900">₩{raffleBepSummary.totalPrizeCost.toLocaleString()}</div>
                        </div>
                        <div className="rounded bg-white border border-slate-200 px-2.5 py-1.5">
                          <div className="text-slate-500">보너스+후기 (평균 {raffleBepSummary.weightedAvgBonus})</div>
                          <div className="font-bold text-slate-900">
                            ₩{(raffleBepSummary.expectedBonusCost + raffleBepSummary.expectedReviewCost).toLocaleString()}
                          </div>
                        </div>
                        <div className="rounded bg-white border border-slate-200 px-2.5 py-1.5">
                          <div className="text-slate-500">예상 총 지출 비용</div>
                          <div className="font-bold text-[#FF3B6B]">₩{raffleBepSummary.totalCost.toLocaleString()}</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {engineType === 'PROMO_BANNER' && (
                <div className="space-y-1">
                  <Label className="text-xs">이동 경로 또는 외부 링크 (선택)</Label>
                  <Input value={targetUrl} onChange={(e) => setTargetUrl(e.target.value)} placeholder="/web/rewards 또는 https://..." className="h-8 bg-white text-xs" />
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2">
                <Switch checked={isActive} onCheckedChange={setIsActive} />
                <Label className="text-xs font-semibold">캠페인 즉시 활성화 (ON)</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={showOnHomeBanner} onCheckedChange={setShowOnHomeBanner} />
                <Label className="text-xs font-semibold">홈 히어로 배너 노출</Label>
              </div>
            </div>
          </div>

          <DialogFooter className="border-t border-slate-100 pt-3">
            <Button variant="outline" size="sm" onClick={() => setDialogOpen(false)} className="h-9 text-xs">
              취소
            </Button>
            <Button size="sm" onClick={() => void handleSave()} disabled={saving} className="h-9 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold">
              {saving && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
              저장하기
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="max-w-2xl max-h-[82vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">100원 공구 대상 상품 선택</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto space-y-2 py-2">
            {partyPool.length === 0 ? (
              <div className="text-center py-10 text-xs text-slate-500">
                선택 가능한 활성 상품이 없습니다. 도매 소싱 또는 상품 등록에서 상품을 먼저 등록해주세요.
              </div>
            ) : (
              partyPool.map((prod) => {
                const selected = selectedProductIds.includes(prod.id)
                return (
                  <div
                    key={prod.id}
                    role="button"
                    tabIndex={0}
                    onClick={() =>
                      setSelectedProductIds((prev) =>
                        prev.includes(prod.id) ? prev.filter((id) => id !== prod.id) : [...prev, prod.id],
                      )
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setSelectedProductIds((prev) =>
                          prev.includes(prod.id) ? prev.filter((id) => id !== prod.id) : [...prev, prod.id],
                        )
                      }
                    }}
                    className={`w-full flex items-center justify-between gap-3 rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#FF3B6B] bg-[#FF3B6B]/5'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <PartyProductThumb src={prod.thumbnailUrl} alt={prod.title} sizeClass="w-11 h-11" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-slate-900 truncate">{prod.title}</span>
                          {prod.isParty100Event && (
                            <Badge className="bg-[#FF3B6B]/10 text-[#FF3B6B] border-[#FF3B6B]/20 text-[10px] px-1.5 py-0">
                              100원 공구 등록됨
                            </Badge>
                          )}
                          {prod.vendorCode && (
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                              {prod.vendorCode}
                            </Badge>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          정상가 <span className="line-through">{prod.originalPrice.toLocaleString()}원</span> →{' '}
                          <span className="font-bold text-[#FF3B6B]">{Number(dealPriceKrw || 100)}원</span>
                          {typeof prod.party100Stock === 'number' && ` · 이벤트 수량 ${prod.party100Stock}개`}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setThumbEditTarget(prod)
                          setThumbEditUrl(prod.thumbnailUrl || '')
                        }}
                        className="px-2 py-1 rounded-md border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        이미지 변경
                      </button>
                      <div
                        className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${
                          selected ? 'bg-[#FF3B6B] border-[#FF3B6B] text-white' : 'border-slate-300 bg-white'
                        }`}
                      >
                        {selected && <Check className="w-3.5 h-3.5" />}
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>
          <DialogFooter className="border-t border-slate-100 pt-3">
            <Button size="sm" onClick={() => setPickerOpen(false)} className="h-9 bg-slate-900 text-white text-xs">
              선택 완료 ({selectedProductIds.length}개)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(thumbEditTarget)} onOpenChange={(open) => { if (!open) setThumbEditTarget(null) }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-900">
              상품 썸네일 이미지 변경
            </DialogTitle>
          </DialogHeader>
          {thumbEditTarget && (
            <div className="space-y-3 py-1">
              <div className="text-xs font-semibold text-slate-700 truncate">{thumbEditTarget.title}</div>
              <BannerImageUploader
                value={thumbEditUrl}
                onChange={setThumbEditUrl}
                specPreset="SQUARE_CARD"
                accentColor="#FF3B6B"
                emptyTitle="새 상품 썸네일을 업로드하세요 (1:1)"
              />
            </div>
          )}
          <DialogFooter className="border-t border-slate-100 pt-3">
            <Button variant="outline" size="sm" onClick={() => setThumbEditTarget(null)} className="h-8 text-xs">
              취소
            </Button>
            <Button
              size="sm"
              disabled={savingThumb || !thumbEditUrl.trim()}
              onClick={async () => {
                if (!thumbEditTarget || !thumbEditUrl.trim()) return
                setSavingThumb(true)
                try {
                  const res = await updateAdminPartyProductThumbnail(thumbEditTarget.id, thumbEditUrl.trim())
                  setPartyPool((prev) =>
                    prev.map((item) =>
                      item.id === thumbEditTarget.id
                        ? {
                            ...item,
                            thumbnailUrl: res.thumbnailUrl,
                            images: [res.thumbnailUrl, ...(item.images || []).filter((u) => u !== res.thumbnailUrl)],
                          }
                        : item,
                    ),
                  )
                  toast({ title: '이미지 변경 완료', description: '상품 썸네일이 업데이트되었습니다.' })
                  setThumbEditTarget(null)
                } catch (err: any) {
                  toast({
                    title: '변경 실패',
                    description: err?.response?.data?.message || '잠시 후 다시 시도해주세요.',
                    variant: 'destructive',
                  })
                } finally {
                  setSavingThumb(false)
                }
              }}
              className="h-8 bg-slate-900 text-white text-xs font-semibold"
            >
              {savingThumb && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
              저장하기
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 이벤트 동작 시뮬레이터 모달 */}
      <Dialog open={Boolean(simTarget)} onOpenChange={(open) => { if (!open) setSimTarget(null) }}>
        <DialogContent className="max-w-2xl max-h-[86vh] flex flex-col">
          <DialogHeader>
            <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <DialogTitle className="text-base font-bold text-slate-900">
                    {simTarget?.title}
                  </DialogTitle>
                  {simTarget && (
                    <Badge variant="outline" className="text-[11px] border-slate-200 bg-slate-50">
                      {ENGINE_LABELS[simTarget.engineType]}
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-slate-500">실제 운영 DB를 오염시키지 않고 핵심 로직을 즉시 검증합니다.</p>
                <div className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                  [안전 테스트 모드 (Dry-Run)] 실제 회원 통계, DB, 공지사항, 쿠폰 발송에 일절 반영되지 않습니다.
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => window.open('/web/events', '_blank', 'noopener,noreferrer')}
                className="h-8 text-xs font-semibold border-slate-300"
              >
                <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                고객 웹 실제 화면 미리보기
              </Button>
            </div>
          </DialogHeader>

          {simTarget && (
            <div className="flex-1 overflow-y-auto space-y-4 py-2 text-xs">
              {simTarget.engineType === 'WELCOME_SPIN' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div>
                      <div className="font-bold text-slate-900">룰렛 확률 · 시퀀스 검증</div>
                      <div className="text-[11px] text-slate-500">설정된 슬롯 가중치/순서대로 10회 연속 가상 회전을 실행합니다.</div>
                    </div>
                    <Button
                      size="sm"
                      disabled={simRunning}
                      onClick={async () => {
                        setSimRunning(true)
                        try {
                          const res = await simulateAdminEvent(simTarget.id, { action: 'SIMULATE_SPINS', count: 10 })
                          setSimResult(res)
                        } catch (err: any) {
                          toast({ title: '시뮬레이션 실패', description: err?.response?.data?.message || '오류가 발생했습니다.', variant: 'destructive' })
                        } finally {
                          setSimRunning(false)
                        }
                      }}
                      className="h-9 bg-[#FF3B6B] hover:bg-[#E02956] text-white text-xs font-bold"
                    >
                      {simRunning && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
                      10회 연속 확률/시퀀스 시뮬레이션
                    </Button>
                  </div>

                  {simResult?.engineType === 'WELCOME_SPIN' && (
                    <div className="space-y-3">
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-900 font-semibold">
                        샘플 1회차 당첨: [{simResult.sampleResult?.label}] ({simResult.sampleResult?.slotType === 'LOSE' ? '꽝' : `+${simResult.sampleResult?.valuePercent}% 게이지`}) · 모드: {simResult.rouletteMode}
                      </div>
                      <div className="rounded-xl border border-slate-200 overflow-hidden">
                        <Table>
                          <TableHeader className="bg-slate-50">
                            <TableRow>
                              <TableHead className="text-[11px]">칸</TableHead>
                              <TableHead className="text-[11px]">표시 문구</TableHead>
                              <TableHead className="text-[11px] text-right">설정 확률</TableHead>
                              <TableHead className="text-[11px] text-right">당첨 횟수</TableHead>
                              <TableHead className="text-[11px] text-right">실제 비율</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {(simResult.distribution || []).map((row: any) => (
                              <TableRow key={row.index}>
                                <TableCell className="text-xs font-mono">{row.index + 1}번</TableCell>
                                <TableCell className="text-xs font-semibold">{row.label}</TableCell>
                                <TableCell className="text-xs text-right font-mono">{row.configuredProb}%</TableCell>
                                <TableCell className="text-xs text-right font-mono font-bold text-[#FF3B6B]">{row.hitCount}회</TableCell>
                                <TableCell className="text-xs text-right font-mono">{row.actualRatePct}%</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {simTarget.engineType === 'PARTY_GROUP_BUY' && (
                <div className="space-y-3">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5">
                    <div className="font-bold text-slate-900">100원 파티 공구 라운드 · 초대 달성 검증</div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={simProductId}
                        onChange={(e) => setSimProductId(e.target.value)}
                        className="flex-1 min-w-[200px] h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                      >
                        <option value="">연결된 첫 번째 100원 공구 상품 자동 선택</option>
                        {partyPool.filter((p) => p.isParty100Event).map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title} (정상가 {p.originalPrice.toLocaleString()}원 → {p.party100Price}원)
                          </option>
                        ))}
                      </select>
                      <Button
                        size="sm"
                        disabled={simRunning}
                        onClick={async () => {
                          setSimRunning(true)
                          try {
                            const res = await simulateAdminEvent(simTarget.id, {
                              action: 'SIMULATE_ROUND',
                              productId: simProductId || undefined,
                            })
                            setSimResult(res)
                          } catch (err: any) {
                            toast({ title: '시뮬레이션 실패', description: err?.response?.data?.message || '오류가 발생했습니다.', variant: 'destructive' })
                          } finally {
                            setSimRunning(false)
                          }
                        }}
                        className="h-9 bg-[#FF3B6B] hover:bg-[#E02956] text-white text-xs font-bold"
                      >
                        {simRunning && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
                        가상 3인 파티 라운드 생성·달성 테스트
                      </Button>
                    </div>
                  </div>

                  {simResult?.engineType === 'PARTY_GROUP_BUY' && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 space-y-1.5 text-emerald-950">
                      <div className="font-bold">검증 통과: {simResult.roundSnapshot?.status} (주문 확정 가능)</div>
                      <div>대상 상품: <b>{simResult.product?.title}</b> ({simResult.product?.originalPrice?.toLocaleString()}원 → {simResult.product?.specialPrice?.toLocaleString()}원)</div>
                      <div>초대 달성: {simResult.roundSnapshot?.invitedCount} / {simResult.roundSnapshot?.requiredInvites}명 · 광고 조건 충족: {simResult.roundSnapshot?.adVerified ? '완료' : '미완료'}</div>
                      <div>예상 지원 차액: <b>₩{(simResult.roundSnapshot?.subsidyAmount ?? 0).toLocaleString()}</b> · 예상 발주 유형: <b className="font-mono">{simResult.roundSnapshot?.expectedVendorOrderStatus}</b></div>
                    </div>
                  )}
                </div>
              )}

              {simTarget.engineType === 'RAFFLE_CAPSULE' && (
                <div className="space-y-3">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900">캡슐 오픈 · 즉시 추첨 검증</div>
                      <div className="text-[11px] text-slate-500">가상 캡슐 5회 오픈으로 일일 제한·보너스 꿀떡·예상 확률을 점검하거나 즉시 추첨을 실행합니다.</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={simRunning}
                        onClick={async () => {
                          setSimRunning(true)
                          try {
                            const res = await simulateAdminEvent(simTarget.id, { action: 'SIMULATE_CAPSULE', count: 5 })
                            setSimResult(res)
                          } catch (err: any) {
                            toast({ title: '시뮬레이션 실패', description: err?.response?.data?.message || '오류가 발생했습니다.', variant: 'destructive' })
                          } finally {
                            setSimRunning(false)
                          }
                        }}
                        className="h-9 text-xs font-bold border-slate-300"
                      >
                        가상 캡슐 5회 오픈 테스트
                      </Button>
                      <Button
                        size="sm"
                        disabled={simRunning}
                        onClick={async () => {
                          setSimRunning(true)
                          try {
                            const res = await drawAdminRaffleNow(simTarget.id, true)
                            setSimResult({ engineType: 'RAFFLE_DRAW', ...res })
                          } catch (err: any) {
                            toast({ title: '추첨 테스트 실패', description: err?.response?.data?.message || '오류가 발생했습니다.', variant: 'destructive' })
                          } finally {
                            setSimRunning(false)
                          }
                        }}
                        className="h-9 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                      >
                        지금 즉시 추첨 및 당첨자 발표 테스트
                      </Button>
                    </div>
                  </div>

                  {simResult?.engineType === 'RAFFLE_CAPSULE' && (
                    <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
                      <div className="font-bold text-slate-900">
                        허용 오픈: {simResult.allowedOpens}회 (일일 한도 {simResult.dailyMaxCapsules}회 · 차단 {simResult.blockedByDailyLimit}회)
                      </div>
                      <div className="text-slate-600">
                        총 가상 보너스 꿀떡: <b className="text-[#FF3B6B]">{simResult.simulatedBonusHoney ?? simResult.totalBonusHoney}</b> · 예상 누적 티켓: <b>{simResult.projectedTotalTickets}장</b> · 예상 당첨 확률: <b>{simResult.projectedWinRatePct}%</b>
                        {simResult.budgetCapped && (
                          <span className="ml-2 text-rose-600 font-bold">(월간 예산 상한 도달로 보너스 0 자동 방어)</span>
                        )}
                      </div>
                    </div>
                  )}

                  {simResult?.engineType === 'RAFFLE_DRAW' && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 space-y-1.5 text-emerald-950">
                      <div className="font-bold">
                        [Dry-Run 가상 추첨 결과] {simResult.roundNo}회차 · 총 {simResult.winnersCount}명 선발 (DB 미반영)
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {(simResult.winners || []).map((w: any) => (
                          <Badge key={w.id} variant="outline" className="bg-white border-emerald-200 text-emerald-900 text-[11px]">
                            {w.rankLabel} · {w.maskedNickname} ({w.prizeName})
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {simTarget.engineType === 'PROMO_BANNER' && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-slate-600">
                  일반 안내·배너형 이벤트입니다. 우측 상단의 <b>[고객 웹 실제 화면 미리보기]</b> 버튼을 눌러 노출 상태를 확인해주세요.
                </div>
              )}
            </div>
          )}

          <DialogFooter className="border-t border-slate-100 pt-3">
            <Button size="sm" variant="outline" onClick={() => setSimTarget(null)} className="h-9 text-xs">
              닫기
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
