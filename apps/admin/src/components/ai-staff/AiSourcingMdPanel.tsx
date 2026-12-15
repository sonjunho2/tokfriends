'use client'

import React, { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  Bot,
  Calculator,
  Check,
  CheckCircle2,
  Coins,
  Layers,
  Loader2,
  Lock,
  Package,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/components/ui/use-toast'
import {
  analyzeAiSourcing,
  approveAiSourcingProposal,
  calculateTaxProfitMetrics,
  getAiSourcingConfig,
  getAiSourcingProposals,
  rejectAiSourcingProposal,
  updateAiSourcingConfig,
  type AiSourcingConfig,
  type AiSourcingProposal,
} from '@/lib/api'
import { STANDARD_CATEGORIES, resolveStandardCategory } from '@/lib/categories'

interface RowEditState {
  title: string
  finalPrice: number
  finalSalesType: 'GENERAL' | 'GROUP_BUY' | 'PARTY_100'
  category: string
  isPriceLocked: boolean
}

export function AiSourcingMdPanel() {
  const { toast } = useToast()

  const [config, setConfig] = useState<AiSourcingConfig>({
    pgFeeRate: 3.3,
    taxReserveRate: 10.0,
    csReserveRate: 2.0,
    minNetProfit: 1500,
    party100MaxCost: 10000,
  })
  const [savingConfig, setSavingConfig] = useState(false)

  // 온디맨드 실행 바 상태
  const [vendorCode, setVendorCode] = useState<'DOMAEMAE' | 'ONCHANNEL'>('DOMAEMAE')
  const [searchMode, setSearchMode] = useState<'ALL_RECOMMEND' | 'KEYWORD'>('ALL_RECOMMEND')
  const [targetChannel, setTargetChannel] = useState<'ALL' | 'GENERAL' | 'GROUP_BUY' | 'PARTY_100'>('ALL')
  const [keyword, setKeyword] = useState('')
  const [limit, setLimit] = useState<number>(20)
  const [analyzing, setAnalyzing] = useState(false)
  const [lastAnalyzeSummary, setLastAnalyzeSummary] = useState<{
    analyzedCount: number
    createdProposalCount: number
    skippedDuplicateCount: number
  } | null>(null)

  // 제안 목록 상태
  const [statusFilter, setStatusFilter] = useState<'PENDING' | 'APPROVED' | 'REJECTED'>('PENDING')
  const [proposals, setProposals] = useState<AiSourcingProposal[]>([])
  const [counts, setCounts] = useState({ pendingCount: 0, approvedCount: 0, rejectedCount: 0 })
  const [loadingList, setLoadingList] = useState(true)
  const [rowEdits, setRowEdits] = useState<Record<string, RowEditState>>({})
  const [processingId, setProcessingId] = useState<string | null>(null)

  const loadData = useCallback(
    async (targetStatus: 'PENDING' | 'APPROVED' | 'REJECTED' = statusFilter) => {
      setLoadingList(true)
      try {
        const [cfgRes, propRes] = await Promise.all([
          getAiSourcingConfig().catch(() => null),
          getAiSourcingProposals(targetStatus),
        ])
        if (cfgRes) setConfig(cfgRes)
        else if (propRes?.config) setConfig(propRes.config)

        const list = propRes?.proposals || []
        setProposals(list)
        if (propRes?.counts) setCounts(propRes.counts)

        setRowEdits((prev) => {
          const next: Record<string, RowEditState> = { ...prev }
          for (const item of list) {
            if (!next[item.id] || item.status !== 'PENDING') {
              next[item.id] = {
                title: item.title,
                finalPrice: item.recommendedPrice,
                finalSalesType: item.recommendedChannel || 'GENERAL',
                category: resolveStandardCategory(item.category, item.title),
                isPriceLocked: true,
              }
            }
          }
          return next
        })
      } catch (err: any) {
        toast({
          title: '소싱 제안 조회 실패',
          description: err?.response?.data?.message || '데이터를 불러오지 못했습니다.',
          variant: 'destructive',
        })
      } finally {
        setLoadingList(false)
      }
    },
    [statusFilter, toast],
  )

  useEffect(() => {
    void loadData(statusFilter)
  }, [statusFilter, loadData])

  const handleSaveConfig = async () => {
    setSavingConfig(true)
    try {
      const updated = await updateAiSourcingConfig(config)
      setConfig(updated)
      toast({
        title: '세무·손익 기준 저장 완료',
        description: 'PG 수수료 및 세무 충당 기준이 반영되었습니다.',
      })
    } catch (err: any) {
      toast({
        title: '설정 저장 실패',
        description: err?.response?.data?.message || '설정을 저장하지 못했습니다.',
        variant: 'destructive',
      })
    } finally {
      setSavingConfig(false)
    }
  }

  const handleRunAnalyze = async () => {
    if (searchMode === 'KEYWORD' && !keyword.trim()) {
      toast({
        title: '검색어 입력 필요',
        description: '특정 키워드 지정 탐색 모드에서는 키워드를 입력해주세요.',
        variant: 'destructive',
      })
      return
    }
    setAnalyzing(true)
    try {
      const res = await analyzeAiSourcing({
        vendorCode,
        mode: searchMode,
        targetChannel: searchMode === 'ALL_RECOMMEND' ? targetChannel : 'ALL',
        keyword: searchMode === 'KEYWORD' ? keyword.trim() : undefined,
        limit,
      })
      setLastAnalyzeSummary({
        analyzedCount: res.analyzedCount,
        createdProposalCount: res.createdProposalCount,
        skippedDuplicateCount: res.skippedDuplicateCount,
      })
      toast({
        title: 'AI 소싱 분석 완료',
        description: `신규 추천 ${res.createdProposalCount}건 생성 / 기등록·중복 ${res.skippedDuplicateCount}건 제외`,
      })
      setStatusFilter('PENDING')
      await loadData('PENDING')
    } catch (err: any) {
      toast({
        title: 'AI 소싱 분석 실패',
        description: err?.response?.data?.message || '소싱 분석 중 오류가 발생했습니다.',
        variant: 'destructive',
      })
    } finally {
      setAnalyzing(false)
    }
  }

  const handleApprove = async (proposal: AiSourcingProposal) => {
    const edit = rowEdits[proposal.id] || {
      title: proposal.title,
      finalPrice: proposal.recommendedPrice,
      finalSalesType: proposal.recommendedChannel,
      category: resolveStandardCategory(proposal.category, proposal.title),
      isPriceLocked: true,
    }
    if (!edit.finalPrice || edit.finalPrice < 100) {
      toast({
        title: '판매가 확인 필요',
        description: '최종 판매가는 100원 이상이어야 합니다.',
        variant: 'destructive',
      })
      return
    }

    setProcessingId(proposal.id)
    try {
      await approveAiSourcingProposal(proposal.id, {
        finalTitle: edit.title,
        finalPrice: Number(edit.finalPrice),
        finalSalesType: edit.finalSalesType,
        category: edit.category || resolveStandardCategory(proposal.category, proposal.title),
        isPriceLocked: edit.isPriceLocked,
      })
      toast({
        title: '승인 및 마켓 등록 완료',
        description: `'${edit.title}' 상품이 ${edit.finalSalesType === 'PARTY_100' ? '100원 공구' : edit.finalSalesType === 'GROUP_BUY' ? '공동구매' : '일반 마켓'} 구좌로 등록되었습니다.`,
      })
      await loadData(statusFilter)
    } catch (err: any) {
      toast({
        title: '승인 등록 실패',
        description: err?.response?.data?.message || '등록 중 오류가 발생했습니다.',
        variant: 'destructive',
      })
    } finally {
      setProcessingId(null)
    }
  }

  const handleReject = async (proposal: AiSourcingProposal) => {
    setProcessingId(proposal.id)
    try {
      await rejectAiSourcingProposal(proposal.id)
      toast({
        title: '제안 반려 완료',
        description: `'${proposal.title}' 안건이 반려 처리되었습니다.`,
      })
      await loadData(statusFilter)
    } catch (err: any) {
      toast({
        title: '반려 처리 실패',
        description: err?.response?.data?.message || '반려 처리 중 오류가 발생했습니다.',
        variant: 'destructive',
      })
    } finally {
      setProcessingId(null)
    }
  }

  const totalDeductionRate =
    Math.round((config.pgFeeRate + config.taxReserveRate + config.csReserveRate) * 10) / 10

  return (
    <div className="space-y-5">
      {/* 1. 세무·손익 기준 설정 카드 */}
      <Card className="border-slate-200 dark:border-slate-800 shadow-2xs">
        <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm font-bold flex items-center gap-2 text-slate-900 dark:text-slate-100">
                <Calculator className="w-4 h-4 text-[#FF3B6B]" />
                세무·수수료·손익 기준 설정 (AI 소싱 MD 및 수동 계산기 공통)
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                PG 수수료, 부가세/세무 충당, CS 예비율을 합산한 총 공제율({totalDeductionRate}%) 기준으로 손익분기점(BEP)과 세후 순이익을 산출합니다.
              </CardDescription>
            </div>
            <Button
              size="sm"
              onClick={handleSaveConfig}
              disabled={savingConfig}
              className="h-8 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shrink-0"
            >
              {savingConfig ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Check className="w-3.5 h-3.5 mr-1.5" />}
              기준 설정 저장
            </Button>
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-slate-600">PG 수수료율 (%)</Label>
              <Input
                type="number"
                step="0.1"
                value={config.pgFeeRate}
                onChange={(e) => setConfig({ ...config, pgFeeRate: Number(e.target.value) })}
                className="h-8 text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-slate-600">부가세·세무 충당률 (%)</Label>
              <Input
                type="number"
                step="0.5"
                value={config.taxReserveRate}
                onChange={(e) => setConfig({ ...config, taxReserveRate: Number(e.target.value) })}
                className="h-8 text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-slate-600">반품/CS 예비율 (%)</Label>
              <Input
                type="number"
                step="0.5"
                value={config.csReserveRate}
                onChange={(e) => setConfig({ ...config, csReserveRate: Number(e.target.value) })}
                className="h-8 text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-slate-600">최소 목표 순이익 (원)</Label>
              <Input
                type="number"
                step="100"
                value={config.minNetProfit}
                onChange={(e) => setConfig({ ...config, minNetProfit: Number(e.target.value) })}
                className="h-8 text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-slate-600">100원 공구 허용 원가 한도 (원)</Label>
              <Input
                type="number"
                step="500"
                value={config.party100MaxCost}
                onChange={(e) => setConfig({ ...config, party100MaxCost: Number(e.target.value) })}
                className="h-8 text-xs font-mono"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. 온디맨드 소싱 실행 바 */}
      <Card className="border-slate-200 dark:border-slate-800 shadow-2xs">
        <CardContent className="p-4 space-y-3">
          {/* 탐색 모드 전환 토글 */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <div className="inline-flex rounded-lg bg-slate-100 p-1 gap-1">
              <button
                type="button"
                onClick={() => setSearchMode('ALL_RECOMMEND')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition ${
                  searchMode === 'ALL_RECOMMEND'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                전체 상품 AI 추천 (키워드 불필요)
              </button>
              <button
                type="button"
                onClick={() => setSearchMode('KEYWORD')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition ${
                  searchMode === 'KEYWORD'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                특정 키워드 지정 탐색
              </button>
            </div>
            <span className="text-[11px] text-slate-500">
              {searchMode === 'ALL_RECOMMEND'
                ? '도매처 베스트·인기 상품군을 AI가 비교해 수익성·할인율 상위 상품을 자동 선별합니다.'
                : '지정한 키워드로 도매처 상품을 검색해 손익·시중가를 분석합니다.'}
            </span>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1 w-40">
              <Label className="text-[11px] font-semibold text-slate-600">도매처</Label>
              <select
                value={vendorCode}
                onChange={(e) => setVendorCode(e.target.value as 'DOMAEMAE' | 'ONCHANNEL')}
                className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800"
              >
                <option value="DOMAEMAE">도매매 (DOMAEMAE)</option>
                <option value="ONCHANNEL">온채널 (ONCHANNEL)</option>
              </select>
            </div>

            {searchMode === 'ALL_RECOMMEND' ? (
              <div className="space-y-1 flex-1 min-w-[220px]">
                <Label className="text-[11px] font-semibold text-slate-600">추천 목표 구좌</Label>
                <select
                  value={targetChannel}
                  onChange={(e) =>
                    setTargetChannel(e.target.value as 'ALL' | 'GENERAL' | 'GROUP_BUY' | 'PARTY_100')
                  }
                  className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800"
                >
                  <option value="ALL">전체 균형 추천 (공동구매 · 100원 공구 · 일반마켓)</option>
                  <option value="GROUP_BUY">공동구매 고마진 위주</option>
                  <option value="PARTY_100">100원 공구 미끼상품 위주</option>
                  <option value="GENERAL">일반 마켓 상시 판매 위주</option>
                </select>
              </div>
            ) : (
              <div className="space-y-1 flex-1 min-w-[200px]">
                <Label className="text-[11px] font-semibold text-slate-600">탐색 키워드</Label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    placeholder="예: 텀블러, 무선충전기, 생필품"
                    className="h-9 pl-8 text-xs"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1 w-28">
              <Label className="text-[11px] font-semibold text-slate-600">탐색 건수</Label>
              <select
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800"
              >
                <option value={10}>10건</option>
                <option value={20}>20건</option>
                <option value={30}>30건</option>
              </select>
            </div>

            <Button
              onClick={handleRunAnalyze}
              disabled={analyzing}
              className="h-9 bg-[#FF3B6B] hover:bg-[#E02956] text-white text-xs font-bold px-4 gap-1.5"
            >
              {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              AI 소싱 분석 실행 (기등록 상품 자동 제외)
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1 border-t border-slate-100">
            <span className="flex items-center gap-1.5">
              <Bot className="w-3.5 h-3.5 text-indigo-500" />
              비용 절감을 위해 자동 스케줄러 없이 버튼 클릭 시에만 1회 실행되며, 이미 등록·대기 중인 상품은 분석 전 단계에서 제외됩니다.
            </span>
            {lastAnalyzeSummary && (
              <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[11px] font-bold">
                최근 실행: 신규 추천 {lastAnalyzeSummary.createdProposalCount}건 / 기등록 제외 {lastAnalyzeSummary.skippedDuplicateCount}건
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 3. 상태 필터 & 검토/수정/승인 테이블 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter('PENDING')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
              statusFilter === 'PENDING'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            승인 대기 ({counts.pendingCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('APPROVED')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
              statusFilter === 'APPROVED'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            승인 등록 완료 ({counts.approvedCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('REJECTED')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
              statusFilter === 'REJECTED'
                ? 'bg-slate-700 text-white border-slate-700'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            반려됨 ({counts.rejectedCount})
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="h-10 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 uppercase">
                <th className="px-4 py-2 min-w-[240px]">후보 상품 / AI 추천 근거</th>
                <th className="px-3 py-2 text-right whitespace-nowrap">원가+배송비 / BEP</th>
                <th className="px-3 py-2 text-right whitespace-nowrap">시중 최저가</th>
                <th className="px-3 py-2 min-w-[140px]">최종 판매가 수정</th>
                <th className="px-3 py-2 min-w-[130px]">판매 구좌</th>
                <th className="px-3 py-2 text-right whitespace-nowrap">실시간 세후 순이익</th>
                <th className="px-4 py-2 text-center whitespace-nowrap">승인 처리</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loadingList && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-xs text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-slate-400" />
                    소싱 제안 목록을 불러오는 중입니다...
                  </td>
                </tr>
              )}
              {!loadingList && proposals.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-xs text-slate-500">
                    <Layers className="w-7 h-7 mx-auto mb-2 text-slate-300" />
                    해당 상태의 AI 소싱 제안이 없습니다. 상단에서 [AI 소싱 분석 실행] 버튼을 눌러 탐색해 보세요.
                  </td>
                </tr>
              )}
              {!loadingList &&
                proposals.map((p) => {
                  const edit = rowEdits[p.id] || {
                    title: p.title,
                    finalPrice: p.recommendedPrice,
                    finalSalesType: p.recommendedChannel,
                    category: resolveStandardCategory(p.category, p.title),
                    isPriceLocked: true,
                  }
                  const metrics = calculateTaxProfitMetrics(
                    p.supplyPrice,
                    p.shippingFee,
                    edit.finalPrice,
                    config,
                  )
                  const isLoss = metrics.expectedNetProfit < 0
                  const isBelowMin = metrics.expectedNetProfit < config.minNetProfit
                  const isPending = p.status === 'PENDING'
                  const isBusy = processingId === p.id

                  return (
                    <tr key={p.id} className="align-top hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <div className="flex items-start gap-3">
                          {p.thumbnailUrl ? (
                            <img
                              src={p.thumbnailUrl}
                              alt={p.title}
                              className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-100"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center shrink-0">
                              <Package className="w-5 h-5 text-slate-400" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1 space-y-1">
                            {isPending ? (
                              <Input
                                value={edit.title}
                                onChange={(e) =>
                                  setRowEdits((prev) => ({
                                    ...prev,
                                    [p.id]: { ...edit, title: e.target.value },
                                  }))
                                }
                                className="h-7 text-xs font-semibold"
                              />
                            ) : (
                              <div className="text-xs font-bold text-slate-900">{p.title}</div>
                            )}
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500 font-mono">
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                                {p.vendorCode}
                              </Badge>
                              <span>{p.vendorProductId}</span>
                              {typeof p.fitScore === 'number' && (
                                <Badge
                                  variant="outline"
                                  className={`text-[10px] font-bold px-1.5 py-0 ${
                                    p.fitScore >= 80
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : p.fitScore >= 60
                                      ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                      : 'bg-slate-100 text-slate-600 border-slate-200'
                                  }`}
                                >
                                  추천도 {p.fitScore}점
                                </Badge>
                              )}
                              {typeof p.discountPct === 'number' && p.discountPct > 0 && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] font-bold px-1.5 py-0 bg-rose-50 text-[#FF3B6B] border-rose-200"
                                >
                                  시중가 대비 -{p.discountPct}%
                                </Badge>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-600 leading-snug bg-slate-50 border border-slate-100 rounded-md px-2 py-1">
                              {p.aiReason}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3 text-right font-mono text-xs whitespace-nowrap">
                        <div className="font-semibold text-slate-800">
                          {(p.supplyPrice + p.shippingFee).toLocaleString()}원
                        </div>
                        <div className="text-[10px] text-slate-400">
                          원가 {p.supplyPrice.toLocaleString()} + 배송 {p.shippingFee.toLocaleString()}
                        </div>
                        <div className="text-[10px] font-bold text-indigo-600 mt-0.5">
                          BEP {p.bepPrice.toLocaleString()}원
                        </div>
                      </td>

                      <td className="px-3 py-3 text-right font-mono text-xs whitespace-nowrap">
                        <div className="font-semibold text-slate-700">
                          {p.marketLowestPrice.toLocaleString()}원
                        </div>
                        {p.marketLowestPrice > edit.finalPrice && (
                          <div className="text-[10px] text-emerald-600 font-semibold">
                            -{Math.round(((p.marketLowestPrice - edit.finalPrice) / p.marketLowestPrice) * 100)}% 저렴
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-3">
                        {isPending ? (
                          <div className="space-y-1">
                            <Input
                              type="number"
                              step={100}
                              min={100}
                              value={edit.finalPrice}
                              onChange={(e) =>
                                setRowEdits((prev) => ({
                                  ...prev,
                                  [p.id]: { ...edit, finalPrice: Number(e.target.value) },
                                }))
                              }
                              className="h-8 text-xs font-mono text-right font-bold"
                            />
                            <label className="flex items-center gap-1 text-[10px] text-slate-500 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={edit.isPriceLocked}
                                onChange={(e) =>
                                  setRowEdits((prev) => ({
                                    ...prev,
                                    [p.id]: { ...edit, isPriceLocked: e.target.checked },
                                  }))
                                }
                                className="rounded border-slate-300"
                              />
                              <Lock className="w-2.5 h-2.5" />
                              <span>가격 수동 고정</span>
                            </label>
                          </div>
                        ) : (
                          <div className="font-mono text-xs font-bold text-right">
                            {p.recommendedPrice.toLocaleString()}원
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-3">
                        {isPending ? (
                          <div className="space-y-1.5">
                            <select
                              value={edit.finalSalesType}
                              onChange={(e) =>
                                setRowEdits((prev) => ({
                                  ...prev,
                                  [p.id]: {
                                    ...edit,
                                    finalSalesType: e.target.value as 'GENERAL' | 'GROUP_BUY' | 'PARTY_100',
                                  },
                                }))
                              }
                              className="w-full h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-800"
                            >
                              <option value="GENERAL">일반 마켓</option>
                              <option value="GROUP_BUY">공동구매</option>
                              <option value="PARTY_100">100원 공구</option>
                            </select>
                            <select
                              value={edit.category}
                              onChange={(e) =>
                                setRowEdits((prev) => ({
                                  ...prev,
                                  [p.id]: {
                                    ...edit,
                                    category: e.target.value,
                                  },
                                }))
                              }
                              className="w-full h-7 rounded-lg border border-slate-200 bg-slate-50 px-2 text-[11px] font-medium text-slate-700"
                            >
                              {STANDARD_CATEGORIES.map((cat) => (
                                <option key={cat.code} value={cat.code}>
                                  {cat.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : (
                          <Badge variant="outline" className="text-[10px] font-semibold">
                            {p.recommendedChannel === 'PARTY_100'
                              ? '100원 공구'
                              : p.recommendedChannel === 'GROUP_BUY'
                              ? '공동구매'
                              : '일반 마켓'}
                          </Badge>
                        )}
                      </td>

                      <td className="px-3 py-3 text-right font-mono whitespace-nowrap">
                        <div
                          className={`text-xs font-bold ${
                            isLoss
                              ? 'text-rose-600'
                              : isBelowMin
                              ? 'text-amber-600'
                              : 'text-emerald-600'
                          }`}
                        >
                          {metrics.expectedNetProfit >= 0 ? '+' : ''}
                          {metrics.expectedNetProfit.toLocaleString()}원
                        </div>
                        <div className="text-[10px] text-slate-400">순마진 {metrics.marginRate}%</div>
                        {isLoss && (
                          <Badge variant="destructive" className="mt-1 text-[10px] px-1.5 py-0 gap-0.5">
                            <AlertTriangle className="w-2.5 h-2.5" />
                            적자 주의
                          </Badge>
                        )}
                        {edit.finalSalesType === 'PARTY_100' && (
                          <div className="text-[10px] text-[#FF3B6B] font-semibold mt-0.5">
                            100원 공구 특가 적용
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        {isPending ? (
                          <div className="flex items-center justify-center gap-1.5">
                            <Button
                              size="sm"
                              disabled={isBusy}
                              onClick={() => void handleApprove(p)}
                              className="h-8 bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold px-2.5 gap-1"
                            >
                              {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />}
                              수정 후 승인 등록
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isBusy}
                              onClick={() => void handleReject(p)}
                              className="h-8 border-slate-200 text-slate-600 hover:bg-rose-50 hover:text-rose-600 text-[11px] px-2"
                            >
                              반려
                            </Button>
                          </div>
                        ) : (
                          <Badge
                            variant="outline"
                            className={`text-[10px] font-bold ${
                              p.status === 'APPROVED'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-500 border-slate-200'
                            }`}
                          >
                            {p.status === 'APPROVED' ? '등록 완료' : '반려됨'}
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
    </div>
  )
}
