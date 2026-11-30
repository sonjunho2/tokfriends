'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  Download,
  Layers,
  Loader2,
  Package,
  RefreshCcw,
  Search,
  ShoppingBag,
  Tag,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useToast } from '@/components/ui/use-toast'
import {
  importWholesaleProducts,
  searchWholesaleProducts,
  type WholesaleMode,
  type WholesaleSalesType,
  type WholesaleSearchItem,
  type WholesaleVendorCode,
} from '@/lib/api'

const CATEGORY_OPTIONS = [
  { value: 'ALL', label: '전체 카테고리' },
  { value: 'DIGITAL', label: '디지털/가전' },
  { value: 'LIVING', label: '리빙/생활' },
  { value: 'BEAUTY', label: '뷰티/케어' },
  { value: 'FASHION', label: '패션/잡화' },
  { value: 'FOOD', label: '식품/건강' },
]

const IMPORT_CATEGORY_OPTIONS = [
  { value: 'AUTO', label: '도매처 분류 자동 적용' },
  { value: 'DIGITAL', label: '디지털/가전 (DIGITAL)' },
  { value: 'LIVING', label: '리빙/생활 (LIVING)' },
  { value: 'BEAUTY', label: '뷰티 (BEAUTY)' },
  { value: 'FASHION', label: '패션 (FASHION)' },
  { value: 'FOOD', label: '식품 (FOOD)' },
  { value: 'GENERAL', label: '기타 (GENERAL)' },
]

