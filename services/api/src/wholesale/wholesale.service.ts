import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from 'nestjs-prisma';
import { resolveStandardCategory } from '../common/categories';
import {
  decryptAdminSettingValue,
  encryptAdminSettingValue,
} from '../modules/admin/admin-settings.crypto';
import { DomaemaeAdapter } from './adapters/domaemae.adapter';
import { OnchannelAdapter } from './adapters/onchannel.adapter';
import {
  WholesaleAdapter,
  WholesaleModeType,
  WholesaleRuntimeConfig,
  WholesaleSalesTypeValue,
  WholesaleSearchParams,
  WholesaleVendorCode,
} from './wholesale.types';

const VENDOR_CODES: WholesaleVendorCode[] = ['DOMAEMAE', 'ONCHANNEL'];

@Injectable()
export class WholesaleService implements OnModuleInit {
  private readonly logger = new Logger(WholesaleService.name);
  private readonly adapters: Record<WholesaleVendorCode, WholesaleAdapter>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly domaemaeAdapter: DomaemaeAdapter,
    private readonly onchannelAdapter: OnchannelAdapter,
  ) {
    this.adapters = {
      DOMAEMAE: this.domaemaeAdapter,
      ONCHANNEL: this.onchannelAdapter,
    };
  }

  async onModuleInit() {
    await this.ensureWholesaleSchema();
    await this.ensureDefaultConfigs();
  }

  private async ensureWholesaleSchema() {
    const statements = [
      `DO $$ BEGIN CREATE TYPE "WholesaleMode" AS ENUM ('MOCK', 'LIVE'); EXCEPTION WHEN duplicate_object THEN null; END $$;`,
      `DO $$ BEGIN CREATE TYPE "WholesaleSalesType" AS ENUM ('GENERAL', 'GROUP_BUY'); EXCEPTION WHEN duplicate_object THEN null; END $$;`,
      `DO $$ BEGIN CREATE TYPE "VendorOrderStatus" AS ENUM ('NONE', 'PENDING_VENDOR_ORDER', 'ORDERED', 'SHIPPED', 'FAILED'); EXCEPTION WHEN duplicate_object THEN null; END $$;`,
      `DO $$ BEGIN CREATE TYPE "MarketProductType" AS ENUM ('C2C_USED', 'B2C_GROUP'); EXCEPTION WHEN duplicate_object THEN null; END $$;`,
      `DO $$ BEGIN CREATE TYPE "ProductStatus" AS ENUM ('ACTIVE', 'RESERVED', 'COMPLETED', 'CANCELLED'); EXCEPTION WHEN duplicate_object THEN null; END $$;`,
      `DO $$ BEGIN CREATE TYPE "EscrowStatus" AS ENUM ('PAYMENT_PENDING', 'PAID_ESCROW', 'ESCROW_HOLD', 'SHIPPED', 'COMPLETED', 'CONFIRMED', 'CANCELLED', 'DISPUTED', 'REFUNDED'); EXCEPTION WHEN duplicate_object THEN null; END $$;`,
      `DO $$ BEGIN CREATE TYPE "MerchantStatus" AS ENUM ('PENDING_REVIEW', 'APPROVED', 'REJECTED', 'SUSPENDED'); EXCEPTION WHEN duplicate_object THEN null; END $$;`,
      `DO $$ BEGIN CREATE TYPE "ProductOwnerType" AS ENUM ('HEADQUARTERS', 'MERCHANT', 'USER_C2C'); EXCEPTION WHEN duplicate_object THEN null; END $$;`,
      `DO $$ BEGIN CREATE TYPE "NormalProductStatus" AS ENUM ('ACTIVE', 'OUT_OF_STOCK', 'HIDDEN', 'DELETED'); EXCEPTION WHEN duplicate_object THEN null; END $$;`,
      `CREATE TABLE IF NOT EXISTS "WholesaleConfig" (
        "id" TEXT NOT NULL,
        "vendorCode" TEXT NOT NULL,
        "apiKey" TEXT,
        "apiSecret" TEXT,
        "vendorUserId" TEXT,
        "mode" "WholesaleMode" NOT NULL DEFAULT 'MOCK',
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "depositBalance" INTEGER NOT NULL DEFAULT 0,
        "lastCheckedAt" TIMESTAMP(3),
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "WholesaleConfig_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "WholesaleConfig_vendorCode_key" ON "WholesaleConfig"("vendorCode");`,
      `CREATE TABLE IF NOT EXISTS "Merchant" (
        "id" TEXT NOT NULL,
        "userId" TEXT NOT NULL,
        "businessName" TEXT NOT NULL,
        "businessNumber" TEXT NOT NULL,
        "representative" TEXT NOT NULL,
        "onlineOrderNumber" TEXT,
        "businessCertUrl" TEXT,
        "onlineOrderUrl" TEXT,
        "status" "MerchantStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
        "feeRate" DOUBLE PRECISION NOT NULL DEFAULT 10.0,
        "bankName" TEXT,
        "accountNumber" TEXT,
        "accountHolder" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "Merchant_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "Merchant_userId_key" ON "Merchant"("userId");`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "Merchant_businessNumber_key" ON "Merchant"("businessNumber");`,
      `CREATE TABLE IF NOT EXISTS "NormalProduct" (
        "id" TEXT NOT NULL,
        "merchantId" TEXT NOT NULL,
        "ownerType" "ProductOwnerType" NOT NULL DEFAULT 'MERCHANT',
        "isHqDirect" BOOLEAN NOT NULL DEFAULT false,
        "allowAffiliate" BOOLEAN NOT NULL DEFAULT true,
        "affiliateCommissionRate" DECIMAL(5,2) NOT NULL DEFAULT 10.0,
        "name" TEXT NOT NULL,
        "description" TEXT NOT NULL,
        "priceKrw" INTEGER NOT NULL,
        "salePriceKrw" INTEGER,
        "stock" INTEGER NOT NULL DEFAULT 0,
        "thumbnailUrl" TEXT,
        "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
        "detailHtml" TEXT,
        "options" JSONB,
        "category" TEXT NOT NULL,
        "status" "NormalProductStatus" NOT NULL DEFAULT 'ACTIVE',
        "shippingFee" INTEGER NOT NULL DEFAULT 0,
        "vendorCode" TEXT,
        "vendorProductId" TEXT,
        "vendorOptionId" TEXT,
        "supplyPrice" INTEGER,
        "salesType" "WholesaleSalesType" NOT NULL DEFAULT 'GENERAL',
        "isAutoSync" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "NormalProduct_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE TABLE IF NOT EXISTS "MarketProduct" (
        "id" TEXT NOT NULL,
        "sellerId" TEXT NOT NULL,
        "type" "MarketProductType" NOT NULL DEFAULT 'C2C_USED',
        "title" VARCHAR(100) NOT NULL,
        "description" TEXT NOT NULL,
        "category" TEXT NOT NULL,
        "price" INTEGER NOT NULL,
        "originalPrice" INTEGER,
        "supplyPrice" INTEGER,
        "salesType" "WholesaleSalesType" NOT NULL DEFAULT 'GENERAL',
        "vendorCode" TEXT,
        "vendorProductId" TEXT,
        "vendorOptionId" TEXT,
        "targetQuantity" INTEGER NOT NULL DEFAULT 1,
        "currentQuantity" INTEGER NOT NULL DEFAULT 0,
        "thumbnailUrl" TEXT,
        "images" JSONB NOT NULL DEFAULT '[]'::jsonb,
        "detailHtml" TEXT,
        "options" JSONB,
        "status" "ProductStatus" NOT NULL DEFAULT 'ACTIVE',
        "locationName" TEXT,
        "latitude" DOUBLE PRECISION,
        "longitude" DOUBLE PRECISION,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "MarketProduct_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE TABLE IF NOT EXISTS "EscrowOrder" (
        "id" TEXT NOT NULL,
        "orderNumber" TEXT NOT NULL,
        "productId" TEXT NOT NULL,
        "buyerId" TEXT NOT NULL,
        "sellerId" TEXT NOT NULL,
        "liveId" TEXT,
        "amount" INTEGER NOT NULL,
        "feeAmount" INTEGER,
        "platformFeeRate" DOUBLE PRECISION NOT NULL DEFAULT 0.035,
        "platformFee" INTEGER NOT NULL DEFAULT 0,
        "sellerPayout" INTEGER NOT NULL DEFAULT 0,
        "status" "EscrowStatus" NOT NULL DEFAULT 'PAYMENT_PENDING',
        "pgProvider" TEXT DEFAULT 'TOSS_PAYMENTS',
        "pgPaymentKey" TEXT,
        "courierCode" TEXT,
        "trackingNumber" TEXT,
        "vendorCode" TEXT,
        "vendorOrderStatus" "VendorOrderStatus" NOT NULL DEFAULT 'NONE',
        "vendorOrderId" TEXT,
        "vendorOptionId" TEXT,
        "selectedOptionName" TEXT,
        "vendorErrorMessage" TEXT,
        "recipientName" TEXT,
        "recipientPhone" TEXT,
        "shippingAddress" TEXT,
        "chatRoomId" TEXT,
        "disputeReason" TEXT,
        "streamerId" TEXT,
        "streamerCommissionAmount" INTEGER NOT NULL DEFAULT 0,
        "confirmedAt" TIMESTAMP(3),
        "cancelledAt" TIMESTAMP(3),
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "EscrowOrder_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "EscrowOrder_orderNumber_key" ON "EscrowOrder"("orderNumber");`,
      `ALTER TABLE "EscrowOrder" ADD COLUMN IF NOT EXISTS "courierCode" TEXT;`,
      `ALTER TABLE "EscrowOrder" ADD COLUMN IF NOT EXISTS "trackingNumber" TEXT;`,
      `ALTER TABLE "EscrowOrder" ADD COLUMN IF NOT EXISTS "vendorCode" TEXT;`,
      `ALTER TABLE "EscrowOrder" ADD COLUMN IF NOT EXISTS "vendorOrderStatus" "VendorOrderStatus" NOT NULL DEFAULT 'NONE';`,
      `ALTER TABLE "EscrowOrder" ADD COLUMN IF NOT EXISTS "vendorOrderId" TEXT;`,
      `ALTER TABLE "EscrowOrder" ADD COLUMN IF NOT EXISTS "vendorOptionId" TEXT;`,
      `ALTER TABLE "EscrowOrder" ADD COLUMN IF NOT EXISTS "selectedOptionName" TEXT;`,
      `ALTER TABLE "EscrowOrder" ADD COLUMN IF NOT EXISTS "vendorErrorMessage" TEXT;`,
      `ALTER TABLE "EscrowOrder" ADD COLUMN IF NOT EXISTS "recipientName" TEXT;`,
      `ALTER TABLE "EscrowOrder" ADD COLUMN IF NOT EXISTS "recipientPhone" TEXT;`,
      `ALTER TABLE "EscrowOrder" ADD COLUMN IF NOT EXISTS "shippingAddress" TEXT;`,
      `ALTER TABLE "NormalProduct" ADD COLUMN IF NOT EXISTS "detailHtml" TEXT;`,
      `ALTER TABLE "NormalProduct" ADD COLUMN IF NOT EXISTS "options" JSONB;`,
      `ALTER TABLE "NormalProduct" ADD COLUMN IF NOT EXISTS "vendorCode" TEXT;`,
      `ALTER TABLE "NormalProduct" ADD COLUMN IF NOT EXISTS "vendorProductId" TEXT;`,
      `ALTER TABLE "NormalProduct" ADD COLUMN IF NOT EXISTS "vendorOptionId" TEXT;`,
      `ALTER TABLE "NormalProduct" ADD COLUMN IF NOT EXISTS "supplyPrice" INTEGER;`,
      `ALTER TABLE "NormalProduct" ADD COLUMN IF NOT EXISTS "salesType" "WholesaleSalesType" NOT NULL DEFAULT 'GENERAL';`,
      `ALTER TABLE "NormalProduct" ADD COLUMN IF NOT EXISTS "isAutoSync" BOOLEAN NOT NULL DEFAULT true;`,
      `ALTER TABLE "NormalProduct" ADD COLUMN IF NOT EXISTS "isPriceLocked" BOOLEAN NOT NULL DEFAULT false;`,
      `ALTER TABLE "MarketProduct" ADD COLUMN IF NOT EXISTS "supplyPrice" INTEGER;`,
      `ALTER TABLE "MarketProduct" ADD COLUMN IF NOT EXISTS "salesType" "WholesaleSalesType" NOT NULL DEFAULT 'GENERAL';`,
      `ALTER TABLE "MarketProduct" ADD COLUMN IF NOT EXISTS "vendorCode" TEXT;`,
      `ALTER TABLE "MarketProduct" ADD COLUMN IF NOT EXISTS "vendorProductId" TEXT;`,
      `ALTER TABLE "MarketProduct" ADD COLUMN IF NOT EXISTS "vendorOptionId" TEXT;`,
      `ALTER TABLE "MarketProduct" ADD COLUMN IF NOT EXISTS "thumbnailUrl" TEXT;`,
      `ALTER TABLE "MarketProduct" ADD COLUMN IF NOT EXISTS "detailHtml" TEXT;`,
      `ALTER TABLE "MarketProduct" ADD COLUMN IF NOT EXISTS "options" JSONB;`,
      `ALTER TABLE "MarketProduct" ADD COLUMN IF NOT EXISTS "isPriceLocked" BOOLEAN NOT NULL DEFAULT false;`,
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
    ];

    for (const sql of statements) {
      try {
        await this.prisma.$executeRawUnsafe(sql);
      } catch (err: any) {
        this.logger.warn(`ensureWholesaleSchema notice: ${err?.message || err}`);
      }
    }
  }

  private assertVendorCode(raw: string): WholesaleVendorCode {
    const upper = (raw || '').trim().toUpperCase();
    if (upper === 'DOMAEMAE' || upper === 'ONCHANNEL') {
      return upper;
    }
    throw new BadRequestException(`지원하지 않는 도매처 코드입니다: ${raw}`);
  }

  private getAdapter(vendorCode: WholesaleVendorCode): WholesaleAdapter {
    return this.adapters[vendorCode];
  }

  private maskSecret(value?: string | null): string {
    if (!value) return '';
    if (value.length <= 4) return '****';
    if (value.length <= 8) return `${value.slice(0, 2)}****${value.slice(-2)}`;
    return `${value.slice(0, 4)}****${value.slice(-4)}`;
  }

  private safeDecrypt(encrypted?: string | null, settingId?: string): string {
    if (!encrypted || !settingId) return '';
    try {
      return decryptAdminSettingValue(encrypted, settingId);
    } catch {
      return '';
    }
  }

  private async ensureDefaultConfigs() {
    try {
      for (const vendorCode of VENDOR_CODES) {
        const defaultBalance = vendorCode === 'DOMAEMAE' ? 1500000 : 2000000;
        await this.prisma.wholesaleConfig.upsert({
          where: { vendorCode },
          update: {},
          create: {
            vendorCode,
            mode: 'MOCK',
            isActive: true,
            depositBalance: defaultBalance,
            vendorUserId: vendorCode === 'DOMAEMAE' ? 'mocco_domaemae_demo' : 'mocco_onchannel_demo',
          },
        });
      }
    } catch (err: any) {
      this.logger.warn(`ensureDefaultConfigs notice: ${err?.message || err}`);
    }
  }

  private async getRuntimeConfig(vendorCode: WholesaleVendorCode): Promise<WholesaleRuntimeConfig> {
    await this.ensureDefaultConfigs();
    const row = await this.prisma.wholesaleConfig.findUnique({ where: { vendorCode } });
    if (!row) {
      return { vendorCode, mode: 'MOCK' };
    }
    return {
      vendorCode,
      mode: row.mode as WholesaleModeType,
      apiKey: this.safeDecrypt(row.apiKey, `wholesale:${vendorCode}:apiKey`),
      apiSecret: this.safeDecrypt(row.apiSecret, `wholesale:${vendorCode}:apiSecret`),
      vendorUserId: row.vendorUserId,
    };
  }

  async getConfigs() {
    await this.ensureDefaultConfigs();
    const rows = await this.prisma.wholesaleConfig.findMany({
      orderBy: { vendorCode: 'asc' },
    });
    return {
      ok: true,
      items: rows.map((row) => {
        const plainKey = this.safeDecrypt(row.apiKey, `wholesale:${row.vendorCode}:apiKey`);
        const plainSecret = this.safeDecrypt(row.apiSecret, `wholesale:${row.vendorCode}:apiSecret`);
        return {
          id: row.id,
          vendorCode: row.vendorCode,
          vendorName: row.vendorCode === 'DOMAEMAE' ? '도매매 (Domaemae)' : '온채널 (Onchannel)',
          mode: row.mode,
          isActive: row.isActive,
          vendorUserId: row.vendorUserId || '',
          hasApiKey: Boolean(plainKey),
          apiKeyMasked: this.maskSecret(plainKey),
          hasApiSecret: Boolean(plainSecret),
          apiSecretMasked: this.maskSecret(plainSecret),
          depositBalance: row.depositBalance,
          lastCheckedAt: row.lastCheckedAt?.toISOString() ?? null,
          updatedAt: row.updatedAt.toISOString(),
        };
      }),
    };
  }

  async updateConfig(
    vendorCodeRaw: string,
    dto: {
      apiKey?: string;
      apiSecret?: string;
      vendorUserId?: string;
      mode?: WholesaleModeType;
      isActive?: boolean;
    },
  ) {
    const vendorCode = this.assertVendorCode(vendorCodeRaw);
    await this.ensureDefaultConfigs();

    const existing = await this.prisma.wholesaleConfig.findUnique({ where: { vendorCode } });
    if (!existing) {
      throw new NotFoundException('도매처 설정을 찾을 수 없습니다.');
    }

    const updateData: any = {};
    if (dto.vendorUserId !== undefined) updateData.vendorUserId = dto.vendorUserId.trim() || null;
    if (dto.mode === 'MOCK' || dto.mode === 'LIVE') updateData.mode = dto.mode;
    if (dto.isActive !== undefined) updateData.isActive = Boolean(dto.isActive);

    if (dto.apiKey !== undefined && !dto.apiKey.includes('****')) {
      const trimmed = dto.apiKey.trim();
      updateData.apiKey = trimmed
        ? encryptAdminSettingValue(trimmed, `wholesale:${vendorCode}:apiKey`)
        : null;
    }

    if (dto.apiSecret !== undefined && !dto.apiSecret.includes('****')) {
      const trimmed = dto.apiSecret.trim();
      updateData.apiSecret = trimmed
        ? encryptAdminSettingValue(trimmed, `wholesale:${vendorCode}:apiSecret`)
        : null;
    }

    await this.prisma.wholesaleConfig.update({
      where: { vendorCode },
      data: updateData,
    });

    const configs = await this.getConfigs();
    return {
      ok: true,
      item: configs.items.find((i) => i.vendorCode === vendorCode),
    };
  }

  async testConfig(vendorCodeRaw: string) {
    const vendorCode = this.assertVendorCode(vendorCodeRaw);
    const runtimeConfig = await this.getRuntimeConfig(vendorCode);
    const result = await this.getAdapter(vendorCode).testConnection(runtimeConfig);

    await this.prisma.wholesaleConfig.update({
      where: { vendorCode },
      data: {
        depositBalance: result.depositBalance,
        lastCheckedAt: new Date(),
      },
    });

    return {
      ok: result.ok,
      vendorCode,
      mode: result.mode,
      depositBalance: result.depositBalance,
      message: result.message,
      lastCheckedAt: new Date().toISOString(),
    };
  }

  async searchProducts(
    vendorCodeRaw: string,
    params: WholesaleSearchParams,
  ) {
    const vendorCode = this.assertVendorCode(vendorCodeRaw);
    const runtimeConfig = await this.getRuntimeConfig(vendorCode);
    const response = await this.getAdapter(vendorCode).searchProducts(runtimeConfig, params);

    const vendorIds = response.items.map((i) => i.vendorProductId);
    const existingRows = vendorIds.length
      ? await this.prisma.normalProduct.findMany({
          where: {
            vendorCode,
            vendorProductId: { in: vendorIds },
            status: { not: 'DELETED' },
          },
          select: {
            id: true,
            vendorProductId: true,
          },
        })
      : [];

    const existingMap = new Map(existingRows.map((r) => [r.vendorProductId, r.id]));

    return {
      ok: true,
      vendorCode,
      mode: response.mode,
      page: response.page,
      total: response.total,
      items: response.items.map((item) => {
        const registeredId = existingMap.get(item.vendorProductId) ?? null;
        return {
          ...item,
          isRegistered: Boolean(registeredId),
          registeredProductId: registeredId,
        };
      }),
    };
  }

  private async ensureHqMerchantId(): Promise<string> {
    const existing = await this.prisma.merchant.findUnique({ where: { id: 'mer-hq' } });
    if (existing) return existing.id;

    let owner = await this.prisma.user.findFirst({
      where: { OR: [{ email: 'admin@mocco.local' }, { role: 'admin' }] },
      select: { id: true },
    });
    if (!owner) {
      owner = await this.prisma.user.create({
        data: {
          email: 'hq-wholesale@mocco.local',
          nickname: 'mocco_hq_wholesale',
          displayName: '모꼬 본사 직영관',
          role: 'admin',
          status: 'active',
        },
        select: { id: true },
      });
    }

    const byUser = await this.prisma.merchant.findUnique({ where: { userId: owner.id } });
    if (byUser) return byUser.id;

    const created = await this.prisma.merchant.create({
      data: {
        id: 'mer-hq',
        userId: owner.id,
        businessName: '모꼬(MOCCO) B2B 위탁 직영관',
        businessNumber: '000-00-00001',
        representative: '모꼬 운영팀',
        status: 'APPROVED',
      },
      select: { id: true },
    });
    return created.id;
  }

  async importProducts(dto: {
    vendorCode: string;
    marginRate?: number;
    fixedPrice?: number;
    salesType?: WholesaleSalesTypeValue;
    isParty100Event?: boolean;
    party100Price?: number;
    party100Stock?: number;
    category?: string;
    isAutoSync?: boolean;
    isPriceLocked?: boolean;
    items: Array<{
      vendorProductId: string;
      vendorOptionId?: string;
      name: string;
      supplyPrice: number;
      recommendedPrice?: number;
      shippingFee?: number;
      stock?: number;
      imageUrl?: string;
      description?: string;
      detailHtml?: string;
      category?: string;
      options?: Array<{ optionId?: string; optionName?: string; name?: string; value?: string; extraPrice?: number; stock?: number }>;
    }>;
  }) {
    const vendorCode = this.assertVendorCode(dto.vendorCode);
    if (!Array.isArray(dto.items) || dto.items.length === 0) {
      throw new BadRequestException('등록할 도매 상품을 1개 이상 선택해주세요.');
    }

    const merchantId = await this.ensureHqMerchantId();
    const marginRate = typeof dto.marginRate === 'number' && dto.marginRate >= 0 ? dto.marginRate : 25;
    const salesType: WholesaleSalesTypeValue =
      dto.salesType === 'GROUP_BUY'
        ? 'GROUP_BUY'
        : dto.salesType === 'EVENT_ONLY'
        ? 'EVENT_ONLY'
        : 'GENERAL';
    const isParty100Event = Boolean(dto.isParty100Event) || salesType === 'EVENT_ONLY';
    const party100Price = Math.max(0, Number(dto.party100Price ?? 100));
    const party100Stock = dto.party100Stock !== undefined && dto.party100Stock !== null ? Number(dto.party100Stock) : null;

    const vendorProductIds = dto.items.map((i) => i.vendorProductId);
    const existingRows = await this.prisma.normalProduct.findMany({
      where: {
        vendorCode,
        vendorProductId: { in: vendorProductIds },
        status: { not: 'DELETED' },
      },
      select: { id: true, vendorProductId: true },
    });
    const existingSet = new Set(existingRows.map((r) => r.vendorProductId));

    const createdProducts: any[] = [];
    const skippedIds: string[] = [];

    for (const item of dto.items) {
      if (existingSet.has(item.vendorProductId)) {
        skippedIds.push(item.vendorProductId);
        continue;
      }

      const supply = Math.max(0, Number(item.supplyPrice || 0));
      const calcSalePrice =
        dto.fixedPrice && dto.fixedPrice > 0
          ? Math.round(dto.fixedPrice)
          : Math.round((supply * (1 + marginRate / 100)) / 100) * 100;
      const priceKrw =
        dto.fixedPrice && dto.fixedPrice > 0
          ? calcSalePrice
          : Math.max(calcSalePrice, Number(item.recommendedPrice || calcSalePrice));

      const normalizedOptions = Array.isArray(item.options)
        ? item.options.map((opt) => ({
            name: opt.name || '옵션',
            value: opt.value || opt.optionName || '기본',
            extraPrice: Number(opt.extraPrice || 0),
            stock: Number(opt.stock ?? 50),
            vendorOptionId: opt.optionId || item.vendorOptionId || null,
          }))
        : item.vendorOptionId
        ? [{ name: '옵션', value: '기본 옵션', extraPrice: 0, stock: Number(item.stock ?? 100), vendorOptionId: item.vendorOptionId }]
        : [];

      const normalizedImageUrl =
        item.imageUrl && String(item.imageUrl).trim().startsWith('http://')
          ? `https://${String(item.imageUrl).trim().slice(7)}`
          : item.imageUrl
          ? String(item.imageUrl).trim()
          : '';

      const detailHtml =
        item.detailHtml ||
        (normalizedImageUrl
          ? `<div class="wholesale-detail"><img src="${normalizedImageUrl}" alt="${item.name}" /><p>${item.description || item.name}</p></div>`
          : `<p>${item.description || item.name}</p>`);

      const created = await this.prisma.normalProduct.create({
        data: {
          merchantId,
          ownerType: 'HEADQUARTERS',
          isHqDirect: true,
          allowAffiliate: true,
          name: item.name,
          description: item.description || item.name,
          priceKrw,
          salePriceKrw: calcSalePrice,
          stock: Math.max(1, Number(item.stock ?? 100)),
          thumbnailUrl: normalizedImageUrl || null,
          images: normalizedImageUrl ? [normalizedImageUrl] : [],
          detailHtml,
          options: normalizedOptions as any,
          category:
            dto.category && dto.category !== 'AUTO'
              ? resolveStandardCategory(dto.category, item.name)
              : resolveStandardCategory(item.category, item.name),
          status: 'ACTIVE',
          shippingFee: Math.max(0, Number(item.shippingFee ?? 0)),
          vendorCode,
          vendorProductId: item.vendorProductId,
          vendorOptionId: item.vendorOptionId || null,
          supplyPrice: supply,
          salesType,
          isParty100Event,
          party100Price,
          party100Stock,
          isAutoSync: dto.isAutoSync ?? true,
          isPriceLocked: Boolean(dto.isPriceLocked ?? (dto.fixedPrice && dto.fixedPrice > 0)),
        },
        select: {
          id: true,
          vendorCode: true,
          vendorProductId: true,
          name: true,
          salePriceKrw: true,
          supplyPrice: true,
          salesType: true,
        },
      });
      createdProducts.push(created);
      existingSet.add(item.vendorProductId);
    }

    return {
      ok: true,
      createdCount: createdProducts.length,
      skippedCount: skippedIds.length,
      createdProducts,
      skippedIds,
    };
  }

  async getOrders(statusFilter?: string) {
    try {
      return await this.fetchOrdersInternal(statusFilter);
    } catch (err: any) {
      this.logger.warn(`getOrders first attempt failed (${err?.message || err}); running ensureWholesaleSchema and retrying...`);
      await this.ensureWholesaleSchema();
      await this.ensureDefaultConfigs();
      try {
        return await this.fetchOrdersInternal(statusFilter);
      } catch (retryErr: any) {
        this.logger.error(`getOrders retry failed: ${retryErr?.message || retryErr}`);
        return {
          ok: true,
          items: [],
          summary: {
            pendingCount: 0,
            totalSupplyCost: 0,
            totalSaleAmount: 0,
            totalExpectedProfit: 0,
            byVendor: VENDOR_CODES.map((vc) => ({
              vendorCode: vc,
              count: 0,
              requiredDeposit: 0,
              currentBalance: 0,
            })),
          },
        };
      }
    }
  }

  private async fetchOrdersInternal(statusFilter?: string) {
    await this.ensureDefaultConfigs();
    const where: any = {
      vendorCode: { in: VENDOR_CODES },
    };
    if (statusFilter && statusFilter !== 'ALL') {
      where.vendorOrderStatus = statusFilter;
    } else {
      where.vendorOrderStatus = { not: 'NONE' };
    }

    const orders = await this.prisma.escrowOrder.findMany({
      where,
      include: {
        product: {
          select: {
            id: true,
            title: true,
            images: true,
            price: true,
          },
        },
        buyer: {
          select: {
            id: true,
            nickname: true,
            displayName: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const configs = await this.prisma.wholesaleConfig.findMany();
    const balanceMap = new Map(configs.map((c) => [c.vendorCode, c.depositBalance]));

    const mapped = orders.map((o) => {
      const supplyEstimate = Math.round(o.amount * 0.72);
      const images = Array.isArray(o.product?.images) ? (o.product.images as string[]) : [];
      return {
        id: o.id,
        orderNumber: o.orderNumber,
        vendorCode: o.vendorCode || 'DOMAEMAE',
        vendorOrderStatus: o.vendorOrderStatus,
        vendorOrderId: o.vendorOrderId,
        vendorErrorMessage: o.vendorErrorMessage,
        courierCode: o.courierCode,
        trackingNumber: o.trackingNumber,
        productId: o.productId,
        productTitle: o.product?.title || '위탁 상품',
        productImage: images[0] || null,
        buyerName: o.recipientName || o.buyer?.displayName || o.buyer?.nickname || '구매자',
        recipientPhone: o.recipientPhone || '010-0000-0000',
        shippingAddress: o.shippingAddress || '서울특별시 강남구 테헤란로 123',
        saleAmount: o.amount,
        supplyAmount: supplyEstimate,
        expectedProfit: o.amount - supplyEstimate,
        createdAt: o.createdAt.toISOString(),
      };
    });

    const pendingItems = mapped.filter((m) => m.vendorOrderStatus === 'PENDING_VENDOR_ORDER');
    const summaryByVendor = VENDOR_CODES.map((vc) => {
      const vendorOrders = pendingItems.filter((i) => i.vendorCode === vc);
      return {
        vendorCode: vc,
        count: vendorOrders.length,
        requiredDeposit: vendorOrders.reduce((sum, i) => sum + i.supplyAmount, 0),
        currentBalance: balanceMap.get(vc) ?? 0,
      };
    });

    return {
      ok: true,
      items: mapped,
      summary: {
        pendingCount: pendingItems.length,
        totalSupplyCost: pendingItems.reduce((sum, i) => sum + i.supplyAmount, 0),
        totalSaleAmount: pendingItems.reduce((sum, i) => sum + i.saleAmount, 0),
        totalExpectedProfit: pendingItems.reduce((sum, i) => sum + i.expectedProfit, 0),
        byVendor: summaryByVendor,
      },
    };
  }

  async seedMockPendingOrders() {
    let user = await this.prisma.user.findFirst({ select: { id: true } });
    if (!user) {
      user = await this.prisma.user.create({
        data: {
          email: 'mock-buyer@mocco.local',
          nickname: '모꼬구매자',
          displayName: '김모꼬',
          role: 'user',
          status: 'active',
        },
        select: { id: true },
      });
    }

    const samples = [
      {
        vendorCode: 'DOMAEMAE',
        productId: 'mock-mp-domaemae-1',
        title: '[도매매] 무선 BLDC 초강력 핸디 미니 청소기 (C타입 충전)',
        image: 'https://images.unsplash.com/photo-1558317374-067fb5f30001?w=300',
        amount: 24900,
        recipientName: '박지훈',
        recipientPhone: '010-2345-6789',
        shippingAddress: '서울시 강남구 테헤란로 427 위워크타워 10층',
      },
      {
        vendorCode: 'ONCHANNEL',
        productId: 'mock-mp-onchannel-1',
        title: '[온채널] 저분자 피쉬 콜라겐 비오틴 펩타이드 90포 (3개월분)',
        image: 'https://images.unsplash.com/photo-1550572017-edd951b55104?w=300',
        amount: 19900,
        recipientName: '이서연',
        recipientPhone: '010-9876-5432',
        shippingAddress: '경기도 성남시 분당구 판교역로 166',
      },
      {
        vendorCode: 'DOMAEMAE',
        productId: 'mock-mp-domaemae-2',
        title: '[도매매] 감성 LED 무드등 무선충전 알람 탁상시계',
        image: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=300',
        amount: 18900,
        recipientName: '최민수',
        recipientPhone: '010-5555-1212',
        shippingAddress: '부산시 해운대구 센텀중앙로 97',
      },
    ];

    const createdIds: string[] = [];
    for (const s of samples) {
      await this.prisma.marketProduct.upsert({
        where: { id: s.productId },
        update: { title: s.title, price: s.amount },
        create: {
          id: s.productId,
          sellerId: user.id,
          type: 'C2C_USED',
          title: s.title,
          description: s.title,
          category: 'DIGITAL',
          price: s.amount,
          images: [s.image],
          status: 'ACTIVE',
        },
      });

      const orderNumber = `ORD-WS-${Date.now().toString().slice(-6)}-${Math.floor(10 + Math.random() * 89)}`;
      const created = await this.prisma.escrowOrder.create({
        data: {
          orderNumber,
          productId: s.productId,
          buyerId: user.id,
          sellerId: user.id,
          amount: s.amount,
          platformFee: Math.round(s.amount * 0.035),
          sellerPayout: Math.round(s.amount * 0.965),
          status: 'PAID_ESCROW',
          vendorCode: s.vendorCode,
          vendorOrderStatus: 'PENDING_VENDOR_ORDER',
          recipientName: s.recipientName,
          recipientPhone: s.recipientPhone,
          shippingAddress: s.shippingAddress,
        },
        select: { id: true },
      });
      createdIds.push(created.id);
    }

    return { ok: true, createdCount: createdIds.length, createdIds };
  }

  async batchOrder(orderIds: string[]) {
    if (!Array.isArray(orderIds) || orderIds.length === 0) {
      throw new BadRequestException('발주할 주문을 1건 이상 선택해주세요.');
    }

    const orders = await this.prisma.escrowOrder.findMany({
      where: {
        id: { in: orderIds },
        vendorOrderStatus: { in: ['PENDING_VENDOR_ORDER', 'FAILED'] },
      },
      include: {
        product: { select: { title: true } },
        buyer: { select: { displayName: true, nickname: true } },
      },
    });

    if (orders.length === 0) {
      throw new BadRequestException('발주 가능한 대기 주문이 없습니다.');
    }

    // 도매처별 그룹핑
    const grouped = new Map<WholesaleVendorCode, typeof orders>();
    for (const order of orders) {
      const vc = this.assertVendorCode(order.vendorCode || 'DOMAEMAE');
      grouped.set(vc, [...(grouped.get(vc) ?? []), order]);
    }

    const results: Array<{ orderId: string; orderNumber: string; success: boolean; vendorOrderId?: string; errorMessage?: string }> = [];

    for (const [vendorCode, groupOrders] of grouped.entries()) {
      const runtimeConfig = await this.getRuntimeConfig(vendorCode);
      const payloads = groupOrders.map((o) => ({
        orderId: o.id,
        orderNumber: o.orderNumber,
        vendorProductId: o.productId,
        productName: o.product?.title || '위탁 상품',
        quantity: 1,
        supplyPrice: Math.round(o.amount * 0.72),
        recipientName: o.recipientName || o.buyer?.displayName || o.buyer?.nickname || '수령인',
        recipientPhone: o.recipientPhone || '010-0000-0000',
        shippingAddress: o.shippingAddress || '서울특별시 강남구 테헤란로 123',
      }));

      // 예치금 잔액 부족 사전 방어
      const configRow = await this.prisma.wholesaleConfig.findUnique({
        where: { vendorCode },
        select: { depositBalance: true },
      });
      const currentBalance = configRow?.depositBalance ?? 0;
      const requiredDeposit = payloads.reduce((sum, p) => sum + p.supplyPrice, 0);
      if (requiredDeposit > currentBalance) {
        const vendorLabel = vendorCode === 'DOMAEMAE' ? '도매매' : '온채널';
        throw new BadRequestException(
          `[${vendorLabel}] 예치금이 부족하여 발주를 진행할 수 없습니다. (필요 금액: ₩${requiredDeposit.toLocaleString()}, 현재 예치금: ₩${currentBalance.toLocaleString()})`,
        );
      }

      const apiResults = await this.getAdapter(vendorCode).createOrder(runtimeConfig, payloads);
      let totalDeduct = 0;

      for (const res of apiResults) {
        const orig = groupOrders.find((o) => o.id === res.orderId);
        if (!orig) continue;

        if (res.success && res.vendorOrderId) {
          await this.prisma.escrowOrder.update({
            where: { id: orig.id },
            data: {
              vendorOrderStatus: 'ORDERED',
              vendorOrderId: res.vendorOrderId,
              vendorErrorMessage: null,
            },
          });
          totalDeduct += Math.round(orig.amount * 0.72);
        } else {
          await this.prisma.escrowOrder.update({
            where: { id: orig.id },
            data: {
              vendorOrderStatus: 'FAILED',
              vendorErrorMessage: res.errorMessage || '도매처 발주 처리 실패',
            },
          });
        }
        results.push({
          orderId: orig.id,
          orderNumber: orig.orderNumber,
          success: res.success,
          vendorOrderId: res.vendorOrderId,
          errorMessage: res.errorMessage,
        });
      }

      if (totalDeduct > 0) {
        await this.prisma.wholesaleConfig.updateMany({
          where: { vendorCode },
          data: { depositBalance: { decrement: totalDeduct } },
        });
      }
    }

    return {
      ok: true,
      successCount: results.filter((r) => r.success).length,
      failedCount: results.filter((r) => !r.success).length,
      results,
    };
  }

  @Cron(CronExpression.EVERY_30_MINUTES)
  async scheduledSyncTracking() {
    try {
      await this.syncTracking();
    } catch (err: any) {
      this.logger.warn(`scheduledSyncTracking notice: ${err?.message || err}`);
    }
  }

  @Cron(CronExpression.EVERY_HOUR)
  async scheduledSyncCatalog() {
    try {
      const res = await this.syncCatalog();
      if (res.updatedCount > 0) {
        this.logger.log(`scheduledSyncCatalog updated ${res.updatedCount} products`);
      }
    } catch (err: any) {
      this.logger.warn(`scheduledSyncCatalog notice: ${err?.message || err}`);
    }
  }

  async syncCatalog() {
    const autoSyncProducts = await this.prisma.normalProduct.findMany({
      where: {
        vendorCode: { in: ['DOMAEMAE', 'ONCHANNEL'] },
        isAutoSync: true,
        vendorProductId: { not: null },
      },
      select: {
        id: true,
        vendorCode: true,
        vendorProductId: true,
        supplyPrice: true,
        stock: true,
        status: true,
        isPriceLocked: true,
      },
    });

    if (autoSyncProducts.length === 0) {
      return { ok: true, checkedCount: 0, updatedCount: 0, message: '자동 동기화 대상 소싱 상품이 없습니다.' };
    }

    const grouped = new Map<WholesaleVendorCode, typeof autoSyncProducts>();
    for (const p of autoSyncProducts) {
      const vc = this.assertVendorCode(p.vendorCode || 'DOMAEMAE');
      grouped.set(vc, [...(grouped.get(vc) ?? []), p]);
    }

    let updatedCount = 0;
    for (const [vendorCode, products] of grouped.entries()) {
      const runtimeConfig = await this.getRuntimeConfig(vendorCode);

      const catalog = await this.getAdapter(vendorCode).searchProducts(runtimeConfig, { page: 1 });
      const itemMap = new Map(catalog.items.map((item) => [item.vendorProductId, item]));

      for (const prod of products) {
        const remote = prod.vendorProductId ? itemMap.get(prod.vendorProductId) : undefined;
        if (!remote) continue;

        const nextStock = Math.max(0, remote.stock ?? 0);
        const nextStatus = nextStock <= 0 ? 'OUT_OF_STOCK' : prod.status === 'OUT_OF_STOCK' ? 'ACTIVE' : prod.status;
        const nextSupply = remote.supplyPrice > 0 ? remote.supplyPrice : prod.supplyPrice;

        // isPriceLocked === true인 상품은 품절/재고 상태만 동기화하고 사람 직원이 확정한 판매가·가격체계는 덮어쓰지 않음
        const shouldUpdateSupply = !prod.isPriceLocked && nextSupply !== prod.supplyPrice;

        if (
          nextStock !== prod.stock ||
          nextStatus !== prod.status ||
          shouldUpdateSupply
        ) {
          await this.prisma.normalProduct.update({
            where: { id: prod.id },
            data: {
              stock: nextStock,
              status: nextStatus,
              ...(shouldUpdateSupply && nextSupply != null ? { supplyPrice: nextSupply } : {}),
            },
          });
          updatedCount += 1;
        }
      }
    }

    return {
      ok: true,
      checkedCount: autoSyncProducts.length,
      updatedCount,
      message: `${autoSyncProducts.length}개 소싱 상품 점검 완료 (${updatedCount}개 품절/재고/공급가 갱신)`,
    };
  }

  async syncTracking(orderIds?: string[]) {
    const where: any = {
      vendorOrderStatus: 'ORDERED',
      vendorOrderId: { not: null },
    };
    if (orderIds && orderIds.length > 0) {
      where.id = { in: orderIds };
    }

    const orderedList = await this.prisma.escrowOrder.findMany({ where });
    if (orderedList.length === 0) {
      return { ok: true, updatedCount: 0, message: '송장 동기화 대기 중인 발주 완료 주문이 없습니다.' };
    }

    const grouped = new Map<WholesaleVendorCode, typeof orderedList>();
    for (const o of orderedList) {
      const vc = this.assertVendorCode(o.vendorCode || 'DOMAEMAE');
      grouped.set(vc, [...(grouped.get(vc) ?? []), o]);
    }

    let updatedCount = 0;
    for (const [vendorCode, groupOrders] of grouped.entries()) {
      const runtimeConfig = await this.getRuntimeConfig(vendorCode);
      const vendorOrderIds = groupOrders.map((o) => o.vendorOrderId!).filter(Boolean);
      const trackingResults = await this.getAdapter(vendorCode).fetchTrackingNumbers(
        runtimeConfig,
        vendorOrderIds,
      );

      for (const tr of trackingResults) {
        const target = groupOrders.find((o) => o.vendorOrderId === tr.vendorOrderId);
        if (!target) continue;

        await this.prisma.escrowOrder.update({
          where: { id: target.id },
          data: {
            courierCode: tr.courierCode,
            trackingNumber: tr.trackingNumber,
            vendorOrderStatus: 'SHIPPED',
            status: 'SHIPPED',
          },
        });
        updatedCount += 1;
      }
    }

    return {
      ok: true,
      updatedCount,
      message: `${updatedCount}건의 주문에 송장번호가 반영되어 배송중 상태로 전환되었습니다.`,
    };
  }

  async getAnalyticsSummary() {
    try {
      const [
        allWholesaleProducts,
        hqDirectCount,
        merchantProductCount,
        wholesaleOrders,
        allEscrowOrders,
        configs,
      ] = await Promise.all([
        this.prisma.normalProduct.findMany({
          where: { vendorCode: { in: ['DOMAEMAE', 'ONCHANNEL'] } },
          select: {
            id: true,
            vendorCode: true,
            priceKrw: true,
            salePriceKrw: true,
            supplyPrice: true,
          },
        }),
        this.prisma.normalProduct.count({
          where: { vendorCode: null, isHqDirect: true },
        }),
        this.prisma.normalProduct.count({
          where: { vendorCode: null, isHqDirect: false },
        }),
        this.prisma.escrowOrder.findMany({
          where: { vendorCode: { in: ['DOMAEMAE', 'ONCHANNEL'] } },
          select: {
            id: true,
            vendorCode: true,
            vendorOrderStatus: true,
            amount: true,
            status: true,
            productId: true,
          },
        }),
        this.prisma.escrowOrder.findMany({
          where: { status: { not: 'CANCELLED' } },
          select: {
            amount: true,
            platformFee: true,
            sellerPayout: true,
            streamerCommissionAmount: true,
            status: true,
          },
        }),
        this.prisma.wholesaleConfig.findMany({
          select: {
            vendorCode: true,
            depositBalance: true,
            mode: true,
            isActive: true,
          },
        }),
      ]);

      const domaemaeCount = allWholesaleProducts.filter(
        (p) => p.vendorCode === 'DOMAEMAE',
      ).length;
      const onchannelCount = allWholesaleProducts.filter(
        (p) => p.vendorCode === 'ONCHANNEL',
      ).length;

      const productSupplyMap = new Map<string, number>();
      for (const p of allWholesaleProducts) {
        productSupplyMap.set(p.id, p.supplyPrice ?? 0);
      }

      const activeWholesaleOrders = wholesaleOrders.filter(
        (o) => o.status !== 'CANCELLED',
      );
      const pendingOrderCount = activeWholesaleOrders.filter(
        (o) => o.vendorOrderStatus === 'PENDING_VENDOR_ORDER',
      ).length;
      const orderedCount = activeWholesaleOrders.filter(
        (o) => o.vendorOrderStatus === 'ORDERED',
      ).length;
      const shippedCount = activeWholesaleOrders.filter(
        (o) => o.vendorOrderStatus === 'SHIPPED',
      ).length;
      const failedCount = activeWholesaleOrders.filter(
        (o) => o.vendorOrderStatus === 'FAILED',
      ).length;

      let totalSalesAmount = 0;
      let totalSupplyCost = 0;
      for (const o of activeWholesaleOrders) {
        totalSalesAmount += o.amount || 0;
        const supply = o.productId ? (productSupplyMap.get(o.productId) ?? 0) : 0;
        totalSupplyCost += supply > 0 ? supply : Math.round((o.amount || 0) * 0.72);
      }
      const totalProfit = Math.max(0, totalSalesAmount - totalSupplyCost);
      const marginRate =
        totalSalesAmount > 0
          ? Math.round((totalProfit / totalSalesAmount) * 1000) / 10
          : 0;

      let totalGmv = 0;
      let platformFeeRevenue = 0;
      let creatorCommissionTotal = 0;
      let sellerPayoutTotal = 0;
      let escrowHoldAmount = 0;
      for (const o of allEscrowOrders) {
        totalGmv += o.amount || 0;
        platformFeeRevenue += o.platformFee || 0;
        creatorCommissionTotal += o.streamerCommissionAmount || 0;
        sellerPayoutTotal += o.sellerPayout || 0;
        if (o.status === 'PAID_ESCROW' || o.status === 'SHIPPED') {
          escrowHoldAmount += o.amount || 0;
        }
      }

      const consolidatedNetProfit = totalProfit + platformFeeRevenue;

      return {
        wholesale: {
          sourcedProductCount: allWholesaleProducts.length,
          domaemaeCount,
          onchannelCount,
          pendingOrderCount,
          orderedCount,
          shippedCount,
          failedCount,
          totalOrderCount: activeWholesaleOrders.length,
          totalSalesAmount,
          totalSupplyCost,
          totalProfit,
          marginRate,
          configs: configs.map((c) => ({
            vendorCode: c.vendorCode,
            depositBalance: c.depositBalance ?? 0,
            mode: c.mode ?? 'MOCK',
            isActive: Boolean(c.isActive),
          })),
        },
        company: {
          totalGmv,
          wholesaleProfit: totalProfit,
          platformFeeRevenue,
          creatorCommissionTotal,
          sellerPayoutTotal,
          consolidatedNetProfit,
          hqDirectCount,
          merchantProductCount,
          totalOrdersCount: allEscrowOrders.length,
          escrowHoldAmount,
        },
      };
    } catch {
      return {
        wholesale: {
          sourcedProductCount: 0,
          domaemaeCount: 0,
          onchannelCount: 0,
          pendingOrderCount: 0,
          orderedCount: 0,
          shippedCount: 0,
          failedCount: 0,
          totalOrderCount: 0,
          totalSalesAmount: 0,
          totalSupplyCost: 0,
          totalProfit: 0,
          marginRate: 0,
          configs: [],
        },
        company: {
          totalGmv: 0,
          wholesaleProfit: 0,
          platformFeeRevenue: 0,
          creatorCommissionTotal: 0,
          sellerPayoutTotal: 0,
          consolidatedNetProfit: 0,
          hqDirectCount: 0,
          merchantProductCount: 0,
          totalOrdersCount: 0,
          escrowHoldAmount: 0,
        },
      };
    }
  }
}
