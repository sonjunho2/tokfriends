import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { PrismaService } from 'nestjs-prisma';
import { WholesaleService } from '../../wholesale/wholesale.service';
import type { WholesaleSearchItem } from '../../wholesale/wholesale.types';
import { resolveStandardCategory } from '../../common/categories';

export interface SourcingTaxConfig {
  pgFeeRate: number;
  taxReserveRate: number;
  csReserveRate: number;
  minNetProfit: number;
  party100MaxCost: number;
}

export const DEFAULT_SOURCING_TAX_CONFIG: SourcingTaxConfig = {
  pgFeeRate: 3.3,
  taxReserveRate: 10.0,
  csReserveRate: 2.0,
  minNetProfit: 1500,
  party100MaxCost: 10000,
};

const CONFIG_KEY = 'AI_SOURCING_TAX_CONFIG';

@Injectable()
export class AiSourcingService implements OnModuleInit {
  private readonly logger = new Logger(AiSourcingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly wholesaleService: WholesaleService,
  ) {}

  async onModuleInit() {
    await this.ensureSourcingTable();
  }

  private async ensureSourcingTable() {
    const statements = [
      `CREATE TABLE IF NOT EXISTS "AiSourcingProposal" (
        "id" TEXT NOT NULL,
        "vendorCode" TEXT NOT NULL,
        "vendorProductId" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "thumbnailUrl" TEXT,
        "category" TEXT NOT NULL DEFAULT 'GENERAL',
        "supplyPrice" INTEGER NOT NULL,
        "shippingFee" INTEGER NOT NULL DEFAULT 0,
        "marketLowestPrice" INTEGER NOT NULL DEFAULT 0,
        "bepPrice" INTEGER NOT NULL,
        "recommendedPrice" INTEGER NOT NULL,
        "expectedNetProfit" INTEGER NOT NULL,
        "recommendedChannel" TEXT NOT NULL DEFAULT 'GENERAL',
        "aiReason" TEXT NOT NULL,
        "status" TEXT NOT NULL DEFAULT 'PENDING',
        "registeredProductId" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "reviewedAt" TIMESTAMP(3),
        CONSTRAINT "AiSourcingProposal_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE INDEX IF NOT EXISTS "AiSourcingProposal_vendorCode_vendorProductId_idx" ON "AiSourcingProposal"("vendorCode", "vendorProductId");`,
      `CREATE INDEX IF NOT EXISTS "AiSourcingProposal_status_createdAt_idx" ON "AiSourcingProposal"("status", "createdAt");`,
      `ALTER TABLE "NormalProduct" ADD COLUMN IF NOT EXISTS "isPriceLocked" BOOLEAN NOT NULL DEFAULT false;`,
      `ALTER TABLE "MarketProduct" ADD COLUMN IF NOT EXISTS "isPriceLocked" BOOLEAN NOT NULL DEFAULT false;`,
    ];

    for (const sql of statements) {
      try {
        await this.prisma.$executeRawUnsafe(sql);
      } catch (err: any) {
        this.logger.warn(`ensureSourcingTable notice: ${err?.message || err}`);
      }
    }
  }

  async getSourcingConfig(): Promise<SourcingTaxConfig> {
    try {
      const row = await this.prisma.systemSetting.findUnique({ where: { key: CONFIG_KEY } });
      if (row?.value) {
        const parsed = JSON.parse(row.value);
        return {
          pgFeeRate: this.toFiniteNumber(parsed.pgFeeRate, DEFAULT_SOURCING_TAX_CONFIG.pgFeeRate),
          taxReserveRate: this.toFiniteNumber(parsed.taxReserveRate, DEFAULT_SOURCING_TAX_CONFIG.taxReserveRate),
          csReserveRate: this.toFiniteNumber(parsed.csReserveRate, DEFAULT_SOURCING_TAX_CONFIG.csReserveRate),
          minNetProfit: this.toFiniteNumber(parsed.minNetProfit, DEFAULT_SOURCING_TAX_CONFIG.minNetProfit),
          party100MaxCost: this.toFiniteNumber(parsed.party100MaxCost, DEFAULT_SOURCING_TAX_CONFIG.party100MaxCost),
        };
      }
    } catch {
      // Fallback to defaults
    }
    return { ...DEFAULT_SOURCING_TAX_CONFIG };
  }

