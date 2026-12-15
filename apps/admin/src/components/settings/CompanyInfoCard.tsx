'use client'

import React, { useEffect, useState } from 'react'
import { Building2, CheckCircle2, Loader2 } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/components/ui/use-toast'
import {
  DEFAULT_COMPANY_INFO,
  getPublicCompanyInfo,
  updateAdminCompanyInfo,
  type CompanyInfo,
} from '@/lib/api'

export function CompanyInfoCard() {
  const { toast } = useToast()
  const [form, setForm] = useState<CompanyInfo>(DEFAULT_COMPANY_INFO)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    void getPublicCompanyInfo()
      .then((data) => {
        if (data) setForm({ ...DEFAULT_COMPANY_INFO, ...data })
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const handleSave = async () => {
    setSaving(true)
    try {
      const updated = await updateAdminCompanyInfo(form)
      setForm({ ...DEFAULT_COMPANY_INFO, ...updated })
      toast({
        title: '회사 · 사업자 기본 정보 저장 완료',
        description: '웹 푸터, 모바일 앱, 이용약관 및 전자세금계산서 공급자 정보에 즉시 반영됩니다.',
      })
    } catch (err: any) {
      const status = err?.response?.status
      const rawMsg = err?.response?.data?.message
      const serverMsg = Array.isArray(rawMsg) ? rawMsg.join(', ') : rawMsg
      const description =
        status === 401
          ? '인증이 만료되었습니다. 다시 로그인해 주세요 (401)'
          : serverMsg
          ? `${serverMsg}${status ? ` (${status})` : ''}`
          : `${err?.message || '회사 정보를 저장하지 못했습니다.'}${status ? ` (${status})` : ''}`
      toast({
        title: `저장 실패${status ? ` (${status})` : ''}`,
        description,
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="border-slate-200 shadow-2xs">
      <CardHeader className="pb-3 border-b border-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-rose-50 border border-rose-200 flex items-center justify-center text-[#FF3B6B]">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-bold text-slate-900">
                회사 · 사업자 기본 정보 설정 (전 플랫폼 통합 반영)
              </CardTitle>
              <CardDescription className="text-xs">
                여기서 입력·수정하면 웹 푸터, 모바일 앱, 이용약관, 전자세금계산서 공급자 정보에 자동 반영됩니다. (비어 있는 항목은 푸터에서 자동 숨김)
              </CardDescription>
            </div>
          </div>
          <Button
            size="sm"
            disabled={saving || loading}
            onClick={() => void handleSave()}
            className="h-8 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold gap-1.5"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
            회사 정보 저장
          </Button>
        </div>
      </CardHeader>
      <CardContent className="pt-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700">영문 브랜드명</Label>
            <Input
              value={form.brandEn}
              onChange={(e) => setForm({ ...form, brandEn: e.target.value })}
              placeholder="MOCCO"
              className="h-9 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700">한글 브랜드명</Label>
            <Input
              value={form.brandKo}
              onChange={(e) => setForm({ ...form, brandKo: e.target.value })}
              placeholder="모꼬"
              className="h-9 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700">상호명 (법인명)</Label>
            <Input
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              placeholder="주식회사 모꼬글로벌"
              className="h-9 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700">대표자명</Label>
            <Input
              value={form.ceoName}
              onChange={(e) => setForm({ ...form, ceoName: e.target.value })}
              placeholder="홍길동"
              className="h-9 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700">사업자등록번호</Label>
            <Input
              value={form.bizNumber}
              onChange={(e) => setForm({ ...form, bizNumber: e.target.value })}
              placeholder="000-00-00000"
              className="h-9 text-xs font-mono"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700">통신판매업신고번호</Label>
            <Input
              value={form.ecommerceNumber}
              onChange={(e) => setForm({ ...form, ecommerceNumber: e.target.value })}
              placeholder="제 2026-서울강남-0000 호"
              className="h-9 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700">대표 전화번호</Label>
            <Input
              value={form.tel}
              onChange={(e) => setForm({ ...form, tel: e.target.value })}
              placeholder="1588-0000"
              className="h-9 text-xs font-mono"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700">팩스번호</Label>
            <Input
              value={form.fax}
              onChange={(e) => setForm({ ...form, fax: e.target.value })}
              placeholder="02-000-0000"
              className="h-9 text-xs font-mono"
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs font-semibold text-slate-700">사업장 주소</Label>
            <Input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="서울시 강남구 테헤란로 152"
              className="h-9 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700">고객센터 이메일</Label>
            <Input
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="support@mocco.kr"
              className="h-9 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700">개인정보보호책임자</Label>
            <Input
              value={form.privacyOfficer}
              onChange={(e) => setForm({ ...form, privacyOfficer: e.target.value })}
              placeholder="홍길동"
              className="h-9 text-xs"
            />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
