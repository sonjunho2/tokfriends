import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from 'nestjs-prisma';
import * as fs from 'fs';
import * as path from 'path';
import { Public } from '../auth/public.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { StoreService } from './store.service';
import { SettlementService } from '../admin/settlement.service';
import { HoneyWalletService } from '../honey-wallet/honey-wallet.service';
import { OfferwallService } from '../honey-wallet/offerwall.service';
import { EventsService } from '../events/events.service';

@ApiTags('store')
@Controller()
export class StoreController {
  private purchasesStore: any[] = [
    {
      id: 'ord-mock-1',
      productId: 'point-2',
      productName: '5,000 꿀떡 충전 (인기)',
      points: 5000,
      amount: 5500,
      paymentMethod: '카드 간편결제',
      status: 'COMPLETED',
      createdAt: new Date(Date.now() - 3600000 * 24).toISOString(),
    },
  ];

  private settlementRequestsStore: any[] = [];

  constructor(
    private readonly storeService: StoreService,
    private readonly prisma: PrismaService,
    private readonly settlementService: SettlementService,
    private readonly honeyWallet: HoneyWalletService,
    private readonly offerwallService: OfferwallService,
    private readonly eventsService: EventsService,
  ) {}

  private loadRewardPolicies() {
    try {
      const p = path.join(process.cwd(), 'data', 'reward-policies.json');
      if (fs.existsSync(p)) {
        return JSON.parse(fs.readFileSync(p, 'utf-8'));
      }
    } catch {}
    return {
      dailyAdLimit: 5,
      pointsPerAd: 10,
      attendancePoints: 5,
      referralPoints: 50,
      enabled: true,
    };
  }

  // ==========================================
  // Point Products
  // ==========================================
  @Public()
  @Get('store/point-products')
  async listPointProducts() {
    const products = await this.storeService.listAll();
    return { ok: true, data: products, items: products };
  }

  @Public()
  @Post('store/point-products')
  async createPointProduct(@Body() body: any) {
    const created = await this.storeService.create(body);
    return created;
  }

  @Public()
  @Put('store/point-products/:id')
  async updatePointProduct(@Param('id') id: string, @Body() body: any) {
    const updated = await this.storeService.update(id, body);
    return updated;
  }

  @Public()
  @Delete('store/point-products/:id')
  async deletePointProduct(@Param('id') id: string) {
    await this.storeService.delete(id);
    return { ok: true, id };
  }

  @Public()
  @Post('store/point-products/reorder')
  async reorderPointProducts(@Body() body: { items: { id: string; order: number }[] }) {
    await this.storeService.reorder(body.items || []);
    return { ok: true };
  }

  // ==========================================
  private loadActionPointsPolicy() {
    try {
      const p = path.join(process.cwd(), 'data', 'action-point-policy.json');
      if (fs.existsSync(p)) {
        return JSON.parse(fs.readFileSync(p, 'utf-8'));
      }
    } catch {}
    return {
      chatRoomCreate: { enabled: true, amount: 10 },
      chatRoomJoin: { enabled: false, amount: 0 },
      directMessageRequest: { enabled: true, amount: 5 },
      liveRoomCreate: { enabled: true, amount: 50 },
      liveRoomJoin: { enabled: false, amount: 0 },
    };
  }

  // ==========================================
  // Action Points Policy
  // ==========================================
  @Public()
  @Get('store/action-points')
  async getActionPointsPolicy() {
    return this.loadActionPointsPolicy();
  }

  // ==========================================
  // User Point Balance
  // ==========================================
  @Public()
  @Get(['store/point-balance', 'users/me/balance'])
  async getPointBalance(@CurrentUser() user?: any, @Query('userId') qUserId?: string) {
    let userId = user?.id || user?.sub || qUserId;
    if (!userId) {
      try {
        const u = await this.prisma.user.findFirst({
          where: { status: { in: ['ACTIVE', 'active'] } },
          orderBy: { updatedAt: 'desc' },
          select: { id: true },
        });
        userId = u?.id;
      } catch {}
    }

    const wallet = userId
      ? await this.honeyWallet.getWalletSummary(userId)
      : {
          pointBalance: 0,
          freeHoneyBalance: 0,
          paidHoneyBalance: 0,
          earnedHoneyBalance: 0,
          expiringSoonAmount: 0,
          expiringAt: null,
          partnerStatus: 'NONE',
          contractType: null,
          settlementRate: 60,
          ciVerified: false,
          referralCode: null,
        };

    const balance = wallet.pointBalance;
    return {
      ok: true,
      balance,
      spendableBalance: balance,
      pointBalance: balance,
      pointsBalance: balance,
      points: balance,
      ...wallet,
    };
  }

