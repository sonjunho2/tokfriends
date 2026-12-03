'use client'

import { Badge } from '@/components/ui/badge'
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
import { BannerImageUploader } from '@/components/BannerImageUploader'
import type { RouletteSlotConfig } from '@/lib/api'

const DEFAULT_SLOT_COLORS = [
  '#FF3B6B',
  '#F1F5F9',
  '#FFF0F5',
  '#FFFFFF',
  '#F8FAFC',
  '#FFE4E6',
  '#E2E8F0',
  '#FECDD3',
]

export function createDefaultSlots(count: number, spinPercent = 50): RouletteSlotConfig[] {
  return Array.from({ length: count }, (_, idx) => {
    const isLose = idx % 3 === 1
    return {
      index: idx,
      label: isLose ? '꽝' : idx === 0 ? `+${spinPercent}%` : `${(idx + 1) * 10}%`,
      slotType: isLose ? 'LOSE' : 'REWARD',
      valuePercent: isLose ? 0 : idx === 0 ? spinPercent : 15,
      valuePoint: isLose ? 0 : idx === 2 ? 100 : 0,
      probability: Math.floor(100 / count) + (idx === 0 ? 100 - Math.floor(100 / count) * count : 0),
      dailyWinLimit: null,
      iconType: isLose ? 'LOSE_BADGE' : idx === 2 ? 'COIN' : 'GIFT',
      customImageUrl: '',
      bgColor: DEFAULT_SLOT_COLORS[idx % DEFAULT_SLOT_COLORS.length],
    }
  })
}

interface RouletteConfigBuilderProps {
  rouletteMode: 'PROBABILITY' | 'SEQUENCE'
  onChangeMode: (m: 'PROBABILITY' | 'SEQUENCE') => void
  rouletteSlots: RouletteSlotConfig[]
  onChangeSlots: (slots: RouletteSlotConfig[]) => void
  rouletteSequence: number[]
  onChangeSequence: (seq: number[]) => void
  maxSpinsPerUser: number
  onChangeMaxSpinsPerUser: (n: number) => void
  enableAdSpin: boolean
  onChangeEnableAdSpin: (v: boolean) => void
  adSpinsPerAdView: number
  onChangeAdSpinsPerAdView: (n: number) => void
  maxAdSpinsPerDay: number
  onChangeMaxAdSpinsPerDay: (n: number) => void
}

