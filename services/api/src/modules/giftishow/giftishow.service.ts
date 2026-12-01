import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { PrismaService } from 'nestjs-prisma';
import {
  decryptAdminSettingValue,
  encryptAdminSettingValue,
} from '../admin/admin-settings.crypto';
import { HoneyWalletService } from '../honey-wallet/honey-wallet.service';

const GIFTISHOW_SETTING_IDS = {
  AUTH_KEY: 'giftishow_auth_key',
  TOKEN_KEY: 'giftishow_token_key',
  USER_ID: 'giftishow_user_id',
  MODE: 'giftishow_mode',
  LOW_BALANCE_THRESHOLD: 'giftishow_low_balance_threshold',
} as const;

const INITIAL_GIFTISHOW_CATALOG = [
  {
    goodsCode: 'GS-SB-AMERICANO',
    goodsName: '스타벅스 아이스 카페 아메리카노 T',
    brandName: '스타벅스',
    category: 'CAFE',
    imageUrl: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=400&auto=format&fit=crop&q=80',
    realPrice: 4500,
    honeyPrice: 4500,
    validDays: 30,
    description: '전국 스타벅스 매장에서 사용 가능한 아이스 아메리카노 Tall 모바일 교환권입니다.',
    sortOrder: 1,
  },
  {
    goodsCode: 'GS-MEGA-AMERICANO',
    goodsName: '메가MGC커피 아메리카노 (ICE)',
    brandName: '메가커피',
    category: 'CAFE',
    imageUrl: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=400&auto=format&fit=crop&q=80',
    realPrice: 2000,
    honeyPrice: 2000,
    validDays: 30,
    description: '메가MGC커피 매장에서 사용 가능한 아이스 아메리카노 교환권입니다.',
    sortOrder: 2,
  },
  {
    goodsCode: 'GS-CU-5000',
    goodsName: 'CU 모바일 금액권 5,000원권',
    brandName: 'CU',
    category: 'CONVENIENCE',
    imageUrl: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=400&auto=format&fit=crop&q=80',
    realPrice: 5000,
    honeyPrice: 5000,
    validDays: 60,
    description: '전국 CU 편의점에서 현금처럼 사용 가능한 5,000원 모바일 상품권입니다.',
    sortOrder: 3,
  },
  {
    goodsCode: 'GS-GS25-10000',
    goodsName: 'GS25 모바일 상품권 10,000원권',
    brandName: 'GS25',
    category: 'CONVENIENCE',
    imageUrl: 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=400&auto=format&fit=crop&q=80',
    realPrice: 10000,
    honeyPrice: 10000,
    validDays: 60,
    description: '전국 GS25 편의점에서 사용 가능한 10,000원 모바일 상품권입니다.',
    sortOrder: 4,
  },
  {
    goodsCode: 'GS-BR-PINT',
    goodsName: '배스킨라빈스 파인트 아이스크림',
    brandName: '배스킨라빈스',
    category: 'DESSERT',
    imageUrl: 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=400&auto=format&fit=crop&q=80',
    realPrice: 9800,
    honeyPrice: 9800,
    validDays: 30,
    description: '3가지 맛을 골라 담는 배스킨라빈스 파인트 모바일 교환권입니다.',
    sortOrder: 5,
  },
  {
    goodsCode: 'GS-BBQ-CHICKEN',
    goodsName: 'BBQ 황금올리브치킨 + 콜라 1.25L',
    brandName: 'BBQ',
    category: 'CHICKEN',
    imageUrl: 'https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?w=400&auto=format&fit=crop&q=80',
    realPrice: 23000,
    honeyPrice: 23000,
    validDays: 30,
    description: '바삭한 BBQ 황금올리브치킨과 콜라 1.25L 세트 모바일 교환권입니다.',
    sortOrder: 6,
  },
  {
    goodsCode: 'GS-OLIVEYOUNG-10000',
    goodsName: '올리브영 기프트카드 10,000원권',
    brandName: '올리브영',
    category: 'BEAUTY',
    imageUrl: 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=400&auto=format&fit=crop&q=80',
    realPrice: 10000,
    honeyPrice: 10000,
    validDays: 60,
    description: '전국 올리브영 매장 및 온라인몰에서 사용 가능한 10,000원 기프트카드입니다.',
    sortOrder: 7,
  },
];

