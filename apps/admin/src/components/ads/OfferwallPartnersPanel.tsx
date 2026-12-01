'use client'

import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, ExternalLink, Layers, Loader2, Play, RefreshCcw } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useToast } from '@/components/ui/use-toast'
import {
  getAdminOfferwalls,
  testAdminOfferwall,
  updateAdminOfferwall,
  type AdminOfferwallItem,
} from '@/lib/api'

const OFFERWALL_SHORTCUTS: Record<string, { label: string; url: string }> = {
  PINCRUX: { label: '핀크럭스 콘솔', url: 'https://www.pincrux.com' },
  ADFORUS: { label: '애드포러스(그린피)', url: 'https://www.adforus.com' },
  ADPOPCORN: { label: '애드팝콘 콘솔', url: 'https://www.adpopcorn.com' },
  BUZZVIL: { label: '버즈빌 파트너스', url: 'https://www.buzzvil.com' },
}

export function OfferwallPartnersPanel() {
  const { toast } = useToast()
  const [items, setItems] = useState<AdminOfferwallItem[]>([])
  const [drafts, setDrafts] = useState<Record<string, AdminOfferwallItem & { secretInput: string }>>({})
  const [loading, setLoading] = useState(true)
  const [savingCode, setSavingCode] = useState<string | null>(null)
  const [testingCode, setTestingCode] = useState<string | null>(null)

  const loadOfferwalls = useCallback(async () => {
    setLoading(true)
    try {
      const list = await getAdminOfferwalls()
      setItems(list)
      const nextDrafts: Record<string, AdminOfferwallItem & { secretInput: string }> = {}
      list.forEach((item) => {
        nextDrafts[item.providerCode] = {
          ...item,
          secretInput: item.secretKeyMasked || '',
        }
      })
      setDrafts(nextDrafts)
    } catch {
      toast({ title: '오퍼월 목록 로드 실패', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    void loadOfferwalls()
  }, [loadOfferwalls])

  const handleSave = async (providerCode: string) => {
    const draft = drafts[providerCode]
    if (!draft) return
    setSavingCode(providerCode)
    try {
      const updated = await updateAdminOfferwall(providerCode, {
        isEnabled: draft.isEnabled,
        supportWeb: draft.supportWeb,
        displayName: draft.displayName,
        description: draft.description,
        appKey: draft.appKey,
        secretKey: draft.secretInput,
        webviewUrlTemplate: draft.webviewUrlTemplate,
        payoutRatePercent: draft.payoutRatePercent,
      })
      if (updated) {
        setItems((prev) => prev.map((i) => (i.providerCode === providerCode ? updated : i)))
        setDrafts((prev) => ({
          ...prev,
          [providerCode]: { ...updated, secretInput: updated.secretKeyMasked || '' },
        }))
      }
      toast({
        title: '오퍼월 설정 저장 완료',
        description: `${draft.displayName} 설정이 암호화 저장되었습니다.`,
      })
    } catch (err: any) {
      toast({
        title: '저장 실패',
        description: err?.response?.data?.message || '오퍼월 설정 저장 중 오류가 발생했습니다.',
        variant: 'destructive',
      })
    } finally {
      setSavingCode(null)
    }
  }

  const handleTest = async (providerCode: string) => {
    setTestingCode(providerCode)
    try {
      const res = await testAdminOfferwall(providerCode)
      toast({ title: '테스트 콜백 검증 성공', description: res.message })
      void loadOfferwalls()
    } catch (err: any) {
      toast({
        title: '테스트 검증 실패',
        description: err?.response?.data?.message || '오퍼월 테스트 검증에 실패했습니다.',
        variant: 'destructive',
      })
    } finally {
      setTestingCode(null)
    }
  }

  return (
    <div id="offerwall-api" className="space-y-4">
      <Card className="border-slate-200 bg-white">
        <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-600" />
            <div>
              <CardTitle className="text-base font-bold text-slate-900">
                멀티 오퍼월 제휴 매체 관리 (웹뷰 + 서버 Postback)
              </CardTitle>
              <CardDescription className="text-xs text-slate-500 mt-0.5">
                앱 심사 중에는 모든 매체를 OFF로 유지하고, 출시 후 제휴 키를 입력하고 스위치를 ON하면 앱/웹에 즉시 노출됩니다.
              </CardDescription>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <a href="https://www.pincrux.com" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
              핀크럭스 <ExternalLink className="h-3 w-3" />
            </a>
            <span className="text-muted-foreground">·</span>
            <a href="https://www.adforus.com" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
              애드포러스 <ExternalLink className="h-3 w-3" />
            </a>
            <span className="text-muted-foreground">·</span>
            <a href="https://www.adpopcorn.com" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
              애드팝콘 <ExternalLink className="h-3 w-3" />
            </a>
            <span className="text-muted-foreground">·</span>
            <a href="https://www.buzzvil.com" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
              버즈빌 <ExternalLink className="h-3 w-3" />
            </a>
            <Button variant="outline" size="sm" onClick={loadOfferwalls} disabled={loading} className="h-8 text-xs ml-2">
              <RefreshCcw className={`w-3.5 h-3.5 mr-1 ${loading ? 'animate-spin' : ''}`} />
              새로고침
            </Button>
          </div>
        </CardHeader>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        {items.map((item) => {
          const draft = drafts[item.providerCode] || { ...item, secretInput: item.secretKeyMasked || '' }
          const isSaving = savingCode === item.providerCode
          const isTesting = testingCode === item.providerCode

          return (
            <Card key={item.providerCode} className="border-slate-200 bg-white shadow-2xs">
              <CardHeader className="pb-3 border-b border-slate-100">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      {item.providerCode}
                      <Badge
                        variant="outline"
                        className={
                          draft.isEnabled
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[11px]'
                            : 'bg-slate-100 text-slate-600 border-slate-200 text-[11px]'
                        }
                      >
                        {draft.isEnabled ? '활성 (ON)' : '비활성 (심사안전 OFF)'}
                      </Badge>
                    </CardTitle>
                    <CardDescription className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                      <span>Postback URL: <span className="font-mono">/v1/ads/ssv/offerwall/{item.providerCode}</span></span>
                      {OFFERWALL_SHORTCUTS[item.providerCode] && (
                        <a
                          href={OFFERWALL_SHORTCUTS[item.providerCode].url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-0.5 text-primary hover:underline font-medium"
                        >
                          {OFFERWALL_SHORTCUTS[item.providerCode].label} <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-600">노출</span>
                    <Switch
                      checked={draft.isEnabled}
                      onCheckedChange={(checked) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [item.providerCode]: { ...draft, isEnabled: checked },
                        }))
                      }
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-4 space-y-3">
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div>
                    <Label className="text-xs font-semibold text-slate-700">표시 이름</Label>
                    <Input
                      value={draft.displayName}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [item.providerCode]: { ...draft, displayName: e.target.value },
                        }))
                      }
                      className="mt-1 h-8 text-xs bg-slate-50 border-slate-200"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold text-slate-700">유저 지급 비율 (%)</Label>
                    <Input
                      type="number"
                      min={10}
                      max={90}
                      value={draft.payoutRatePercent}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [item.providerCode]: { ...draft, payoutRatePercent: Number(e.target.value) },
                        }))
                      }
                      className="mt-1 h-8 text-xs font-mono bg-slate-50 border-slate-200"
                    />
                  </div>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div>
                    <Label className="text-xs font-semibold text-slate-700">App Key</Label>
                    <Input
                      value={draft.appKey}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [item.providerCode]: { ...draft, appKey: e.target.value },
                        }))
                      }
                      placeholder="매체 발급 App Key"
                      className="mt-1 h-8 text-xs font-mono bg-slate-50 border-slate-200"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold text-slate-700">Secret Key (암호화)</Label>
                    <Input
                      value={draft.secretInput}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [item.providerCode]: { ...draft, secretInput: e.target.value },
                        }))
                      }
                      placeholder="Postback 서명 검증용 Secret"
                      className="mt-1 h-8 text-xs font-mono bg-slate-50 border-slate-200"
                    />
                  </div>
                </div>

                <div>
                  <Label className="text-xs font-semibold text-slate-700">
                    웹뷰 URL 템플릿 ({'{appKey}'}, {'{userId}'} 치환)
                  </Label>
                  <Input
                    value={draft.webviewUrlTemplate}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [item.providerCode]: { ...draft, webviewUrlTemplate: e.target.value },
                      }))
                    }
                    className="mt-1 h-8 text-xs font-mono bg-slate-50 border-slate-200"
                  />
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={draft.supportWeb}
                      onCheckedChange={(checked) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [item.providerCode]: { ...draft, supportWeb: checked },
                        }))
                      }
                    />
                    <span className="text-xs font-medium text-slate-700">웹(/web/rewards) 노출 허용</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isTesting}
                      onClick={() => void handleTest(item.providerCode)}
                      className="h-8 text-xs border-slate-200"
                    >
                      {isTesting ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Play className="w-3.5 h-3.5 mr-1" />}
                      테스트 콜백 검증
                    </Button>
                    <Button
                      size="sm"
                      disabled={isSaving}
                      onClick={() => void handleSave(item.providerCode)}
                      className="h-8 text-xs bg-slate-900 hover:bg-slate-800 text-white"
                    >
                      {isSaving ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5 mr-1" />}
                      설정 저장
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
