'use client'

import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, ExternalLink, Gift, Loader2, Package, Play } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useToast } from '@/components/ui/use-toast'
import {
  getAdminGiftishowConfig,
  getWholesaleConfigs,
  testAdminGiftishowConfig,
  testWholesaleConfig,
  updateAdminGiftishowConfig,
  updateWholesaleConfig,
  type GiftishowConfigItem,
  type WholesaleConfigItem,
  type WholesaleVendorCode,
} from '@/lib/api'

const VENDOR_SHORTCUTS: Record<string, { label: string; url: string }> = {
  DOMAEMAE: { label: '도매매 센터', url: 'https://domaemae.domeggook.com' },
  ONCHANNEL: { label: '온채널 센터', url: 'https://www.onchannel.co.kr' },
}

export function CommerceApiIntegrationsCard() {
  const { toast } = useToast()

  const [wholesaleConfigs, setWholesaleConfigs] = useState<WholesaleConfigItem[]>([
    {
      id: 'default-domaemae',
      vendorCode: 'DOMAEMAE',
      vendorName: '도매매 (Domaemae)',
      mode: 'MOCK',
      isActive: true,
      vendorUserId: 'mocco_domaemae_demo',
      hasApiKey: false,
      apiKeyMasked: '',
      hasApiSecret: false,
      apiSecretMasked: '',
      depositBalance: 1500000,
      lastCheckedAt: null,
      updatedAt: '',
    },
    {
      id: 'default-onchannel',
      vendorCode: 'ONCHANNEL',
      vendorName: '온채널 (Onchannel)',
      mode: 'MOCK',
      isActive: true,
      vendorUserId: 'mocco_onchannel_demo',
      hasApiKey: false,
      apiKeyMasked: '',
      hasApiSecret: false,
      apiSecretMasked: '',
      depositBalance: 2000000,
      lastCheckedAt: null,
      updatedAt: '',
    },
  ])
  const [wholesaleDrafts, setWholesaleDrafts] = useState<
    Record<string, { vendorUserId: string; apiKey: string; apiSecret: string; mode: 'MOCK' | 'LIVE'; isActive: boolean }>
  >({})
  const [savingVendor, setSavingVendor] = useState<string | null>(null)
  const [testingVendor, setTestingVendor] = useState<string | null>(null)

  const [giftishowConfig, setGiftishowConfig] = useState<GiftishowConfigItem | null>(null)
  const [giftishowDraft, setGiftishowDraft] = useState<{
    authKey: string
    tokenKey: string
    userId: string
    mode: 'MOCK' | 'LIVE'
    lowBalanceThreshold: number
  }>({
    authKey: '',
    tokenKey: '',
    userId: '',
    mode: 'MOCK',
    lowBalanceThreshold: 100000,
  })
  const [giftishowBizMoney, setGiftishowBizMoney] = useState<number | null>(null)
  const [savingGiftishow, setSavingGiftishow] = useState(false)
  const [testingGiftishow, setTestingGiftishow] = useState(false)

  const loadAll = useCallback(async () => {
    try {
      const [wsConfigs, gsConfig] = await Promise.all([
        getWholesaleConfigs().catch(() => []),
        getAdminGiftishowConfig().catch(() => null),
      ])
      if (wsConfigs.length > 0) {
        setWholesaleConfigs(wsConfigs)
        const nextDrafts: Record<
          string,
          { vendorUserId: string; apiKey: string; apiSecret: string; mode: 'MOCK' | 'LIVE'; isActive: boolean }
        > = {}
        wsConfigs.forEach((cfg) => {
          nextDrafts[cfg.vendorCode] = {
            vendorUserId: cfg.vendorUserId || '',
            apiKey: cfg.apiKeyMasked || '',
            apiSecret: cfg.apiSecretMasked || '',
            mode: cfg.mode,
            isActive: cfg.isActive,
          }
        })
        setWholesaleDrafts(nextDrafts)
      }
      if (gsConfig) {
        setGiftishowConfig(gsConfig)
        setGiftishowDraft({
          authKey: gsConfig.authKeyMasked || '',
          tokenKey: gsConfig.tokenKeyMasked || '',
          userId: gsConfig.userId || '',
          mode: gsConfig.mode || 'MOCK',
          lowBalanceThreshold: gsConfig.lowBalanceThreshold ?? 100000,
        })
      }
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  const handleSaveWholesaleConfig = async (vendorCode: WholesaleVendorCode) => {
    const draft = wholesaleDrafts[vendorCode]
    if (!draft) return
    setSavingVendor(vendorCode)
    try {
      const updated = await updateWholesaleConfig(vendorCode, {
        vendorUserId: draft.vendorUserId,
        apiKey: draft.apiKey,
        apiSecret: draft.apiSecret,
        mode: draft.mode,
        isActive: draft.isActive,
      })
      if (updated) {
        setWholesaleConfigs((prev) => prev.map((c) => (c.vendorCode === vendorCode ? updated : c)))
      }
      toast({
        title: '도매처 설정 저장',
        description: `${vendorCode === 'DOMAEMAE' ? '도매매' : '온채널'} 연동 설정이 암호화 저장되었습니다.`,
      })
    } catch (error: any) {
      toast({
        title: '저장 실패',
        description: error?.response?.data?.message || '도매처 설정 저장 중 오류가 발생했습니다.',
        variant: 'destructive',
      })
    } finally {
      setSavingVendor(null)
    }
  }

  const handleTestWholesaleConfig = async (vendorCode: WholesaleVendorCode) => {
    setTestingVendor(vendorCode)
    try {
      const res = await testWholesaleConfig(vendorCode)
      setWholesaleConfigs((prev) =>
        prev.map((c) =>
          c.vendorCode === vendorCode
            ? { ...c, depositBalance: res.depositBalance, lastCheckedAt: res.lastCheckedAt, mode: res.mode }
            : c,
        ),
      )
      toast({ title: '연동 테스트 성공', description: res.message })
    } catch (error: any) {
      toast({
        title: '연동 테스트 실패',
        description: error?.response?.data?.message || '연동 테스트에 실패했습니다.',
        variant: 'destructive',
      })
    } finally {
      setTestingVendor(null)
    }
  }

  const handleSaveGiftishowConfig = async () => {
    setSavingGiftishow(true)
    try {
      const updated = await updateAdminGiftishowConfig({
        authKey: giftishowDraft.authKey,
        tokenKey: giftishowDraft.tokenKey,
        userId: giftishowDraft.userId,
        mode: giftishowDraft.mode,
        lowBalanceThreshold: giftishowDraft.lowBalanceThreshold,
      })
      setGiftishowConfig(updated)
      setGiftishowDraft({
        authKey: updated.authKeyMasked || '',
        tokenKey: updated.tokenKeyMasked || '',
        userId: updated.userId || '',
        mode: updated.mode,
        lowBalanceThreshold: updated.lowBalanceThreshold ?? 100000,
      })
      toast({
        title: '기프티쇼 비즈 설정 저장',
        description: 'Auth Key / Token Key 및 운영 모드가 암호화 저장되었습니다.',
      })
    } catch (error: any) {
      toast({
        title: '저장 실패',
        description: error?.response?.data?.message || '기프티쇼 비즈 설정 저장 중 오류가 발생했습니다.',
        variant: 'destructive',
      })
    } finally {
      setSavingGiftishow(false)
    }
  }

  const handleTestGiftishowConfig = async () => {
    setTestingGiftishow(true)
    try {
      const res = await testAdminGiftishowConfig()
      setGiftishowBizMoney(res.bizMoneyBalance)
      toast({
        title: res.ok ? '기프티쇼 연결 테스트 성공' : '연결 테스트 확인 필요',
        description: res.message,
        variant: res.ok ? 'default' : 'destructive',
      })
    } catch (error: any) {
      toast({
        title: '연결 테스트 실패',
        description: error?.response?.data?.message || '기프티쇼 비즈 연결 테스트에 실패했습니다.',
        variant: 'destructive',
      })
    } finally {
      setTestingGiftishow(false)
    }
  }

  return (
    <div id="commerce-api" className="rounded-xl border bg-card p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <div className="flex items-center gap-2">
          <Package className="h-5 w-5 text-indigo-600" />
          <div>
            <h3 className="font-bold text-base text-foreground">
              커머스 · 기프티쇼 외부 API 연동 (도매매 · 온채널 · 기프티쇼 비즈)
            </h3>
            <p className="text-xs text-muted-foreground">
              모든 API 키는 AES-256-GCM으로 암호화 저장되며, MOCK 모드에서 실키 발급 전 전체 흐름을 테스트할 수 있습니다.
            </p>
          </div>
        </div>

        {/* 외부 사이트 바로가기 */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <a
            href="https://domaemae.domeggook.com"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-primary hover:underline"
          >
            도매매 센터 <ExternalLink className="h-3 w-3" />
          </a>
          <span className="text-muted-foreground">·</span>
          <a
            href="https://www.onchannel.co.kr"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-primary hover:underline"
          >
            온채널 센터 <ExternalLink className="h-3 w-3" />
          </a>
          <span className="text-muted-foreground">·</span>
          <a
            href="https://biz.giftishow.com"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-primary hover:underline"
          >
            기프티쇼 비즈 <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      {/* 도매매 & 온채널 */}
      <div className="grid gap-4 lg:grid-cols-2">
        {wholesaleConfigs.map((cfg) => {
          const draft = wholesaleDrafts[cfg.vendorCode] || {
            vendorUserId: cfg.vendorUserId || '',
            apiKey: cfg.apiKeyMasked || '',
            apiSecret: cfg.apiSecretMasked || '',
            mode: cfg.mode,
            isActive: cfg.isActive,
          }
          const isSaving = savingVendor === cfg.vendorCode
          const isTesting = testingVendor === cfg.vendorCode
          const shortcut = VENDOR_SHORTCUTS[cfg.vendorCode]

          return (
            <Card key={cfg.vendorCode} className="border-slate-200 bg-white shadow-2xs">
              <CardHeader className="pb-3 border-b border-slate-100">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      {cfg.vendorName}
                      <Badge
                        variant="outline"
                        className={
                          draft.mode === 'LIVE'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[11px]'
                            : 'bg-amber-50 text-amber-700 border-amber-200 text-[11px]'
                        }
                      >
                        {draft.mode === 'LIVE' ? 'LIVE 실연동' : 'MOCK 테스트'}
                      </Badge>
                    </CardTitle>
                    <CardDescription className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                      <span>
                        최근 점검: {cfg.lastCheckedAt ? new Date(cfg.lastCheckedAt).toLocaleString('ko-KR') : '미점검'}
                      </span>
                      {shortcut && (
                        <a
                          href={shortcut.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-0.5 text-primary hover:underline font-medium"
                        >
                          {shortcut.label} <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </CardDescription>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-slate-500">예치금 잔액</div>
                    <div className="text-sm font-bold text-slate-900 font-mono">
                      {cfg.depositBalance.toLocaleString()}원
                    </div>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="pt-4 space-y-3">
                <div className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-3 py-2">
                  <div>
                    <div className="text-xs font-semibold text-slate-800">동작 모드 전환 (MOCK / LIVE)</div>
                    <div className="text-[11px] text-slate-500">
                      {draft.mode === 'MOCK' ? '가상 카탈로그(16종+) 및 테스트 발주·송장 응답' : '실제 도매처 Open API 호출'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-slate-500">MOCK</span>
                    <Switch
                      checked={draft.mode === 'LIVE'}
                      onCheckedChange={(checked) =>
                        setWholesaleDrafts((prev) => ({
                          ...prev,
                          [cfg.vendorCode]: { ...draft, mode: checked ? 'LIVE' : 'MOCK' },
                        }))
                      }
                    />
                    <span className="text-[11px] font-semibold text-emerald-700">LIVE</span>
                  </div>
                </div>

                <div className="grid gap-2.5">
                  <div>
                    <Label className="text-xs font-semibold text-slate-700">도매처 로그인 아이디</Label>
                    <Input
                      value={draft.vendorUserId}
                      onChange={(e) =>
                        setWholesaleDrafts((prev) => ({
                          ...prev,
                          [cfg.vendorCode]: { ...draft, vendorUserId: e.target.value },
                        }))
                      }
                      placeholder="도매처 셀러 아이디"
                      className="mt-1 h-8 text-xs bg-slate-50 border-slate-200"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold text-slate-700">API Key</Label>
                    <Input
                      value={draft.apiKey}
                      onChange={(e) =>
                        setWholesaleDrafts((prev) => ({
                          ...prev,
                          [cfg.vendorCode]: { ...draft, apiKey: e.target.value },
                        }))
                      }
                      placeholder="발급받은 API Key 입력 (미입력 시 MOCK 작동)"
                      className="mt-1 h-8 text-xs font-mono bg-slate-50 border-slate-200"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold text-slate-700">API Secret (선택)</Label>
                    <Input
                      value={draft.apiSecret}
                      onChange={(e) =>
                        setWholesaleDrafts((prev) => ({
                          ...prev,
                          [cfg.vendorCode]: { ...draft, apiSecret: e.target.value },
                        }))
                      }
                      placeholder="Secret Key가 필요한 경우 입력"
                      className="mt-1 h-8 text-xs font-mono bg-slate-50 border-slate-200"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={draft.isActive}
                      onCheckedChange={(checked) =>
                        setWholesaleDrafts((prev) => ({
                          ...prev,
                          [cfg.vendorCode]: { ...draft, isActive: checked },
                        }))
                      }
                    />
                    <span className="text-xs font-medium text-slate-700">연동 활성화</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isTesting}
                      onClick={() => void handleTestWholesaleConfig(cfg.vendorCode)}
                      className="h-8 text-xs border-slate-200"
                    >
                      {isTesting ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Play className="w-3.5 h-3.5 mr-1.5" />}
                      연동 테스트
                    </Button>
                    <Button
                      size="sm"
                      disabled={isSaving}
                      onClick={() => void handleSaveWholesaleConfig(cfg.vendorCode)}
                      className="h-8 text-xs bg-slate-900 hover:bg-slate-800 text-white"
                    >
                      {isSaving ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />}
                      설정 저장
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* 기프티쇼 비즈 (Giftishow Biz) */}
      <Card className="border-slate-200 bg-white shadow-2xs">
        <CardHeader className="pb-3 border-b border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Gift className="w-4 h-4 text-rose-600" />
              <div>
                <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  기프티쇼 비즈 (Giftishow Biz)
                  <a
                    href="https://biz.giftishow.com"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 text-xs text-primary hover:underline font-medium"
                  >
                    사이트 바로가기 <ExternalLink className="h-3 w-3" />
                  </a>
                </CardTitle>
                <CardDescription className="text-xs text-slate-500 mt-0.5">
                  무료 꿀떡 전용 모바일 기프티콘 교환소 API 키(Auth Key, Token Key, User ID) 및 운영 모드 설정
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                variant="outline"
                className={
                  (giftishowConfig?.effectiveMode || giftishowDraft.mode) === 'LIVE'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[11px]'
                    : 'bg-amber-50 text-amber-700 border-amber-200 text-[11px]'
                }
              >
                {(giftishowConfig?.effectiveMode || giftishowDraft.mode) === 'LIVE' ? 'LIVE 연동됨' : 'MOCK 모드'}
              </Badge>
              {giftishowBizMoney !== null && (
                <Badge variant="outline" className="bg-slate-50 text-slate-700 border-slate-200 text-[11px] font-mono">
                  비즈머니 ₩{giftishowBizMoney.toLocaleString()}
                </Badge>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-4 space-y-4">
          <div className="grid gap-3 md:grid-cols-5">
            <div>
              <Label className="text-xs font-semibold text-slate-700">운영 모드</Label>
              <Select
                value={giftishowDraft.mode}
                onValueChange={(val: 'MOCK' | 'LIVE') =>
                  setGiftishowDraft((prev) => ({ ...prev, mode: val }))
                }
              >
                <SelectTrigger className="mt-1 h-8 text-xs bg-slate-50 border-slate-200">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MOCK">MOCK (모의 테스트)</SelectItem>
                  <SelectItem value="LIVE">LIVE (실연동)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs font-semibold text-slate-700">User ID (기프티쇼 계정 ID)</Label>
              <Input
                value={giftishowDraft.userId}
                onChange={(e) => setGiftishowDraft((prev) => ({ ...prev, userId: e.target.value }))}
                placeholder="기프티쇼 비즈 로그인 ID"
                className="mt-1 h-8 text-xs bg-slate-50 border-slate-200"
              />
            </div>

            <div>
              <Label className="text-xs font-semibold text-slate-700">Auth Key (인증키)</Label>
              <Input
                value={giftishowDraft.authKey}
                onChange={(e) => setGiftishowDraft((prev) => ({ ...prev, authKey: e.target.value }))}
                placeholder="custom_auth_code 입력"
                className="mt-1 h-8 text-xs font-mono bg-slate-50 border-slate-200"
              />
            </div>

            <div>
              <Label className="text-xs font-semibold text-slate-700">Token Key (토큰키)</Label>
              <Input
                value={giftishowDraft.tokenKey}
                onChange={(e) => setGiftishowDraft((prev) => ({ ...prev, tokenKey: e.target.value }))}
                placeholder="custom_auth_token 입력"
                className="mt-1 h-8 text-xs font-mono bg-slate-50 border-slate-200"
              />
            </div>

            <div>
              <Label className="text-xs font-semibold text-slate-700">예치금 부족 알림 기준 금액(원)</Label>
              <Input
                type="number"
                min={0}
                step={10000}
                value={giftishowDraft.lowBalanceThreshold}
                onChange={(e) =>
                  setGiftishowDraft((prev) => ({ ...prev, lowBalanceThreshold: Number(e.target.value) }))
                }
                placeholder="100000"
                className="mt-1 h-8 text-xs font-mono bg-slate-50 border-slate-200"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <span className="text-[11px] text-slate-500">
              DB 저장 설정이 최우선 적용되며, 미입력 시 서버 환경변수(GIFTISHOW_AUTH_CODE/TOKEN)로 폴백됩니다.
            </span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={testingGiftishow}
                onClick={() => void handleTestGiftishowConfig()}
                className="h-8 text-xs border-slate-200"
              >
                {testingGiftishow ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Play className="w-3.5 h-3.5 mr-1.5" />}
                연결 테스트
              </Button>
              <Button
                size="sm"
                disabled={savingGiftishow}
                onClick={() => void handleSaveGiftishowConfig()}
                className="h-8 text-xs bg-slate-900 hover:bg-slate-800 text-white"
              >
                {savingGiftishow ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />}
                설정 저장
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
