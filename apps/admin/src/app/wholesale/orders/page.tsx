'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  Package,
  RefreshCcw,
  Send,
  Truck,
  X,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useToast } from '@/components/ui/use-toast'
import {
  batchOrderWholesale,
  getWholesaleOrders,
  seedMockWholesaleOrders,
  syncWholesaleTracking,
  type WholesaleOrderItem,
  type WholesaleOrdersResponse,
} from '@/lib/api'

type OrderTab = 'PENDING_VENDOR_ORDER' | 'ORDERED' | 'SHIPPED' | 'FAILED'

const TAB_CONFIG: Array<{ key: OrderTab; label: string }> = [
  { key: 'PENDING_VENDOR_ORDER', label: '발주 대기 (결제 필요)' },
  { key: 'ORDERED', label: '발주 완료 (송장 대기)' },
  { key: 'SHIPPED', label: '배송중 / 완료' },
  { key: 'FAILED', label: '발주 실패' },
]

export default function WholesaleOrdersPage() {
  const { toast } = useToast()

  const [activeTab, setActiveTab] = useState<OrderTab>('PENDING_VENDOR_ORDER')
  const [orders, setOrders] = useState<WholesaleOrderItem[]>([])
  const [summary, setSummary] = useState<WholesaleOrdersResponse['summary']>({
    pendingCount: 0,
    totalSupplyCost: 0,
    totalSaleAmount: 0,
    totalExpectedProfit: 0,
    byVendor: [],
  })
  const [isLoading, setIsLoading] = useState(true)
  const [selectedIds, setSelectedIds] = useState<string[]>([])

  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false)
  const [isBatchOrdering, setIsBatchOrdering] = useState(false)
  const [isSyncingTracking, setIsSyncingTracking] = useState(false)
  const [isSeedingMock, setIsSeedingMock] = useState(false)

  const loadOrders = useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await getWholesaleOrders('ALL')
      setOrders(Array.isArray(res?.items) ? res.items : [])
      if (res?.summary) setSummary(res.summary)
      setSelectedIds([])
    } catch (err: any) {
      toast({
        title: '발주 목록 조회 실패',
        description: err?.response?.data?.message || '도매 발주 주문 목록을 불러오지 못했습니다.',
        variant: 'destructive',
      })
    } finally {
      setIsLoading(false)
    }
  }, [toast])

  useEffect(() => {
    void loadOrders()
  }, [loadOrders])

  const tabOrders = useMemo(
    () => orders.filter((o) => o.vendorOrderStatus === activeTab),
    [orders, activeTab],
  )

  const tabCounts = useMemo(() => {
    const counts: Record<OrderTab, number> = {
      PENDING_VENDOR_ORDER: 0,
      ORDERED: 0,
      SHIPPED: 0,
      FAILED: 0,
    }
    orders.forEach((o) => {
      if (o.vendorOrderStatus in counts) {
        counts[o.vendorOrderStatus as OrderTab] += 1
      }
    })
    return counts
  }, [orders])

  const allTabChecked =
    tabOrders.length > 0 && tabOrders.every((o) => selectedIds.includes(o.id))

  const toggleSelectAll = () => {
    if (allTabChecked) {
      setSelectedIds([])
    } else {
      setSelectedIds(tabOrders.map((o) => o.id))
    }
  }

  const toggleOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const selectedOrders = useMemo(
    () => tabOrders.filter((o) => selectedIds.includes(o.id)),
    [tabOrders, selectedIds],
  )

  const selectedSupplyTotal = useMemo(
    () => selectedOrders.reduce((sum, o) => sum + o.supplyAmount, 0),
    [selectedOrders],
  )

  const handleSeedMock = async () => {
    setIsSeedingMock(true)
    try {
      const res = await seedMockWholesaleOrders()
      toast({
        title: '테스트 발주 대기 주문 생성',
        description: `가상 도매 위탁 주문 ${res.createdCount}건이 생성되었습니다.`,
      })
      setActiveTab('PENDING_VENDOR_ORDER')
      await loadOrders()
    } catch (err: any) {
      toast({
        title: '생성 실패',
        description: err?.response?.data?.message || '테스트 주문 생성 중 오류가 발생했습니다.',
        variant: 'destructive',
      })
    } finally {
      setIsSeedingMock(false)
    }
  }

  const handleConfirmBatchOrder = async () => {
    if (selectedIds.length === 0) return
    setIsBatchOrdering(true)
    try {
      const res = await batchOrderWholesale(selectedIds)
      toast({
        title: '도매처 일괄 발주 완료',
        description: `성공 ${res.successCount}건${res.failedCount > 0 ? `, 실패 ${res.failedCount}건` : ''} 처리되었습니다.`,
      })
      setIsConfirmModalOpen(false)
      await loadOrders()
    } catch (err: any) {
      toast({
        title: '일괄 발주 실패',
        description: err?.response?.data?.message || '도매처 발주 처리 중 오류가 발생했습니다.',
        variant: 'destructive',
      })
    } finally {
      setIsBatchOrdering(false)
    }
  }

  const handleSyncTracking = async () => {
    setIsSyncingTracking(true)
    try {
      const res = await syncWholesaleTracking()
      toast({
        title: '송장번호 동기화 완료',
        description: res.message,
      })
      await loadOrders()
    } catch (err: any) {
      toast({
        title: '송장 동기화 실패',
        description: err?.response?.data?.message || '송장번호 조회 중 오류가 발생했습니다.',
        variant: 'destructive',
      })
    } finally {
      setIsSyncingTracking(false)
    }
  }

  return (
    <div className="space-y-5 bg-slate-50/50">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">B2B 도매 자동 발주 & 송장 관리</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            고객 결제가 완료된 위탁 주문을 도매처(도매매·온채널)로 일괄 발주하고 송장번호를 자동 동기화합니다.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={isSeedingMock}
            onClick={() => void handleSeedMock()}
            className="h-9 border-slate-200 bg-white text-xs font-semibold"
          >
            {isSeedingMock ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Package className="w-3.5 h-3.5 mr-1.5" />}
            테스트 대기 주문 생성
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void loadOrders()}
            disabled={isLoading}
            className="h-9 border-slate-200 bg-white text-xs font-semibold"
          >
            <RefreshCcw className={`w-3.5 h-3.5 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
            새로고침
          </Button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-slate-200 bg-white shadow-2xs">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">발주 대기 주문</span>
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 font-mono mt-1">
              {summary.pendingCount}건
            </div>
            <div className="text-[11px] text-slate-500 mt-1">도매처 예치금 결제 필요</div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white shadow-2xs">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">총 필요 공급원가</span>
              <CreditCard className="w-4 h-4 text-sky-600" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 font-mono mt-1">
              {summary.totalSupplyCost.toLocaleString()}원
            </div>
            <div className="text-[11px] text-slate-500 mt-1">도매처별 필요 예치금 합계</div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white shadow-2xs">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">총 고객 판매가</span>
              <Package className="w-4 h-4 text-slate-600" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 font-mono mt-1">
              {summary.totalSaleAmount.toLocaleString()}원
            </div>
            <div className="text-[11px] text-slate-500 mt-1">유저 결제 합산액</div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white shadow-2xs">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">예상 순수익</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-extrabold text-emerald-700 font-mono mt-1">
              +{summary.totalExpectedProfit.toLocaleString()}원
            </div>
            <div className="text-[11px] text-emerald-600 font-semibold mt-1">판매가 - 도매 공급원가</div>
          </CardContent>
        </Card>
      </div>

      {/* Vendor Deposit Balance Strip */}
      {summary.byVendor.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {summary.byVendor.map((v) => {
            const enough = v.currentBalance >= v.requiredDeposit
            return (
              <div
                key={v.vendorCode}
                className="rounded-xl border border-slate-200 bg-white px-4 py-3 flex items-center justify-between shadow-2xs"
              >
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    {v.vendorCode === 'DOMAEMAE' ? '도매매 (DOMAEMAE)' : '온채널 (ONCHANNEL)'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    발주 대기 {v.count}건 · 필요 예치금{' '}
                    <span className="font-mono font-semibold text-slate-800">
                      {v.requiredDeposit.toLocaleString()}원
                    </span>
                  </div>
                </div>
                <Badge
                  variant="outline"
                  className={`font-mono text-xs font-bold ${
                    enough
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}
                >
                  보유 예치금 {v.currentBalance.toLocaleString()}원
                </Badge>
              </div>
            )
          })}
        </div>
      )}

      {/* Tabs & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200">
        <div className="flex items-center gap-1 overflow-x-auto">
          {TAB_CONFIG.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setActiveTab(t.key)
                setSelectedIds([])
              }}
              className={`px-4 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
                activeTab === t.key
                  ? 'border-slate-900 text-slate-900 bg-white rounded-t-lg'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label} ({tabCounts[t.key]})
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 pb-2">
          {(activeTab === 'PENDING_VENDOR_ORDER' || activeTab === 'FAILED') && (
            <Button
              size="sm"
              disabled={selectedIds.length === 0}
              onClick={() => setIsConfirmModalOpen(true)}
              className="h-9 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
            >
              <Send className="w-3.5 h-3.5 mr-1.5" />
              선택 주문 일괄 발주 및 예치금 결제 ({selectedIds.length})
            </Button>
          )}
          {activeTab === 'ORDERED' && (
            <Button
              size="sm"
              disabled={isSyncingTracking}
              onClick={() => void handleSyncTracking()}
              className="h-9 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
            >
              {isSyncingTracking ? (
                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
              ) : (
                <Truck className="w-3.5 h-3.5 mr-1.5" />
              )}
              송장번호 지금 동기화
            </Button>
          )}
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="h-10 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                {(activeTab === 'PENDING_VENDOR_ORDER' || activeTab === 'FAILED') && (
                  <th className="px-4 py-2 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={allTabChecked}
                      onChange={toggleSelectAll}
                      disabled={tabOrders.length === 0}
                      className="rounded border-slate-300"
                    />
                  </th>
                )}
                <th className="px-4 py-2">주문번호 / 도매처</th>
                <th className="px-4 py-2">상품 정보</th>
                <th className="px-4 py-2">수령인 / 배송지</th>
                <th className="px-4 py-2 text-right">공급원가 / 판매가</th>
                <th className="px-4 py-2 text-center">발주 · 송장 상태</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-xs text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-slate-400" />
                    도매 발주 내역을 불러오는 중입니다...
                  </td>
                </tr>
              )}
              {!isLoading && tabOrders.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-xs text-slate-500">
                    해당 상태의 도매 주문이 없습니다.
                  </td>
                </tr>
              )}
              {!isLoading &&
                tabOrders.map((o) => {
                  const checked = selectedIds.includes(o.id)
                  return (
                    <tr
                      key={o.id}
                      className={`h-14 transition-colors ${checked ? 'bg-sky-50/40' : 'hover:bg-slate-50/80'}`}
                    >
                      {(activeTab === 'PENDING_VENDOR_ORDER' || activeTab === 'FAILED') && (
                        <td className="px-4 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleOne(o.id)}
                            className="rounded border-slate-300"
                          />
                        </td>
                      )}
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-bold text-slate-900">{o.orderNumber}</div>
                        <div className="mt-1 flex items-center gap-1.5">
                          <Badge variant="outline" className="bg-slate-100 text-slate-700 border-slate-200 text-[10px] font-semibold">
                            {o.vendorCode === 'DOMAEMAE' ? '도매매' : '온채널'}
                          </Badge>
                          <span className="text-[11px] text-slate-400">
                            {new Date(o.createdAt).toLocaleDateString('ko-KR')}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          {o.productImage ? (
                            <img
                              src={o.productImage}
                              alt={o.productTitle}
                              className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center shrink-0">
                              <Package className="w-4 h-4 text-slate-400" />
                            </div>
                          )}
                          <div className="text-xs font-semibold text-slate-900 max-w-xs truncate">
                            {o.productTitle}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        <div className="font-semibold">
                          {o.buyerName} ({o.recipientPhone})
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-xs">{o.shippingAddress}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs">
                        <div className="font-bold text-slate-900">공급 {o.supplyAmount.toLocaleString()}원</div>
                        <div className="text-[11px] text-slate-500">
                          판매 {o.saleAmount.toLocaleString()}원 (이익 +{o.expectedProfit.toLocaleString()})
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        {o.vendorOrderStatus === 'PENDING_VENDOR_ORDER' && (
                          <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 text-[11px] font-semibold">
                            발주 대기
                          </Badge>
                        )}
                        {o.vendorOrderStatus === 'ORDERED' && (
                          <div className="space-y-1">
                            <Badge variant="outline" className="bg-sky-50 text-sky-700 border-sky-200 text-[11px] font-semibold">
                              발주 완료 (송장 대기)
                            </Badge>
                            {o.vendorOrderId && (
                              <div className="text-[10px] font-mono text-slate-500">{o.vendorOrderId}</div>
                            )}
                          </div>
                        )}
                        {o.vendorOrderStatus === 'SHIPPED' && (
                          <div className="space-y-1">
                            <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[11px] font-semibold">
                              배송중 ({o.courierCode || '택배'})
                            </Badge>
                            {o.trackingNumber && (
                              <div className="text-[11px] font-mono font-semibold text-slate-700">
                                {o.trackingNumber}
                              </div>
                            )}
                          </div>
                        )}
                        {o.vendorOrderStatus === 'FAILED' && (
                          <div className="space-y-1">
                            <Badge variant="outline" className="bg-rose-50 text-rose-700 border-rose-200 text-[11px] font-semibold">
                              <AlertTriangle className="w-3 h-3 mr-1" />
                              발주 실패
                            </Badge>
                            {o.vendorErrorMessage && (
                              <div className="text-[10px] text-rose-600 max-w-[180px] mx-auto truncate">
                                {o.vendorErrorMessage}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirm Batch Order Modal */}
      {isConfirmModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">도매처 일괄 발주 및 예치금 결제 확인</h3>
              <button
                type="button"
                onClick={() => setIsConfirmModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">선택된 발주 주문</span>
                <span className="font-bold text-slate-900 font-mono">{selectedOrders.length}건</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">총 예치금 차감 예정액 (공급원가)</span>
                <span className="font-bold text-slate-900 font-mono">{selectedSupplyTotal.toLocaleString()}원</span>
              </div>
            </div>

            <p className="text-xs text-slate-500">
              실행 시 도매처별로 주문을 자동 그룹핑하여 발주 API를 호출하며, 성공한 주문은 즉시 발주 완료 상태로 전환됩니다.
            </p>

            <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsConfirmModalOpen(false)}
                className="h-9 px-4 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
              >
                취소
              </button>
              <button
                type="button"
                disabled={isBatchOrdering}
                onClick={() => void handleConfirmBatchOrder()}
                className="h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                {isBatchOrdering && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                일괄 발주 실행
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
