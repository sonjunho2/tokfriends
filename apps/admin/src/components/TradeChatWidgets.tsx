'use client'

import React, { useEffect, useState } from 'react'
import {
  ShieldCheck,
  CheckCircle2,
  Truck,
  Star,
  Copy,
  ExternalLink,
  Lock,
  Package,
  Award,
  X,
} from 'lucide-react'

export const TRADE_CARD_TYPES = [
  'ESCROW_REQUEST',
  'ESCROW_PAID',
  'SHIPMENT_TRACKING',
  'PURCHASE_CONFIRMED',
  'TRADE_REVIEW',
]

export const COURIER_OPTIONS = [
  { code: 'CJ', name: 'CJ대한통운' },
  { code: 'HANJIN', name: '한진택배' },
  { code: 'LOTTE', name: '롯데택배' },
  { code: 'POST', name: '우체국택배' },
  { code: 'LOGEN', name: '로젠택배' },
  { code: 'GS25', name: 'GS25 반값택배' },
]

export const PRAISE_TAGS = [
  '응답이 빨라요',
  '상품 상태가 좋아요',
  '포장이 꼼꼼해요',
  '약속을 잘 지켜요',
]

export function detectBankAccountText(text: string): boolean {
  if (!text) return false
  const normalized = String(text)
  const hasKeywords =
    /(계좌번호|선입금|직거래\s*입금|입금\s*해|카카오뱅크|국민은행|신한은행|우리은행|하나은행|토스뱅크|농협|기업은행)/.test(
      normalized,
    )
  const digitsOnly = normalized.replace(/[^0-9]/g, '')
  const hasLongAccountDigits = /\d{3,4}[-\s]?\d{2,6}[-\s]?\d{4,7}/.test(normalized) || digitsOnly.length >= 10
  return hasKeywords || hasLongAccountDigits
}