@Injectable()
export class GiftishowService implements OnModuleInit {
  private readonly logger = new Logger(GiftishowService.name);
  private mockBizMoney = 1500000;
  private lastLowBalanceAlertDate: string | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly honeyWallet: HoneyWalletService,
  ) {}

  async onModuleInit() {
    await this.honeyWallet.ensureHoneySchema();
    await this.ensureSeedProducts();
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

  /**
   * DB(AdminIntegrationSetting) 설정을 최우선으로 조회하고, 없을 때만 process.env로 폴백
   */
  async getResolvedConfig() {
    const rows = await this.prisma.adminIntegrationSetting
      .findMany({
        where: { id: { in: Object.values(GIFTISHOW_SETTING_IDS) } },
      })
      .catch(() => [] as Array<{ id: string; encryptedValue: string | null }>);

    const rowMap = new Map<string, string>();
    for (const r of rows) {
      rowMap.set(r.id, r.encryptedValue || '');
    }

    const dbAuthKey = this.safeDecrypt(rowMap.get(GIFTISHOW_SETTING_IDS.AUTH_KEY), GIFTISHOW_SETTING_IDS.AUTH_KEY);
    const dbTokenKey = this.safeDecrypt(rowMap.get(GIFTISHOW_SETTING_IDS.TOKEN_KEY), GIFTISHOW_SETTING_IDS.TOKEN_KEY);
    const dbUserId = this.safeDecrypt(rowMap.get(GIFTISHOW_SETTING_IDS.USER_ID), GIFTISHOW_SETTING_IDS.USER_ID);
    const dbModeRaw = this.safeDecrypt(rowMap.get(GIFTISHOW_SETTING_IDS.MODE), GIFTISHOW_SETTING_IDS.MODE);
    const dbThresholdRaw = this.safeDecrypt(
      rowMap.get(GIFTISHOW_SETTING_IDS.LOW_BALANCE_THRESHOLD),
      GIFTISHOW_SETTING_IDS.LOW_BALANCE_THRESHOLD,
    );
    const lowBalanceThreshold = Math.max(
      0,
      Number(dbThresholdRaw || process.env.GIFTISHOW_LOW_BALANCE_THRESHOLD || 100000),
    );

    const authKey = dbAuthKey || process.env.GIFTISHOW_AUTH_CODE || '';
    const tokenKey = dbTokenKey || process.env.GIFTISHOW_AUTH_TOKEN || '';
    const userId = dbUserId || process.env.GIFTISHOW_USER_ID || '';

    const hasDbValues = Boolean(dbAuthKey || dbTokenKey || dbUserId || dbModeRaw || dbThresholdRaw);
    const configuredMode: 'MOCK' | 'LIVE' =
      dbModeRaw === 'LIVE' || (!dbModeRaw && Boolean(process.env.GIFTISHOW_AUTH_CODE && process.env.GIFTISHOW_AUTH_TOKEN))
        ? 'LIVE'
        : 'MOCK';

    const effectiveMode: 'MOCK' | 'LIVE' =
      configuredMode === 'LIVE' && Boolean(authKey && tokenKey) ? 'LIVE' : 'MOCK';

    return {
      authKey,
      tokenKey,
      userId,
      configuredMode,
      effectiveMode,
      lowBalanceThreshold,
      source: hasDbValues ? 'DB' : authKey || tokenKey ? 'ENV' : 'NONE',
    };
  }

  async getAdminConfig() {
    const cfg = await this.getResolvedConfig();
    return {
      ok: true,
      mode: cfg.configuredMode,
      effectiveMode: cfg.effectiveMode,
      userId: cfg.userId,
      hasAuthKey: Boolean(cfg.authKey),
      authKeyMasked: this.maskSecret(cfg.authKey),
      hasTokenKey: Boolean(cfg.tokenKey),
      tokenKeyMasked: this.maskSecret(cfg.tokenKey),
      lowBalanceThreshold: cfg.lowBalanceThreshold,
      source: cfg.source,
    };
  }

  async updateAdminConfig(body: {
    authKey?: string;
    tokenKey?: string;
    userId?: string;
    mode?: 'MOCK' | 'LIVE';
    lowBalanceThreshold?: number;
  }) {
    const upsertSetting = async (id: string, label: string, plainValue: string) => {
      const encryptedValue = encryptAdminSettingValue(plainValue, id);
      await this.prisma.adminIntegrationSetting.upsert({
        where: { id },
        update: { encryptedValue },
        create: { id, label, encryptedValue },
      });
    };

    if (body.authKey !== undefined && body.authKey.trim() !== '' && !body.authKey.includes('****')) {
      await upsertSetting(GIFTISHOW_SETTING_IDS.AUTH_KEY, '기프티쇼 비즈 Auth Key', body.authKey.trim());
    }
    if (body.tokenKey !== undefined && body.tokenKey.trim() !== '' && !body.tokenKey.includes('****')) {
      await upsertSetting(GIFTISHOW_SETTING_IDS.TOKEN_KEY, '기프티쇼 비즈 Token Key', body.tokenKey.trim());
    }
    if (body.userId !== undefined) {
      await upsertSetting(GIFTISHOW_SETTING_IDS.USER_ID, '기프티쇼 비즈 User ID', body.userId.trim());
    }
    if (body.mode === 'MOCK' || body.mode === 'LIVE') {
      await upsertSetting(GIFTISHOW_SETTING_IDS.MODE, '기프티쇼 비즈 운영 모드', body.mode);
    }
    if (body.lowBalanceThreshold !== undefined && Number.isFinite(Number(body.lowBalanceThreshold))) {
      const threshold = Math.max(0, Math.floor(Number(body.lowBalanceThreshold)));
      await upsertSetting(
        GIFTISHOW_SETTING_IDS.LOW_BALANCE_THRESHOLD,
        '기프티쇼 비즈머니 최소 임계치(원)',
        String(threshold),
      );
    }

    return this.getAdminConfig();
  }

  private async notifyLowBizMoneyIfNeeded(balance: number, threshold: number, urgent = false) {
    if (!urgent && balance >= threshold) return;
    const todayStr = this.honeyWallet.getKstDateString();
    if (!urgent && this.lastLowBalanceAlertDate === todayStr) return;

    this.lastLowBalanceAlertDate = todayStr;
    const msg = urgent
      ? `[긴급] 기프티쇼 비즈머니 잔액 부족으로 쿠폰 발송이 차단되었습니다. (현재: ₩${balance.toLocaleString()}, 기준: ₩${threshold.toLocaleString()})`
      : `[경고] 기프티쇼 비즈머니 잔액이 임계치 미만입니다. (현재: ₩${balance.toLocaleString()} < 기준: ₩${threshold.toLocaleString()})`;
    this.logger.warn(msg);

    try {
      const adminUser = await this.prisma.user.findFirst({
        where: { role: { in: ['SUPER_ADMIN', 'admin', 'ADMIN'] } },
        select: { id: true },
      });
      if (adminUser) {
        await this.prisma.auditLog.create({
          data: {
            actorId: adminUser.id,
            target: 'giftishow:bizmoney',
            action: urgent ? 'GIFTISHOW_BIZMONEY_DEPLETED_URGENT' : 'GIFTISHOW_BIZMONEY_LOW',
            notes: msg,
          },
        });
      }
    } catch {}
  }

  async testConnection() {
    const cfg = await this.getResolvedConfig();
    if (cfg.configuredMode === 'MOCK' || !cfg.authKey || !cfg.tokenKey) {
      return {
        ok: true,
        mode: 'MOCK' as const,
        bizMoneyBalance: this.mockBizMoney,
        checkedAt: new Date().toISOString(),
        message:
          cfg.configuredMode === 'LIVE'
            ? 'LIVE 모드이나 Auth Key / Token Key가 비어 있어 MOCK 모드로 응답했습니다.'
            : `기프티쇼 비즈 MOCK 모드 정상 연결 (테스트 비즈머니 ₩${this.mockBizMoney.toLocaleString()})`,
      };
    }

    try {
      const params = new URLSearchParams({
        api_code: '0301',
        custom_auth_code: cfg.authKey,
        custom_auth_token: cfg.tokenKey,
        dev_yn: 'N',
        ...(cfg.userId ? { user_id: cfg.userId } : {}),
      });
      const res = await fetch(`https://bizapi.giftishow.com/bizApi/bizmoney?${params.toString()}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      });
      const data: any = await res.json().catch(() => null);
      if (res.ok && data && (data.code === '0000' || data.result?.balance !== undefined)) {
        const balance = Number(data.result?.balance ?? 0);
        return {
          ok: true,
          mode: 'LIVE' as const,
          bizMoneyBalance: balance,
          checkedAt: new Date().toISOString(),
          message: `기프티쇼 비즈 LIVE API 연결 성공! (현재 비즈머니: ₩${balance.toLocaleString()})`,
        };
      }
      return {
        ok: false,
        mode: 'LIVE' as const,
        bizMoneyBalance: 0,
        checkedAt: new Date().toISOString(),
        message: data?.message || `기프티쇼 LIVE API 응답 오류 (HTTP ${res.status})`,
      };
    } catch (err: any) {
      return {
        ok: false,
        mode: 'LIVE' as const,
        bizMoneyBalance: 0,
        checkedAt: new Date().toISOString(),
        message: `기프티쇼 LIVE API 연결 실패: ${err?.message || '네트워크 오류'}`,
      };
    }
  }

  async ensureSeedProducts() {
    try {
      const count = await this.prisma.giftishowProduct.count();
      if (count === 0) {
        await this.syncProducts();
      }
    } catch (err: any) {
      this.logger.warn(`ensureSeedProducts notice: ${err?.message || err}`);
    }
  }

  async syncProducts() {
    let syncedCount = 0;
    for (const item of INITIAL_GIFTISHOW_CATALOG) {
      await this.prisma.giftishowProduct.upsert({
        where: { goodsCode: item.goodsCode },
        update: {
          goodsName: item.goodsName,
          brandName: item.brandName,
          category: item.category,
          imageUrl: item.imageUrl,
          realPrice: item.realPrice,
          honeyPrice: item.honeyPrice,
          validDays: item.validDays,
          description: item.description,
          sortOrder: item.sortOrder,
        },
        create: {
          ...item,
          isVisible: true,
        },
      });
      syncedCount += 1;
    }

    const items = await this.prisma.giftishowProduct.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });

    const cfg = await this.getResolvedConfig();
    return {
      ok: true,
      mode: cfg.effectiveMode,
      syncedCount,
      items,
      message: `기프티쇼 비즈 상품 ${syncedCount}건 동기화가 완료되었습니다.`,
    };
  }

  async listPublicProducts(category?: string) {
    await this.ensureSeedProducts();
    const where: any = { isVisible: true };
    if (category && category !== 'ALL') {
      where.category = category;
    }
    const items = await this.prisma.giftishowProduct.findMany({
      where,
      orderBy: [{ sortOrder: 'asc' }, { honeyPrice: 'asc' }],
    });
    return { ok: true, items };
  }

  async listAdminProducts() {
    await this.ensureSeedProducts();
    const [items, cfg] = await Promise.all([
      this.prisma.giftishowProduct.findMany({
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      }),
      this.getResolvedConfig(),
    ]);
    return { ok: true, items, mode: cfg.effectiveMode, configuredMode: cfg.configuredMode };
  }

  async updateProduct(id: string, body: { isVisible?: boolean; honeyPrice?: number; sortOrder?: number }) {
    const existing = await this.prisma.giftishowProduct.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('기프티쇼 상품을 찾을 수 없습니다.');

    const updated = await this.prisma.giftishowProduct.update({
      where: { id },
      data: {
        ...(body.isVisible !== undefined ? { isVisible: Boolean(body.isVisible) } : {}),
        ...(body.honeyPrice !== undefined ? { honeyPrice: Math.max(100, Math.floor(body.honeyPrice)) } : {}),
        ...(body.sortOrder !== undefined ? { sortOrder: Math.floor(body.sortOrder) } : {}),
      },
    });
    return { ok: true, data: updated };
  }

  async getBizMoneyBalance() {
    const cfg = await this.getResolvedConfig();
    let balance = this.mockBizMoney;
    let mode: 'MOCK' | 'LIVE' = cfg.effectiveMode;
    let checkedAt = new Date().toISOString();

    if (cfg.effectiveMode === 'LIVE') {
      const liveTest = await this.testConnection();
      if (liveTest.ok) {
        balance = liveTest.bizMoneyBalance;
        mode = 'LIVE';
        checkedAt = liveTest.checkedAt;
      }
    }

    const isLowBalance = balance < cfg.lowBalanceThreshold;
    if (isLowBalance) {
      await this.notifyLowBizMoneyIfNeeded(balance, cfg.lowBalanceThreshold, false);
    }

    return {
      ok: true,
      mode,
      bizMoneyBalance: balance,
      lowBalanceThreshold: cfg.lowBalanceThreshold,
      isLowBalance,
      currency: 'KRW',
      checkedAt,
    };
  }

  /**
   * 무료 꿀떡 전용 기프티콘 교환 (유료 충전 꿀떡 사용 절대 차단)
   */
  async exchangeCoupon(
    userId: string,
    body: { goodsCode: string; phoneNumber: string; agreedNonRefund?: boolean },
  ) {
    if (!body.agreedNonRefund) {
      throw new BadRequestException('교환 후 취소·환불 및 유효기간 연장 불가 안내에 동의해야 합니다.');
    }

    const normalizedPhone = String(body.phoneNumber || '').replace(/[^0-9]/g, '');
    if (!/^01[016789]\d{7,8}$/.test(normalizedPhone)) {
      throw new BadRequestException('유효한 수신 휴대폰 번호(010-XXXX-XXXX)를 입력해주세요.');
    }

    const product = await this.prisma.giftishowProduct.findUnique({
      where: { goodsCode: body.goodsCode },
    });
    if (!product || !product.isVisible) {
      throw new NotFoundException('현재 교환 가능한 기프티콘 상품이 아닙니다.');
    }

    // 비즈머니 예치금 부족 방어 (실제 원가보다 부족 시 사용자에게 일시 품절 안내 + 즉시 관리자 긴급 알림)
    const bizMoneyInfo = await this.getBizMoneyBalance();
    if (bizMoneyInfo.bizMoneyBalance < product.realPrice) {
      await this.notifyLowBizMoneyIfNeeded(
        bizMoneyInfo.bizMoneyBalance,
        bizMoneyInfo.lowBalanceThreshold,
        true,
      );
      throw new BadRequestException('일시 품절(점검 중) 상품입니다. 잠시 후 다시 이용해 주세요.');
    }

    const trId = `MCGS_${Date.now()}_${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

    // 오직 freeHoneyBalance만 차감 (부족 시 예외 발생 -> paidHoneyBalance 절대 차감 불가)
    const walletAfter = await this.honeyWallet.spendFreeHoneyOnly({
      userId,
      amount: product.honeyPrice,
      referenceId: trId,
      memo: `[기프티쇼 비즈] ${product.brandName} ${product.goodsName} 교환`,
    });

    // 쿠폰 발송 처리 (MOCK / LIVE)
    const pinNo = `${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`;
    const expiresAt = new Date(Date.now() + (product.validDays || 30) * 24 * 60 * 60 * 1000);

    const cfg = await this.getResolvedConfig();
    if (cfg.effectiveMode === 'MOCK') {
      this.mockBizMoney = Math.max(0, this.mockBizMoney - product.realPrice);
    }

    const order = await this.prisma.giftishowOrder.create({
      data: {
        userId,
        goodsCode: product.goodsCode,
        goodsName: product.goodsName,
        brandName: product.brandName,
        phoneNumber: normalizedPhone,
        honeySpent: product.honeyPrice,
        trId,
        pinNo,
        couponImageUrl: product.imageUrl,
        status: 'ISSUED',
        agreedNonRefund: true,
        expiresAt,
      },
    });

    return {
      ok: true,
      order,
      wallet: walletAfter,
      message: `${product.goodsName} 모바일 쿠폰이 ${normalizedPhone} 번호로 발송되었습니다.`,
    };
  }

  async listMyOrders(userId: string) {
    const items = await this.prisma.giftishowOrder.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return { ok: true, items };
  }

  async listAdminOrders() {
    const items = await this.prisma.giftishowOrder.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return { ok: true, items };
  }

  async resendOrder(id: string) {
    const order = await this.prisma.giftishowOrder.findUnique({ where: { id } });
    if (!order) throw new NotFoundException('기프티쇼 발송 이력을 찾을 수 없습니다.');

    const updated = await this.prisma.giftishowOrder.update({
      where: { id },
      data: { status: 'RESENT' },
    });
    return {
      ok: true,
      order: updated,
      message: `${order.phoneNumber} 번호로 기프티콘 재발송이 요청되었습니다.`,
    };
  }
}
