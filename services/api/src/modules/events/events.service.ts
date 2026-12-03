import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { PrismaService } from 'nestjs-prisma';
import { HoneyWalletService } from '../honey-wallet/honey-wallet.service';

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
          Boolean(existing?.spinDone),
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
    };
  }

  private computeProgressPct(
    cfg: ReturnType<EventsService['parseCampaignConfig']>,
    spinDone: boolean,
    adViewsCount: number,
    inviteCount: number,
  ) {
    let pct = 0;
    if (cfg.enableSpin && spinDone) pct += cfg.spinPercent;
    if (cfg.enableAdMission && cfg.requiredAds > 0) {
      pct += Math.min(adViewsCount, cfg.requiredAds) * cfg.adPercentPerView;
    }
    if (cfg.enableInviteMission && cfg.requiredInvites > 0) {
      pct += Math.min(inviteCount, cfg.requiredInvites) * cfg.invitePercentPerUser;
    }
    return Math.min(100, Math.max(0, Math.round(pct)));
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

    const spinDone = Boolean(row?.spinDone);
    const adViewsCount = Number(row?.adViewsCount ?? 0);
    const inviteCount = Math.max(Number(row?.inviteCount ?? 0), actualInvites);
    const progressPct = this.computeProgressPct(cfg, spinDone, adViewsCount, inviteCount);
    const claimedAt = row?.claimedAt ?? null;

    return {
      campaignId,
      progressPct,
      spinDone,
      adViewsCount,
      inviteCount,
      claimedAt,
      rewardedText: row?.rewardedText ?? null,
      canClaim: progressPct >= 100 && !claimedAt,
      ...cfg,
    };
  }

  async executeSpin(campaignId: string, userId: string) {
    const campaign = await this.prisma.eventCampaign.findUnique({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException('이벤트 캠페인을 찾을 수 없습니다.');
    const cfg = this.parseCampaignConfig(campaign);
    if (!cfg.enableSpin) {
      throw new BadRequestException('이 이벤트는 룰렛 스핀 단계가 비활성화되어 있습니다.');
    }

    const existing = await this.prisma.eventCampaignProgress.findUnique({
      where: { campaignId_userId: { campaignId, userId } },
    });
    if (existing?.spinDone) {
      const progress = await this.getCampaignProgress(campaignId, userId);
      return {
        ok: true,
        alreadyDone: true,
        addedPercent: 0,
        message: '이미 룰렛 스핀을 완료했습니다.',
        progress,
      };
    }

    const actualInvites = await this.prisma.user.count({
      where: { referredByUserId: userId, ciVerifiedAt: { not: null } },
    });
    const adViewsCount = Number(existing?.adViewsCount ?? 0);
    const inviteCount = Math.max(Number(existing?.inviteCount ?? 0), actualInvites);
    const progressPct = this.computeProgressPct(cfg, true, adViewsCount, inviteCount);

    await this.prisma.eventCampaignProgress.upsert({
      where: { campaignId_userId: { campaignId, userId } },
      update: { spinDone: true, spinPct: cfg.spinPercent, inviteCount, progressPct },
      create: {
        campaignId,
        userId,
        spinDone: true,
        spinPct: cfg.spinPercent,
        adViewsCount: 0,
        inviteCount,
        progressPct,
      },
    });

    const progress = await this.getCampaignProgress(campaignId, userId);
    return {
      ok: true,
      alreadyDone: false,
      addedPercent: cfg.spinPercent,
      message: `+${cfg.spinPercent}% 게이지가 채워졌습니다!`,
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
      const progress = await this.getCampaignProgress(campaignId, userId);
      return {
        ok: true,
        alreadyCompleted: true,
        addedPercent: 0,
        message: '광고 시청 미션을 이미 완료했습니다.',
        progress,
      };
    }

    const nextAds = currentAds + 1;
    const actualInvites = await this.prisma.user.count({
      where: { referredByUserId: userId, ciVerifiedAt: { not: null } },
    });
    const inviteCount = Math.max(Number(existing?.inviteCount ?? 0), actualInvites);
    const progressPct = this.computeProgressPct(cfg, Boolean(existing?.spinDone), nextAds, inviteCount);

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
