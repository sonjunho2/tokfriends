'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  CalendarCheck2,
  Check,
  Coins,
  Copy,
  ExternalLink,
  Gift,
  Lock,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
} from 'lucide-react'
import WebLoginModal from '@/components/auth/WebLoginModal'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useToast } from '@/components/ui/use-toast'
import {
  claimWebAttendanceReward,
  getWebOfferwalls,
  getWebRewardsStatus,
  verifyWebCiAndReferral,
  type PublicOfferwallItem,
  type WebRewardsStatus,
} from '@/lib/api'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useWebAuth } from '@/lib/auth-context'

export default function WebRewardsPage() {
  const { toast } = useToast()
  const { isAuthenticated, user, openLoginModal } = useWebAuth()

  const [status, setStatus] = useState<WebRewardsStatus | null>(null)
  const [offerwalls, setOfferwalls] = useState<PublicOfferwallItem[]>([])
  const [activeOfferwall, setActiveOfferwall] = useState<PublicOfferwallItem | null>(null)
  const [loading, setLoading] = useState(true)
  const [attending, setAttending] = useState(false)
  const [referralInput, setReferralInput] = useState('')
  const [verifyingRef, setVerifyingRef] = useState(false)
  const [copiedCode, setCopiedCode] = useState(false)

  const loadStatus = useCallback(async () => {
    setLoading(true)
    try {
      const [data, owList] = await Promise.all([
        getWebRewardsStatus(),
        getWebOfferwalls('web').catch(() => []),
      ])
      setStatus(data)
      setOfferwalls(owList)
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadStatus()
  }, [loadStatus, isAuthenticated])

  const requireWebLogin = (action: () => void) => {
    if (!isAuthenticated) {
      toast({
        title: '로그인이 필요합니다',
        description: '무료 꿀떡 적립 및 이벤트 참여를 위해 로그인해주세요.',
      })
      openLoginModal()
      return
    }
    action()
  }

  const handleAttendance = () => {
    requireWebLogin(async () => {
      setAttending(true)
      try {
        const res = await claimWebAttendanceReward()
        toast({ title: '출석체크 완료', description: res.message })
        await loadStatus()
      } catch (err: any) {
        toast({
          title: '출석체크 안내',
          description: err?.response?.data?.message || '오늘은 이미 출석체크를 완료했습니다.',
          variant: 'destructive',
        })
      } finally {
        setAttending(false)
      }
    })
  }

  const handleCopyCode = async () => {
    const code = status?.referral?.referralCode || 'MOCCO01'
    try {
      await navigator.clipboard.writeText(code)
      setCopiedCode(true)
      toast({ title: '초대 코드 복사 완료', description: `초대 코드 [${code}]가 클립보드에 복사되었습니다.` })
      setTimeout(() => setCopiedCode(false), 2000)
    } catch {
      toast({ title: '복사 실패', variant: 'destructive' })
    }
  }

  const handleCopyInviteLink = async () => {
    const code = status?.referral?.referralCode || 'MOCCO01'
    const shareUrl = `${typeof window !== 'undefined' ? window.location.origin : 'https://tokfriends.vercel.app'}/web/rewards?ref=${code}`
    try {
      await navigator.clipboard.writeText(shareUrl)
      toast({
        title: '초대 링크 복사 완료',
        description: '친구가 가입 후 휴대폰 본인인증(CI)을 완료하면 양측에 무료 꿀떡이 지급됩니다.',
      })
    } catch {
      toast({ title: '링크 복사 실패', variant: 'destructive' })
    }
  }

  const handleVerifyCiReferral = () => {
    requireWebLogin(async () => {
      setVerifyingRef(true)
      try {
        const res = await verifyWebCiAndReferral({
          referralCode: referralInput.trim() || undefined,
        })
        toast({ title: '본인인증 · 초대 보상', description: res.message })
        setReferralInput('')
        await loadStatus()
      } catch (err: any) {
        toast({
          title: '처리 실패',
          description: err?.response?.data?.message || '초대 코드 및 본인인증 처리에 실패했습니다.',
          variant: 'destructive',
        })
      } finally {
        setVerifyingRef(false)
      }
    })
  }

  const freeBalance = status?.freeHoneyBalance ?? 0
  const paidBalance = status?.paidHoneyBalance ?? 0
  const expiringSoon = status?.expiringSoonAmount ?? 0
  const expiryDays = status?.policies?.freeHoneyExpiryDays ?? 60
  const myCode = status?.referral?.referralCode || 'MOCCO01'

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <WebLoginModal />

      {/* 상단 고정 헤더 */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/?tab=MY"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>마이모꼬로 돌아가기</span>
            </Link>
            <span className="text-slate-300">|</span>
            <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#FF3B6B]" />
              무료 꿀떡 이벤트
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm" className="h-9 text-xs font-bold border-slate-200">
              <Link href="/web/giftishow">
                <Gift className="w-3.5 h-3.5 mr-1.5 text-[#FF3B6B]" />
                기프티콘 교환소
              </Link>
            </Button>
            {isAuthenticated ? (
              <Badge variant="outline" className="h-9 px-3 text-xs font-semibold border-slate-200 bg-slate-50">
                {user?.nickname || '회원'}님
              </Badge>
            ) : (
              <Button
                size="sm"
                onClick={() => openLoginModal()}
                className="h-9 text-xs font-bold bg-[#FF3B6B] hover:bg-[#E02956] text-white"
              >
                로그인
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {!isAuthenticated && (
          <Card className="border-pink-200 bg-[#FFF0F5]">
            <CardContent className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-sm text-slate-800">
                <Lock className="w-4 h-4 text-[#FF3B6B] shrink-0" />
                <span>로그인 후 출석체크 및 친구초대 무료 꿀떡 적립 혜택을 이용하실 수 있습니다.</span>
              </div>
              <Button
                size="sm"
                onClick={() => openLoginModal()}
                className="bg-[#FF3B6B] hover:bg-[#E02956] text-white font-bold text-xs shrink-0"
              >
                로그인하고 적립받기
              </Button>
            </CardContent>
          </Card>
        )}

        {/* 1. 현재 보유 꿀떡 현황 (3원화 분리 표시) */}
        <Card className="border-slate-200 bg-white shadow-xs">
          <CardHeader className="pb-3 border-b border-slate-100 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Coins className="w-4 h-4 text-[#FF3B6B]" />
                내 보유 꿀떡 현황
              </CardTitle>
              <CardDescription className="text-xs text-slate-500 mt-0.5">
                1 모꼬꿀떡 = 1원 기준 · 사용 시 무료 꿀떡(만료 임박순)이 우선 차감됩니다.
              </CardDescription>
            </div>
            <Link href="/web/giftishow" className="text-xs font-bold text-[#FF3B6B] hover:underline">
              기프티콘 교환하기 →
            </Link>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl border border-pink-200 bg-[#FFF0F5]/70 p-4">
                <div className="text-xs font-semibold text-[#E02956]">기프티콘 교환 가능 (무료 꿀떡)</div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1 font-mono">
                  {loading ? '...' : freeBalance.toLocaleString()} <span className="text-sm font-bold">꿀떡</span>
                </div>
                <p className="text-[11px] text-slate-600 mt-1">
                  선물·아이템·기프티콘 교환 가능 (유효기간 {expiryDays}일)
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs font-semibold text-slate-600">유료 충전 꿀떡</div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1 font-mono">
                  {loading ? '...' : paidBalance.toLocaleString()} <span className="text-sm font-bold">꿀떡</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  방송·채팅 선물 및 아이템 전용 (기프티콘·출금 불가)
                </p>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
                <div className="text-xs font-semibold text-amber-800">소멸 예정 꿀떡 (14일 이내)</div>
                <div className="text-2xl font-extrabold text-amber-700 mt-1 font-mono">
                  {loading ? '...' : expiringSoon.toLocaleString()} <span className="text-sm font-bold">꿀떡</span>
                </div>
                <p className="text-[11px] text-amber-700/80 mt-1">
                  기프티콘 교환 시 만료가 임박한 꿀떡부터 자동 사용됩니다.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 2. 일일 출석체크 & 3. 친구초대 이벤트 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 일일 출석체크 */}
          <Card className="border-slate-200 bg-white shadow-xs flex flex-col justify-between">
            <CardHeader className="pb-3 border-b border-slate-100">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 flex items-center justify-center">
                    <CalendarCheck2 className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <CardTitle className="text-base font-bold text-slate-900">일일 출석체크</CardTitle>
                    <CardDescription className="text-xs text-slate-500">
                      매일 1회 출석 시 즉시 무료 꿀떡 지급
                    </CardDescription>
                  </div>
                </div>
                <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 font-bold text-xs">
                  1일 +{status?.attendance?.rewardPoints ?? 5} 꿀떡
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-slate-600">오늘의 출석 상태</div>
                  <div className="text-sm font-bold text-slate-900 mt-0.5">
                    {status?.attendance?.checkedInToday
                      ? '오늘 출석체크 완료! 내일 다시 참여해주세요.'
                      : '아직 오늘 출석체크를 하지 않았습니다.'}
                  </div>
                </div>
                <Button
                  onClick={handleAttendance}
                  disabled={attending || Boolean(status?.attendance?.checkedInToday)}
                  className="bg-[#FF3B6B] hover:bg-[#E02956] text-white font-bold text-xs h-9 px-4"
                >
                  {status?.attendance?.checkedInToday ? '출석 완료' : attending ? '처리 중...' : '오늘 출석하기'}
                </Button>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">
                출석체크로 지급된 무료 꿀떡은 적립일로부터 {expiryDays}일간 유효하며, 기프티콘 교환 및 방송·채팅 선물에 바로 사용할 수 있습니다.
              </p>
            </CardContent>
          </Card>

          {/* 친구초대 이벤트 */}
          <Card className="border-slate-200 bg-white shadow-xs">
            <CardHeader className="pb-3 border-b border-slate-100">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-purple-50 flex items-center justify-center">
                    <Users className="w-5 h-5 text-purple-600" />
                  </div>
                  <div>
                    <CardTitle className="text-base font-bold text-slate-900">친구초대 이벤트</CardTitle>
                    <CardDescription className="text-xs text-slate-500">
                      초대받은 친구가 가입 및 본인인증 시 양측 모두 적립
                    </CardDescription>
                  </div>
                </div>
                <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 font-bold text-xs">
                  +{status?.referral?.rewardPoints ?? 50} 꿀떡
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-semibold text-slate-500">내 초대 코드</div>
                  <div className="text-lg font-extrabold text-slate-900 font-mono tracking-wider">{myCode}</div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={handleCopyCode} className="h-8 text-xs border-slate-200 bg-white">
                    {copiedCode ? <Check className="w-3.5 h-3.5 mr-1 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
                    코드 복사
                  </Button>
                  <Button size="sm" onClick={handleCopyInviteLink} className="h-8 text-xs bg-slate-900 hover:bg-slate-800 text-white">
                    <Share2 className="w-3.5 h-3.5 mr-1" />
                    초대 링크 복사
                  </Button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Input
                  value={referralInput}
                  onChange={(e) => setReferralInput(e.target.value)}
                  placeholder="초대받은 코드 입력 (선택)"
                  className="h-9 text-xs uppercase font-mono bg-white border-slate-200"
                />
                <Button
                  size="sm"
                  onClick={handleVerifyCiReferral}
                  disabled={verifyingRef}
                  className="h-9 text-xs font-bold bg-[#FF3B6B] hover:bg-[#E02956] text-white shrink-0"
                >
                  {verifyingRef ? '처리 중...' : status?.referral?.ciVerified ? '초대코드 등록' : '본인인증 · 보상 받기'}
                </Button>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex items-start gap-2 text-xs text-slate-600">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  어뷰징 방지를 위해 <strong>피초대자가 휴대폰 본인인증(CI)을 완료한 시점</strong>에 초대한 친구와 본인 양측에 보상이 지급됩니다. (동일 명의 중복 지급 불가)
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 4. 동영상 광고 안내 카드 (모바일 앱 전용) */}
        <Card className="border-slate-200 bg-white shadow-xs">
          <CardContent className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5 text-slate-700" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900">보상형 동영상 광고 시청 적립</h3>
                  <Badge variant="outline" className="text-[11px] font-semibold bg-pink-50 text-[#FF3B6B] border-pink-200">
                    모바일 앱 전용
                  </Badge>
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  AdMob 보상형 동영상 광고 시청 리워드(1회 +{status?.adReward?.rewardPoints ?? 10} 무료 꿀떡, 일일 최대 {status?.adReward?.dailyLimit ?? 5}회)는 서버 검증(SSV) 보안을 위해 <strong>모꼬 모바일 앱</strong>에서 이용하실 수 있습니다.
                </p>
              </div>
            </div>
            <Badge className="bg-slate-900 text-white text-xs px-3 py-1.5 shrink-0">
              Android / iOS 모꼬 앱 지원
            </Badge>
          </CardContent>
        </Card>

        {/* 5. 무료 꿀떡 미션 충전소 (활성화된 웹 지원 오퍼월이 있을 때만 노출) */}
        {offerwalls.length > 0 && (
          <Card className="border-slate-200 bg-white shadow-xs">
            <CardHeader className="pb-3 border-b border-slate-100">
              <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#FF3B6B]" />
                무료 꿀떡 미션 충전소
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                제휴 미션 참여 완료 시 무료 꿀떡이 즉시 적립됩니다.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 grid gap-3 sm:grid-cols-2">
              {offerwalls.map((ow) => (
                <div
                  key={ow.providerCode}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900">{ow.displayName}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{ow.description}</div>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => requireWebLogin(() => setActiveOfferwall(ow))}
                    className="bg-[#FF3B6B] hover:bg-[#E02956] text-white text-xs font-bold shrink-0"
                  >
                    미션 참여
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </main>

      {/* 웹 오퍼월 모달 */}
      <Dialog
        open={Boolean(activeOfferwall)}
        onOpenChange={(open) => {
          if (!open) {
            setActiveOfferwall(null)
            void loadStatus()
          }
        }}
      >
        <DialogContent className="max-w-3xl h-[80vh] flex flex-col p-0 overflow-hidden bg-white">
          <DialogHeader className="px-5 py-3 border-b border-slate-200 flex flex-row items-center justify-between gap-2 pr-10">
            <DialogTitle className="text-sm font-bold text-slate-900 truncate">
              {activeOfferwall?.displayName}
            </DialogTitle>
            {activeOfferwall?.webviewUrl && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-[11px] font-semibold border-slate-200 shrink-0"
                onClick={() =>
                  window.open(activeOfferwall.webviewUrl, '_blank', 'noopener,noreferrer')
                }
              >
                <ExternalLink className="w-3 h-3 mr-1" />
                화면이 보이지 않나요? 새 창으로 열기
              </Button>
            )}
          </DialogHeader>
          {activeOfferwall && (
            <iframe
              src={activeOfferwall.webviewUrl}
              title={activeOfferwall.displayName}
              className="w-full flex-1 border-0"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
