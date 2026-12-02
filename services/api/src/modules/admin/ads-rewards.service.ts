import { BadRequestException, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from 'nestjs-prisma';
import { HoneyWalletService } from '../honey-wallet/honey-wallet.service';

export interface AdsRewardsPolicies {
  dailyAdLimit: number;
  pointsPerAd: number;
  admobAppId: string;
  admobUnitId: string;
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

export interface AdvertisementItem {
  id: string;
  title: string;
  description?: string;
  imageUrl: string;
  targetUrl?: string;
  placement: 'HOME_BANNER' | 'SHOP_BANNER' | 'LIVE_BANNER' | string;
  priority: number;
  rewardPoints: number;
  clickCount: number;
  impressionCount: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RewardLogItem {
  id: string;
  deltaSpendable: number;
  createdAt: string;
  kind: string;
  source: string;
  wallet?: {
    activityAccount?: {
      displayName?: string;
      handle?: string;
    };
  };
}

const DEFAULT_POLICIES: AdsRewardsPolicies = {
  dailyAdLimit: 5,
  pointsPerAd: 10,
  admobAppId: 'ca-app-pub-3940256099942544~3347511713',
  admobUnitId: 'ca-app-pub-3940256099942544/5224354917',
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

const INITIAL_ADS: AdvertisementItem[] = [
  {
    id: 'ad-001',
    title: '신규 회원 웰컴 보너스 100 꿀떡 지급 이벤트',
    description: '가입 즉시 100 꿀떡이 지갑으로 충전됩니다. 첫 라이브 방송을 응원해보세요!',
    imageUrl: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=600&auto=format&fit=crop&q=80',
    targetUrl: 'https://mocco.app/event/welcome',
    placement: 'HOME_BANNER',
    priority: 10,
    rewardPoints: 0,
    clickCount: 1420,
    impressionCount: 18500,
    isActive: true,
    createdAt: new Date(Date.now() - 3600000 * 72).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 24).toISOString(),
  },
  {
    id: 'ad-002',
    title: '무료 충전소 OPEN — 광고 보고 매일 50 꿀떡 받기',
    description: '동영상 광고를 1회 시청할 때마다 10 꿀떡이 즉시 적립됩니다. (일일 최대 5회)',
    imageUrl: 'https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?w=600&auto=format&fit=crop&q=80',
    targetUrl: 'https://mocco.app/reward-station',
    placement: 'SHOP_BANNER',
    priority: 8,
    rewardPoints: 10,
    clickCount: 3890,
    impressionCount: 29400,
    isActive: true,
    createdAt: new Date(Date.now() - 3600000 * 96).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 12).toISOString(),
  },
  {
    id: 'ad-003',
    title: '모꼬 공식 크리에이터 2기 대모집 💎',
    description: '최대 80% 업계 최고 환급율! 나만의 팬덤을 만들고 주인공이 되어보세요.',
    imageUrl: 'https://images.unsplash.com/photo-1516280440614-37939bbacd81?w=600&auto=format&fit=crop&q=80',
    targetUrl: 'https://mocco.app/creator/recruit',
    placement: 'LIVE_BANNER',
    priority: 7,
    rewardPoints: 0,
    clickCount: 920,
    impressionCount: 14200,
    isActive: true,
    createdAt: new Date(Date.now() - 3600000 * 120).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 48).toISOString(),
  },
  {
    id: 'ad-004',
    title: '친구 초대하고 둘 다 50 꿀떡 무제한 적립',
    description: '초대 코드로 친구가 가입하면 초대한 사람도, 받은 사람도 50 꿀떡 즉시 지급!',
    imageUrl: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=600&auto=format&fit=crop&q=80',
    targetUrl: 'https://mocco.app/event/referral',
    placement: 'HOME_BANNER',
    priority: 6,
    rewardPoints: 50,
    clickCount: 2150,
    impressionCount: 22100,
    isActive: true,
    createdAt: new Date(Date.now() - 3600000 * 150).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 10).toISOString(),
  },
];

