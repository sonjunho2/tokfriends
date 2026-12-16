/* eslint-disable @next/next/no-img-element */
'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import {
  Package,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Trash2,
  Edit2,
  Save,
  X,
  Upload,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/components/ui/use-toast'
import { STANDARD_CATEGORIES, getCategoryLabel, resolveStandardCategory } from '@/lib/categories'
import { SellerNav } from '../SellerNav'
import { api } from '@/lib/api'
import { resolveSellerMerchant } from '../sellerContext'
import { ProductPreviewModal } from '@/components/market/ProductPreviewModal'
import { AffiliateOutreachModal, type OutreachProductTarget } from '@/components/affiliate/AffiliateOutreachModal'
import { AffiliateNegotiationPanel } from '@/components/affiliate/AffiliateNegotiationPanel'

interface ProductItem {
  id: string
  merchantId: string
  name: string
  description: string
  priceKrw: number
  salePriceKrw?: number
  stock: number
  images: string[]
  category: string
  status: 'ACTIVE' | 'OUT_OF_STOCK' | 'HIDDEN'
  shippingFee: number
  createdAt: string
  salesType?: 'GENERAL' | 'GROUP_BUY'
  hasOptions?: boolean
  options?: { id: string; name: string; additionalPrice: number; stock: number }[]
}

