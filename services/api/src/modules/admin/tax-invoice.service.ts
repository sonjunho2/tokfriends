import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { PrismaService } from 'nestjs-prisma';
import { AdminSettingsService } from './admin-settings.service';
import { SettlementService } from './settlement.service';

export type TaxAspProviderType = 'NONE' | 'POPBILL' | 'BAROBILL';
export type TaxAspModeType = 'TEST' | 'LIVE';

export interface TaxAspConfig {
  provider: TaxAspProviderType;
  linkId: string;
  secretKey: string;
  corpNum: string;
  ceoName: string;
  email: string;
  mode: TaxAspModeType;
}

export interface TaxInvoiceAspAdapter {
  readonly provider: 'POPBILL' | 'BAROBILL';
  issueInvoice(
    record: {
      id: string;
      periodMonth: string;
      businessName: string;
      businessNumber: string;
      ceoName?: string | null;
      email?: string | null;
      supplyAmount: number;
      taxAmount: number;
      totalAmount: number;
    },
    config: TaxAspConfig,
  ): Promise<{ ntsConfirmNum: string }>;
}

class PopbillAdapter implements TaxInvoiceAspAdapter {
  readonly provider = 'POPBILL' as const;

  async issueInvoice(
    record: Parameters<TaxInvoiceAspAdapter['issueInvoice']>[0],
    config: TaxAspConfig,
  ): Promise<{ ntsConfirmNum: string }> {
    const cleanCorpNum = config.corpNum.replace(/[^0-9]/g, '');
    const cleanInvoiceeNum = record.businessNumber.replace(/[^0-9]/g, '');
    if (!config.linkId || !config.secretKey || cleanCorpNum.length < 10) {
      throw new BadRequestException(
        '팝빌(Popbill) Link ID, Secret Key 및 공급자 사업자번호(10자리)를 먼저 설정해주세요.',
      );
    }
    if (cleanInvoiceeNum.length < 10) {
      throw new BadRequestException(
        `공급받는자(${record.businessName})의 사업자등록번호가 올바르지 않습니다.`,
      );
    }

    if (config.mode === 'TEST') {
      const stamp = Date.now().toString().slice(-8);
      return { ntsConfirmNum: `NTS-TEST-PB-${record.periodMonth.replace('-', '')}-${stamp}` };
    }

    const endpoint = process.env.POPBILL_API_URL || 'https://popbill.linkhub.co.kr/Taxinvoice/Issue';
    const payload = {
      LinkID: config.linkId,
      CorpNum: cleanCorpNum,
      MgtKey: `MOCCO-${record.periodMonth.replace('-', '')}-${record.id.slice(0, 8)}`,
      InvoicerCorpNum: cleanCorpNum,
      InvoicerCorpName: '주식회사 모꼬 (MOCCO)',
      InvoicerCEOName: config.ceoName || '대표자',
      InvoicerEmail: config.email || 'tax@mocco.app',
      InvoiceeCorpNum: cleanInvoiceeNum,
      InvoiceeCorpName: record.businessName,
      InvoiceeCEOName: record.ceoName || '대표자',
      InvoiceeEmail1: record.email || '',
      SupplyCostTotal: String(record.supplyAmount),
      TaxTotal: String(record.taxAmount),
      TotalAmount: String(record.totalAmount),
      TaxType: '과세',
      IssueType: '정발행',
      PurposeType: '영수',
      WriteDate: new Date().toISOString().slice(0, 10).replace(/-/g, ''),
    };

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.secretKey}`,
        'x-pb-linkid': config.linkId,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });

    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new BadRequestException(data?.message || `팝빌 API 발행 실패 (HTTP ${res.status})`);
    }
    return {
      ntsConfirmNum: String(data?.ntsConfirmNum || `NTS-PB-${Date.now()}`),
    };
  }
}

class BarobillAdapter implements TaxInvoiceAspAdapter {
  readonly provider = 'BAROBILL' as const;

  async issueInvoice(
    record: Parameters<TaxInvoiceAspAdapter['issueInvoice']>[0],
    config: TaxAspConfig,
  ): Promise<{ ntsConfirmNum: string }> {
    const cleanCorpNum = config.corpNum.replace(/[^0-9]/g, '');
    const cleanInvoiceeNum = record.businessNumber.replace(/[^0-9]/g, '');
    if (!config.linkId || !config.secretKey || cleanCorpNum.length < 10) {
      throw new BadRequestException(
        '바로빌(Barobill) Link ID, Secret Key 및 공급자 사업자번호(10자리)를 먼저 설정해주세요.',
      );
    }
    if (cleanInvoiceeNum.length < 10) {
      throw new BadRequestException(
        `공급받는자(${record.businessName})의 사업자등록번호가 올바르지 않습니다.`,
      );
    }

    if (config.mode === 'TEST') {
      const stamp = Date.now().toString().slice(-8);
      return { ntsConfirmNum: `NTS-TEST-BB-${record.periodMonth.replace('-', '')}-${stamp}` };
    }

    const endpoint = process.env.BAROBILL_API_URL || 'https://api.barobill.co.kr/TaxInvoice/RegistAndIssueTaxInvoice';
    const payload = {
      CERTKEY: config.secretKey,
      CorpNum: cleanCorpNum,
      LinkID: config.linkId,
      MgtKey: `MOCCO-${record.periodMonth.replace('-', '')}-${record.id.slice(0, 8)}`,
      InvoicerParty: {
        CorpNum: cleanCorpNum,
        CorpName: '주식회사 모꼬 (MOCCO)',
        CEOName: config.ceoName || '대표자',
        Email: config.email || 'tax@mocco.app',
      },
      InvoiceeParty: {
        CorpNum: cleanInvoiceeNum,
        CorpName: record.businessName,
        CEOName: record.ceoName || '대표자',
        Email: record.email || '',
      },
      AmountTotal: String(record.supplyAmount),
      TaxTotal: String(record.taxAmount),
      TotalAmount: String(record.totalAmount),
      TaxType: 1,
      PurposeType: 2,
    };

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-barobill-certkey': config.secretKey,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });

    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new BadRequestException(data?.message || `바로빌 API 발행 실패 (HTTP ${res.status})`);
    }
    return {
      ntsConfirmNum: String(data?.NTSSendKey || data?.ntsConfirmNum || `NTS-BB-${Date.now()}`),
    };
  }
}

@Injectable()
export class TaxInvoiceService implements OnModuleInit {
  private readonly logger = new Logger(TaxInvoiceService.name);
  private readonly adapters: Record<'POPBILL' | 'BAROBILL', TaxInvoiceAspAdapter> = {
    POPBILL: new PopbillAdapter(),
    BAROBILL: new BarobillAdapter(),
  };

  constructor(
    private readonly prisma: PrismaService,
    private readonly adminSettings: AdminSettingsService,
    private readonly settlementService: SettlementService,
  ) {}

  async onModuleInit() {
    await this.ensureTaxInvoiceTable();
  }

  private async ensureTaxInvoiceTable() {
    const statements = [
      `CREATE TABLE IF NOT EXISTS "TaxInvoiceRecord" (
        "id" TEXT NOT NULL,
        "periodMonth" TEXT NOT NULL,
        "targetType" TEXT NOT NULL,
        "targetId" TEXT NOT NULL,
        "businessName" TEXT NOT NULL,
        "businessNumber" TEXT NOT NULL,
        "ceoName" TEXT,
        "email" TEXT,
        "supplyAmount" INTEGER NOT NULL,
        "taxAmount" INTEGER NOT NULL,
        "totalAmount" INTEGER NOT NULL,
        "status" TEXT NOT NULL DEFAULT 'READY',
        "issueMethod" TEXT,
        "aspProvider" TEXT,
        "ntsConfirmNum" TEXT,
        "failReason" TEXT,
        "issuedAt" TIMESTAMP(3),
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "TaxInvoiceRecord_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE INDEX IF NOT EXISTS "TaxInvoiceRecord_periodMonth_targetType_targetId_idx" ON "TaxInvoiceRecord"("periodMonth", "targetType", "targetId");`,
    ];

