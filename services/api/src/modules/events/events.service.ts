import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { PrismaService } from 'nestjs-prisma';
import { HoneyWalletService } from '../honey-wallet/honey-wallet.service';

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

  constructor(
    private readonly prisma: PrismaService,
    private readonly honeyWallet: HoneyWalletService,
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
    const now = new Date();
    return this.prisma.eventCampaign.findMany({
      where: {
        isActive: true,
        startAt: { lte: now },
        endAt: { gte: now },
        ...(homeOnly ? { showOnHomeBanner: true } : {}),
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async listEnded() {
    const now = new Date();
    return this.prisma.eventCampaign.findMany({
      where: {
        OR: [{ endAt: { lt: now } }, { isActive: false }],
      },
      orderBy: [{ endAt: 'desc' }, { updatedAt: 'desc' }],
      take: 30,
    });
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
    const [campaigns, progressRows] = await Promise.all([
      this.prisma.eventCampaign.findMany({
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      }),
      this.prisma.eventCampaignProgress.findMany({
        select: { campaignId: true, progressPct: true, claimedAt: true },
      }),
    ]);

    const statsMap = new Map<string, { participantCount: number; completedCount: number }>();
    for (const row of progressRows) {
      const cur = statsMap.get(row.campaignId) ?? { participantCount: 0, completedCount: 0 };
      cur.participantCount += 1;
      if (row.claimedAt || row.progressPct >= 100) {
        cur.completedCount += 1;
      }
      statsMap.set(row.campaignId, cur);
    }

    return campaigns.map((c) => {
      const st = statsMap.get(c.id) ?? { participantCount: 0, completedCount: 0 };
      const cfg = this.parseCampaignConfig(c);
      const unitValue = cfg.rewardType === 'POINT' ? cfg.rewardHoney : Number((c.configJson as any)?.dealPriceKrw ?? 0);
      const spentBudget = st.completedCount * unitValue;
      return {
        ...c,
        participantCount: st.participantCount,
        completedCount: st.completedCount,
        spentBudget,
      };
    });
  }

  async syncInviterEventProgress(inviterId: string) {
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
    const existing = await this.prisma.eventCampaign.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('이벤트 캠페인을 찾을 수 없습니다.');
    await this.prisma.eventCampaign.delete({ where: { id } });
    return { ok: true, id };
  }

  async resetProgress(campaignId?: string) {
    if (campaignId) {
      const existing = await this.prisma.eventCampaign.findUnique({ where: { id: campaignId } });
      if (!existing) throw new NotFoundException('이벤트 캠페인을 찾을 수 없습니다.');
      const [progDel, logDel] = await Promise.all([
        this.prisma.eventCampaignProgress.deleteMany({ where: { campaignId } }),
        this.prisma.rewardEventLog.deleteMany({
          where: {
            OR: [
              { eventType: { startsWith: `EVENT_AD_SPIN:${campaignId}` } },
              { eventType: { startsWith: `EVENT_ROULETTE_WIN:${campaignId}` } },
            ],
          },
        }),
      ]);
      return {
        ok: true,
        deletedProgress: progDel.count,
        deletedLogs: logDel.count,
        message: `'${existing.title}' 참여·소진 현황이 초기화되었습니다.`,
      };
    }

    const [progDel, logDel] = await Promise.all([
      this.prisma.eventCampaignProgress.deleteMany({}),
      this.prisma.rewardEventLog.deleteMany({
        where: { eventType: { startsWith: 'EVENT_' } },
      }),
    ]);
    return {
      ok: true,
      deletedProgress: progDel.count,
      deletedLogs: logDel.count,
      message: '전체 이벤트 참여·소진 현황이 초기화되었습니다.',
    };
  }

  async duplicate(id: string, overrides?: { title?: string; startAt?: string; endAt?: string }) {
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
}