  async updateSourcingConfig(dto: Partial<SourcingTaxConfig>): Promise<SourcingTaxConfig> {
    const current = await this.getSourcingConfig();
    const next: SourcingTaxConfig = {
      pgFeeRate: Math.max(0, Math.min(30, this.toFiniteNumber(dto.pgFeeRate, current.pgFeeRate))),
      taxReserveRate: Math.max(0, Math.min(40, this.toFiniteNumber(dto.taxReserveRate, current.taxReserveRate))),
      csReserveRate: Math.max(0, Math.min(20, this.toFiniteNumber(dto.csReserveRate, current.csReserveRate))),
      minNetProfit: Math.max(0, Math.round(this.toFiniteNumber(dto.minNetProfit, current.minNetProfit))),
      party100MaxCost: Math.max(0, Math.round(this.toFiniteNumber(dto.party100MaxCost, current.party100MaxCost))),
    };

    await this.prisma.systemSetting.upsert({
      where: { key: CONFIG_KEY },
      update: { value: JSON.stringify(next) },
      create: { key: CONFIG_KEY, value: JSON.stringify(next) },
    });

    return next;
  }

  private toFiniteNumber(val: unknown, fallback: number): number {
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  }

  calculatePricingMetrics(
    supplyPrice: number,
    shippingFee: number,
    sellingPrice: number,
    cfg: SourcingTaxConfig,
  ) {
    const totalRate = Math.min(90, Math.max(0, cfg.pgFeeRate + cfg.taxReserveRate + cfg.csReserveRate));
    const netFactor = Math.max(0.1, 1 - totalRate / 100);
    const totalCost = Math.max(0, Math.round(supplyPrice)) + Math.max(0, Math.round(shippingFee));
    const bepPrice = Math.ceil(totalCost / netFactor);
    const expectedNetProfit = Math.floor(Math.max(0, sellingPrice) * netFactor - totalCost);
    return { bepPrice, expectedNetProfit, totalCost, netFactor };
  }

  private async estimateMarketLowestPrice(item: WholesaleSearchItem, bepPrice: number): Promise<number> {
    const clientId = process.env.NAVER_CLIENT_ID;
    const clientSecret = process.env.NAVER_CLIENT_SECRET;

    if (clientId && clientSecret) {
      try {
        const cleanQuery = item.name.replace(/\[[^\]]*\]/g, '').trim().slice(0, 40);
        const url = `https://openapi.naver.com/v1/search/shop.json?query=${encodeURIComponent(cleanQuery)}&display=3&sort=asc`;
        const res = await fetch(url, {
          headers: {
            'X-Naver-Client-Id': clientId,
            'X-Naver-Client-Secret': clientSecret,
          },
          signal: AbortSignal.timeout(2500),
        });
        if (res.ok) {
          const json: any = await res.json();
          const prices = (Array.isArray(json?.items) ? json.items : [])
            .map((x: any) => Number(x?.lprice || 0))
            .filter((p: number) => p > 0);
          if (prices.length > 0) {
            return Math.min(...prices);
          }
        }
      } catch {
        // Fallback below
      }
    }

