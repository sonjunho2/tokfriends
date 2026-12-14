import { BadRequestException, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from 'nestjs-prisma';
import * as fs from 'fs';
import * as path from 'path';

export interface HoneyPolicies {
  dailyAdLimit: number;
  pointsPerAd: number;
  attendancePoints: number;
  referralPoints: number;
  freeHoneyExpiryDays: number;
  dailyFreeGiftLimit: number;
  singleSettlementRate: number;
  welcomeSpinRewardHoney: number;
  welcomeTargetHoney: number;
  rafflePrizeName: string;
  raffleWinnerCount: number;
  monthlyEventBudgetKrw: number;
  enabled: boolean;
}

@Injectable()
export class HoneyWalletService implements OnModuleInit {
  private readonly logger = new Logger(HoneyWalletService.name);
  private readonly policyFile = path.join(process.cwd(), 'data', 'reward-policies.json');
  private schemaEnsurePromise: Promise<void> | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await this.ensureHoneySchema();
  }

  async ensureHoneySchema() {
    if (!this.schemaEnsurePromise) {
      this.schemaEnsurePromise = this.runEnsureHoneySchema().catch((err) => {
        this.schemaEnsurePromise = null;
        throw err;
      });
    }
    return this.schemaEnsurePromise;
  }

  private async runEnsureHoneySchema() {
    const statements = [
      `DO $$ BEGIN CREATE TYPE "PartnerStatus" AS ENUM ('NONE', 'PENDING', 'APPROVED', 'REJECTED'); EXCEPTION WHEN duplicate_object THEN null; END $$;`,
      `DO $$ BEGIN CREATE TYPE "HoneyBucketType" AS ENUM ('FREE', 'PAID', 'EARNED'); EXCEPTION WHEN duplicate_object THEN null; END $$;`,
      `ALTER TABLE "User"
        ADD COLUMN IF NOT EXISTS "freeHoneyBalance" INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "paidHoneyBalance" INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "earnedHoneyBalance" INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "identityCi" TEXT,
        ADD COLUMN IF NOT EXISTS "ciVerifiedAt" TIMESTAMP(3),
        ADD COLUMN IF NOT EXISTS "referralCode" TEXT,
        ADD COLUMN IF NOT EXISTS "referredByUserId" TEXT,
        ADD COLUMN IF NOT EXISTS "referralRewardedAt" TIMESTAMP(3),
        ADD COLUMN IF NOT EXISTS "partnerStatus" "PartnerStatus" NOT NULL DEFAULT 'NONE',
        ADD COLUMN IF NOT EXISTS "contractType" TEXT,
        ADD COLUMN IF NOT EXISTS "settlementRate" INTEGER NOT NULL DEFAULT 60;`,
      `DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'User' AND column_name = 'interests' AND data_type = 'jsonb'
        ) THEN
          ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "interests_tmp" TEXT[] DEFAULT ARRAY[]::TEXT[];
          UPDATE "User"
          SET "interests_tmp" = CASE
            WHEN "interests" IS NOT NULL AND jsonb_typeof("interests") = 'array'
              THEN ARRAY(SELECT jsonb_array_elements_text("interests"))
            ELSE ARRAY[]::TEXT[]
          END;
          ALTER TABLE "User" DROP COLUMN "interests";
          ALTER TABLE "User" RENAME COLUMN "interests_tmp" TO "interests";
        END IF;
      END $$;`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "User_referralCode_key" ON "User"("referralCode");`,
      `CREATE TABLE IF NOT EXISTS "HoneyLot" (
        "id" TEXT NOT NULL,
        "userId" TEXT NOT NULL,
        "amount" INTEGER NOT NULL,
        "remainingAmount" INTEGER NOT NULL,
        "source" TEXT NOT NULL,
        "expiresAt" TIMESTAMP(3) NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "HoneyLot_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE INDEX IF NOT EXISTS "HoneyLot_userId_expiresAt_remainingAmount_idx" ON "HoneyLot"("userId", "expiresAt", "remainingAmount");`,
      `CREATE TABLE IF NOT EXISTS "HoneyLedger" (
        "id" TEXT NOT NULL,
        "userId" TEXT NOT NULL,
        "bucket" "HoneyBucketType" NOT NULL,
        "delta" INTEGER NOT NULL,
        "balanceAfter" INTEGER NOT NULL,
        "kind" TEXT NOT NULL,
        "referenceId" TEXT,
        "idempotencyKey" TEXT,
        "memo" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "HoneyLedger_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "HoneyLedger_idempotencyKey_key" ON "HoneyLedger"("idempotencyKey");`,
      `CREATE INDEX IF NOT EXISTS "HoneyLedger_userId_createdAt_idx" ON "HoneyLedger"("userId", "createdAt");`,
      `CREATE TABLE IF NOT EXISTS "RewardEventLog" (
        "id" TEXT NOT NULL,
        "userId" TEXT NOT NULL,
        "eventType" TEXT NOT NULL,
        "eventDate" TEXT NOT NULL,
        "pointsAwarded" INTEGER NOT NULL,
        "transactionId" TEXT,
        "metadata" JSONB,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "RewardEventLog_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "RewardEventLog_transactionId_key" ON "RewardEventLog"("transactionId");`,
      `CREATE INDEX IF NOT EXISTS "RewardEventLog_userId_eventType_eventDate_idx" ON "RewardEventLog"("userId", "eventType", "eventDate");`,
      `CREATE TABLE IF NOT EXISTS "GiftishowProduct" (
        "id" TEXT NOT NULL,
        "goodsCode" TEXT NOT NULL,
        "goodsName" TEXT NOT NULL,
        "brandName" TEXT NOT NULL,
        "category" TEXT NOT NULL DEFAULT 'CAFE',
        "imageUrl" TEXT,
        "realPrice" INTEGER NOT NULL,
        "honeyPrice" INTEGER NOT NULL,
        "validDays" INTEGER NOT NULL DEFAULT 30,
        "description" TEXT,
        "isVisible" BOOLEAN NOT NULL DEFAULT true,
        "sortOrder" INTEGER NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "GiftishowProduct_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "GiftishowProduct_goodsCode_key" ON "GiftishowProduct"("goodsCode");`,
      `CREATE TABLE IF NOT EXISTS "GiftishowOrder" (
        "id" TEXT NOT NULL,
        "userId" TEXT NOT NULL,
        "goodsCode" TEXT NOT NULL,
        "goodsName" TEXT NOT NULL,
        "brandName" TEXT NOT NULL,
        "phoneNumber" TEXT NOT NULL,
        "honeySpent" INTEGER NOT NULL,
        "trId" TEXT NOT NULL,
        "pinNo" TEXT,
        "couponImageUrl" TEXT,
        "status" TEXT NOT NULL DEFAULT 'ISSUED',
        "errorMessage" TEXT,
        "agreedNonRefund" BOOLEAN NOT NULL DEFAULT true,
        "expiresAt" TIMESTAMP(3),
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "GiftishowOrder_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "GiftishowOrder_trId_key" ON "GiftishowOrder"("trId");`,
      `CREATE INDEX IF NOT EXISTS "GiftishowOrder_userId_createdAt_idx" ON "GiftishowOrder"("userId", "createdAt");`,
      `CREATE TABLE IF NOT EXISTS "OfferwallProviderConfig" (
        "id" TEXT NOT NULL,
        "providerCode" TEXT NOT NULL,
        "displayName" TEXT NOT NULL,
        "description" TEXT,
        "isEnabled" BOOLEAN NOT NULL DEFAULT false,
        "supportWeb" BOOLEAN NOT NULL DEFAULT false,
        "appKey" TEXT,
        "secretKey" TEXT,
        "webviewUrlTemplate" TEXT,
        "payoutRatePercent" INTEGER NOT NULL DEFAULT 45,
        "sortOrder" INTEGER NOT NULL DEFAULT 0,
        "lastTestedAt" TIMESTAMP(3),
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "OfferwallProviderConfig_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "OfferwallProviderConfig_providerCode_key" ON "OfferwallProviderConfig"("providerCode");`,
      `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "welcomeSpinClaimedAt" TIMESTAMP(3);`,
      `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "welcomeSpinAmount" INTEGER NOT NULL DEFAULT 0;`,
      `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "raffleTickets" INTEGER NOT NULL DEFAULT 0;`,
      `ALTER TABLE "MarketProduct" ADD COLUMN IF NOT EXISTS "inviteRequiredCount" INTEGER NOT NULL DEFAULT 0;`,
      `ALTER TABLE "EscrowOrder" ADD COLUMN IF NOT EXISTS "inviteRequiredCount" INTEGER NOT NULL DEFAULT 0;`,
      `ALTER TABLE "EscrowOrder" ADD COLUMN IF NOT EXISTS "invitedUserIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];`,
      `ALTER TABLE "EscrowOrder" ADD COLUMN IF NOT EXISTS "partyInviteCode" TEXT;`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "EscrowOrder_partyInviteCode_key" ON "EscrowOrder"("partyInviteCode");`,
      `CREATE TABLE IF NOT EXISTS "EventCampaign" (
        "id" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "subtitle" TEXT NOT NULL,
        "description" TEXT,
        "bannerImageUrl" TEXT,
        "themeColor" TEXT NOT NULL DEFAULT '#FF3B6B',
        "engineType" TEXT NOT NULL,
        "configJson" JSONB NOT NULL DEFAULT '{}'::jsonb,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "showOnHomeBanner" BOOLEAN NOT NULL DEFAULT true,
        "sortOrder" INTEGER NOT NULL DEFAULT 0,
        "startAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "endAt" TIMESTAMP(3) NOT NULL,
        "monthlyBudgetLimit" INTEGER,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "EventCampaign_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE INDEX IF NOT EXISTS "EventCampaign_isActive_startAt_endAt_idx" ON "EventCampaign"("isActive", "startAt", "endAt");`,
      `CREATE INDEX IF NOT EXISTS "EventCampaign_engineType_isActive_idx" ON "EventCampaign"("engineType", "isActive");`,
      `CREATE TABLE IF NOT EXISTS "EventCampaignProgress" (
        "id" TEXT NOT NULL,
        "campaignId" TEXT NOT NULL,
        "userId" TEXT NOT NULL,
        "progressPct" INTEGER NOT NULL DEFAULT 0,
        "spinDone" BOOLEAN NOT NULL DEFAULT false,
        "spinPct" INTEGER NOT NULL DEFAULT 0,
        "adViewsCount" INTEGER NOT NULL DEFAULT 0,
        "inviteCount" INTEGER NOT NULL DEFAULT 0,
        "claimedAt" TIMESTAMP(3),
        "rewardedText" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "EventCampaignProgress_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "EventCampaignProgress_campaignId_userId_key" ON "EventCampaignProgress"("campaignId", "userId");`,
      `CREATE INDEX IF NOT EXISTS "EventCampaignProgress_userId_idx" ON "EventCampaignProgress"("userId");`,
      `ALTER TABLE "EventCampaignProgress"
        ADD COLUMN IF NOT EXISTS "spinCount" INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "bonusSpins" INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "dailyAdSpinCount" INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "lastAdSpinDate" TEXT;`,
      `DO $$ BEGIN ALTER TYPE "WholesaleSalesType" ADD VALUE IF NOT EXISTS 'EVENT_ONLY'; EXCEPTION WHEN duplicate_object THEN null; END $$;`,
      `ALTER TABLE "MarketProduct"
        ADD COLUMN IF NOT EXISTS "isParty100Event" BOOLEAN NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS "party100Price" INTEGER NOT NULL DEFAULT 100,
        ADD COLUMN IF NOT EXISTS "party100Stock" INTEGER;`,
      `ALTER TABLE "NormalProduct"
        ADD COLUMN IF NOT EXISTS "isParty100Event" BOOLEAN NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS "party100Price" INTEGER NOT NULL DEFAULT 100,
        ADD COLUMN IF NOT EXISTS "party100Stock" INTEGER;`,
      `CREATE TABLE IF NOT EXISTS "EventPartyRound" (
        "id" TEXT NOT NULL,
        "campaignId" TEXT NOT NULL,
        "userId" TEXT NOT NULL,
        "productId" TEXT NOT NULL,
        "sourceModel" TEXT NOT NULL DEFAULT 'MARKET',
        "roundNumber" INTEGER NOT NULL DEFAULT 1,
        "requiredInvites" INTEGER NOT NULL DEFAULT 2,
        "specialPrice" INTEGER NOT NULL DEFAULT 100,
        "invitedUserIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
        "adVerified" BOOLEAN NOT NULL DEFAULT false,
        "status" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
        "orderId" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "EventPartyRound_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE INDEX IF NOT EXISTS "EventPartyRound_campaignId_userId_idx" ON "EventPartyRound"("campaignId", "userId");`,
      `CREATE INDEX IF NOT EXISTS "EventPartyRound_userId_status_idx" ON "EventPartyRound"("userId", "status");`,
      `CREATE TABLE IF NOT EXISTS "EventRaffleEntry" (
        "id" TEXT NOT NULL,
        "campaignId" TEXT NOT NULL,
        "roundNo" INTEGER NOT NULL DEFAULT 1,
        "userId" TEXT NOT NULL,
        "ticketCount" INTEGER NOT NULL DEFAULT 0,
        "bonusHoneyTotal" INTEGER NOT NULL DEFAULT 0,
        "dailyOpenCount" INTEGER NOT NULL DEFAULT 0,
        "lastOpenDate" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "EventRaffleEntry_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "EventRaffleEntry_campaignId_roundNo_userId_key" ON "EventRaffleEntry"("campaignId", "roundNo", "userId");`,
      `CREATE INDEX IF NOT EXISTS "EventRaffleEntry_campaignId_roundNo_idx" ON "EventRaffleEntry"("campaignId", "roundNo");`,
      `CREATE TABLE IF NOT EXISTS "EventRaffleWinner" (
        "id" TEXT NOT NULL,
        "campaignId" TEXT NOT NULL,
        "roundNo" INTEGER NOT NULL DEFAULT 1,
        "userId" TEXT NOT NULL,
        "maskedNickname" TEXT NOT NULL,
        "rankLabel" TEXT NOT NULL,
        "prizeName" TEXT NOT NULL,
        "prizeType" TEXT NOT NULL DEFAULT 'GIFTISHOW',
        "goodsCode" TEXT,
        "honeyAmount" INTEGER NOT NULL DEFAULT 0,
        "couponStatus" TEXT NOT NULL DEFAULT 'PENDING',
        "orderId" TEXT,
        "drawnAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "EventRaffleWinner_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE INDEX IF NOT EXISTS "EventRaffleWinner_campaignId_roundNo_idx" ON "EventRaffleWinner"("campaignId", "roundNo");`,
      `CREATE INDEX IF NOT EXISTS "EventRaffleWinner_userId_idx" ON "EventRaffleWinner"("userId");`,
      `CREATE TABLE IF NOT EXISTS "EventRaffleReview" (
        "id" TEXT NOT NULL,
        "winnerId" TEXT NOT NULL,
        "campaignId" TEXT NOT NULL,
        "userId" TEXT NOT NULL,
        "rating" INTEGER NOT NULL DEFAULT 5,
        "content" TEXT NOT NULL,
        "imageUrl" TEXT,
        "isHidden" BOOLEAN NOT NULL DEFAULT false,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "EventRaffleReview_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "EventRaffleReview_winnerId_key" ON "EventRaffleReview"("winnerId");`,
      `CREATE INDEX IF NOT EXISTS "EventRaffleReview_campaignId_isHidden_createdAt_idx" ON "EventRaffleReview"("campaignId", "isHidden", "createdAt");`,
    ];

    for (const sql of statements) {
      try {
        await this.prisma.$executeRawUnsafe(sql);
      } catch (err: any) {
        this.logger.warn(`ensureHoneySchema notice: ${err?.message || err}`);
      }
    }

    await this.ensurePublicRlsEnabled();
  }

  /**
   * Supabase Security Advisor 대응:
   * public 스키마의 모든 테이블에 RLS를 활성화하고 anon/authenticated 외부 REST API 접근을 차단합니다.
   * (백엔드 Prisma는 관리자 DB 커넥션으로 접속하므로 정상 동작합니다.)
   */
  async ensurePublicRlsEnabled() {
    const rlsSql = `
      DO $$
      DECLARE
        r RECORD;
      BEGIN
        FOR r IN
          SELECT tablename
          FROM pg_tables
          WHERE schemaname = 'public'
        LOOP
          EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', r.tablename);
          BEGIN
            EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated;', r.tablename);
          EXCEPTION WHEN undefined_object THEN
            NULL;
          END;
        END LOOP;
      END $$;
    `;
    try {
      await this.prisma.$executeRawUnsafe(rlsSql);
      this.logger.log('Enabled Row-Level Security (RLS) on all public schema tables.');
    } catch (err: any) {
      this.logger.warn(`ensurePublicRlsEnabled notice: ${err?.message || err}`);
    }
  }

  getPolicies(): HoneyPolicies {
    try {
      if (fs.existsSync(this.policyFile)) {
        const raw = JSON.parse(fs.readFileSync(this.policyFile, 'utf-8'));
        return {
          dailyAdLimit: Number(raw.dailyAdLimit ?? 5),
          pointsPerAd: Number(raw.pointsPerAd ?? 10),
          attendancePoints: Number(raw.attendancePoints ?? 5),
          referralPoints: Number(raw.referralPoints ?? 50),
          freeHoneyExpiryDays: Number(raw.freeHoneyExpiryDays ?? 60),
          dailyFreeGiftLimit: Number(raw.dailyFreeGiftLimit ?? 5000),
          singleSettlementRate: Number(raw.singleSettlementRate ?? 60),
          welcomeSpinRewardHoney: Number(raw.welcomeSpinRewardHoney ?? 1000),
          welcomeTargetHoney: Number(raw.welcomeTargetHoney ?? 2000),
          rafflePrizeName: String(raw.rafflePrizeName || '교촌치킨 허니콤보 + 콜라 1.25L'),
          raffleWinnerCount: Number(raw.raffleWinnerCount ?? 3),
          monthlyEventBudgetKrw: Number(raw.monthlyEventBudgetKrw ?? 1300000),
          enabled: raw.enabled !== false,
        };
      }
    } catch {}
    return {
      dailyAdLimit: 5,
      pointsPerAd: 10,
      attendancePoints: 5,
      referralPoints: 50,
      freeHoneyExpiryDays: 60,
      dailyFreeGiftLimit: 5000,
      singleSettlementRate: 60,
      welcomeSpinRewardHoney: 1000,
      welcomeTargetHoney: 2000,
      rafflePrizeName: '교촌치킨 허니콤보 + 콜라 1.25L',
      raffleWinnerCount: 3,
      monthlyEventBudgetKrw: 1300000,
      enabled: true,
    };
  }

  getKstDateString(date = new Date()): string {
    const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
    return kst.toISOString().slice(0, 10);
  }

  /**
   * 기존 pointBalance만 있고 free/paid 분리가 안 된 레거시 계정을 paidHoneyBalance로 동기화
   */
  private async syncLegacyBalanceIfNeeded(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        pointBalance: true,
        freeHoneyBalance: true,
        paidHoneyBalance: true,
        earnedHoneyBalance: true,
        referralCode: true,
      },
    });
    if (!user) return null;

    let { freeHoneyBalance, paidHoneyBalance } = user;
    const sumSplit = freeHoneyBalance + paidHoneyBalance;
    if (user.pointBalance > 0 && sumSplit === 0) {
      paidHoneyBalance = user.pointBalance;
      await this.prisma.user.update({
        where: { id: userId },
        data: { paidHoneyBalance },
      });
    }

    if (!user.referralCode) {
      const code = `MC${user.id.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
      await this.prisma.user
        .update({ where: { id: userId }, data: { referralCode: code } })
        .catch(() => null);
    }

    return { ...user, freeHoneyBalance, paidHoneyBalance };
  }

  async getWalletSummary(userId: string) {
    await this.syncLegacyBalanceIfNeeded(userId);
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        pointBalance: true,
        freeHoneyBalance: true,
        paidHoneyBalance: true,
        earnedHoneyBalance: true,
        identityCi: true,
        ciVerifiedAt: true,
        referralCode: true,
        partnerStatus: true,
        contractType: true,
        settlementRate: true,
      },
    });
    if (!user) {
      return {
        pointBalance: 0,
        freeHoneyBalance: 0,
        paidHoneyBalance: 0,
        earnedHoneyBalance: 0,
        expiringSoonAmount: 0,
        expiringAt: null as string | null,
        partnerStatus: 'NONE',
        contractType: null as string | null,
        settlementRate: 60,
        ciVerified: false,
        referralCode: null as string | null,
      };
    }

    const soonDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    const expiringLots = await this.prisma.honeyLot.findMany({
      where: {
        userId,
        remainingAmount: { gt: 0 },
        expiresAt: { gt: new Date(), lte: soonDate },
      },
      orderBy: { expiresAt: 'asc' },
    });

    const expiringSoonAmount = expiringLots.reduce((sum, lot) => sum + lot.remainingAmount, 0);
    const totalUsable = user.freeHoneyBalance + user.paidHoneyBalance;

    return {
      pointBalance: totalUsable,
      freeHoneyBalance: user.freeHoneyBalance,
      paidHoneyBalance: user.paidHoneyBalance,
      earnedHoneyBalance: user.earnedHoneyBalance,
      expiringSoonAmount,
      expiringAt: expiringLots[0]?.expiresAt?.toISOString() ?? null,
      partnerStatus: user.partnerStatus,
      contractType: user.contractType,
      settlementRate: user.settlementRate ?? 60,
      ciVerified: Boolean(user.identityCi || user.ciVerifiedAt),
      referralCode: user.referralCode,
    };
  }

  async awardFreeHoney(params: {
    userId: string;
    amount: number;
    source: string;
    kind: string;
    referenceId?: string;
    idempotencyKey?: string;
    memo?: string;
    expiryDays?: number;
  }) {
    const amount = Math.floor(params.amount);
    if (amount <= 0) throw new BadRequestException('적립 꿀떡 수량은 1 이상이어야 합니다.');

    if (params.idempotencyKey) {
      const existing = await this.prisma.honeyLedger.findUnique({
        where: { idempotencyKey: params.idempotencyKey },
      });
      if (existing) {
        const summary = await this.getWalletSummary(params.userId);
        return { duplicated: true, ...summary };
      }
    }

    await this.syncLegacyBalanceIfNeeded(params.userId);
    const policies = this.getPolicies();
    const expiryDays = params.expiryDays ?? policies.freeHoneyExpiryDays ?? 60;
    const expiresAt = new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000);

    const updated = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: params.userId },
        data: {
          freeHoneyBalance: { increment: amount },
          pointBalance: { increment: amount },
        },
        select: { freeHoneyBalance: true, paidHoneyBalance: true, pointBalance: true },
      });

      await tx.honeyLot.create({
        data: {
          userId: params.userId,
          amount,
          remainingAmount: amount,
          source: params.source,
          expiresAt,
        },
      });

      await tx.honeyLedger.create({
        data: {
          userId: params.userId,
          bucket: 'FREE',
          delta: amount,
          balanceAfter: user.freeHoneyBalance,
          kind: params.kind,
          referenceId: params.referenceId,
          idempotencyKey: params.idempotencyKey,
          memo: params.memo || `무료 꿀떡 적립 (${params.source}, 유효기간 ${expiryDays}일)`,
        },
      });

      return user;
    });

    return {
      duplicated: false,
      freeHoneyBalance: updated.freeHoneyBalance,
      paidHoneyBalance: updated.paidHoneyBalance,
      pointBalance: updated.freeHoneyBalance + updated.paidHoneyBalance,
      expiresAt: expiresAt.toISOString(),
    };
  }

  async awardPaidHoney(params: {
    userId: string;
    amount: number;
    referenceId?: string;
    idempotencyKey?: string;
    memo?: string;
  }) {
    const amount = Math.floor(params.amount);
    if (amount <= 0) throw new BadRequestException('충전 꿀떡 수량은 1 이상이어야 합니다.');

    await this.syncLegacyBalanceIfNeeded(params.userId);

    const updated = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: params.userId },
        data: {
          paidHoneyBalance: { increment: amount },
          pointBalance: { increment: amount },
        },
        select: { freeHoneyBalance: true, paidHoneyBalance: true },
      });

      await tx.honeyLedger.create({
        data: {
          userId: params.userId,
          bucket: 'PAID',
          delta: amount,
          balanceAfter: user.paidHoneyBalance,
          kind: 'IAP_CHARGE',
          referenceId: params.referenceId,
          idempotencyKey: params.idempotencyKey,
          memo: params.memo || '유료 꿀떡 인앱 충전 (기프티콘/출금 불가)',
        },
      });

      return user;
    });

    return {
      freeHoneyBalance: updated.freeHoneyBalance,
      paidHoneyBalance: updated.paidHoneyBalance,
      pointBalance: updated.freeHoneyBalance + updated.paidHoneyBalance,
    };
  }

  /**
   * 선물/아이템 결제 시:
   * 1) 동일 명의(CI 일치) 선물 차단
   * 2) 1일 무료 꿀떡 선물 한도 검증
   * 3) 무료 꿀떡(만료 임박순 FIFO) 1순위 차감 -> 부족분만 유료 꿀떡 차감
   * 4) 수신자에게 어드민 설정 단일 정산 비율(%)로 earnedHoneyBalance 적립
   */
  async spendHoneyForGiftOrItem(params: {
    senderId: string;
    receiverId?: string | null;
    amount: number;
    kind: 'GIFT_SENT' | 'ITEM_PURCHASE';
    referenceId?: string;
    memo?: string;
  }) {
    const amount = Math.floor(params.amount);
    if (amount <= 0) throw new BadRequestException('차감 수량은 1 이상이어야 합니다.');

    await this.syncLegacyBalanceIfNeeded(params.senderId);
    const policies = this.getPolicies();

    const sender = await this.prisma.user.findUnique({
      where: { id: params.senderId },
      select: {
        id: true,
        freeHoneyBalance: true,
        paidHoneyBalance: true,
        identityCi: true,
      },
    });
    if (!sender) throw new BadRequestException('사용자 정보를 찾을 수 없습니다.');

    if (params.receiverId && params.receiverId !== params.senderId) {
      const receiver = await this.prisma.user.findUnique({
        where: { id: params.receiverId },
        select: { id: true, identityCi: true },
      });
      if (sender.identityCi && receiver?.identityCi && sender.identityCi === receiver.identityCi) {
        throw new BadRequestException('동일 명의(본인인증 CI 일치) 계정 간에는 선물을 보낼 수 없습니다.');
      }
    }

    const totalAvailable = sender.freeHoneyBalance + sender.paidHoneyBalance;
    if (totalAvailable < amount) {
      throw new BadRequestException(
        `보유 꿀떡이 부족합니다. (필요: ${amount.toLocaleString()}, 보유: ${totalAvailable.toLocaleString()})`,
      );
    }

    // 1일 무료 꿀떡 선물 한도 계산 (KST 기준 오늘 자정 이후 FREE 차감 합계)
    let maxFreeUsable = sender.freeHoneyBalance;
    if (params.kind === 'GIFT_SENT' && policies.dailyFreeGiftLimit > 0 && sender.freeHoneyBalance > 0) {
      const kstStart = new Date(`${this.getKstDateString()}T00:00:00+09:00`);
      const todayFreeGiftAgg = await this.prisma.honeyLedger.aggregate({
        where: {
          userId: params.senderId,
          bucket: 'FREE',
          kind: 'GIFT_SENT',
          createdAt: { gte: kstStart },
        },
        _sum: { delta: true },
      });
      const usedFreeToday = Math.abs(todayFreeGiftAgg._sum.delta ?? 0);
      const remainingDailyFreeLimit = Math.max(0, policies.dailyFreeGiftLimit - usedFreeToday);

      if (remainingDailyFreeLimit === 0 && sender.paidHoneyBalance < amount) {
        throw new BadRequestException(
          `1일 무료 꿀떡 선물 한도(${policies.dailyFreeGiftLimit.toLocaleString()} 꿀떡)를 초과했습니다. 유료 꿀떡으로만 추가 선물 가능합니다.`,
        );
      }
      maxFreeUsable = Math.min(sender.freeHoneyBalance, remainingDailyFreeLimit);
    }

    const freeToDeduct = Math.min(amount, maxFreeUsable);
    const paidToDeduct = amount - freeToDeduct;

    if (paidToDeduct > sender.paidHoneyBalance) {
      throw new BadRequestException(
        `1일 무료 꿀떡 선물 한도(${policies.dailyFreeGiftLimit.toLocaleString()}) 적용으로 유료 꿀떡이 부족합니다.`,
      );
    }

    const result = await this.prisma.$transaction(async (tx) => {
      // 만료 임박순(FIFO) 무료 꿀떡 로트 차감
      if (freeToDeduct > 0) {
        let remain = freeToDeduct;
        const lots = await tx.honeyLot.findMany({
          where: {
            userId: params.senderId,
            remainingAmount: { gt: 0 },
            expiresAt: { gt: new Date() },
          },
          orderBy: { expiresAt: 'asc' },
        });
        for (const lot of lots) {
          if (remain <= 0) break;
          const take = Math.min(lot.remainingAmount, remain);
          await tx.honeyLot.update({
            where: { id: lot.id },
            data: { remainingAmount: { decrement: take } },
          });
          remain -= take;
        }
      }

      const updatedSender = await tx.user.update({
        where: { id: params.senderId },
        data: {
          freeHoneyBalance: { decrement: freeToDeduct },
          paidHoneyBalance: { decrement: paidToDeduct },
          pointBalance: { decrement: amount },
        },
        select: { freeHoneyBalance: true, paidHoneyBalance: true },
      });

      if (freeToDeduct > 0) {
        await tx.honeyLedger.create({
          data: {
            userId: params.senderId,
            bucket: 'FREE',
            delta: -freeToDeduct,
            balanceAfter: updatedSender.freeHoneyBalance,
            kind: params.kind,
            referenceId: params.referenceId,
            memo: params.memo || '무료 꿀떡 우선 차감',
          },
        });
      }

      if (paidToDeduct > 0) {
        await tx.honeyLedger.create({
          data: {
            userId: params.senderId,
            bucket: 'PAID',
            delta: -paidToDeduct,
            balanceAfter: updatedSender.paidHoneyBalance,
            kind: params.kind,
            referenceId: params.referenceId,
            memo: params.memo || '유료 꿀떡 차감',
          },
        });
      }

      // 수신자에게 단일 정산 비율(기본 60%)로 수익 꿀떡(earnedHoneyBalance) 적립
      let earnedAwarded = 0;
      if (params.receiverId && params.receiverId !== params.senderId) {
        const receiver = await tx.user.findUnique({
          where: { id: params.receiverId },
          select: { id: true, settlementRate: true },
        });
        if (receiver) {
          const rate = receiver.settlementRate ?? policies.singleSettlementRate ?? 60;
          earnedAwarded = Math.floor((amount * rate) / 100);
          if (earnedAwarded > 0) {
            const updatedReceiver = await tx.user.update({
              where: { id: receiver.id },
              data: { earnedHoneyBalance: { increment: earnedAwarded } },
              select: { earnedHoneyBalance: true },
            });
            await tx.honeyLedger.create({
              data: {
                userId: receiver.id,
                bucket: 'EARNED',
                delta: earnedAwarded,
                balanceAfter: updatedReceiver.earnedHoneyBalance,
                kind: 'GIFT_EARNED',
                referenceId: params.referenceId,
                memo: `선물 수신 수익 적립 (정산율 ${rate}%)`,
              },
            });
          }
        }
      }

      return {
        freeDeducted: freeToDeduct,
        paidDeducted: paidToDeduct,
        earnedAwarded,
        freeHoneyBalance: updatedSender.freeHoneyBalance,
        paidHoneyBalance: updatedSender.paidHoneyBalance,
        pointBalance: updatedSender.freeHoneyBalance + updatedSender.paidHoneyBalance,
      };
    });

    return result;
  }

  /**
   * 기프티쇼 비즈 교환 전용: 오직 freeHoneyBalance만 차감 (유료 충전 꿀떡 사용 절대 차단)
   */
  async spendFreeHoneyOnly(params: {
    userId: string;
    amount: number;
    referenceId?: string;
    memo?: string;
  }) {
    const amount = Math.floor(params.amount);
    if (amount <= 0) throw new BadRequestException('교환 수량은 1 이상이어야 합니다.');

    await this.syncLegacyBalanceIfNeeded(params.userId);
    const user = await this.prisma.user.findUnique({
      where: { id: params.userId },
      select: { freeHoneyBalance: true, paidHoneyBalance: true },
    });
    if (!user) throw new BadRequestException('사용자 정보를 찾을 수 없습니다.');

    if (user.freeHoneyBalance < amount) {
      throw new BadRequestException(
        `기프티콘 교환 가능한 무료 꿀떡이 부족합니다. (필요: ${amount.toLocaleString()}, 무료 보유: ${user.freeHoneyBalance.toLocaleString()} / 유료 충전 꿀떡은 기프티콘 교환 불가)`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      let remain = amount;
      const lots = await tx.honeyLot.findMany({
        where: {
          userId: params.userId,
          remainingAmount: { gt: 0 },
          expiresAt: { gt: new Date() },
        },
        orderBy: { expiresAt: 'asc' },
      });
      for (const lot of lots) {
        if (remain <= 0) break;
        const take = Math.min(lot.remainingAmount, remain);
        await tx.honeyLot.update({
          where: { id: lot.id },
          data: { remainingAmount: { decrement: take } },
        });
        remain -= take;
      }

      const updated = await tx.user.update({
        where: { id: params.userId },
        data: {
          freeHoneyBalance: { decrement: amount },
          pointBalance: { decrement: amount },
        },
        select: { freeHoneyBalance: true, paidHoneyBalance: true },
      });

      await tx.honeyLedger.create({
        data: {
          userId: params.userId,
          bucket: 'FREE',
          delta: -amount,
          balanceAfter: updated.freeHoneyBalance,
          kind: 'GIFTISHOW_EXCHANGE',
          referenceId: params.referenceId,
          memo: params.memo || '기프티쇼 비즈 모바일 쿠폰 교환 (무료 꿀떡 전용)',
        },
      });

      return {
        freeHoneyBalance: updated.freeHoneyBalance,
        paidHoneyBalance: updated.paidHoneyBalance,
        pointBalance: updated.freeHoneyBalance + updated.paidHoneyBalance,
      };
    });
  }

  /**
   * 매일 새벽 1시 만료된 무료 꿀떡 로트 소멸 처리
   */
  @Cron(CronExpression.EVERY_DAY_AT_1AM)
  async expireOverdueFreeHoneyLots() {
    try {
      const now = new Date();
      const expiredLots = await this.prisma.honeyLot.findMany({
        where: {
          remainingAmount: { gt: 0 },
          expiresAt: { lte: now },
        },
        take: 500,
      });

      for (const lot of expiredLots) {
        await this.prisma.$transaction(async (tx) => {
          const fresh = await tx.honeyLot.findUnique({ where: { id: lot.id } });
          if (!fresh || fresh.remainingAmount <= 0) return;

          const expireAmount = fresh.remainingAmount;
          await tx.honeyLot.update({
            where: { id: lot.id },
            data: { remainingAmount: 0 },
          });

          const user = await tx.user.findUnique({
            where: { id: lot.userId },
            select: { freeHoneyBalance: true, pointBalance: true },
          });
          if (!user) return;

          const actualDecrement = Math.min(expireAmount, user.freeHoneyBalance);
          if (actualDecrement > 0) {
            const updated = await tx.user.update({
              where: { id: lot.userId },
              data: {
                freeHoneyBalance: { decrement: actualDecrement },
                pointBalance: { decrement: Math.min(actualDecrement, user.pointBalance) },
              },
              select: { freeHoneyBalance: true },
            });
            await tx.honeyLedger.create({
              data: {
                userId: lot.userId,
                bucket: 'FREE',
                delta: -actualDecrement,
                balanceAfter: updated.freeHoneyBalance,
                kind: 'EXPIRE',
                referenceId: lot.id,
                memo: '무료 꿀떡 유효기간 만료 소멸',
              },
            });
          }
        });
      }
    } catch (err: any) {
      this.logger.warn(`expireOverdueFreeHoneyLots notice: ${err?.message || err}`);
    }
  }
}