    for (const sql of statements) {
      try {
        await this.prisma.$executeRawUnsafe(sql);
      } catch (err: any) {
        this.logger.warn(`ensureTaxInvoiceTable notice: ${err?.message || err}`);
      }
    }
  }

  async getAspConfig(): Promise<{
    provider: TaxAspProviderType;
    linkId: string;
    hasSecretKey: boolean;
    secretKeyMasked: string;
    corpNum: string;
    ceoName: string;
    email: string;
    mode: TaxAspModeType;
    isConfigured: boolean;
  }> {
    const [providerRaw, linkId, secretKey, corpNum, ceoName, email, modeRaw] = await Promise.all([
      this.adminSettings.getDecryptedSetting('tax_asp_provider'),
      this.adminSettings.getDecryptedSetting('tax_asp_link_id'),
      this.adminSettings.getDecryptedSetting('tax_asp_secret_key'),
      this.adminSettings.getDecryptedSetting('tax_asp_corp_num'),
      this.adminSettings.getDecryptedSetting('tax_asp_ceo_name'),
      this.adminSettings.getDecryptedSetting('tax_asp_email'),
      this.adminSettings.getDecryptedSetting('tax_asp_mode'),
    ]);

    const provider: TaxAspProviderType =
      providerRaw === 'POPBILL' || providerRaw === 'BAROBILL' ? providerRaw : 'NONE';
    const mode: TaxAspModeType = modeRaw === 'LIVE' ? 'LIVE' : 'TEST';
    const hasSecretKey = Boolean(secretKey && secretKey.trim());
    const cleanCorpNum = (corpNum || '').replace(/[^0-9]/g, '');
    const isConfigured =
      provider !== 'NONE' && Boolean(linkId?.trim()) && hasSecretKey && cleanCorpNum.length >= 10;

    return {
      provider,
      linkId: linkId || '',
      hasSecretKey,
      secretKeyMasked: hasSecretKey ? '********' : '',
      corpNum: corpNum || '',
      ceoName: ceoName || '',
      email: email || '',
      mode,
      isConfigured,
    };
  }

  private async getRawAspConfig(): Promise<TaxAspConfig> {
    const [providerRaw, linkId, secretKey, corpNum, ceoName, email, modeRaw] = await Promise.all([
      this.adminSettings.getDecryptedSetting('tax_asp_provider'),
      this.adminSettings.getDecryptedSetting('tax_asp_link_id'),
      this.adminSettings.getDecryptedSetting('tax_asp_secret_key'),
      this.adminSettings.getDecryptedSetting('tax_asp_corp_num'),
      this.adminSettings.getDecryptedSetting('tax_asp_ceo_name'),
      this.adminSettings.getDecryptedSetting('tax_asp_email'),
      this.adminSettings.getDecryptedSetting('tax_asp_mode'),
    ]);

    return {
      provider: providerRaw === 'POPBILL' || providerRaw === 'BAROBILL' ? providerRaw : 'NONE',
      linkId: linkId || '',
      secretKey: secretKey || '',
      corpNum: corpNum || '',
      ceoName: ceoName || '',
      email: email || '',
      mode: modeRaw === 'LIVE' ? 'LIVE' : 'TEST',
    };
  }

  async updateAspConfig(
    actorId: string,
    dto: {
      provider?: TaxAspProviderType;
      linkId?: string;
      secretKey?: string;
      corpNum?: string;
      ceoName?: string;
      email?: string;
      mode?: TaxAspModeType;
    },
  ) {
    const items: Array<{ id: string; value: string }> = [];
    if (dto.provider !== undefined) items.push({ id: 'tax_asp_provider', value: dto.provider });
    if (dto.linkId !== undefined) items.push({ id: 'tax_asp_link_id', value: dto.linkId.trim() });
    if (dto.secretKey !== undefined && dto.secretKey !== '********') {
      items.push({ id: 'tax_asp_secret_key', value: dto.secretKey.trim() });
    }
    if (dto.corpNum !== undefined) items.push({ id: 'tax_asp_corp_num', value: dto.corpNum.trim() });
    if (dto.ceoName !== undefined) items.push({ id: 'tax_asp_ceo_name', value: dto.ceoName.trim() });
    if (dto.email !== undefined) items.push({ id: 'tax_asp_email', value: dto.email.trim() });
    if (dto.mode !== undefined) items.push({ id: 'tax_asp_mode', value: dto.mode });

    if (items.length > 0) {
      await this.adminSettings.updateIntegrationsBulk(actorId || 'admin', items);
    }
    return this.getAspConfig();
  }

  private normalizeMonth(rawMonth?: string): string {
    if (rawMonth && /^\d{4}-\d{2}$/.test(rawMonth.trim())) {
      return rawMonth.trim();
    }
    const kstNow = new Date(Date.now() + 9 * 60 * 60 * 1000);
    return kstNow.toISOString().slice(0, 7);
  }

  private getMonthDateRange(month: string): { start: Date; end: Date } {
    const [y, m] = month.split('-').map((v) => Number(v));
    const start = new Date(Date.UTC(y, m - 1, 1, -9, 0, 0, 0)); // KST 00:00:00
    const end = new Date(Date.UTC(y, m, 1, -9, 0, 0, 0));
    return { start, end };
  }

  async getTaxSummary(rawMonth?: string) {
    await this.ensureTaxInvoiceTable();

    const periodMonth = this.normalizeMonth(rawMonth);
    const { start, end } = this.getMonthDateRange(periodMonth);

    const [aspStatus, escrowOrders, approvedMerchants, purchasesRes, settlementReqsRes] =
      await Promise.all([
        this.getAspConfig(),
        this.prisma.escrowOrder
          .findMany({
            where: {
              createdAt: { gte: start, lt: end },
              status: { in: ['COMPLETED', 'SHIPPED', 'PAID_ESCROW', 'ESCROW_HOLD'] },
            },
            include: {
              product: { select: { type: true, vendorCode: true } },
            },
          })
          .catch(() => []),
        this.prisma.merchant
          .findMany({
            where: { status: 'APPROVED' },
            include: {
              user: { select: { id: true, email: true } },
            },
          })
          .catch(() => []),
        this.settlementService.getPurchases({ limit: 500 }).catch(() => ({ items: [] })),
        this.settlementService.getSettlementRequests({ limit: 500 }).catch(() => ({ items: [] })),
      ]);

    // 1. 부가세 신고용 매출 vs 정산 예수금 분리
    let hqDirectSales = 0;
    let merchantCommissionFee = 0;
    let escrowCommissionFee = 0;
    let nonTaxableSettlementEscrow = 0;

    const merchantUserMap = new Map<string, any>(
      (approvedMerchants as any[]).map((m) => [m.userId, m]),
    );
    const merchantFeeAgg = new Map<string, number>();

    for (const order of escrowOrders) {
      const amount = Number(order.amount || 0);
      const platformFee = Number(order.platformFee || 0);
      const sellerPayout = Number(order.sellerPayout || Math.max(0, amount - platformFee));
      const isWholesale = Boolean(order.vendorCode || order.product?.vendorCode);
      const merchant = merchantUserMap.get(order.sellerId);

      if (isWholesale) {
        hqDirectSales += amount;
      } else if (merchant) {
        const fee = platformFee > 0 ? platformFee : Math.round(amount * (merchant.feeRate / 100));
        merchantCommissionFee += fee;
        nonTaxableSettlementEscrow += Math.max(0, amount - fee);
        if (order.status === 'COMPLETED') {
          merchantFeeAgg.set(merchant.id, (merchantFeeAgg.get(merchant.id) ?? 0) + fee);
        }
      } else if (order.product?.type === 'B2C_GROUP') {
        hqDirectSales += amount;
      } else {
        escrowCommissionFee += platformFee;
        nonTaxableSettlementEscrow += sellerPayout;
      }
    }

    const pointChargeSales = (purchasesRes.items || [])
      .filter((p) => {
        const dt = new Date(p.createdAt);
        return !Number.isNaN(dt.getTime()) && dt >= start && dt < end;
      })
      .reduce((sum, p) => sum + Number(p.amountKrw || 0), 0);

    const taxablePlatformNetSales =
      hqDirectSales + merchantCommissionFee + escrowCommissionFee + pointChargeSales;

    // 2. 입점사 세금계산서 발행 대상 동기화 (TaxInvoiceRecord)
    for (const merchant of approvedMerchants) {
      const totalCommission = merchantFeeAgg.get(merchant.id) ?? 0;
      if (totalCommission <= 0) continue;

      const supplyAmount = Math.round(totalCommission / 1.1);
      const taxAmount = totalCommission - supplyAmount;

      const existing = await this.prisma.taxInvoiceRecord.findFirst({
        where: {
          periodMonth,
          targetType: 'SELLER_FEE',
          targetId: merchant.id,
        },
      });

      if (!existing) {
        await this.prisma.taxInvoiceRecord.create({
          data: {
            periodMonth,
            targetType: 'SELLER_FEE',
            targetId: merchant.id,
            businessName: merchant.businessName,
            businessNumber: merchant.businessNumber,
            ceoName: merchant.representative,
            email: merchant.user?.email || null,
            supplyAmount,
            taxAmount,
            totalAmount: totalCommission,
            status: 'READY',
          },
        });
      } else if (existing.status === 'READY' && existing.totalAmount !== totalCommission) {
        await this.prisma.taxInvoiceRecord.update({
          where: { id: existing.id },
          data: {
            supplyAmount,
            taxAmount,
            totalAmount: totalCommission,
          },
        });
      }
    }

    const taxInvoices = await this.prisma.taxInvoiceRecord.findMany({
      where: { periodMonth },
      orderBy: [{ status: 'asc' }, { totalAmount: 'desc' }],
    });

    // 3. 스트리머 3.3% 원천징수 신고 대장
    const withholdingRecords = (settlementReqsRes.items || [])
      .filter((req) => {
        if (req.status === 'REJECTED' || req.status === 'CANCELLED') return false;
        const dt = new Date(req.processedAt || req.createdAt);
        return !Number.isNaN(dt.getTime()) && dt >= start && dt < end;
      })
      .map((req) => {
        const grossAmount = Number(req.krwAmount || 0);
        const incomeTax3Pct = Math.floor(grossAmount * 0.03);
        const localIncomeTax03Pct = Math.floor(grossAmount * 0.003);
        const totalTax33Pct = incomeTax3Pct + localIncomeTax03Pct;
        const netPayout = Math.max(0, grossAmount - totalTax33Pct);

        return {
          id: req.id,
          streamerName: req.activityAccount?.displayName || req.accountHolder || '크리에이터',
          handle: req.activityAccount?.handle || '-',
          accountHolder: req.accountHolder,
          bankName: req.bankName,
          accountNumber: req.accountNumber,
          status: req.status,
          grossAmount,
          incomeTax3Pct,
          localIncomeTax03Pct,
          totalTax33Pct,
          netPayout,
          processedAt: req.processedAt || req.createdAt,
        };
      });

    const withholdingSummary = withholdingRecords.reduce(
      (acc, r) => ({
        totalGross: acc.totalGross + r.grossAmount,
        totalIncomeTax3Pct: acc.totalIncomeTax3Pct + r.incomeTax3Pct,
        totalLocalTax03Pct: acc.totalLocalTax03Pct + r.localIncomeTax03Pct,
        totalTax33Pct: acc.totalTax33Pct + r.totalTax33Pct,
        totalNetPayout: acc.totalNetPayout + r.netPayout,
      }),
      {
        totalGross: 0,
        totalIncomeTax3Pct: 0,
        totalLocalTax03Pct: 0,
        totalTax33Pct: 0,
        totalNetPayout: 0,
      },
    );

    const totalInvoiceTargetAmount = taxInvoices.reduce((s, r) => s + r.totalAmount, 0);
    const pendingInvoiceCount = taxInvoices.filter((r) => r.status !== 'ISSUED').length;

    return {
      ok: true,
      periodMonth,
      aspStatus,
      kpis: {
        taxablePlatformNetSales,
        totalInvoiceTargetAmount,
        totalWithholdingTax33Pct: withholdingSummary.totalTax33Pct,
        pendingInvoiceCount,
      },
      vatSummary: {
        hqDirectSales,
        merchantCommissionFee,
        escrowCommissionFee,
        pointChargeSales,
        taxablePlatformNetSales,
        nonTaxableSettlementEscrow,
      },
      taxInvoices,
      withholdingRecords,
      withholdingSummary,
    };
  }

  async issueViaAsp(id: string) {
    await this.ensureTaxInvoiceTable();

    const record = await this.prisma.taxInvoiceRecord.findUnique({ where: { id } });
    if (!record) {
      throw new NotFoundException('세금계산서 발행 대상 내역을 찾을 수 없습니다.');
    }
    if (record.status === 'ISSUED') {
      return { ok: true, alreadyIssued: true, record };
    }

    const config = await this.getRawAspConfig();
    if (config.provider === 'NONE') {
      throw new BadRequestException(
        '전자세금계산서 ASP가 미설정 상태입니다. /api-manager에서 팝빌 또는 바로빌 API 키를 등록하거나 [수동 발행 완료]를 이용해주세요.',
      );
    }

    const adapter = this.adapters[config.provider];
    try {
      const { ntsConfirmNum } = await adapter.issueInvoice(record, config);
      const updated = await this.prisma.taxInvoiceRecord.update({
        where: { id },
        data: {
          status: 'ISSUED',
          issueMethod: 'ASP_API',
          aspProvider: config.provider,
          ntsConfirmNum,
          failReason: null,
          issuedAt: new Date(),
        },
      });
      return { ok: true, record: updated };
    } catch (err: any) {
      const failReason = err?.message || 'ASP 발행 오류';
      await this.prisma.taxInvoiceRecord.update({
        where: { id },
        data: {
          status: 'FAILED',
          aspProvider: config.provider,
          failReason,
        },
      });
      throw err;
    }
  }

  async batchIssueViaAsp(ids: string[]) {
    if (!Array.isArray(ids) || ids.length === 0) {
      throw new BadRequestException('일괄 발행할 세금계산서 항목을 1개 이상 선택해주세요.');
    }

    const config = await this.getRawAspConfig();
    if (config.provider === 'NONE') {
      throw new BadRequestException(
        '전자세금계산서 ASP가 미설정 상태입니다. /api-manager에서 팝빌 또는 바로빌 API 키를 먼저 설정해주세요.',
      );
    }

    let issuedCount = 0;
    let failedCount = 0;
    const errors: string[] = [];

    for (const id of ids) {
      try {
        await this.issueViaAsp(id);
        issuedCount += 1;
      } catch (err: any) {
        failedCount += 1;
        errors.push(`${id}: ${err?.message || '실패'}`);
      }
    }

    return {
      ok: true,
      issuedCount,
      failedCount,
      errors,
    };
  }

  async markManualIssued(id: string, ntsConfirmNum?: string) {
    await this.ensureTaxInvoiceTable();

    const record = await this.prisma.taxInvoiceRecord.findUnique({ where: { id } });
    if (!record) {
      throw new NotFoundException('세금계산서 발행 대상 내역을 찾을 수 없습니다.');
    }

    const updated = await this.prisma.taxInvoiceRecord.update({
      where: { id },
      data: {
        status: 'ISSUED',
        issueMethod: 'HOMETAX_MANUAL',
        ntsConfirmNum: ntsConfirmNum?.trim() || `HOMETAX-MANUAL-${record.periodMonth.replace('-', '')}`,
        failReason: null,
        issuedAt: new Date(),
      },
    });

    return { ok: true, record: updated };
  }
}
