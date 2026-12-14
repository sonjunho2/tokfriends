import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from 'nestjs-prisma';
import {
  decryptAdminSettingValue,
  encryptAdminSettingValue,
} from '../admin/admin-settings.crypto';
import { HoneyWalletService } from './honey-wallet.service';

export type OfferwallProviderCode = 'PINCRUX' | 'ADFORUS' | 'ADPOPCORN' | 'BUZZVIL';

const DEFAULT_OFFERWALLS: Array<{
  providerCode: OfferwallProviderCode;
  displayName: string;
  description: string;
  webviewUrlTemplate: string;
  payoutRatePercent: number;
  supportWeb: boolean;
  sortOrder: number;
}> = [
  {
    providerCode: 'PINCRUX',
    displayName: '핀크럭스 (Pincrux) 무료 충전소',
    description: '앱 설치, SNS 구독, 쇼핑 미션 참여 시 무료 꿀떡 즉시 적립',
    webviewUrlTemplate: 'https://m.pincrux.com/offerwall?pubkey={appKey}&usrkey={userId}',
    payoutRatePercent: 45,
    supportWeb: true,
    sortOrder: 1,
  },
  {
    providerCode: 'ADFORUS',
    displayName: '애드포러스 (그린피) 미션 충전소',
    description: '간단한 클릭·구독·참여형 이벤트로 무료 꿀떡 적립',
    webviewUrlTemplate: 'https://api.greenp.kr/offerwall?appcode={appKey}&id={userId}',
    payoutRatePercent: 45,
    supportWeb: true,
    sortOrder: 2,
  },
  {
    providerCode: 'ADPOPCORN',
    displayName: '애드팝콘 (Adpopcorn) 오퍼월',
    description: '모바일 앱 전용 대규모 CPA 미션 리워드',
    webviewUrlTemplate: 'https://offerwall.adpopcorn.com?appkey={appKey}&usn={userId}',
    payoutRatePercent: 45,
    supportWeb: false,
    sortOrder: 3,
  },
  {
    providerCode: 'BUZZVIL',
    displayName: '버즈빌 (Buzzvil) 포인트 허브',
    description: '잠금화면·모바일 미션 참여형 리워드 충전소',
    webviewUrlTemplate: 'https://hub.buzzvil.com/offerwall?app_id={appKey}&user_id={userId}',
    payoutRatePercent: 45,
    supportWeb: false,
    sortOrder: 4,
  },
];

@Injectable()
export class OfferwallService implements OnModuleInit {
  private readonly logger = new Logger(OfferwallService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly honeyWallet: HoneyWalletService,
  ) {}

  async onModuleInit() {
    await this.honeyWallet.ensureHoneySchema();
    await this.ensureSeedOfferwalls();
  }

  private maskSecret(value?: string | null): string {
    if (!value) return '';
    if (value.length <= 4) return '****';
    if (value.length <= 8) return `${value.slice(0, 2)}****${value.slice(-2)}`;
    return `${value.slice(0, 4)}****${value.slice(-4)}`;
  }

  private safeDecrypt(encrypted?: string | null, providerCode?: string): string {
    if (!encrypted || !providerCode) return '';
    try {
      return decryptAdminSettingValue(encrypted, `offerwall:${providerCode}:secretKey`);
    } catch {
      return '';
    }
  }

  private normalizeProviderCode(raw: string): OfferwallProviderCode {
    const upper = String(raw || '').trim().toUpperCase();
    if (upper === 'PINCRUX' || upper === 'ADFORUS' || upper === 'ADPOPCORN' || upper === 'BUZZVIL') {
      return upper;
    }
    throw new BadRequestException(`지원하지 않는 오퍼월 매체 코드입니다: ${raw}`);
  }

  async ensureSeedOfferwalls() {
    try {
      for (const item of DEFAULT_OFFERWALLS) {
        await this.prisma.offerwallProviderConfig.upsert({
          where: { providerCode: item.providerCode },
          update: {},
          create: {
            providerCode: item.providerCode,
            displayName: item.displayName,
            description: item.description,
            isEnabled: false, // 앱 심사 중 기본 OFF
            supportWeb: item.supportWeb,
            webviewUrlTemplate: item.webviewUrlTemplate,
            payoutRatePercent: item.payoutRatePercent,
            sortOrder: item.sortOrder,
          },
        });
      }
    } catch (err: any) {
      this.logger.warn(`ensureSeedOfferwalls notice: ${err?.message || err}`);
    }
  }