export function getTradeStatusBadge(status?: string | null): { label: string; className: string } {
  switch (String(status || '').toUpperCase()) {
    case 'REQUESTED':
      return { label: '결제요청', className: 'bg-[#FFF1F2] text-[#FF3B6B] border-[#FECDD3]' }
    case 'PAID':
      return { label: '안전결제 완료', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
    case 'SHIPPED':
      return { label: '배송중', className: 'bg-blue-50 text-blue-700 border-blue-200' }
    case 'CONFIRMED':
      return { label: '거래완료', className: 'bg-slate-100 text-slate-800 border-slate-200' }
    default:
      return { label: '판매중', className: 'bg-[#FFF1F2] text-[#FF3B6B] border-[#FECDD3]' }
  }
}

export function WebTradeBubbleCard({
  type,
  meta = {},
  tradeStatus,
  tradeRole = 'NONE',
  busy,
  onPayEscrow,
  onOpenShipment,
  onConfirmPurchase,
  onOpenReview,
}: {
  type: string
  meta?: any
  tradeStatus?: string | null
  tradeRole?: 'SELLER' | 'BUYER' | 'NONE'
  busy?: boolean
  onPayEscrow?: (meta: any) => void
  onOpenShipment?: () => void
  onConfirmPurchase?: (meta: any) => void
  onOpenReview?: () => void
}) {
  const [copied, setCopied] = useState(false)

  const handleCopy = (txt: string) => {
    navigator.clipboard?.writeText(txt).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  if (type === 'ESCROW_REQUEST') {
    const total = Number(meta.totalAmount ?? meta.agreedPrice ?? 0)
    const isPaid = ['PAID', 'SHIPPED', 'CONFIRMED'].includes(String(tradeStatus || '').toUpperCase())
    return (
      <div className="w-[270px] rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm text-left">
        <div className="flex items-center gap-2 mb-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FFF1F2] text-[#FF3B6B]">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <span className="text-[13px] font-bold text-slate-900">에스크로 안전결제 요청서</span>
        </div>
        <div className="rounded-xl bg-slate-50 p-2.5 space-y-1.5 text-[12px]">
          <p className="font-semibold text-slate-900 truncate">{meta.productTitle || '중고거래 상품'}</p>
          <div className="flex justify-between text-slate-500">
            <span>합의 금액</span>
            <span className="font-semibold text-slate-800">{Number(meta.agreedPrice ?? total).toLocaleString()}원</span>
          </div>
          <div className="flex justify-between text-slate-500">
            <span>배송비</span>
            <span className="font-semibold text-slate-700">
              {meta.includeShipping !== false ? '배송비 포함' : `${Number(meta.shippingFee || 0).toLocaleString()}원`}
            </span>
          </div>
          <div className="border-t border-slate-200 pt-1.5 flex justify-between items-center">
            <span className="font-bold text-slate-800">총 결제 금액</span>
            <span className="text-[14px] font-extrabold text-[#FF3B6B]">{total.toLocaleString()}원</span>
          </div>
        </div>
        {!isPaid ? (
          tradeRole === 'BUYER' ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onPayEscrow?.(meta)}
              className="mt-2.5 w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#FF3B6B] py-2 text-[12px] font-bold text-white hover:bg-[#e62e5c] disabled:opacity-50"
            >
              <Lock className="h-3.5 w-3.5" />
              에스크로 안전결제하기
            </button>
          ) : (
            <div className="mt-2.5 flex items-center justify-center gap-1.5 rounded-lg bg-[#FFF1F2] py-1.5 text-[11px] font-semibold text-[#FF3B6B]">
              구매자 결제 대기 중
            </div>
          )
        ) : (
          <div className="mt-2.5 flex items-center justify-center gap-1.5 rounded-lg bg-emerald-50 py-1.5 text-[11px] font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            안전결제가 완료되었습니다
          </div>
        )}
      </div>
    )
  }

  if (type === 'ESCROW_PAID') {
    const total = Number(meta.totalAmount ?? 0)
    return (
      <div className="w-[270px] rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm text-left">
        <div className="flex items-center gap-2 mb-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <span className="text-[13px] font-bold text-slate-900">안전결제 대금 예치 완료</span>
        </div>
        <p className="rounded-xl bg-slate-50 p-2.5 text-[12px] leading-relaxed text-slate-600">
          모꼬 안심 계좌에 <strong className="text-slate-900">{total.toLocaleString()}원</strong>이 안전하게
          예치되었습니다. 판매자님께서는 물품 발송 후 송장을 등록해 주세요.
        </p>
        {String(tradeStatus || '').toUpperCase() === 'PAID' &&
          (tradeRole === 'SELLER' && onOpenShipment ? (
            <button
              type="button"
              onClick={onOpenShipment}
              className="mt-2.5 w-full flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white py-2 text-[12px] font-bold text-slate-900 hover:bg-slate-50"
            >
              <Package className="h-3.5 w-3.5" />
              택배 송장 등록하기
            </button>
          ) : (
            <div className="mt-2.5 flex items-center justify-center gap-1.5 rounded-lg bg-blue-50 py-1.5 text-[11px] font-semibold text-blue-700">
              판매자 발송 준비 중
            </div>
          ))}
      </div>
    )
  }

  if (type === 'SHIPMENT_TRACKING') {
    const isConfirmed = String(tradeStatus || '').toUpperCase() === 'CONFIRMED'
    return (
      <div className="w-[270px] rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm text-left">
        <div className="flex items-center gap-2 mb-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-50 text-blue-600">
            <Truck className="h-4 w-4" />
          </div>
          <span className="text-[13px] font-bold text-slate-900">택배 발송 · 송장 등록</span>
        </div>
        <div className="rounded-xl bg-slate-50 p-2.5 space-y-1.5 text-[12px]">
          <div className="flex justify-between">
            <span className="text-slate-500">택배사</span>
            <span className="font-semibold text-slate-800">{meta.courierName || meta.courierCode}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-slate-500">운송장 번호</span>
            <button
              type="button"
              onClick={() => handleCopy(String(meta.trackingNumber || ''))}
              className="flex items-center gap-1 font-bold text-blue-600 hover:underline"
            >
              <span>{meta.trackingNumber}</span>
              <Copy className="h-3 w-3" />
            </button>
          </div>
          {copied && <p className="text-[11px] text-emerald-600 text-right">복사되었습니다</p>}
        </div>
        <div className="mt-2.5 space-y-1.5">
          {meta.trackingUrl && (
            <a
              href={meta.trackingUrl}
              target="_blank"
              rel="noreferrer"
              className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white py-2 text-[12px] font-bold text-slate-800 hover:bg-slate-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              실시간 배송조회
            </a>
          )}
          {!isConfirmed &&
            (tradeRole === 'BUYER' && onConfirmPurchase ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => onConfirmPurchase(meta)}
                className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#FF3B6B] py-2 text-[12px] font-bold text-white hover:bg-[#e62e5c] disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                물품 수령 · 구매확정
              </button>
            ) : (
              <div className="flex items-center justify-center gap-1.5 rounded-lg bg-slate-100 py-1.5 text-[11px] font-semibold text-slate-600">
                구매자 구매확정 대기 중
              </div>
            ))}
        </div>
      </div>
    )
  }

  if (type === 'PURCHASE_CONFIRMED') {
    const settled = Number(meta.settledAmount ?? 0)
    return (
      <div className="w-[270px] rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm text-left">
        <div className="flex items-center gap-2 mb-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FFF1F2] text-[#FF3B6B]">
            <Award className="h-4 w-4" />
          </div>
          <span className="text-[13px] font-bold text-slate-900">구매확정 및 정산 완료</span>
        </div>
        <p className="rounded-xl bg-slate-50 p-2.5 text-[12px] leading-relaxed text-slate-600">
          구매확정이 완료되어 판매자님께 <strong className="text-slate-900">{settled.toLocaleString()}원</strong> 정산이
          완료되었습니다.
        </p>
        {onOpenReview && (tradeRole === 'SELLER' || tradeRole === 'BUYER') && (
          <button
            type="button"
            onClick={onOpenReview}
            className="mt-2.5 w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#FF3B6B] py-2 text-[12px] font-bold text-white hover:bg-[#e62e5c]"
          >
            <Star className="h-3.5 w-3.5" />
            {tradeRole === 'SELLER' ? '구매자 후기 남기기' : '판매자 후기 남기기'}
          </button>
        )}
      </div>
    )
  }

  if (type === 'TRADE_REVIEW') {
    const rating = Number(meta.rating ?? 5)
    const tags: string[] = Array.isArray(meta.tags) ? meta.tags : []
    return (
      <div className="w-[270px] rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm text-left">
        <div className="flex items-center gap-2 mb-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-50 text-amber-500">
            <Star className="h-4 w-4 fill-amber-400" />
          </div>
          <span className="text-[13px] font-bold text-slate-900">매너 거래후기 도착</span>
        </div>
        <div className="rounded-xl bg-slate-50 p-2.5 space-y-2">
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((s) => (
              <Star
                key={s}
                className={`h-3.5 w-3.5 ${s <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`}
              />
            ))}
            <span className="ml-1 text-[12px] font-bold text-slate-900">{rating}.0</span>
          </div>
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {tags.map((t, idx) => (
                <span
                  key={idx}
                  className="rounded-full bg-[#FFF1F2] px-2 py-0.5 text-[11px] font-semibold text-[#FF3B6B]"
                >
                  {t}
                </span>
              ))}
            </div>
          )}
          {meta.comment && <p className="text-[12px] text-slate-700">&ldquo;{meta.comment}&rdquo;</p>}
        </div>
      </div>
    )
  }

  return null
}

