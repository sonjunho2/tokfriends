'use client'

import { useRef, useState } from 'react'
import { Image as ImageIcon, Link2, Loader2, RefreshCw, Trash2, UploadCloud } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useToast } from '@/components/ui/use-toast'
import { uploadImageFile, validateImageFile } from '@/lib/uploadHelper'

export type BannerSpecPreset = 'HERO_BANNER' | 'SQUARE_CARD' | 'STRIP_BANNER' | 'ROULETTE_ICON'

const SPEC_GUIDES: Record<BannerSpecPreset, { label: string; guideText: string; aspectClass: string; maxBytes: number }> = {
  HERO_BANNER: {
    label: '홈 히어로 & 이벤트 메인 배너',
    guideText:
      '권장 해상도: 1200 × 600px (2:1 비율) · 지원 형식: JPG, PNG, WEBP · 최대 용량: 5MB 이하 (중요 텍스트는 중앙 80% 안전 영역 내 배치 권장)',
    aspectClass: 'aspect-[2/1]',
    maxBytes: 5 * 1024 * 1024,
  },
  SQUARE_CARD: {
    label: '정사각 경품·상품 썸네일',
    guideText: '권장 해상도: 800 × 800px (1:1 비율) · 지원 형식: JPG, PNG, WEBP · 최대 용량: 5MB 이하',
    aspectClass: 'aspect-square max-w-[180px]',
    maxBytes: 5 * 1024 * 1024,
  },
  STRIP_BANNER: {
    label: '프로모션 띠배너',
    guideText: '권장 해상도: 1200 × 300px (4:1 비율) · 지원 형식: JPG, PNG, WEBP · 최대 용량: 5MB 이하',
    aspectClass: 'aspect-[4/1]',
    maxBytes: 5 * 1024 * 1024,
  },
  ROULETTE_ICON: {
    label: '룰렛 칸 아이콘',
    guideText: '권장 해상도: 200 × 200px (1:1 정사각형, 배경 투명 PNG 권장) · 지원 형식: PNG, WEBP, JPG · 최대 용량: 2MB 이하',
    aspectClass: 'aspect-square max-w-[100px]',
    maxBytes: 2 * 1024 * 1024,
  },
}

interface BannerImageUploaderProps {
  value: string
  onChange: (url: string) => void
  specPreset?: BannerSpecPreset
  accentColor?: string
  emptyTitle?: string
}

export function BannerImageUploader({
  value,
  onChange,
  specPreset = 'HERO_BANNER',
  accentColor = '#FF3B6B',
  emptyTitle = '이미지를 드래그하거나 클릭하여 업로드하세요',
}: BannerImageUploaderProps) {
  const { toast } = useToast()
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [showUrlInput, setShowUrlInput] = useState(false)
  const [imgError, setImgError] = useState(false)

  const spec = SPEC_GUIDES[specPreset]

  const processFile = async (file: File) => {
    const err = validateImageFile(file)
    if (err) {
      toast({
        variant: 'destructive',
        title: '이미지 업로드 불가',
        description: err,
      })
      return
    }
    if (file.size > spec.maxBytes) {
      toast({
        variant: 'destructive',
        title: '이미지 용량 초과',
        description: `이 영역의 최대 허용 용량은 ${Math.round(spec.maxBytes / (1024 * 1024))}MB 이하입니다.`,
      })
      return
    }
    setUploading(true)
    setImgError(false)
    try {
      const url = await uploadImageFile(file)
      onChange(url)
      toast({ title: '이미지 업로드 완료', description: `${file.name} 파일이 적용되었습니다.` })
    } catch (e: any) {
      toast({
        variant: 'destructive',
        title: '업로드 실패',
        description: e?.message || '이미지 업로드 중 오류가 발생했습니다.',
      })
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void processFile(f)
          e.target.value = ''
        }}
      />

      {value.trim() ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-2">
          <div className={`relative w-full overflow-hidden rounded-md border border-slate-200 bg-white ${spec.aspectClass}`}>
            {!imgError ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={value.trim()}
                alt="배너 미리보기"
                className="h-full w-full object-cover"
                onError={() => setImgError(true)}
              />
            ) : (
              <div
                className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-white p-3 text-center"
                style={{ backgroundColor: accentColor }}
              >
                <ImageIcon className="h-6 w-6 opacity-90" />
                <span className="text-[11px] font-medium">이미지를 불러올 수 없어 기본 그래픽으로 표시됩니다</span>
              </div>
            )}
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[11px] font-mono text-slate-500">{value.trim()}</span>
            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2 text-xs"
                disabled={uploading}
                onClick={() => inputRef.current?.click()}
              >
                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <RefreshCw className="h-3.5 w-3.5 mr-1" />}
                교체
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2 text-xs text-rose-600 hover:text-rose-700"
                onClick={() => {
                  onChange('')
                  setImgError(false)
                }}
              >
                <Trash2 className="h-3.5 w-3.5 mr-1" />
                삭제
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            const f = e.dataTransfer.files?.[0]
            if (f) void processFile(f)
          }}
          onClick={() => !uploading && inputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-4 py-6 text-center transition-colors ${
            dragging
              ? 'border-[#FF3B6B] bg-[#FF3B6B]/5'
              : 'border-slate-300 bg-slate-50 hover:border-slate-400 hover:bg-slate-100/70'
          }`}
        >
          {uploading ? (
            <Loader2 className="h-6 w-6 animate-spin text-[#FF3B6B] mb-2" />
          ) : (
            <UploadCloud className="h-6 w-6 text-slate-500 mb-2" />
          )}
          <p className="text-xs font-medium text-slate-700">{uploading ? '이미지 업로드 중...' : emptyTitle}</p>
          <p className="mt-1 text-[11px] text-slate-500">JPG, PNG, WEBP · 최대 5MB 이하</p>
        </div>
      )}

      <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600 leading-relaxed">
        <span className="font-semibold text-slate-800 mr-1.5">[{spec.label}]</span>
        {spec.guideText}
      </div>

      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={() => setShowUrlInput((prev) => !prev)}
          className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800"
        >
          <Link2 className="h-3 w-3" />
          {showUrlInput ? '외부 URL 입력 닫기' : '외부 URL 직접 입력 (선택)'}
        </button>
      </div>

      {showUrlInput && (
        <Input
          value={value}
          onChange={(e) => {
            setImgError(false)
            onChange(e.target.value)
          }}
          placeholder="https://... (직접 파일 업로드 권장)"
          className="font-mono text-xs"
        />
      )}
    </div>
  )
}
