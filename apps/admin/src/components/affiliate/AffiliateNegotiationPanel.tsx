'use client'

import React, { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCcw,
  Store,
  User,
  XCircle,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useToast } from '@/components/ui/use-toast'
import {
  acceptAffiliateProposal,
  counterAffiliateProposal,
  getAffiliateProposals,
  rejectAffiliateProposal,
  type AffiliateProposalItem,
} from '@/lib/api'

interface AffiliateNegotiationPanelProps {
  scope: 'HQ' | 'SELLER' | 'STREAMER' | 'ALL'
  actorRole: 'PARTNER' | 'STREAMER'
  streamerId?: string
  sellerId?: string
  title?: string
  description?: string
  onAccepted?: () => void
}

const STATUS_BADGE: Record<string, { label: string; className: string }> = {
  PENDING: { label: '검토 대기', className: 'bg-amber-100 text-amber-800 border-amber-200' },
  COUNTER_OFFERED: { label: '커미션 역제안 중', className: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
  ACCEPTED: { label: '최종 합의 완료', className: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  REJECTED: { label: '거절됨', className: 'bg-slate-100 text-slate-600 border-slate-200' },
  EXPIRED: { label: '만료됨', className: 'bg-slate-100 text-slate-500 border-slate-200' },
}

export function AffiliateNegotiationPanel({
  scope,
  actorRole,
  streamerId,
  sellerId,
  title = '제휴 제안 & 커미션 협상함',
  description = '신청·섭외된 제휴 안건을 검토하고 커미션 재제안(최대 3회) 또는 최종 합의 수락을 진행합니다.',
  onAccepted,
}: AffiliateNegotiationPanelProps) {
  const { toast } = useToast()
  const [proposals, setProposals] = useState<AffiliateProposalItem[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [counterDrafts, setCounterDrafts] = useState<Record<string, { rate: number; note: string }>>({})
  const [openCounterId, setOpenCounterId] = useState<string | null>(null)

  const loadProposals = useCallback(async () => {
    setLoading(true)
    try {
      const list = await getAffiliateProposals({ scope, streamerId, sellerId })
      setProposals(list)
    } catch {
      setProposals([])
    } finally {
      setLoading(false)
    }
  }, [scope, streamerId, sellerId])

  useEffect(() => {
    void loadProposals()
  }, [loadProposals])

  const handleAccept = async (p: AffiliateProposalItem) => {
    setBusyId(p.id)
    try {
      await acceptAffiliateProposal(p.id, { actorRole })
      toast({
        title: '제휴 합의 완료',
        description: `${p.product?.title || '상품'} 커미션 ${p.proposedCommissionRate}%로 최종 확정되었습니다.`,
      })
      await loadProposals()
      onAccepted?.()
    } catch (err: any) {
      toast({
        title: '합의 처리 실패',
        description: err?.response?.data?.message || '처리 중 오류가 발생했습니다.',
        variant: 'destructive',
      })
    } finally {
      setBusyId(null)
    }
  }

  const handleReject = async (p: AffiliateProposalItem) => {
    setBusyId(p.id)
    try {
      await rejectAffiliateProposal(p.id, { actorRole })
      toast({ title: '제휴 제안 거절 완료' })
      await loadProposals()
    } catch (err: any) {
      toast({
        title: '거절 처리 실패',
        description: err?.response?.data?.message || '처리 중 오류가 발생했습니다.',
        variant: 'destructive',
      })
    } finally {
      setBusyId(null)
    }
  }

  const handleCounter = async (p: AffiliateProposalItem) => {
    const draft = counterDrafts[p.id] || { rate: p.proposedCommissionRate, note: '' }
    setBusyId(p.id)
    try {
      await counterAffiliateProposal(p.id, {
        proposedCommissionRate: Number(draft.rate),
        note: draft.note.trim() || `커미션 ${draft.rate}%로 역제안합니다.`,
        actorRole,
      })
      toast({
        title: '커미션 역제안 전송 완료',
        description: `커미션 ${draft.rate}% 조건으로 재제안을 보냈습니다.`,
      })
      setOpenCounterId(null)
      await loadProposals()
    } catch (err: any) {
      toast({
        title: '역제안 실패',
        description: err?.response?.data?.message || '역제안 중 오류가 발생했습니다.',
        variant: 'destructive',
      })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Card className="border-slate-200 shadow-2xs">
      <CardHeader className="pb-3 border-b flex flex-row items-center justify-between gap-2">
        <div>
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-[#FF3B6B]" />
            {title}
          </CardTitle>
          <CardDescription className="text-xs mt-0.5">{description}</CardDescription>
        </div>
        <Button size="sm" variant="outline" onClick={() => void loadProposals()} disabled={loading} className="h-8 text-xs">
          <RefreshCcw className={`w-3.5 h-3.5 mr-1 ${loading ? 'animate-spin' : ''}`} />
          새로고침
        </Button>
      </CardHeader>

      <CardContent className="pt-4">
        {loading ? (
          <div className="py-10 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> 협상 내역을 불러오는 중입니다...
          </div>
        ) : proposals.length === 0 ? (
          <div className="py-10 text-center text-xs text-muted-foreground border-2 border-dashed rounded-xl">
            진행 중이거나 접수된 제휴 제안 내역이 없습니다.
          </div>
        ) : (
          <div className="space-y-3">
            {proposals.map((p) => {
              const badge = STATUS_BADGE[p.status] || STATUS_BADGE.PENDING
              const isActionable = p.status === 'PENDING' || p.status === 'COUNTER_OFFERED'
              const isMyTurn = isActionable && p.currentTurn === actorRole
              const draft = counterDrafts[p.id] || {
                rate: p.proposedCommissionRate,
                note: '',
              }

              // 순마진 계산 (파트너/본사 관점)
              const price = p.specialPrice && p.specialPrice > 0 ? p.specialPrice : (p.product?.price || 0)
              const supply = p.product?.supplyPrice || Math.round(price * 0.6)
              const pgFee = Math.round(price * 0.035)
              const commFee = Math.round((price * Number(draft.rate || 0)) / 100)
              const netMargin = price - supply - pgFee - commFee

              return (
                <div key={p.id} className="rounded-xl border border-slate-200 p-4 space-y-3 bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className={`text-[11px] font-bold ${badge.className}`}>
                        {badge.label}
                      </Badge>
                      <Badge variant="outline" className="text-[11px]">
                        {p.ownerType === 'HQ' ? '모꼬 공식(본사)' : p.product?.sellerName || '입점사'}
                      </Badge>
                      <span className="text-[11px] text-slate-500">
                        {p.initiator === 'STREAMER' ? '스트리머 신청' : '파트너 섭외'} · 협상 {p.negotiationCount}/3회
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(p.updatedAt).toLocaleString('ko-KR')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                    {/* 상품 요약 */}
                    <div className="md:col-span-5 flex items-center gap-3">
                      <div className="w-12 h-12 rounded-lg bg-slate-100 border overflow-hidden shrink-0 flex items-center justify-center">
                        {p.product?.thumbnailUrl ? (
                          <img src={p.product.thumbnailUrl} alt={p.product.title} className="w-full h-full object-cover" />
                        ) : (
                          <Store className="w-5 h-5 text-slate-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">{p.product?.title || p.productId}</div>
                        <div className="text-[11px] text-slate-500">
                          판매가 ₩{(p.product?.price || 0).toLocaleString()} · 공급원가 ₩{(p.product?.supplyPrice || 0).toLocaleString()}
                        </div>
                        <div className="text-[11px] font-semibold text-[#FF3B6B]">
                          제안 커미션: {p.proposedCommissionRate}% (예상 ₩{Math.round(((p.product?.price || 0) * p.proposedCommissionRate) / 100).toLocaleString()})
                        </div>
                      </div>
                    </div>

                    {/* 스트리머 프로필 요약 */}
                    <div className="md:col-span-4 flex items-center gap-2.5 bg-slate-50 p-2.5 rounded-lg border">
                      <div className="w-9 h-9 rounded-full bg-slate-200 flex items-center justify-center shrink-0 overflow-hidden">
                        {p.streamer?.avatarUrl ? (
                          <img src={p.streamer.avatarUrl} alt={p.streamer.nickname} className="w-full h-full object-cover" />
                        ) : (
                          <User className="w-4 h-4 text-slate-500" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-800 truncate">{p.streamer?.nickname || p.streamerId}</div>
                        <div className="text-[10px] text-slate-500 truncate">
                          팔로워 {(p.streamer?.followersCount || 0).toLocaleString()} · 평균시청 {p.streamer?.avgViewers || 0}명
                        </div>
                        <div className="text-[10px] text-indigo-600 font-semibold">
                          누적 판매 ₩{(p.streamer?.totalAffiliateSalesKrw || 0).toLocaleString()}
                        </div>
                      </div>
                    </div>

                    {/* 액션 버튼 */}
                    <div className="md:col-span-3 flex flex-wrap justify-end gap-1.5">
                      {isActionable ? (
                        <>
                          {p.negotiationCount < 3 && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busyId === p.id}
                              onClick={() => setOpenCounterId(openCounterId === p.id ? null : p.id)}
                              className="h-8 text-xs border-indigo-200 text-indigo-700"
                            >
                              커미션 재제안
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === p.id}
                            onClick={() => void handleReject(p)}
                            className="h-8 text-xs text-slate-600"
                          >
                            <XCircle className="w-3.5 h-3.5 mr-1" />
                            거절
                          </Button>
                          <Button
                            size="sm"
                            disabled={busyId === p.id || !isMyTurn}
                            onClick={() => void handleAccept(p)}
                            className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                            title={!isMyTurn ? '상대방 응답 대기 중입니다' : '현재 조건으로 최종 합의'}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                            {isMyTurn ? '합의 수락' : '상대 응답 대기'}
                          </Button>
                        </>
                      ) : (
                        <span className="text-xs font-bold text-emerald-700">
                          {p.status === 'ACCEPTED'
                            ? `확정 커미션 ${p.agreedCommissionRate ?? p.proposedCommissionRate}%`
                            : '종료된 협상'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 커미션 역제안 입력 패널 */}
                  {openCounterId === p.id && (
                    <div className="p-3 rounded-lg border bg-indigo-50/50 space-y-2.5 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="text-[11px] font-semibold block mb-1">역제안 커미션율 (%)</label>
                          <Input
                            type="number"
                            step="0.5"
                            min={0}
                            max={60}
                            value={draft.rate}
                            onChange={(e) =>
                              setCounterDrafts((prev) => ({
                                ...prev,
                                [p.id]: { ...draft, rate: Number(e.target.value) || 0 },
                              }))
                            }
                            className="h-8 text-xs font-mono bg-white"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="text-[11px] font-semibold block mb-1">재제안 사유 메시지</label>
                          <Input
                            value={draft.note}
                            onChange={(e) =>
                              setCounterDrafts((prev) => ({
                                ...prev,
                                [p.id]: { ...draft, note: e.target.value },
                              }))
                            }
                            placeholder="예: 원가 부담으로 12% 커미션으로 조정 제안드립니다."
                            className="h-8 text-xs bg-white"
                          />
                        </div>
                      </div>

                      {actorRole === 'PARTNER' && (
                        <div className={`text-[11px] font-semibold flex items-center gap-1.5 ${netMargin < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                          {netMargin < 0 && <AlertTriangle className="w-3.5 h-3.5" />}
                          예상 개당 순마진: ₩{netMargin.toLocaleString()} {netMargin < 0 ? '(역마진 주의!)' : ''}
                        </div>
                      )}

                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="ghost" onClick={() => setOpenCounterId(null)} className="h-7 text-xs">
                          취소
                        </Button>
                        <Button
                          size="sm"
                          disabled={busyId === p.id}
                          onClick={() => void handleCounter(p)}
                          className="h-7 text-xs bg-indigo-600 hover:bg-indigo-700 text-white"
                        >
                          역제안 전송
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