export function WebEscrowRequestModal({
  open,
  defaultPrice,
  productTitle,
  busy,
  onClose,
  onSubmit,
}: {
  open: boolean
  defaultPrice: number
  productTitle: string
  busy?: boolean
  onClose: () => void
  onSubmit: (payload: { agreedPrice: number; includeShipping: boolean; shippingFee: number }) => void
}) {
  const [price, setPrice] = useState(String(defaultPrice || 10000))
  const [includeShipping, setIncludeShipping] = useState(true)
  const [shippingFee, setShippingFee] = useState('3000')

  useEffect(() => {
    if (open) setPrice(String(defaultPrice || 10000))
  }, [open, defaultPrice])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-[16px] font-extrabold text-slate-900">에스크로 안전결제 요청</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="text-[12px] text-slate-500 mb-3 truncate">상품: {productTitle || '중고거래 상품'}</p>
        <div className="space-y-3">
          <div>
            <label className="block text-[12px] font-bold text-slate-700 mb-1">최종 합의 금액 (원)</label>
            <input
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-[14px] text-slate-900 focus:border-[#FF3B6B] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[12px] font-bold text-slate-700 mb-1">배송비 포함 여부</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIncludeShipping(true)}
                className={`rounded-xl border py-2 text-[12px] font-bold ${
                  includeShipping
                    ? 'border-[#FF3B6B] bg-[#FFF1F2] text-[#FF3B6B]'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                배송비 포함
              </button>
              <button
                type="button"
                onClick={() => setIncludeShipping(false)}
                className={`rounded-xl border py-2 text-[12px] font-bold ${
                  !includeShipping
                    ? 'border-[#FF3B6B] bg-[#FFF1F2] text-[#FF3B6B]'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                별도 부담
              </button>
            </div>
          </div>
          {!includeShipping && (
            <div>
              <label className="block text-[12px] font-bold text-slate-700 mb-1">추가 배송비 (원)</label>
              <input
                type="number"
                value={shippingFee}
                onChange={(e) => setShippingFee(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-[14px] text-slate-900 focus:border-[#FF3B6B] focus:outline-none"
              />
            </div>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              onSubmit({
                agreedPrice: Math.max(100, Number(price || 10000)),
                includeShipping,
                shippingFee: includeShipping ? 0 : Math.max(0, Number(shippingFee || 0)),
              })
            }
            className="w-full rounded-xl bg-[#FF3B6B] py-2.5 text-[13px] font-bold text-white hover:bg-[#e62e5c] disabled:opacity-50"
          >
            안전결제 요청서 보내기
          </button>
        </div>
      </div>
    </div>
  )
}

export function WebShipmentRegisterModal({
  open,
  busy,
  onClose,
  onSubmit,
}: {
  open: boolean
  busy?: boolean
  onClose: () => void
  onSubmit: (payload: { courierCode: string; courierName: string; trackingNumber: string }) => void
}) {
  const [courierCode, setCourierCode] = useState('CJ')
  const [trackingNumber, setTrackingNumber] = useState('')

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-[16px] font-extrabold text-slate-900">택배 송장 등록</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="block text-[12px] font-bold text-slate-700 mb-1.5">택배사 선택</label>
            <div className="flex flex-wrap gap-1.5">
              {COURIER_OPTIONS.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => setCourierCode(c.code)}
                  className={`rounded-full border px-3 py-1 text-[12px] font-semibold ${
                    courierCode === c.code
                      ? 'border-[#FF3B6B] bg-[#FFF1F2] text-[#FF3B6B]'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-[12px] font-bold text-slate-700 mb-1">운송장 번호</label>
            <input
              type="text"
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              placeholder="숫자만 입력 (예: 651234567890)"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-[14px] text-slate-900 focus:border-[#FF3B6B] focus:outline-none"
            />
          </div>
          <button
            type="button"
            disabled={busy || trackingNumber.trim().length < 6}
            onClick={() => {
              const found = COURIER_OPTIONS.find((c) => c.code === courierCode)
              onSubmit({
                courierCode,
                courierName: found?.name || courierCode,
                trackingNumber: trackingNumber.trim(),
              })
            }}
            className="w-full rounded-xl bg-[#FF3B6B] py-2.5 text-[13px] font-bold text-white hover:bg-[#e62e5c] disabled:opacity-50"
          >
            송장 등록 및 발송 알림 보내기
          </button>
        </div>
      </div>
    </div>
  )
}

export function WebTradeReviewModal({
  open,
  busy,
  onClose,
  onSubmit,
}: {
  open: boolean
  busy?: boolean
  onClose: () => void
  onSubmit: (payload: { rating: number; tags: string[]; comment: string }) => void
}) {
  const [rating, setRating] = useState(5)
  const [tags, setTags] = useState<string[]>(['응답이 빨라요'])
  const [comment, setComment] = useState('')

  const toggleTag = (tag: string) => {
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]))
  }

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-[16px] font-extrabold text-slate-900">매너 거래후기 남기기</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="block text-[12px] font-bold text-slate-700 mb-1">거래 만족도 별점</label>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((s) => (
                <button key={s} type="button" onClick={() => setRating(s)} className="p-1">
                  <Star
                    className={`h-6 w-6 ${s <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`}
                  />
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-[12px] font-bold text-slate-700 mb-1.5">칭찬 태그 선택</label>
            <div className="flex flex-wrap gap-1.5">
              {PRAISE_TAGS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => toggleTag(t)}
                  className={`rounded-full border px-3 py-1 text-[12px] font-semibold ${
                    tags.includes(t)
                      ? 'border-[#FF3B6B] bg-[#FFF1F2] text-[#FF3B6B]'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-[12px] font-bold text-slate-700 mb-1">한줄 거래 후기 (선택)</label>
            <input
              type="text"
              value={comment}
              maxLength={120}
              onChange={(e) => setComment(e.target.value)}
              placeholder="친절하고 깔끔한 거래 감사합니다."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-[14px] text-slate-900 focus:border-[#FF3B6B] focus:outline-none"
            />
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => onSubmit({ rating, tags, comment: comment.trim() })}
            className="w-full rounded-xl bg-[#FF3B6B] py-2.5 text-[13px] font-bold text-white hover:bg-[#e62e5c] disabled:opacity-50"
          >
            거래후기 등록하기
          </button>
        </div>
      </div>
    </div>
  )
}