export function RouletteConfigBuilder({
  rouletteMode,
  onChangeMode,
  rouletteSlots,
  onChangeSlots,
  rouletteSequence,
  onChangeSequence,
  maxSpinsPerUser,
  onChangeMaxSpinsPerUser,
  enableAdSpin,
  onChangeEnableAdSpin,
  adSpinsPerAdView,
  onChangeAdSpinsPerAdView,
  maxAdSpinsPerDay,
  onChangeMaxAdSpinsPerDay,
}: RouletteConfigBuilderProps) {
  const totalProbability = rouletteSlots.reduce((sum, s) => sum + Number(s.probability || 0), 0)

  const handleResizeSlots = (newCount: number) => {
    if (newCount === rouletteSlots.length) return
    const base = createDefaultSlots(newCount)
    const merged = base.map((def, idx) =>
      rouletteSlots[idx] ? { ...rouletteSlots[idx], index: idx } : def,
    )
    onChangeSlots(merged)
    onChangeSequence(rouletteSequence.map((s) => Math.min(s, newCount - 1)))
  }

  const updateSlot = (idx: number, patch: Partial<RouletteSlotConfig>) => {
    onChangeSlots(
      rouletteSlots.map((slot, i) => (i === idx ? { ...slot, ...patch, index: idx } : slot)),
    )
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
        <span className="text-xs font-bold text-slate-900">원형 다중 부채꼴 룰렛 &amp; 광고 스핀 설정</span>
        {rouletteMode === 'PROBABILITY' && (
          <Badge
            className={
              totalProbability === 100
                ? 'bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                : 'bg-rose-100 text-rose-800 border-rose-200 hover:bg-rose-100'
            }
          >
            확률 합계: {totalProbability}% {totalProbability === 100 ? '(100% 정상)' : '(100% 필수)'}
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">룰렛 칸 수</Label>
          <Select value={String(rouletteSlots.length)} onValueChange={(v) => handleResizeSlots(Number(v))}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="4">4칸</SelectItem>
              <SelectItem value="6">6칸</SelectItem>
              <SelectItem value="8">8칸</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">기본 무료 스핀 횟수 (0~5회)</Label>
          <Input
            type="number"
            min={0}
            max={5}
            value={maxSpinsPerUser}
            onChange={(e) => onChangeMaxSpinsPerUser(Math.max(0, Math.min(5, Number(e.target.value || 0))))}
            className="h-8 text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] font-semibold">결과 결정 방식</Label>
          <Select value={rouletteMode} onValueChange={(v) => onChangeMode(v as 'PROBABILITY' | 'SEQUENCE')}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="PROBABILITY">확률 가중치 추첨</SelectItem>
              <SelectItem value="SEQUENCE">회차별 순서 지정 시나리오</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* 광고 시청 시 스핀 횟수 증가 설정 */}
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-slate-900">보상형 광고 시청 시 스핀 횟수 증가</div>
            <div className="text-[11px] text-slate-500">잔여 스핀이 0회일 때 광고 시청 후 추가 스핀을 부여합니다.</div>
          </div>
          <Switch checked={enableAdSpin} onCheckedChange={onChangeEnableAdSpin} />
        </div>
        {enableAdSpin && (
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="space-y-1">
              <Label className="text-[11px] text-slate-600">광고 1회당 추가 스핀 수</Label>
              <Input
                type="number"
                min={1}
                max={5}
                value={adSpinsPerAdView}
                onChange={(e) => onChangeAdSpinsPerAdView(Math.max(1, Number(e.target.value || 1)))}
                className="h-8 bg-white text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] text-slate-600">일일 최대 광고 스핀 한도(회)</Label>
              <Input
                type="number"
                min={1}
                max={20}
                value={maxAdSpinsPerDay}
                onChange={(e) => onChangeMaxAdSpinsPerDay(Math.max(1, Number(e.target.value || 1)))}
                className="h-8 bg-white text-xs"
              />
            </div>
          </div>
        )}
      </div>

      {/* 회차별 순서 지정 시나리오 UI */}
      {rouletteMode === 'SEQUENCE' && (
        <div className="rounded-lg border border-pink-200 bg-[#FFF0F5]/60 p-3 space-y-2">
          <div className="text-xs font-bold text-slate-900">회차별 지정 당첨 칸 시나리오</div>
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((turnIdx) => (
              <div key={turnIdx} className="space-y-1">
                <Label className="text-[11px] text-slate-600">{turnIdx + 1}회차 당첨 칸</Label>
                <Select
                  value={String(rouletteSequence[turnIdx] ?? 0)}
                  onValueChange={(v) => {
                    const next = [...rouletteSequence]
                    while (next.length < 3) next.push(0)
                    next[turnIdx] = Number(v)
                    onChangeSequence(next)
                  }}
                >
                  <SelectTrigger className="h-8 bg-white text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {rouletteSlots.map((slot, sIdx) => (
                      <SelectItem key={sIdx} value={String(sIdx)}>
                        {sIdx + 1}번 ({slot.label})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 각 칸(1번 ~ N번) 커스터마이징 카드 */}
      <div className="space-y-2.5">
        <div className="text-xs font-bold text-slate-800">룰렛 칸별 세부 디자인 &amp; 보상 설정</div>
        <div className="grid grid-cols-1 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
          {rouletteSlots.map((slot, idx) => (
            <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50/80 p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">
                  {idx + 1}번 칸
                </span>
                <div className="flex items-center gap-2">
                  <Select
                    value={slot.slotType}
                    onValueChange={(v) => updateSlot(idx, { slotType: v as 'REWARD' | 'LOSE' })}
                  >
                    <SelectTrigger className="h-7 w-24 bg-white text-[11px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="REWARD">당첨</SelectItem>
                      <SelectItem value="LOSE">꽝</SelectItem>
                    </SelectContent>
                  </Select>
                  <Input
                    type="color"
                    value={slot.bgColor || '#FF3B6B'}
                    onChange={(e) => updateSlot(idx, { bgColor: e.target.value })}
                    className="h-7 w-9 p-0.5 bg-white cursor-pointer"
                    title="칸 배경색"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-[10px] text-slate-500">표시 문구</Label>
                  <Input
                    value={slot.label}
                    onChange={(e) => updateSlot(idx, { label: e.target.value })}
                    placeholder="예: 50% 충전 / 꽝"
                    className="h-7 bg-white text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px] text-slate-500">게이지 (%)</Label>
                  <Input
                    type="number"
                    disabled={slot.slotType === 'LOSE'}
                    value={slot.valuePercent}
                    onChange={(e) => updateSlot(idx, { valuePercent: Number(e.target.value || 0) })}
                    className="h-7 bg-white text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px] text-slate-500">즉시 꿀떡</Label>
                  <Input
                    type="number"
                    disabled={slot.slotType === 'LOSE'}
                    value={slot.valuePoint}
                    onChange={(e) => updateSlot(idx, { valuePoint: Number(e.target.value || 0) })}
                    className="h-7 bg-white text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px] text-slate-500">확률 (%)</Label>
                  <Input
                    type="number"
                    value={slot.probability}
                    onChange={(e) => updateSlot(idx, { probability: Number(e.target.value || 0) })}
                    className="h-7 bg-white text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-[10px] text-slate-500">일일 최대 당첨 한도 (선택)</Label>
                  <Input
                    type="number"
                    value={slot.dailyWinLimit ?? ''}
                    onChange={(e) =>
                      updateSlot(idx, { dailyWinLimit: e.target.value ? Number(e.target.value) : null })
                    }
                    placeholder="무제한"
                    className="h-7 bg-white text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px] text-slate-500">기본 아이콘</Label>
                  <Select
                    value={slot.iconType || 'NONE'}
                    onValueChange={(v) => updateSlot(idx, { iconType: v as any })}
                  >
                    <SelectTrigger className="h-7 bg-white text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NONE">없음</SelectItem>
                      <SelectItem value="COIN">꿀떡 코인</SelectItem>
                      <SelectItem value="GIFT">선물 아이콘</SelectItem>
                      <SelectItem value="LOSE_BADGE">꽝 배지</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <BannerImageUploader
                value={slot.customImageUrl || ''}
                onChange={(url) => updateSlot(idx, { customImageUrl: url })}
                specPreset="ROULETTE_ICON"
                emptyTitle="룰렛 칸 커스텀 아이콘 업로드 (선택)"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