export default function WholesaleSourcingPage() {
  const { toast } = useToast()

  const [vendorCode, setVendorCode] = useState<WholesaleVendorCode>('DOMAEMAE')
  const [mode, setMode] = useState<WholesaleMode>('MOCK')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('ALL')
  const [sort, setSort] = useState<'popular' | 'latest' | 'price_asc'>('popular')

  const [items, setItems] = useState<WholesaleSearchItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [previewItem, setPreviewItem] = useState<WholesaleSearchItem | null>(null)

  // 일괄 등록 옵션
  const [marginRate, setMarginRate] = useState<number>(25)
  const [salesType, setSalesType] = useState<WholesaleSalesType>('GENERAL')
  const [importCategory, setImportCategory] = useState<string>('AUTO')
  const [isImporting, setIsImporting] = useState(false)

  const loadProducts = useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await searchWholesaleProducts({
        vendorCode,
        query: query.trim() || undefined,
        category,
        sort,
      })
      setItems(res.items)
      setMode(res.mode)
      setSelectedIds([])
    } catch (err: any) {
      toast({
        title: '도매 상품 조회 실패',
        description: err?.response?.data?.message || '도매처 상품 목록을 불러오지 못했습니다.',
        variant: 'destructive',
      })
    } finally {
      setIsLoading(false)
    }
  }, [vendorCode, query, category, sort, toast])

  useEffect(() => {
    void loadProducts()
  }, [loadProducts])

  const selectableItems = useMemo(
    () => items.filter((item) => !item.isRegistered),
    [items],
  )

  const allSelectableChecked =
    selectableItems.length > 0 &&
    selectableItems.every((item) => selectedIds.includes(item.vendorProductId))

  const toggleSelectAll = () => {
    if (allSelectableChecked) {
      setSelectedIds([])
    } else {
      setSelectedIds(selectableItems.map((item) => item.vendorProductId))
    }
  }

  const toggleSelectOne = (vendorProductId: string, isRegistered: boolean) => {
    if (isRegistered) return
    setSelectedIds((prev) =>
      prev.includes(vendorProductId)
        ? prev.filter((id) => id !== vendorProductId)
        : [...prev, vendorProductId],
    )
  }

  const calcSellingPrice = (supplyPrice: number) =>
    Math.round((supplyPrice * (1 + Math.max(0, marginRate) / 100)) / 100) * 100

  const handleBatchImport = async () => {
    const targets = items.filter(
      (item) => selectedIds.includes(item.vendorProductId) && !item.isRegistered,
    )
    if (targets.length === 0) {
      toast({
        title: '선택된 상품 없음',
        description: '등록할 미등록 도매 상품을 1개 이상 선택해주세요.',
        variant: 'destructive',
      })
      return
    }

    setIsImporting(true)
    try {
      const res = await importWholesaleProducts({
        vendorCode,
        marginRate,
        salesType,
        category: importCategory,
        isAutoSync: true,
        items: targets.map((t) => ({
          vendorProductId: t.vendorProductId,
          vendorOptionId: t.vendorOptionId,
          name: t.name,
          supplyPrice: t.supplyPrice,
          recommendedPrice: t.recommendedPrice,
          shippingFee: t.shippingFee,
          stock: t.stock,
          imageUrl: t.imageUrl,
          description: t.description,
          category: t.category,
        })),
      })

      toast({
        title: '모꼬 마켓 일괄 등록 완료',
        description: `신규 ${res.createdCount}건 등록 완료${res.skippedCount > 0 ? ` (중복 ${res.skippedCount}건 제외)` : ''}`,
      })
      await loadProducts()
    } catch (err: any) {
      toast({
        title: '상품 일괄 등록 실패',
        description: err?.response?.data?.message || '등록 중 오류가 발생했습니다.',
        variant: 'destructive',
      })
    } finally {
      setIsImporting(false)
    }
  }

  const registeredCount = items.filter((i) => i.isRegistered).length

  return (
    <div className="space-y-5 bg-slate-50/50">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-slate-900">B2B 도매 상품 소싱 & 일괄 등록</h1>
            <Badge
              variant="outline"
              className={`text-[11px] font-semibold ${
                mode === 'LIVE'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
            >
              {mode === 'LIVE' ? 'LIVE 실연동' : 'MOCK 테스트 모드'}
            </Badge>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            도매매·온채널 위탁 상품을 검색하고 마진율을 설정해 모꼬 마켓에 즉시 등록합니다.
          </p>
        </div>

        <Button
          size="sm"
          variant="outline"
          onClick={() => void loadProducts()}
          disabled={isLoading}
          className="h-9 border-slate-200 bg-white text-xs font-semibold"
        >
          <RefreshCcw className={`w-3.5 h-3.5 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
          새로고침
        </Button>
      </div>

      {/* Vendor Tabs */}
      <div className="flex items-center justify-between border-b border-slate-200">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setVendorCode('DOMAEMAE')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
              vendorCode === 'DOMAEMAE'
                ? 'border-slate-900 text-slate-900 bg-white rounded-t-lg'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Layers className="w-4 h-4" />
            도매매 소싱 (DOMAEMAE)
          </button>
          <button
            type="button"
            onClick={() => setVendorCode('ONCHANNEL')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
              vendorCode === 'ONCHANNEL'
                ? 'border-slate-900 text-slate-900 bg-white rounded-t-lg'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            온채널 소싱 (ONCHANNEL)
          </button>
        </div>
        <div className="hidden sm:flex items-center gap-3 text-xs text-slate-500 pb-2">
          <span>검색 결과 {items.length}건</span>
          <span>·</span>
          <span className="text-emerald-700 font-semibold">기등록 {registeredCount}건</span>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <Card className="border-slate-200 bg-white shadow-2xs">
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void loadProducts()
                }}
                placeholder="상품명, 원본 상품코드 검색..."
                className="pl-9 h-9 text-xs bg-slate-50 border-slate-200"
              />
            </div>

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700"
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as any)}
              className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700"
            >
              <option value="popular">인기순</option>
              <option value="latest">신상품순</option>
              <option value="price_asc">낮은 공급가순</option>
            </select>

            <Button
              size="sm"
              onClick={() => void loadProducts()}
              className="h-9 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4"
            >
              검색
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Batch Import Action Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant="outline" className="bg-slate-100 text-slate-800 border-slate-200 text-xs font-bold px-2.5 py-1">
            선택됨: {selectedIds.length}개
          </Badge>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-600">마진율 일괄 설정</span>
            <Input
              type="number"
              min={0}
              max={200}
              value={marginRate}
              onChange={(e) => setMarginRate(Math.max(0, Number(e.target.value)))}
              className="w-20 h-8 text-xs text-right font-mono bg-slate-50 border-slate-200"
            />
            <span className="text-xs font-semibold text-slate-600">%</span>
          </div>

          <select
            value={salesType}
            onChange={(e) => setSalesType(e.target.value as WholesaleSalesType)}
            className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700"
          >
            <option value="GENERAL">일반 마켓 등록</option>
            <option value="GROUP_BUY">공동구매 등록</option>
          </select>

          <select
            value={importCategory}
            onChange={(e) => setImportCategory(e.target.value)}
            className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700"
          >
            {IMPORT_CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <Button
          size="sm"
          disabled={selectedIds.length === 0 || isImporting}
          onClick={() => void handleBatchImport()}
          className="h-9 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4"
        >
          {isImporting ? (
            <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
          ) : (
            <Download className="w-3.5 h-3.5 mr-1.5" />
          )}
          선택 상품 모꼬에 일괄 등록 ({selectedIds.length})
        </Button>
      </div>

      {/* Product Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="h-10 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="px-4 py-2 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={allSelectableChecked}
                    onChange={toggleSelectAll}
                    disabled={selectableItems.length === 0}
                    className="rounded border-slate-300"
                  />
                </th>
                <th className="px-4 py-2">상품 정보 / 원본 코드</th>
                <th className="px-4 py-2">분류</th>
                <th className="px-4 py-2 text-right">도매 공급가</th>
                <th className="px-4 py-2 text-right">권장 소비자가</th>
                <th className="px-4 py-2 text-right">예상 판매가 ({marginRate}%)</th>
                <th className="px-4 py-2 text-center">재고 / 배송비</th>
                <th className="px-4 py-2 text-center">모꼬 연동 상태</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading && (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-xs text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-slate-400" />
                    도매처 상품 카탈로그를 불러오는 중입니다...
                  </td>
                </tr>
              )}
              {!isLoading && items.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-xs text-slate-500">
                    검색 조건에 해당하는 도매 상품이 없습니다.
                  </td>
                </tr>
              )}
              {!isLoading &&
                items.map((item) => {
                  const checked = selectedIds.includes(item.vendorProductId)
                  const predictedPrice = calcSellingPrice(item.supplyPrice)
                  const estMarginAmt = predictedPrice - item.supplyPrice
                  const estMarginPct =
                    predictedPrice > 0 ? Math.round((estMarginAmt / predictedPrice) * 100) : 0

                  return (
                    <tr
                      key={item.vendorProductId}
                      onClick={() => setPreviewItem(item)}
                      className={`h-14 cursor-pointer transition-colors ${
                        item.isRegistered
                          ? 'bg-slate-50/90 opacity-80'
                          : checked
                          ? 'bg-sky-50/40'
                          : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="px-4 py-3 text-center" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={item.isRegistered}
                          onChange={() => toggleSelectOne(item.vendorProductId, item.isRegistered)}
                          className="rounded border-slate-300 disabled:opacity-40"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {item.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              className="w-11 h-11 rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-100"
                            />
                          ) : (
                            <div className="w-11 h-11 rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center shrink-0">
                              <Package className="w-5 h-5 text-slate-400" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-semibold text-slate-900 truncate max-w-md">
                              {item.name}
                            </div>
                            <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500 font-mono">
                              <span>{item.vendorProductId}</span>
                              <span>·</span>
                              <span>옵션 {item.options?.length || 1}개</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className="bg-slate-100 text-slate-600 border-slate-200 text-[11px] font-semibold">
                          <Tag className="w-3 h-3 mr-1" />
                          {item.category}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-700">
                        {item.supplyPrice.toLocaleString()}원
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-500">
                        {item.recommendedPrice.toLocaleString()}원
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="font-mono text-xs font-bold text-slate-900">
                          {predictedPrice.toLocaleString()}원
                        </div>
                        <div className="text-[10px] font-semibold text-emerald-600 font-mono">
                          +{estMarginAmt.toLocaleString()}원 ({estMarginPct}%)
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center text-[11px] text-slate-600 font-mono">
                        <div>재고 {item.stock}개</div>
                        <div className="text-slate-400">
                          {item.shippingFee === 0 ? '무료배송' : `배송 ${item.shippingFee.toLocaleString()}원`}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        {item.isRegistered ? (
                          <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[11px] font-semibold">
                            <CheckCircle2 className="w-3 h-3 mr-1" />
                            모꼬 등록됨
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-slate-100 text-slate-600 border-slate-200 text-[11px] font-semibold">
                            미등록
                          </Badge>
                        )}
                      </td>
                    </tr>
                  )
                })}
            </tbody>
          </table>
        </div>
      </div>
      {/* 도매 상품 상세 미리보기 모달 */}
      {previewItem && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">도매 상품 상세 미리보기</h3>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="text-slate-400 hover:text-slate-700 text-xs font-bold"
              >
                닫기
              </button>
            </div>

            <div className="flex gap-4 items-start">
              {previewItem.imageUrl ? (
                <img
                  src={previewItem.imageUrl}
                  alt={previewItem.name}
                  className="w-24 h-24 rounded-xl object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-24 h-24 rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-center shrink-0">
                  <Package className="w-7 h-7 text-slate-400" />
                </div>
              )}
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <Badge variant="outline" className="bg-slate-100 text-slate-700 border-slate-200 text-[10px]">
                    {previewItem.vendorCode === 'DOMAEMAE' ? '도매매' : '온채널'} · {previewItem.vendorProductId}
                  </Badge>
                  <Badge variant="outline" className="bg-slate-100 text-slate-600 border-slate-200 text-[10px]">
                    {previewItem.category}
                  </Badge>
                </div>
                <div className="text-sm font-bold text-slate-900">{previewItem.name}</div>
                <div className="text-xs text-slate-500">
                  재고 {previewItem.stock}개 ·{' '}
                  {previewItem.shippingFee === 0 ? '무료배송' : `배송비 ${previewItem.shippingFee.toLocaleString()}원`}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div>
                <div className="text-[11px] text-slate-500">도매 공급가</div>
                <div className="text-xs font-bold font-mono text-slate-900 mt-0.5">
                  {previewItem.supplyPrice.toLocaleString()}원
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">예상 판매가 ({marginRate}%)</div>
                <div className="text-xs font-bold font-mono text-slate-900 mt-0.5">
                  {calcSellingPrice(previewItem.supplyPrice).toLocaleString()}원
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">예상 순수익</div>
                <div className="text-xs font-bold font-mono text-emerald-700 mt-0.5">
                  +{(calcSellingPrice(previewItem.supplyPrice) - previewItem.supplyPrice).toLocaleString()}원
                </div>
              </div>
            </div>

            {previewItem.options && previewItem.options.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-700">옵션 구성 ({previewItem.options.length}종)</div>
                <div className="max-h-28 overflow-y-auto space-y-1">
                  {previewItem.options.map((opt) => (
                    <div
                      key={opt.optionId}
                      className="flex justify-between text-xs px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200"
                    >
                      <span className="text-slate-700">{opt.optionName}</span>
                      <span className="font-mono text-slate-500">
                        {opt.extraPrice > 0 ? `+${opt.extraPrice.toLocaleString()}원 · ` : ''}재고 {opt.stock}개
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed">
              {previewItem.description}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="h-9 px-4 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
              >
                닫기
              </button>
              {!previewItem.isRegistered && (
                <button
                  type="button"
                  onClick={() => {
                    toggleSelectOne(previewItem.vendorProductId, previewItem.isRegistered)
                    setPreviewItem(null)
                  }}
                  className="h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                >
                  {selectedIds.includes(previewItem.vendorProductId) ? '선택 해제' : '이 상품 선택하기'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
