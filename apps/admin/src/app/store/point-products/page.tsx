'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Coins, Gift, KeyRound, RefreshCcw, RotateCw, Wallet } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/use-toast'
import {
  getAdminGiftishowBizMoney,
  getAdminGiftishowOrders,
  getAdminGiftishowProducts,
  resendAdminGiftishowOrder,
  syncAdminGiftishowProducts,
  updateAdminGiftishowProduct,
  type GiftishowOrderItem,
  type GiftishowProductItem,
} from '@/lib/api'
import StoreProductsPage from '../page'

export default function PointProductsPage() {
  const { toast } = useToast()
  const [products, setProducts] = useState<GiftishowProductItem[]>([])
  const [orders, setOrders] = useState<GiftishowOrderItem[]>([])
  const [bizMoney, setBizMoney] = useState(0)
  const [isLowBizMoney, setIsLowBizMoney] = useState(false)
  const [mode, setMode] = useState<'MOCK' | 'LIVE'>('MOCK')
  const [loading, setLoading] = useState(false)
  const [syncing, setSyncing] = useState(false)

  const loadGiftishow = useCallback(async () => {
    setLoading(true)
    try {
      const [prodRes, bizRes, ordRes] = await Promise.all([
        getAdminGiftishowProducts(),
        getAdminGiftishowBizMoney(),
        getAdminGiftishowOrders(),
      ])
      setProducts(prodRes.items || [])
      setMode(prodRes.mode || bizRes.mode || 'MOCK')
      setBizMoney(bizRes.bizMoneyBalance ?? 0)
      setIsLowBizMoney(Boolean(bizRes.isLowBalance))
      setOrders(ordRes.items || [])
    } catch {
      // ignore initial error
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadGiftishow()
  }, [loadGiftishow])

  const handleSync = async () => {
    setSyncing(true)
    try {
      const res = await syncAdminGiftishowProducts()
      setProducts(res.items || [])
      toast({ title: '상품 동기화 완료', description: res.message })
    } catch {
      toast({ title: '동기화 실패', description: '기프티쇼 비즈 상품 동기화에 실패했습니다.', variant: 'destructive' })
    } finally {
      setSyncing(false)
    }
  }

  const handleToggleVisible = async (item: GiftishowProductItem) => {
    try {
      const res = await updateAdminGiftishowProduct(item.id, { isVisible: !item.isVisible })
      setProducts((prev) => prev.map((p) => (p.id === item.id ? res.data : p)))
      toast({ title: '노출 상태 변경', description: `${item.goodsName} 노출이 ${!item.isVisible ? 'ON' : 'OFF'} 되었습니다.` })
    } catch {
      toast({ title: '변경 실패', variant: 'destructive' })
    }
  }

  const handleResend = async (order: GiftishowOrderItem) => {
    try {
      const res = await resendAdminGiftishowOrder(order.id)
      toast({ title: '재발송 완료', description: res.message })
      void loadGiftishow()
    } catch {
      toast({ title: '재발송 실패', variant: 'destructive' })
    }
  }

  return (
    <div className="space-y-4">
      <Tabs defaultValue="iap" className="space-y-4">
        <TabsList className="bg-slate-100">
          <TabsTrigger value="iap" className="gap-1.5 text-xs font-semibold">
            <Coins className="w-3.5 h-3.5" />
            인앱 꿀떡 충전 상품
          </TabsTrigger>
          <TabsTrigger value="giftishow" className="gap-1.5 text-xs font-semibold">
            <Gift className="w-3.5 h-3.5" />
            기프티쇼 비즈 기프티콘 관리
          </TabsTrigger>
        </TabsList>

        <TabsContent value="iap">
          <StoreProductsPage />
        </TabsContent>

        <TabsContent value="giftishow" className="space-y-4">
          <Card className="border-slate-200 bg-white">
            <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-base font-bold text-slate-900">
                    기프티쇼 비즈 (무료 꿀떡 전용 교환소) 관리
                  </CardTitle>
                  <Badge
                    variant="outline"
                    className={
                      mode === 'LIVE'
                        ? 'text-[11px] font-semibold bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'text-[11px] font-semibold bg-amber-50 text-amber-700 border-amber-200'
                    }
                  >
                    {mode === 'LIVE' ? 'LIVE 연동됨' : 'MOCK 모드'}
                  </Badge>
                  <Button asChild variant="outline" size="sm" className="h-7 text-[11px] px-2.5 border-slate-200">
                    <Link href="/settings#commerce-api">
                      <KeyRound className="w-3 h-3 mr-1" />
                      API 키 설정
                    </Link>
                  </Button>
                </div>
                <CardDescription className="text-xs text-slate-500 mt-1">
                  무료 꿀떡(freeHoneyBalance)으로만 교환 가능한 기프티콘 상품 동기화, 노출 제어 및 발송 이력을 관리합니다. (유료 충전 꿀떡 사용 불가)
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <div
                  className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs ${
                    isLowBizMoney ? 'border-rose-300 bg-rose-50' : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <Wallet className={`w-3.5 h-3.5 ${isLowBizMoney ? 'text-rose-600' : 'text-emerald-600'}`} />
                  <span className="text-slate-600">비즈머니 예치금:</span>
                  <span className="font-bold text-slate-900 font-mono">₩{bizMoney.toLocaleString()}</span>
                  {isLowBizMoney && (
                    <Badge className="bg-rose-600 text-white text-[10px] font-bold px-1.5 py-0 border-none">
                      비즈머니 충전 필요
                    </Badge>
                  )}
                </div>
                <Button variant="outline" size="sm" onClick={loadGiftishow} disabled={loading} className="h-8 text-xs">
                  <RefreshCcw className={`w-3.5 h-3.5 mr-1 ${loading ? 'animate-spin' : ''}`} />
                  새로고침
                </Button>
                <Button size="sm" onClick={handleSync} disabled={syncing} className="h-8 text-xs">
                  <RotateCw className={`w-3.5 h-3.5 mr-1 ${syncing ? 'animate-spin' : ''}`} />
                  상품 동기화
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="rounded-lg border border-slate-200 overflow-x-auto">
                <Table>
                  <TableHeader className="bg-slate-50">
                    <TableRow>
                      <TableHead className="text-xs">상품명 / 브랜드</TableHead>
                      <TableHead className="text-xs">카테고리</TableHead>
                      <TableHead className="text-xs text-right">실제가(KRW)</TableHead>
                      <TableHead className="text-xs text-right">교환 무료 꿀떡</TableHead>
                      <TableHead className="text-xs text-center">유효기간</TableHead>
                      <TableHead className="text-xs text-center">앱 노출</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {products.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            {item.imageUrl ? (
                              <img src={item.imageUrl} alt={item.goodsName} className="w-9 h-9 rounded-md object-cover border border-slate-200" />
                            ) : null}
                            <div>
                              <div className="text-xs font-semibold text-slate-900">{item.goodsName}</div>
                              <div className="text-[11px] text-slate-500">{item.brandName} · {item.goodsCode}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-slate-600">{item.category}</TableCell>
                        <TableCell className="text-xs text-right font-mono">₩{item.realPrice.toLocaleString()}</TableCell>
                        <TableCell className="text-xs text-right font-bold text-amber-700 font-mono">
                          {item.honeyPrice.toLocaleString()} 꿀떡
                        </TableCell>
                        <TableCell className="text-xs text-center text-slate-600">{item.validDays}일</TableCell>
                        <TableCell className="text-center">
                          <Switch checked={item.isVisible} onCheckedChange={() => handleToggleVisible(item)} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-bold text-slate-900">최근 기프티콘 발송 이력</h3>
                <div className="rounded-lg border border-slate-200 overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-slate-50">
                      <TableRow>
                        <TableHead className="text-xs">거래번호 / 일시</TableHead>
                        <TableHead className="text-xs">상품명</TableHead>
                        <TableHead className="text-xs">수신 번호</TableHead>
                        <TableHead className="text-xs text-right">차감 무료 꿀떡</TableHead>
                        <TableHead className="text-xs text-center">상태</TableHead>
                        <TableHead className="text-xs text-right">관리</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {orders.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center py-6 text-xs text-slate-500">
                            발송된 기프티콘 이력이 없습니다.
                          </TableCell>
                        </TableRow>
                      ) : (
                        orders.map((ord) => (
                          <TableRow key={ord.id}>
                            <TableCell>
                              <div className="text-xs font-mono text-slate-800">{ord.trId}</div>
                              <div className="text-[11px] text-slate-500">{new Date(ord.createdAt).toLocaleString()}</div>
                            </TableCell>
                            <TableCell className="text-xs font-medium text-slate-900">
                              [{ord.brandName}] {ord.goodsName}
                            </TableCell>
                            <TableCell className="text-xs font-mono text-slate-700">{ord.phoneNumber}</TableCell>
                            <TableCell className="text-xs text-right font-mono text-amber-700">
                              {ord.honeySpent.toLocaleString()} 꿀떡
                            </TableCell>
                            <TableCell className="text-center">
                              <Badge variant="outline" className="text-[11px]">
                                {ord.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button variant="outline" size="sm" className="h-7 text-[11px]" onClick={() => handleResend(ord)}>
                                재발송
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
