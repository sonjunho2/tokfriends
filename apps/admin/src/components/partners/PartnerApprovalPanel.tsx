'use client'

import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, RefreshCcw, ShieldCheck, XCircle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useToast } from '@/components/ui/use-toast'
import {
  getAdminPartners,
  updateAdminPartnerApproval,
  type AdminPartnerItem,
  type PartnerStatusType,
} from '@/lib/api'

const STATUS_BADGE: Record<PartnerStatusType, { label: string; className: string }> = {
  NONE: { label: '미신청(일반)', className: 'bg-slate-100 text-slate-600 border-slate-200' },
  PENDING: { label: '심사 대기', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  APPROVED: { label: '계약 승인', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  REJECTED: { label: '반려', className: 'bg-rose-50 text-rose-700 border-rose-200' },
}

export function PartnerApprovalPanel({ title = '파트너 계약 · 정산 승인 관리' }: { title?: string }) {
  const { toast } = useToast()
  const [partners, setPartners] = useState<AdminPartnerItem[]>([])
  const [loading, setLoading] = useState(false)
  const [rateEdits, setRateEdits] = useState<Record<string, number>>({})
  const [contractEdits, setContractEdits] = useState<Record<string, string>>({})

  const loadPartners = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getAdminPartners('ALL')
      const items = res.items || []
      setPartners(items)
      const nextRates: Record<string, number> = {}
      const nextContracts: Record<string, string> = {}
      items.forEach((p) => {
        nextRates[p.id] = p.settlementRate ?? 60
        nextContracts[p.id] = p.contractType || (p.merchant ? 'MERCHANT' : 'STREAMER')
      })
      setRateEdits(nextRates)
      setContractEdits(nextContracts)
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadPartners()
  }, [loadPartners])

  const handleUpdate = async (partner: AdminPartnerItem, nextStatus: PartnerStatusType) => {
    try {
      const rate = rateEdits[partner.id] ?? partner.settlementRate ?? 60
      const contractType = contractEdits[partner.id] ?? partner.contractType ?? 'STREAMER'
      const res = await updateAdminPartnerApproval(partner.id, {
        partnerStatus: nextStatus,
        contractType,
        settlementRate: rate,
      })
      setPartners((prev) => prev.map((p) => (p.id === partner.id ? { ...p, ...res.data } : p)))
      toast({
        title: '파트너 상태 반영 완료',
        description: `${partner.displayName || partner.nickname || partner.email} → ${STATUS_BADGE[nextStatus].label} (정산율 ${rate}%)`,
      })
    } catch {
      toast({ title: '처리 실패', description: '파트너 승인 처리 중 오류가 발생했습니다.', variant: 'destructive' })
    }
  }

  return (
    <Card className="border border-slate-200 bg-white shadow-xs">
      <CardHeader className="pb-3 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <div>
            <CardTitle className="text-base font-bold text-slate-900">{title}</CardTitle>
            <CardDescription className="text-xs text-slate-500 mt-0.5">
              계약 및 세무 증빙을 확인하여 승인(APPROVED)된 파트너만 수익 꿀떡(earnedHoneyBalance) 현금 출금이 가능합니다.
            </CardDescription>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={loadPartners} disabled={loading} className="h-8 text-xs">
          <RefreshCcw className={`w-3.5 h-3.5 mr-1 ${loading ? 'animate-spin' : ''}`} />
          새로고침
        </Button>
      </CardHeader>
      <CardContent className="pt-4">
        <div className="rounded-lg border border-slate-200 overflow-x-auto">
          <Table>
            <TableHeader className="bg-slate-50">
              <TableRow>
                <TableHead className="text-xs">파트너 / 계정</TableHead>
                <TableHead className="text-xs">계약 유형</TableHead>
                <TableHead className="text-xs text-right">보유 수익 꿀떡</TableHead>
                <TableHead className="text-xs text-center">개별 정산율(%)</TableHead>
                <TableHead className="text-xs text-center">승인 상태</TableHead>
                <TableHead className="text-xs text-right">승인 / 반려</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {partners.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-6 text-xs text-slate-500">
                    등록된 파트너 신청 또는 수익 꿀떡 보유 계정이 없습니다.
                  </TableCell>
                </TableRow>
              ) : (
                partners.map((p) => {
                  const badge = STATUS_BADGE[p.partnerStatus] || STATUS_BADGE.NONE
                  return (
                    <TableRow key={p.id}>
                      <TableCell>
                        <div className="text-xs font-semibold text-slate-900">
                          {p.merchant?.businessName || p.displayName || p.nickname || '사용자'}
                        </div>
                        <div className="text-[11px] text-slate-500">{p.email || p.id}</div>
                      </TableCell>
                      <TableCell>
                        <Select
                          value={contractEdits[p.id] ?? 'STREAMER'}
                          onValueChange={(val) => setContractEdits((prev) => ({ ...prev, [p.id]: val }))}
                        >
                          <SelectTrigger className="h-7 w-28 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="STREAMER">스트리머</SelectItem>
                            <SelectItem value="MERCHANT">입점사</SelectItem>
                            <SelectItem value="AGENCY">에이전시</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-xs text-right font-mono font-bold text-slate-900">
                        {(p.earnedHoneyBalance ?? 0).toLocaleString()} 꿀떡
                      </TableCell>
                      <TableCell className="text-center">
                        <Input
                          type="number"
                          min={10}
                          max={90}
                          value={rateEdits[p.id] ?? 60}
                          onChange={(e) =>
                            setRateEdits((prev) => ({ ...prev, [p.id]: Number(e.target.value) }))
                          }
                          className="h-7 w-20 text-xs text-center mx-auto font-mono"
                        />
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant="outline" className={`text-[11px] ${badge.className}`}>
                          {badge.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px] text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                            onClick={() => handleUpdate(p, 'APPROVED')}
                          >
                            <CheckCircle2 className="w-3 h-3 mr-1" />
                            승인
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px] text-rose-700 border-rose-200 hover:bg-rose-50"
                            onClick={() => handleUpdate(p, 'REJECTED')}
                          >
                            <XCircle className="w-3 h-3 mr-1" />
                            반려
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}
