/* eslint-disable @next/next/no-img-element */
'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  CheckCircle2,
  Eye,
  Package,
  Plus,
  PlusCircle,
  Radio,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
} from 'lucide-react'
import { SellerNav } from '../SellerNav'
import { resolveSellerMerchant, type SellerMerchantInfo } from '../sellerContext'
import { api } from '@/lib/api'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useToast } from '@/components/ui/use-toast'
import { ProductPreviewModal } from '@/components/market/ProductPreviewModal'

interface SellerProductItem {
  id: string
  merchantId?: string
  name: string
  description?: string
  priceKrw: number
  salePriceKrw?: number | null
  stock: number
  images: string[]
  category: string
  status: 'ACTIVE' | 'OUT_OF_STOCK' | 'HIDDEN' | string
  shippingFee: number
  detailHtml?: string | null
}

function getEffectivePrice(item: SellerProductItem): number {
  if (item.salePriceKrw !== null && item.salePriceKrw !== undefined && Number(item.salePriceKrw) > 0) {
    return Number(item.salePriceKrw)
  }
  return Number(item.priceKrw || 0)
}

function normalizeProduct(raw: any): SellerProductItem {
  return {
    id: String(raw?.id || ''),
    merchantId: raw?.merchantId ? String(raw.merchantId) : undefined,
    name: String(raw?.name || '상품'),
    description: raw?.description ? String(raw.description) : '',
    priceKrw: Number(raw?.priceKrw ?? raw?.originalPrice ?? raw?.price ?? 0),
    salePriceKrw:
      raw?.salePriceKrw !== null && raw?.salePriceKrw !== undefined
        ? Number(raw.salePriceKrw)
        : raw?.effectivePrice !== undefined
          ? Number(raw.effectivePrice)
          : null,
    stock: Number(raw?.stock ?? 0),
    images:
      Array.isArray(raw?.images) && raw.images.length > 0
        ? raw.images
        : ['https://images.unsplash.com/photo-1544025162-d76694265947?w=800'],
    category: String(raw?.category || 'FOOD'),
    status: String(raw?.status || 'ACTIVE'),
    shippingFee: Number(raw?.shippingFee ?? 0),
    detailHtml: raw?.detailHtml ?? null,
  }
}

