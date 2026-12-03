import { Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { PrismaService } from 'nestjs-prisma';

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

  constructor(private readonly prisma: PrismaService) {}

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
            bannerImageUrl:
              'https://images.unsplash.com/photo-1556742049-0a67e557224f?w=1200',
            themeColor: '#FF3B6B',
            engineType: 'WELCOME_SPIN',
            configJson: {
              rewardHoney: 1000,
              targetHoney: 2000,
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
            bannerImageUrl:
              'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=1200',
            themeColor: '#FF3B6B',
            engineType: 'PARTY_GROUP_BUY',
            configJson: {
              inviteRequiredCount: 2,
              dealPriceKrw: 100,
              linkedProductId: '',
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
            bannerImageUrl:
              'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=1200',
            themeColor: '#0F172A',
            engineType: 'RAFFLE_CAPSULE',
            configJson: {
              prizeName: '교촌치킨 허니콤보 + 콜라 1.25L',
              winnerCount: 3,
              bonusMin: 5,
              bonusMax: 50,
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
    return this.prisma.eventCampaign.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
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
}
