'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Calendar,
  Copy,
  Edit2,
  Gift,
  Home,
  Loader2,
  Plus,
  RefreshCcw,
  Trash2,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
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
  duplicateAdminEvent,
  getAdminEvents,
  updateAdminEvent,
  type EventCampaignItem,
  type EventEngineType,
} from '@/lib/api'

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
  const [rewardHoney, setRewardHoney] = useState('1000')
  const [targetHoney, setTargetHoney] = useState('2000')
  const [inviteRequiredCount, setInviteRequiredCount] = useState('2')
  const [dealPriceKrw, setDealPriceKrw] = useState('100')
  const [linkedProductId, setLinkedProductId] = useState('')
  const [prizeName, setPrizeName] = useState('교촌치킨 허니콤보 + 콜라 1.25L')
  const [winnerCount, setWinnerCount] = useState('3')
  const [bonusMin, setBonusMin] = useState('5')
  const [bonusMax, setBonusMax] = useState('50')
  const [targetUrl, setTargetUrl] = useState('')

  const loadEvents = useCallback(async () => {
    setLoading(true)
    try {
      const list = await getAdminEvents()
      setItems(list)
    } catch {
      toast({ title: '조회 실패', description: '이벤트 캠페인 목록을 불러오지 못했습니다.', variant: 'destructive' })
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
    setRewardHoney('1000')
    setTargetHoney('2000')
    setInviteRequiredCount('2')
    setDealPriceKrw('100')
    setLinkedProductId('')
    setPrizeName('교촌치킨 허니콤보 + 콜라 1.25L')
    setWinnerCount('3')
    setBonusMin('5')
    setBonusMax('50')
    setTargetUrl('')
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
    setRewardHoney(String(cfg.rewardHoney ?? 1000))
    setTargetHoney(String(cfg.targetHoney ?? 2000))
    setInviteRequiredCount(String(cfg.inviteRequiredCount ?? 2))
    setDealPriceKrw(String(cfg.dealPriceKrw ?? 100))
    setLinkedProductId(String(cfg.linkedProductId ?? ''))
    setPrizeName(String(cfg.prizeName ?? '교촌치킨 허니콤보 + 콜라 1.25L'))
    setWinnerCount(String(cfg.winnerCount ?? 3))
    setBonusMin(String(cfg.bonusMin ?? 5))
    setBonusMax(String(cfg.bonusMax ?? 50))
    setTargetUrl(String(cfg.targetUrl ?? ''))
    setDialogOpen(true)
  }

  const buildConfigJson = (): Record<string, any> => {
    if (engineType === 'WELCOME_SPIN') {
      return { rewardHoney: Number(rewardHoney || 1000), targetHoney: Number(targetHoney || 2000) }
    }
    if (engineType === 'PARTY_GROUP_BUY') {
      return {
        inviteRequiredCount: Number(inviteRequiredCount || 2),
        dealPriceKrw: Number(dealPriceKrw || 100),
        linkedProductId: linkedProductId.trim(),
        targetTab: 'B2C_GROUP',
      }
    }
    if (engineType === 'RAFFLE_CAPSULE') {
      return {
        prizeName: prizeName.trim(),
        winnerCount: Number(winnerCount || 3),
        bonusMin: Number(bonusMin || 5),
        bonusMax: Number(bonusMax || 50),
      }
    }
    return { targetUrl: targetUrl.trim() }
  }

  const handleSave = async () => {
    if (!title.trim() || !subtitle.trim()) {
      toast({ title: '입력 오류', description: '이벤트명과 한 줄 요약을 입력해주세요.', variant: 'destructive' })
      return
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
                  <TableCell colSpan={7} className="text-center py-10 text-xs text-slate-400">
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
        <DialogContent className="max-w-xl bg-white border-slate-200 max-h-[90vh] overflow-y-auto">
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">배너 이미지 URL (선택)</Label>
                <Input
                  value={bannerImageUrl}
                  onChange={(e) => setBannerImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">테마 포인트 컬러</Label>
                <Input
                  value={themeColor}
                  onChange={(e) => setThemeColor(e.target.value)}
                  placeholder="#FF3B6B"
                  className="h-9 text-xs"
                />
              </div>
            </div>

            {/* Engine-specific Config */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-3">
              <div className="text-xs font-bold text-slate-900">엔진별 세부 설정 ({ENGINE_LABELS[engineType]})</div>

              {engineType === 'WELCOME_SPIN' && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">룰렛 지급액 (무료 꿀떡)</Label>
                    <Input type="number" value={rewardHoney} onChange={(e) => setRewardHoney(e.target.value)} className="h-8 bg-white text-xs" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">달성 목표치 (무료 꿀떡)</Label>
                    <Input type="number" value={targetHoney} onChange={(e) => setTargetHoney(e.target.value)} className="h-8 bg-white text-xs" />
                  </div>
                </div>
              )}

              {engineType === 'PARTY_GROUP_BUY' && (
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">필요 초대 인원 (명)</Label>
                    <Input type="number" value={inviteRequiredCount} onChange={(e) => setInviteRequiredCount(e.target.value)} className="h-8 bg-white text-xs" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">특가 금액 (원)</Label>
                    <Input type="number" value={dealPriceKrw} onChange={(e) => setDealPriceKrw(e.target.value)} className="h-8 bg-white text-xs" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">연결 상품 ID (선택)</Label>
                    <Input value={linkedProductId} onChange={(e) => setLinkedProductId(e.target.value)} className="h-8 bg-white text-xs" />
                  </div>
                </div>
              )}

              {engineType === 'RAFFLE_CAPSULE' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="space-y-1 col-span-2">
                    <Label className="text-xs">주간 경품명</Label>
                    <Input value={prizeName} onChange={(e) => setPrizeName(e.target.value)} className="h-8 bg-white text-xs" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">당첨자 수</Label>
                    <Input type="number" value={winnerCount} onChange={(e) => setWinnerCount(e.target.value)} className="h-8 bg-white text-xs" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">캡슐 최소/최대</Label>
                    <div className="flex gap-1">
                      <Input type="number" value={bonusMin} onChange={(e) => setBonusMin(e.target.value)} className="h-8 bg-white text-xs" />
                      <Input type="number" value={bonusMax} onChange={(e) => setBonusMax(e.target.value)} className="h-8 bg-white text-xs" />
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
    </div>
  )
}