export default function SellerLiveStudioPage() {
  const { toast } = useToast()
  const [merchant, setMerchant] = useState<SellerMerchantInfo | null>(null)
  const [myProducts, setMyProducts] = useState<SellerProductItem[]>([])
  const [pinnedIds, setPinnedIds] = useState<string[]>([])
  const [activeTab, setActiveTab] = useState<'PINNED' | 'CATALOG'>('PINNED')
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [previewProduct, setPreviewProduct] = useState<SellerProductItem | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const { merchant: resolvedMerchant, products } = await resolveSellerMerchant()
      setMerchant(resolvedMerchant)

      const normalizedProducts = (Array.isArray(products) ? products : []).map(normalizeProduct)
      setMyProducts(normalizedProducts)

      const ownIdSet = new Set(normalizedProducts.map((p) => p.id))
      let nextPinnedIds: string[] = []

      try {
        const myRes = await api.get('/api/affiliate/my-products')
        const items = Array.isArray(myRes.data?.data) ? myRes.data.data : []
        nextPinnedIds = items
          .map((entry: any) => String(entry?.product?.id || entry?.productId || ''))
          .filter((id: string) => Boolean(id) && (ownIdSet.size === 0 || ownIdSet.has(id)))
      } catch {
        // fallback to localStorage if offline
        if (typeof window !== 'undefined') {
          try {
            const raw = localStorage.getItem('mocco_seller_live_pins')
            if (raw) {
              const parsed = JSON.parse(raw)
              if (Array.isArray(parsed)) {
                nextPinnedIds = parsed.map(String).filter((id) => ownIdSet.size === 0 || ownIdSet.has(id))
              }
            }
          } catch {
            // ignore
          }
        }
      }

      setPinnedIds(nextPinnedIds)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const persistLocalPins = (ids: string[]) => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('mocco_seller_live_pins', JSON.stringify(ids))
      } catch {
        // ignore
      }
    }
  }

  const handleAddPin = async (product: SellerProductItem) => {
    if (pinnedIds.includes(product.id)) return
    setBusyId(product.id)
    try {
      await api.post('/api/affiliate/products/pick', { productId: product.id })
    } catch {
      // keep local state if API fallback
    }
    const next = [product.id, ...pinnedIds]
    setPinnedIds(next)
    persistLocalPins(next)
    setBusyId(null)
    toast({
      title: '방송 상품 담기 완료',
      description: `'${product.name}' 상품이 방송 판매 바구니에 추가되었습니다.`,
    })
  }

  const handleRemovePin = async (product: SellerProductItem) => {
    setBusyId(product.id)
    try {
      await api.delete(`/api/affiliate/my-products/${product.id}`)
    } catch {
      // keep local state if API fallback
    }
    const next = pinnedIds.filter((id) => id !== product.id)
    setPinnedIds(next)
    persistLocalPins(next)
    setBusyId(null)
    toast({
      title: '바구니에서 제거됨',
      description: `'${product.name}' 상품을 방송 판매 바구니에서 제거했습니다.`,
    })
  }

  const pinnedSet = useMemo(() => new Set(pinnedIds), [pinnedIds])

  const pinnedProducts = useMemo(() => {
    const byId = new Map(myProducts.map((p) => [p.id, p]))
    return pinnedIds.map((id) => byId.get(id)).filter((p): p is SellerProductItem => Boolean(p))
  }, [myProducts, pinnedIds])

  const activeProductsCount = useMemo(
    () => myProducts.filter((p) => p.status === 'ACTIVE').length,
    [myProducts],
  )

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return myProducts
    return myProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q),
    )
  }, [myProducts, searchQuery])

  const feeRate = Number(merchant?.feeRate ?? 9.5)

  return (
    <div className="container max-w-7xl mx-auto py-6 space-y-6">
      <SellerNav />

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-border">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs flex items-center justify-between">
              <span>방송 판매 바구니</span>
              <Radio className="w-4 h-4 text-rose-500" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold">{pinnedProducts.length}개 상품</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              라이브 방송 중 시청자 화면에 핀으로 고정할 내 상품
            </p>
          </CardContent>
        </Card>

        <Card className="border-border">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs flex items-center justify-between">
              <span>내 판매 가능 상품</span>
              <Package className="w-4 h-4 text-emerald-600" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold">{activeProductsCount}개</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              전체 등록 상품 {myProducts.length}개 중 판매중 상품
            </p>
          </CardContent>
        </Card>

        <Card className="border-border">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs flex items-center justify-between">
              <span>입점사 직접 판매 정산</span>
              <ShoppingBag className="w-4 h-4 text-slate-600" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold">수수료 {feeRate}%</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              방송 판매 매출은{' '}
              <Link href="/seller/settlements" className="underline hover:text-foreground">
                정산 내역 조회
              </Link>
              에서 통합 정산됩니다.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs + Refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('PINNED')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              activeTab === 'PINNED'
                ? 'bg-emerald-600 text-white'
                : 'bg-muted/50 text-muted-foreground hover:text-foreground'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            내 방송 판매 바구니 ({pinnedProducts.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('CATALOG')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              activeTab === 'CATALOG'
                ? 'bg-emerald-600 text-white'
                : 'bg-muted/50 text-muted-foreground hover:text-foreground'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            내 상품 목록에서 담기 ({myProducts.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild className="h-8 text-xs gap-1.5">
            <Link href="/seller/products/new">
              <Plus className="w-3.5 h-3.5" />
              신규 상품 등록
            </Link>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadData()}
            disabled={loading}
            className="h-8 text-xs gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            새로고침
          </Button>
        </div>
      </div>

      {/* Tab 1: Pinned Basket */}
      {activeTab === 'PINNED' && (
        <div className="space-y-4">
          {pinnedProducts.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-12 text-center space-y-3">
                <Radio className="w-8 h-8 mx-auto text-muted-foreground/60" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold">방송 판매 바구니가 비어 있습니다.</p>
                  <p className="text-xs text-muted-foreground">
                    등록된 내 상품 목록에서 라이브 방송에 노출할 상품을 담아주세요.
                  </p>
                </div>
                <Button size="sm" onClick={() => setActiveTab('CATALOG')} className="text-xs gap-1.5">
                  <PlusCircle className="w-3.5 h-3.5" />
                  내 상품 목록에서 담기
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {pinnedProducts.map((product) => {
                const effPrice = getEffectivePrice(product)
                return (
                  <Card key={product.id} className="overflow-hidden border-border flex flex-col">
                    <div className="aspect-[16/9] bg-muted relative overflow-hidden">
                      <img
                        src={product.images[0]}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                      <Badge className="absolute top-2.5 left-2.5 bg-slate-900/85 text-white border-none text-[11px]">
                        {product.category}
                      </Badge>
                    </div>
                    <CardContent className="p-4 flex-1 flex flex-col justify-between space-y-3">
                      <div className="space-y-1">
                        <h3 className="font-semibold text-sm line-clamp-2">{product.name}</h3>
                        <div className="flex items-baseline gap-2">
                          <span className="text-base font-bold">
                            ₩{effPrice.toLocaleString()}
                          </span>
                          {product.priceKrw > effPrice && (
                            <span className="text-xs text-muted-foreground line-through">
                              ₩{product.priceKrw.toLocaleString()}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          재고 {product.stock.toLocaleString()}개 ·{' '}
                          {product.status === 'ACTIVE' ? '판매중' : product.status}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-border">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setPreviewProduct(product)}
                          className="flex-1 h-8 text-xs gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          상세 보기
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busyId === product.id}
                          onClick={() => void handleRemovePin(product)}
                          className="h-8 text-xs text-rose-600 border-rose-200 hover:bg-rose-50 gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          빼기
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Seller's Own Product Catalog */}
      {activeTab === 'CATALOG' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 max-w-md">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="내 상품명 또는 카테고리 검색..."
                className="pl-8 h-9 text-xs"
              />
            </div>
          </div>

          {filteredCatalog.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-12 text-center space-y-3">
                <Package className="w-8 h-8 mx-auto text-muted-foreground/60" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold">
                    {myProducts.length === 0
                      ? '등록된 입점사 상품이 없습니다.'
                      : '검색 조건과 일치하는 상품이 없습니다.'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    상품 등록 후 라이브 방송 판매 바구니에 담아 시청자에게 노출할 수 있습니다.
                  </p>
                </div>
                {myProducts.length === 0 && (
                  <Button size="sm" asChild className="text-xs gap-1.5">
                    <Link href="/seller/products/new">
                      <Plus className="w-3.5 h-3.5" />
                      상품 등록하기
                    </Link>
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredCatalog.map((product) => {
                const effPrice = getEffectivePrice(product)
                const isPinned = pinnedSet.has(product.id)
                return (
                  <Card key={product.id} className="overflow-hidden border-border flex flex-col">
                    <div className="aspect-[16/9] bg-muted relative overflow-hidden">
                      <img
                        src={product.images[0]}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                      <Badge className="absolute top-2.5 left-2.5 bg-slate-900/85 text-white border-none text-[11px]">
                        {product.category}
                      </Badge>
                      {isPinned && (
                        <Badge className="absolute top-2.5 right-2.5 bg-emerald-600 text-white border-none text-[11px]">
                          방송 바구니 담김
                        </Badge>
                      )}
                    </div>
                    <CardContent className="p-4 flex-1 flex flex-col justify-between space-y-3">
                      <div className="space-y-1">
                        <h3 className="font-semibold text-sm line-clamp-2">{product.name}</h3>
                        <div className="flex items-baseline gap-2">
                          <span className="text-base font-bold">
                            ₩{effPrice.toLocaleString()}
                          </span>
                          {product.priceKrw > effPrice && (
                            <span className="text-xs text-muted-foreground line-through">
                              ₩{product.priceKrw.toLocaleString()}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          재고 {product.stock.toLocaleString()}개 ·{' '}
                          {product.status === 'ACTIVE' ? '판매중' : product.status}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-border">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setPreviewProduct(product)}
                          className="h-8 text-xs gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          미리보기
                        </Button>
                        {isPinned ? (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busyId === product.id}
                            onClick={() => void handleRemovePin(product)}
                            className="flex-1 h-8 text-xs text-emerald-700 border-emerald-200 bg-emerald-50 hover:bg-emerald-100 gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            담김 (클릭해 빼기)
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            disabled={busyId === product.id || product.status !== 'ACTIVE'}
                            onClick={() => void handleAddPin(product)}
                            className="flex-1 h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                          >
                            <PlusCircle className="w-3.5 h-3.5" />
                            방송 상품 담기
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Product Preview Modal */}
      <ProductPreviewModal
        open={Boolean(previewProduct)}
        onClose={() => setPreviewProduct(null)}
        product={
          previewProduct
            ? {
                id: previewProduct.id,
                title: previewProduct.name,
                sellerLabel: merchant?.businessName || '공식 입점사',
                vendorBadge: '입점사',
                salesTypeLabel: '입점사 직접 판매',
                category: previewProduct.category,
                price: getEffectivePrice(previewProduct),
                originalPrice: previewProduct.priceKrw,
                stock: previewProduct.stock,
                shippingFee: previewProduct.shippingFee,
                images: previewProduct.images,
                detailHtml: previewProduct.detailHtml || null,
                description: previewProduct.description || '',
              }
            : null
        }
        actions={
          previewProduct ? (
            <>
              <Link href={`/market/${previewProduct.id}`} target="_blank">
                <Button type="button" variant="outline" size="sm">
                  고객 상세페이지 보기
                </Button>
              </Link>
              {!pinnedSet.has(previewProduct.id) && previewProduct.status === 'ACTIVE' && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    void handleAddPin(previewProduct)
                    setPreviewProduct(null)
                  }}
                >
                  방송 상품 담기
                </Button>
              )}
            </>
          ) : null
        }
      />
    </div>
  )
}
