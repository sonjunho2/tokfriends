/* eslint-disable @next/next/no-img-element */
'use client'

import React, { useEffect, useState } from 'react'
import { FileText, Package, ShieldCheck, Truck, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

export interface ProductPreviewOption {
  name?: string
  value?: string
  optionName?: string
  extraPrice?: number
  additionalPrice?: number
  stock?: number
}

export interface ProductPreviewData {
  id?: string
  title: string
  subTitle?: string
  sellerLabel?: string
  vendorBadge?: string
  salesTypeLabel?: string
  category?: string
  price: number
  originalPrice?: number
  supplyPrice?: number | null
  stock?: number
  shippingFee?: number
  images?: string[]
  detailImages?: string[]
  detailHtml?: string | null
  description?: string
  options?: ProductPreviewOption[]
  extraMeta?: string
}

interface ProductPreviewModalProps {
  open: boolean
  product: ProductPreviewData | null
  onClose: () => void
  actions?: React.ReactNode
}

function sanitizeDetailHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*(['"]).*?\1/gi, '')
}

export function ProductPreviewModal({ open, product, onClose, actions }: ProductPreviewModalProps) {
  const [activeImageIdx, setActiveImageIdx] = useState(0)

  useEffect(() => {
    setActiveImageIdx(0)
  }, [product?.id, product?.title, open])

  if (!open || !product) return null

  const images = (product.images || []).filter(Boolean)
  const mainImage = images[activeImageIdx] || images[0] || ''
  const detailImages = (product.detailImages || []).filter(Boolean)
  const hasDetailHtml = Boolean(product.detailHtml && product.detailHtml.trim())

  const hasSupply = typeof product.supplyPrice === 'number' && product.supplyPrice > 0
  const marginKrw = hasSupply ? product.price - (product.supplyPrice as number) : 0
  const marginPct = hasSupply && product.price > 0 ? ((marginKrw / product.price) * 100).toFixed(1) : null

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-white shrink-0">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-slate-700" />
            <h3 className="text-base font-bold text-slate-900">상품 상세 미리보기</h3>
            {product.id && (
              <span className="text-[11px] font-mono text-slate-400">({product.id})</span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            aria-label="미리보기 닫기"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Top Overview: Large Image + Core Specs */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            {/* Left: Large Product Image & Gallery */}
            <div className="md:col-span-5 space-y-2.5">
              <div className="aspect-square w-full rounded-xl border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center">
                {mainImage ? (
                  <img
                    src={mainImage}
                    alt={product.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Package className="w-12 h-12 text-slate-300" />
                )}
              </div>

              {images.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {images.map((img, idx) => (
                    <button
                      key={`${img}-${idx}`}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      className={`w-14 h-14 rounded-lg overflow-hidden border shrink-0 transition-all ${
                        idx === activeImageIdx
                          ? 'border-slate-900 ring-2 ring-slate-900/20'
                          : 'border-slate-200 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={img} alt={`썸네일 ${idx + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Metadata, Price, Options */}
            <div className="md:col-span-7 space-y-4">
              <div>
                <div className="flex flex-wrap items-center gap-1.5 mb-2">
                  {product.vendorBadge && (
                    <Badge variant="outline" className="bg-slate-100 text-slate-800 border-slate-200 text-[11px] font-semibold">
                      {product.vendorBadge}
                    </Badge>
                  )}
                  {product.salesTypeLabel && (
                    <Badge variant="outline" className="bg-sky-50 text-sky-700 border-sky-200 text-[11px] font-semibold">
                      {product.salesTypeLabel}
                    </Badge>
                  )}
                  {product.category && (
                    <Badge variant="outline" className="bg-white text-slate-600 border-slate-200 text-[11px]">
                      {product.category}
                    </Badge>
                  )}
                </div>

                <h4 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                  {product.title}
                </h4>
                {product.subTitle && (
                  <p className="text-xs text-slate-500 mt-1">{product.subTitle}</p>
                )}
                {(product.sellerLabel || product.extraMeta) && (
                  <p className="text-xs text-slate-500 mt-1.5">
                    {[product.sellerLabel, product.extraMeta].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>

              {/* Price Summary Box */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 grid grid-cols-3 gap-3">
                <div>
                  <div className="text-[11px] text-slate-500">정상가</div>
                  <div className="text-xs font-mono text-slate-500 line-through mt-0.5">
                    {product.originalPrice ? `${product.originalPrice.toLocaleString()}원` : '-'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">판매가</div>
                  <div className="text-sm font-extrabold font-mono text-slate-900 mt-0.5">
                    {product.price.toLocaleString()}원
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">원가 / 마진</div>
                  <div className="text-xs font-bold font-mono text-emerald-700 mt-0.5">
                    {hasSupply ? `${(product.supplyPrice as number).toLocaleString()}원 (${marginPct}%)` : '-'}
                  </div>
                </div>
              </div>

              {/* Stock & Shipping */}
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                {typeof product.stock === 'number' && (
                  <div>
                    재고: <span className="font-bold text-slate-900 font-mono">{product.stock.toLocaleString()}개</span>
                  </div>
                )}
                {typeof product.shippingFee === 'number' && (
                  <div className="inline-flex items-center gap-1">
                    <Truck className="w-3.5 h-3.5 text-slate-400" />
                    <span>{product.shippingFee === 0 ? '무료배송' : `배송비 ${product.shippingFee.toLocaleString()}원`}</span>
                  </div>
                )}
              </div>

              {/* Options */}
              {product.options && product.options.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700">
                    옵션 구성 ({product.options.length}종)
                  </div>
                  <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
                    {product.options.map((opt, idx) => {
                      const label = opt.value
                        ? `${opt.name || '옵션'}: ${opt.value}`
                        : opt.optionName || opt.name || `옵션 ${idx + 1}`
                      const extra = Number(opt.extraPrice ?? opt.additionalPrice ?? 0)
                      return (
                        <div
                          key={`${label}-${idx}`}
                          className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                        >
                          <span className="text-slate-700 font-medium">{label}</span>
                          <span className="font-mono text-slate-500">
                            {extra > 0 ? `+${extra.toLocaleString()}원 · ` : ''}
                            {typeof opt.stock === 'number' ? `재고 ${opt.stock}개` : ''}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Detail Page Section */}
          <div className="border-t border-slate-200 pt-5 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800 uppercase tracking-wide">
              <FileText className="w-4 h-4 text-slate-500" />
              <span>상품 상세페이지 내용</span>
            </div>

            {product.description && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {product.description}
              </div>
            )}

            {hasDetailHtml && (
              <div
                className="rounded-xl border border-slate-200 bg-white p-4 text-xs sm:text-sm text-slate-700 leading-relaxed [&_img]:w-full [&_img]:h-auto [&_img]:rounded-xl [&_img]:border [&_img]:border-slate-200 [&_img]:my-2"
                dangerouslySetInnerHTML={{ __html: sanitizeDetailHtml(product.detailHtml as string) }}
              />
            )}

            {detailImages.length > 0 && (
              <div className="space-y-3">
                {detailImages.map((dImg, idx) => (
                  <div key={`${dImg}-${idx}`} className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                    <img src={dImg} alt={`상세 이미지 ${idx + 1}`} className="w-full h-auto object-contain" />
                  </div>
                ))}
              </div>
            )}

            {!hasDetailHtml && detailImages.length === 0 && images.length > 0 && (
              <div className="space-y-3">
                {images.map((img, idx) => (
                  <div key={`full-${img}-${idx}`} className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                    <img src={img} alt={`상품 상세 이미지 ${idx + 1}`} className="w-full h-auto object-contain" />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-6 py-3.5 border-t border-slate-200 bg-slate-50 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100"
          >
            닫기
          </button>
          {actions}
        </div>
      </div>
    </div>
  )
}
