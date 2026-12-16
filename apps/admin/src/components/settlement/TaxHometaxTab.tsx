'use client'

import React, { useCallback, useEffect, useState } from 'react'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  RefreshCcw,
  Send,
  ShieldCheck,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useToast } from '@/components/ui/use-toast'
import {
  batchIssueTaxInvoicesViaAsp,
  getSettlementTaxSummary,
  issueTaxInvoiceViaAsp,
  markTaxInvoiceManualIssued,
  type SettlementTaxSummaryResponse,
} from '@/lib/api'
import { TaxHometaxConfigModal } from '@/components/settlement/TaxHometaxConfigModal'

function getCurrentMonthStr(): string {
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000)
  return kst.toISOString().slice(0, 7)
}

function downloadCsvFile(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escape = (v: string | number) => {
    const s = String(v ?? '')
    return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csvBody = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n')
  const blob = new Blob(['\uFEFF' + csvBody], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function TaxHometaxTab() {
  const { toast } = useToast()
  const [month, setMonth] = useState<string>(getCurrentMonthStr())
  const [data, setData] = useState<SettlementTaxSummaryResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [busyId, setBusyId] = useState<string | null>(null)
  const [batchBusy, setBatchBusy] = useState(false)
  const [configOpen, setConfigOpen] = useState(false)

  const loadSummary = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getSettlementTaxSummary(month)
      setData(res)
      setSelectedIds([])
    } catch (err: any) {
      toast({
        title: '세무 집계 조회 실패',
        description: err?.response?.data?.message || '세금계산서 및 홈택스 신고 데이터를 불러오지 못했습니다.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }, [month, toast])

  useEffect(() => {
    void loadSummary()
  }, [loadSummary])

  const handleIssueAsp = async (id: string) => {
    setBusyId(id)
    try {
      const res = await issueTaxInvoiceViaAsp(id)
      toast({
        title: '전자세금계산서 ASP 발행 완료',
        description: `국세청 승인번호: ${res?.record?.ntsConfirmNum || '발행 완료'}`,
      })
      await loadSummary()
    } catch (err: any) {
      toast({
        title: 'ASP 발행 실패',
        description: err?.response?.data?.message || '발행 중 오류가 발생했습니다.',
        variant: 'destructive',
      })
    } finally {
      setBusyId(null)
    }
  }

  const handleBatchIssueAsp = async () => {
    if (selectedIds.length === 0) return
    setBatchBusy(true)
    try {
      const res = await batchIssueTaxInvoicesViaAsp(selectedIds)
      toast({
        title: '일괄 API 발행 완료',
        description: `성공 ${res.issuedCount}건${res.failedCount > 0 ? ` / 실패 ${res.failedCount}건` : ''}`,
      })
      await loadSummary()
    } catch (err: any) {
      toast({
        title: '일괄 발행 실패',
        description: err?.response?.data?.message || '일괄 발행 중 오류가 발생했습니다.',
        variant: 'destructive',
      })
    } finally {
      setBatchBusy(false)
    }
  }

  const handleMarkManualIssued = async (id: string) => {
    setBusyId(id)
    try {
      await markTaxInvoiceManualIssued(id)
      toast({
        title: '수동 발행 완료 처리',
        description: '홈택스 직접 발행 완료 상태로 반영되었습니다.',
      })
      await loadSummary()
    } catch (err: any) {
      toast({
        title: '처리 실패',
        description: err?.response?.data?.message || '상태 변경에 실패했습니다.',
        variant: 'destructive',
      })
    } finally {
      setBusyId(null)
    }
  }

  const handleDownloadInvoiceCsv = () => {
    const list = data?.taxInvoices || []
    if (list.length === 0) {
      toast({ title: '다운로드할 세금계산서 대상이 없습니다.' })
      return
    }
    downloadCsvFile(
      `mocco_hometax_tax_invoices_${month}.csv`,
      ['정산월', '구분', '상호', '사업자등록번호', '대표자명', '이메일', '공급가액', '부가세(10%)', '합계금액', '발행상태', '국세청승인번호'],
      list.map((r) => [
        r.periodMonth,
        r.targetType === 'SELLER_FEE' ? '입점사 중개수수료' : '광고파트너',
        r.businessName,
        r.businessNumber,
        r.ceoName || '',
        r.email || '',
        r.supplyAmount,
        r.taxAmount,
        r.totalAmount,
        r.status === 'ISSUED' ? '발행완료' : r.status === 'FAILED' ? '발행실패' : '발행대기',
        r.ntsConfirmNum || '',
      ]),
    )
  }

  const handleDownloadWithholdingCsv = () => {
    const list = data?.withholdingRecords || []
    if (list.length === 0) {
      toast({ title: '다운로드할 원천세 신고 대상이 없습니다.' })
      return
    }
    downloadCsvFile(
      `mocco_hometax_withholding_3_3_${month}.csv`,
      ['정산월', '스트리머명', '핸들', '예금주', '은행', '계좌번호', '지급총액(원)', '사업소득세(3%)', '지방소득세(0.3%)', '원천징수합계(3.3%)', '실지급액(원)', '상태'],
      list.map((r) => [
        month,
        r.streamerName,
        r.handle,
        r.accountHolder,
        r.bankName,
        r.accountNumber,
        r.grossAmount,
        r.incomeTax3Pct,
        r.localIncomeTax03Pct,
        r.totalTax33Pct,
        r.netPayout,
        r.status,
      ]),
    )
  }

  const readyInvoices = (data?.taxInvoices || []).filter((i) => i.status !== 'ISSUED')
  const aspConfigured = Boolean(data?.aspStatus?.isConfigured)

  return (
    <div className="space-y-6">
      {/* 월 선택 & 4대 세무 KPI 카드 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-600">조회 귀속월</span>
          <Input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="w-40 h-9 text-xs font-mono bg-white"
          />
          <Button
            size="sm"
            variant="outline"
            onClick={() => void loadSummary()}
            disabled={loading}
            className="h-9 text-xs"
          >
            <RefreshCcw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            새로고침
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant="outline"
            className={`text-xs font-semibold px-3 py-1 ${
              aspConfigured
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-700 border-amber-200'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 mr-1.5" />
            {aspConfigured
              ? `ASP 연동됨: ${data?.aspStatus?.provider} (${data?.aspStatus?.mode})`
              : 'ASP 미연동 (홈택스 CSV 일괄발급·수동 체크 모드)'}
          </Badge>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setConfigOpen(true)}
            className="h-8 text-xs font-semibold border-[#FF3B6B]/40 text-[#FF3B6B] hover:bg-rose-50 gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            홈택스 · 전자세금계산서 연동 설정
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="border-slate-200 shadow-2xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-slate-500">과세 대상 플랫폼 순매출</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold font-mono text-slate-900">
              ₩{(data?.kpis.taxablePlatformNetSales || 0).toLocaleString()}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">부가세 신고 과세 표준 합계</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-2xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-slate-500">세금계산서 발행 대상 합계</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold font-mono text-indigo-700">
              ₩{(data?.kpis.totalInvoiceTargetAmount || 0).toLocaleString()}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">입점사 중개수수료 (VAT 포함)</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-2xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-slate-500">스트리머 원천징수세액 (3.3%)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold font-mono text-emerald-700">
              ₩{(data?.kpis.totalWithholdingTax33Pct || 0).toLocaleString()}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">사업소득세 3% + 지방소득세 0.3%</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-2xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold text-slate-500">미발행 세금계산서 건수</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold font-mono text-[#FF3B6B]">
              {(data?.kpis.pendingInvoiceCount || 0).toLocaleString()}건
            </div>
            <p className="text-[11px] text-slate-400 mt-1">발행 대기 또는 재발행 필요</p>
          </CardContent>
        </Card>
      </div>

      {/* 섹션 A: 전자세금계산서 발행 대장 */}
      <Card className="border-slate-200 shadow-2xs">
        <CardHeader className="pb-3 border-b border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#FF3B6B]" />
                섹션 A · 전자세금계산서 발행 대장 ({month})
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                입점사 중개수수료 기준 공급가액·부가세(10%)가 자동 집계됩니다. ASP 연동 시 API 즉시 발행, 미연동 시 홈택스 CSV로 일괄 발급 후 수동 완료 처리하세요.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={handleDownloadInvoiceCsv}
                className="h-8 text-xs gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                홈택스 일괄발급용 CSV 다운로드
              </Button>
              <Button
                size="sm"
                disabled={!aspConfigured || selectedIds.length === 0 || batchBusy}
                onClick={() => void handleBatchIssueAsp()}
                className="h-8 text-xs bg-slate-900 hover:bg-slate-800 text-white gap-1.5"
              >
                {batchBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                선택 항목 일괄 API 발행 ({selectedIds.length})
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="h-10 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                  <th className="px-4 py-2 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={readyInvoices.length > 0 && selectedIds.length === readyInvoices.length}
                      disabled={readyInvoices.length === 0}
                      onChange={(e) =>
                        setSelectedIds(e.target.checked ? readyInvoices.map((r) => r.id) : [])
                      }
                      className="rounded border-slate-300"
                    />
                  </th>
                  <th className="px-3 py-2">상호 / 사업자번호</th>
                  <th className="px-3 py-2">대표자 / 이메일</th>
                  <th className="px-3 py-2 text-right">공급가액</th>
                  <th className="px-3 py-2 text-right">부가세 (10%)</th>
                  <th className="px-3 py-2 text-right">합계금액</th>
                  <th className="px-3 py-2 text-center">상태 / 승인번호</th>
                  <th className="px-4 py-2 text-center">발행 처리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {loading && (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                      <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
                      세금계산서 발행 대장을 집계 중입니다...
                    </td>
                  </tr>
                )}
                {!loading && (!data?.taxInvoices || data.taxInvoices.length === 0) && (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                      {month} 귀속 세금계산서 발행 대상(입점사 수수료 등)이 없습니다.
                    </td>
                  </tr>
                )}
                {!loading &&
                  (data?.taxInvoices || []).map((inv) => {
                    const isIssued = inv.status === 'ISSUED'
                    const isBusy = busyId === inv.id
                    return (
                      <tr key={inv.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 text-center">
                          <input
                            type="checkbox"
                            disabled={isIssued}
                            checked={selectedIds.includes(inv.id)}
                            onChange={(e) =>
                              setSelectedIds((prev) =>
                                e.target.checked ? [...prev, inv.id] : prev.filter((x) => x !== inv.id),
                              )
                            }
                            className="rounded border-slate-300 disabled:opacity-40"
                          />
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-bold text-slate-900">{inv.businessName}</div>
                          <div className="text-[11px] font-mono text-slate-500">{inv.businessNumber}</div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="text-slate-700">{inv.ceoName || '-'}</div>
                          <div className="text-[11px] text-slate-400">{inv.email || '-'}</div>
                        </td>
                        <td className="px-3 py-3 text-right font-mono">{inv.supplyAmount.toLocaleString()}원</td>
                        <td className="px-3 py-3 text-right font-mono">{inv.taxAmount.toLocaleString()}원</td>
                        <td className="px-3 py-3 text-right font-mono font-bold text-slate-900">
                          {inv.totalAmount.toLocaleString()}원
                        </td>
                        <td className="px-3 py-3 text-center">
                          {isIssued ? (
                            <div className="space-y-0.5">
                              <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]">
                                <CheckCircle2 className="w-3 h-3 mr-1" />
                                발행완료 ({inv.issueMethod === 'ASP_API' ? inv.aspProvider : '홈택스수동'})
                              </Badge>
                              {inv.ntsConfirmNum && (
                                <div className="text-[10px] font-mono text-slate-500">{inv.ntsConfirmNum}</div>
                              )}
                            </div>
                          ) : inv.status === 'FAILED' ? (
                            <div className="space-y-0.5">
                              <Badge variant="destructive" className="text-[10px]">
                                <AlertCircle className="w-3 h-3 mr-1" />
                                발행실패
                              </Badge>
                              {inv.failReason && (
                                <div className="text-[10px] text-rose-500 max-w-[160px] truncate">{inv.failReason}</div>
                              )}
                            </div>
                          ) : (
                            <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 text-[10px]">
                              발행대기
                            </Badge>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          {!isIssued ? (
                            <div className="flex items-center justify-center gap-1.5">
                              <Button
                                size="sm"
                                disabled={!aspConfigured || isBusy}
                                onClick={() => void handleIssueAsp(inv.id)}
                                className="h-7 px-2.5 text-[11px] bg-slate-900 hover:bg-slate-800 text-white"
                              >
                                {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : 'API 즉시 발행'}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={isBusy}
                                onClick={() => void handleMarkManualIssued(inv.id)}
                                className="h-7 px-2.5 text-[11px]"
                              >
                                <Check className="w-3 h-3 mr-1" />
                                수동 발행 완료
                              </Button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">처리 완료</span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* 섹션 B: 스트리머 3.3% 원천세 & 지급명세서 대장 */}
      <Card className="border-slate-200 shadow-2xs">
        <CardHeader className="pb-3 border-b border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                섹션 B · 스트리머 3.3% 원천세 & 지급명세서 대장 ({month})
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                크리에이터 정산금에서 사업소득세(3%)와 지방소득세(0.3%)를 원천징수한 내역입니다. 익월 10일까지 홈택스 원천세 신고에 활용하세요.
              </CardDescription>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={handleDownloadWithholdingCsv}
              className="h-8 text-xs gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              홈택스 원천세 신고용 CSV 다운로드
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="h-10 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                  <th className="px-4 py-2">스트리머 / 예금주</th>
                  <th className="px-3 py-2">지급 계좌</th>
                  <th className="px-3 py-2 text-right">지급총액 (세전)</th>
                  <th className="px-3 py-2 text-right">사업소득세 (3%)</th>
                  <th className="px-3 py-2 text-right">지방소득세 (0.3%)</th>
                  <th className="px-3 py-2 text-right">원천징수 합계</th>
                  <th className="px-4 py-2 text-right">실지급액 (세후)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {(!data?.withholdingRecords || data.withholdingRecords.length === 0) && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      {month} 귀속 스트리머 원천징수 대상 정산 내역이 없습니다.
                    </td>
                  </tr>
                )}
                {(data?.withholdingRecords || []).map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-slate-900">{w.streamerName}</div>
                      <div className="text-[11px] text-slate-400">@{w.handle} · 예금주 {w.accountHolder}</div>
                    </td>
                    <td className="px-3 py-2.5 text-[11px] font-mono text-slate-600">
                      {w.bankName} {w.accountNumber}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono">{w.grossAmount.toLocaleString()}원</td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-600">{w.incomeTax3Pct.toLocaleString()}원</td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-600">{w.localIncomeTax03Pct.toLocaleString()}원</td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-rose-600">
                      -{w.totalTax33Pct.toLocaleString()}원
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-emerald-700">
                      {w.netPayout.toLocaleString()}원
                    </td>
                  </tr>
                ))}
                {(data?.withholdingRecords?.length || 0) > 0 && (
                  <tr className="bg-slate-50 font-bold text-xs border-t border-slate-200">
                    <td colSpan={2} className="px-4 py-2.5 text-slate-700">합계 ({data?.withholdingRecords.length}건)</td>
                    <td className="px-3 py-2.5 text-right font-mono">{(data?.withholdingSummary.totalGross || 0).toLocaleString()}원</td>
                    <td className="px-3 py-2.5 text-right font-mono">{(data?.withholdingSummary.totalIncomeTax3Pct || 0).toLocaleString()}원</td>
                    <td className="px-3 py-2.5 text-right font-mono">{(data?.withholdingSummary.totalLocalTax03Pct || 0).toLocaleString()}원</td>
                    <td className="px-3 py-2.5 text-right font-mono text-rose-600">-{(data?.withholdingSummary.totalTax33Pct || 0).toLocaleString()}원</td>
                    <td className="px-4 py-2.5 text-right font-mono text-emerald-700">{(data?.withholdingSummary.totalNetPayout || 0).toLocaleString()}원</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* 섹션 C: 부가세 신고용 매출·예수금 분리 요약표 */}
      <Card className="border-slate-200 shadow-2xs">
        <CardHeader className="pb-3 border-b border-slate-100">
          <CardTitle className="text-sm font-bold">섹션 C · 부가세 신고용 과세 매출 vs 비과세 정산 예수금 분리 요약 ({month})</CardTitle>
          <CardDescription className="text-xs">
            전자금융업·통신판매중개업 기준, 입점사·중고 판매자에게 전달되는 정산 원금(예수금)은 과세 매출에서 제외하고 플랫폼 순수수료·직영매출·충전매출만 부가세 과세표준으로 집계합니다.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 p-4 space-y-2.5 bg-white">
              <div className="text-xs font-bold text-slate-900">과세 대상 플랫폼 순매출 (부가세 신고 대상)</div>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">본사 직영 · 도매 위탁 판매액</span>
                  <span className="font-mono font-semibold">₩{(data?.vatSummary.hqDirectSales || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">입점사 중개 수수료 매출</span>
                  <span className="font-mono font-semibold">₩{(data?.vatSummary.merchantCommissionFee || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">중고 에스크로 안전결제 수수료</span>
                  <span className="font-mono font-semibold">₩{(data?.vatSummary.escrowCommissionFee || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">모꼬 꿀떡 충전 결제액</span>
                  <span className="font-mono font-semibold">₩{(data?.vatSummary.pointChargeSales || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200 font-bold text-slate-900">
                  <span>과세 플랫폼 순매출 합계</span>
                  <span className="font-mono text-[#FF3B6B]">₩{(data?.vatSummary.taxablePlatformNetSales || 0).toLocaleString()}</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 space-y-2.5 bg-slate-50/70">
              <div className="text-xs font-bold text-slate-700">비과세 정산 예수금 (부가세 과세표준 제외)</div>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">입점사 · 중고 판매자 전달 원금</span>
                  <span className="font-mono font-semibold text-slate-800">
                    ₩{(data?.vatSummary.nonTaxableSettlementEscrow || 0).toLocaleString()}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 pt-2 leading-relaxed">
                  위 예수금은 판매자에게 정산 지급되는 타인 매출분이므로 모꼬의 부가세 과세표준에 포함되지 않습니다. 세무 대리인 또는 홈택스 부가세 신고 시 과세 플랫폼 순매출만 매출로 신고하세요.
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <TaxHometaxConfigModal
        open={configOpen}
        onOpenChange={setConfigOpen}
        defaultMonth={month}
        onSaved={() => void loadSummary()}
      />
    </div>
  )
}