  private buildWebviewUrl(template: string | null | undefined, appKey: string | null | undefined, userId: string): string {
    const base = template || '';
    return base
      .replace(/\{appKey\}/gi, encodeURIComponent(appKey || 'DEMO_APP_KEY'))
      .replace(/\{userId\}/gi, encodeURIComponent(userId || 'guest'));
  }

  async listAdminOfferwalls() {
    await this.ensureSeedOfferwalls();
    const rows = await this.prisma.offerwallProviderConfig.findMany({
      orderBy: { sortOrder: 'asc' },
    });
    return {
      ok: true,
      items: rows.map((row) => {
        const plainSecret = this.safeDecrypt(row.secretKey, row.providerCode);
        return {
          id: row.id,
          providerCode: row.providerCode,
          displayName: row.displayName,
          description: row.description || '',
          isEnabled: row.isEnabled,
          supportWeb: row.supportWeb,
          appKey: row.appKey || '',
          hasSecretKey: Boolean(plainSecret),
          secretKeyMasked: this.maskSecret(plainSecret),
          webviewUrlTemplate: row.webviewUrlTemplate || '',
          payoutRatePercent: row.payoutRatePercent,
          sortOrder: row.sortOrder,
          lastTestedAt: row.lastTestedAt?.toISOString() ?? null,
        };
      }),
    };
  }

  async updateOfferwall(
    rawProvider: string,
    body: {
      isEnabled?: boolean;
      supportWeb?: boolean;
      displayName?: string;
      description?: string;
      appKey?: string;
      secretKey?: string;
      webviewUrlTemplate?: string;
      payoutRatePercent?: number;
    },
  ) {
    const providerCode = this.normalizeProviderCode(rawProvider);
    await this.ensureSeedOfferwalls();

    const existing = await this.prisma.offerwallProviderConfig.findUnique({
      where: { providerCode },
    });
    if (!existing) throw new NotFoundException('오퍼월 설정을 찾을 수 없습니다.');

    const data: any = {};
    if (body.isEnabled !== undefined) data.isEnabled = Boolean(body.isEnabled);
    if (body.supportWeb !== undefined) data.supportWeb = Boolean(body.supportWeb);
    if (body.displayName !== undefined) data.displayName = body.displayName.trim() || existing.displayName;
    if (body.description !== undefined) data.description = body.description.trim();
    if (body.appKey !== undefined) data.appKey = body.appKey.trim();
    if (body.webviewUrlTemplate !== undefined) data.webviewUrlTemplate = body.webviewUrlTemplate.trim();
    if (body.payoutRatePercent !== undefined) {
      data.payoutRatePercent = Math.max(10, Math.min(90, Math.floor(Number(body.payoutRatePercent))));
    }
    if (body.secretKey !== undefined && body.secretKey.trim() !== '' && !body.secretKey.includes('****')) {
      data.secretKey = encryptAdminSettingValue(body.secretKey.trim(), `offerwall:${providerCode}:secretKey`);
    }

    await this.prisma.offerwallProviderConfig.update({
      where: { providerCode },
      data,
    });

    const list = await this.listAdminOfferwalls();
    return {
      ok: true,
      data: list.items.find((i) => i.providerCode === providerCode),
    };
  }

  async testOfferwall(rawProvider: string) {
    const providerCode = this.normalizeProviderCode(rawProvider);
    await this.ensureSeedOfferwalls();
    const row = await this.prisma.offerwallProviderConfig.findUnique({
      where: { providerCode },
    });
    if (!row) throw new NotFoundException('오퍼월 매체를 찾을 수 없습니다.');

    const sampleUserId = 'test_user_01';
    const sampleUrl = this.buildWebviewUrl(row.webviewUrlTemplate, row.appKey, sampleUserId);
    const sampleGrossAmount = 1000;
    const simulatedAward = Math.floor((sampleGrossAmount * (row.payoutRatePercent ?? 45)) / 100);

    await this.prisma.offerwallProviderConfig.update({
      where: { providerCode },
      data: { lastTestedAt: new Date() },
    });

    return {
      ok: true,
      providerCode,
      isEnabled: row.isEnabled,
      sampleWebviewUrl: sampleUrl,
      payoutRatePercent: row.payoutRatePercent,
      simulatedGrossAmount: sampleGrossAmount,
      simulatedAwardHoney: simulatedAward,
      message: `[${row.displayName}] URL 파싱 및 정산 시뮬레이션 성공 (광고 단가 1,000원 × ${row.payoutRatePercent}% = +${simulatedAward} 무료 꿀떡)`,
    };
  }

