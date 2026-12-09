'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Coins, Crown, Gift, PlayCircle, Sparkles, X, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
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

interface ConfettiParticle {
  id: number
  tx: number
  ty: number
  rot: number
  color: string
  size: number
  delay: number
  isCircle: boolean
}

const CONFETTI_COLORS = ['#FF3B6B', '#FBBF24', '#38BDF8', '#34D399', '#A78BFA', '#FFFFFF', '#FB7185']
const BULB_COUNT = 20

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
  const [bulbTick, setBulbTick] = useState(0)
  const [tickerAngle, setTickerAngle] = useState(0)
  const [showConfetti, setShowConfetti] = useState(false)
  const [shakeLose, setShakeLose] = useState(false)
  const tickerTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const confettiParticles = useMemo<ConfettiParticle[]>(() => {
    return Array.from({ length: 54 }, (_, i) => {
      const angle = (i / 54) * Math.PI * 2 + (i % 3) * 0.2
      const dist = 120 + ((i * 37) % 170)
      return {
        id: i,
        tx: Math.round(Math.cos(angle) * dist),
        ty: Math.round(Math.sin(angle) * dist - 30),
        rot: ((i * 73) % 720) - 360,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        size: 6 + (i % 6),
        delay: (i % 8) * 20,
        isCircle: i % 4 === 0,
      }
    })
  }, [])

  useEffect(() => {
    if (event) {
      setWonSlotIndex(null)
      setResultInfo(null)
      setShowConfetti(false)
      setShakeLose(false)
    }
  }, [event])

  // Arcade LED bulb animation
  useEffect(() => {
    if (!event) return
    const speed = spinning ? 95 : resultInfo && !resultInfo.isLose ? 120 : 520
    const id = setInterval(() => {
      setBulbTick((prev) => (prev + 1) % BULB_COUNT)
    }, speed)
    return () => clearInterval(id)
  }, [event, spinning, resultInfo])

  useEffect(() => {
    return () => {
      if (tickerTimerRef.current) clearInterval(tickerTimerRef.current)
    }
  }, [])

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

  const startTickerFlapper = () => {
    if (tickerTimerRef.current) clearInterval(tickerTimerRef.current)
    let elapsed = 0
    tickerTimerRef.current = setInterval(() => {
      elapsed += 120
      if (elapsed > 3650) {
        setTickerAngle(0)
        if (tickerTimerRef.current) clearInterval(tickerTimerRef.current)
        return
      }
      setTickerAngle(-26)
      setTimeout(() => setTickerAngle(0), 65)
    }, 135)
  }

  const handleTriggerSpin = async () => {
    if (spinning || remainingSpins <= 0) return
    setSpinning(true)
    setResultInfo(null)
    setWonSlotIndex(null)
    setShowConfetti(false)
    setShakeLose(false)
    try {
      const res = await onSpin()
      const idx = Math.max(0, Math.min(n - 1, Number(res?.wonSlotIndex ?? 0)))
      const centerDeg = (idx + 0.5) * sectorAngle
      const targetMod = (360 - centerDeg) % 360
      const currentMod = ((wheelDeg % 360) + 360) % 360
      const deltaMod = (targetMod - currentMod + 360) % 360
      const nextDeg = wheelDeg + 360 * 6 + deltaMod
      setWheelDeg(nextDeg)
      startTickerFlapper()

      setTimeout(() => {
        if (tickerTimerRef.current) clearInterval(tickerTimerRef.current)
        setTickerAngle(0)
        setWonSlotIndex(idx)
        const lose = Boolean(res?.isLose)
        setResultInfo({
          message: res?.message || '룰렛 추첨이 완료되었습니다.',
          isLose: lose,
        })
        if (lose) {
          setShakeLose(true)
          setTimeout(() => setShakeLose(false), 600)
        } else {
          setShowConfetti(true)
        }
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
      <DialogContent className="w-[95vw] max-w-[500px] border-slate-800 bg-[#0B1120] text-white p-5 sm:p-7 overflow-hidden shadow-2xl">
        <style jsx>{`
          @keyframes moccoPulse {
            0%, 100% { transform: translate(-50%, -50%) scale(1); }
            50% { transform: translate(-50%, -50%) scale(1.07); }
          }
          @keyframes moccoBounceIn {
            0% { transform: scale(0.55); opacity: 0; }
            65% { transform: scale(1.08); opacity: 1; }
            100% { transform: scale(1); opacity: 1; }
          }
          @keyframes moccoShake {
            0%, 100% { transform: translateX(0); }
            20% { transform: translateX(-8px); }
            40% { transform: translateX(8px); }
            60% { transform: translateX(-5px); }
            80% { transform: translateX(5px); }
          }
          @keyframes moccoConfettiBurst {
            0% { transform: translate(0, 0) rotate(0deg) scale(0.4); opacity: 1; }
            75% { opacity: 1; }
            100% { transform: translate(var(--tx), var(--ty)) rotate(var(--rot)) scale(1); opacity: 0; }
          }
        `}</style>

        {/* Radial Spotlight Ambient Glow */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: 'radial-gradient(circle at 50% 42%, rgba(255, 59, 107, 0.24), transparent 62%)',
          }}
        />

        {!spinning && (
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="absolute right-4 top-4 z-30 rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        {/* Top Crown Ribbon Header */}
        <div className="relative z-10 flex flex-col items-center text-center space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-1 text-[11px] font-extrabold text-amber-300 tracking-wide">
            <Crown className="w-3.5 h-3.5 text-amber-300" />
            MOCCO LUCKY ROULETTE
          </div>
          <DialogTitle className="text-lg sm:text-xl font-black text-white tracking-tight">
            {event.title}
          </DialogTitle>
        </div>

        {/* Large Roulette Stage */}
        <div className="relative z-10 flex flex-col items-center space-y-5 pt-2">
          <div
            className="relative w-[340px] h-[340px] sm:w-[400px] sm:h-[400px] flex items-center justify-center"
            style={shakeLose ? { animation: 'moccoShake 0.48s ease-in-out' } : undefined}
          >
            {/* Fixed 12 o'clock Metallic Flapper Pointer */}
            <div
              className="absolute -top-3.5 left-1/2 -translate-x-1/2 z-30 origin-top transition-transform duration-75"
              style={{ transform: `translateX(-50%) rotate(${tickerAngle}deg)` }}
            >
              <svg width="36" height="44" viewBox="0 0 36 44" className="drop-shadow-[0_4px_10px_rgba(255,59,107,0.65)]">
                <defs>
                  <linearGradient id="pinGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FF3B6B" />
                    <stop offset="60%" stopColor="#E11D48" />
                    <stop offset="100%" stopColor="#FBBF24" />
                  </linearGradient>
                </defs>
                <path d="M18 42 L4 12 A14 14 0 1 1 32 12 Z" fill="url(#pinGrad)" stroke="#FFFFFF" strokeWidth="2.5" />
                <circle cx="18" cy="14" r="4.5" fill="#FFFFFF" />
              </svg>
            </div>

            {/* 3D Metallic & Coral-Gold Outer Bezel + Arcade LED Bulbs */}
            <div
              className="w-full h-full rounded-full p-5 sm:p-6 relative shadow-[0_18px_50px_rgba(0,0,0,0.65)] border-2 border-amber-400/50"
              style={{
                background: 'linear-gradient(145deg, #334155 0%, #0F172A 55%, #1E293B 100%)',
              }}
            >
              {/* 20 Arcade Bulbs */}
              {Array.from({ length: BULB_COUNT }, (_, i) => {
                const rad = ((i / BULB_COUNT) * 360 - 90) * (Math.PI / 180)
                const leftPct = 50 + 47.2 * Math.cos(rad)
                const topPct = 50 + 47.2 * Math.sin(rad)
                const isLit = spinning
                  ? (i - bulbTick + BULB_COUNT) % 4 === 0
                  : resultInfo && !resultInfo.isLose
                  ? bulbTick % 2 === 0 || i % 2 === 0
                  : i % 2 === bulbTick % 2
                return (
                  <span
                    key={i}
                    className="absolute w-2.5 h-2.5 rounded-full -translate-x-1/2 -translate-y-1/2 transition-all duration-100"
                    style={{
                      left: `${leftPct}%`,
                      top: `${topPct}%`,
                      backgroundColor: isLit ? (i % 2 === 0 ? '#FDE047' : '#FF3B6B') : '#334155',
                      boxShadow: isLit
                        ? i % 2 === 0
                          ? '0 0 8px 2px rgba(253, 224, 71, 0.85)'
                          : '0 0 8px 2px rgba(255, 59, 107, 0.85)'
                        : 'none',
                    }}
                  />
                )
              })}

              {/* Inner Rotating Wheel */}
              <div
                className="w-full h-full rounded-full overflow-hidden relative border-4 border-amber-300/80 shadow-inner"
                style={{
                  transform: `rotate(${wheelDeg}deg)`,
                  transition: spinning ? 'transform 3.85s cubic-bezier(0.12, 0.85, 0.16, 1)' : 'none',
                }}
              >
                <svg viewBox="0 0 300 300" className="w-full h-full">
                  <defs>
                    <radialGradient id="wheelDepth" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="rgba(255,255,255,0.22)" />
                      <stop offset="65%" stopColor="rgba(255,255,255,0)" />
                      <stop offset="100%" stopColor="rgba(15,23,42,0.28)" />
                    </radialGradient>
                  </defs>
                  {slots.map((slot, idx) => {
                    const start = idx * sectorAngle
                    const end = (idx + 1) * sectorAngle
                    const mid = start + sectorAngle / 2
                    const bg = slot.bgColor || (idx % 2 === 0 ? '#FF3B6B' : '#F8FAFC')
                    const dark = isDarkHex(bg)
                    const isWon = wonSlotIndex === idx
                    const textPos = polarToCartesian(150, 150, 94, mid)

                    return (
                      <g key={idx}>
                        <path
                          d={describeSectorPath(150, 150, 150, start, end)}
                          fill={bg}
                          stroke={isWon ? '#FBBF24' : 'rgba(255,255,255,0.75)'}
                          strokeWidth={isWon ? 4 : 1.5}
                        />
                        {isWon && !resultInfo?.isLose && (
                          <path
                            d={describeSectorPath(150, 150, 150, start, end)}
                            fill="rgba(253, 224, 71, 0.25)"
                          />
                        )}
                        <g transform={`translate(${textPos.x}, ${textPos.y}) rotate(${mid})`}>
                          {slot.customImageUrl ? (
                            <image
                              href={slot.customImageUrl}
                              x={-17}
                              y={-34}
                              width={34}
                              height={34}
                              preserveAspectRatio="xMidYMid slice"
                            />
                          ) : null}
                          <text
                            x={0}
                            y={slot.customImageUrl ? 15 : 5}
                            textAnchor="middle"
                            fill={dark ? '#FFFFFF' : '#0F172A'}
                            fontSize={n >= 8 ? 11.5 : 13.5}
                            fontWeight="900"
                          >
                            {slot.label.length > 8 ? `${slot.label.slice(0, 7)}…` : slot.label}
                          </text>
                        </g>
                      </g>
                    )
                  })}
                  <circle cx="150" cy="150" r="150" fill="url(#wheelDepth)" pointerEvents="none" />
                </svg>

                {/* Center 3D Dome SPIN Button */}
                <button
                  type="button"
                  disabled={spinning || remainingSpins <= 0}
                  onClick={() => void handleTriggerSpin()}
                  className="absolute top-1/2 left-1/2 w-[74px] h-[74px] rounded-full border-4 border-amber-300 shadow-[0_6px_20px_rgba(0,0,0,0.45)] flex flex-col items-center justify-center z-20 disabled:opacity-90"
                  style={{
                    background: 'linear-gradient(145deg, #FF3B6B 0%, #BE123C 100%)',
                    transform: 'translate(-50%, -50%)',
                    animation: remainingSpins > 0 && !spinning ? 'moccoPulse 1.5s ease-in-out infinite' : 'none',
                  }}
                >
                  <Sparkles className="w-4 h-4 text-amber-200 mb-0.5" />
                  <span className="text-[11px] font-black tracking-wider text-white">
                    {spinning ? 'SPIN' : '돌리기'}
                  </span>
                </button>
              </div>
            </div>

            {/* Confetti Particle Explosion */}
            {showConfetti && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-40 overflow-visible">
                {confettiParticles.map((p) => (
                  <span
                    key={p.id}
                    style={
                      {
                        position: 'absolute',
                        width: `${p.size}px`,
                        height: p.isCircle ? `${p.size}px` : `${Math.round(p.size * 1.5)}px`,
                        borderRadius: p.isCircle ? '9999px' : '2px',
                        backgroundColor: p.color,
                        '--tx': `${p.tx}px`,
                        '--ty': `${p.ty}px`,
                        '--rot': `${p.rot}deg`,
                        animation: `moccoConfettiBurst 1.35s cubic-bezier(0.16, 1, 0.3, 1) ${p.delay}ms forwards`,
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>
            )}
          </div>

          {/* Result Banner with Bounce */}
          {resultInfo && (
            <div
              className={`w-full rounded-xl border p-3.5 text-sm font-extrabold flex items-center justify-center gap-2 ${
                resultInfo.isLose
                  ? 'border-slate-700 bg-slate-800/90 text-slate-200'
                  : 'border-amber-300/60 bg-gradient-to-r from-[#FF3B6B]/25 via-amber-400/20 to-[#FF3B6B]/25 text-amber-200'
              }`}
              style={{ animation: 'moccoBounceIn 0.45s cubic-bezier(0.34, 1.56, 0.64, 1)' }}
            >
              {resultInfo.isLose ? (
                <XCircle className="w-5 h-5 text-slate-400 shrink-0" />
              ) : (
                <Gift className="w-5 h-5 text-amber-300 shrink-0" />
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
                className="w-full h-12 bg-[#FF3B6B] hover:bg-[#E02956] text-white font-extrabold text-sm shadow-lg shadow-[#FF3B6B]/30"
              >
                <Coins className="w-4 h-4 mr-1.5" />
                {spinning ? '행운의 룰렛 회전 중...' : `룰렛 돌리기 (남은 기회 ${remainingSpins}회)`}
              </Button>
            ) : canChargeAdSpin ? (
              <Button
                onClick={() => void handleChargeAd()}
                disabled={charging || spinning}
                className="w-full h-12 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-extrabold text-xs sm:text-sm"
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
                className="w-full h-11 border-slate-700 bg-slate-900 hover:bg-slate-800 font-bold text-white"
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
