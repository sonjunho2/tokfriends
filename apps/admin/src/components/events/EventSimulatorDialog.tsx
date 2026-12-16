'use client'

import React from 'react'
import { ExternalLink, Loader2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  drawAdminRaffleNow,
  simulateAdminEvent,
  type EventCampaignItem,
} from '@/lib/api'

interface EventSimulatorDialogProps {
  simTarget: EventCampaignItem | null
  setSimTarget: (target: EventCampaignItem | null) => void
  simRunning: boolean
  setSimRunning: (running: boolean) => void
  simResult: any
  setSimResult: (result: any) => void
  simProductId: string
  setSimProductId: (id: string) => void
  partyPool: any[]
  engineLabels: Record<string, string>
  toast: (opts: { title: string; description?: string; variant?: 'default' | 'destructive' }) => void
}

export function EventSimulatorDialog({
  simTarget,
  setSimTarget,
  simRunning,
  setSimRunning,
  simResult,
  setSimResult,
  simProductId,
  setSimProductId,
  partyPool,
  engineLabels,
  toast,
}: EventSimulatorDialogProps) {
  return (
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
                    {engineLabels[simTarget.engineType]}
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
  )
}
