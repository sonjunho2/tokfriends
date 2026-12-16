'use client'

import React, { useCallback, useEffect, useState } from 'react'
import {
  Archive,
  Calendar,
  CheckCircle2,
  Download,
  FileArchive,
  FileText,
  Hash,
  Loader2,
  Printer,
  RefreshCcw,
  Search,
  ShieldCheck,
  User,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
  exportLegalEvidencePackage,
  getLegalEvidenceArchive,
  type LegalEvidenceExportPackage,
  type LegalEvidenceRecord,
} from '@/lib/api'

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function downloadBase64Zip(base64: string, filename: string) {
  const byteChars = atob(base64)
  const byteNumbers = new Array(byteChars.length)
  for (let i = 0; i < byteChars.length; i++) {
    byteNumbers[i] = byteChars.charCodeAt(i)
  }
  const byteArray = new Uint8Array(byteNumbers)
  const blob = new Blob([byteArray], { type: 'application/zip' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function LegalEvidenceVaultTab() {
  const { toast } = useToast()
  const [items, setItems] = useState<LegalEvidenceRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)

  // Search filters
  const [q, setQ] = useState('')
  const [violationType, setViolationType] = useState('ALL')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  // Busy & Print preview state
  const [busyId, setBusyId] = useState<string | null>(null)
  const [previewPkg, setPreviewPkg] = useState<LegalEvidenceExportPackage | null>(null)

  const loadEvidence = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getLegalEvidenceArchive({
        q: q.trim() || undefined,
        violationType: violationType !== 'ALL' ? violationType : undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        page: 1,
        limit: 30,
      })
      setItems(res.items)
      setTotal(res.total)
    } catch (err: any) {
      toast({
        title: '법적 채증 보관함 조회 실패',
        description: err?.response?.data?.message || '데이터를 불러오지 못했습니다.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }, [q, violationType, startDate, endDate, toast])

  useEffect(() => {
    void loadEvidence()
  }, [loadEvidence])

  const handleOpenPrintPreview = async (item: LegalEvidenceRecord) => {
    setBusyId(item.id)
    try {
      const pkg = await exportLegalEvidencePackage(item.id)
      setPreviewPkg(pkg)
    } catch (err: any) {
      toast({
        title: '수사협조 보고서 생성 실패',
        description: err?.response?.data?.message || '증거 패키지를 불러오지 못했습니다.',
        variant: 'destructive',
      })
    } finally {
      setBusyId(null)
    }
  }

  const handlePrintOfficialPdf = (pkg: LegalEvidenceExportPackage) => {
    const rec = pkg.record
    const snapshots = pkg.originalEvidence.snapshotUrls || []
    const win = window.open('', '_blank', 'width=900,height=1000')
    if (!win) {
      toast({
        title: '팝업 차단됨',
        description: '브라우저 팝업 차단을 해제한 뒤 다시 시도해 주세요.',
        variant: 'destructive',
      })
      return
    }

    const html = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <title>수사협조 증거 제출 보고서 - ${escapeHtml(rec.caseNo)}</title>
  <style>
    body { font-family: 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif; color: #0f172a; padding: 36px; line-height: 1.6; }
    .header { border-bottom: 3px solid #0f172a; padding-bottom: 14px; margin-bottom: 22px; display: flex; justify-content: space-between; align-items: flex-end; }
    .title { font-size: 22px; font-weight: 800; margin: 0; }
    .subtitle { font-size: 12px; color: #475569; margin-top: 4px; }
    .meta { text-align: right; font-size: 11px; color: #334155; }
    h2 { font-size: 14px; font-weight: 700; background: #f1f5f9; padding: 7px 12px; border-left: 4px solid #FF3B6B; margin: 20px 0 10px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 14px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
    th { width: 160px; background: #f8fafc; font-weight: 700; color: #334155; }
    .box { border: 1px solid #cbd5e1; background: #f8fafc; padding: 12px; border-radius: 6px; font-size: 12px; white-space: pre-wrap; word-break: break-all; }
    .hash { font-family: monospace; font-size: 11px; background: #0f172a; color: #e2e8f0; padding: 10px 12px; border-radius: 6px; word-break: break-all; }
    .snap-grid { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 8px; }
    .snap-grid img { max-width: 240px; max-height: 180px; border: 1px solid #cbd5e1; border-radius: 4px; object-fit: cover; }
    .footer { margin-top: 32px; border-top: 1px solid #cbd5e1; padding-top: 12px; font-size: 11px; color: #64748b; text-align: center; }
    @media print { body { padding: 16px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1 class="title">수사협조 원본 증거 제출 보고서</h1>
      <div class="subtitle">주식회사 모꼬글로벌 (MOCCO) · 법적 채증 보관함 공식 발급</div>
    </div>
    <div class="meta">
      <div><strong>사건번호:</strong> ${escapeHtml(rec.caseNo)}</div>
      <div><strong>발급일시:</strong> ${escapeHtml(new Date(pkg.integrity.generatedAt).toLocaleString('ko-KR'))}</div>
    </div>
  </div>

  <h2>1. 사건 및 위반 개요</h2>
  <table>
    <tr><th>사건번호</th><td>${escapeHtml(rec.caseNo)}</td><th>출처 / 영역</th><td>${escapeHtml(rec.sourceType)} / ${escapeHtml(rec.domain)}</td></tr>
    <tr><th>위반 유형</th><td>${escapeHtml(rec.violationType)}</td><th>위반 일시</th><td>${escapeHtml(new Date(rec.occurredAt).toLocaleString('ko-KR'))}</td></tr>
    <tr><th>조치 내역</th><td>${escapeHtml(rec.actionTaken || '-')}</td><th>원본 보존 일시</th><td>${escapeHtml(new Date(rec.archivedAt).toLocaleString('ko-KR'))}</td></tr>
  </table>

  <h2>2. 대상 회원 식별 및 접속 정보</h2>
  <table>
    <tr><th>회원 고유 ID</th><td>${escapeHtml(rec.targetUserId || '-')}</td><th>닉네임</th><td>${escapeHtml(rec.targetNickname || '-')}</td></tr>
    <tr><th>계정 가입일시</th><td>${escapeHtml(rec.targetAccountCreatedAt || '정보 없음')}</td><th>최근 접속 IP</th><td>${escapeHtml(rec.targetLastIp || '미기록')}</td></tr>
    <tr><th>발생 채널 / 방 ID</th><td colspan="3">${escapeHtml(rec.channelId || '-')}</td></tr>
  </table>

  <h2>3. 원본 증거 원문 (메시지 삭제·탈퇴와 무관한 불변 보존본)</h2>
  <div class="box">${escapeHtml(rec.originalContent)}</div>

  ${
    snapshots.length > 0
      ? `<h2>4. 첨부 채증 스냅샷 (${snapshots.length}건)</h2>
         <div class="snap-grid">${snapshots.map((u) => `<img src="${escapeHtml(u)}" alt="증거 스냅샷" />`).join('')}</div>`
      : ''
  }

  <h2>${snapshots.length > 0 ? '5' : '4'}. 위변조 방지 무결성 검증 해시 (SHA-256)</h2>
  <div class="hash">${escapeHtml(rec.sha256Hash)}</div>

  <div class="footer">
    본 문서는 모꼬(MOCCO) 시스템에서 원본 불변 상태로 자동 채증된 자료이며, 위 SHA-256 해시값을 통해 위변조 여부를 검증할 수 있습니다.
  </div>
  <script>window.onload = function() { setTimeout(function() { window.print(); }, 300); };</script>
</body>
</html>`
    win.document.open()
    win.document.write(html)
    win.document.close()
  }

  const handleDownloadZip = async (item: LegalEvidenceRecord) => {
    setBusyId(item.id)
    try {
      const pkg = await exportLegalEvidencePackage(item.id)
      downloadBase64Zip(pkg.zipBase64, pkg.zipFilename || `${item.caseNo}_legal_evidence.zip`)
      toast({
        title: '원본 증거 패키지(ZIP) 다운로드 완료',
        description: `${item.caseNo} — 이미지, 대화 기록(CSV), 무결성 검증서(TXT)가 포함되었습니다.`,
      })
    } catch (err: any) {
      toast({
        title: '패키지 다운로드 실패',
        description: err?.response?.data?.message || '증거 ZIP 생성 중 오류가 발생했습니다.',
        variant: 'destructive',
      })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-4">
      <Card className="border-slate-200 shadow-2xs">
        <CardHeader className="pb-3 border-b border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Archive className="w-5 h-5 text-[#FF3B6B]" />
                법적 채증 보관함 (경찰 · 검찰 · 법원 수사협조 제출)
              </CardTitle>
              <CardDescription className="text-xs mt-1">
                AI 안전관 · 제브 AI · 유저 신고로 적발된 모든 위반 증거는 회원의 메시지 삭제나 탈퇴와 무관하게 SHA-256 무결성 해시와 함께 영구 보존됩니다.
              </CardDescription>
            </div>
            <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5 mr-1" />
              SHA-256 원본 불변 보관 ({total}건)
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="pt-4 space-y-4">
          {/* 검색 바 */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
            <div className="md:col-span-4 space-y-1">
              <label className="text-[11px] font-semibold text-slate-600">회원명 / ID / 사건번호 / 원문 검색</label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <Input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && void loadEvidence()}
                  placeholder="예: EV-2026, 스피드머니, usr-901..."
                  className="pl-8 h-9 text-xs"
                />
              </div>
            </div>

            <div className="md:col-span-2 space-y-1">
              <label className="text-[11px] font-semibold text-slate-600">위반 유형</label>
              <select
                value={violationType}
                onChange={(e) => setViolationType(e.target.value)}
                className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs"
              >
                <option value="ALL">전체 유형</option>
                <option value="직거래">직거래·송금 유도</option>
                <option value="녹화">불법 녹화·협박</option>
                <option value="음란">음란·유해물</option>
                <option value="사기">사기·자전거래</option>
              </select>
            </div>

            <div className="md:col-span-2 space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
                <Calendar className="w-3 h-3" /> 시작일
              </label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-9 text-xs"
              />
            </div>

            <div className="md:col-span-2 space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
                <Calendar className="w-3 h-3" /> 종료일
              </label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-9 text-xs"
              />
            </div>

            <div className="md:col-span-2 flex items-center gap-1.5">
              <Button size="sm" onClick={() => void loadEvidence()} disabled={loading} className="h-9 flex-1 text-xs">
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5 mr-1" />}
                조회
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setQ('')
                  setViolationType('ALL')
                  setStartDate('')
                  setEndDate('')
                }}
                className="h-9 px-2.5 text-xs"
                title="초기화"
              >
                <RefreshCcw className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>

          {/* 목록 */}
          {loading ? (
            <div className="py-12 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              법적 채증 보관 기록을 조회하는 중입니다...
            </div>
          ) : items.length === 0 ? (
            <div className="py-12 text-center text-xs text-muted-foreground border-2 border-dashed rounded-xl">
              조건에 일치하는 채증 보관 기록이 없습니다.
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item) => {
                const isBusy = busyId === item.id
                const snapshots = Array.isArray(item.snapshotUrls) ? item.snapshotUrls : []

                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs hover:border-slate-300 transition-colors"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className="bg-slate-900 text-white font-mono text-xs px-2.5 py-0.5">
                          {item.caseNo}
                        </Badge>
                        <Badge variant="outline" className="text-xs font-semibold text-[#FF3B6B] border-rose-200 bg-rose-50">
                          {item.violationType}
                        </Badge>
                        <span className="text-[11px] text-slate-500 font-medium">
                          출처: {item.sourceType === 'USER_REPORT' ? '유저 신고' : 'AI 안전관제'} ({item.domain})
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400 font-mono">
                        위반일시: {new Date(item.occurredAt).toLocaleString('ko-KR')}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                      <div className="lg:col-span-4 space-y-1.5 text-xs bg-slate-50 rounded-lg p-3 border">
                        <div className="font-bold text-slate-800 flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-slate-500" />
                          대상 회원 식별 정보
                        </div>
                        <div className="text-[11px] text-slate-600 space-y-0.5">
                          <div>닉네임: <b className="text-slate-900">{item.targetNickname || '-'}</b></div>
                          <div>회원 ID: <span className="font-mono">{item.targetUserId || '-'}</span></div>
                          <div>가입일: {item.targetAccountCreatedAt || '-'}</div>
                          <div>최근 접속 IP: <span className="font-mono">{item.targetLastIp || '-'}</span></div>
                          <div>조치 내역: <span className="text-emerald-700 font-semibold">{item.actionTaken || '-'}</span></div>
                        </div>
                      </div>

                      <div className="lg:col-span-8 flex flex-col justify-between space-y-2.5">
                        <div className="rounded-lg border bg-amber-50/40 p-3 space-y-1">
                          <div className="text-[11px] font-bold text-slate-700 flex items-center justify-between">
                            <span>보존된 증거 원문 (삭제·탈퇴 무관 불변 데이터)</span>
                            {snapshots.length > 0 && (
                              <span className="text-[10px] text-indigo-600 font-semibold">
                                첨부 스냅샷 {snapshots.length}건 포함
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
                            {item.originalContent}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-500 bg-slate-100 px-2.5 py-1 rounded-md">
                            <Hash className="w-3 h-3 text-emerald-600" />
                            <span>SHA-256: {item.sha256Hash.slice(0, 20)}...{item.sha256Hash.slice(-8)}</span>
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isBusy}
                              onClick={() => void handleOpenPrintPreview(item)}
                              className="h-8 text-xs gap-1.5 border-slate-300"
                            >
                              {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Printer className="w-3.5 h-3.5" />}
                              수사협조 보고서 인쇄 / PDF 저장
                            </Button>
                            <Button
                              size="sm"
                              disabled={isBusy}
                              onClick={() => void handleDownloadZip(item)}
                              className="h-8 text-xs gap-1.5 bg-[#FF3B6B] hover:bg-[#e62e5c] text-white font-semibold"
                            >
                              {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileArchive className="w-3.5 h-3.5" />}
                              원본 증거 패키지(ZIP) 다운로드
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 수사협조 보고서 미리보기 & 인쇄/PDF 모달 */}
      <Dialog open={Boolean(previewPkg)} onOpenChange={(open) => !open && setPreviewPkg(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <FileText className="w-5 h-5 text-[#FF3B6B]" />
              수사협조 증거 제출 보고서 ({previewPkg?.record.caseNo})
            </DialogTitle>
            <DialogDescription className="text-xs">
              경찰·검찰·법원 제출용 공식 레이아웃입니다. 인쇄 창에서 [PDF로 저장]을 선택하면 즉시 PDF 파일로 저장할 수 있습니다.
            </DialogDescription>
          </DialogHeader>

          {previewPkg && (
            <div className="space-y-4 text-xs border rounded-xl p-5 bg-white text-slate-900">
              <div className="flex items-start justify-between border-b-2 border-slate-900 pb-3">
                <div>
                  <h3 className="text-lg font-extrabold">수사협조 원본 증거 제출 보고서</h3>
                  <p className="text-[11px] text-slate-500">주식회사 모꼬글로벌 (MOCCO) · 법적 채증 보관함</p>
                </div>
                <div className="text-right text-[11px] font-mono">
                  <div>사건번호: <b>{previewPkg.record.caseNo}</b></div>
                  <div>발급일시: {new Date(previewPkg.integrity.generatedAt).toLocaleString('ko-KR')}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-lg border">
                <div><b>대상 회원 닉네임:</b> {previewPkg.record.targetNickname || '-'}</div>
                <div><b>회원 ID:</b> <span className="font-mono">{previewPkg.record.targetUserId || '-'}</span></div>
                <div><b>계정 가입일:</b> {previewPkg.record.targetAccountCreatedAt || '-'}</div>
                <div><b>최근 접속 IP:</b> <span className="font-mono">{previewPkg.record.targetLastIp || '-'}</span></div>
                <div><b>위반 일시:</b> {new Date(previewPkg.record.occurredAt).toLocaleString('ko-KR')}</div>
                <div><b>조치 내역:</b> {previewPkg.record.actionTaken || '-'}</div>
              </div>

              <div className="space-y-1.5">
                <div className="font-bold text-slate-800">원본 증거 내용</div>
                <div className="p-3 rounded-lg border bg-amber-50/40 whitespace-pre-wrap leading-relaxed">
                  {previewPkg.record.originalContent}
                </div>
              </div>

              {previewPkg.originalEvidence.snapshotUrls.length > 0 && (
                <div className="space-y-1.5">
                  <div className="font-bold text-slate-800">
                    첨부 채증 스냅샷 ({previewPkg.originalEvidence.snapshotUrls.length}건)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {previewPkg.originalEvidence.snapshotUrls.map((url, idx) => (
                      <img
                        key={idx}
                        src={url}
                        alt={`증거 스냅샷 ${idx + 1}`}
                        className="h-32 w-44 object-cover rounded border"
                      />
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <div className="font-bold text-slate-800">SHA-256 위변조 방지 무결성 해시값</div>
                <div className="p-2.5 rounded bg-slate-900 text-emerald-300 font-mono text-[11px] break-all">
                  {previewPkg.record.sha256Hash}
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setPreviewPkg(null)}>
              닫기
            </Button>
            {previewPkg && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => downloadBase64Zip(previewPkg.zipBase64, previewPkg.zipFilename)}
                  className="gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  ZIP 패키지 다운로드
                </Button>
                <Button
                  size="sm"
                  onClick={() => handlePrintOfficialPdf(previewPkg)}
                  className="bg-[#FF3B6B] hover:bg-[#e62e5c] text-white gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  인쇄 / PDF 저장
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