  /**
   * 앱·웹 공용 활성 오퍼월 목록 조회 (Secret Key 절대 미노출)
   */
  async listPublicOfferwalls(userId: string, platform?: 'app' | 'web') {
    await this.ensureSeedOfferwalls();
    const where: any = { isEnabled: true };
    if (platform === 'web') {
      where.supportWeb = true;
    }

    const rows = await this.prisma.offerwallProviderConfig.findMany({
      where,
      orderBy: { sortOrder: 'asc' },
    });

    return {
      ok: true,
      items: rows.map((row) => ({
        providerCode: row.providerCode,
        displayName: row.displayName,
        description: row.description || '',
        supportWeb: row.supportWeb,
        payoutRatePercent: row.payoutRatePercent,
        webviewUrl: this.buildWebviewUrl(row.webviewUrlTemplate, row.appKey, userId),
      })),
    };
  }

  /**
   * 오퍼월 서버 Postback 검증 및 정산 단가 × payoutRatePercent 적립 (멱등성 보장)
   */
  async handlePostback(
    rawProvider: string,
    payload: {
      userId?: string;
      transactionId?: string;
      rewardAmount?: number;
      grossAmount?: number;
      campaignName?: string;
      signature?: string;
      token?: string;
    },
  ) {
    const providerCode = this.normalizeProviderCode(rawProvider);
    await this.ensureSeedOfferwalls();

    const row = await this.prisma.offerwallProviderConfig.findUnique({
      where: { providerCode },
    });
    if (!row || !row.isEnabled) {
      throw new BadRequestException(`[${providerCode}] 현재 비활성화된 오퍼월 매체입니다.`);
    }

    const userId = String(payload.userId || '').trim();
    const transactionId = String(payload.transactionId || '').trim();
    if (!userId || !transactionId) {
      throw new BadRequestException('오퍼월 Postback 필수 파라미터(userId, transactionId)가 누락되었습니다.');
    }

    const secretKey = this.safeDecrypt(row.secretKey, providerCode);
    if (secretKey && process.env.OFFERWALL_SIG_ENFORCE !== 'false') {
      const expectedHmac = crypto
        .createHmac('sha256', secretKey)
        .update(`${userId}:${transactionId}`)
        .digest('hex');
      const provided = String(payload.signature || payload.token || '').trim();
      const safeEq = (a: string, b: string) => {
        const bufA = Buffer.from(a);
        const bufB = Buffer.from(b);
        return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
      };
      if (!provided || (!safeEq(provided, secretKey) && !safeEq(provided, expectedHmac))) {
        throw new BadRequestException('오퍼월 Postback 서명/토큰 검증에 실패했습니다.');
      }
    }

    const dedupeKey = `${providerCode}:${transactionId}`;
    const existing = await this.prisma.rewardEventLog.findUnique({
      where: { transactionId: dedupeKey },
    });
    if (existing) {
      return { ok: true, duplicated: true, message: '이미 처리된 오퍼월 트랜잭션입니다.' };
    }

    const grossAmount = Math.max(0, Number(payload.grossAmount ?? payload.rewardAmount ?? 0));
    const payoutRate = row.payoutRatePercent ?? 45;
    const awardHoney = Math.floor((grossAmount * payoutRate) / 100);
    if (awardHoney <= 0) {
      throw new BadRequestException('적립할 무료 꿀떡 수량이 0 이하입니다.');
    }

    const todayStr = this.honeyWallet.getKstDateString();
    const walletRes = await this.honeyWallet.awardFreeHoney({
      userId,
      amount: awardHoney,
      source: `OFFERWALL_${providerCode}`,
      kind: 'OFFERWALL',
      referenceId: transactionId,
      idempotencyKey: `offerwall:${dedupeKey}`,
      memo: `[${row.displayName}] ${payload.campaignName || '미션 완료'} (${grossAmount.toLocaleString()}원 × ${payoutRate}% = +${awardHoney} 무료 꿀떡)`,
    });

    await this.prisma.rewardEventLog.create({
      data: {
        userId,
        eventType: 'OFFERWALL',
        eventDate: todayStr,
        pointsAwarded: awardHoney,
        transactionId: dedupeKey,
        metadata: {
          providerCode,
          grossAmount,
          payoutRatePercent: payoutRate,
          campaignName: payload.campaignName,
        },
      },
    });

    return {
      ok: true,
      providerCode,
      grossAmount,
      payoutRatePercent: payoutRate,
      rewardPoints: awardHoney,
      wallet: walletRes,
    };
  }
}
