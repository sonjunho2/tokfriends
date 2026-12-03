'use client'

import { useEffect, useState } from 'react'
import { Coins, Gift, PlayCircle, Sparkles, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { EventCampaignItem, EventProgressItem, RouletteSlotConfig } from '@/lib/api'

interface RouletteWheelModalProps {
  event: EventCampaignItem | null
  progress: EventProgressItem | null
  onClose: () => void
  onSpin: () => Promise<any>
  onChargeAdSpin: () => Promise<any>
}

function polarToCartesian(cx: number, cy: number, r: number, angleDegClockwiseFromTop: number) {
  const rad = ((angleDegClockwiseFromTop - 90) * Math.PI) / 180
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  }
}

function describeSectorPath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle)
  const end = polarToCartesian(cx, cy, r, startAngle)
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1'
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y} Z`
}

function isDarkHex(hex: string) {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return false
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  return (r * 299 + g * 587 + b * 114) / 1000 < 145
}

export function RouletteWheelModal({
  event,
  progress,
  onClose,
  onSpin,
  onChargeAdSpin,
}: RouletteWheelModalProps) {
  const [spinning, setSpinning] = useState(false)
  const [charging, setCharging] = useState(false)
  const [wheelDeg, setWheelDeg] = useState(0)
  const [wonSlotIndex, setWonSlotIndex] = useState<number | null>(null)
  const [resultInfo, setResultInfo] = useState<{ message: string; isLose: boolean } | null>(null)

  useEffect(() => {
    if (event) {
      setWonSlotIndex(null)
      setResultInfo(null)
    }
  }, [event])

  if (!event) return null

  const slots: RouletteSlotConfig[] =
    progress?.rouletteSlots && progress.rouletteSlots.length >= 4
      ? progress.rouletteSlots
      : [
          { index: 0, label: '+50%', slotType: 'REWARD', valuePercent: 50, valuePoint: 0, probability: 25, bgColor: '#FF3B6B', iconType: 'GIFT' },
          { index: 1, label: '꽝', slotType: 'LOSE', valuePercent: 0, valuePoint: 0, probability: 25, bgColor: '#F1F5F9', iconType: 'LOSE_BADGE' },
          { index: 2, label: '100 꿀떡', slotType: 'REWARD', valuePercent: 15, valuePoint: 100, probability: 25, bgColor: '#FFF0F5', iconType: 'COIN' },
          { index: 3, label: '+20%', slotType: 'REWARD', valuePercent: 20, valuePoint: 0, probability: 25, bgColor: '#FFFFFF', iconType: 'GIFT' },
        ]

  const n = slots.length
  const sectorAngle = 360 / n
  const remainingSpins = progress?.remainingSpins ?? 1
  const canChargeAdSpin = Boolean(progress?.canChargeAdSpin)
  const remainingAdChargesToday = progress?.remainingAdChargesToday ?? 0
  const adSpinsPerAdView = progress?.adSpinsPerAdView ?? 1

  const handleTriggerSpin = async () => {
    if (spinning || remainingSpins <= 0) return
    setSpinning(true)
    setResultInfo(null)
    setWonSlotIndex(null)
    try {
      const res = await onSpin()
      const idx = Math.max(0, Math.min(n - 1, Number(res?.wonSlotIndex ?? 0)))
      const centerDeg = (idx + 0.5) * sectorAngle
      const targetMod = (360 - centerDeg) % 360
      const currentMod = ((wheelDeg % 360) + 360) % 360
      const deltaMod = (targetMod - currentMod + 360) % 360
      const nextDeg = wheelDeg + 360 * 5 + deltaMod
      setWheelDeg(nextDeg)

      setTimeout(() => {
        setWonSlotIndex(idx)
        setResultInfo({
          message: res?.message || '룰렛 추첨이 완료되었습니다.',
          isLose: Boolean(res?.isLose),
        })
        setSpinning(false)
      }, 3900)
    } catch {
      setSpinning(false)
    }
  }

  const handleChargeAd = async () => {
    if (charging || spinning) return
    setCharging(true)
    try {
      await onChargeAdSpin()
    } finally {
      setCharging(false)
    }
  }

  return (
    <Dialog open={Boolean(event)} onOpenChange={() => !spinning && onClose()}>
      <DialogContent className="max-w-md bg-white border-slate-200 text-center p-5 sm:p-6">
        <DialogHeader>
          <DialogTitle className="text-base font-extrabold text-slate-900 text-center">
            {event.title}
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col items-center space-y-5 pt-2">
          {/* Wheel Container with 12 o'clock Fixed Pointer */}
          <div className="relative w-[300px] h-[300px] sm:w-[320px] sm:h-[320px] flex items-center justify-center">
            {/* Fixed 12 o'clock Pin */}
            <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center">
              <div className="w-0 h-0 border-l-[12px] border-r-[12px] border-t-[22px] border-l-transparent border-r-transparent border-t-[#FF3B6B] drop-shadow" />
            </div>

            {/* Outer Rim */}
            <div className="w-full h-full rounded-full p-2.5 bg-slate-900 border-4 border-slate-800 shadow-lg">
              <div
                className="w-full h-full rounded-full overflow-hidden relative"
                style={{
                  transform: `rotate(${wheelDeg}deg)`,
                  transition: spinning ? 'transform 3.8s cubic-bezier(0.12, 0.85, 0.18, 1)' : 'none',
                }}
              >
                <svg viewBox="0 0 300 300" className="w-full h-full">
                  {slots.map((slot, idx) => {
                    const start = idx * sectorAngle
                    const end = (idx + 1) * sectorAngle
                    const mid = start + sectorAngle / 2
                    const bg = slot.bgColor || (idx % 2 === 0 ? '#FF3B6B' : '#F8FAFC')
                    const dark = isDarkHex(bg)
                    const isWon = wonSlotIndex === idx
                    const textPos = polarToCartesian(150, 150, 96, mid)

                    return (
                      <g key={idx}>
                        <path
                          d={describeSectorPath(150, 150, 148, start, end)}
                          fill={bg}
                          stroke={isWon ? '#0F172A' : '#E2E8F0'}
                          strokeWidth={isWon ? 3.5 : 1.2}
                        />
                        <g transform={`translate(${textPos.x}, ${textPos.y}) rotate(${mid})`}>
                          {slot.customImageUrl ? (
                            <image
                              href={slot.customImageUrl}
                              x={-14}
                              y={-28}
                              width={28}
                              height={28}
                              preserveAspectRatio="xMidYMid slice"
                            />
                          ) : null}
                          <text
                            x={0}
                            y={slot.customImageUrl ? 12 : 4}
                            textAnchor="middle"
                            fill={dark ? '#FFFFFF' : '#0F172A'}
                            fontSize={n >= 8 ? 11 : 12.5}
                            fontWeight="800"
                          >
                            {slot.label.length > 8 ? `${slot.label.slice(0, 7)}…` : slot.label}
                          </text>
                        </g>
                      </g>
                    )
                  })}
                </svg>

                {/* Center MOCCO Hub */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full bg-white border-4 border-slate-900 shadow flex flex-col items-center justify-center">
                  <Sparkles className="w-4 h-4 text-[#FF3B6B]" />
                  <span className="text-[10px] font-black tracking-tight text-slate-900">MOCCO</span>
                </div>
              </div>
            </div>
          </div>

          {/* Result Banner */}
          {resultInfo && (
            <div
              className={`w-full rounded-xl border p-3 text-xs font-bold flex items-center justify-center gap-2 ${
                resultInfo.isLose
                  ? 'border-slate-200 bg-slate-100 text-slate-700'
                  : 'border-pink-200 bg-[#FFF0F5] text-[#E02956]'
              }`}
            >
              {resultInfo.isLose ? (
                <XCircle className="w-4 h-4 text-slate-500 shrink-0" />
              ) : (
                <Gift className="w-4 h-4 text-[#FF3B6B] shrink-0" />
              )}
              <span>{resultInfo.message}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="w-full space-y-2">
            {remainingSpins > 0 ? (
              <Button
                onClick={() => void handleTriggerSpin()}
                disabled={spinning}
                className="w-full h-11 bg-[#FF3B6B] hover:bg-[#E02956] text-white font-extrabold text-sm"
              >
                <Coins className="w-4 h-4 mr-1.5" />
                {spinning ? '행운의 룰렛 회전 중...' : `룰렛 돌리기 (남은 기회 ${remainingSpins}회)`}
              </Button>
            ) : canChargeAdSpin ? (
              <Button
                onClick={() => void handleChargeAd()}
                disabled={charging || spinning}
                className="w-full h-11 bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs sm:text-sm"
              >
                <PlayCircle className="w-4 h-4 mr-1.5 text-[#FF3B6B]" />
                {charging
                  ? '광고 시청 확인 중...'
                  : `광고 보고 스핀 +${adSpinsPerAdView}회 충전하기 (오늘 ${remainingAdChargesToday}회 남음)`}
              </Button>
            ) : null}

            {resultInfo && (
              <Button
                variant="outline"
                onClick={onClose}
                className="w-full h-10 border-slate-200 font-bold text-slate-800"
              >
                확인
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