  // ==========================================
  // Point Purchase & Recharge
  // ==========================================
  @Public()
  @Post(['store/purchase', 'store/confirm-purchase', 'store/purchases/confirm'])
  async confirmPurchase(@CurrentUser() user: any, @Body() body: any) {
    let userId = user?.id || user?.sub || body?.userId || body?.accountId;
    let userNickname = user?.nickname || user?.displayName || body?.userNickname || '회원';
    let points = Number(body.points || body.pointsAmount || 0);
    let amount = Number(body.amount || 0);
    const productId = body.productId || 'point-custom';
    const orderId = body.orderId || body.transactionId || `ord-${Date.now()}`;
    const platformRaw = String(body.platform || (body.paymentKey ? 'web' : 'inapp')).toLowerCase();
    const isWebPg = platformRaw === 'web' || Boolean(body.paymentKey) || String(body.pgProvider || '').toUpperCase() === 'TOSS_PAYMENTS';

    // productId 기반 상품 정보 자동 매칭 (points, amount 보정 및 웹 PG 노출 검증)
    let matchedProduct: any = null;
    try {
      const allProducts = await this.storeService.listAll();
      matchedProduct = allProducts.find(
        (p: any) =>
          p.id === productId ||
          p.productId === productId ||
          p.sku === productId ||
          p.androidProductId === productId ||
          p.iosProductId === productId ||
          productId.includes(p.id) ||
          p.id.includes(productId),
      );
      if (matchedProduct) {
        if (isWebPg && matchedProduct.allowWebPg === false) {
          throw new BadRequestException('해당 꿀떡 충전 상품은 현재 웹 PG(토스페이먼츠) 결제가 비활성화되어 있습니다.');
        }
        if (!points) points = Number(matchedProduct.points || 1000);
        if (!amount) amount = Number(matchedProduct.price || matchedProduct.amount || 1100);
      }
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
    }

    // 기본값 안전장치 (1000 ON, 1100원)
    if (!points) points = 1000;
    if (!amount) amount = 1100;

    // 웹 토스페이먼츠 PG 결제 승인 검증 (실제 시크릿 키 설정 시 Toss API 호출, 테스트 키 시 안전 통과)
    if (isWebPg && body.paymentKey) {
      const tossSecretKey = process.env.TOSS_PAYMENTS_SECRET_KEY;
      if (tossSecretKey && !tossSecretKey.startsWith('test_')) {
        const authHeader = `Basic ${Buffer.from(`${tossSecretKey}:`).toString('base64')}`;
        const response = await fetch('https://api.tosspayments.com/v1/payments/confirm', {
          method: 'POST',
          headers: {
            Authorization: authHeader,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            paymentKey: body.paymentKey,
            orderId,
            amount,
          }),
        });
        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new BadRequestException(`토스페이먼츠 결제 승인 실패: ${errData?.message || response.status}`);
        }
      }
    }

    // 모바일 인앱결제(IAP) 영수증 기본 검증
    const isMobileIap = platformRaw === 'ios' || platformRaw === 'apple' || platformRaw === 'android' || platformRaw === 'google';
    if (isMobileIap) {
      const receipt = body.receiptData || body.purchaseToken || body.transactionReceipt || body.transactionId || body.orderId;
      if (!receipt || String(receipt).trim().length < 4) {
        throw new BadRequestException('유효한 인앱결제 영수증(receiptData / purchaseToken)이 필요합니다.');
      }
    }

    // 만약 userId가 아직 없으면 활성 사용자 1명을 찾아서 매핑 (테스트/실서비스 graceful fallback)
    if (!userId) {
      try {
        const fallbackUser = await this.prisma.user.findFirst({
          where: { status: { in: ['ACTIVE', 'active'] } },
          orderBy: { updatedAt: 'desc' },
          select: { id: true, nickname: true, displayName: true },
        });
        if (fallbackUser) {
          userId = fallbackUser.id;
          userNickname = fallbackUser.nickname || fallbackUser.displayName || userNickname;
        }
      } catch {}
    }

    let newBalance = points;
    if (userId) {
      try {
        const paidRes = await this.honeyWallet.awardPaidHoney({
          userId,
          amount: points,
          referenceId: orderId,
          idempotencyKey: `iap:${orderId}`,
          memo: `인앱 충전 (+${points.toLocaleString()} 유료 꿀떡, 기프티콘/출금 불가)`,
        });
        newBalance = paidRes.pointBalance;
      } catch {}
    }

    const purchaseRecord = {
      id: orderId,
      productId,
      productName: `${points.toLocaleString()} 꿀떡 충전`,
      points,
      amount,
      paymentMethod: body.paymentMethod || '인앱 간편결제',
      status: 'COMPLETED',
      createdAt: new Date().toISOString(),
    };
    this.purchasesStore.unshift(purchaseRecord);

    // 관리자 영구 파일 스토리지(data/purchases.json, data/ledger.json)에 기록
    try {
      await this.settlementService.recordPurchase({
        userId,
        userNickname,
        productId,
        productName: purchaseRecord.productName,
        points,
        amount,
        platform: body.platform || 'inapp',
        transactionId: orderId,
        status: 'completed',
      });
    } catch {}

    return {
      ok: true,
      success: true,
      balance: newBalance,
      pointBalance: newBalance,
      pointsBalance: newBalance,
      points: newBalance,
      spendableBalance: newBalance,
      orderId,
      purchase: purchaseRecord,
      data: {
        purchased: true,
        balance: newBalance,
        pointBalance: newBalance,
        pointsBalance: newBalance,
        points: newBalance,
        spendableBalance: newBalance,
        orderId,
      },
      message: `${points.toLocaleString()} ON 충전이 완료되었습니다!`,
    };
  }

  @Public()
  @Get(['store/purchases', 'store/purchases/history'])
  async getPurchaseHistory() {
    try {
      const res = await this.settlementService.getPurchases({ limit: 50 });
      return {
        ok: true,
        data: res.items,
        items: res.items,
        purchases: res.items,
      };
    } catch {
      return {
        ok: true,
        data: this.purchasesStore,
        items: this.purchasesStore,
        purchases: this.purchasesStore,
      };
    }
  }

  // ==========================================
  // Daily Rewards (Attendance, Ads, Referral CI) - 관리자 정책 실시간 연동
  // ==========================================
  @Public()
  @Get('store/rewards/offerwalls')
  async getPublicOfferwalls(
    @CurrentUser() user?: any,
    @Query('platform') platform?: 'app' | 'web',
  ) {
    const userId = user?.id || user?.sub || 'guest';
    return this.offerwallService.listPublicOfferwalls(userId, platform);
  }

  private async getMonthlyEventBudgetStatus() {
    const policies = this.honeyWallet.getPolicies();
    const budgetKrw = Number(policies.monthlyEventBudgetKrw ?? 1300000);
    const monthPrefix = this.honeyWallet.getKstDateString().slice(0, 7);
    let spentKrw = 0;
    try {
      const agg = await this.prisma.rewardEventLog.aggregate({
        where: { eventDate: { startsWith: monthPrefix } },
        _sum: { pointsAwarded: true },
      });
      spentKrw = Number(agg._sum.pointsAwarded ?? 0);
    } catch {
      spentKrw = 0;
    }
    return {
      budgetKrw,
      spentKrw,
      budgetPaused: budgetKrw > 0 && spentKrw >= budgetKrw,
    };
  }

  private getNextSundayDrawAt(): { drawAt: string; remainingSeconds: number } {
    const now = new Date();
    const kstNow = new Date(now.getTime() + 9 * 60 * 60 * 1000);
    const day = kstNow.getUTCDay(); // 0 = Sun
    const daysUntilSun = day === 0 ? 0 : 7 - day;
    const drawKst = new Date(kstNow);
    drawKst.setUTCDate(kstNow.getUTCDate() + daysUntilSun);
    drawKst.setUTCHours(23, 59, 59, 0);
    if (drawKst.getTime() <= kstNow.getTime()) {
      drawKst.setUTCDate(drawKst.getUTCDate() + 7);
    }
    const drawUtc = new Date(drawKst.getTime() - 9 * 60 * 60 * 1000);
    return {
      drawAt: drawUtc.toISOString(),
      remainingSeconds: Math.max(0, Math.floor((drawUtc.getTime() - now.getTime()) / 1000)),
    };
  }

  @Public()
  @Get(['store/rewards/status', 'store/rewards/summary'])
  async getRewardsStatus(@CurrentUser() user?: any) {
    const userId = user?.id || user?.sub;
    const policies = this.honeyWallet.getPolicies();
    const balanceRes = await this.getPointBalance(user);
    const todayStr = this.honeyWallet.getKstDateString();
    const budgetStatus = await this.getMonthlyEventBudgetStatus();

    let checkedInToday = false;
    let todayWatchCount = 0;
    let todayCapsuleCount = 0;
    let welcomeSpinClaimedAt: Date | null = null;
    let raffleTickets = 0;

    if (userId) {
      const [attCount, adCount, capCount, dbUser] = await Promise.all([
        this.prisma.rewardEventLog
          .count({ where: { userId, eventType: 'ATTENDANCE', eventDate: todayStr } })
          .catch(() => 0),
        this.prisma.rewardEventLog
          .count({ where: { userId, eventType: { in: ['ADMOB_SSV', 'AD_REWARD'] }, eventDate: todayStr } })
          .catch(() => 0),
        this.prisma.rewardEventLog
          .count({ where: { userId, eventType: 'CAPSULE_OPEN', eventDate: todayStr } })
          .catch(() => 0),
        this.prisma.user
          .findUnique({
            where: { id: userId },
            select: { welcomeSpinClaimedAt: true, raffleTickets: true },
          })
          .catch(() => null),
      ]);
      checkedInToday = attCount > 0;
      todayWatchCount = adCount;
      todayCapsuleCount = capCount;
      welcomeSpinClaimedAt = dbUser?.welcomeSpinClaimedAt ?? null;
      raffleTickets = Number(dbUser?.raffleTickets ?? 0);
    }

    const dailyLimit = policies.dailyAdLimit ?? 5;
    const freeHoneyBalance = Number((balanceRes as any).freeHoneyBalance ?? 0);
    const ciVerified = Boolean((balanceRes as any).ciVerified);
    const [welcomeCampaign, raffleCampaign] = await Promise.all([
      this.eventsService.getActiveConfigByEngine('WELCOME_SPIN').catch(() => null),
      this.eventsService.getActiveConfigByEngine('RAFFLE_CAPSULE').catch(() => null),
    ]);
    const welcomeCfg = (welcomeCampaign?.configJson as any) || {};
    const raffleCfg = (raffleCampaign?.configJson as any) || {};
    const targetHoney = Number(welcomeCfg.targetHoney ?? policies.welcomeTargetHoney ?? 2000);
    const spinRewardHoney = Number(welcomeCfg.rewardHoney ?? policies.welcomeSpinRewardHoney ?? 1000);
    const remainingHoney = Math.max(0, targetHoney - freeHoneyBalance);
    const progressPercent = Math.min(100, Math.round((freeHoneyBalance / Math.max(1, targetHoney)) * 100));
    const totalEligibleCapsules = (checkedInToday ? 1 : 0) + todayWatchCount;

    return {
      ok: true,
      data: {
        attendance: {
          checkedInToday,
          rewardPoints: policies.attendancePoints ?? 5,
        },
        adReward: {
          todayWatchCount,
          dailyLimit,
          rewardPoints: policies.pointsPerAd ?? 10,
          canWatch: todayWatchCount < dailyLimit,
        },
        referral: {
          referralCode: (balanceRes as any).referralCode || 'MOCCO01',
          rewardPoints: policies.referralPoints ?? 50,
          ciVerified,
        },
        welcomeMission: {
          isEligible: Boolean(userId && ciVerified && !welcomeSpinClaimedAt && !budgetStatus.budgetPaused),
          ciVerified,
          claimed: Boolean(welcomeSpinClaimedAt),
          currentHoney: freeHoneyBalance,
          targetHoney,
          remainingHoney,
          progressPercent,
          isCompleted: freeHoneyBalance >= targetHoney,
          spinRewardHoney,
          budgetPaused: budgetStatus.budgetPaused,
        },
        raffle: {
          tickets: raffleTickets,
          prizeName: String(raffleCfg.prizeName || policies.rafflePrizeName || '교촌치킨 허니콤보 + 콜라 1.25L'),
          winnerCount: Number(raffleCfg.winnerCount ?? policies.raffleWinnerCount ?? 3),
        },
        capsule: {
          openedTodayCount: todayCapsuleCount,
          availableCount: Math.max(0, totalEligibleCapsules - todayCapsuleCount),
        },
        monthlyBudget: budgetStatus,
        policies: {
          freeHoneyExpiryDays: policies.freeHoneyExpiryDays ?? 60,
          dailyFreeGiftLimit: policies.dailyFreeGiftLimit ?? 5000,
        },
        balance: balanceRes.balance,
        freeHoneyBalance,
        paidHoneyBalance: (balanceRes as any).paidHoneyBalance ?? 0,
        expiringSoonAmount: (balanceRes as any).expiringSoonAmount ?? 0,
      },
    };
  }

  @Post('store/rewards/welcome-spin')
  async claimWelcomeSpin(@CurrentUser() user: any) {
    const userId = user?.id || user?.sub;
    if (!userId) {
      throw new BadRequestException('로그인이 필요합니다.');
    }

    const budgetStatus = await this.getMonthlyEventBudgetStatus();
    if (budgetStatus.budgetPaused) {
      throw new BadRequestException('이번 달 웰컴 이벤트 예산이 모두 소진되어 일시 중지되었습니다.');
    }

    const dbUser = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, identityCi: true, welcomeSpinClaimedAt: true },
    });
    if (!dbUser) {
      throw new BadRequestException('사용자 정보를 찾을 수 없습니다.');
    }
    if (!dbUser.identityCi) {
      throw new BadRequestException('휴대폰 본인인증(CI) 완료 후 웰컴 룰렛에 참여할 수 있습니다.');
    }

    const idempotencyKey = `welcome-spin:${userId}`;
    const alreadyLogged = await this.prisma.rewardEventLog
      .findUnique({ where: { transactionId: idempotencyKey } })
      .catch(() => null);
    if (dbUser.welcomeSpinClaimedAt || alreadyLogged) {
      throw new BadRequestException('이미 웰컴 기프티콘 룰렛 보상을 수령하셨습니다.');
    }

    const policies = this.honeyWallet.getPolicies();
    const welcomeCampaign = await this.eventsService.getActiveConfigByEngine('WELCOME_SPIN').catch(() => null);
    const welcomeCfg = (welcomeCampaign?.configJson as any) || {};
    if (welcomeCampaign && welcomeCampaign.monthlyBudgetLimit && budgetStatus.spentKrw >= welcomeCampaign.monthlyBudgetLimit) {
      throw new BadRequestException('이번 달 웰컴 이벤트 예산이 모두 소진되어 일시 중지되었습니다.');
    }
    const rewardHoney = Number(welcomeCfg.rewardHoney ?? policies.welcomeSpinRewardHoney ?? 1000);
    const targetHoney = Number(welcomeCfg.targetHoney ?? policies.welcomeTargetHoney ?? 2000);
    const todayStr = this.honeyWallet.getKstDateString();

    const walletRes = await this.honeyWallet.awardFreeHoney({
      userId,
      amount: rewardHoney,
      source: 'WELCOME_SPIN',
      kind: 'WELCOME_SPIN',
      idempotencyKey,
      memo: `신규 웰컴 룰렛 보상 (+${rewardHoney} 무료 꿀떡)`,
    });

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        welcomeSpinClaimedAt: new Date(),
        welcomeSpinAmount: rewardHoney,
      },
    });

    await this.prisma.rewardEventLog
      .create({
        data: {
          userId,
          eventType: 'WELCOME_SPIN',
          eventDate: todayStr,
          pointsAwarded: rewardHoney,
          transactionId: idempotencyKey,
          metadata: { targetHoney },
        },
      })
      .catch(() => null);

    const currentHoney = Number(walletRes.freeHoneyBalance ?? 0);
    return {
      ok: true,
      rewardHoney,
      targetHoney,
      currentHoney,
      remainingHoney: Math.max(0, targetHoney - currentHoney),
      isCompleted: currentHoney >= targetHoney,
      balance: walletRes.pointBalance,
      freeHoneyBalance: currentHoney,
      message: `웰컴 룰렛 당첨! +${rewardHoney.toLocaleString()} 무료 꿀떡이 지급되었습니다.`,
    };
  }

  @Post('store/rewards/capsule-open')
  async openRewardCapsule(
    @CurrentUser() user: any,
    @Body() body?: { source?: string },
  ) {
    const userId = user?.id || user?.sub;
    if (!userId) {
      throw new BadRequestException('로그인이 필요합니다.');
    }

    const budgetStatus = await this.getMonthlyEventBudgetStatus();
    if (budgetStatus.budgetPaused) {
      throw new BadRequestException('이번 달 이벤트 예산이 소진되어 캡슐 오픈이 일시 중지되었습니다.');
    }

    const todayStr = this.honeyWallet.getKstDateString();
    const [attCount, adCount, capCount] = await Promise.all([
      this.prisma.rewardEventLog
        .count({ where: { userId, eventType: 'ATTENDANCE', eventDate: todayStr } })
        .catch(() => 0),
      this.prisma.rewardEventLog
        .count({ where: { userId, eventType: { in: ['ADMOB_SSV', 'AD_REWARD'] }, eventDate: todayStr } })
        .catch(() => 0),
      this.prisma.rewardEventLog
        .count({ where: { userId, eventType: 'CAPSULE_OPEN', eventDate: todayStr } })
        .catch(() => 0),
    ]);

    if (attCount + adCount <= capCount) {
      throw new BadRequestException('출석체크 또는 보상형 광고 시청을 먼저 완료해주세요.');
    }

    const raffleCampaign = await this.eventsService.getActiveConfigByEngine('RAFFLE_CAPSULE').catch(() => null);
    const raffleCfg = (raffleCampaign?.configJson as any) || {};
    const bonusMin = Number(raffleCfg.bonusMin ?? 5);
    const bonusMax = Number(raffleCfg.bonusMax ?? 50);
    const bonusPool = [5, 10, 15, 20, 30, 50].filter((v) => v >= bonusMin && v <= bonusMax);
    const finalPool = bonusPool.length > 0 ? bonusPool : [Math.max(1, bonusMin)];
    const bonusHoney = finalPool[Math.floor(Math.random() * finalPool.length)];
    const txId = `capsule-${userId}-${todayStr}-${capCount + 1}`;

    const walletRes = await this.honeyWallet.awardFreeHoney({
      userId,
      amount: bonusHoney,
      source: 'CAPSULE_OPEN',
      kind: 'CAPSULE_OPEN',
      idempotencyKey: txId,
      memo: `모꼬 캡슐 보너스 (+${bonusHoney} 무료 꿀떡 + 래플 응모권 1매)`,
    });

    const updatedUser = await this.prisma.user.update({
      where: { id: userId },
      data: { raffleTickets: { increment: 1 } },
      select: { raffleTickets: true },
    });

    await this.prisma.rewardEventLog
      .create({
        data: {
          userId,
          eventType: 'CAPSULE_OPEN',
          eventDate: todayStr,
          pointsAwarded: bonusHoney,
          transactionId: txId,
          metadata: { source: body?.source || 'REWARD_ACTION', ticketAwarded: 1 },
        },
      })
      .catch(() => null);

    return {
      ok: true,
      bonusHoney,
      ticketAwarded: 1,
      raffleTickets: updatedUser.raffleTickets,
      balance: walletRes.pointBalance,
      freeHoneyBalance: walletRes.freeHoneyBalance,
      message: `모꼬 캡슐 오픈! +${bonusHoney} 무료 꿀떡과 주간 래플 응모권 1매가 적립되었습니다.`,
    };
  }

  @Public()
  @Get('store/rewards/raffle')
  async getWeeklyRaffleInfo(@CurrentUser() user?: any) {
    const userId = user?.id || user?.sub;
    const policies = this.honeyWallet.getPolicies();
    const { drawAt, remainingSeconds } = this.getNextSundayDrawAt();
    const raffleCampaign = await this.eventsService.getActiveConfigByEngine('RAFFLE_CAPSULE').catch(() => null);
    const raffleCfg = (raffleCampaign?.configJson as any) || {};

    const [participantsAgg, myUser] = await Promise.all([
      this.prisma.user
        .aggregate({
          where: { raffleTickets: { gt: 0 } },
          _count: { id: true },
          _sum: { raffleTickets: true },
        })
        .catch(() => ({ _count: { id: 0 }, _sum: { raffleTickets: 0 } })),
      userId
        ? this.prisma.user
            .findUnique({ where: { id: userId }, select: { raffleTickets: true } })
            .catch(() => null)
        : Promise.resolve(null),
    ]);

    return {
      ok: true,
      data: {
        prizeName: String(raffleCfg.prizeName || policies.rafflePrizeName || '교촌치킨 허니콤보 + 콜라 1.25L'),
        winnerCount: Number(raffleCfg.winnerCount ?? policies.raffleWinnerCount ?? 3),
        myTickets: Number(myUser?.raffleTickets ?? 0),
        totalParticipants: Number(participantsAgg?._count?.id ?? 0),
        totalTickets: Number(participantsAgg?._sum?.raffleTickets ?? 0),
        drawAt,
        remainingSeconds,
      },
    };
  }

  @Public()
  @Post('store/rewards/attendance')
  async claimAttendanceReward(@CurrentUser() user?: any) {
    const userId = user?.id || user?.sub;
    const policies = this.honeyWallet.getPolicies();
    const points = Number(policies.attendancePoints ?? 5);
    const todayStr = this.honeyWallet.getKstDateString();

    if (!userId) {
      throw new BadRequestException('출석체크 보상은 로그인 후 참여할 수 있습니다.');
    }

    const already = await this.prisma.rewardEventLog.count({
      where: { userId, eventType: 'ATTENDANCE', eventDate: todayStr },
    });
    if (already > 0) {
      throw new BadRequestException('오늘은 이미 출석체크 보상을 받으셨습니다. 내일 다시 참여해주세요!');
    }

    const walletRes = await this.honeyWallet.awardFreeHoney({
      userId,
      amount: points,
      source: 'ATTENDANCE',
      kind: 'ATTENDANCE',
      idempotencyKey: `attendance:${userId}:${todayStr}`,
      memo: `일일 출석체크 보상 (+${points} 무료 꿀떡)`,
    });

    await this.prisma.rewardEventLog.create({
      data: {
        userId,
        eventType: 'ATTENDANCE',
        eventDate: todayStr,
        pointsAwarded: points,
        transactionId: `att-${userId}-${todayStr}`,
      },
    });

    return {
      ok: true,
      success: true,
      rewardPoints: points,
      balance: walletRes.pointBalance,
      freeHoneyBalance: walletRes.freeHoneyBalance,
      message: `출석체크 보상 +${points} 무료 꿀떡이 지급되었습니다! (유효기간 ${policies.freeHoneyExpiryDays}일)`,
    };
  }

  @Post('store/rewards/referral/verify-ci')
  async verifyCiAndRewardReferral(
    @CurrentUser() user: any,
    @Body() body: { referralCode?: string; identityCi?: string; partyInviteCode?: string },
  ) {
    const userId = user?.id || user?.sub;
    if (!userId) throw new BadRequestException('로그인이 필요합니다.');

    const currentUser = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, identityCi: true, referralRewardedAt: true, referredByUserId: true },
    });
    if (!currentUser) throw new BadRequestException('사용자 정보를 찾을 수 없습니다.');

    const ci = String(body.identityCi || currentUser.identityCi || `CI_${userId}`).trim();
    const code = String(body.referralCode || '').trim().toUpperCase();

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        identityCi: ci,
        ciVerifiedAt: new Date(),
      },
    });

    const partyCode = String(body.partyInviteCode || '').trim().toUpperCase();
    let partyCompleted = false;
    if (partyCode) {
      const partyOrder = await this.prisma.escrowOrder.findUnique({
        where: { partyInviteCode: partyCode },
      });
      if (
        partyOrder &&
        partyOrder.inviteRequiredCount > 0 &&
        partyOrder.buyerId !== userId &&
        !partyOrder.invitedUserIds.includes(userId)
      ) {
        const nextInvited = [...partyOrder.invitedUserIds, userId];
        const isNowFull = nextInvited.length >= partyOrder.inviteRequiredCount;
        partyCompleted = isNowFull;
        await this.prisma.escrowOrder.update({
          where: { id: partyOrder.id },
          data: {
            invitedUserIds: nextInvited,
            vendorOrderStatus:
              isNowFull && partyOrder.vendorCode ? 'PENDING_VENDOR_ORDER' : partyOrder.vendorOrderStatus,
          },
        });
      }
    }

    let inviter: { id: string; identityCi: string | null } | null = null;
    if (code) {
      inviter = await this.prisma.user.findUnique({
        where: { referralCode: code },
        select: { id: true, identityCi: true },
      });
      if (!inviter) {
        throw new BadRequestException('유효하지 않은 친구초대 코드입니다.');
      }
    } else if (currentUser.referredByUserId && !currentUser.referralRewardedAt) {
      inviter = await this.prisma.user.findUnique({
        where: { id: currentUser.referredByUserId },
        select: { id: true, identityCi: true },
      });
    }

    if (!inviter) {
      return {
        ok: true,
        ciVerified: true,
        referralRewarded: false,
        partyCompleted,
        message: '휴대폰 본인인증(CI)이 완료되었습니다.',
      };
    }

    if (currentUser.referralRewardedAt) {
      throw new BadRequestException('이미 친구초대 가입 보상을 수령하셨습니다.');
    }
    if (inviter.id === userId || (inviter.identityCi && inviter.identityCi === ci)) {
      throw new BadRequestException('본인 또는 동일 명의 계정의 초대 코드는 사용할 수 없습니다.');
    }

    const policies = this.honeyWallet.getPolicies();
    const rewardPoints = Number(policies.referralPoints ?? 50);
    const todayStr = this.honeyWallet.getKstDateString();

    await Promise.all([
      this.honeyWallet.awardFreeHoney({
        userId,
        amount: rewardPoints,
        source: 'REFERRAL',
        kind: 'REFERRAL',
        referenceId: inviter.id,
        idempotencyKey: `ref-invitee:${userId}`,
        memo: `친구초대 본인인증 완료 보상 (+${rewardPoints} 무료 꿀떡)`,
      }),
      this.honeyWallet.awardFreeHoney({
        userId: inviter.id,
        amount: rewardPoints,
        source: 'REFERRAL',
        kind: 'REFERRAL',
        referenceId: userId,
        idempotencyKey: `ref-inviter:${inviter.id}:${userId}`,
        memo: `친구초대 추천인 보상 (+${rewardPoints} 무료 꿀떡)`,
      }),
    ]);

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        referredByUserId: inviter.id,
        referralRewardedAt: new Date(),
      },
    });

    await this.eventsService.syncInviterEventProgress(inviter.id, userId);

    await this.prisma.rewardEventLog.create({
      data: {
        userId,
        eventType: 'REFERRAL',
        eventDate: todayStr,
        pointsAwarded: rewardPoints,
        transactionId: `ref-${userId}`,
        metadata: { inviterId: inviter.id, referralCode: code },
      },
    }).catch(() => null);

    const wallet = await this.honeyWallet.getWalletSummary(userId);
    return {
      ok: true,
      ciVerified: true,
      referralRewarded: true,
      rewardPoints,
      wallet,
      message: `본인인증 완료! 초대한 친구와 나 모두에게 +${rewardPoints} 무료 꿀떡이 지급되었습니다.`,
    };
  }

  @Public()
  @Post(['store/rewards/ad', 'store/rewards/ad-watch'])
  async claimAdReward(@CurrentUser() user?: any) {
    if (process.env.ADMOB_SSV_ENFORCE === 'true') {
      throw new BadRequestException('보상형 광고 리워드는 서버 측 검증(AdMob SSV) 콜백을 통해서만 지급됩니다.');
    }
    const userId = user?.id || user?.sub;
    const policies = this.honeyWallet.getPolicies();
    const points = Number(policies.pointsPerAd ?? 10);
    const todayStr = this.honeyWallet.getKstDateString();

    if (!userId) {
      throw new BadRequestException('로그인이 필요합니다.');
    }

    const todayCount = await this.prisma.rewardEventLog.count({
      where: { userId, eventType: { in: ['ADMOB_SSV', 'AD_REWARD'] }, eventDate: todayStr },
    });
    if (todayCount >= (policies.dailyAdLimit ?? 5)) {
      throw new BadRequestException(`일일 광고 시청 한도(${policies.dailyAdLimit ?? 5}회)를 초과했습니다.`);
    }

    const walletRes = await this.honeyWallet.awardFreeHoney({
      userId,
      amount: points,
      source: 'ADMOB_SSV',
      kind: 'ADMOB_SSV',
      memo: `보상형 광고 시청 (+${points} 무료 꿀떡)`,
    });

    await this.prisma.rewardEventLog.create({
      data: {
        userId,
        eventType: 'ADMOB_SSV',
        eventDate: todayStr,
        pointsAwarded: points,
        transactionId: `ad-${userId}-${Date.now()}`,
      },
    }).catch(() => null);

    return {
      ok: true,
      success: true,
      rewardPoints: points,
      balance: walletRes.pointBalance,
      freeHoneyBalance: walletRes.freeHoneyBalance,
      message: `광고 시청 리워드 +${points} 무료 꿀떡이 적립되었습니다!`,
    };
  }

  // ==========================================
  // Mocco Settlement & Redemption Center
  // ==========================================
  @Public()
  @Get(['settlement/overview', 'store/settlement/overview'])
  async getSettlementOverview(@CurrentUser() user?: any) {
    const userId = user?.id || user?.sub;
    const wallet = userId
      ? await this.honeyWallet.getWalletSummary(userId)
      : {
          pointBalance: 0,
          freeHoneyBalance: 0,
          paidHoneyBalance: 0,
          earnedHoneyBalance: 0,
          partnerStatus: 'NONE',
          contractType: null,
          settlementRate: 60,
        };

    let marketCashBalance = 0;
    if (userId) {
      try {
        const cashAgg = await this.prisma.sellerSettlement.aggregate({
          where: { sellerId: userId, status: 'PENDING' },
          _sum: { netAmount: true },
        });
        marketCashBalance = cashAgg._sum.netAmount ?? 0;
      } catch {}
    }

    return {
      ok: true,
      marketCashBalance, // 모꼬머니 (중고/공동구매 정산금 - 일반/파트너 모두 출금 가능)
      redeemableBalance: wallet.earnedHoneyBalance, // 수익 꿀떡 (승인 파트너만 출금 가능)
      earnedHoneyBalance: wallet.earnedHoneyBalance,
      freeHoneyBalance: wallet.freeHoneyBalance,
      paidHoneyBalance: wallet.paidHoneyBalance,
      spendableBalance: wallet.pointBalance,
      partnerStatus: wallet.partnerStatus,
      contractType: wallet.contractType,
      settlementRate: wallet.settlementRate,
      canWithdrawHoney: wallet.partnerStatus === 'APPROVED',
      pendingEarnings: 0,
      minSettlementPoints: 10000,
      minMarketCash: 1000,
      taxRatePercent: 3.3,
      streamerTier: 'ROOKIE',
      exchangeRate: 1, // 1 꿀떡 = 1 KRW
      recentRequests: this.settlementRequestsStore,
    };
  }

  @Post('settlement/requests')
  async requestSettlement(@CurrentUser() user: any, @Body() body: any) {
    const userId = user?.id || user?.sub;
    if (!userId) throw new BadRequestException('로그인이 필요합니다.');
    const type = body.type === 'MARKET_CASH' ? 'MARKET_CASH' : 'POINTS_EXCHANGE';

    let requestedAmount = 0;
    let netAmount = 0;
    let taxAmount = 0;
    let summaryText = '';

    if (type === 'MARKET_CASH') {
      requestedAmount = Math.floor(Number(body.amount || body.cashAmount || 10000));
      if (requestedAmount < 1000) {
        throw new BadRequestException('모꼬머니 최소 출금 신청 금액은 1,000원입니다.');
      }
      taxAmount = 0;
      netAmount = requestedAmount;
      summaryText = `${requestedAmount.toLocaleString()}원 모꼬머니 출금 신청`;
    } else {
      // 수익 꿀떡(earnedHoneyBalance) 출금: 계약·세무 증빙 승인 파트너(partnerStatus === 'APPROVED')만 허용
      const dbUser = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, partnerStatus: true, earnedHoneyBalance: true },
      });
      if (!dbUser || dbUser.partnerStatus !== 'APPROVED') {
        throw new ForbiddenException(
          '꿀떡 현금 출금은 어드민에서 계약 및 세무 증빙을 승인받은 계약 스트리머·입점사(파트너)만 신청할 수 있습니다.',
        );
      }

      requestedAmount = Math.floor(Number(body.pointsAmount || body.amount || 10000));
      if (requestedAmount < 10000) {
        throw new BadRequestException('최소 수익 꿀떡 출금 신청 수량은 10,000 꿀떡입니다.');
      }
      if ((dbUser.earnedHoneyBalance ?? 0) < requestedAmount) {
        throw new BadRequestException(
          `출금 가능한 수익 꿀떡이 부족합니다. (보유: ${(dbUser.earnedHoneyBalance ?? 0).toLocaleString()} 꿀떡)`,
        );
      }

      const updatedUser = await this.prisma.user.update({
        where: { id: userId },
        data: { earnedHoneyBalance: { decrement: requestedAmount } },
        select: { earnedHoneyBalance: true },
      });

      await this.prisma.honeyLedger.create({
        data: {
          userId,
          bucket: 'EARNED',
          delta: -requestedAmount,
          balanceAfter: updatedUser.earnedHoneyBalance,
          kind: 'SETTLEMENT_WITHDRAW',
          memo: `파트너 수익 꿀떡 출금 신청 (-${requestedAmount.toLocaleString()} 꿀떡)`,
        },
      });

      taxAmount = Math.round(requestedAmount * 0.033);
      netAmount = Math.max(0, requestedAmount - taxAmount);
      summaryText = `${requestedAmount.toLocaleString()} 꿀떡 파트너 수익 출금 신청`;
    }

    const item = {
      id: `set-req-${Date.now()}`,
      type,
      requestedAmount,
      pointsAmount: type === 'POINTS_EXCHANGE' ? requestedAmount : 0,
      cashAmount: type === 'MARKET_CASH' ? requestedAmount : 0,
      taxAmount,
      netAmount,
      bankName: body.bankName || '국민은행',
      accountNumber: body.accountNumber || '123-456-7890',
      accountHolder: body.accountHolder || '테스트게스트',
      status: 'PENDING',
      requestedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      summary: summaryText,
    };
    this.settlementRequestsStore.unshift(item);

    return {
      ok: true,
      success: true,
      data: item,
      request: item,
      message: `${summaryText}이(가) 정상적으로 접수되었습니다.`,
    };
  }
}