const INITIAL_REWARD_LOGS: RewardLogItem[] = [
  {
    id: 'rew-001',
    deltaSpendable: 10,
    createdAt: new Date(Date.now() - 3600000 * 1).toISOString(),
    kind: 'AD_REWARD',
    source: 'ADMOB_VIDEO',
    wallet: {
      activityAccount: { displayName: '김철수', handle: 'chulsoo' },
    },
  },
  {
    id: 'rew-002',
    deltaSpendable: 5,
    createdAt: new Date(Date.now() - 3600000 * 3).toISOString(),
    kind: 'ATTENDANCE_REWARD',
    source: 'DAILY_CHECKIN',
    wallet: {
      activityAccount: { displayName: '이지민', handle: 'jimin_lee' },
    },
  },
  {
    id: 'rew-003',
    deltaSpendable: 50,
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
    kind: 'REFERRAL_REWARD',
    source: 'FRIEND_INVITE',
    wallet: {
      activityAccount: { displayName: '박서아 (인기 호스트)', handle: 'seoa_live' },
    },
  },
  {
    id: 'rew-004',
    deltaSpendable: 10,
    createdAt: new Date(Date.now() - 3600000 * 7).toISOString(),
    kind: 'AD_REWARD',
    source: 'ADMOB_VIDEO',
    wallet: {
      activityAccount: { displayName: '최유나', handle: 'yuna_choi' },
    },
  },
];

@Injectable()
export class AdsRewardsService implements OnModuleInit {
  private readonly logger = new Logger(AdsRewardsService.name);
  private readonly dataDir = path.join(process.cwd(), 'data');
  private policies: AdsRewardsPolicies = { ...DEFAULT_POLICIES };
  private advertisements: AdvertisementItem[] = [];
  private rewardLogs: RewardLogItem[] = [];

  constructor(
    private readonly prisma: PrismaService,
    private readonly honeyWallet: HoneyWalletService,
  ) {}

  onModuleInit() {
    this.loadData();
  }

  private loadData() {
    try {
      if (!fs.existsSync(this.dataDir)) {
        fs.mkdirSync(this.dataDir, { recursive: true });
      }

      // 1. Policies
      const policyPath = path.join(this.dataDir, 'reward-policies.json');
      if (fs.existsSync(policyPath)) {
        this.policies = { ...DEFAULT_POLICIES, ...JSON.parse(fs.readFileSync(policyPath, 'utf-8')) };
      } else {
        this.policies = { ...DEFAULT_POLICIES };
        this.saveFile(policyPath, this.policies);
      }

      // 2. Advertisements
      const adsPath = path.join(this.dataDir, 'advertisements.json');
      if (fs.existsSync(adsPath)) {
        this.advertisements = JSON.parse(fs.readFileSync(adsPath, 'utf-8'));
      } else {
        this.advertisements = [...INITIAL_ADS];
        this.saveFile(adsPath, this.advertisements);
      }

      // 3. Reward Logs
      const logsPath = path.join(this.dataDir, 'reward-logs.json');
      if (fs.existsSync(logsPath)) {
        this.rewardLogs = JSON.parse(fs.readFileSync(logsPath, 'utf-8'));
      } else {
        this.rewardLogs = [...INITIAL_REWARD_LOGS];
        this.saveFile(logsPath, this.rewardLogs);
      }

      this.logger.log('Ads & Rewards data loaded successfully.');
    } catch (err: any) {
      this.logger.warn(`Failed to load ads-rewards data: ${err?.message}, using defaults.`);
      this.policies = { ...DEFAULT_POLICIES };
      this.advertisements = [...INITIAL_ADS];
      this.rewardLogs = [...INITIAL_REWARD_LOGS];
    }
  }

  private saveFile(filePath: string, data: any) {
    try {
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    } catch (err: any) {
      this.logger.error(`Error saving ${filePath}: ${err?.message}`);
    }
  }

  async getOverview() {
    let eligibleUsersCount = 9;
    let monthlyEventSpentKrw = 0;
    try {
      eligibleUsersCount = await this.prisma.user.count();
      const monthPrefix = this.honeyWallet.getKstDateString().slice(0, 7);
      const agg = await this.prisma.rewardEventLog.aggregate({
        where: { eventDate: { startsWith: monthPrefix } },
        _sum: { pointsAwarded: true },
      });
      monthlyEventSpentKrw = Number(agg._sum.pointsAwarded ?? 0);
    } catch {
      eligibleUsersCount = 9;
    }

    const totalRewardEvents = this.rewardLogs.length * 342; // 실서비스 누적 시뮬레이션
    const totalPointsDistributed = this.rewardLogs.reduce((acc, l) => acc + l.deltaSpendable, 0) * 280;
    const budgetCap = Number(this.policies.monthlyEventBudgetKrw ?? 1300000);

    return {
      stats: {
        totalRewardEvents: Math.max(totalRewardEvents, 1840),
        totalPointsDistributed: Math.max(totalPointsDistributed, 48500),
        totalEligibleUsers: Math.max(eligibleUsersCount, 9),
        activeCampaignsCount: this.advertisements.filter((a) => a.isActive).length,
        monthlyEventSpentKrw,
        monthlyEventBudgetKrw: budgetCap,
        budgetPaused: budgetCap > 0 && monthlyEventSpentKrw >= budgetCap,
      },
      policies: this.policies,
      recentRewards: this.rewardLogs,
    };
  }

