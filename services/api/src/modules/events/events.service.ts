import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from 'nestjs-prisma';
import { HoneyWalletService } from '../honey-wallet/honey-wallet.service';
import { ContentService } from '../admin/content.service';
import { maskBadWords } from '../../common/badwords';

export interface RouletteSlotConfig {
  index: number;
  label: string;
  slotType: 'REWARD' | 'LOSE';
  valuePercent: number;
  valuePoint: number;
  probability: number;
  dailyWinLimit?: number | null;
  iconType: 'NONE' | 'COIN' | 'GIFT' | 'LOSE_BADGE';
  customImageUrl: string;
  bgColor: string;
}

export type EventEngineType =
  | 'WELCOME_SPIN'
  | 'PARTY_GROUP_BUY'
  | 'RAFFLE_CAPSULE'
  | 'PROMO_BANNER';

export interface UpsertEventCampaignDto {
  title: string;
  subtitle: string;
  description?: string;
  bannerImageUrl?: string;
  themeColor?: string;
  engineType: EventEngineType;
  configJson?: Record<string, any>;
  isActive?: boolean;
  showOnHomeBanner?: boolean;
  sortOrder?: number;
  startAt?: string;
  endAt?: string;
  monthlyBudgetLimit?: number | null;
}

@Injectable()
export class EventsService implements OnModuleInit {
  private readonly logger = new Logger(EventsService.name);
  private eventListCache = new Map<string, { data: any; expiresAt: number }>();
  private readonly EVENT_LIST_CACHE_TTL_MS = 15_000;

  private invalidateEventListCache() {
    this.eventListCache.clear();
  }

  private sanitizeMediaUrl(url?: string | null): string | null {
    if (!url || typeof url !== 'string') return null;
    const trimmed = url.trim();
    if (!trimmed) return null;
    const lower = trimmed.toLowerCase();
    if (lower.startsWith('file:') || lower.startsWith('content:') || lower.startsWith('ph:')) {
      return null;
    }
    return trimmed;
  }

  private sanitizeCampaignRow<T extends { bannerImageUrl?: string | null }>(row: T): T {
    return {
      ...row,
      bannerImageUrl: this.sanitizeMediaUrl(row.bannerImageUrl),
    };
  }

  constructor(
    private readonly prisma: PrismaService,
    private readonly honeyWallet: HoneyWalletService,
    private readonly moduleRef: ModuleRef,
  ) {}

  async onModuleInit() {
    await this.seedDefaultCampaignsIfEmpty();
    await this.prisma.eventCampaign
      .updateMany({
        where: { bannerImageUrl: { contains: 'images.unsplash.com' } },
        data: { bannerImageUrl: null },
      })
      .catch(() => null);
  }