    const baseRef = item.recommendedPrice > 0 ? item.recommendedPrice : Math.round(bepPrice * 1.3);
    return Math.max(Math.round((Math.max(baseRef, bepPrice * 1.18)) / 100) * 100, bepPrice + 1000);
  }

  /**
   * 수동 온디맨드 AI 소싱 분석 (자동 Cron 없음, 버튼 클릭 시에만 1회 실행)
   */
  async analyzeSourcing(dto: {
    vendorCode: 'DOMAEMAE' | 'ONCHANNEL';
    mode?: 'ALL_RECOMMEND' | 'KEYWORD';
    targetChannel?: 'ALL' | 'GENERAL' | 'GROUP_BUY' | 'PARTY_100';
    keyword?: string;
    category?: string;
    limit?: number;
  }) {
    await this.ensureSourcingTable();

    const vendorCode = dto.vendorCode === 'ONCHANNEL' ? 'ONCHANNEL' : 'DOMAEMAE';
    const mode = dto.mode === 'KEYWORD' ? 'KEYWORD' : 'ALL_RECOMMEND';
    const targetChannel = dto.targetChannel || 'ALL';
    const limit = Math.min(30, Math.max(1, Number(dto.limit || 20)));
    const cfg = await this.getSourcingConfig();

    if (mode === 'KEYWORD' && !dto.keyword?.trim()) {
      throw new BadRequestException('키워드 지정 탐색 모드에서는 검색어를 입력해주세요.');
    }

    // 1단계: 대량 후보 수집 (ALL_RECOMMEND 모드 시 인기/가격순 등 복수 페이지에서 넉넉히 수집)
    const candidateMap = new Map<string, WholesaleSearchItem>();
    const pagesToFetch = mode === 'ALL_RECOMMEND' ? [1, 2] : [1];
    const sortsToFetch: Array<'popular' | 'price_asc'> =
      mode === 'ALL_RECOMMEND' && targetChannel === 'PARTY_100'
        ? ['price_asc', 'popular']
        : ['popular'];

    for (const sort of sortsToFetch) {
      for (const page of pagesToFetch) {
        const searchRes = await this.wholesaleService.searchProducts(vendorCode, {
          query: mode === 'KEYWORD' ? dto.keyword?.trim() : undefined,
          category: dto.category?.trim() || 'ALL',
          sort,
          page,
        });
        for (const item of searchRes.items || []) {
          if (!candidateMap.has(item.vendorProductId)) {
            candidateMap.set(item.vendorProductId, item);
          }
        }
        if (candidateMap.size >= limit * 4) break;
      }
      if (candidateMap.size >= limit * 4) break;
    }

    const rawItems = Array.from(candidateMap.values());

    // 기등록 상품(NormalProduct, MarketProduct) 및 기존 제안(AiSourcingProposal) 조회 후 사전 제외
    const [existingNormal, existingMarket, existingProposals] = await Promise.all([
      this.prisma.normalProduct.findMany({
        where: {
          vendorCode,
          vendorProductId: { not: null },
          status: { not: 'DELETED' },
        },
        select: { vendorProductId: true },
      }),
      this.prisma.marketProduct.findMany({
        where: {
          vendorCode,
          vendorProductId: { not: null },
          status: { not: 'CANCELLED' },
        },
        select: { vendorProductId: true },
      }),
      this.prisma.aiSourcingProposal.findMany({
        where: {
          vendorCode,
          status: { in: ['PENDING', 'APPROVED'] },
        },
        select: { vendorProductId: true },
      }),
    ]);

    const excludedVendorIds = new Set<string>();
    for (const r of existingNormal) if (r.vendorProductId) excludedVendorIds.add(r.vendorProductId);
    for (const r of existingMarket) if (r.vendorProductId) excludedVendorIds.add(r.vendorProductId);
    for (const r of existingProposals) if (r.vendorProductId) excludedVendorIds.add(r.vendorProductId);

    let skippedDuplicateCount = 0;
    const freshCandidates: WholesaleSearchItem[] = [];
    for (const item of rawItems) {
      if (item.isRegistered || excludedVendorIds.has(item.vendorProductId)) {
        skippedDuplicateCount += 1;
        continue;
      }
      freshCandidates.push(item);
      if (freshCandidates.length >= limit * 3) break;
    }

    // 2단계: 종합 적합도 점수(fitScore 0~100) 산출 및 상위 limit건 선별
    const scoredCandidates: Array<{
      item: WholesaleSearchItem;
      supplyPrice: number;
      shippingFee: number;
      marketLowestPrice: number;
      bepPrice: number;
      recommendedPrice: number;
      expectedNetProfit: number;
      recommendedChannel: 'GENERAL' | 'GROUP_BUY' | 'PARTY_100';
      fitScore: number;
      discountPct: number;
      aiReason: string;
    }> = [];

    for (const item of freshCandidates) {
      const supplyPrice = Math.max(0, Math.round(item.supplyPrice || 0));
      const shippingFee = Math.max(0, Math.round(item.shippingFee || 0));
      const totalCost = supplyPrice + shippingFee;

      const { bepPrice } = this.calculatePricingMetrics(supplyPrice, shippingFee, 0, cfg);
      const marketLowestPrice = await this.estimateMarketLowestPrice(item, bepPrice);

      let recommendedChannel: 'GENERAL' | 'GROUP_BUY' | 'PARTY_100' = 'GENERAL';
      let recommendedPrice =
        Math.ceil((bepPrice + Math.max(cfg.minNetProfit, Math.round(totalCost * 0.18))) / 100) * 100;

      if (marketLowestPrice > bepPrice + cfg.minNetProfit && recommendedPrice > marketLowestPrice) {
        recommendedPrice = Math.max(
          bepPrice + cfg.minNetProfit,
          Math.floor((marketLowestPrice * 0.95) / 100) * 100,
        );
      }

      if (totalCost <= cfg.party100MaxCost) {
        recommendedChannel = 'PARTY_100';
      } else if (recommendedPrice <= Math.round(marketLowestPrice * 0.92)) {
        recommendedChannel = 'GROUP_BUY';
      } else {
        recommendedChannel = 'GENERAL';
      }

      const { expectedNetProfit } = this.calculatePricingMetrics(
        supplyPrice,
        shippingFee,
        recommendedPrice,
        cfg,
      );

      const discountPct =
        marketLowestPrice > recommendedPrice
          ? Math.round(((marketLowestPrice - recommendedPrice) / marketLowestPrice) * 100)
          : 0;

      // 종합 적합도 점수 (순이익 40점 + 시중가 할인 메리트 35점 + 목표 구좌 적합도 25점)
      const profitScore =
        expectedNetProfit < 0
          ? 0
          : Math.min(
              40,
              Math.round((expectedNetProfit / Math.max(1000, cfg.minNetProfit * 2.5)) * 40),
            );
      const discountScore = Math.min(35, Math.max(0, Math.round(discountPct * 1.4)));
      const channelScore =
        targetChannel === 'ALL'
          ? recommendedChannel === 'GROUP_BUY' || recommendedChannel === 'PARTY_100'
            ? 25
            : 18
          : recommendedChannel === targetChannel
          ? 25
          : targetChannel === 'PARTY_100' && totalCost <= cfg.party100MaxCost * 1.2
          ? 15
          : 5;

      const fitScore = Math.min(100, Math.max(1, profitScore + discountScore + channelScore));
      const channelLabel =
        recommendedChannel === 'PARTY_100'
          ? '100원 공구'
          : recommendedChannel === 'GROUP_BUY'
          ? '공동구매'
          : '일반마켓';

      const aiReason = `[추천도 ${fitScore}점] 시중 최저가(${marketLowestPrice.toLocaleString()}원) 대비 ${discountPct}% 저렴 · 세후 순이익 ${expectedNetProfit.toLocaleString()}원 · ${channelLabel} 적합`;

      scoredCandidates.push({
        item,
        supplyPrice,
        shippingFee,
        marketLowestPrice,
        bepPrice,
        recommendedPrice,
        expectedNetProfit,
        recommendedChannel,
        fitScore,
        discountPct,
        aiReason,
      });
    }

    scoredCandidates.sort((a, b) => b.fitScore - a.fitScore);
    const topCandidates = scoredCandidates.slice(0, limit);

    const createdProposals: any[] = [];
    for (const c of topCandidates) {
      const normalizedThumb = c.item.imageUrl?.startsWith('http://')
        ? `https://${c.item.imageUrl.slice(7)}`
        : c.item.imageUrl || null;

      const created = await this.prisma.aiSourcingProposal.create({
        data: {
          vendorCode,
          vendorProductId: c.item.vendorProductId,
          title: c.item.name,
          thumbnailUrl: normalizedThumb,
          category: resolveStandardCategory(c.item.category, c.item.name),
          supplyPrice: c.supplyPrice,
          shippingFee: c.shippingFee,
          marketLowestPrice: c.marketLowestPrice,
          bepPrice: c.bepPrice,
          recommendedPrice: c.recommendedPrice,
          expectedNetProfit: c.expectedNetProfit,
          recommendedChannel: c.recommendedChannel,
          aiReason: c.aiReason,
          status: 'PENDING',
        },
      });
      createdProposals.push({
        ...created,
        fitScore: c.fitScore,
        discountPct: c.discountPct,
      });
    }

    return {
      ok: true,
      mode,
      targetChannel,
      analyzedCount: rawItems.length,
      createdProposalCount: createdProposals.length,
      skippedDuplicateCount,
      proposals: createdProposals,
      config: cfg,
    };
  }

  async listProposals(status?: string) {
    await this.ensureSourcingTable();

    const normalizedStatus =
      status && ['PENDING', 'APPROVED', 'REJECTED'].includes(status.toUpperCase())
        ? status.toUpperCase()
        : undefined;

    const [proposals, pendingCount, approvedCount, rejectedCount, config] = await Promise.all([
      this.prisma.aiSourcingProposal.findMany({
        where: normalizedStatus ? { status: normalizedStatus } : undefined,
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      this.prisma.aiSourcingProposal.count({ where: { status: 'PENDING' } }),
      this.prisma.aiSourcingProposal.count({ where: { status: 'APPROVED' } }),
      this.prisma.aiSourcingProposal.count({ where: { status: 'REJECTED' } }),
      this.getSourcingConfig(),
    ]);

    const enriched = proposals.map((p) => {
      const match = p.aiReason?.match(/추천도\s+(\d+)점/);
      const discountPct =
        p.marketLowestPrice > p.recommendedPrice
          ? Math.round(((p.marketLowestPrice - p.recommendedPrice) / p.marketLowestPrice) * 100)
          : 0;
      const fallbackScore = Math.min(
        100,
        Math.max(
          1,
          (p.expectedNetProfit > 0 ? Math.min(40, Math.round((p.expectedNetProfit / Math.max(1000, config.minNetProfit * 2.5)) * 40)) : 0) +
            Math.min(35, Math.max(0, Math.round(discountPct * 1.4))) +
            (p.recommendedChannel === 'GROUP_BUY' || p.recommendedChannel === 'PARTY_100' ? 25 : 18),
        ),
      );
      return {
        ...p,
        fitScore: match ? Number(match[1]) : fallbackScore,
        discountPct,
      };
    });

    return {
      ok: true,
      proposals: enriched,
      counts: { pendingCount, approvedCount, rejectedCount },
      config,
    };
  }

  async approveProposal(
    id: string,
    dto: {
      finalTitle?: string;
      finalPrice: number;
      finalSalesType: 'GENERAL' | 'GROUP_BUY' | 'PARTY_100';
      category?: string;
      isPriceLocked?: boolean;
    },
  ) {
    await this.ensureSourcingTable();

    const proposal = await this.prisma.aiSourcingProposal.findUnique({ where: { id } });
    if (!proposal) {
      throw new NotFoundException('소싱 제안 안건을 찾을 수 없습니다.');
    }
    if (proposal.status === 'APPROVED') {
      throw new BadRequestException('이미 승인 등록된 제안입니다.');
    }

    const finalPrice = Math.max(100, Math.round(Number(dto.finalPrice || proposal.recommendedPrice)));
    const finalTitle = (dto.finalTitle || proposal.title).trim();
    const finalChannel = dto.finalSalesType || 'GENERAL';
    const isParty100 = finalChannel === 'PARTY_100';
    const salesType = isParty100 ? 'EVENT_ONLY' : finalChannel === 'GROUP_BUY' ? 'GROUP_BUY' : 'GENERAL';

    const importRes = await this.wholesaleService.importProducts({
      vendorCode: proposal.vendorCode,
      fixedPrice: finalPrice,
      salesType,
      isParty100Event: isParty100,
      party100Price: 100,
      category: resolveStandardCategory(dto.category || proposal.category, finalTitle),
      isAutoSync: true,
      isPriceLocked: dto.isPriceLocked !== false,
      items: [
        {
          vendorProductId: proposal.vendorProductId,
          name: finalTitle,
          supplyPrice: proposal.supplyPrice,
          shippingFee: proposal.shippingFee,
          recommendedPrice: finalPrice,
          imageUrl: proposal.thumbnailUrl || undefined,
          description: proposal.aiReason,
          category: resolveStandardCategory(dto.category || proposal.category, finalTitle),
        },
      ],
    });

    const registeredId = importRes.createdProducts?.[0]?.id ?? null;
    const cfg = await this.getSourcingConfig();
    const { expectedNetProfit } = this.calculatePricingMetrics(
      proposal.supplyPrice,
      proposal.shippingFee,
      finalPrice,
      cfg,
    );

    const updated = await this.prisma.aiSourcingProposal.update({
      where: { id },
      data: {
        title: finalTitle,
        recommendedPrice: finalPrice,
        expectedNetProfit,
        recommendedChannel: finalChannel,
        status: 'APPROVED',
        registeredProductId: registeredId,
        reviewedAt: new Date(),
      },
    });

    return {
      ok: true,
      proposal: updated,
      registeredProductId: registeredId,
      importResult: importRes,
    };
  }

  async rejectProposal(id: string) {
    await this.ensureSourcingTable();

    const proposal = await this.prisma.aiSourcingProposal.findUnique({ where: { id } });
    if (!proposal) {
      throw new NotFoundException('소싱 제안 안건을 찾을 수 없습니다.');
    }

    const updated = await this.prisma.aiSourcingProposal.update({
      where: { id },
      data: {
        status: 'REJECTED',
        reviewedAt: new Date(),
      },
    });

    return { ok: true, proposal: updated };
  }
}