export default function SellerProductsPage() {
  const { toast } = useToast()
  const [products, setProducts] = useState<ProductItem[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [sellerTab, setSellerTab] = useState<'products' | 'affiliate'>('products')
  const [outreachProduct, setOutreachProduct] = useState<OutreachProductTarget | null>(null)

  // Register Modal State
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [previewProduct, setPreviewProduct] = useState<ProductItem | null>(null)
  const [formData, setFormData] = useState({
    name: '',
    category: 'FOOD',
    salesType: 'GENERAL' as 'GENERAL' | 'GROUP_BUY',
    priceKrw: '',
    salePriceKrw: '',
    stock: '100',
    shippingFee: '3000',
    imageUrl: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600',
    description: '',
  })
  const [submitting, setSubmitting] = useState(false)

  // Edit stock inline
  const [merchantId, setMerchantId] = useState('')
  const [editingStockId, setEditingStockId] = useState<string | null>(null)
  const [stockInput, setStockInput] = useState<number>(0)

  const fetchProducts = async () => {
    setLoading(true)
    try {
      let baseList: ProductItem[] = []
      const { merchant, products: myProducts } = await resolveSellerMerchant()
      if (merchant?.id) {
        setMerchantId(merchant.id)
      }
      if (myProducts.length > 0) {
        baseList = myProducts
      } else {
        // Fallback default merchant products
        baseList = [
          {
            id: 'np-001',
            merchantId: 'mer-001',
            name: '[입점사상시] 제주 산지직송 프리미엄 1등급 흑돼지 오겹살 1kg',
            description: '제주 청정 농가에서 당일 도축 후 신선 포장 발송하는 1등급 명품 흑돼지 오겹살입니다.',
            priceKrw: 38000,
            salePriceKrw: 32900,
            stock: 150,
            images: ['https://images.unsplash.com/photo-1544025162-d76694265947?w=600'],
            category: 'FOOD',
            status: 'ACTIVE',
            shippingFee: 3000,
            createdAt: '2026-10-15',
            hasOptions: true,
            options: [
              { id: 'opt-1', name: '오겹살 500g', additionalPrice: 0, stock: 90 },
              { id: 'opt-2', name: '오겹살 1kg (+14,000원)', additionalPrice: 14000, stock: 60 },
            ],
          },
          {
            id: 'np-002',
            merchantId: 'mer-001',
            name: '[입점사상시] 제주 유기농 감귤 착즙 원액주스 1000ml (3병 세트)',
            description: '물 한 방울 섞지 않은 무가당 100% 제주 감귤 순수 착즙 프리미엄 주스입니다.',
            priceKrw: 29000,
            salePriceKrw: 24900,
            stock: 80,
            images: ['https://images.unsplash.com/photo-1613478223719-2ab802602423?w=600'],
            category: 'FOOD',
            status: 'ACTIVE',
            shippingFee: 0,
            createdAt: '2026-10-17',
          },
        ]
      }

      if (typeof window !== 'undefined') {
        try {
          const custom = JSON.parse(localStorage.getItem('mocco_custom_products') || '[]')
          if (Array.isArray(custom) && custom.length > 0) {
            const mapped: ProductItem[] = custom.map((c: any) => ({
              id: c.id,
              merchantId: 'mer-001',
              name: c.name,
              description: c.description || c.name,
              priceKrw: c.originalPrice || c.price,
              salePriceKrw: c.price,
              stock: c.stock || 50,
              images: c.images || [],
              category: c.category || 'FOOD',
              status: 'ACTIVE',
              shippingFee: c.shippingFee || 0,
              createdAt: (c.createdAt || new Date().toISOString()).split('T')[0],
              hasOptions: c.hasOptions,
              options: c.options,
            }))
            const existingIds = new Set(mapped.map((m) => m.id))
            baseList = [...mapped, ...baseList.filter((b) => !existingIds.has(b.id))]
          }
        } catch (storageErr) {
          console.warn('Failed to parse mocco_custom_products', storageErr)
        }
      }

      setProducts(baseList)
    } catch (err: any) {
      console.warn('Fallback products:', err?.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchProducts()
  }, [])

  // Delete Product
  const handleDeleteProduct = (productId: string, productName: string) => {
    if (!confirm(`[${productName}] 상품을 카탈로그에서 완전히 삭제하시겠습니까?`)) return
    try {
      const custom = JSON.parse(localStorage.getItem('mocco_custom_products') || '[]')
      const filtered = custom.filter((item: any) => item.id !== productId)
      localStorage.setItem('mocco_custom_products', JSON.stringify(filtered))
    } catch (err) {
      console.warn(err)
    }
    setProducts((prev) => prev.filter((p) => p.id !== productId))
    toast({
      title: '상품 삭제 완료',
      description: `[${productName}] 상품이 정상적으로 삭제되었습니다.`,
    })
  }

  // Toggle Sold-out (OUT_OF_STOCK <-> ACTIVE)
  const toggleSoldOut = async (productId: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'OUT_OF_STOCK' ? 'ACTIVE' : 'OUT_OF_STOCK'
    try {
      await api.put(`/api/merchants/products/${productId}`, {
        status: nextStatus,
        ...(merchantId ? { merchantId } : {}),
      })
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, status: nextStatus } : p))
      )
      toast({
        title: nextStatus === 'OUT_OF_STOCK' ? '품절 처리 완료' : '판매 개시 완료',
        description: `상품 상태가 [${nextStatus === 'OUT_OF_STOCK' ? '품절' : '판매중'}]으로 변경되었습니다.`,
      })
    } catch {
      // Local optimistic update
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, status: nextStatus } : p))
      )
      toast({
        title: '상태 변경 완료',
        description: `상품 상태가 업데이트되었습니다.`,
      })
    }
  }

  // Update Stock Inline
  const saveStock = async (productId: string) => {
    try {
      await api.put(`/api/merchants/products/${productId}`, {
        stock: stockInput,
        ...(merchantId ? { merchantId } : {}),
      })
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, stock: stockInput } : p))
      )
      setEditingStockId(null)
      toast({
        title: '재고 수량 수정 완료',
        description: `재고가 ${stockInput}개로 수정되었습니다.`,
      })
    } catch {
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, stock: stockInput } : p))
      )
      setEditingStockId(null)
      toast({
        title: '재고 수정 완료',
        description: `재고가 업데이트되었습니다.`,
      })
    }
  }

  // Handle New Product Submission
  const handleRegisterProduct = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name.trim() || !formData.priceKrw) {
      toast({
        title: '입력 오류',
        description: '상품명과 가격을 정확히 입력해주세요.',
        variant: 'destructive',
      })
      return
    }

    setSubmitting(true)
    try {
      const payload = {
        name: formData.name.trim(),
        description: formData.description.trim() || formData.name,
        category: formData.category,
        salesType: formData.salesType,
        priceKrw: Number(formData.priceKrw),
        salePriceKrw: formData.salePriceKrw ? Number(formData.salePriceKrw) : Number(formData.priceKrw),
        stock: Number(formData.stock || 100),
        shippingFee: Number(formData.shippingFee || 0),
        images: formData.imageUrl.trim() ? [formData.imageUrl.trim()] : ['https://images.unsplash.com/photo-1544025162-d76694265947?w=600'],
        ownerType: 'MERCHANT',
        isHqDirect: false,
        ...(merchantId ? { merchantId } : {}),
      }

      const res = await api.post('/merchants/products', payload)
      if (res.data?.product) {
        setProducts((prev) => [res.data.product, ...prev])
      } else {
        // Fallback create
        const newP: ProductItem = {
          id: `np-${Date.now()}`,
          merchantId: merchantId || 'unknown',
          name: payload.name,
          description: payload.description,
          priceKrw: payload.priceKrw,
          salePriceKrw: payload.salePriceKrw,
          stock: payload.stock,
          images: payload.images,
          category: payload.category,
          status: 'ACTIVE',
          shippingFee: payload.shippingFee,
          createdAt: new Date().toISOString().split('T')[0],
        }
        setProducts((prev) => [newP, ...prev])
      }

      toast({
        title: '일반 상품 등록 완료',
        description: '새로운 B2C 상품이 등록되어 모바일 마켓에 즉시 노출됩니다.',
      })

      setIsModalOpen(false)
      setFormData({
        name: '',
        category: 'FOOD',
        salesType: 'GENERAL',
        priceKrw: '',
        salePriceKrw: '',
        stock: '100',
        shippingFee: '3000',
        imageUrl: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600',
        description: '',
      })
    } catch (err: any) {
      toast({
        title: '등록 실패',
        description: err?.message || '상품 등록 중 오류가 발생했습니다.',
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  // Filtered
  const filteredProducts = products.filter((p) => {
    const matchCat = categoryFilter === 'ALL' || resolveStandardCategory(p.category, p.name) === categoryFilter
    const matchSearch =
      !search.trim() ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.description.toLowerCase().includes(search.toLowerCase())
    return matchCat && matchSearch
  })

  return (
    <div className="container max-w-7xl mx-auto py-6 space-y-6">
      <SellerNav />

      {/* Header and Add Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold">B2C 일반 상품 및 재고 관리</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            등록된 일반 상품의 상시 판매가, 재고 현황, 품절 여부를 실시간으로 제어합니다.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/seller/products/new">
            <Button className="gap-1.5 shadow-sm bg-indigo-600 hover:bg-indigo-500 text-white font-bold">
              <Plus className="w-4 h-4" />
              신규 상품 정식 등록 (공정위 고시/상세페이지)
            </Button>
          </Link>
        </div>
      </div>

      {/* 탭 전환: 상품 목록 vs 제휴 제안 & 커미션 협상함 */}
      <div className="flex flex-wrap items-center gap-2 border-b pb-3">
        <Button
          size="sm"
          variant={sellerTab === 'products' ? 'default' : 'outline'}
          onClick={() => setSellerTab('products')}
          className={sellerTab === 'products' ? 'bg-slate-900 text-white' : ''}
        >
          내 상품 목록
        </Button>
        <Button
          size="sm"
          variant={sellerTab === 'affiliate' ? 'default' : 'outline'}
          onClick={() => setSellerTab('affiliate')}
          className={
            sellerTab === 'affiliate'
              ? 'bg-[#FF3B6B] hover:bg-[#e62e5c] text-white font-semibold'
              : 'border-[#FF3B6B]/40 text-[#FF3B6B] hover:bg-rose-50 font-semibold'
          }
        >
          제휴 제안 &amp; 커미션 협상함
        </Button>
      </div>

      {sellerTab === 'affiliate' ? (
        <AffiliateNegotiationPanel
          scope="SELLER"
          actorRole="PARTNER"
          sellerId={merchantId || undefined}
          title="입점사 제휴 제안 & 커미션 협상함"
          description="스트리머에게 판매 제안했거나 신청받은 상품의 커미션을 재제안하고 최종 합의 수락합니다."
        />
      ) : (
        <>
      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="상품명 또는 설명 검색..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 text-sm"
          />
        </div>
        <div className="flex items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-xs font-medium"
          >
            <option value="ALL">전체 카테고리</option>
            {STANDARD_CATEGORIES.map((cat) => (
              <option key={cat.code} value={cat.code}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Products Table */}
      <Card className="border-border">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase bg-muted/40 border-b border-border">
                <tr>
                  <th className="px-5 py-3 font-semibold">상품 정보</th>
                  <th className="px-5 py-3 font-semibold">카테고리</th>
                  <th className="px-5 py-3 font-semibold text-right">정상가 / 판매가</th>
                  <th className="px-5 py-3 font-semibold text-center">재고 수량</th>
                  <th className="px-5 py-3 font-semibold text-right">배송비</th>
                  <th className="px-5 py-3 font-semibold text-center">상태</th>
                  <th className="px-5 py-3 font-semibold text-right">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredProducts.map((p) => {
                  const isEditingStock = editingStockId === p.id
                  return (
                    <tr
                      key={p.id}
                      onClick={() => setPreviewProduct(p)}
                      className="hover:bg-muted/20 cursor-pointer"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <img
                            src={p.images[0] || 'https://images.unsplash.com/photo-1544025162-d76694265947?w=120'}
                            alt={p.name}
                            className="w-12 h-12 rounded-lg object-cover border border-border bg-muted shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-foreground line-clamp-1 flex items-center gap-2">
                              <span>{p.name}</span>
                              {p.salesType === 'GROUP_BUY' && (
                                <Badge variant="outline" className="text-[10px] bg-rose-50 text-rose-700 border-rose-200 shrink-0 font-bold px-1.5 py-0">
                                  공동구매
                                </Badge>
                              )}
                              {p.hasOptions && p.options && p.options.length > 0 && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] bg-indigo-50 text-indigo-700 border-indigo-200 shrink-0 font-bold px-1.5 py-0"
                                >
                                  옵션 {p.options.length}종
                                </Badge>
                              )}
                            </div>
                            <div className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                              {p.description}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5">
                        <Badge variant="outline" className="text-xs">
                          {getCategoryLabel(p.category)}
                        </Badge>
                      </td>

                      <td className="px-5 py-3.5 text-right font-mono">
                        {p.salePriceKrw && p.salePriceKrw < p.priceKrw ? (
                          <>
                            <div className="font-bold text-primary">
                              {p.salePriceKrw.toLocaleString()}원
                            </div>
                            <div className="text-xs text-muted-foreground line-through">
                              {p.priceKrw.toLocaleString()}원
                            </div>
                          </>
                        ) : (
                          <div className="font-bold">{p.priceKrw.toLocaleString()}원</div>
                        )}
                      </td>

                      <td className="px-5 py-3.5 text-center font-mono">
                        {isEditingStock ? (
                          <div className="flex items-center justify-center gap-1.5">
                            <Input
                              type="number"
                              value={stockInput}
                              onChange={(e) => setStockInput(Number(e.target.value))}
                              className="w-20 h-7 text-xs text-center font-mono"
                            />
                            <Button
                              size="sm"
                              className="h-7 w-7 p-0"
                              onClick={() => saveStock(p.id)}
                            >
                              <Save className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 w-7 p-0"
                              onClick={() => setEditingStockId(null)}
                            >
                              <X className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-center gap-1.5">
                            <span className={`font-semibold ${p.stock <= 5 ? 'text-rose-500 font-bold' : ''}`}>
                              {p.stock.toLocaleString()}개
                            </span>
                            <button
                              onClick={() => {
                                setEditingStockId(p.id)
                                setStockInput(p.stock)
                              }}
                              className="text-muted-foreground hover:text-foreground"
                              title="재고 수정"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>

                      <td className="px-5 py-3.5 text-right font-mono text-xs text-muted-foreground">
                        {p.shippingFee === 0 ? '무료배송' : `${p.shippingFee.toLocaleString()}원`}
                      </td>

                      <td className="px-5 py-3.5 text-center">
                        {p.status === 'ACTIVE' && (
                          <Badge className="bg-emerald-500/15 text-emerald-500 border-emerald-500/30">
                            판매중
                          </Badge>
                        )}
                        {p.status === 'OUT_OF_STOCK' && (
                          <Badge className="bg-rose-500/15 text-rose-500 border-rose-500/30">
                            품절 (일시중단)
                          </Badge>
                        )}
                        {p.status === 'HIDDEN' && (
                          <Badge variant="outline">비노출</Badge>
                        )}
                      </td>

                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setOutreachProduct({
                                id: p.id,
                                name: p.name,
                                price: p.salePriceKrw || p.priceKrw,
                                defaultCommissionRate: 10,
                                sellerId: merchantId || undefined,
                              })
                            }
                            className="h-7 text-xs gap-1 border-rose-200 text-[#FF3B6B] hover:bg-rose-50 font-semibold"
                          >
                            스트리머에게 판매 제안
                          </Button>
                          <Link href={`/seller/products/new?edit=${p.id}`}>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs gap-1 border-indigo-200 text-indigo-700 hover:bg-indigo-50 font-semibold"
                            >
                              <Edit2 className="w-3 h-3" />
                              수정
                            </Button>
                          </Link>

                          <Button
                            size="sm"
                            variant={p.status === 'OUT_OF_STOCK' ? 'default' : 'outline'}
                            onClick={() => toggleSoldOut(p.id, p.status)}
                            className="h-7 text-xs gap-1"
                          >
                            {p.status === 'OUT_OF_STOCK' ? (
                              <>
                                <Eye className="w-3 h-3" />
                                판매 재개
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3 h-3" />
                                품절 설정
                              </>
                            )}
                          </Button>

                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeleteProduct(p.id, p.name)}
                            className="h-7 w-7 p-0 text-muted-foreground hover:text-rose-600 hover:bg-rose-50"
                            title="상품 삭제"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* New Product Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-card border border-border rounded-xl max-w-xl w-full p-6 shadow-2xl relative my-8 animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute right-4 top-4 text-muted-foreground hover:text-foreground"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="mb-5">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <Package className="w-5 h-5 text-primary" />
                신규 B2C 일반 상품 등록
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                등록 즉시 모꼬 모바일 마켓 상시 탭에 상품이 노출됩니다.
              </p>
            </div>

            <form onSubmit={handleRegisterProduct} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold mb-1 text-muted-foreground">상품명 *</label>
                <Input
                  required
                  placeholder="예: [입점사상시] 제주 유기농 당근 3kg 산지직송"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1 text-muted-foreground">판매 유형 *</label>
                  <select
                    value={formData.salesType}
                    onChange={(e) => setFormData({ ...formData, salesType: e.target.value as 'GENERAL' | 'GROUP_BUY' })}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="GENERAL">일반 마켓</option>
                    <option value="GROUP_BUY">공동구매</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1 text-muted-foreground">카테고리 *</label>
                  <select
                    value={resolveStandardCategory(formData.category, formData.name)}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    {STANDARD_CATEGORIES.map((cat) => (
                      <option key={cat.code} value={cat.code}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1 text-muted-foreground">기본 배송비 (원)</label>
                  <Input
                    type="number"
                    placeholder="3000 (0 입력 시 무료배송)"
                    value={formData.shippingFee}
                    onChange={(e) => setFormData({ ...formData, shippingFee: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1 text-muted-foreground">정상가 (원) *</label>
                  <Input
                    type="number"
                    required
                    placeholder="35000"
                    value={formData.priceKrw}
                    onChange={(e) => setFormData({ ...formData, priceKrw: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1 text-muted-foreground">할인가 (원)</label>
                  <Input
                    type="number"
                    placeholder="29900"
                    value={formData.salePriceKrw}
                    onChange={(e) => setFormData({ ...formData, salePriceKrw: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1 text-muted-foreground">초기 재고 (개) *</label>
                  <Input
                    type="number"
                    required
                    placeholder="100"
                    value={formData.stock}
                    onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1 text-muted-foreground">대표 이미지 URL</label>
                <Input
                  placeholder="https://images.unsplash.com/photo-..."
                  value={formData.imageUrl}
                  onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1 text-muted-foreground">상품 상세 설명</label>
                <textarea
                  rows={3}
                  className="w-full rounded-md border border-input bg-background p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder="상품의 원산지, 특징, 섭취/보관 방법 등을 입력해주세요."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
                  취소
                </Button>
                <Button type="submit" disabled={submitting} className="bg-primary hover:bg-primary/90">
                  {submitting ? '등록 중...' : '상품 등록 완료'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* 입점사 상품 미리보기 모달 */}
      <ProductPreviewModal
        open={Boolean(previewProduct)}
        onClose={() => setPreviewProduct(null)}
        product={
          previewProduct
            ? {
                id: previewProduct.id,
                title: previewProduct.name,
                vendorBadge: '입점사 상품',
                salesTypeLabel: previewProduct.salesType === 'GROUP_BUY' ? '공동구매' : '일반마켓',
                category: previewProduct.category,
                price: previewProduct.salePriceKrw ?? previewProduct.priceKrw,
                originalPrice: previewProduct.priceKrw,
                stock: previewProduct.stock,
                shippingFee: previewProduct.shippingFee,
                images: previewProduct.images,
                detailHtml: (previewProduct as any).detailHtml || null,
                detailImages: (previewProduct as any).detailImages || [],
                description: previewProduct.description,
                options: previewProduct.options,
              }
            : null
        }
        actions={
          previewProduct ? (
            <>
              <Link href={`/market/${previewProduct.id}`} target="_blank">
                <Button type="button" variant="outline" size="sm">고객 상세페이지 보기</Button>
              </Link>
              <Link href={`/seller/products/new?edit=${previewProduct.id}`}>
                <Button type="button" size="sm">상품 수정하기</Button>
              </Link>
            </>
          ) : null
        }
      />
        </>
      )}

      <AffiliateOutreachModal
        open={Boolean(outreachProduct)}
        onOpenChange={(open) => !open && setOutreachProduct(null)}
        product={outreachProduct}
        ownerLabel="입점사 파트너"
      />
    </div>
  )
}