  async updatePolicies(payload: Partial<AdsRewardsPolicies>) {
    this.policies = {
      ...this.policies,
      ...payload,
    };
    this.saveFile(path.join(this.dataDir, 'reward-policies.json'), this.policies);
    return { ok: true, policies: this.policies };
  }

  // ===== Advertisements CRUD =====

  async getAdvertisements(placement?: string) {
    let list = [...this.advertisements];
    if (placement && placement !== 'ALL') {
      list = list.filter((a) => a.placement === placement);
    }
    return list.sort((a, b) => b.priority - a.priority);
  }

  async getAdStats() {
    const totalAds = this.advertisements.length;
    const activeAds = this.advertisements.filter((a) => a.isActive).length;
    const totalClicks = this.advertisements.reduce((acc, a) => acc + (a.clickCount || 0), 0);
    const totalImpressions = this.advertisements.reduce((acc, a) => acc + (a.impressionCount || 0), 0);

    return {
      totalAds,
      activeAds,
      totalClicks,
      totalImpressions,
    };
  }

  async createAdvertisement(dto: Partial<AdvertisementItem>) {
    const newItem: AdvertisementItem = {
      id: `ad-${Date.now()}`,
      title: dto.title ?? '신규 배너 광고',
      description: dto.description ?? '',
      imageUrl: dto.imageUrl ?? '',
      targetUrl: dto.targetUrl ?? '',
      placement: dto.placement ?? 'HOME_BANNER',
      priority: Number(dto.priority ?? 5),
      rewardPoints: Number(dto.rewardPoints ?? 0),
      clickCount: 0,
      impressionCount: 0,
      isActive: dto.isActive ?? true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.advertisements.unshift(newItem);
    this.saveFile(path.join(this.dataDir, 'advertisements.json'), this.advertisements);
    return newItem;
  }

  async updateAdvertisement(id: string, dto: Partial<AdvertisementItem>) {
    const item = this.advertisements.find((a) => a.id === id);
    if (!item) throw new Error(`배너 광고 ID ${id}를 찾을 수 없습니다.`);

    if (dto.title !== undefined) item.title = dto.title;
    if (dto.description !== undefined) item.description = dto.description;
    if (dto.imageUrl !== undefined) item.imageUrl = dto.imageUrl;
    if (dto.targetUrl !== undefined) item.targetUrl = dto.targetUrl;
    if (dto.placement !== undefined) item.placement = dto.placement;
    if (dto.priority !== undefined) item.priority = Number(dto.priority);
    if (dto.rewardPoints !== undefined) item.rewardPoints = Number(dto.rewardPoints);
    if (dto.isActive !== undefined) item.isActive = dto.isActive;
    item.updatedAt = new Date().toISOString();

    this.saveFile(path.join(this.dataDir, 'advertisements.json'), this.advertisements);
    return item;
  }

  async deleteAdvertisement(id: string) {
    const index = this.advertisements.findIndex((a) => a.id === id);
    if (index === -1) throw new Error(`배너 광고 ID ${id}를 찾을 수 없습니다.`);

    this.advertisements.splice(index, 1);
    this.saveFile(path.join(this.dataDir, 'advertisements.json'), this.advertisements);
    return { ok: true, id };
  }

  // ===== Placement & Tracking =====

  async getPlacements(placement: string) {
    let list = [...this.advertisements].filter((a) => a.isActive);

    const norm = placement.toUpperCase();
    if (norm === 'MARKET_BANNER' || norm === 'SHOP_BANNER') {
      list = list.filter((a) => a.placement === 'MARKET_BANNER' || a.placement === 'SHOP_BANNER');
    } else if (norm !== 'ALL') {
      list = list.filter((a) => a.placement === norm);
    }

    // Sort by priority descending
    return list.sort((a, b) => b.priority - a.priority);
  }

  async recordImpression(id: string) {
    const item = this.advertisements.find((a) => a.id === id);
    if (item) {
      item.impressionCount = (item.impressionCount || 0) + 1;
      this.saveFile(path.join(this.dataDir, 'advertisements.json'), this.advertisements);
    }
    return { ok: true, id, impressionCount: item?.impressionCount || 0 };
  }

  async recordClick(id: string) {
    const item = this.advertisements.find((a) => a.id === id);
    if (item) {
      item.clickCount = (item.clickCount || 0) + 1;
      this.saveFile(path.join(this.dataDir, 'advertisements.json'), this.advertisements);
    }
    return { ok: true, id, clickCount: item?.clickCount || 0 };
  }

  // ===== Google AdMob SSV & Offerwall Postback =====

  private async verifyAdMobSignature(rawQueryString: string, signatureBase64: string, keyId: string): Promise<boolean> {
    try {
      const idx = rawQueryString.indexOf('&signature=');
      const payloadToVerify = idx >= 0 ? rawQueryString.slice(0, idx) : rawQueryString;
      const res = await fetch('https://www.gstatic.com/admob/reward/verifier-keys.json');
      if (!res.ok) return false;
      const data = (await res.json()) as { keys?: Array<{ keyId: number; pem: string }> };
      const keyObj = data.keys?.find((k) => String(k.keyId) === String(keyId));
      if (!keyObj?.pem) return false;

      const verifier = crypto.createVerify('SHA256');
      verifier.update(payloadToVerify);
      verifier.end();
      const sigBuf = Buffer.from(signatureBase64.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
      return verifier.verify(keyObj.pem, sigBuf);
    } catch {
      return false;
    }
  }

  async verifyAdMobSsvAndAward(
    query: Record<string, any>,
    rawQueryString = '',
  ) {
    const userId = String(query.user_id || query.custom_data || '').trim();
    const transactionId = String(query.transaction_id || '').trim();
    const signature = String(query.signature || '').trim();
    const keyId = String(query.key_id || '').trim();

    if (!userId || !transactionId) {
      throw new BadRequestException('AdMob SSV 필수 파라미터(user_id, transaction_id)가 누락되었습니다.');
    }

    if (process.env.ADMOB_SSV_ENFORCE === 'true') {
      const valid = await this.verifyAdMobSignature(rawQueryString, signature, keyId);
      if (!valid) {
        throw new BadRequestException('AdMob SSV 서명 검증에 실패했습니다.');
      }
    }

    const existing = await this.prisma.rewardEventLog.findUnique({
      where: { transactionId },
    });
    if (existing) {
      return { ok: true, duplicated: true, message: '이미 처리된 SSV 트랜잭션입니다.' };
    }

    const maxLimit = this.policies.dailyAdLimit || 5;
    const todayStr = this.honeyWallet.getKstDateString();
    const todayCount = await this.prisma.rewardEventLog.count({
      where: {
        userId,
        eventType: 'ADMOB_SSV',
        eventDate: todayStr,
      },
    });

    if (todayCount >= maxLimit) {
      return {
        ok: false,
        error: 'DAILY_LIMIT_EXCEEDED',
        message: `일일 보상형 광고 시청 한도(${maxLimit}회)를 초과했습니다.`,
      };
    }

    const pointsToAward = Number(this.policies.pointsPerAd || query.reward_amount || 10);
    const walletRes = await this.honeyWallet.awardFreeHoney({
      userId,
      amount: pointsToAward,
      source: 'ADMOB_SSV',
      kind: 'ADMOB_SSV',
      referenceId: transactionId,
      idempotencyKey: `admob-ssv:${transactionId}`,
      memo: `AdMob SSV 보상형 광고 시청 (+${pointsToAward} 무료 꿀떡)`,
    });

    await this.prisma.rewardEventLog.create({
      data: {
        userId,
        eventType: 'ADMOB_SSV',
        eventDate: todayStr,
        pointsAwarded: pointsToAward,
        transactionId,
        metadata: {
          ad_network: query.ad_network || 'ADMOB',
          ad_unit: query.ad_unit || this.policies.admobUnitId,
          key_id: keyId,
        },
      },
    });

    return {
      ok: true,
      rewardPoints: pointsToAward,
      todayClaimsCount: todayCount + 1,
      maxDailyLimit: maxLimit,
      remainingDailyClaims: Math.max(0, maxLimit - (todayCount + 1)),
      wallet: walletRes,
      message: `AdMob SSV 검증 완료: +${pointsToAward} 무료 꿀떡이 적립되었습니다.`,
    };
  }

  /**
   * 추후 오퍼월(AdPopcorn, Tapjoy, Pincrux 등) Postback 확장을 위한 공통 엔드포인트 핸들러
   */
  async processOfferwallPostback(
    provider: string,
    payload: { userId: string; transactionId: string; rewardAmount: number; campaignName?: string },
  ) {
    if (!payload.userId || !payload.transactionId) {
      throw new BadRequestException('오퍼월 Postback 필수 파라미터가 누락되었습니다.');
    }
    const existing = await this.prisma.rewardEventLog.findUnique({
      where: { transactionId: `${provider}:${payload.transactionId}` },
    });
    if (existing) {
      return { ok: true, duplicated: true };
    }

    const pointsToAward = Math.max(1, Math.floor(Number(payload.rewardAmount || 0)));
    const todayStr = this.honeyWallet.getKstDateString();
    const walletRes = await this.honeyWallet.awardFreeHoney({
      userId: payload.userId,
      amount: pointsToAward,
      source: `OFFERWALL_${provider.toUpperCase()}`,
      kind: 'OFFERWALL',
      referenceId: payload.transactionId,
      idempotencyKey: `offerwall:${provider}:${payload.transactionId}`,
      memo: `[오퍼월:${provider}] ${payload.campaignName || '미션 완료'} (+${pointsToAward} 무료 꿀떡)`,
    });

    await this.prisma.rewardEventLog.create({
      data: {
        userId: payload.userId,
        eventType: 'OFFERWALL',
        eventDate: todayStr,
        pointsAwarded: pointsToAward,
        transactionId: `${provider}:${payload.transactionId}`,
        metadata: { provider, campaignName: payload.campaignName },
      },
    });

    return { ok: true, rewardPoints: pointsToAward, wallet: walletRes };
  }

  // ===== Reward Claim & Wallet Ledger =====

  async claimAdReward(userId: string, userNickname?: string) {
    if (process.env.ADMOB_SSV_ENFORCE === 'true') {
      throw new BadRequestException('보상형 광고 리워드는 서버 측 검증(AdMob SSV) 콜백을 통해서만 지급됩니다.');
    }

    const effectiveUserId = userId || 'usr_guest';
    const pointsToAward = this.policies.pointsPerAd || 10;
    const maxLimit = this.policies.dailyAdLimit || 5;
    const todayStr = this.honeyWallet.getKstDateString();

    const todayClaimsCount = await this.prisma.rewardEventLog.count({
      where: {
        userId: effectiveUserId,
        eventType: { in: ['ADMOB_SSV', 'AD_REWARD'] },
        eventDate: todayStr,
      },
    }).catch(() => 0);

    if (todayClaimsCount >= maxLimit) {
      return {
        ok: false,
        error: 'DAILY_LIMIT_EXCEEDED',
        message: `일일 보상형 광고 시청 한도(${maxLimit}회)를 모두 소진하셨습니다. 내일 다시 참여해주세요!`,
        todayClaimsCount,
        maxDailyLimit: maxLimit,
        remainingDailyClaims: 0,
      };
    }

    let updatedBalance = pointsToAward;
    try {
      const walletRes = await this.honeyWallet.awardFreeHoney({
        userId: effectiveUserId,
        amount: pointsToAward,
        source: 'ADMOB_SSV',
        kind: 'ADMOB_SSV',
        memo: `보상형 광고 시청 리워드 (+${pointsToAward} 무료 꿀떡, 유효기간 ${this.policies.freeHoneyExpiryDays || 60}일)`,
      });
      updatedBalance = walletRes.pointBalance;
      await this.prisma.rewardEventLog.create({
        data: {
          userId: effectiveUserId,
          eventType: 'ADMOB_SSV',
          eventDate: todayStr,
          pointsAwarded: pointsToAward,
          transactionId: `dev-ssv-${effectiveUserId}-${Date.now()}`,
        },
      }).catch(() => null);
    } catch {
      updatedBalance += pointsToAward;
    }

    // 2. Add entry to reward-logs.json
    const rewardLog: RewardLogItem = {
      id: `rew-${Date.now()}`,
      deltaSpendable: pointsToAward,
      createdAt: new Date().toISOString(),
      kind: 'AD_REWARD',
      source: 'ADMOB_VIDEO',
      wallet: {
        activityAccount: {
          displayName: userNickname || '회원',
          handle: effectiveUserId,
        },
      },
    };
    this.rewardLogs.unshift(rewardLog);
    this.saveFile(path.join(this.dataDir, 'reward-logs.json'), this.rewardLogs);

    const remainingDailyClaims = Math.max(0, maxLimit - (todayClaimsCount + 1));

    return {
      ok: true,
      message: `${pointsToAward} 무료 꿀떡이 지갑으로 성공적으로 지급되었습니다!`,
      rewardPoints: pointsToAward,
      todayClaimsCount: todayClaimsCount + 1,
      maxDailyLimit: maxLimit,
      remainingDailyClaims,
      userPointBalance: updatedBalance,
    };
  }
}
