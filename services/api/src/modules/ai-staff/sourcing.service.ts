import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { PrismaService } from 'nestjs-prisma';
import { WholesaleService } from '../../wholesale/wholesale.service';
import type { WholesaleSearchItem } from '../../wholesale/wholesale.types';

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
    keyword?: string;
    category?: string;
    limit?: number;
  }) {
    await this.ensureSourcingTable();

    const vendorCode = dto.vendorCode === 'ONCHANNEL' ? 'ONCHANNEL' : 'DOMAEMAE';
    const limit = Math.min(30, Math.max(1, Number(dto.limit || 20)));
    const cfg = await this.getSourcingConfig();

    // 1. 도매처 어댑터에서 상품 조회
    const searchRes = await this.wholesaleService.searchProducts(vendorCode, {
      query: dto.keyword?.trim() || undefined,
      category: dto.category?.trim() || 'ALL',
      sort: 'popular',
      page: 1,
    });

    const rawItems = searchRes.items || [];

    // 2. 기등록 상품(NormalProduct, MarketProduct) 및 기존 대기 제안(AiSourcingProposal PENDING) 조회 후 사전 제외
    const [existingNormal, existingMarket, pendingProposals] = await Promise.all([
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
          status: 'PENDING',
        },
        select: { vendorProductId: true },
      }),
    ]);

    const excludedVendorIds = new Set<string>();
    for (const r of existingNormal) if (r.vendorProductId) excludedVendorIds.add(r.vendorProductId);
    for (const r of existingMarket) if (r.vendorProductId) excludedVendorIds.add(r.vendorProductId);
    for (const r of pendingProposals) if (r.vendorProductId) excludedVendorIds.add(r.vendorProductId);

    let skippedDuplicateCount = 0;
    const freshCandidates: WholesaleSearchItem[] = [];
    for (const item of rawItems) {
      if (item.isRegistered || excludedVendorIds.has(item.vendorProductId)) {
        skippedDuplicateCount += 1;
        continue;
      }
      freshCandidates.push(item);
      if (freshCandidates.length >= limit) break;
    }

    // 3. 미등록 신규 상품에 대해서만 시중 최저가 비교 + 세후 손익 계산 + 구좌 추천
    const createdProposals: any[] = [];

    for (const item of freshCandidates) {
      const supplyPrice = Math.max(0, Math.round(item.supplyPrice || 0));
      const shippingFee = Math.max(0, Math.round(item.shippingFee || 0));
      const totalCost = supplyPrice + shippingFee;

      const { bepPrice } = this.calculatePricingMetrics(supplyPrice, shippingFee, 0, cfg);
      const marketLowestPrice = await this.estimateMarketLowestPrice(item, bepPrice);

      let recommendedChannel: 'GENERAL' | 'GROUP_BUY' | 'PARTY_100' = 'GENERAL';
      let recommendedPrice = Math.ceil((bepPrice + Math.max(cfg.minNetProfit, Math.round(totalCost * 0.18))) / 100) * 100;

      // 시중 최저가 대비 가격 경쟁력 조정
      if (marketLowestPrice > bepPrice + cfg.minNetProfit && recommendedPrice > marketLowestPrice) {
        recommendedPrice = Math.max(bepPrice + cfg.minNetProfit, Math.floor((marketLowestPrice * 0.95) / 100) * 100);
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

      const discountGap = marketLowestPrice > recommendedPrice
        ? Math.round(((marketLowestPrice - recommendedPrice) / marketLowestPrice) * 100)
        : 0;

      const aiReason =
        recommendedChannel === 'PARTY_100'
          ? `총 원가 ${totalCost.toLocaleString()}원으로 100원 공구 한도(${cfg.party100MaxCost.toLocaleString()}원) 이하 생필품입니다. 바이럴 3인 파티 구좌 추천 (정상가 기준 예상 순이익 ${expectedNetProfit.toLocaleString()}원).`
          : recommendedChannel === 'GROUP_BUY'
          ? `시중 최저가(${marketLowestPrice.toLocaleString()}원) 대비 약 ${discountGap}% 저렴한 ${recommendedPrice.toLocaleString()}원 책정 시 세후 순이익 ${expectedNetProfit.toLocaleString()}원 확보 가능하여 공동구매 구좌 추천.`
          : `손익분기점(${bepPrice.toLocaleString()}원) 이상 안정 마진 확보(세후 순이익 ${expectedNetProfit.toLocaleString()}원). 일반 마켓 상시 판매 추천.`;

      const normalizedThumb = item.imageUrl?.startsWith('http://')
        ? `https://${item.imageUrl.slice(7)}`
        : item.imageUrl || null;

      const created = await this.prisma.aiSourcingProposal.create({
        data: {
          vendorCode,
          vendorProductId: item.vendorProductId,
          title: item.name,
          thumbnailUrl: normalizedThumb,
          category: item.category || 'GENERAL',
          supplyPrice,
          shippingFee,
          marketLowestPrice,
          bepPrice,
          recommendedPrice,
          expectedNetProfit,
          recommendedChannel,
          aiReason,
          status: 'PENDING',
        },
      });
      createdProposals.push(created);
    }

    return {
      ok: true,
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

    return {
      ok: true,
      proposals,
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
      category: dto.category || proposal.category || 'GENERAL',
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
          category: dto.category || proposal.category || 'GENERAL',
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