  async seedDefaultCampaignsIfEmpty() {
    try {
      const count = await this.prisma.eventCampaign.count();
      if (count > 0) return;

      const now = new Date();
      const oneYearLater = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);

      await this.prisma.eventCampaign.createMany({
        data: [
          {
            title: '첫 가입 1,000꿀떡 웰컴 룰렛',
            subtitle: '본인인증 완료 시 2,000꿀떡 기프티콘 목표의 50%를 즉시 채워드립니다.',
            description:
              '신규 가입 후 휴대폰 본인인증(CI)을 완료하면 1회 한정 웰컴 룰렛을 돌려 1,000 무료 꿀떡을 받을 수 있습니다.',
            bannerImageUrl: null,
            themeColor: '#FF3B6B',
            engineType: 'WELCOME_SPIN',
            configJson: {
              rewardType: 'POINT',
              rewardHoney: 1000,
              targetHoney: 2000,
              enableSpin: true,
              spinPercent: 50,
              enableAdMission: true,
              requiredAds: 2,
              adPercentPerView: 15,
              enableInviteMission: true,
              requiredInvites: 1,
              invitePercentPerUser: 20,
            },
            isActive: true,
            showOnHomeBanner: true,
            sortOrder: 1,
            startAt: now,
            endAt: oneYearLater,
            monthlyBudgetLimit: 1300000,
          },
          {
            title: '친구 2명 초대 100원 팀원 공구',
            subtitle: '생필품을 100원에 결제하고 신규 친구 2명을 초대하면 즉시 발송됩니다.',
            description:
              '100원 특가 공동구매 상품을 결제한 뒤 전용 초대 링크로 신규 CI 인증 친구 2명이 가입하면 자동으로 발주·배송이 시작됩니다.',
            bannerImageUrl: null,
            themeColor: '#FF3B6B',
            engineType: 'PARTY_GROUP_BUY',
            configJson: {
              rewardType: 'PRODUCT',
              inviteRequiredCount: 2,
              dealPriceKrw: 100,
              linkedProductId: '',
              requireAdWatch: false,
              targetTab: 'B2C_GROUP',
            },
            isActive: true,
            showOnHomeBanner: true,
            sortOrder: 2,
            startAt: now,
            endAt: oneYearLater,
            monthlyBudgetLimit: 1300000,
          },
          {
            title: '주간 치킨·커피 래플 & 모꼬 캡슐',
            subtitle: '출석체크와 광고 시청 후 캡슐을 열면 보너스 꿀떡과 주간 래플 응모권을 드립니다.',
            description:
              '무료 꿀떡 충전소에서 출석체크 또는 보상형 광고 시청을 완료하면 보너스 꿀떡(5~50)과 주간 경품 응모권 1매를 받을 수 있습니다.',
            bannerImageUrl: null,
            themeColor: '#0F172A',
            engineType: 'RAFFLE_CAPSULE',
            configJson: {
              rewardType: 'PRODUCT',
              prizeName: '교촌치킨 허니콤보 + 콜라 1.25L',
              winnerCount: 3,
              bonusMin: 5,
              bonusMax: 50,
              entryConditions: ['ATTENDANCE', 'AD_WATCH'],
            },
            isActive: true,
            showOnHomeBanner: true,
            sortOrder: 3,
            startAt: now,
            endAt: oneYearLater,
            monthlyBudgetLimit: 1300000,
          },
        ],
      });
      this.logger.log('Seeded 3 default EventCampaign records.');
    } catch (err: any) {
      this.logger.warn(`seedDefaultCampaignsIfEmpty skipped: ${err?.message || err}`);
    }
  }

  async listActive(homeOnly = false) {
    const cacheKey = homeOnly ? 'active_home' : 'active_all';
    const nowMs = Date.now();
    const cached = this.eventListCache.get(cacheKey);
    if (cached && cached.expiresAt > nowMs) {
      return cached.data;
    }

    const campaignSelect = {
      id: true,
      title: true,
      subtitle: true,
      description: true,
      bannerImageUrl: true,
      themeColor: true,
      engineType: true,
      configJson: true,
      isActive: true,
      showOnHomeBanner: true,
      sortOrder: true,
      startAt: true,
      endAt: true,
      monthlyBudgetLimit: true,
      createdAt: true,
      updatedAt: true,
    } as const;

    const now = new Date();
    const rows = (
      await this.prisma.eventCampaign.findMany({
        where: {
          isActive: true,
          startAt: { lte: now },
          endAt: { gte: now },
          ...(homeOnly ? { showOnHomeBanner: true } : {}),
        },
        select: campaignSelect,
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      })
    ).map((r) => this.sanitizeCampaignRow(r));
    this.eventListCache.set(cacheKey, { data: rows, expiresAt: nowMs + this.EVENT_LIST_CACHE_TTL_MS });
    return rows;
  }

  async listEnded() {
    const cacheKey = 'ended';
    const nowMs = Date.now();
    const cached = this.eventListCache.get(cacheKey);
    if (cached && cached.expiresAt > nowMs) {
      return cached.data;
    }

    const now = new Date();
    const rows = (
      await this.prisma.eventCampaign.findMany({
        where: {
          OR: [{ endAt: { lt: now } }, { isActive: false }],
        },
        select: {
          id: true,
          title: true,
          subtitle: true,
          description: true,
          bannerImageUrl: true,
          themeColor: true,
          engineType: true,
          configJson: true,
          isActive: true,
          showOnHomeBanner: true,
          sortOrder: true,
          startAt: true,
          endAt: true,
          monthlyBudgetLimit: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: [{ endAt: 'desc' }, { updatedAt: 'desc' }],
        take: 30,
      })
    ).map((r) => this.sanitizeCampaignRow(r));
    this.eventListCache.set(cacheKey, { data: rows, expiresAt: nowMs + this.EVENT_LIST_CACHE_TTL_MS });
    return rows;
  }

  async getActiveConfigByEngine(engineType: EventEngineType) {
    const now = new Date();
    return this.prisma.eventCampaign.findFirst({
      where: {
        engineType,
        isActive: true,
        startAt: { lte: now },
        endAt: { gte: now },
      },
      orderBy: [{ sortOrder: 'asc' }, { updatedAt: 'desc' }],
    });
  }

  async listAllAdmin() {
    const cacheKey = 'admin_all';
    const nowMs = Date.now();
    const cached = this.eventListCache.get(cacheKey);
    if (cached && cached.expiresAt > nowMs) {
      return cached.data;
    }

    const [campaigns, progressRows, partyRows, raffleEntries, raffleWinners, basePartyPool] = await Promise.all([
      this.prisma.eventCampaign.findMany({
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      }),
      this.prisma.eventCampaignProgress.findMany({
        select: { campaignId: true, progressPct: true, claimedAt: true, spinCount: true },
      }),
      this.prisma.eventPartyRound.findMany({
        select: { campaignId: true, productId: true, status: true, specialPrice: true },
      }),
      this.prisma.eventRaffleEntry.findMany({
        select: { campaignId: true, roundNo: true, userId: true, ticketCount: true },
      }),
      this.prisma.eventRaffleWinner.findMany({
        select: { campaignId: true, roundNo: true },
      }),
      this.getParty100Catalog([]),
    ]);

    const productPriceMap = new Map<string, number>();
    const autoPartyIds = new Set<string>();
    for (const p of basePartyPool) {
      productPriceMap.set(p.id, Number(p.originalPrice || 0));
      if (p.isParty100Event) autoPartyIds.add(p.id);
    }

    const spinStatsMap = new Map<string, { participantCount: number; completedCount: number; totalSpins: number }>();
    for (const row of progressRows) {
      const cur = spinStatsMap.get(row.campaignId) ?? { participantCount: 0, completedCount: 0, totalSpins: 0 };
      cur.participantCount += 1;
      cur.totalSpins += Number(row.spinCount || 0);
      if (row.claimedAt || row.progressPct >= 100) {
        cur.completedCount += 1;
      }
      spinStatsMap.set(row.campaignId, cur);
    }

    const partyStatsMap = new Map<string, { activeRounds: number; completedOrders: number; subsidySpent: number }>();
    for (const row of partyRows) {
      const cur = partyStatsMap.get(row.campaignId) ?? { activeRounds: 0, completedOrders: 0, subsidySpent: 0 };
      if (row.status === 'CLAIMED') {
        cur.completedOrders += 1;
        const orig = productPriceMap.get(row.productId) ?? Number(row.specialPrice || 100);
        cur.subsidySpent += Math.max(0, orig - Number(row.specialPrice || 100));
      } else {
        cur.activeRounds += 1;
      }
      partyStatsMap.set(row.campaignId, cur);
    }

    const result = campaigns.map((c) => {
      const rawCfg = (c.configJson && typeof c.configJson === 'object' ? c.configJson : {}) as Record<string, any>;
      if (c.engineType === 'WELCOME_SPIN') {
        const st = spinStatsMap.get(c.id) ?? { participantCount: 0, completedCount: 0, totalSpins: 0 };
        const cfg = this.parseCampaignConfig(c);
        const unitValue = cfg.rewardType === 'POINT' ? cfg.rewardHoney : 0;
        const budgetSpent = st.completedCount * unitValue;
        return {
          ...c,
          participantCount: st.participantCount,
          completedCount: st.completedCount,
          spentBudget: budgetSpent,
          engineMetrics: {
            engineType: 'WELCOME_SPIN' as const,
            participantCount: st.participantCount,
            totalSpins: st.totalSpins,
            completedCount: st.completedCount,
            budgetSpent,
          },
        };
      }

      if (c.engineType === 'PARTY_GROUP_BUY') {
        const st = partyStatsMap.get(c.id) ?? { activeRounds: 0, completedOrders: 0, subsidySpent: 0 };
        const selectedIds: string[] = Array.isArray(rawCfg.selectedProductIds) ? rawCfg.selectedProductIds : [];
        const combinedIds = new Set([...Array.from(autoPartyIds), ...selectedIds.filter(Boolean)]);
        return {
          ...c,
          participantCount: st.activeRounds + st.completedOrders,
          completedCount: st.completedOrders,
          spentBudget: st.subsidySpent,
          engineMetrics: {
            engineType: 'PARTY_GROUP_BUY' as const,
            activeRounds: st.activeRounds,
            completedOrders: st.completedOrders,
            productCount: combinedIds.size,
            subsidySpent: st.subsidySpent,
          },
        };
      }

      if (c.engineType === 'RAFFLE_CAPSULE') {
        const rCfg = this.parseRaffleConfig(rawCfg);
        const curEntries = raffleEntries.filter((e) => e.campaignId === c.id && e.roundNo === rCfg.currentRoundNo);
        const participantCount = curEntries.filter((e) => e.ticketCount > 0).length;
        const totalTickets = curEntries.reduce((s, e) => s + Number(e.ticketCount || 0), 0);
        const totalWinners = rCfg.prizes.reduce((s, p) => s + p.winnerCount, 0);
        const isDrawn = rCfg.drawnRoundNos.includes(rCfg.currentRoundNo);
        const drawnWinners = raffleWinners.filter((w) => w.campaignId === c.id && w.roundNo === rCfg.currentRoundNo).length;
        return {
          ...c,
          participantCount,
          completedCount: drawnWinners,
          spentBudget: 0,
          engineMetrics: {
            engineType: 'RAFFLE_CAPSULE' as const,
            participantCount,
            totalTickets,
            prizeCount: rCfg.prizes.length,
            totalWinners,
            isDrawn,
            drawnWinners,
          },
        };
      }

      return {
        ...c,
        participantCount: 0,
        completedCount: 0,
        spentBudget: 0,
        engineMetrics: {
          engineType: c.engineType,
        },
      };
    });
    this.eventListCache.set(cacheKey, { data: result, expiresAt: nowMs + this.EVENT_LIST_CACHE_TTL_MS });
    return result;
  }

  async syncInviterEventProgress(inviterId: string, inviteeUserId?: string) {
    try {
      const now = new Date();
      const [activeCampaigns, actualInvites] = await Promise.all([
        this.prisma.eventCampaign.findMany({
          where: { isActive: true, startAt: { lte: now }, endAt: { gte: now } },
        }),
        this.prisma.user.count({
          where: { referredByUserId: inviterId, ciVerifiedAt: { not: null } },
        }),
      ]);

      for (const campaign of activeCampaigns) {
        if (campaign.engineType === 'PARTY_GROUP_BUY' && inviteeUserId) {
          const allRounds = await this.prisma.eventPartyRound.findMany({
            where: { campaignId: campaign.id, userId: inviterId },
            orderBy: { createdAt: 'desc' },
          });
          const alreadyUsedInAnyRound = allRounds.some((r) =>
            Array.isArray(r.invitedUserIds) && r.invitedUserIds.includes(inviteeUserId),
          );
          if (alreadyUsedInAnyRound) continue;

          const activeRound = allRounds.find((r) => r.status !== 'CLAIMED');
          if (activeRound) {
            const nextInvited = [...(activeRound.invitedUserIds || []), inviteeUserId];
            const nextStatus =
              nextInvited.length >= activeRound.requiredInvites ? 'READY_TO_CLAIM' : 'IN_PROGRESS';
            await this.prisma.eventPartyRound.update({
              where: { id: activeRound.id },
              data: {
                invitedUserIds: nextInvited,
                status: nextStatus,
              },
            });
          }
          continue;
        }

        const cfg = this.parseCampaignConfig(campaign);
        if (!cfg.enableInviteMission) continue;

        const existing = await this.prisma.eventCampaignProgress.findUnique({
          where: { campaignId_userId: { campaignId: campaign.id, userId: inviterId } },
        });
        const inviteCount = Math.max(Number(existing?.inviteCount ?? 0) + 1, actualInvites);
        const progressPct = this.computeProgressPct(
          cfg,
          Number(existing?.spinPct ?? 0),
          Number(existing?.adViewsCount ?? 0),
          inviteCount,
        );

        await this.prisma.eventCampaignProgress.upsert({
          where: { campaignId_userId: { campaignId: campaign.id, userId: inviterId } },
          update: { inviteCount, progressPct },
          create: {
            campaignId: campaign.id,
            userId: inviterId,
            spinDone: false,
            spinPct: 0,
            adViewsCount: 0,
            inviteCount,
            progressPct,
          },
        });
      }
    } catch (err: any) {
      this.logger.warn(`syncInviterEventProgress notice: ${err?.message || err}`);
    }
  }

  async create(dto: UpsertEventCampaignDto) {
    this.invalidateEventListCache();
    const now = new Date();
    const defaultEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    return this.prisma.eventCampaign.create({
      data: {
        title: dto.title.trim(),
        subtitle: dto.subtitle.trim(),
        description: dto.description?.trim() || null,
        bannerImageUrl: dto.bannerImageUrl?.trim() || null,
        themeColor: dto.themeColor?.trim() || '#FF3B6B',
        engineType: dto.engineType,
        configJson: dto.configJson ?? {},
        isActive: dto.isActive ?? true,
        showOnHomeBanner: dto.showOnHomeBanner ?? true,
        sortOrder: Number(dto.sortOrder ?? 0),
        startAt: dto.startAt ? new Date(dto.startAt) : now,
        endAt: dto.endAt ? new Date(dto.endAt) : defaultEnd,
        monthlyBudgetLimit:
          dto.monthlyBudgetLimit !== undefined && dto.monthlyBudgetLimit !== null
            ? Number(dto.monthlyBudgetLimit)
            : null,
      },
    });
  }

  async update(id: string, dto: Partial<UpsertEventCampaignDto>) {
    this.invalidateEventListCache();
    const existing = await this.prisma.eventCampaign.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('이벤트 캠페인을 찾을 수 없습니다.');

    return this.prisma.eventCampaign.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.subtitle !== undefined ? { subtitle: dto.subtitle.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description?.trim() || null } : {}),
        ...(dto.bannerImageUrl !== undefined
          ? { bannerImageUrl: dto.bannerImageUrl?.trim() || null }
          : {}),
        ...(dto.themeColor !== undefined ? { themeColor: dto.themeColor?.trim() || '#FF3B6B' } : {}),
        ...(dto.engineType !== undefined ? { engineType: dto.engineType } : {}),
        ...(dto.configJson !== undefined ? { configJson: dto.configJson } : {}),
        ...(dto.isActive !== undefined ? { isActive: Boolean(dto.isActive) } : {}),
        ...(dto.showOnHomeBanner !== undefined
          ? { showOnHomeBanner: Boolean(dto.showOnHomeBanner) }
          : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: Number(dto.sortOrder) } : {}),
        ...(dto.startAt !== undefined ? { startAt: new Date(dto.startAt) } : {}),
        ...(dto.endAt !== undefined ? { endAt: new Date(dto.endAt) } : {}),
        ...(dto.monthlyBudgetLimit !== undefined
          ? {
              monthlyBudgetLimit:
                dto.monthlyBudgetLimit === null ? null : Number(dto.monthlyBudgetLimit),
            }
          : {}),
      },
    });
  }

  async remove(id: string) {
    this.invalidateEventListCache();
    const existing = await this.prisma.eventCampaign.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('이벤트 캠페인을 찾을 수 없습니다.');
    await this.prisma.eventCampaign.delete({ where: { id } });
    return { ok: true, id };
  }

  async resetProgress(campaignId?: string) {
    this.invalidateEventListCache();
    if (campaignId) {
      const existing = await this.prisma.eventCampaign.findUnique({ where: { id: campaignId } });
      if (!existing) throw new NotFoundException('이벤트 캠페인을 찾을 수 없습니다.');

      const [progDel, logDel, partyDel, reviewDel, winnerDel, entryDel] = await Promise.all([
        this.prisma.eventCampaignProgress.deleteMany({ where: { campaignId } }),
        this.prisma.rewardEventLog.deleteMany({
          where: {
            OR: [
              { eventType: { startsWith: `EVENT_AD_SPIN:${campaignId}` } },
              { eventType: { startsWith: `EVENT_ROULETTE_WIN:${campaignId}` } },
            ],
          },
        }),
        this.prisma.eventPartyRound.deleteMany({ where: { campaignId } }),
        this.prisma.eventRaffleReview.deleteMany({ where: { campaignId } }),
        this.prisma.eventRaffleWinner.deleteMany({ where: { campaignId } }),
        this.prisma.eventRaffleEntry.deleteMany({ where: { campaignId } }),
      ]);

      const rawCfg = (existing.configJson && typeof existing.configJson === 'object' ? existing.configJson : {}) as Record<string, any>;
      if (Array.isArray(rawCfg.drawnRoundNos) && rawCfg.drawnRoundNos.length > 0) {
        await this.prisma.eventCampaign.update({
          where: { id: campaignId },
          data: {
            configJson: {
              ...rawCfg,
              drawnRoundNos: [],
            } as any,
          },
        });
      }

      return {
        ok: true,
        deletedProgress: progDel.count,
        deletedLogs: logDel.count,
        deletedPartyRounds: partyDel.count,
        deletedRaffleEntries: entryDel.count,
        deletedRaffleWinners: winnerDel.count,
        deletedRaffleReviews: reviewDel.count,
        message: `'${existing.title}' 참여·소진 현황이 초기화되었습니다.`,
      };
    }

    const [progDel, logDel, partyDel, reviewDel, winnerDel, entryDel, allCampaigns] = await Promise.all([
      this.prisma.eventCampaignProgress.deleteMany({}),
      this.prisma.rewardEventLog.deleteMany({
        where: { eventType: { startsWith: 'EVENT_' } },
      }),
      this.prisma.eventPartyRound.deleteMany({}),
      this.prisma.eventRaffleReview.deleteMany({}),
      this.prisma.eventRaffleWinner.deleteMany({}),
      this.prisma.eventRaffleEntry.deleteMany({}),
      this.prisma.eventCampaign.findMany({ select: { id: true, configJson: true } }),
    ]);

    for (const c of allCampaigns) {
      const rawCfg = (c.configJson && typeof c.configJson === 'object' ? c.configJson : {}) as Record<string, any>;
      if (Array.isArray(rawCfg.drawnRoundNos) && rawCfg.drawnRoundNos.length > 0) {
        await this.prisma.eventCampaign.update({
          where: { id: c.id },
          data: {
            configJson: {
              ...rawCfg,
              drawnRoundNos: [],
            } as any,
          },
        });
      }
    }

    return {
      ok: true,
      deletedProgress: progDel.count,
      deletedLogs: logDel.count,
      deletedPartyRounds: partyDel.count,
      deletedRaffleEntries: entryDel.count,
      deletedRaffleWinners: winnerDel.count,
      deletedRaffleReviews: reviewDel.count,
      message: '전체 이벤트 참여·소진 현황이 초기화되었습니다.',
    };
  }

  async duplicate(id: string, overrides?: { title?: string; startAt?: string; endAt?: string }) {
    this.invalidateEventListCache();
    const src = await this.prisma.eventCampaign.findUnique({ where: { id } });
    if (!src) throw new NotFoundException('복제할 이벤트 캠페인을 찾을 수 없습니다.');

    const now = new Date();
    const defaultEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    return this.prisma.eventCampaign.create({
      data: {
        title: overrides?.title?.trim() || `${src.title} (복사본)`,
        subtitle: src.subtitle,
        description: src.description,
        bannerImageUrl: src.bannerImageUrl,
        themeColor: src.themeColor,
        engineType: src.engineType,
        configJson: (src.configJson as any) ?? {},
        isActive: false, // 복제 후 검수 뒤 ON 하도록 기본 비활성
        showOnHomeBanner: src.showOnHomeBanner,
        sortOrder: src.sortOrder + 1,
        startAt: overrides?.startAt ? new Date(overrides.startAt) : now,
        endAt: overrides?.endAt ? new Date(overrides.endAt) : defaultEnd,
        monthlyBudgetLimit: src.monthlyBudgetLimit,
      },
    });
  }

  private buildDefaultRouletteSlots(spinPercent: number): RouletteSlotConfig[] {
    const pct = Math.max(10, Math.min(100, spinPercent || 50));
    return [
      { index: 0, label: `+${pct}% 게이지`, slotType: 'REWARD' as const, valuePercent: pct, valuePoint: 0, probability: 20, dailyWinLimit: null, iconType: 'GIFT' as const, customImageUrl: '', bgColor: '#FF3B6B' },
      { index: 1, label: '다음 기회에', slotType: 'LOSE' as const, valuePercent: 0, valuePoint: 0, probability: 25, dailyWinLimit: null, iconType: 'LOSE_BADGE' as const, customImageUrl: '', bgColor: '#F1F5F9' },
      { index: 2, label: '100 꿀떡', slotType: 'REWARD' as const, valuePercent: 15, valuePoint: 100, probability: 15, dailyWinLimit: 100, iconType: 'COIN' as const, customImageUrl: '', bgColor: '#FFF0F5' },
      { index: 3, label: '+20% 게이지', slotType: 'REWARD' as const, valuePercent: 20, valuePoint: 0, probability: 20, dailyWinLimit: null, iconType: 'GIFT' as const, customImageUrl: '', bgColor: '#FFFFFF' },
      { index: 4, label: '꽝', slotType: 'LOSE' as const, valuePercent: 0, valuePoint: 0, probability: 15, dailyWinLimit: null, iconType: 'LOSE_BADGE' as const, customImageUrl: '', bgColor: '#F8FAFC' },
      { index: 5, label: '300 꿀떡', slotType: 'REWARD' as const, valuePercent: 30, valuePoint: 300, probability: 5, dailyWinLimit: 30, iconType: 'COIN' as const, customImageUrl: '', bgColor: '#FFE4E6' },
    ];
  }

  private parseCampaignConfig(campaign: any) {
    const raw = (campaign?.configJson && typeof campaign.configJson === 'object' ? campaign.configJson : {}) as Record<string, any>;
    const enableSpin = raw.enableSpin !== false;
    const spinPercent = Math.max(0, Math.min(100, Number(raw.spinPercent ?? 50)));
    const enableAdMission = raw.enableAdMission !== undefined ? Boolean(raw.enableAdMission) : true;
    const requiredAds = Math.max(0, Number(raw.requiredAds ?? 2));
    const adPercentPerView = Math.max(0, Math.min(100, Number(raw.adPercentPerView ?? 15)));
    const enableInviteMission = raw.enableInviteMission !== undefined ? Boolean(raw.enableInviteMission) : true;
    const requiredInvites = Math.max(0, Number(raw.requiredInvites ?? 1));
    const invitePercentPerUser = Math.max(0, Math.min(100, Number(raw.invitePercentPerUser ?? 20)));
    const rewardType: 'POINT' | 'PRODUCT' = raw.rewardType === 'PRODUCT' ? 'PRODUCT' : 'POINT';
    const rewardHoney = Math.max(0, Number(raw.rewardHoney ?? 1000));
    const targetHoney = Math.max(100, Number(raw.targetHoney ?? 2000));
    const productId = String(raw.productId ?? raw.linkedProductId ?? '').trim();
    const productName = String(raw.productName ?? raw.prizeName ?? '').trim();
    const productImageUrl = String(raw.productImageUrl ?? '').trim();

    const rouletteMode: 'PROBABILITY' | 'SEQUENCE' = raw.rouletteMode === 'SEQUENCE' ? 'SEQUENCE' : 'PROBABILITY';
    const rawSlots: RouletteSlotConfig[] = Array.isArray(raw.rouletteSlots) && raw.rouletteSlots.length >= 4
      ? raw.rouletteSlots.map((s: any, idx: number) => ({
          index: Number(s.index ?? idx),
          label: String(s.label || `칸 ${idx + 1}`),
          slotType: (s.slotType === 'LOSE' ? 'LOSE' : 'REWARD') as 'REWARD' | 'LOSE',
          valuePercent: Math.max(0, Number(s.valuePercent ?? 0)),
          valuePoint: Math.max(0, Number(s.valuePoint ?? 0)),
          probability: Math.max(0, Number(s.probability ?? 0)),
          dailyWinLimit: s.dailyWinLimit ? Number(s.dailyWinLimit) : null,
          iconType: (['NONE', 'COIN', 'GIFT', 'LOSE_BADGE'].includes(s.iconType) ? s.iconType : 'NONE') as 'NONE' | 'COIN' | 'GIFT' | 'LOSE_BADGE',
          customImageUrl: String(s.customImageUrl ?? ''),
          bgColor: String(s.bgColor || (idx % 2 === 0 ? '#FFF0F5' : '#FFFFFF')),
        }))
      : this.buildDefaultRouletteSlots(spinPercent);
    const rouletteSequence = Array.isArray(raw.rouletteSequence)
      ? raw.rouletteSequence.map((v: any) => Math.max(0, Math.min(rawSlots.length - 1, Number(v || 0))))
      : [0, 2, 3];
    const maxSpinsPerUser = Math.max(0, Math.min(5, Number(raw.maxSpinsPerUser ?? 1)));
    const enableAdSpin = Boolean(raw.enableAdSpin);
    const adSpinsPerAdView = Math.max(1, Math.min(5, Number(raw.adSpinsPerAdView ?? 1)));
    const maxAdSpinsPerDay = Math.max(1, Math.min(20, Number(raw.maxAdSpinsPerDay ?? 3)));

    return {
      enableSpin,
      spinPercent,
      enableAdMission,
      requiredAds,
      adPercentPerView,
      enableInviteMission,
      requiredInvites,
      invitePercentPerUser,
      rewardType,
      rewardHoney,
      targetHoney,
      productId,
      productName,
      productImageUrl,
      rouletteMode,
      rouletteSlots: rawSlots,
      rouletteSequence,
      maxSpinsPerUser,
      enableAdSpin,
      adSpinsPerAdView,
      maxAdSpinsPerDay,
    };
  }

  private computeProgressPct(
    cfg: ReturnType<EventsService['parseCampaignConfig']>,
    spinGainedPct: number,
    adViewsCount: number,
    inviteCount: number,
  ) {
    const spinPart = cfg.enableSpin !== false ? Math.max(0, Number(spinGainedPct || 0)) : 0;
    const adPart = cfg.enableAdMission && cfg.requiredAds > 0
      ? Math.min(adViewsCount, cfg.requiredAds) * cfg.adPercentPerView
      : 0;
    const invitePart = cfg.enableInviteMission && cfg.requiredInvites > 0
      ? Math.min(inviteCount, cfg.requiredInvites) * cfg.invitePercentPerUser
      : 0;
    return Math.min(100, Math.max(0, Math.round(spinPart + adPart + invitePart)));
  }

  async getCampaignProgress(campaignId: string, userId?: string) {
    const campaign = await this.prisma.eventCampaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException('이벤트 캠페인을 찾을 수 없습니다.');
    const cfg = this.parseCampaignConfig(campaign);

    if (!userId) {
      return {
        campaignId,
        progressPct: 0,
        spinDone: false,
        spinCount: 0,
        bonusSpins: 0,
        dailyAdSpinCount: 0,
        remainingSpins: cfg.maxSpinsPerUser,
        canChargeAdSpin: cfg.enableAdSpin,
        remainingAdChargesToday: cfg.enableAdSpin ? cfg.maxAdSpinsPerDay : 0,
        adViewsCount: 0,
        inviteCount: 0,
        claimedAt: null,
        rewardedText: null,
        canClaim: false,
        ...cfg,
      };
    }

    const [row, actualInvites] = await Promise.all([
      this.prisma.eventCampaignProgress.findUnique({
        where: { campaignId_userId: { campaignId, userId } },
      }),
      this.prisma.user.count({
        where: { referredByUserId: userId, ciVerifiedAt: { not: null } },
      }),
    ]);

    const todayStr = this.honeyWallet.getKstDateString();
    const spinCount = Number(row?.spinCount ?? (row?.spinDone ? 1 : 0));
    const bonusSpins = Number(row?.bonusSpins ?? 0);
    const effectiveDailyAdSpinCount = row?.lastAdSpinDate === todayStr ? Number(row?.dailyAdSpinCount ?? 0) : 0;
    const remainingSpins = Math.max(0, cfg.maxSpinsPerUser + bonusSpins - spinCount);
    const remainingAdChargesToday = cfg.enableAdSpin ? Math.max(0, cfg.maxAdSpinsPerDay - effectiveDailyAdSpinCount) : 0;
    const canChargeAdSpin = cfg.enableAdSpin && remainingAdChargesToday > 0;

    const spinDone = Boolean(row?.spinDone) || spinCount > 0;
    const effectiveSpinPct = Number(row?.spinPct ?? 0);
    const adViewsCount = Number(row?.adViewsCount ?? 0);
    const inviteCount = Math.max(Number(row?.inviteCount ?? 0), actualInvites);
    const progressPct = this.computeProgressPct(cfg, effectiveSpinPct, adViewsCount, inviteCount);
    const claimedAt = row?.claimedAt ?? null;

    return {
      campaignId,
      progressPct,
      spinDone,
      spinCount,
      bonusSpins,
      dailyAdSpinCount: effectiveDailyAdSpinCount,
      remainingSpins,
      canChargeAdSpin,
      remainingAdChargesToday,
      adViewsCount,
      inviteCount,
      claimedAt,
      rewardedText: row?.rewardedText ?? null,
      canClaim: progressPct >= 100 && !claimedAt,
      ...cfg,
    };
  }

  async chargeAdSpin(campaignId: string, userId: string) {
    const campaign = await this.prisma.eventCampaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException('이벤트 캠페인을 찾을 수 없습니다.');
    const cfg = this.parseCampaignConfig(campaign);
    if (!cfg.enableAdSpin) {
      throw new BadRequestException('이 이벤트는 광고 시청 스핀 충전이 비활성화되어 있습니다.');
    }

    const todayStr = this.honeyWallet.getKstDateString();
    const existing = await this.prisma.eventCampaignProgress.findUnique({
      where: { campaignId_userId: { campaignId, userId } },
    });

    const currentDaily = existing?.lastAdSpinDate === todayStr ? Number(existing?.dailyAdSpinCount ?? 0) : 0;
    if (currentDaily >= cfg.maxAdSpinsPerDay) {
      throw new BadRequestException(`오늘의 광고 스핀 충전 한도(${cfg.maxAdSpinsPerDay}회)를 모두 사용했습니다.`);
    }

    const nextBonusSpins = Number(existing?.bonusSpins ?? 0) + cfg.adSpinsPerAdView;
    const nextDaily = currentDaily + 1;

    await this.prisma.eventCampaignProgress.upsert({
      where: { campaignId_userId: { campaignId, userId } },
      update: {
        bonusSpins: nextBonusSpins,
        dailyAdSpinCount: nextDaily,
        lastAdSpinDate: todayStr,
      },
      create: {
        campaignId,
        userId,
        bonusSpins: nextBonusSpins,
        dailyAdSpinCount: nextDaily,
        lastAdSpinDate: todayStr,
      },
    });

    await this.prisma.rewardEventLog
      .create({
        data: {
          userId,
          eventType: `EVENT_AD_SPIN:${campaignId}`,
          eventDate: todayStr,
          pointsAwarded: 0,
          metadata: { campaignId, chargedSpins: cfg.adSpinsPerAdView },
        },
      })
      .catch(() => null);

    const progress = await this.getCampaignProgress(campaignId, userId);
    return {
      ok: true,
      chargedSpins: cfg.adSpinsPerAdView,
      message: `광고 시청 완료! 스핀 +${cfg.adSpinsPerAdView}회 충전되었습니다.`,
      progress,
    };
  }

  async executeSpin(campaignId: string, userId: string) {
    const campaign = await this.prisma.eventCampaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException('이벤트 캠페인을 찾을 수 없습니다.');
    const cfg = this.parseCampaignConfig(campaign);
    if (!cfg.enableSpin) {
      throw new BadRequestException('이 이벤트는 룰렛 스핀 단계가 비활성화되어 있습니다.');
    }

    const currentProg = await this.getCampaignProgress(campaignId, userId);
    if (currentProg.remainingSpins <= 0) {
      throw new BadRequestException('남은 룰렛 스핀 기회가 없습니다.');
    }

    const todayStr = this.honeyWallet.getKstDateString();
    const spinCount = currentProg.spinCount;
    const slots = cfg.rouletteSlots;

    let wonSlotIndex = 0;
    if (cfg.rouletteMode === 'SEQUENCE') {
      const seqIdx = cfg.rouletteSequence[spinCount] ?? cfg.rouletteSequence[cfg.rouletteSequence.length - 1] ?? 0;
      wonSlotIndex = Math.max(0, Math.min(slots.length - 1, Number(seqIdx)));
    } else {
      const eligible: RouletteSlotConfig[] = [];
      for (const s of slots) {
        if (s.dailyWinLimit && s.dailyWinLimit > 0) {
          const winsToday = await this.prisma.rewardEventLog.count({
            where: { eventType: `EVENT_ROULETTE_WIN:${campaignId}:${s.index}`, eventDate: todayStr },
          });
          if (winsToday >= s.dailyWinLimit) continue;
        }
        eligible.push(s);
      }
      const pool = eligible.length > 0 ? eligible : slots;
      const totalProb = pool.reduce((acc, s) => acc + Math.max(0, s.probability), 0);
      if (totalProb <= 0) {
        wonSlotIndex = pool[Math.floor(Math.random() * pool.length)].index;
      } else {
        let roll = Math.random() * totalProb;
        wonSlotIndex = pool[pool.length - 1].index;
        for (const s of pool) {
          roll -= Math.max(0, s.probability);
          if (roll <= 0) {
            wonSlotIndex = s.index;
            break;
          }
        }
      }
    }

    const wonSlot = slots.find((s) => s.index === wonSlotIndex) || slots[0];
    const isLose = wonSlot.slotType === 'LOSE';
    const gainedPercent = isLose ? 0 : Math.max(0, Number(wonSlot.valuePercent ?? 0));
    const gainedPoint = isLose ? 0 : Math.max(0, Number(wonSlot.valuePoint ?? 0));

    const existing = await this.prisma.eventCampaignProgress.findUnique({
      where: { campaignId_userId: { campaignId, userId } },
    });
    const nextSpinCount = spinCount + 1;
    const prevSpinPct = Number(existing?.spinPct ?? 0);
    const nextSpinPct = Math.min(100, prevSpinPct + gainedPercent);
    const actualInvites = await this.prisma.user.count({
      where: { referredByUserId: userId, ciVerifiedAt: { not: null } },
    });
    const adViewsCount = Number(existing?.adViewsCount ?? 0);
    const inviteCount = Math.max(Number(existing?.inviteCount ?? 0), actualInvites);
    const progressPct = this.computeProgressPct(cfg, nextSpinPct, adViewsCount, inviteCount);

    await this.prisma.eventCampaignProgress.upsert({
      where: { campaignId_userId: { campaignId, userId } },
      update: {
        spinDone: true,
        spinCount: nextSpinCount,
        spinPct: nextSpinPct,
        inviteCount,
        progressPct,
      },
      create: {
        campaignId,
        userId,
        spinDone: true,
        spinCount: nextSpinCount,
        spinPct: nextSpinPct,
        adViewsCount: 0,
        inviteCount,
        progressPct,
      },
    });

    if (gainedPoint > 0) {
      await this.honeyWallet.awardFreeHoney({
        userId,
        amount: gainedPoint,
        source: 'EVENT_ROULETTE',
        kind: 'EVENT_ROULETTE_REWARD',
        referenceId: campaignId,
        idempotencyKey: `event-spin:${campaignId}:${userId}:${nextSpinCount}`,
        memo: `${campaign.title} 룰렛 당첨 (${wonSlot.label})`,
      });
    }

    await this.prisma.rewardEventLog
      .create({
        data: {
          userId,
          eventType: `EVENT_ROULETTE_WIN:${campaignId}:${wonSlot.index}`,
          eventDate: todayStr,
          pointsAwarded: gainedPoint,
          metadata: { campaignId, slotIndex: wonSlot.index, label: wonSlot.label, isLose },
        },
      })
      .catch(() => null);

    const progress = await this.getCampaignProgress(campaignId, userId);
    const msg = isLose
      ? '아쉽지만 꽝입니다! 광고 시청이나 친구 초대로 다시 도전해보세요.'
      : gainedPoint > 0 && gainedPercent > 0
      ? `${wonSlot.label} 당첨! +${gainedPercent}% 게이지 & +${gainedPoint} 무료 꿀떡 지급!`
      : gainedPoint > 0
      ? `${wonSlot.label} 당첨! +${gainedPoint} 무료 꿀떡이 지급되었습니다!`
      : `${wonSlot.label} 당첨! +${gainedPercent}% 게이지가 채워졌습니다!`;

    return {
      ok: true,
      alreadyDone: false,
      wonSlotIndex: wonSlot.index,
      wonSlot,
      isLose,
      gainedPercent,
      gainedPoint,
      addedPercent: gainedPercent,
      remainingSpins: progress.remainingSpins,
      canChargeAdSpin: progress.canChargeAdSpin,
      remainingAdChargesToday: progress.remainingAdChargesToday,
      message: msg,
      progress,
    };
  }

  async executeAdStep(campaignId: string, userId: string) {
    const campaign = await this.prisma.eventCampaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException('이벤트 캠페인을 찾을 수 없습니다.');
    const cfg = this.parseCampaignConfig(campaign);
    if (!cfg.enableAdMission) {
      throw new BadRequestException('이 이벤트는 광고 시청 미션이 비활성화되어 있습니다.');
    }

    const existing = await this.prisma.eventCampaignProgress.findUnique({
      where: { campaignId_userId: { campaignId, userId } },
    });
    const currentAds = Number(existing?.adViewsCount ?? 0);
    if (currentAds >= cfg.requiredAds) {
      throw new BadRequestException('광고 시청 미션을 이미 모두 완료했습니다.');
    }

    const nextAds = currentAds + 1;
    const actualInvites = await this.prisma.user.count({
      where: { referredByUserId: userId, ciVerifiedAt: { not: null } },
    });
    const inviteCount = Math.max(Number(existing?.inviteCount ?? 0), actualInvites);
    const progressPct = this.computeProgressPct(
      cfg,
      Number(existing?.spinPct ?? 0),
      nextAds,
      inviteCount,
    );

    await this.prisma.eventCampaignProgress.upsert({
      where: { campaignId_userId: { campaignId, userId } },
      update: { adViewsCount: nextAds, inviteCount, progressPct },
      create: {
        campaignId,
        userId,
        spinDone: false,
        spinPct: 0,
        adViewsCount: nextAds,
        inviteCount,
        progressPct,
      },
    });

    const progress = await this.getCampaignProgress(campaignId, userId);
    return {
      ok: true,
      alreadyCompleted: false,
      addedPercent: cfg.adPercentPerView,
      message: `광고 시청 완료! +${cfg.adPercentPerView}% 적립되었습니다.`,
      progress,
    };
  }

  async claimCampaignReward(campaignId: string, userId: string) {
    const campaign = await this.prisma.eventCampaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException('이벤트 캠페인을 찾을 수 없습니다.');
    const progress = await this.getCampaignProgress(campaignId, userId);

    if (progress.claimedAt) {
      throw new BadRequestException('이미 최종 보상을 수령했습니다.');
    }
    if (progress.progressPct < 100) {
      throw new BadRequestException('아직 게이지 100%를 달성하지 못했습니다.');
    }

    const now = new Date();
    let rewardedText = '';
    if (progress.rewardType === 'POINT') {
      const amount = Math.max(1, progress.rewardHoney || 1000);
      await this.honeyWallet.awardFreeHoney({
        userId,
        amount,
        source: 'EVENT_CAMPAIGN',
        kind: 'EVENT_CAMPAIGN_REWARD',
        referenceId: campaignId,
        idempotencyKey: `event-claim:${campaignId}:${userId}`,
        memo: `${campaign.title} 100% 달성 보상`,
      });
      rewardedText = `${amount.toLocaleString()} 무료 꿀떡 지급 완료`;
    } else {
      rewardedText = progress.productName
        ? `${progress.productName} 수령 신청 완료`
        : `${campaign.title} 경품 수령 신청 완료`;
    }

    await this.prisma.eventCampaignProgress.upsert({
      where: { campaignId_userId: { campaignId, userId } },
      update: { claimedAt: now, rewardedText, progressPct: 100 },
      create: {
        campaignId,
        userId,
        progressPct: 100,
        spinDone: progress.spinDone,
        spinPct: progress.spinPercent,
        adViewsCount: progress.adViewsCount,
        inviteCount: progress.inviteCount,
        claimedAt: now,
        rewardedText,
      },
    });

    const updated = await this.getCampaignProgress(campaignId, userId);
    return {
      ok: true,
      rewardType: progress.rewardType,
      rewardHoney: progress.rewardHoney,
      productName: progress.productName,
      rewardedText,
      progress: updated,
    };
  }

  // =========================================================================
  // 100원 3인 파티 공구 다중 상품 · 다회차 엔진 (PARTY_GROUP_BUY)
  // =========================================================================
  private sanitizeImageUrl(url?: string | null): string | null {
    const trimmed = String(url || '').trim();
    if (!trimmed) return null;
    if (trimmed.startsWith('http://')) {
      return `https://${trimmed.slice(7)}`;
    }
    return trimmed;
  }

  private sanitizeDetailHtml(html?: string | null): string | null {
    if (!html) return null;
    return String(html).replace(/src=(["'])http:\/\//gi, 'src=$1https://');
  }

  private mapNormalPartyItem(n: any) {
    const rawImages = Array.isArray(n.images) ? n.images : [];
    const images = rawImages
      .map((u: any) => this.sanitizeImageUrl(typeof u === 'string' ? u : null))
      .filter(Boolean) as string[];
    const thumb = this.sanitizeImageUrl(n.thumbnailUrl) || images[0] || null;
    return {
      id: n.id,
      sourceModel: 'NORMAL' as const,
      title: n.name,
      originalPrice: Number(n.priceKrw || 0),
      party100Price: Number(n.party100Price || 100),
      party100Stock: n.party100Stock ?? null,
      thumbnailUrl: thumb,
      images: images.length > 0 ? images : thumb ? [thumb] : [],
      description: n.description || '',
      detailHtml: this.sanitizeDetailHtml(n.detailHtml),
      shippingFee: Number(n.shippingFee || 0),
      category: n.category || '생활/특가',
      vendorCode: n.vendorCode || null,
      salesType: String(n.salesType || 'GENERAL'),
      isParty100Event: Boolean(n.isParty100Event),
    };
  }

  private mapMarketPartyItem(m: any) {
    const rawImages = Array.isArray(m.images) ? m.images : [];
    const images = rawImages
      .map((u: any) => this.sanitizeImageUrl(typeof u === 'string' ? u : null))
      .filter(Boolean) as string[];
    const thumb = this.sanitizeImageUrl(m.thumbnailUrl) || images[0] || null;
    return {
      id: m.id,
      sourceModel: 'MARKET' as const,
      title: m.title,
      originalPrice: Number(m.originalPrice || m.price || 0),
      party100Price: Number(m.party100Price || 100),
      party100Stock: m.party100Stock ?? null,
      thumbnailUrl: thumb,
      images: images.length > 0 ? images : thumb ? [thumb] : [],
      description: m.description || '',
      detailHtml: this.sanitizeDetailHtml(m.detailHtml),
      shippingFee: 0,
      category: m.category || '공동구매',
      vendorCode: m.vendorCode || null,
      salesType: String(m.salesType || 'GENERAL'),
      isParty100Event: Boolean(m.isParty100Event),
    };
  }

  async getParty100Catalog(selectedProductIds: string[] = []) {
    const idFilter = Array.isArray(selectedProductIds)
      ? selectedProductIds.map((v) => String(v || '').trim()).filter(Boolean)
      : [];

    const [marketRows, normalRows] = await Promise.all([
      this.prisma.marketProduct.findMany({
        where: {
          status: 'ACTIVE',
          OR: [
            { isParty100Event: true },
            ...(idFilter.length > 0 ? [{ id: { in: idFilter } }] : []),
          ],
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.normalProduct.findMany({
        where: {
          status: 'ACTIVE',
          OR: [
            { isParty100Event: true },
            ...(idFilter.length > 0 ? [{ id: { in: idFilter } }] : []),
          ],
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const map = new Map<string, any>();
    for (const n of normalRows) {
      map.set(n.id, this.mapNormalPartyItem(n));
    }
    for (const m of marketRows) {
      if (map.has(m.id)) continue;
      map.set(m.id, this.mapMarketPartyItem(m));
    }
    return Array.from(map.values());
  }

  async getAdminParty100Pool() {
    const [marketRows, normalRows] = await Promise.all([
      this.prisma.marketProduct.findMany({
        where: { status: 'ACTIVE' },
        orderBy: [{ isParty100Event: 'desc' }, { createdAt: 'desc' }],
        take: 100,
      }),
      this.prisma.normalProduct.findMany({
        where: { status: 'ACTIVE' },
        orderBy: [{ isParty100Event: 'desc' }, { createdAt: 'desc' }],
        take: 100,
      }),
    ]);

    const map = new Map<string, any>();
    for (const n of normalRows) {
      map.set(n.id, this.mapNormalPartyItem(n));
    }
    for (const m of marketRows) {
      if (map.has(m.id)) continue;
      map.set(m.id, this.mapMarketPartyItem(m));
    }
    const items = Array.from(map.values());
    items.sort((a, b) => Number(b.isParty100Event) - Number(a.isParty100Event));
    return { ok: true, items };
  }

  async updateAdminPartyProductThumbnail(
    productId: string,
    thumbnailUrl: string,
  ) {
    const cleanUrl = this.sanitizeImageUrl(thumbnailUrl);
    if (!cleanUrl) {
      throw new BadRequestException('유효한 이미지 URL을 입력해주세요.');
    }

    const [normal, market] = await Promise.all([
      this.prisma.normalProduct.findUnique({ where: { id: productId } }),
      this.prisma.marketProduct.findUnique({ where: { id: productId } }),
    ]);

    if (!normal && !market) {
      throw new NotFoundException('상품을 찾을 수 없습니다.');
    }

    if (normal) {
      const existingImages = Array.isArray(normal.images) ? normal.images : [];
      const nextImages = [cleanUrl, ...existingImages.filter((u) => u && u !== cleanUrl)];
      await this.prisma.normalProduct.update({
        where: { id: productId },
        data: { thumbnailUrl: cleanUrl, images: nextImages },
      });
    }
    if (market) {
      const existingImages = Array.isArray(market.images) ? market.images : [];
      const nextImages = [cleanUrl, ...existingImages.filter((u) => typeof u === 'string' && u && u !== cleanUrl)];
      await this.prisma.marketProduct.update({
        where: { id: productId },
        data: { thumbnailUrl: cleanUrl, images: nextImages },
      });
    }

    return { ok: true, id: productId, thumbnailUrl: cleanUrl };
  }

  async getPartyStatus(campaignId: string, userId?: string) {
    const campaign = await this.prisma.eventCampaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException('이벤트를 찾을 수 없습니다.');

    const cfg = (campaign.configJson && typeof campaign.configJson === 'object' ? campaign.configJson : {}) as Record<string, any>;
    const requiredInvites = Math.max(1, Math.min(10, Number(cfg.requiredInvites || 2)));
    const specialPrice = Math.max(0, Number(cfg.specialPrice ?? 100));
    const maxCompletionsPerUser = Math.max(0, Number(cfg.maxCompletionsPerUser ?? 3));
    const requireAdView = Boolean(cfg.requireAdView);
    const selectedProductIds = Array.isArray(cfg.selectedProductIds)
      ? cfg.selectedProductIds.map((v: any) => String(v || '').trim()).filter(Boolean)
      : [];

    const catalog = await this.getParty100Catalog(selectedProductIds);

    let completedRounds = 0;
    let activeRound: any = null;
    let claimedRounds: any[] = [];

    if (userId) {
      const rounds = await this.prisma.eventPartyRound.findMany({
        where: { campaignId, userId },
        orderBy: { createdAt: 'desc' },
      });
      claimedRounds = rounds.filter((r) => r.status === 'CLAIMED');
      completedRounds = claimedRounds.length;
      const foundActive = rounds.find((r) => r.status === 'IN_PROGRESS' || r.status === 'READY_TO_CLAIM') || null;
      if (foundActive) {
        const matchedProduct = catalog.find((p) => p.id === foundActive.productId) || null;
        activeRound = {
          id: foundActive.id,
          campaignId: foundActive.campaignId,
          productId: foundActive.productId,
          sourceModel: foundActive.sourceModel,
          roundNumber: foundActive.roundNumber,
          requiredInvites: foundActive.requiredInvites,
          specialPrice: foundActive.specialPrice,
          invitedUserIds: foundActive.invitedUserIds || [],
          invitedCount: (foundActive.invitedUserIds || []).length,
          adVerified: Boolean(foundActive.adVerified),
          status: foundActive.status,
          orderId: foundActive.orderId || null,
          product: matchedProduct,
        };
      }
    }

    const canStartNewRound =
      !activeRound && (maxCompletionsPerUser === 0 || completedRounds < maxCompletionsPerUser);

    return {
      campaignId,
      requiredInvites,
      specialPrice,
      maxCompletionsPerUser,
      requireAdView,
      completedRounds,
      canStartNewRound,
      catalog,
      activeRound,
      claimedRounds: claimedRounds.map((r) => ({
        id: r.id,
        productId: r.productId,
        roundNumber: r.roundNumber,
        specialPrice: r.specialPrice,
        orderId: r.orderId,
        createdAt: r.createdAt,
      })),
    };
  }

  async startPartyRound(campaignId: string, userId: string, productId: string) {
    const campaign = await this.prisma.eventCampaign.findUnique({ where: { id: campaignId } });
    if (!campaign || !campaign.isActive) {
      throw new NotFoundException('진행 중인 이벤트를 찾을 수 없습니다.');
    }
    if (campaign.engineType !== 'PARTY_GROUP_BUY') {
      throw new BadRequestException('3인 파티 공구형 이벤트가 아닙니다.');
    }
    if (!productId) {
      throw new BadRequestException('상품을 선택해 주세요.');
    }

    const cfg = (campaign.configJson && typeof campaign.configJson === 'object' ? campaign.configJson : {}) as Record<string, any>;
    const requiredInvites = Math.max(1, Math.min(10, Number(cfg.requiredInvites || 2)));
    const specialPrice = Math.max(0, Number(cfg.specialPrice ?? 100));
    const maxCompletionsPerUser = Math.max(0, Number(cfg.maxCompletionsPerUser ?? 3));

    const existingRounds = await this.prisma.eventPartyRound.findMany({
      where: { campaignId, userId },
    });
    const active = existingRounds.find((r) => r.status === 'IN_PROGRESS' || r.status === 'READY_TO_CLAIM');
    if (active) {
      throw new BadRequestException('이미 진행 중인 100원 공구 라운드가 있습니다.');
    }
    const completedCount = existingRounds.filter((r) => r.status === 'CLAIMED').length;
    if (maxCompletionsPerUser > 0 && completedCount >= maxCompletionsPerUser) {
      throw new BadRequestException(`최대 ${maxCompletionsPerUser}회까지 참여 가능합니다.`);
    }

    const normalProd = await this.prisma.normalProduct.findUnique({ where: { id: productId } });
    const marketProd = normalProd
      ? null
      : await this.prisma.marketProduct.findUnique({ where: { id: productId } });

    if (!normalProd && !marketProd) {
      throw new NotFoundException('선택한 상품을 찾을 수 없습니다.');
    }

    const sourceModel = normalProd ? 'NORMAL' : 'MARKET';
    const itemSpecialPrice = normalProd
      ? Number(normalProd.party100Price || specialPrice)
      : Number(marketProd?.party100Price || specialPrice);

    await this.prisma.eventPartyRound.create({
      data: {
        campaignId,
        userId,
        productId,
        sourceModel,
        roundNumber: completedCount + 1,
        requiredInvites,
        specialPrice: itemSpecialPrice,
        invitedUserIds: [],
        adVerified: false,
        status: 'IN_PROGRESS',
      },
    });

    return this.getPartyStatus(campaignId, userId);
  }

  async verifyPartyAdStep(campaignId: string, userId: string) {
    const active = await this.prisma.eventPartyRound.findFirst({
      where: {
        campaignId,
        userId,
        status: { in: ['IN_PROGRESS', 'READY_TO_CLAIM'] },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!active) {
      throw new NotFoundException('진행 중인 100원 공구 라운드가 없습니다.');
    }

    await this.prisma.eventPartyRound.update({
      where: { id: active.id },
      data: { adVerified: true },
    });

    return this.getPartyStatus(campaignId, userId);
  }

  async claimPartyOrder(
    campaignId: string,
    userId: string,
    body?: { recipientName?: string; recipientPhone?: string; shippingAddress?: string },
  ) {
    const campaign = await this.prisma.eventCampaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException('이벤트를 찾을 수 없습니다.');
    const cfg = (campaign.configJson && typeof campaign.configJson === 'object' ? campaign.configJson : {}) as Record<string, any>;

    const active = await this.prisma.eventPartyRound.findFirst({
      where: {
        campaignId,
        userId,
        status: { in: ['IN_PROGRESS', 'READY_TO_CLAIM'] },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!active) {
      throw new NotFoundException('진행 중인 100원 공구 라운드가 없습니다.');
    }

    const invitedCount = (active.invitedUserIds || []).length;
    if (invitedCount < active.requiredInvites) {
      throw new BadRequestException(
        `신규 친구 ${active.requiredInvites}명 초대 완료 후 주문할 수 있습니다. (현재 ${invitedCount}명)`,
      );
    }
    if (cfg.requireAdView && !active.adVerified) {
      throw new BadRequestException('추가 광고 시청 조건을 먼저 완료해 주세요.');
    }

    let marketProduct = await this.prisma.marketProduct.findUnique({
      where: { id: active.productId },
    });

    if (!marketProduct && active.sourceModel === 'NORMAL') {
      const normal = await this.prisma.normalProduct.findUnique({
        where: { id: active.productId },
      });
      if (!normal) throw new NotFoundException('상품을 찾을 수 없습니다.');

      const seller = await this.prisma.user.findFirst({
        where: { role: { in: ['SUPER_ADMIN', 'ADMIN', 'HQ'] } },
        orderBy: { createdAt: 'asc' },
      });
      const fallbackUser = seller || (await this.prisma.user.findFirst({ orderBy: { createdAt: 'asc' } }));
      if (!fallbackUser) throw new BadRequestException('판매자 계정을 찾을 수 없습니다.');

      marketProduct = await this.prisma.marketProduct.create({
        data: {
          id: normal.id,
          sellerId: fallbackUser.id,
          type: 'B2C_GROUP',
          title: normal.name.slice(0, 100),
          description: normal.description || normal.name,
          category: normal.category || 'FOOD_GROUP',
          price: normal.priceKrw,
          originalPrice: normal.priceKrw,
          supplyPrice: normal.supplyPrice,
          salesType: 'EVENT_ONLY',
          vendorCode: normal.vendorCode,
          vendorProductId: normal.vendorProductId,
          vendorOptionId: normal.vendorOptionId,
          isParty100Event: true,
          party100Price: normal.party100Price,
          party100Stock: normal.party100Stock,
          thumbnailUrl: normal.thumbnailUrl,
          images: Array.isArray(normal.images) ? normal.images : [],
          detailHtml: normal.detailHtml,
          options: normal.options ?? undefined,
          status: 'ACTIVE',
        },
      });
    }

    if (!marketProduct) {
      throw new NotFoundException('주문 가능한 상품을 찾을 수 없습니다.');
    }

    const orderNumber = `PARTY-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const order = await this.prisma.escrowOrder.create({
      data: {
        orderNumber,
        productId: marketProduct.id,
        buyerId: userId,
        sellerId: marketProduct.sellerId,
        amount: active.specialPrice,
        platformFee: 0,
        sellerPayout: active.specialPrice,
        status: 'PAID_ESCROW',
        pgProvider: 'MOCCO_EVENT_PARTY',
        vendorCode: marketProduct.vendorCode,
        vendorOrderStatus: marketProduct.vendorCode ? 'PENDING_VENDOR_ORDER' : 'NONE',
        inviteRequiredCount: active.requiredInvites,
        invitedUserIds: active.invitedUserIds || [],
        recipientName: body?.recipientName || null,
        recipientPhone: body?.recipientPhone || null,
        shippingAddress: body?.shippingAddress || null,
      },
    });

    if (active.sourceModel === 'NORMAL') {
      const n = await this.prisma.normalProduct.findUnique({ where: { id: active.productId } });
      if (n && typeof n.party100Stock === 'number' && n.party100Stock > 0) {
        await this.prisma.normalProduct.update({
          where: { id: n.id },
          data: { party100Stock: n.party100Stock - 1 },
        });
      }
    } else if (typeof marketProduct.party100Stock === 'number' && marketProduct.party100Stock > 0) {
      await this.prisma.marketProduct.update({
        where: { id: marketProduct.id },
        data: { party100Stock: marketProduct.party100Stock - 1 },
      });
    }

    await this.prisma.eventPartyRound.update({
      where: { id: active.id },
      data: { status: 'CLAIMED', orderId: order.id },
    });

    const status = await this.getPartyStatus(campaignId, userId);
    return {
      ok: true,
      orderId: order.id,
      orderNumber: order.orderNumber,
      status,
    };
  }

  // =========================================================================
  // 주간 추첨 · 캡슐형 이벤트 엔진 (RAFFLE_CAPSULE)
  // =========================================================================
  private getTodayKstStr(): string {
    const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
    return kst.toISOString().slice(0, 10);
  }

  private maskNickname(raw?: string | null): string {
    const s = String(raw || '').trim();
    if (!s) return '모*회원';
    if (s.length === 1) return `${s}*`;
    if (s.length === 2) return `${s[0]}*`;
    return `${s[0]}${'*'.repeat(Math.min(3, s.length - 2))}${s[s.length - 1]}`;
  }

  private getNextSunday21KstIso(): string {
    const now = new Date();
    const kstMs = now.getTime() + 9 * 60 * 60 * 1000;
    const kst = new Date(kstMs);
    const day = kst.getUTCDay();
    const daysUntilSunday = (7 - day) % 7;
    const target = new Date(Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate() + daysUntilSunday, 21, 0, 0));
    if (target.getTime() <= kstMs) {
      target.setUTCDate(target.getUTCDate() + 7);
    }
    return new Date(target.getTime() - 9 * 60 * 60 * 1000).toISOString();
  }

  private parseRaffleConfig(raw: any) {
    const cfg = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
    const entryConditions = Array.isArray(cfg.entryConditions) && cfg.entryConditions.length > 0
      ? cfg.entryConditions.map(String)
      : ['AD_WATCH', 'ATTENDANCE'];
    const dailyMaxCapsules = Math.max(1, Math.min(50, Number(cfg.dailyMaxCapsules ?? 3)));
    const minBonusHoney = Math.max(0, Number(cfg.minBonusHoney ?? cfg.bonusMin ?? 5));
    const maxBonusHoney = Math.max(minBonusHoney, Number(cfg.maxBonusHoney ?? cfg.bonusMax ?? 50));
    const showTotalTickets = cfg.showTotalTickets !== false;
    const rawPrizes = Array.isArray(cfg.prizes) && cfg.prizes.length > 0
      ? cfg.prizes
      : [
          {
            rankLabel: '1등',
            prizeName: String(cfg.prizeName || '교촌치킨 허니콤보 + 콜라 1.25L'),
            prizeType: 'GIFTISHOW',
            winnerCount: Math.max(1, Number(cfg.winnerCount || 3)),
            goodsCode: String(cfg.goodsCode || ''),
            honeyAmount: 0,
          },
        ];
    const prizes = rawPrizes.map((p: any, idx: number) => ({
      rankLabel: String(p?.rankLabel || `${idx + 1}등`),
      prizeName: String(p?.prizeName || '경품'),
      prizeType: (p?.prizeType === 'POINT' || p?.prizeType === 'PRODUCT' ? p.prizeType : 'GIFTISHOW') as
        | 'GIFTISHOW'
        | 'POINT'
        | 'PRODUCT',
      winnerCount: Math.max(1, Number(p?.winnerCount || 1)),
      goodsCode: String(p?.goodsCode || ''),
      honeyAmount: Math.max(0, Number(p?.honeyAmount || 0)),
      unitCost: Math.max(0, Number(p?.unitCost || 0)),
    }));
    const drawAt = cfg.drawAt ? String(cfg.drawAt) : this.getNextSunday21KstIso();
    const autoNotifyWinner = cfg.autoNotifyWinner !== false;
    const autoSendReward = cfg.autoSendReward !== false;
    const reviewBonusHoney = Math.max(0, Number(cfg.reviewBonusHoney ?? 100));
    const currentRoundNo = Math.max(1, Number(cfg.currentRoundNo || 1));
    const drawnRoundNos: number[] = Array.isArray(cfg.drawnRoundNos)
      ? cfg.drawnRoundNos.map((n: any) => Number(n)).filter((n: number) => Number.isFinite(n))
      : [];

    return {
      entryConditions,
      dailyMaxCapsules,
      minBonusHoney,
      maxBonusHoney,
      showTotalTickets,
      prizes,
      drawAt,
      autoNotifyWinner,
      autoSendReward,
      reviewBonusHoney,
      currentRoundNo,
      drawnRoundNos,
    };
  }

  async getRaffleStatus(campaignId: string, userId?: string) {
    const campaign = await this.prisma.eventCampaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException('이벤트를 찾을 수 없습니다.');
    const cfg = this.parseRaffleConfig(campaign.configJson);
    const roundNo = cfg.currentRoundNo;
    const todayKst = this.getTodayKstStr();

    const entries = await this.prisma.eventRaffleEntry.findMany({
      where: { campaignId, roundNo },
    });
    const totalTickets = entries.reduce((sum, e) => sum + Number(e.ticketCount || 0), 0);
    const participantCount = entries.filter((e) => e.ticketCount > 0).length;

    let myTickets = 0;
    let dailyOpenCount = 0;
    if (userId) {
      const myEntry = entries.find((e) => e.userId === userId);
      if (myEntry) {
        myTickets = Number(myEntry.ticketCount || 0);
        dailyOpenCount = myEntry.lastOpenDate === todayKst ? Number(myEntry.dailyOpenCount || 0) : 0;
      }
    }

    const totalPrizeWinners = cfg.prizes.reduce((s, p) => s + p.winnerCount, 0);
    const estimatedWinRatePct =
      totalTickets > 0 && myTickets > 0
        ? Math.min(100, Number(((1 - Math.pow(1 - myTickets / totalTickets, Math.min(totalPrizeWinners, participantCount || 1))) * 100).toFixed(1)))
        : 0;

    const winners = await this.prisma.eventRaffleWinner.findMany({
      where: { campaignId },
      orderBy: [{ drawnAt: 'desc' }],
      take: 30,
    });

    const reviewsRaw = await this.prisma.eventRaffleReview.findMany({
      where: { campaignId, isHidden: false },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    const reviewUserIds = Array.from(new Set(reviewsRaw.map((r) => r.userId)));
    const reviewUsers = reviewUserIds.length > 0
      ? await this.prisma.user.findMany({
          where: { id: { in: reviewUserIds } },
          select: { id: true, nickname: true, displayName: true },
        })
      : [];
    const userMap = new Map(reviewUsers.map((u) => [u.id, u]));

    const reviews = reviewsRaw.map((r) => {
      const u = userMap.get(r.userId);
      const win = winners.find((w) => w.id === r.winnerId);
      return {
        id: r.id,
        winnerId: r.winnerId,
        rating: r.rating,
        content: r.content,
        imageUrl: r.imageUrl,
        maskedNickname: this.maskNickname(u?.nickname || u?.displayName),
        rankLabel: win?.rankLabel || '당첨',
        prizeName: win?.prizeName || '',
        createdAt: r.createdAt,
      };
    });

    let pendingReviewWin: any = null;
    if (userId) {
      const myWins = await this.prisma.eventRaffleWinner.findMany({
        where: { campaignId, userId },
        orderBy: { drawnAt: 'desc' },
      });
      if (myWins.length > 0) {
        const reviewedWinIds = new Set(
          (
            await this.prisma.eventRaffleReview.findMany({
              where: { campaignId, userId },
              select: { winnerId: true },
            })
          ).map((r) => r.winnerId),
        );
        const unreviewed = myWins.find((w) => !reviewedWinIds.has(w.id));
        if (unreviewed) {
          pendingReviewWin = {
            winnerId: unreviewed.id,
            roundNo: unreviewed.roundNo,
            rankLabel: unreviewed.rankLabel,
            prizeName: unreviewed.prizeName,
            drawnAt: unreviewed.drawnAt,
          };
        }
      }
    }

    const drawTs = new Date(cfg.drawAt).getTime();
    const remainingSeconds = Math.max(0, Math.floor((drawTs - Date.now()) / 1000));

    return {
      campaignId,
      roundNo,
      isDrawn: cfg.drawnRoundNos.includes(roundNo),
      drawAt: cfg.drawAt,
      remainingSeconds,
      dailyMaxCapsules: cfg.dailyMaxCapsules,
      dailyOpenCount,
      remainingCapsulesToday: Math.max(0, cfg.dailyMaxCapsules - dailyOpenCount),
      minBonusHoney: cfg.minBonusHoney,
      maxBonusHoney: cfg.maxBonusHoney,
      showTotalTickets: cfg.showTotalTickets,
      entryConditions: cfg.entryConditions,
      prizes: cfg.prizes,
      autoNotifyWinner: cfg.autoNotifyWinner,
      autoSendReward: cfg.autoSendReward,
      reviewBonusHoney: cfg.reviewBonusHoney,
      totalTickets,
      participantCount,
      myTickets,
      estimatedWinRatePct,
      winners: winners.map((w) => ({
        id: w.id,
        roundNo: w.roundNo,
        maskedNickname: w.maskedNickname,
        rankLabel: w.rankLabel,
        prizeName: w.prizeName,
        prizeType: w.prizeType,
        couponStatus: w.couponStatus,
        drawnAt: w.drawnAt,
      })),
      reviews,
      pendingReviewWin,
    };
  }

  private computeWeightedBonusHoney(min: number, max: number): number {
    if (max <= 0) return 0;
    const safeMin = Math.max(0, min);
    const safeMax = Math.max(safeMin, max);
    const span = safeMax - safeMin;
    if (span === 0) return safeMin;

    const roll = Math.random();
    let low = safeMin;
    let high = safeMax;
    if (roll < 0.8) {
      // 80%: 소액 구간
      low = safeMin;
      high = safeMin + Math.floor(span * 0.2);
    } else if (roll < 0.95) {
      // 15%: 보너스 중액 구간
      low = Math.min(safeMax, safeMin + Math.floor(span * 0.21));
      high = Math.max(low, safeMin + Math.floor(span * 0.5));
    } else {
      // 5%: 대박 구간
      low = Math.min(safeMax, safeMin + Math.floor(span * 0.51));
      high = safeMax;
    }
    if (high <= low) return low;
    return low + Math.floor(Math.random() * (high - low + 1));
  }

  async openRaffleCapsule(campaignId: string, userId: string) {
    const campaign = await this.prisma.eventCampaign.findUnique({ where: { id: campaignId } });
    if (!campaign || !campaign.isActive) {
      throw new NotFoundException('진행 중인 이벤트를 찾을 수 없습니다.');
    }
    if (campaign.engineType !== 'RAFFLE_CAPSULE') {
      throw new BadRequestException('주간 추첨·캡슐형 이벤트가 아닙니다.');
    }

    const cfg = this.parseRaffleConfig(campaign.configJson);
    const roundNo = cfg.currentRoundNo;
    const todayKst = this.getTodayKstStr();

    const existing = await this.prisma.eventRaffleEntry.findUnique({
      where: { campaignId_roundNo_userId: { campaignId, roundNo, userId } },
    });

    const currentDaily = existing && existing.lastOpenDate === todayKst ? Number(existing.dailyOpenCount || 0) : 0;
    if (currentDaily >= cfg.dailyMaxCapsules) {
      throw new BadRequestException(`오늘의 캡슐 오픈 횟수(${cfg.dailyMaxCapsules}회)를 모두 사용했습니다.`);
    }

    let bonusHoney = this.computeWeightedBonusHoney(cfg.minBonusHoney, cfg.maxBonusHoney);
    let budgetCapped = false;

    const monthlyLimit = Number(campaign.monthlyBudgetLimit || 0);
    if (monthlyLimit > 0 && bonusHoney > 0) {
      const [allEntries, allWinners] = await Promise.all([
        this.prisma.eventRaffleEntry.findMany({
          where: { campaignId },
          select: { bonusHoneyTotal: true },
        }),
        this.prisma.eventRaffleWinner.findMany({
          where: { campaignId },
          select: { honeyAmount: true, prizeName: true },
        }),
      ]);
      const spentBonus = allEntries.reduce((s, e) => s + Number(e.bonusHoneyTotal || 0), 0);
      const prizeUnitCostMap = new Map(cfg.prizes.map((p) => [p.prizeName, Number(p.unitCost || 0)]));
      const spentWinners = allWinners.reduce(
        (s, w) => s + (Number(w.honeyAmount || 0) || prizeUnitCostMap.get(w.prizeName) || 0),
        0,
      );
      if (spentBonus + spentWinners + bonusHoney > monthlyLimit) {
        bonusHoney = 0;
        budgetCapped = true;
      }
    }

    if (bonusHoney > 0) {
      await this.honeyWallet.awardFreeHoney({
        userId,
        amount: bonusHoney,
        source: 'EVENT_RAFFLE_CAPSULE',
        kind: 'EVENT_CAMPAIGN_REWARD',
        referenceId: `${campaignId}:r${roundNo}:${Date.now()}`,
        idempotencyKey: `raffle-capsule:${campaignId}:${roundNo}:${userId}:${todayKst}:${currentDaily + 1}`,
        memo: `${campaign.title} 캡슐 오픈 보너스`,
      });
    }

    await this.prisma.eventRaffleEntry.upsert({
      where: { campaignId_roundNo_userId: { campaignId, roundNo, userId } },
      update: {
        ticketCount: (existing?.ticketCount || 0) + 1,
        bonusHoneyTotal: (existing?.bonusHoneyTotal || 0) + bonusHoney,
        dailyOpenCount: currentDaily + 1,
        lastOpenDate: todayKst,
      },
      create: {
        campaignId,
        roundNo,
        userId,
        ticketCount: 1,
        bonusHoneyTotal: bonusHoney,
        dailyOpenCount: 1,
        lastOpenDate: todayKst,
      },
    });

    const status = await this.getRaffleStatus(campaignId, userId);
    return {
      ok: true,
      ticketGained: 1,
      bonusHoney,
      budgetCapped,
      status,
    };
  }

  async executeRaffleDraw(campaignId: string, manual = false, dryRun = false) {
    const campaign = await this.prisma.eventCampaign.findUnique({ where: { id: campaignId } });
    if (!campaign || campaign.engineType !== 'RAFFLE_CAPSULE') {
      throw new NotFoundException('추첨 이벤트를 찾을 수 없습니다.');
    }

    const rawCfg = (campaign.configJson && typeof campaign.configJson === 'object' ? campaign.configJson : {}) as Record<string, any>;
    const cfg = this.parseRaffleConfig(rawCfg);
    const roundNo = cfg.currentRoundNo;

    if (!dryRun && cfg.drawnRoundNos.includes(roundNo)) {
      if (manual) throw new BadRequestException(`${roundNo}회차 추첨이 이미 완료되었습니다.`);
      return { ok: true, skipped: true, roundNo, winnersCount: 0, winners: [] };
    }

    const entries = await this.prisma.eventRaffleEntry.findMany({
      where: { campaignId, roundNo, ticketCount: { gt: 0 } },
    });

    if (dryRun) {
      const dummyNames = ['김*수', '이*희', '박*준', '최*영', '정*민', '강*호', '조*아', '윤*서', '장*우', '임*진', '한*별', '오*석', '서*연', '신*훈', '권*지', '황*빈', '안*현', '송*율', '전*람', '홍*동'];
      const pool: Array<{ userId: string; maskedNickname: string; weight: number }> =
        entries.length > 0
          ? entries.map((e, idx) => ({
              userId: e.userId,
              maskedNickname: dummyNames[idx % dummyNames.length],
              weight: Math.max(1, e.ticketCount),
            }))
          : dummyNames.map((name, idx) => ({
              userId: `dryrun-user-${idx + 1}`,
              maskedNickname: name,
              weight: 1 + (idx % 4),
            }));

      const virtualWinners: any[] = [];
      for (const prize of cfg.prizes) {
        for (let i = 0; i < prize.winnerCount; i++) {
          if (pool.length === 0) break;
          const totalWeight = pool.reduce((s, p) => s + p.weight, 0);
          let r = Math.random() * totalWeight;
          let pickedIdx = 0;
          for (let idx = 0; idx < pool.length; idx++) {
            r -= pool[idx].weight;
            if (r <= 0) {
              pickedIdx = idx;
              break;
            }
          }
          const [picked] = pool.splice(pickedIdx, 1);
          virtualWinners.push({
            id: `dryrun-${prize.rankLabel}-${i}`,
            roundNo,
            maskedNickname: picked.maskedNickname,
            rankLabel: prize.rankLabel,
            prizeName: prize.prizeName,
            prizeType: prize.prizeType,
            couponStatus: cfg.autoSendReward ? 'DRY_RUN_READY' : 'PENDING',
          });
        }
      }

      return {
        ok: true,
        dryRun: true,
        roundNo,
        sourcePoolSize: entries.length > 0 ? entries.length : dummyNames.length,
        winnersCount: virtualWinners.length,
        winners: virtualWinners,
      };
    }

    if (entries.length === 0) {
      if (manual) throw new BadRequestException('추첨할 응모 티켓이 아직 없습니다.');
      return { ok: true, skipped: true, roundNo, winnersCount: 0, winners: [] };
    }

    // 티켓 수 비례 가중치 중복 없는 선발
    const pool = entries.map((e) => ({ userId: e.userId, weight: Math.max(1, e.ticketCount) }));
    const createdWinners: any[] = [];

    for (const prize of cfg.prizes) {
      for (let i = 0; i < prize.winnerCount; i++) {
        if (pool.length === 0) break;
        const totalWeight = pool.reduce((s, p) => s + p.weight, 0);
        let r = Math.random() * totalWeight;
        let pickedIdx = 0;
        for (let idx = 0; idx < pool.length; idx++) {
          r -= pool[idx].weight;
          if (r <= 0) {
            pickedIdx = idx;
            break;
          }
        }
        const [picked] = pool.splice(pickedIdx, 1);
        const user = await this.prisma.user.findUnique({
          where: { id: picked.userId },
          select: { id: true, nickname: true, displayName: true },
        });
        const maskedNickname = this.maskNickname(user?.nickname || user?.displayName);

        let couponStatus: 'PENDING' | 'SENT' | 'FAILED' = 'PENDING';
        let orderId: string | null = null;

        if (cfg.autoSendReward) {
          if (prize.prizeType === 'POINT') {
            const pts = Math.max(1, prize.honeyAmount || 500);
            await this.honeyWallet.awardFreeHoney({
              userId: picked.userId,
              amount: pts,
              source: 'EVENT_RAFFLE_WIN',
              kind: 'EVENT_CAMPAIGN_REWARD',
              referenceId: `${campaignId}:r${roundNo}:${picked.userId}`,
              idempotencyKey: `raffle-win:${campaignId}:${roundNo}:${picked.userId}`,
              memo: `${campaign.title} ${prize.rankLabel} 당첨 (${prize.prizeName})`,
            });
            couponStatus = 'SENT';
          } else if (prize.prizeType === 'GIFTISHOW') {
            try {
              const gProd = prize.goodsCode
                ? await this.prisma.giftishowProduct.findUnique({ where: { goodsCode: prize.goodsCode } })
                : await this.prisma.giftishowProduct.findFirst({ where: { isVisible: true } });
              const trId = `RAFFLE_${Date.now()}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
              const pinNo = `${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`;
              const order = await this.prisma.giftishowOrder.create({
                data: {
                  userId: picked.userId,
                  goodsCode: gProd?.goodsCode || prize.goodsCode || 'RAFFLE_COUPON',
                  goodsName: gProd?.goodsName || prize.prizeName,
                  brandName: gProd?.brandName || 'MOCCO',
                  phoneNumber: '01000000000',
                  honeySpent: 0,
                  trId,
                  pinNo,
                  couponImageUrl: gProd?.imageUrl || null,
                  status: 'ISSUED',
                  agreedNonRefund: true,
                  expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                },
              });
              orderId = order.id;
              couponStatus = 'SENT';
            } catch (err: any) {
              this.logger.warn(`Raffle giftishow auto-send notice: ${err?.message || err}`);
              couponStatus = 'FAILED';
            }
          }
        }

        const winRow = await this.prisma.eventRaffleWinner.create({
          data: {
            campaignId,
            roundNo,
            userId: picked.userId,
            maskedNickname,
            rankLabel: prize.rankLabel,
            prizeName: prize.prizeName,
            prizeType: prize.prizeType,
            goodsCode: prize.goodsCode || null,
            honeyAmount: prize.honeyAmount || 0,
            couponStatus,
            orderId,
          },
        });
        createdWinners.push(winRow);
      }
    }

    const nextDrawn = Array.from(new Set([...cfg.drawnRoundNos, roundNo]));
    await this.prisma.eventCampaign.update({
      where: { id: campaignId },
      data: {
        configJson: {
          ...rawCfg,
          drawnRoundNos: nextDrawn,
        } as any,
      },
    });

    if (cfg.autoNotifyWinner && createdWinners.length > 0) {
      try {
        const contentService = this.moduleRef.get(ContentService, { strict: false });
        if (contentService && typeof contentService.createAnnouncement === 'function') {
          const summaryLines = createdWinners
            .slice(0, 15)
            .map((w) => `- ${w.rankLabel} (${w.prizeName}): ${w.maskedNickname}님`)
            .join('\n');
          contentService.createAnnouncement({
            title: `[당첨자 발표] ${campaign.title} ${roundNo}회차 결과 안내`,
            content: `총 ${createdWinners.length}명의 당첨자가 선정되었습니다.\n\n${summaryLines}\n\n당첨자분들은 이벤트 페이지에서 당첨 인증 후기를 작성하시면 추가 보너스 꿀떡이 지급됩니다.`,
            isActive: true,
          });
        }
      } catch (err: any) {
        this.logger.warn(`Raffle winner announcement notice: ${err?.message || err}`);
      }
    }

    return {
      ok: true,
      roundNo,
      winnersCount: createdWinners.length,
      winners: createdWinners,
    };
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async handleScheduledRaffleDraws() {
    try {
      const now = new Date();
      const campaigns = await this.prisma.eventCampaign.findMany({
        where: {
          engineType: 'RAFFLE_CAPSULE',
          isActive: true,
          startAt: { lte: now },
          endAt: { gte: now },
        },
      });
      for (const c of campaigns) {
        const cfg = this.parseRaffleConfig(c.configJson);
        if (!cfg.autoNotifyWinner && !cfg.autoSendReward) continue;
        if (cfg.drawnRoundNos.includes(cfg.currentRoundNo)) continue;
        const drawTs = new Date(cfg.drawAt).getTime();
        if (Number.isFinite(drawTs) && drawTs <= now.getTime()) {
          await this.executeRaffleDraw(c.id, false).catch((err) => {
            this.logger.warn(`Scheduled raffle draw failed (${c.id}): ${err?.message || err}`);
          });
        }
      }
    } catch {
      // ignore scheduler noise
    }
  }

  async createRaffleReview(
    campaignId: string,
    userId: string,
    body: { rating?: number; content: string; imageUrl?: string },
  ) {
    const campaign = await this.prisma.eventCampaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException('이벤트를 찾을 수 없습니다.');

    const content = maskBadWords(String(body?.content || '').trim());
    if (content.length < 5) {
      throw new BadRequestException('당첨 인증 후기는 최소 5자 이상 작성해주세요.');
    }

    const myWins = await this.prisma.eventRaffleWinner.findMany({
      where: { campaignId, userId },
      orderBy: { drawnAt: 'desc' },
    });
    if (myWins.length === 0) {
      throw new BadRequestException('해당 이벤트의 당첨자만 인증 후기를 작성할 수 있습니다.');
    }

    const reviewed = await this.prisma.eventRaffleReview.findMany({
      where: { campaignId, userId },
      select: { winnerId: true },
    });
    const reviewedSet = new Set(reviewed.map((r) => r.winnerId));
    const targetWin = myWins.find((w) => !reviewedSet.has(w.id));
    if (!targetWin) {
      throw new BadRequestException('이미 당첨 인증 후기를 작성하셨습니다.');
    }

    const review = await this.prisma.eventRaffleReview.create({
      data: {
        winnerId: targetWin.id,
        campaignId,
        userId,
        rating: Math.max(1, Math.min(5, Number(body?.rating || 5))),
        content,
        imageUrl: this.sanitizeImageUrl(body?.imageUrl),
      },
    });

    const cfg = this.parseRaffleConfig(campaign.configJson);
    let bonusHoney = 0;
    if (cfg.reviewBonusHoney > 0) {
      bonusHoney = cfg.reviewBonusHoney;
      await this.honeyWallet.awardFreeHoney({
        userId,
        amount: bonusHoney,
        source: 'EVENT_RAFFLE_REVIEW',
        kind: 'EVENT_CAMPAIGN_REWARD',
        referenceId: review.id,
        idempotencyKey: `raffle-review:${review.id}`,
        memo: `${campaign.title} 당첨 인증 후기 보너스`,
      });
    }

    return { ok: true, review, bonusHoney };
  }

  async toggleRaffleReviewHidden(reviewId: string, isHidden: boolean) {
    const existing = await this.prisma.eventRaffleReview.findUnique({ where: { id: reviewId } });
    if (!existing) throw new NotFoundException('후기를 찾을 수 없습니다.');
    const updated = await this.prisma.eventRaffleReview.update({
      where: { id: reviewId },
      data: { isHidden: Boolean(isHidden) },
    });
    return { ok: true, review: updated };
  }

  // =========================================================================
  // 어드민 원클릭 이벤트 동작 시뮬레이터 (테스트)
  // =========================================================================
  async simulateCampaign(
    campaignId: string,
    body: { action?: string; count?: number; productId?: string },
  ) {
    const campaign = await this.prisma.eventCampaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException('이벤트를 찾을 수 없습니다.');

    if (campaign.engineType === 'WELCOME_SPIN') {
      const count = Math.max(1, Math.min(20, Number(body?.count || 10)));
      const cfg = this.parseCampaignConfig(campaign);
      const slots = cfg.rouletteSlots;
      if (slots.length === 0) {
        throw new BadRequestException('설정된 룰렛 슬롯이 없습니다.');
      }

      const hitMap = new Map<number, number>();
      const runs: Array<{ spinNo: number; wonSlotIndex: number; label: string; slotType: string; valuePercent: number; valuePoint: number }> = [];

      for (let i = 0; i < count; i++) {
        let wonSlotIndex = 0;
        if (cfg.rouletteMode === 'SEQUENCE' && cfg.rouletteSequence.length > 0) {
          const seqIdx = cfg.rouletteSequence[i % cfg.rouletteSequence.length];
          wonSlotIndex = slots[seqIdx] ? seqIdx : 0;
        } else {
          const totalProb = slots.reduce((s, sl) => s + Math.max(0, Number(sl.probability || 0)), 0);
          if (totalProb > 0) {
            let r = Math.random() * totalProb;
            for (let idx = 0; idx < slots.length; idx++) {
              r -= Math.max(0, Number(slots[idx].probability || 0));
              if (r <= 0) {
                wonSlotIndex = idx;
                break;
              }
            }
          } else {
            wonSlotIndex = Math.floor(Math.random() * slots.length);
          }
        }
        const won = slots[wonSlotIndex];
        hitMap.set(wonSlotIndex, (hitMap.get(wonSlotIndex) || 0) + 1);
        runs.push({
          spinNo: i + 1,
          wonSlotIndex,
          label: won.label,
          slotType: won.slotType,
          valuePercent: won.valuePercent,
          valuePoint: won.valuePoint,
        });
      }

      const distribution = slots.map((sl, idx) => {
        const hitCount = hitMap.get(idx) || 0;
        return {
          index: idx,
          label: sl.label,
          slotType: sl.slotType,
          valuePercent: sl.valuePercent,
          valuePoint: sl.valuePoint,
          configuredProb: sl.probability,
          hitCount,
          actualRatePct: Number(((hitCount / count) * 100).toFixed(1)),
        };
      });

      return {
        ok: true,
        engineType: 'WELCOME_SPIN',
        action: 'SIMULATE_SPINS',
        rouletteMode: cfg.rouletteMode,
        count,
        sampleResult: runs[0],
        distribution,
        runs,
      };
    }

    if (campaign.engineType === 'PARTY_GROUP_BUY') {
      const rawCfg = (campaign.configJson && typeof campaign.configJson === 'object' ? campaign.configJson : {}) as Record<string, any>;
      const requiredInvites = Math.max(1, Math.min(10, Number(rawCfg.requiredInvites ?? rawCfg.inviteRequiredCount ?? 2)));
      const specialPrice = Math.max(0, Number(rawCfg.specialPrice ?? rawCfg.dealPriceKrw ?? 100));
      const requireAdView = Boolean(rawCfg.requireAdView ?? rawCfg.requireAdWatch);
      const selectedIds = Array.isArray(rawCfg.selectedProductIds) ? rawCfg.selectedProductIds : [];
      const catalog = await this.getParty100Catalog(selectedIds);
      const targetProd =
        (body?.productId ? catalog.find((p) => p.id === body.productId) : null) || catalog[0] || null;

      if (!targetProd) {
        throw new BadRequestException('테스트할 100원 공구 상품이 연결되어 있지 않습니다.');
      }

      const subsidyAmount = Math.max(0, Number(targetProd.originalPrice || 0) - specialPrice);
      const expectedVendorOrderStatus = targetProd.vendorCode ? 'PENDING_VENDOR_ORDER' : 'NONE';

      return {
        ok: true,
        dryRun: true,
        engineType: 'PARTY_GROUP_BUY',
        action: 'SIMULATE_ROUND',
        verified: true,
        product: {
          id: targetProd.id,
          title: targetProd.title,
          originalPrice: targetProd.originalPrice,
          specialPrice,
          sourceModel: targetProd.sourceModel,
          vendorCode: targetProd.vendorCode || null,
        },
        roundSnapshot: {
          requiredInvites,
          invitedCount: requiredInvites,
          adVerified: true,
          requireAdView,
          subsidyAmount,
          expectedVendorOrderStatus,
          status: 'READY_TO_CLAIM',
          canClaimOrder: true,
        },
      };
    }

    if (campaign.engineType === 'RAFFLE_CAPSULE') {
      const count = Math.max(1, Math.min(10, Number(body?.count || 5)));
      const cfg = this.parseRaffleConfig(campaign.configJson);
      const roundNo = cfg.currentRoundNo;
      const entries = await this.prisma.eventRaffleEntry.findMany({
        where: { campaignId, roundNo },
      });
      const existingTotalTickets = entries.reduce((s, e) => s + Number(e.ticketCount || 0), 0);
      const existingSpentBonus = entries.reduce((s, e) => s + Number(e.bonusHoneyTotal || 0), 0);
      const participantCount = entries.filter((e) => e.ticketCount > 0).length;
      const monthlyLimit = Number(campaign.monthlyBudgetLimit || 0);

      const allowedOpens = Math.min(count, cfg.dailyMaxCapsules);
      const blockedByDailyLimit = Math.max(0, count - allowedOpens);
      const results: Array<{ openNo: number; ticketGained: number; bonusHoney: number }> = [];
      let simulatedBonusHoney = 0;
      let budgetCapped = false;

      for (let i = 0; i < allowedOpens; i++) {
        let bonusHoney = this.computeWeightedBonusHoney(cfg.minBonusHoney, cfg.maxBonusHoney);
        if (monthlyLimit > 0 && existingSpentBonus + simulatedBonusHoney + bonusHoney > monthlyLimit) {
          bonusHoney = 0;
          budgetCapped = true;
        }
        simulatedBonusHoney += bonusHoney;
        results.push({ openNo: i + 1, ticketGained: 1, bonusHoney });
      }

      const projectedTotalTickets = existingTotalTickets + allowedOpens;
      const totalWinners = cfg.prizes.reduce((s, p) => s + p.winnerCount, 0);
      const projectedWinRatePct =
        projectedTotalTickets > 0
          ? Math.min(
              100,
              Number(
                ((1 - Math.pow(1 - allowedOpens / projectedTotalTickets, Math.min(totalWinners, participantCount + 1))) * 100).toFixed(1),
              ),
            )
          : 0;

      return {
        ok: true,
        dryRun: true,
        engineType: 'RAFFLE_CAPSULE',
        action: 'SIMULATE_CAPSULE',
        requestedCount: count,
        dailyMaxCapsules: cfg.dailyMaxCapsules,
        allowedOpens,
        simulatedGainedTickets: allowedOpens,
        blockedByDailyLimit,
        simulatedBonusHoney,
        totalBonusHoney: simulatedBonusHoney,
        budgetCapped,
        existingTotalTickets,
        projectedTotalTickets,
        projectedWinRatePct,
        results,
      };
    }

    return {
      ok: true,
      engineType: campaign.engineType,
      action: body?.action || 'PREVIEW',
      message: '배너형 이벤트는 고객 웹 미리보기에서 바로 확인할 수 있습니다.',
    };
  }
}
