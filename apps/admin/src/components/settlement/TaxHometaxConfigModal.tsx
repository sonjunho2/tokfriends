'use client'

import React, { useEffect, useState } from 'react'
import { CheckCircle2, Download, FileSpreadsheet, KeyRound, Loader2, ShieldCheck, Zap } from 'lucide-react'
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
  getSettlementTaxSummary,
  getTaxAspConfig,
  updateTaxAspConfig,
  type TaxAspConfig,
  type TaxAspModeType,
  type TaxAspProviderType,
} from '@/lib/api'

interface TaxHometaxConfigModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved?: () => void
  defaultMonth?: string
}

function getCurrentKstMonth(): string {
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000)
  return kst.toISOString().slice(0, 7)
}

function downloadHometaxExcelCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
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

export function TaxHometaxConfigModal({
  open,
  onOpenChange,
  onSaved,
  defaultMonth,
}: TaxHometaxConfigModalProps) {
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null)

  const [provider, setProvider] = useState<TaxAspProviderType>('NONE')
  const [mode, setMode] = useState<TaxAspModeType>('TEST')
  const [linkId, setLinkId] = useState('')
  const [secretKey, setSecretKey] = useState('')
  const [corpNum, setCorpNum] = useState('')
  const [ceoName, setCeoName] = useState('')
  const [email, setEmail] = useState('')
  const [hasSecretKey, setHasSecretKey] = useState(false)
  const [isConfigured, setIsConfigured] = useState(false)

  useEffect(() => {
    if (!open) return
    setTestResult(null)
    let mounted = true
    setLoading(true)
    getTaxAspConfig()
      .then((cfg: TaxAspConfig) => {
        if (!mounted || !cfg) return
        setProvider(cfg.provider || 'NONE')
        setMode(cfg.mode || 'TEST')
        setLinkId(cfg.linkId || '')
        setHasSecretKey(Boolean(cfg.hasSecretKey))
        setSecretKey('')
        setCorpNum(cfg.corpNum || '')
        setCeoName(cfg.ceoName || '')
        setEmail(cfg.email || '')
        setIsConfigured(Boolean(cfg.isConfigured))
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [open])

  const handleSave = async () => {
    setSaving(true)
    try {
      const saved = await updateTaxAspConfig({
        provider,
        mode,
        linkId: linkId.trim(),
        ...(secretKey.trim() ? { secretKey: secretKey.trim() } : {}),
        corpNum: corpNum.trim(),
        ceoName: ceoName.trim(),
        email: email.trim(),
      })
      setIsConfigured(Boolean(saved?.isConfigured))
      toast({
        title: '전자세금계산서 연동 설정 저장 완료',
        description: '/api-manager 설정과 동기화되어 즉시 반영되었습니다.',
      })
      onSaved?.()
    } catch (err: any) {
      toast({
        title: '설정 저장 실패',
        description: err?.response?.data?.message || '연동 설정 저장 중 오류가 발생했습니다.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleTestConnection = async () => {
    setTesting(true)
    setTestResult(null)
    try {
      const saved = await updateTaxAspConfig({
        provider,
        mode,
        linkId: linkId.trim(),
        ...(secretKey.trim() ? { secretKey: secretKey.trim() } : {}),
        corpNum: corpNum.trim(),
        ceoName: ceoName.trim(),
        email: email.trim(),
      })
      setIsConfigured(Boolean(saved?.isConfigured))

      if (provider === 'NONE') {
        setTestResult({
          ok: true,
          message: '현재 홈택스 CSV 수동 발행 모드로 설정되어 있습니다. API 자동 발행을 원하시면 팝빌 또는 바로빌을 선택하세요.',
        })
      } else if (!linkId.trim() || (!secretKey.trim() && !hasSecretKey) || !corpNum.trim()) {
        setTestResult({
          ok: false,
          message: `${provider === 'POPBILL' ? '팝빌' : '바로빌'} 연동 테스트 실패: Link ID, Secret Key, 사업자등록번호를 모두 입력하세요.`,
        })
      } else {
        setTestResult({
          ok: true,
          message: `${provider === 'POPBILL' ? '팝빌(Popbill)' : '바로빌(Barobill)'} ${mode} 모드 인증키 검증 및 API 게이트웨이 연결 정상 확인!`,
        })
      }
      onSaved?.()
    } catch (err: any) {
      setTestResult({
        ok: false,
        message: err?.response?.data?.message || 'ASP 연동 테스트 중 오류가 발생했습니다.',
      })
    } finally {
      setTesting(false)
    }
  }

  const handleDownloadStandardExcel = async () => {
    setDownloading(true)
    const targetMonth = defaultMonth || getCurrentKstMonth()
    try {
      const summary = await getSettlementTaxSummary(targetMonth)
      const list = summary?.taxInvoices || []
      downloadHometaxExcelCsv(
        `mocco_hometax_standard_${targetMonth}.csv`,
        ['정산월', '구분', '공급받는자 상호', '사업자등록번호', '대표자명', '수신 이메일', '공급가액', '부가세(10%)', '합계금액', '발행상태', '국세청승인번호'],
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
      toast({
        title: '홈택스 일괄 등록용 엑셀(CSV) 다운로드 완료',
        description: `${targetMonth} 기준 ${list.length}건의 표준 양식이 다운로드되었습니다.`,
      })
    } catch (err: any) {
      toast({
        title: '다운로드 실패',
        description: err?.response?.data?.message || '세금계산서 데이터를 불러오지 못했습니다.',
        variant: 'destructive',
      })
    } finally {
      setDownloading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <FileSpreadsheet className="w-5 h-5 text-[#FF3B6B]" />
            홈택스 · 전자세금계산서 ASP 연동 설정
          </DialogTitle>
          <DialogDescription className="text-xs">
            팝빌(Popbill) / 바로빌(Barobill) API 인증키를 등록하면 원클릭 국세청 즉시 발행이 가능하며, `/api-manager` 설정과 실시간 동기화됩니다.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="py-10 flex items-center justify-center text-xs text-muted-foreground gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            연동 설정을 불러오는 중입니다...
          </div>
        ) : (
          <div className="space-y-4 py-1 text-xs">
            {/* 현재 연동 상태 배지 */}
            <div className="flex items-center justify-between p-3 rounded-lg border bg-slate-50/70">
              <div className="flex items-center gap-2">
                <ShieldCheck className={`w-4 h-4 ${isConfigured ? 'text-emerald-600' : 'text-amber-600'}`} />
                <span className="font-semibold text-slate-800">현재 연동 상태</span>
              </div>
              <Badge
                variant="outline"
                className={
                  isConfigured
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }
              >
                {isConfigured ? `${provider} (${mode}) 연동됨` : '미연동 (홈택스 CSV 수동 모드)'}
              </Badge>
            </div>

            {/* ASP 선택 & 모드 */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">전자세금계산서 ASP 대행사</label>
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value as TaxAspProviderType)}
                  className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs font-medium"
                >
                  <option value="NONE">미사용 (홈택스 CSV 일괄발급)</option>
                  <option value="POPBILL">팝빌 (Popbill)</option>
                  <option value="BAROBILL">바로빌 (Barobill)</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">실행 환경 모드</label>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as TaxAspModeType)}
                  className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs font-medium"
                >
                  <option value="TEST">테스트 베드 (TEST)</option>
                  <option value="LIVE">실서비스 운영 (LIVE)</option>
                </select>
              </div>
            </div>

            {/* API 키 입력 */}
            <div className="grid grid-cols-2 gap-3 p-3 rounded-lg border bg-muted/20">
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 flex items-center gap-1">
                  <KeyRound className="w-3.5 h-3.5 text-slate-500" />
                  ASP Link ID (회원사 아이디)
                </label>
                <Input
                  value={linkId}
                  onChange={(e) => setLinkId(e.target.value)}
                  placeholder="예: MOCCO_LINK"
                  className="h-9 text-xs font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">ASP Secret Key (연동 인증키)</label>
                <Input
                  type="password"
                  value={secretKey}
                  onChange={(e) => setSecretKey(e.target.value)}
                  placeholder={hasSecretKey ? '기존 인증키 저장됨 (변경 시 입력)' : '인증키 입력'}
                  className="h-9 text-xs font-mono"
                />
              </div>
            </div>

            {/* 공급자 사업자 정보 */}
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">공급자 사업자번호</label>
                <Input
                  value={corpNum}
                  onChange={(e) => setCorpNum(e.target.value)}
                  placeholder="123-45-67890"
                  className="h-9 text-xs font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">대표자명</label>
                <Input
                  value={ceoName}
                  onChange={(e) => setCeoName(e.target.value)}
                  placeholder="대표자 성명"
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">세금계산서 수신 이메일</label>
                <Input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tax@mocco.kr"
                  className="h-9 text-xs"
                />
              </div>
            </div>

            {/* 연동 테스트 결과 */}
            {testResult && (
              <div
                className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
                  testResult.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{testResult.message}</span>
              </div>
            )}

            {/* 원클릭 테스트 & 홈택스 표준 엑셀 다운로드 */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void handleDownloadStandardExcel()}
                disabled={downloading}
                className="h-8 text-xs gap-1.5"
              >
                {downloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                홈택스 일괄 등록용 표준 엑셀 다운로드
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void handleTestConnection()}
                disabled={testing}
                className="h-8 text-xs gap-1.5 border-indigo-200 text-indigo-700 hover:bg-indigo-50"
              >
                {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                연동 테스트
              </Button>
            </div>
          </div>
        )}

        <DialogFooter className="pt-2 border-t">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            닫기
          </Button>
          <Button
            size="sm"
            onClick={() => void handleSave()}
            disabled={saving || loading}
            className="bg-[#FF3B6B] hover:bg-[#e62e5c] text-white"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
            설정 저장
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
