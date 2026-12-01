'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Coins,
  Gift,
  Lock,
  Search,
  Sparkles,
} from 'lucide-react'
import WebLoginModal from '@/components/auth/WebLoginModal'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/use-toast'
import {
  exchangeWebGiftishowCoupon,
  getWebGiftishowProducts,
  getWebMyGiftishowOrders,
  getWebRewardsStatus,
  type GiftishowOrderItem,
  type GiftishowProductItem,
} from '@/lib/api'
import { useWebAuth } from '@/lib/auth-context'

const CATEGORIES = [
  { key: 'ALL', label: '전체' },
  { key: 'CAFE', label: '카페/음료' },
  { key: 'CONVENIENCE', label: '편의점' },
  { key: 'DESSERT', label: '아이스크림/디저트' },
  { key: 'CHICKEN', label: '치킨/외식' },
  { key: 'BEAUTY', label: '뷰티/쇼핑' },
]

export default function WebGiftishowPage() {
  const { toast } = useToast()
  const { isAuthenticated, user, openLoginModal } = useWebAuth()

  const [products, setProducts] = useState<GiftishowProductItem[]>([])
  const [orders, setOrders] = useState<GiftishowOrderItem[]>([])
  const [freeBalance, setFreeBalance] = useState(0)
  const [paidBalance, setPaidBalance] = useState(0)
  const [loading, setLoading] = useState(true)

  const [category, setCategory] = useState('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [activeTab, setActiveTab] = useState<'catalog' | 'orders'>('catalog')

  const [selected, setSelected] = useState<GiftishowProductItem | null>(null)
  const [phoneNumber, setPhoneNumber] = useState('')
  const [agreedNonRefund, setAgreedNonRefund] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const [prods, status, myOrders] = await Promise.all([
        getWebGiftishowProducts().catch(() => []),
        getWebRewardsStatus().catch(() => null),
        isAuthenticated ? getWebMyGiftishowOrders().catch(() => []) : Promise.resolve([]),
      ])
      setProducts(prods)
      if (status) {
        setFreeBalance(status.freeHoneyBalance ?? 0)
        setPaidBalance(status.paidHoneyBalance ?? 0)
      }
      setOrders(myOrders)
    } finally {
      setLoading(false)
    }
  }, [isAuthenticated])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return products.filter((p) => {
      if (category !== 'ALL' && p.category !== category) return false
      if (q && !p.goodsName.toLowerCase().includes(q) && !p.brandName.toLowerCase().includes(q)) {
        return false
      }
      return true
    })
  }, [products, category, searchQuery])

  const handleOpenExchange = (item: GiftishowProductItem) => {
    if (!isAuthenticated) {
      toast({ title: '로그인이 필요합니다', description: '기프티콘 교환을 위해 로그인해주세요.' })
      openLoginModal()
      return
    }
    setSelected(item)
    setAgreedNonRefund(false)
  }

  const handleExchangeSubmit = async () => {
    if (!selected) return
    if (!agreedNonRefund) {
      toast({
        title: '필수 동의 필요',
        description: '교환 후 취소·환불 및 유효기간 연장 불가 안내에 동의해주세요.',
        variant: 'destructive',
      })
      return
    }
    if (freeBalance < selected.honeyPrice) {
      toast({
        title: '무료 꿀떡 부족',
        description: `기프티콘 교환은 무료 꿀떡만 사용할 수 있습니다. (보유 무료 꿀떡: ${freeBalance.toLocaleString()} / 필요: ${selected.honeyPrice.toLocaleString()})`,
        variant: 'destructive',
      })
      return
    }

    setSubmitting(true)
    try {
      const res = await exchangeWebGiftishowCoupon({
        goodsCode: selected.goodsCode,
        phoneNumber: phoneNumber.trim(),
        agreedNonRefund: true,
      })
      toast({ title: '기프티콘 발송 완료', description: res.message })
      setSelected(null)
      setPhoneNumber('')
      setAgreedNonRefund(false)
      setActiveTab('orders')
      await loadAll()
    } catch (err: any) {
      toast({
        title: '기프티콘 교환 실패',
        description: err?.response?.data?.message || '교환 요청 중 오류가 발생했습니다.',
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <WebLoginModal />

      {/* 상단 고정 헤더 */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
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
              <Gift className="w-4 h-4 text-[#FF3B6B]" />
              기프티콘 교환소
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm" className="h-9 text-xs font-bold border-slate-200">
              <Link href="/web/rewards">
                <Sparkles className="w-3.5 h-3.5 mr-1.5 text-[#FF3B6B]" />
                무료 꿀떡 모으기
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

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* 상단 무료 꿀떡 강조 배너 */}
        <Card className="border-slate-200 bg-slate-900 text-white shadow-xs">
          <CardContent className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs text-slate-300 font-semibold">
                <Coins className="w-4 h-4 text-amber-300" />
                <span>기프티콘 교환 가능 (무료 꿀떡)</span>
              </div>
              <div className="text-3xl font-extrabold font-mono tracking-tight">
                {freeBalance.toLocaleString()} <span className="text-base font-bold text-slate-300">꿀떡</span>
              </div>
              <p className="text-xs text-slate-300 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>
                  유료 충전 꿀떡({paidBalance.toLocaleString()}개)은 부정 결제(카드깡) 방지를 위해 기프티콘 교환이 불가합니다.
                </span>
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button asChild size="sm" className="bg-[#FF3B6B] hover:bg-[#E02956] text-white font-bold text-xs h-9 px-4">
                <Link href="/web/rewards">출석·초대로 무료 꿀떡 받기</Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        {!isAuthenticated && (
          <Card className="border-pink-200 bg-[#FFF0F5]">
            <CardContent className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-800">
                <Lock className="w-4 h-4 text-[#FF3B6B] shrink-0" />
                <span>로그인하시면 보유 무료 꿀떡으로 즉시 모바일 기프티콘을 교환하실 수 있습니다.</span>
              </div>
              <Button size="sm" onClick={() => openLoginModal()} className="bg-[#FF3B6B] hover:bg-[#E02956] text-white text-xs font-bold">
                로그인하기
              </Button>
            </CardContent>
          </Card>
        )}

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'catalog' | 'orders')} className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <TabsList className="bg-slate-200/70">
              <TabsTrigger value="catalog" className="text-xs font-bold">
                교환 상품 ({filteredProducts.length})
              </TabsTrigger>
              <TabsTrigger value="orders" className="text-xs font-bold">
                내 교환 내역 ({orders.length})
              </TabsTrigger>
            </TabsList>

            {activeTab === 'catalog' && (
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="브랜드 또는 상품명 검색"
                  className="pl-8 h-9 text-xs bg-white border-slate-200"
                />
              </div>
            )}
          </div>

          <TabsContent value="catalog" className="space-y-4">
            {/* 카테고리 필터 */}
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <button
                  key={c.key}
                  onClick={() => setCategory(c.key)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                    category === c.key
                      ? 'bg-[#FF3B6B] text-white border-[#FF3B6B]'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="py-16 text-center text-sm text-slate-500">기프티쇼 비즈 상품을 불러오는 중...</div>
            ) : filteredProducts.length === 0 ? (
              <div className="py-16 text-center text-sm text-slate-500 bg-white rounded-xl border border-slate-200">
                조건에 맞는 기프티콘 상품이 없습니다.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {filteredProducts.map((item) => (
                  <Card
                    key={item.id}
                    className="border-slate-200 bg-white overflow-hidden hover:border-[#FF3B6B]/60 transition-all flex flex-col justify-between cursor-pointer"
                    onClick={() => handleOpenExchange(item)}
                  >
                    <div>
                      <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.goodsName}
                            className="w-full h-full object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="p-3.5 space-y-1">
                        <div className="text-[11px] font-semibold text-slate-500">{item.brandName}</div>
                        <h3 className="text-sm font-semibold text-slate-900 line-clamp-2">{item.goodsName}</h3>
                      </div>
                    </div>
                    <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-sm font-extrabold text-[#FF3B6B] font-mono">
                        {item.honeyPrice.toLocaleString()} 꿀떡
                      </span>
                      <span className="text-[11px] font-semibold text-slate-400">유효 {item.validDays}일</span>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="orders">
            {!isAuthenticated ? (
              <Card className="border-slate-200 bg-white">
                <CardContent className="py-12 text-center space-y-3">
                  <p className="text-sm text-slate-600">로그인 후 내 기프티콘 교환 내역을 확인할 수 있습니다.</p>
                  <Button size="sm" onClick={() => openLoginModal()} className="bg-[#FF3B6B] hover:bg-[#E02956] text-white text-xs font-bold">
                    로그인하기
                  </Button>
                </CardContent>
              </Card>
            ) : orders.length === 0 ? (
              <Card className="border-slate-200 bg-white">
                <CardContent className="py-12 text-center text-sm text-slate-500">
                  아직 교환한 기프티콘 내역이 없습니다.
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {orders.map((ord) => (
                  <Card key={ord.id} className="border-slate-200 bg-white">
                    <CardContent className="p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <Badge variant="outline" className="text-[11px] font-semibold text-slate-600 border-slate-200">
                          {ord.brandName}
                        </Badge>
                        <Badge variant="outline" className="text-[11px] font-bold bg-emerald-50 text-emerald-700 border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 mr-1" />
                          {ord.status}
                        </Badge>
                      </div>
                      <div className="text-sm font-bold text-slate-900">{ord.goodsName}</div>
                      <div className="text-xs text-slate-600 flex flex-wrap gap-x-3 gap-y-1">
                        <span>수신 번호: <strong className="font-mono">{ord.phoneNumber}</strong></span>
                        <span>차감: <strong className="font-mono text-[#FF3B6B]">{ord.honeySpent.toLocaleString()} 꿀떡</strong></span>
                      </div>
                      {ord.pinNo && (
                        <div className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-mono font-bold text-slate-900">
                          쿠폰 PIN: {ord.pinNo}
                        </div>
                      )}
                      <div className="text-[11px] text-slate-400">
                        거래번호: {ord.trId} · {new Date(ord.createdAt).toLocaleString('ko-KR')}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>

      {/* 기프티콘 교환 확인 모달 */}
      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-md bg-white">
          <DialogHeader>
            <DialogTitle className="text-base font-extrabold text-slate-900">기프티콘 교환 확인</DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              무료 꿀떡만 차감되며, 발송된 모바일 쿠폰은 취소·환불이 불가합니다.
            </DialogDescription>
          </DialogHeader>

          {selected && (
            <div className="space-y-4 py-1">
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                {selected.imageUrl ? (
                  <img src={selected.imageUrl} alt={selected.goodsName} className="w-14 h-14 rounded-lg object-cover border border-slate-200" />
                ) : null}
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-semibold text-slate-500">{selected.brandName}</div>
                  <div className="text-sm font-bold text-slate-900 truncate">{selected.goodsName}</div>
                  <div className="text-xs font-extrabold text-[#FF3B6B] font-mono mt-0.5">
                    차감 무료 꿀떡: {selected.honeyPrice.toLocaleString()} 꿀떡 (보유 {freeBalance.toLocaleString()})
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">수신 휴대폰 번호</Label>
                <Input
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="01012345678 (- 없이 또는 포함 입력)"
                  className="h-10 text-sm font-mono bg-white border-slate-200"
                />
              </div>

              <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreedNonRefund}
                  onChange={(e) => setAgreedNonRefund(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#FF3B6B]"
                />
                <span className="text-xs text-slate-700 leading-relaxed">
                  <strong>[필수]</strong> 기프티콘 교환 후 <strong>취소·환불 및 유효기간 연장 불가</strong> 규정을 확인하였으며 이에 동의합니다.
                </span>
              </label>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setSelected(null)}>
              취소
            </Button>
            <Button
              size="sm"
              disabled={!agreedNonRefund || submitting}
              onClick={handleExchangeSubmit}
              className="bg-[#FF3B6B] hover:bg-[#E02956] text-white font-bold"
            >
              {submitting ? '발송 중...' : '무료 꿀떡으로 교환하기'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
