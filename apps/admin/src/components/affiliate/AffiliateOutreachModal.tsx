'use client'

import React, { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Loader2, Search, Send, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useToast } from '@/components/ui/use-toast'
import {
  createAffiliateProposal,
  getAffiliateStreamers,
  type AffiliateStreamerProfile,
} from '@/lib/api'

export interface OutreachProductTarget {
  id: string
  name: string
  price: number
  supplyPrice?: number
  defaultCommissionRate?: number
  sellerId?: string
}

interface AffiliateOutreachModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  product: OutreachProductTarget | null
  ownerLabel?: string
  onProposed?: () => void
}

export function AffiliateOutreachModal({
  open,
  onOpenChange,
  product,
  ownerLabel = '모꼬 공식(본사)',
  onProposed,
}: AffiliateOutreachModalProps) {
  const { toast } = useToast()
  const [streamers, setStreamers] = useState<AffiliateStreamerProfile[]>([])
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [selectedStreamerId, setSelectedStreamerId] = useState<string>('')
  const [commissionRate, setCommissionRate] = useState<number>(10)
  const [specialPrice, setSpecialPrice] = useState<string>('')
  const [note, setNote] = useState<string>('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setCommissionRate(Number(product?.defaultCommissionRate ?? 10))
    setSpecialPrice('')
    setNote('')
    setLoading(true)
    getAffiliateStreamers(search.trim() || undefined)
      .then((list) => {
        setStreamers(list)
        if (list.length > 0 && !selectedStreamerId) {
          setSelectedStreamerId(list[0].id)
        }
      })
      .catch(() => setStreamers([]))
      .finally(() => setLoading(false))
  }, [open, product, search, selectedStreamerId])

  if (!product) return null

  const effectivePrice = specialPrice && Number(specialPrice) > 0 ? Number(specialPrice) : product.price
  const supplyCost = product.supplyPrice && product.supplyPrice > 0 ? product.supplyPrice : Math.round(product.price * 0.6)
  const pgFee = Math.round(effectivePrice * 0.035)
  const streamerFee = Math.round((effectivePrice * commissionRate) / 100)
  const expectedNetMargin = effectivePrice - supplyCost - pgFee - streamerFee
  const isReverseMargin = expectedNetMargin < 0

  const handleSubmit = async () => {
    if (!selectedStreamerId) {
      toast({ title: '스트리머를 선택해 주세요.', variant: 'destructive' })
      return
    }
    setSubmitting(true)
    try {
      await createAffiliateProposal({
        productId: product.id,
        streamerId: selectedStreamerId,
        initiator: 'PARTNER',
        proposedCommissionRate: commissionRate,
        specialPrice: specialPrice && Number(specialPrice) > 0 ? Number(specialPrice) : undefined,
        note: note.trim() || `[${ownerLabel}] 라이브 제휴 판매를 제안합니다.`,
        sellerId: product.sellerId,
      })
      toast({
        title: '스트리머 제휴 제안 발송 완료',
        description: `커미션 ${commissionRate}% 조건으로 제휴 제안을 전송했습니다.`,
      })
      onOpenChange(false)
      onProposed?.()
    } catch (err: any) {
      toast({
        title: '제휴 제안 실패',
        description: err?.response?.data?.message || '제안 전송 중 오류가 발생했습니다.',
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Users className="w-5 h-5 text-[#FF3B6B]" />
            스트리머 제휴 섭외 제안 ({ownerLabel})
          </DialogTitle>
          <DialogDescription className="text-xs">
            상품 <b>{product.name}</b>의 라이브 판매를 요청할 스트리머를 선택하고 커미션 조건을 제안하세요.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-xs">
          {/* 스트리머 검색 및 선택 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-700">활동 스트리머 선택</span>
              <div className="relative w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="스트리머 닉네임 검색"
                  className="h-8 pl-8 text-xs"
                />
              </div>
            </div>

            {loading ? (
              <div className="py-6 text-center text-muted-foreground flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" /> 스트리머 목록 조회 중...
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-1">
                {streamers.map((st) => {
                  const isSelected = selectedStreamerId === st.id
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setSelectedStreamerId(st.id)}
                      className={`text-left p-2.5 rounded-lg border transition-all flex items-center gap-2.5 ${
                        isSelected
                          ? 'border-[#FF3B6B] bg-rose-50/70 ring-1 ring-[#FF3B6B]'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-500 shrink-0 overflow-hidden">
                        {st.avatarUrl ? (
                          <img src={st.avatarUrl} alt={st.nickname} className="w-full h-full object-cover" />
                        ) : (
                          st.nickname.slice(0, 1)
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-slate-900 truncate flex items-center gap-1">
                          {st.nickname}
                          {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-[#FF3B6B] shrink-0" />}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {st.category} · 팔로워 {st.followersCount.toLocaleString()} · 평균시청 {st.avgViewers}명
                        </div>
                        <div className="text-[10px] font-semibold text-indigo-600">
                          누적 제휴 판매: ₩{st.totalAffiliateSalesKrw.toLocaleString()}
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* 커미션율 & 방송 특가 & 실시간 마진 계산기 */}
          <div className="grid grid-cols-2 gap-3 p-3 rounded-xl border bg-slate-50">
            <div className="space-y-1">
              <label className="font-semibold text-slate-700 block">제안 커미션율 (%)</label>
              <Input
                type="number"
                step="0.5"
                min={0}
                max={60}
                value={commissionRate}
                onChange={(e) => setCommissionRate(Number(e.target.value) || 0)}
                className="h-9 text-xs font-mono font-bold"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-slate-700 block">방송 전용 특가 (선택, 원)</label>
              <Input
                type="number"
                value={specialPrice}
                onChange={(e) => setSpecialPrice(e.target.value)}
                placeholder={`기본가: ${product.price.toLocaleString()}원`}
                className="h-9 text-xs font-mono"
              />
            </div>
          </div>

          {/* 실시간 순마진 & 역마진 경고 */}
          <div
            className={`p-3 rounded-xl border text-xs space-y-1 ${
              isReverseMargin
                ? 'bg-rose-50 border-rose-300 text-rose-900'
                : 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
            }`}
          >
            <div className="flex items-center justify-between font-bold">
              <span className="flex items-center gap-1.5">
                {isReverseMargin && <AlertTriangle className="w-4 h-4 text-rose-600" />}
                예상 개당 순마진 계산기
              </span>
              <span className="font-mono text-sm">
                {isReverseMargin ? '역마진 경고! ' : ''}₩{expectedNetMargin.toLocaleString()}
              </span>
            </div>
            <div className="text-[11px] opacity-85 flex flex-wrap gap-x-3">
              <span>판매가 ₩{effectivePrice.toLocaleString()}</span>
              <span>원가 ₩{supplyCost.toLocaleString()}</span>
              <span>PG수수료(3.5%) ₩{pgFee.toLocaleString()}</span>
              <span>스트리머 지급({commissionRate}%) ₩{streamerFee.toLocaleString()}</span>
            </div>
          </div>

          <div className="space-y-1">
            <label className="font-semibold text-slate-700 block">제안 메시지</label>
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="예: 이번 주말 라이브 방송 특가 판매 제휴를 제안합니다!"
              className="h-9 text-xs"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            취소
          </Button>
          <Button
            size="sm"
            disabled={submitting || !selectedStreamerId}
            onClick={() => void handleSubmit()}
            className="bg-[#FF3B6B] hover:bg-[#e62e5c] text-white gap-1.5"
          >
            {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            제휴 제안 발송
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
