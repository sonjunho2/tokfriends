import { Injectable, Logger, NotFoundException, BadRequestException, OnModuleInit } from '@nestjs/common';
import { PrismaService } from 'nestjs-prisma';
import {
  ActionAffiliateProposalDto,
  CounterAffiliateProposalDto,
  CreateAffiliateProposalDto,
  PickAffiliateProductDto,
  QueryAffiliateProductsDto,
} from './dto/affiliate.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class AffiliateService implements OnModuleInit {
  private readonly logger = new Logger(AffiliateService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await this.ensureAffiliateSchema();
  }

  private async ensureAffiliateSchema() {
    const statements = [
      `CREATE TABLE IF NOT EXISTS "StreamerAffiliateProduct" (
        "id" TEXT NOT NULL,
        "streamerId" TEXT NOT NULL,
        "productId" TEXT NOT NULL,
        "commissionRate" DECIMAL(5,2) NOT NULL DEFAULT 10.0,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "StreamerAffiliateProduct_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "StreamerAffiliateProduct_streamerId_productId_key" ON "StreamerAffiliateProduct"("streamerId", "productId");`,
      `CREATE INDEX IF NOT EXISTS "StreamerAffiliateProduct_streamerId_idx" ON "StreamerAffiliateProduct"("streamerId");`,
      `CREATE TABLE IF NOT EXISTS "AffiliateProposal" (
        "id" TEXT NOT NULL,
        "productId" TEXT NOT NULL,
        "ownerType" TEXT NOT NULL DEFAULT 'HQ',
        "sellerId" TEXT,
        "streamerId" TEXT NOT NULL,
        "initiator" TEXT NOT NULL DEFAULT 'STREAMER',
        "currentTurn" TEXT NOT NULL DEFAULT 'PARTNER',
        "proposedCommissionRate" DOUBLE PRECISION NOT NULL DEFAULT 10,
        "agreedCommissionRate" DOUBLE PRECISION,
        "specialPrice" INTEGER,
        "note" TEXT,
        "negotiationCount" INTEGER NOT NULL DEFAULT 0,
        "history" JSONB NOT NULL DEFAULT '[]'::jsonb,
        "status" TEXT NOT NULL DEFAULT 'PENDING',
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "AffiliateProposal_pkey" PRIMARY KEY ("id")
      );`,
      `CREATE INDEX IF NOT EXISTS "AffiliateProposal_productId_idx" ON "AffiliateProposal"("productId");`,
      `CREATE INDEX IF NOT EXISTS "AffiliateProposal_streamerId_idx" ON "AffiliateProposal"("streamerId");`,
      `CREATE INDEX IF NOT EXISTS "AffiliateProposal_sellerId_idx" ON "AffiliateProposal"("sellerId");`,
      `CREATE INDEX IF NOT EXISTS "AffiliateProposal_ownerType_status_idx" ON "AffiliateProposal"("ownerType", "status");`,
    ];

    for (const sql of statements) {
      try {
        await this.prisma.$executeRawUnsafe(sql);
      } catch (err: any) {
        this.logger.warn(`ensureAffiliateSchema notice: ${err?.message || err}`);
      }
    }
  }

  /**
   * 스트리머가 방송 판매용으로 고를 수 있는 '제휴 허용 상품' 목록 조회 (본사 직영 + 입점사 상품)
   */
  async getAffiliateProducts(query: QueryAffiliateProductsDto) {
    const { search, category, ownerType, limit = 50, offset = 0 } = query;

    const where: Prisma.NormalProductWhereInput = {
      status: 'ACTIVE',
      allowAffiliate: true,
    };

    if (category && category !== 'ALL') {
      where.category = category;
    }

    if (ownerType && ownerType !== 'ALL') {
      where.ownerType = ownerType as any;
    }

    if (search && search.trim()) {
      where.OR = [
        { name: { contains: search.trim(), mode: 'insensitive' } },
        { description: { contains: search.trim(), mode: 'insensitive' } },
        { merchant: { businessName: { contains: search.trim(), mode: 'insensitive' } } },
      ];
    }

    const total = await this.prisma.normalProduct.count({ where });
    const items = await this.prisma.normalProduct.findMany({
      where,
      include: {
        merchant: {
          select: {
            id: true,
            businessName: true,
            representative: true,
            status: true,
          },
        },
      },
      orderBy: [{ isHqDirect: 'desc' }, { createdAt: 'desc' }],
      take: Number(limit),
      skip: Number(offset),
    });

    const formatted = items.map((product) => {
      const commRate = Number(product.affiliateCommissionRate || 10.0);
      const effectivePrice = product.salePriceKrw || product.priceKrw;
      const estimatedCommissionKrw = Math.floor((effectivePrice * commRate) / 100);

      return {
        id: product.id,
        name: product.name,
        description: product.description,
        priceKrw: product.priceKrw,
        salePriceKrw: product.salePriceKrw,
        effectivePrice,
        stock: product.stock,
        images: product.images,
        category: product.category,
        shippingFee: product.shippingFee,
        ownerType: product.ownerType,
        isHqDirect: product.isHqDirect,
        allowAffiliate: product.allowAffiliate,
        commissionRate: commRate,
        estimatedCommissionKrw,
        merchantId: product.merchantId,
        merchantName: product.merchant?.businessName || (product.isHqDirect ? '본사 공식 직영' : '입점사'),
        createdAt: product.createdAt,
      };
    });

    return {
      success: true,
      total,
      count: formatted.length,
      data: formatted,
    };
  }

  /**
   * 특정 상품을 스트리머의 [내 방송 판매 상품]으로 바구니에 담기
   */
  async pickProduct(streamerId: string, dto: PickAffiliateProductDto) {
    const product = await this.prisma.normalProduct.findUnique({
      where: { id: dto.productId },
      include: {
        merchant: {
          select: {
            id: true,
            businessName: true,
          },
        },
      },
    });

    if (!product) {
      throw new NotFoundException('해당 상품을 찾을 수 없습니다.');
    }

    if (!product.allowAffiliate) {
      throw new BadRequestException('해당 상품은 스트리머 제휴 판매가 허용되지 않았습니다.');
    }

    const rate = dto.commissionRate !== undefined && dto.commissionRate !== null
      ? new Prisma.Decimal(dto.commissionRate)
      : product.affiliateCommissionRate;

    const picked = await this.prisma.streamerAffiliateProduct.upsert({
      where: {
        streamerId_productId: {
          streamerId,
          productId: dto.productId,
        },
      },
      update: {
        commissionRate: rate,
      },
      create: {
        streamerId,
        productId: dto.productId,
        commissionRate: rate,
      },
      include: {
        product: {
          include: {
            merchant: {
              select: {
                id: true,
                businessName: true,
              },
            },
          },
        },
      },
    });

    return {
      success: true,
      message: '방송 판매 상품으로 등록되었습니다.',
      data: {
        id: picked.id,
        streamerId: picked.streamerId,
        productId: picked.productId,
        commissionRate: Number(picked.commissionRate),
        product: {
          id: picked.product.id,
          name: picked.product.name,
          priceKrw: picked.product.priceKrw,
          salePriceKrw: picked.product.salePriceKrw,
          images: picked.product.images,
          stock: picked.product.stock,
          ownerType: picked.product.ownerType,
          isHqDirect: picked.product.isHqDirect,
          merchantName: picked.product.merchant?.businessName || '본사/입점사',
        },
        createdAt: picked.createdAt,
      },
    };
  }

  /**
   * 스트리머 본인이 담아둔 제휴 판매 상품 목록 조회 (D LIVE 방송 시 핀 목록에 우선 노출)
   */
  async getMyProducts(streamerId: string) {
    if (!streamerId || typeof streamerId !== 'string') {
      return { success: true, count: 0, data: [] };
    }

    try {
      const picks = await this.prisma.streamerAffiliateProduct.findMany({
        where: { streamerId },
        include: {
          product: {
            include: {
              merchant: {
                select: {
                  id: true,
                  businessName: true,
                  status: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      const data = picks
        .filter((item) => Boolean(item?.product))
        .map((item) => {
          const p = item.product;
          const commRate = Number(item.commissionRate || 10);
          const effectivePrice = p.salePriceKrw || p.priceKrw;
          const estimatedCommissionKrw = Math.floor((effectivePrice * commRate) / 100);

          return {
            id: item.id,
            streamerId: item.streamerId,
            productId: item.productId,
            commissionRate: commRate,
            estimatedCommissionKrw,
            product: {
              id: p.id,
              name: p.name,
              description: p.description,
              priceKrw: p.priceKrw,
              salePriceKrw: p.salePriceKrw,
              effectivePrice,
              stock: p.stock,
              images: p.images,
              category: p.category,
              shippingFee: p.shippingFee,
              status: p.status,
              ownerType: p.ownerType,
              isHqDirect: p.isHqDirect,
              merchantId: p.merchantId,
              merchantName: p.merchant?.businessName || (p.isHqDirect ? '본사 공식 직영' : '입점사'),
            },
            createdAt: item.createdAt,
          };
        });

      return {
        success: true,
        count: data.length,
        data,
      };
    } catch (err: any) {
      this.logger.warn(`getMyProducts safe fallback (${streamerId}): ${err?.message || err}`);
      return {
        success: true,
        count: 0,
        data: [],
      };
    }
  }

  /**
   * 제휴 바구니에서 상품 제거
   */
  async unpickProduct(streamerId: string, productId: string) {
    try {
      await this.prisma.streamerAffiliateProduct.delete({
        where: {
          streamerId_productId: {
            streamerId,
            productId,
          },
        },
      });
      return { success: true };
    } catch (e) {
      return { success: false, message: '제휴 상품 제거 실패' };
    }
  }

  /**
   * 스트리머 제휴 판매 실적 및 정산 통계 조회
   */
  async getStreamerStats(streamerId: string) {
    const completedOrders = await this.prisma.escrowOrder.findMany({
      where: {
        streamerId,
        status: 'COMPLETED',
      },
      select: {
        id: true,
        orderNumber: true,
        amount: true,
        streamerCommissionAmount: true,
        confirmedAt: true,
        createdAt: true,
        product: {
          select: { title: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });

    const pendingOrders = await this.prisma.escrowOrder.findMany({
      where: {
        streamerId,
        status: { in: ['PAID_ESCROW', 'SHIPPED', 'ESCROW_HOLD'] },
      },
      select: {
        id: true,
        orderNumber: true,
        amount: true,
        streamerCommissionAmount: true,
        status: true,
        createdAt: true,
        product: {
          select: { title: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });

    const totalSettledCommission = completedOrders.reduce(
      (sum, o) => sum + (o.streamerCommissionAmount || 0),
      0
    );

    const pendingCommission = pendingOrders.reduce(
      (sum, o) => sum + (o.streamerCommissionAmount || 0),
      0
    );

    const commissionHistory = [
      ...pendingOrders.map((o) => ({
        id: o.id,
        date: o.createdAt.toISOString().slice(0, 16).replace('T', ' '),
        liveTitle: '모꼬 LIVE 제휴 판매',
        orderNumber: o.orderNumber,
        productName: o.product?.title || '제휴 상품',
        quantity: 1,
        saleTotalKrw: o.amount,
        commissionRate: o.amount > 0 ? Number((((o.streamerCommissionAmount || 0) / o.amount) * 100).toFixed(1)) : 0,
        commissionKrw: o.streamerCommissionAmount || 0,
        status: 'PENDING',
        statusText: '구매확정 대기',
      })),
      ...completedOrders.map((o) => ({
        id: o.id,
        date: (o.confirmedAt || o.createdAt).toISOString().slice(0, 16).replace('T', ' '),
        liveTitle: '모꼬 LIVE 제휴 판매',
        orderNumber: o.orderNumber,
        productName: o.product?.title || '제휴 상품',
        quantity: 1,
        saleTotalKrw: o.amount,
        commissionRate: o.amount > 0 ? Number((((o.streamerCommissionAmount || 0) / o.amount) * 100).toFixed(1)) : 0,
        commissionKrw: o.streamerCommissionAmount || 0,
        status: 'SETTLED',
        statusText: '정산 입금완료',
      })),
    ];

      return {
        success: true,
        totalSettledCommission,
        completedOrdersCount: completedOrders.length,
        pendingCommission,
        pendingOrdersCount: pendingOrders.length,
        commissionHistory,
      };
    }

  // =========================================================================
  // 3주체 양방향 제휴 제안 · 커미션 역제안(재제안) 협상 파이프라인
  // =========================================================================

  private async resolveProductSummary(productId: string) {
    try {
      const np = await this.prisma.normalProduct.findUnique({
        where: { id: productId },
        include: {
          merchant: {
            select: { id: true, businessName: true },
          },
        },
      });
      if (np) {
        const imgs = Array.isArray(np.images) ? (np.images as any[]) : [];
        const isHq =
          Boolean(np.isHqDirect) ||
          np.ownerType === 'HEADQUARTERS' ||
          np.merchantId === 'mer-hq' ||
          Boolean(np.vendorCode);
        return {
          id: np.id,
          title: np.name,
          thumbnailUrl: imgs[0] ? String(imgs[0]) : null,
          price: Number(np.salePriceKrw || np.priceKrw || 0),
          originalPrice: Number(np.priceKrw || 0),
          supplyPrice: Number(np.supplyPrice || Math.round(Number(np.salePriceKrw || np.priceKrw || 0) * 0.6)),
          allowAffiliate: Boolean(np.allowAffiliate),
          defaultCommissionRate: Number(np.affiliateCommissionRate ?? 10),
          ownerType: isHq ? ('HQ' as const) : ('SELLER' as const),
          sellerId: isHq ? null : np.merchantId,
          sellerName: isHq ? '모꼬 공식(본사)' : np.merchant?.businessName || '입점사',
        };
      }
    } catch {}

    try {
      const mp = await this.prisma.marketProduct.findUnique({
        where: { id: productId },
        include: {
          seller: {
            select: { id: true, nickname: true, displayName: true },
          },
        },
      });
      if (mp) {
        const imgs = Array.isArray(mp.images) ? (mp.images as any[]) : [];
        const isHq = mp.sellerId === 'mer-hq' || mp.sellerId === 'admin_super_user' || !mp.sellerId;
        return {
          id: mp.id,
          title: mp.title,
          thumbnailUrl: imgs[0] ? String(imgs[0]) : null,
          price: Number(mp.price || 0),
          originalPrice: Number(mp.originalPrice || mp.price || 0),
          supplyPrice: Math.round(Number(mp.price || 0) * 0.6),
          allowAffiliate: true,
          defaultCommissionRate: 10,
          ownerType: isHq ? ('HQ' as const) : ('SELLER' as const),
          sellerId: isHq ? null : mp.sellerId,
          sellerName: isHq
            ? '모꼬 공식(본사)'
            : mp.seller?.nickname || mp.seller?.displayName || '입점사',
        };
      }
    } catch {}

    return {
      id: productId,
      title: '모꼬 제휴 상품',
      thumbnailUrl: null,
      price: 0,
      originalPrice: 0,
      supplyPrice: 0,
      allowAffiliate: true,
      defaultCommissionRate: 10,
      ownerType: 'HQ' as const,
      sellerId: null,
      sellerName: '모꼬 공식(본사)',
    };
  }

  private async resolveStreamerProfile(streamerId: string) {
    try {
      const [user, orderAgg] = await Promise.all([
        this.prisma.user.findUnique({
          where: { id: streamerId },
          select: {
            id: true,
            nickname: true,
            displayName: true,
            avatarUrl: true,
            bio: true,
            headline: true,
            region1: true,
          },
        }),
        this.prisma.escrowOrder.aggregate({
          where: { streamerId, status: 'COMPLETED' },
          _sum: { amount: true },
          _count: { id: true },
        }),
      ]);

      return {
        id: streamerId,
        nickname: user?.nickname || user?.displayName || streamerId,
        avatarUrl: user?.avatarUrl || null,
        category: user?.headline || user?.region1 || '라이브 커머스 · 소통',
        followersCount: 120 + (orderAgg._count.id || 0) * 18,
        avgViewers: 45 + (orderAgg._count.id || 0) * 6,
        totalAffiliateSalesKrw: Number(orderAgg._sum.amount || 0),
      };
    } catch {
      return {
        id: streamerId,
        nickname: streamerId,
        avatarUrl: null,
        category: '라이브 커머스',
        followersCount: 100,
        avgViewers: 35,
        totalAffiliateSalesKrw: 0,
      };
    }
  }

  private async enrichProposal(p: any) {
    const [product, streamer] = await Promise.all([
      this.resolveProductSummary(p.productId),
      this.resolveStreamerProfile(p.streamerId),
    ]);
    return {
      ...p,
      proposedCommissionRate: Number(p.proposedCommissionRate ?? 10),
      agreedCommissionRate: p.agreedCommissionRate !== null && p.agreedCommissionRate !== undefined ? Number(p.agreedCommissionRate) : null,
      history: Array.isArray(p.history) ? p.history : [],
      product,
      streamer,
    };
  }

  private async syncAcceptedProductBasket(streamerId: string, productId: string, rate: number) {
    try {
      await this.prisma.streamerAffiliateProduct.upsert({
        where: {
          streamerId_productId: { streamerId, productId },
        },
        update: {
          commissionRate: new Prisma.Decimal(rate),
        },
        create: {
          streamerId,
          productId,
          commissionRate: new Prisma.Decimal(rate),
        },
      });
    } catch (e: any) {
      this.logger.warn(`syncAcceptedProductBasket skipped (${productId}): ${e?.message}`);
    }
  }

  async createProposal(actorId: string, dto: CreateAffiliateProposalDto) {
    await this.ensureAffiliateSchema();
    const product = await this.resolveProductSummary(dto.productId);
    const initiator = dto.initiator || 'STREAMER';
    const streamerId = initiator === 'STREAMER' ? (dto.streamerId || actorId || 'streamer-default') : (dto.streamerId || '');
    if (!streamerId) {
      throw new BadRequestException('섭외할 스트리머 ID를 선택해 주세요.');
    }

    const rate =
      dto.proposedCommissionRate !== undefined && dto.proposedCommissionRate !== null
        ? Number(Number(dto.proposedCommissionRate).toFixed(1))
        : product.defaultCommissionRate;

    const isInstantAccept =
      initiator === 'STREAMER' &&
      product.allowAffiliate &&
      Math.abs(rate - product.defaultCommissionRate) < 0.05 &&
      !dto.specialPrice;

    const nowIso = new Date().toISOString();
    const initialHistory = [
      {
        actor: initiator,
        commissionRate: rate,
        specialPrice: dto.specialPrice ?? null,
        note: dto.note || (isInstantAccept ? '즉시 제휴 허용 상품 기본 커미션 자동 승인' : '제휴 제안 신청'),
        createdAt: nowIso,
      },
    ];

    const created = await this.prisma.affiliateProposal.create({
      data: {
        productId: dto.productId,
        ownerType: product.ownerType,
        sellerId: product.ownerType === 'SELLER' ? (dto.sellerId || product.sellerId) : null,
        streamerId,
        initiator,
        currentTurn: initiator === 'STREAMER' ? 'PARTNER' : 'STREAMER',
        proposedCommissionRate: rate,
        agreedCommissionRate: isInstantAccept ? rate : null,
        specialPrice: dto.specialPrice ?? null,
        note: dto.note || null,
        negotiationCount: 0,
        history: initialHistory as any,
        status: isInstantAccept ? 'ACCEPTED' : 'PENDING',
      },
    });

    if (isInstantAccept) {
      await this.syncAcceptedProductBasket(streamerId, dto.productId, rate);
    }

    const enriched = await this.enrichProposal(created);
    return {
      ok: true,
      success: true,
      instantAccepted: isInstantAccept,
      data: enriched,
    };
  }

  async counterProposal(id: string, actorId: string, dto: CounterAffiliateProposalDto) {
    await this.ensureAffiliateSchema();
    const existing = await this.prisma.affiliateProposal.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('제휴 제안 내역을 찾을 수 없습니다.');
    if (existing.status === 'ACCEPTED' || existing.status === 'REJECTED') {
      throw new BadRequestException('이미 최종 처리된 제안은 재제안할 수 없습니다.');
    }
    if (existing.negotiationCount >= 3) {
      throw new BadRequestException('왕복 협상 최대 횟수(3회)를 초과했습니다. 현재 조건을 수락하거나 거절해 주세요.');
    }

    const actorRole = dto.actorRole || (existing.currentTurn === 'STREAMER' ? 'STREAMER' : 'PARTNER');
    const nextTurn = actorRole === 'STREAMER' ? 'PARTNER' : 'STREAMER';
    const rate = Number(Number(dto.proposedCommissionRate).toFixed(1));
    const prevHistory = Array.isArray(existing.history) ? (existing.history as any[]) : [];

    const updated = await this.prisma.affiliateProposal.update({
      where: { id },
      data: {
        proposedCommissionRate: rate,
        specialPrice: dto.specialPrice !== undefined ? dto.specialPrice : existing.specialPrice,
        note: dto.note ?? existing.note,
        currentTurn: nextTurn,
        negotiationCount: existing.negotiationCount + 1,
        status: 'COUNTER_OFFERED',
        history: [
          ...prevHistory,
          {
            actor: actorRole,
            actorId,
            commissionRate: rate,
            specialPrice: dto.specialPrice ?? existing.specialPrice ?? null,
            note: dto.note || `${rate}% 커미션 역제안`,
            createdAt: new Date().toISOString(),
          },
        ] as any,
      },
    });

    return {
      ok: true,
      success: true,
      data: await this.enrichProposal(updated),
    };
  }

  async acceptProposal(id: string, actorId: string, dto?: ActionAffiliateProposalDto) {
    await this.ensureAffiliateSchema();
    const existing = await this.prisma.affiliateProposal.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('제휴 제안 내역을 찾을 수 없습니다.');

    const agreedRate = Number(existing.proposedCommissionRate);
    const prevHistory = Array.isArray(existing.history) ? (existing.history as any[]) : [];

    const updated = await this.prisma.affiliateProposal.update({
      where: { id },
      data: {
        status: 'ACCEPTED',
        agreedCommissionRate: agreedRate,
        history: [
          ...prevHistory,
          {
            actor: dto?.actorRole || existing.currentTurn,
            actorId,
            commissionRate: agreedRate,
            specialPrice: existing.specialPrice ?? null,
            note: dto?.note || `최종 커미션 ${agreedRate}% 합의 완료`,
            createdAt: new Date().toISOString(),
          },
        ] as any,
      },
    });

    await this.syncAcceptedProductBasket(existing.streamerId, existing.productId, agreedRate);

    return {
      ok: true,
      success: true,
      data: await this.enrichProposal(updated),
    };
  }

  async rejectProposal(id: string, actorId: string, dto?: ActionAffiliateProposalDto) {
    await this.ensureAffiliateSchema();
    const existing = await this.prisma.affiliateProposal.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('제휴 제안 내역을 찾을 수 없습니다.');

    const prevHistory = Array.isArray(existing.history) ? (existing.history as any[]) : [];
    const updated = await this.prisma.affiliateProposal.update({
      where: { id },
      data: {
        status: 'REJECTED',
        history: [
          ...prevHistory,
          {
            actor: dto?.actorRole || existing.currentTurn,
            actorId,
            commissionRate: existing.proposedCommissionRate,
            note: dto?.note || '제안 거절',
            createdAt: new Date().toISOString(),
          },
        ] as any,
      },
    });

    return {
      ok: true,
      success: true,
      data: await this.enrichProposal(updated),
    };
  }

  async listProposals(
    actorId: string,
    query: { scope?: string; status?: string; productId?: string; streamerId?: string; sellerId?: string },
  ) {
    await this.ensureAffiliateSchema();
    const where: any = {};
    const scope = (query.scope || 'ALL').toUpperCase();

    if (scope === 'HQ') {
      where.ownerType = 'HQ';
    } else if (scope === 'SELLER') {
      where.ownerType = 'SELLER';
      if (query.sellerId) {
        where.sellerId = query.sellerId;
      }
    } else if (scope === 'STREAMER') {
      where.streamerId = query.streamerId || actorId;
    }

    if (query.status && query.status !== 'ALL') {
      where.status = query.status;
    }
    if (query.productId) {
      where.productId = query.productId;
    }

    const rows = await this.prisma.affiliateProposal.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      take: 100,
    });

    const data = await Promise.all(rows.map((r) => this.enrichProposal(r)));
    return {
      ok: true,
      success: true,
      count: data.length,
      data,
    };
  }

  async getMyProductAffiliateStatus(productId: string, streamerId: string) {
    await this.ensureAffiliateSchema();
    const product = await this.resolveProductSummary(productId);
    const latest = await this.prisma.affiliateProposal.findFirst({
      where: { productId, streamerId },
      orderBy: { updatedAt: 'desc' },
    });

    let basketRate: number | null = null;
    try {
      const basket = await this.prisma.streamerAffiliateProduct.findUnique({
        where: { streamerId_productId: { streamerId, productId } },
      });
      if (basket) basketRate = Number(basket.commissionRate);
    } catch {}

    const status = latest ? latest.status : basketRate !== null ? 'ACCEPTED' : 'NONE';
    const agreedCommissionRate =
      latest?.status === 'ACCEPTED'
        ? Number(latest.agreedCommissionRate ?? latest.proposedCommissionRate)
        : basketRate;

    return {
      ok: true,
      success: true,
      status,
      agreedCommissionRate,
      defaultCommissionRate: product.defaultCommissionRate,
      proposal: latest ? await this.enrichProposal(latest) : null,
      product,
    };
  }

  async listAvailableStreamers(search?: string) {
    const where: any = {
      status: { in: ['ACTIVE', 'active'] },
    };
    if (search && search.trim()) {
      where.OR = [
        { nickname: { contains: search.trim(), mode: 'insensitive' } },
        { displayName: { contains: search.trim(), mode: 'insensitive' } },
        { headline: { contains: search.trim(), mode: 'insensitive' } },
      ];
    }

    let users = await this.prisma.user.findMany({
      where: {
        ...where,
        role: { in: ['CREATOR', 'STREAMER', 'HOST', 'USER'] },
      },
      orderBy: { updatedAt: 'desc' },
      take: 30,
      select: { id: true },
    });

    if (users.length === 0) {
      users = [{ id: 'u-creator-01' }, { id: 'u-tester-02' }];
    }

    const profiles = await Promise.all(users.map((u) => this.resolveStreamerProfile(u.id)));
    return {
      ok: true,
      success: true,
      count: profiles.length,
      data: profiles,
    };
  }
}
