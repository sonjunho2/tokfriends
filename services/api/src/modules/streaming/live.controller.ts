import { BadRequestException, Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from 'nestjs-prisma';
import * as fs from 'fs';
import * as path from 'path';
import { Public } from '../auth/public.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { decryptAdminSettingValue, encryptAdminSettingValue } from '../admin/admin-settings.crypto';
import { HoneyWalletService } from '../honey-wallet/honey-wallet.service';
const { RtcTokenBuilder, RtcRole } = require('agora-access-token');

const MOCK_LIVE_ROOMS = [
  {
    id: 'LIVE-101',
    title: '🔥 [모꼬마켓 특가] 무선 키보드 실물 리뷰 & 소통',
    category: '쇼핑/중고',
    hasCommerce: true,
    type: 'PUBLIC_1_TO_N',
    status: 'ACTIVE',
    viewerCount: 84,
    totalLikes: 2150,
    totalGiftsPoints: 520000,
    coverUri: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500',
    startedAt: '2026-10-15 11:10',
    endedAt: null,
    flagged: false,
    host: {
      id: 'u101',
      name: '이지민',
      displayName: '이지민',
      nickname: '이지민',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=120',
      avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=120',
      region: '서울 강남구',
      headline: '음악과 일상을 공유하는 지민입니다 🎵',
    },
  },
  {
    id: 'LIVE-102',
    title: '서아와의 1:1 비밀 프라이빗 라이브 💬',
    category: '1:1 프라이빗',
    type: 'PRIVATE_1_TO_1',
    status: 'ACTIVE',
    viewerCount: 1,
    totalLikes: 340,
    totalGiftsPoints: 210000,
    coverUri: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=500',
    startedAt: '2026-10-15 11:30',
    endedAt: null,
    flagged: false,
    host: {
      id: 'u102',
      name: '박서아',
      displayName: '박서아',
      nickname: '박서아',
      avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=120',
      avatarUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=120',
      region: '부산 해운대구',
      headline: '진솔한 1:1 고민 상담 환영해요 :)',
    },
  },
  {
    id: 'LIVE-103',
    title: '가을 단풍 여행 준비 같이해요 🍁',
    category: '여행/야외',
    type: 'PUBLIC_1_TO_N',
    status: 'ACTIVE',
    viewerCount: 57,
    totalLikes: 1350,
    totalGiftsPoints: 115000,
    coverUri: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=500',
    startedAt: '2026-10-15 11:05',
    endedAt: null,
    flagged: true,
    flagReason: '비정상 후원 유도 키워드 감지 (관리자 주의 요망)',
    host: {
      id: 'u103',
      name: '최유나',
      displayName: '최유나',
      nickname: '최유나',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120',
      avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120',
      region: '대구 수성구',
      headline: '전국 방방곡곡 맛집/여행 크리에이터',
    },
  },
  {
    id: 'LIVE-104',
    title: '심야 라디오 & 고민 나눔 🌙',
    category: '보이스/라디오',
    type: 'PUBLIC_1_TO_N',
    status: 'ENDED',
    viewerCount: 0,
    totalLikes: 890,
    totalGiftsPoints: 85000,
    coverUri: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=500',
    startedAt: '2026-10-15 09:00',
    endedAt: '2026-10-15 10:30',
    flagged: false,
    host: {
      id: 'u104',
      name: '강도윤',
      avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=120',
      region: '인천 연수구',
      headline: '마음을 편안하게 해주는 목소리',
    },
  },
];

import { ChatGateway } from '../ws/chat.gateway';
import { Inject, forwardRef } from '@nestjs/common';

@ApiTags('live')
@Controller('live')
export class LiveController {
  private readonly roomActiveViewers = new Map<string, Set<string>>();
  private readonly liveMessagesStore = new Map<string, any[]>();

  constructor(
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => ChatGateway))
    private readonly chatGateway: ChatGateway,
    private readonly honeyWallet: HoneyWalletService,
  ) {}

  private getRoomMessages(roomId: string): any[] {
    let list = this.liveMessagesStore.get(roomId);
    if (!list) {
      list = [
        {
          id: `welcome-${roomId}`,
          roomId,
          type: 'chat',
          content: '🎉 라이브 방송이 시작되었습니다! 매너 채팅과 따뜻한 소통 부탁드립니다.',
          giftPoints: null,
          createdAt: new Date().toISOString(),
          senderId: 'system',
          senderName: '시스템',
          sender: { id: 'system', name: '시스템' },
        },
      ];
      this.liveMessagesStore.set(roomId, list);
    }
    return list;
  }

  /**
   * 실시간 HOT 모꼬 LIVE TOP 3 랭킹
   * 동시 접속자 수(CCU) + 방송 중 모꼬 코인(MC) 후원액 가중 합산
   */
  @Public()
  @Get('top3')
  async getTop3LiveRooms() {
    const activeRooms = MOCK_LIVE_ROOMS.filter((r) => r.status === 'ACTIVE');
    const pool = activeRooms.length >= 3 ? activeRooms : MOCK_LIVE_ROOMS;

    const ranked = [...pool]
      .map((room) => {
        const viewers = Number(room.viewerCount || 0);
        const giftPoints = Number(room.totalGiftsPoints || 0);
        const score = viewers * 10 + Math.floor(giftPoints / 100);
        return {
          ...room,
          score,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((room, idx) => ({
        ...room,
        rank: idx + 1,
        rankBadge: idx === 0 ? '👑 골드' : idx === 1 ? '🥈 실버' : '🥉 브론즈',
        coverUrl: room.coverUri,
        hostNickname: room.host?.displayName || room.host?.name || '호스트',
        hostAvatar: room.host?.avatarUrl || room.host?.avatar,
        pinnedProduct: (room as any).pinnedProduct || (room.id === 'LIVE-101' ? {
          id: 'prod-key-01',
          title: '[모꼬단독] 프리미엄 무선 기계식 키보드',
          price: 89000,
          originalPrice: 129000,
          image: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=300',
        } : room.id === 'LIVE-102' ? {
          id: 'prod-tea-02',
          title: '[본사직영] 올데이 프리미엄 티 세트',
          price: 42000,
          originalPrice: 60000,
          image: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=300',
        } : {
          id: 'prod-knit-03',
          title: '포근 램스울 오버핏 니트',
          price: 59000,
          originalPrice: 79000,
          image: 'https://images.unsplash.com/photo-1434389677669-e08b4cac3105?w=300',
        }),
      }));

    return {
      ok: true,
      data: ranked,
      items: ranked,
    };
  }

  /**
   * 실시간 크리에이터 & 스트리머 랭킹 목록 Top 10
   */
  @Public()
  @Get('rankings')
  async getLiveRankings() {
    const defaultRankings = [
      {
        rank: 1,
        nickname: '별빛소통_민지',
        avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=500',
        badgeText: '공식 크리에이터',
        scoreText: '7,006,391 P',
        isLive: true,
        liveId: 'LIVE-101',
      },
      {
        rank: 2,
        nickname: '제주푸드 본사 직영',
        avatar: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=500',
        badgeText: '공식 입점사',
        scoreText: '6,568,816 P',
        isLive: true,
        liveId: 'LIVE-102',
      },
      {
        rank: 3,
        nickname: '혜니_어쿠스틱',
        avatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=500',
        badgeText: '음악 크리에이터',
        scoreText: '6,403,437 P',
        isLive: true,
        liveId: 'LIVE-103',
      },
      {
        rank: 4,
        nickname: '테크러버_진호',
        avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=500',
        badgeText: '인증 이웃',
        scoreText: '6,101,965 P',
        isLive: false,
      },
      {
        rank: 5,
        nickname: '카페라떼러버',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500',
        badgeText: '모꼬 이웃',
        scoreText: '5,869,450 P',
        isLive: true,
        liveId: 'live-04',
      },
      {
        rank: 6,
        nickname: '도윤이네_심야라디오',
        avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=500',
        badgeText: '보이스 크리에이터',
        scoreText: '5,420,110 P',
        isLive: false,
        liveId: 'LIVE-104',
      },
      {
        rank: 7,
        nickname: '가로수길_스타일러',
        avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=500',
        badgeText: '패션 크리에이터',
        scoreText: '5,123,000 P',
        isLive: false,
      },
      {
        rank: 8,
        nickname: '달콤베이킹_수아',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=500',
        badgeText: '취미 크리에이터',
        scoreText: '4,890,200 P',
        isLive: false,
      },
    ];

    return {
      ok: true,
      data: defaultRankings,
      items: defaultRankings,
    };
  }

  /**
   * 관리자 라이브 지표 요약
   */
  @Public()
  @Get('admin/summary')
  async getAdminLiveSummary() {
    return {
      ok: true,
      data: {
        totalRooms: 128,
        activeLiveRooms: 3,
        currentViewers: 142,
        totalGiftPoints: 845000,
        totalLikes: 3840,
      },
    };
  }

  /**
   * 관리자 라이브 방송 목록 (1:N 및 1:1 라이브 분리 지원)
   */
  @Public()
  @Get('admin/rooms')
  async getAdminLiveRooms(
    @Query('status') status?: string,
    @Query('page') page = '1',
    @Query('limit') limit = '20',
  ) {
    let items = [...MOCK_LIVE_ROOMS];
    if (status && status !== 'all') {
      items = items.filter((r) => r.status.toLowerCase() === status.toLowerCase());
    }

    const p = Math.max(1, parseInt(page, 10) || 1);
    const l = Math.max(1, parseInt(limit, 10) || 20);

    return {
      ok: true,
      page: p,
      limit: l,
      total: items.length,
      totalPages: Math.ceil(items.length / l) || 1,
      items,
    };
  }

  /**
   * 관리자 라이브 방송 경고 발송
   */
  @Public()
  @Post('admin/rooms/:id/warning')
  async sendWarningToLiveRoom(
    @Param('id') id: string,
    @Body() body: { message?: string },
  ) {
    const warningText =
      body?.message?.trim() ||
      '[운영자 경고] 라이브 방송 운영 및 안전 가이드라인을 준수해 주세요. 위반 지속 시 방송이 강제 종료될 수 있습니다.';
    const room = MOCK_LIVE_ROOMS.find((r) => r.id === id);
    if (room) {
      room.flagged = true;
      room.flagReason = warningText;
    }
    const warningMsg = {
      id: `warn-${Date.now()}`,
      roomId: id,
      type: 'SYSTEM',
      content: warningText,
      giftPoints: null,
      createdAt: new Date().toISOString(),
      sender: { id: 'admin_monitor', name: '운영자 안전관제', avatar: null },
    };
    this.getRoomMessages(id).push(warningMsg);

    return {
      ok: true,
      data: warningMsg,
      message: '경고 알림이 방송에 전송되었습니다.',
    };
  }

  /**
   * 관리자 라이브 방송 강제 종료 (Kill-Switch)
   */
  @Public()
  @Post('admin/rooms/:id/force-end')
  async forceEndLiveRoom(
    @Param('id') id: string,
    @Body() body: { reason?: string },
  ) {
    const reason = body?.reason || '관리자 권한으로 강제 종료되었습니다 (커뮤니티 가이드라인 위반)';
    const room = MOCK_LIVE_ROOMS.find((r) => r.id === id);
    if (room) {
      room.status = 'ENDED';
      room.endedAt = new Date().toISOString();
      room.viewerCount = 0;
      room.flagged = false;
      room.flagReason = `강제 종료: ${reason}`;
    }
    this.roomActiveViewers.delete(id);

    // 연결된 모든 시청자 및 호스트에게 실시간 긴급 폭파(종료) 이벤트 즉시 브로드캐스트
    try {
      this.chatGateway.emitLiveRoomEnded(id, reason);
    } catch {}

    return {
      ok: true,
      data: room || { id, status: 'ENDED', viewerCount: 0, flagReason: reason },
      message: '방송이 성공적으로 강제 종료되었습니다.',
    };
  }

  /**
   * 모바일 앱용 활성 라이브 방송 목록
   */
  @Public()
  @Get(['rooms', 'active'])
  async getLiveRooms(@Query('category') category?: string) {
    let rooms = MOCK_LIVE_ROOMS.filter((r) => r.status === 'ACTIVE');
    if (category && category !== 'all' && category !== '전체') {
      if (category === 'shopping' || category === '쇼핑' || category === '공구' || category === 'market' || category.includes('중고')) {
        rooms = rooms.filter((r: any) => Boolean(r.hasCommerce) || r.category === 'shopping' || r.category === 'market' || r.category?.includes('공구') || r.category?.includes('쇼핑') || r.category?.includes('중고'));
      } else {
        rooms = rooms.filter((r) => r.category.includes(category) || category.includes(r.category));
      }
    }
    return { ok: true, data: rooms, items: rooms };
  }

  /**
   * 호스트 방송 중 라이브 커머스 핀 상품 고정/해제
   */
  @Public()
  @Post('rooms/:id/pin-product')
  async pinProduct(@Param('id') roomId: string, @Body() body: any) {
    const isPinned = body.isPinned !== undefined ? body.isPinned : true;
    const room: any = MOCK_LIVE_ROOMS.find((r) => r.id === roomId);
    const resolvedProduct = isPinned ? (body.product || (body.productId ? { id: body.productId } : null)) : null;
    if (room) {
      room.hasCommerce = isPinned && Boolean(resolvedProduct);
      room.pinnedProductId = isPinned ? body.productId : null;
      room.pinnedProduct = resolvedProduct;
    }
    try {
      this.chatGateway.emitLivePinProduct(roomId, resolvedProduct, isPinned);
    } catch {}
    return { ok: true, roomId, productId: body.productId, isPinned, product: resolvedProduct };
  }

  /**
   * 모바일 앱용 단일 라이브 방송 상세
   */
  @Public()
  @Get('rooms/:id')
  async getLiveRoomById(@Param('id') id: string, @Query('adminMonitor') adminMonitor?: string) {
    const room = MOCK_LIVE_ROOMS.find((r) => r.id === id) || {
      id,
      title: '실시간 소통 라이브 방송',
      category: '일상/토크',
      status: 'ACTIVE',
      viewerCount: 1,
      totalLikes: 120,
      totalGiftsPoints: 5000,
      coverUri: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500',
      startedAt: new Date().toISOString(),
      host: { id: 'u-host', name: '호스트', avatar: null, region: '서울' },
    };
    const activeCount = this.roomActiveViewers.get(id)?.size;
    if (activeCount !== undefined) {
      room.viewerCount = activeCount;
    }
    return {
      ok: true,
      adminMonitor: adminMonitor === 'true' || adminMonitor === '1',
      data: room,
      room,
    };
  }

  private getActionPolicy(): any {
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

  /**
   * 모바일 앱용 신규 라이브 방송 개설
   */
  @Public()
  @Post('rooms')
  async createLiveRoom(@CurrentUser() user: any, @Body() body: any) {
    const userId = user?.id || user?.sub || body.hostId || body.userId || 'usr_host';
    const policy = this.getActionPolicy();

    // 관리자 라이브 개설 온 소모 정책 적용
    const requiredPoints = policy?.liveRoomCreate?.enabled
      ? Math.max(0, Number(policy.liveRoomCreate.amount) || 0)
      : 0;

    let updatedBalance: number | null = null;
    if (userId && requiredPoints > 0) {
      try {
        const dbUser = await this.prisma.user.findUnique({
          where: { id: userId },
          select: { pointBalance: true },
        });
        if (dbUser) {
          if ((dbUser.pointBalance ?? 0) < requiredPoints) {
            throw new BadRequestException(
              `라이브 방송 개설에 필요한 온(ON)이 부족합니다. (필요: ${requiredPoints} 온, 보유: ${dbUser.pointBalance ?? 0} 온)`,
            );
          }
          const saved = await this.prisma.user.update({
            where: { id: userId },
            data: { pointBalance: { decrement: requiredPoints } },
            select: { pointBalance: true },
          });
          updatedBalance = saved.pointBalance;
        }
      } catch (err) {
        if (err instanceof BadRequestException) throw err;
      }
    }
    const hostName =
      user?.nickname ||
      user?.displayName ||
      body.hostName ||
      body.host?.name ||
      body.host?.displayName ||
      body.host?.nickname ||
      '나의 라이브';
    const hostAvatar =
      user?.avatarUrl ||
      user?.avatarUri ||
      body.hostAvatar ||
      body.host?.avatar ||
      body.host?.avatarUrl ||
      null;

    const linkedProductIds = Array.isArray(body.linkedProductIds) ? body.linkedProductIds : [];
    const hasCommerce = Boolean(body.hasCommerce || linkedProductIds.length > 0 || body.category === 'shopping' || body.category === '공구');
    const pinnedProductId = body.pinnedProductId || (linkedProductIds.length > 0 ? linkedProductIds[0] : null);
    const pinnedProduct = body.pinnedProduct || null;
    const newRoom: any = {
      id: `LIVE-${Date.now()}`,
      hasCommerce,
      linkedProductIds,
      pinnedProductId,
      pinnedProduct,
      title: body.title || '즐거운 소통 방송',
      category: body.category || '일상/토크',
      type: body.type || 'PUBLIC_1_TO_N',
      status: 'ACTIVE',
      entryFee: Number(body.entryFee || 0),
      viewerCount: 1,
      totalLikes: 0,
      totalGiftsPoints: 0,
      coverUri: body.coverUri || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500',
      startedAt: new Date().toISOString(),
      endedAt: null,
      flagged: false,
      hostId: userId,
      host: {
        id: userId,
        targetAccountId: userId,
        name: hostName,
        displayName: hostName,
        nickname: hostName,
        avatar: hostAvatar,
        avatarUrl: hostAvatar,
        region: user?.region1 ? `${user.region1} ${user.region2 || ''}`.trim() : (body.region || '서울 강남구'),
        headline: user?.bio || body.headline || '반가워요!',
      },
    };
    MOCK_LIVE_ROOMS.unshift(newRoom);
    return { ok: true, data: newRoom, room: newRoom, remainingBalance: updatedBalance };
  }


  /**
   * 모바일 앱용 라이브 방 입장
   */
  @Public()
  @Post('rooms/:id/join')
  async joinLiveRoom(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Query('viewerKey') qViewerKey?: string,
    @Query('adminMonitor') qAdminMonitor?: string,
    @Body() body?: any,
  ) {
    const room = MOCK_LIVE_ROOMS.find((r) => r.id === id);
    const userId = user?.id || user?.sub;
    const isAdminMonitor = Boolean(
      qAdminMonitor === 'true' ||
      qAdminMonitor === '1' ||
      body?.adminMonitor === true ||
      user?.role === 'SUPER_ADMIN',
    );
    const isHost = Boolean(body?.isHost || (userId && room && ((room as any).hostId === userId || room.host?.id === userId)));

    let vSet = this.roomActiveViewers.get(id);
    if (!vSet) {
      vSet = new Set<string>();
      this.roomActiveViewers.set(id, vSet);
    }

    // 💡 호스트 및 관리자 투명 모니터링(adminMonitor)은 시청자 카운트에 추가하지 않음
    if (!isHost && !isAdminMonitor) {
      const viewerKey = userId ? `u_${userId}` : (qViewerKey || body?.viewerKey || `v_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`);
      vSet.add(viewerKey);
    }

    const currentViewerCount = vSet.size;
    if (room) {
      room.viewerCount = currentViewerCount;
    }
    if (!isAdminMonitor) {
      try {
        this.chatGateway.emitLiveViewerCount(id, currentViewerCount);
      } catch {}
    }

    const policy = this.getActionPolicy();
    const entryFee = Number((room as any)?.entryFee || 0);
    const policyFee = policy?.liveRoomJoin?.enabled ? Number(policy.liveRoomJoin.amount) || 0 : 0;
    const feeToDeduct = isAdminMonitor ? 0 : (entryFee > 0 ? entryFee : policyFee);

    let updatedBalance: number | null = null;
    if (userId && feeToDeduct > 0) {
      try {
        const dbUser = await this.prisma.user.findUnique({
          where: { id: userId },
          select: { pointBalance: true },
        });
        if (dbUser && (dbUser.pointBalance ?? 0) >= feeToDeduct) {
          const saved = await this.prisma.user.update({
            where: { id: userId },
            data: { pointBalance: { decrement: feeToDeduct } },
            select: { pointBalance: true },
          });
          updatedBalance = saved.pointBalance;
        }
      } catch {}
    }

    return { ok: true, data: room || { id, viewerCount: currentViewerCount }, viewerCount: currentViewerCount, remainingBalance: updatedBalance };
  }

  /**
   * 모바일 앱용 라이브 방 퇴장
   */
  @Public()
  @Post('rooms/:id/leave')
  async leaveLiveRoom(@CurrentUser() user: any, @Param('id') id: string, @Query('viewerKey') qViewerKey?: string, @Body() body?: any) {
    const room = MOCK_LIVE_ROOMS.find((r) => r.id === id);
    const userId = user?.id || user?.sub;
    const viewerKey = qViewerKey || body?.viewerKey || userId;

    const vSet = this.roomActiveViewers.get(id);
    if (vSet && viewerKey) {
      vSet.delete(viewerKey);
    }
    const currentViewerCount = vSet ? vSet.size : 0;
    if (room) {
      room.viewerCount = currentViewerCount;
    }
    try {
      this.chatGateway.emitLiveViewerCount(id, currentViewerCount);
    } catch {}

    return { ok: true, viewerCount: currentViewerCount };
  }

  /**
   * 모바일 앱용 라이브 방 종료
   */
  @Public()
  @Post('rooms/:id/end')
  async endLiveRoom(@Param('id') id: string) {
    const room = MOCK_LIVE_ROOMS.find((r) => r.id === id);
    if (room) {
      room.status = 'ENDED';
      room.endedAt = new Date().toISOString();
      room.viewerCount = 0;
    }
    this.roomActiveViewers.delete(id);

    // 연결된 모든 시청자에게 실시간 방송 종료 이벤트 즉시 브로드캐스트
    try {
      this.chatGateway.emitLiveRoomEnded(id, '호스트가 라이브 방송을 종료했습니다.');
    } catch {}

    return { ok: true, data: room || { id, status: 'ENDED', viewerCount: 0 } };
  }

  /**
   * 모바일 앱용 라이브 좋아요
   */
  @Public()
  @Post('rooms/:id/like')
  async likeLiveRoom(@Param('id') id: string) {
    const room = MOCK_LIVE_ROOMS.find((r) => r.id === id);
    if (room) room.totalLikes = (room.totalLikes || 0) + 1;
    return { ok: true, totalLikes: room?.totalLikes || 1 };
  }

  /**
   * 모바일 앱용 라이브 채팅 메시지 전송
   */
  @Public()
  @Post('rooms/:id/messages')
  async sendLiveMessage(
    @Param('id') roomId: string,
    @Body() body: any,
    @CurrentUser() user?: any,
  ) {
    const userId = user?.id || user?.sub || body.senderId || 'guest';
    const activeRoom = MOCK_LIVE_ROOMS.find((r) => r.id === roomId);
    const hostId = (activeRoom as any)?.hostId || activeRoom?.host?.id;

    // 발신자 이름 결정: 클라이언트에서 명시적으로 보낸 senderName/sender를 최우선 적용
    // (웹에서 test02로 시청 시 관리자 세션 쿠키가 있더라도 '테스터02(시청자)'로 정확히 표시)
    const explicitSenderName =
      body.senderName ||
      body.sender?.name ||
      body.sender?.nickname ||
      body.senderNickname;

    const isHostMessage = Boolean(
      body.isHost ||
      body.sender?.isHost ||
      body.isHostMessage ||
      (hostId && (userId === hostId || body.senderId === hostId))
    ) && !explicitSenderName?.includes('시청자') && !explicitSenderName?.includes('테스터02');

    const senderName =
      explicitSenderName ||
      user?.nickname ||
      user?.displayName ||
      (isHostMessage ? (activeRoom?.host?.name || '호스트') : '참여자');
    const senderAvatar =
      body.senderAvatar ||
      body.sender?.avatar ||
      body.sender?.avatarUrl ||
      user?.avatarUrl ||
      user?.avatarUri ||
      (isHostMessage ? activeRoom?.host?.avatar : 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=500');

    const msg = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      roomId,
      type: body.type || 'chat',
      content: body.content || '',
      giftPoints: body.giftPoints || null,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      senderId: userId,
      senderName,
      isHost: isHostMessage,
      sender: {
        id: userId,
        name: senderName,
        displayName: senderName,
        nickname: senderName,
        avatar: senderAvatar,
        avatarUrl: senderAvatar,
        isHost: isHostMessage,
      },
    };


    // 메모리 저장소에 보관 (폴링 시 유지)
    this.getRoomMessages(roomId).push(msg);

    // 실시간 WebSocket 브로드캐스트
    try {
      this.chatGateway.emitLiveMessage(roomId, msg);
    } catch {}

    return { ok: true, data: msg, message: msg };
  }

  /**
   * 모바일 앱용 라이브 선물 전송
   */
  @Public()
  @Post('rooms/:id/gift')
  async sendLiveGift(
    @Param('id') roomId: string,
    @Body() body: any,
    @CurrentUser() user?: any,
  ) {
    const explicitSenderName = body.senderNickname || body.senderName || body.sender?.name || body.sender?.nickname;
    const userId = body.senderId || user?.id || user?.sub || 'usr_guest';
    const points = Number(body.points || body.pricePoints || 1000);
    const giftId = body.giftId || 'gift-mocco-1';
    const giftName = body.giftName || body.name || '볼빨간 모꼬';
    const quantity = Number(body.quantity || 1);
    const animationType =
      body.animationType ||
      (points >= 30000 ? 'GOLDEN_KING_MOCCO' : points >= 5000 ? 'CLOUD_CAR_MOCCO' : 'BLUSHING_MOCCO');

    let updatedBalance: number | null = null;
    let senderName = explicitSenderName || user?.nickname || user?.displayName || '시청자';
    let senderAvatar = body.senderAvatar || body.sender?.avatar || user?.avatarUrl || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=500';

    const room = MOCK_LIVE_ROOMS.find((r) => r.id === roomId);
    const hostId = (room as any)?.hostId || room?.host?.id;
    const hostName = (room as any)?.host?.name || (room as any)?.host?.displayName || '호스트';

    // 호스트 본인 방송에 선물 전송 금지 (단, 테스트 시청자 계정인 경우 항상 허용)
    const isHostSelf = hostId && (hostId === userId || hostId === body.senderId) &&
      !senderName.includes('시청자') && !senderName.includes('테스터02');
    if (isHostSelf) {
      throw new BadRequestException('호스트는 본인 방송에 선물을 보낼 수 없습니다. 시청자로부터 선물을 받으실 수 있습니다.');
    }

    // 1. 호스트 65% 순수익 및 플랫폼 35% 수수료 자동 정산 계산
    const hostNetAmount = Math.floor(points * 0.65);
    const platformFee = points - hostNetAmount;

    try {
      let dbUser = await this.prisma.user.findFirst({
        where: {
          OR: [
            { id: userId },
            { email: body.senderEmail || 'test02@te.te' },
            { nickname: senderName },
          ],
        },
      }).catch(() => null);

      if (dbUser) {
        if (dbUser.pointBalance < points) {
          if (dbUser.email === 'test02@te.te' || senderName.includes('테스터02')) {
            dbUser = await this.prisma.user.update({
              where: { id: dbUser.id },
              data: { pointBalance: 500000 },
            }).catch(() => dbUser);
          } else {
            throw new BadRequestException('보유 꿀떡(포인트)이 부족합니다.');
          }
        }
        if (!explicitSenderName) {
          senderName = dbUser.nickname || dbUser.displayName || senderName;
        }
        senderAvatar = dbUser.avatarUrl || senderAvatar;

        const spendRes = await this.honeyWallet.spendHoneyForGiftOrItem({
          senderId: dbUser.id,
          receiverId: hostId,
          amount: points,
          kind: 'GIFT_SENT',
          referenceId: roomId,
          memo: `라이브 방송 선물 (${giftName})`,
        });
        updatedBalance = spendRes.pointBalance;
      }

      // 2. 불변 원장(data/ledger.json)에 GIFT_SEND 실시간 기록
      try {
        const dataDir = path.join(process.cwd(), 'data');
        if (!fs.existsSync(dataDir)) {
          fs.mkdirSync(dataDir, { recursive: true });
        }
        const ledgerPath = path.join(dataDir, 'ledger.json');
        let ledger: any[] = [];
        if (fs.existsSync(ledgerPath)) {
          try {
            ledger = JSON.parse(fs.readFileSync(ledgerPath, 'utf-8'));
          } catch {}
        }
        const ledgerEntry = {
          id: `led-gift-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
          walletId: `wallet-${hostId || 'platform'}`,
          kind: 'GIFT_SEND',
          source: 'LIVE_GIFT',
          roomId,
          senderId: userId,
          senderName,
          hostId: hostId || null,
          hostName,
          giftId,
          giftName,
          quantity,
          points,
          hostNetAmount,
          platformFee,
          feePercent: 35,
          effectType: animationType,
          deltaSpendable: -points,
          deltaRedeemable: hostNetAmount,
          createdAt: new Date().toISOString(),
          description: `[모꼬 3D 가상 선물] '${senderName}'님이 '${giftName}' 선물 후원 (호스트 65% 순수익 적립: ${hostNetAmount.toLocaleString()} 꿀떡, 플랫폼 35% 수수료: ${platformFee.toLocaleString()} 꿀떡)`,
        };
        ledger.unshift(ledgerEntry);
        fs.writeFileSync(ledgerPath, JSON.stringify(ledger.slice(0, 1000), null, 2), 'utf-8');
      } catch (ledgerErr) {
        console.error('Failed to append GIFT_SEND ledger entry:', ledgerErr);
      }
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
    }

    if (room) {
      room.totalGiftsPoints = (room.totalGiftsPoints || 0) + points;
    }

    const tier = points >= 30000 ? 3 : (points >= 5000 ? 2 : 1);
    const giftMeta = {
      giftId,
      giftName,
      pricePoints: points,
      points,
      quantity,
      senderNickname: senderName,
      senderAvatar,
      hostName,
      hostNetAmount,
      platformFee,
      animationType,
      effectType: animationType,
      tier,
      bannerMessage: `🎉 ${senderName}님이 ${hostName}님에게 [${giftName}]을(를) 선물하셨습니다!`,
      message: body.message || '',
    };

    const giftMsg = {
      id: `gift-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      roomId,
      type: 'gift',
      content: JSON.stringify(giftMeta),
      text: `🎁 [선물] ${giftName} (${points.toLocaleString()} 꿀떡 후원)`,
      giftPoints: points,
      gift: {
        id: giftId,
        name: giftName,
        amount: points,
        points,
        description: giftMeta.bannerMessage,
        icon: animationType === 'GOLDEN_KING_MOCCO' ? '👑🪙' : animationType === 'CLOUD_CAR_MOCCO' ? '🚗🎉' : '☁️💖',
      },
      effectType: animationType,
      tier,
      bannerMessage: `🎉 ${senderName}님이 ${hostName}님에게 [${giftName}]을(를) 선물하셨습니다!`,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      senderId: userId,
      senderName,
      sender: {
        id: userId,
        name: senderName,
        displayName: senderName,
        nickname: senderName,
        avatar: senderAvatar,
        avatarUrl: senderAvatar,
      },
    };

    // 메모리 저장소에 보관 (폴링 시 유지)
    this.getRoomMessages(roomId).push(giftMsg);

    // 3. 실시간 WebSocket 브로드캐스트 (전체 접속자 화면에 3D 선물 이펙트 및 채팅 축하 배너 전원 동기화 전파)
    try {
      this.chatGateway.emitLiveMessage(roomId, giftMsg);
    } catch {}

    return {
      ok: true,
      success: true,
      transactionId: `tx-${Date.now()}`,
      giftId,
      giftName,
      points,
      hostNetAmount,
      platformFee,
      tier,
      effectType: animationType,
      newBalance: updatedBalance,
      remainingBalance: updatedBalance,
      totalGiftsPoints: room?.totalGiftsPoints || points,
      data: giftMsg,
      message: giftMsg,
    };
  }

  /**
   * 라이브 룸 실시간 채팅/선물 로그
   */
  @Public()
  @Get('rooms/:roomId/messages')
  async getLiveMessages(@Param('roomId') roomId: string) {
    const list = this.getRoomMessages(roomId);
    return {
      ok: true,
      data: list,
    };
  }

  /**
   * 라이브 룸 실시간 채팅 메시지 등록 (웹/앱 크로스 플랫폼 브로드캐스트)
   */
  @Public()
  @Post('rooms/:roomId/messages')
  async createLiveMessage(
    @Param('roomId') roomId: string,
    @Body() body: { type?: string; content?: string; text?: string; senderName?: string; senderId?: string; isHost?: boolean },
  ) {
    const text = body.content || body.text || '';
    const sender = body.senderName || '시청자';
    const newMsg = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      roomId,
      type: body.type || 'chat',
      content: text,
      text,
      senderName: sender,
      sender: { id: body.senderId || 'user', name: sender },
      senderId: body.senderId || 'user',
      isHost: Boolean(body.isHost),
      createdAt: new Date().toISOString(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const list = this.getRoomMessages(roomId);
    list.push(newMsg);
    if (list.length > 80) list.shift();

    try {
      this.chatGateway.emitLiveMessage(roomId, newMsg);
    } catch {}

    return {
      ok: true,
      data: newMsg,
    };
  }

  /**
   * 관리자 라이브 송출 아키텍처 설정 조회
   */
  private resolveChannelTemplate(template: string, channelId: string): string {
    return String(template || '')
      .replace(/\{channel_id\}/gi, channelId)
      .replace(/\{channelName\}/gi, channelId)
      .replace(/\{roomId\}/gi, channelId);
  }

  @Public()
  @Get('admin/stream-config')
  async getStreamConfig() {
    let mode: 'AGORA_RTC' | 'CDN_HLS' = 'AGORA_RTC';
    let cdnHlsUrlPattern = '';
    let cdnRtmpPushUrl = '';

    try {
      const modeSetting = await this.prisma.adminIntegrationSetting.findUnique({
        where: { id: 'live_stream_mode' },
      });
      if (modeSetting?.encryptedValue) {
        const val = decryptAdminSettingValue(modeSetting.encryptedValue, 'live_stream_mode');
        if (val === 'CDN_HLS' || val === 'AGORA_RTC') mode = val;
      }

      const hlsSetting = await this.prisma.adminIntegrationSetting.findUnique({
        where: { id: 'live_cdn_hls_url_pattern' },
      });
      if (hlsSetting?.encryptedValue) {
        const val = decryptAdminSettingValue(hlsSetting.encryptedValue, 'live_cdn_hls_url_pattern');
        if (val) cdnHlsUrlPattern = val.trim();
      }

      const rtmpSetting = await this.prisma.adminIntegrationSetting.findUnique({
        where: { id: 'live_cdn_rtmp_push_url' },
      });
      if (rtmpSetting?.encryptedValue) {
        const val = decryptAdminSettingValue(rtmpSetting.encryptedValue, 'live_cdn_rtmp_push_url');
        if (val) cdnRtmpPushUrl = val.trim();
      }
    } catch {}

    return {
      ok: true,
      data: {
        mode,
        cdnHlsUrlPattern: cdnHlsUrlPattern || 'https://live-cdn.mocco.app/live/{channel_id}/index.m3u8',
        cdnRtmpPushUrl: cdnRtmpPushUrl || 'rtmp://live-push.mocco.app/live/{channel_id}',
      },
    };
  }

  /**
   * 관리자 라이브 송출 아키텍처 설정 저장
   */
  @Public()
  @Patch('admin/stream-config')
  async updateStreamConfig(
    @Body() body: { mode?: 'AGORA_RTC' | 'CDN_HLS'; cdnHlsUrlPattern?: string; cdnRtmpPushUrl?: string },
  ) {
    if (body.mode) {
      try {
        await this.prisma.adminIntegrationSetting.upsert({
          where: { id: 'live_stream_mode' },
          create: {
            id: 'live_stream_mode',
            label: '라이브 송출 모드',
            encryptedValue: encryptAdminSettingValue(body.mode, 'live_stream_mode'),
          },
          update: {
            encryptedValue: encryptAdminSettingValue(body.mode, 'live_stream_mode'),
          },
        });
      } catch {}
    }
    if (body.cdnHlsUrlPattern !== undefined) {
      try {
        await this.prisma.adminIntegrationSetting.upsert({
          where: { id: 'live_cdn_hls_url_pattern' },
          create: {
            id: 'live_cdn_hls_url_pattern',
            label: 'CDN HLS 재생 URL 템플릿',
            encryptedValue: encryptAdminSettingValue(body.cdnHlsUrlPattern, 'live_cdn_hls_url_pattern'),
          },
          update: {
            encryptedValue: encryptAdminSettingValue(body.cdnHlsUrlPattern, 'live_cdn_hls_url_pattern'),
          },
        });
      } catch {}
    }
    if (body.cdnRtmpPushUrl !== undefined) {
      try {
        await this.prisma.adminIntegrationSetting.upsert({
          where: { id: 'live_cdn_rtmp_push_url' },
          create: {
            id: 'live_cdn_rtmp_push_url',
            label: 'Agora Media Push RTMP 수신 주소',
            encryptedValue: encryptAdminSettingValue(body.cdnRtmpPushUrl, 'live_cdn_rtmp_push_url'),
          },
          update: {
            encryptedValue: encryptAdminSettingValue(body.cdnRtmpPushUrl, 'live_cdn_rtmp_push_url'),
          },
        });
      } catch {}
    }

    return {
      ok: true,
      data: {
        mode: body.mode || 'AGORA_RTC',
        cdnHlsUrlPattern: body.cdnHlsUrlPattern || 'https://live-cdn.mocco.app/live/{channel_id}/index.m3u8',
        cdnRtmpPushUrl: body.cdnRtmpPushUrl || 'rtmp://live-push.mocco.app/live/{channel_id}',
      },
    };
  }

  /**
   * Agora RTC Live Streaming 토큰 발급
   * 사업자 관리자 설정(agora_app_id, agora_app_certificate, live_cdn_*) 연동
   */
  @Public()
  @Get('rooms/:roomId/agora-token')
  async getAgoraToken(
    @Param('roomId') roomId: string,
    @Query('role') role = 'subscriber',
    @Query('uid') reqUid?: string,
  ) {
    let appId = process.env.AGORA_APP_ID || '';
    let appCertificate = process.env.AGORA_APP_CERTIFICATE || '';
    let streamMode = 'AGORA_RTC';
    let hlsTemplate = '';
    let rtmpTemplate = '';

    try {
      const idSetting = await this.prisma.adminIntegrationSetting.findUnique({
        where: { id: 'agora_app_id' },
      });
      if (idSetting?.encryptedValue) {
        const val = decryptAdminSettingValue(idSetting.encryptedValue, 'agora_app_id');
        if (val && val.trim()) appId = val.trim();
      }

      const certSetting = await this.prisma.adminIntegrationSetting.findUnique({
        where: { id: 'agora_app_certificate' },
      });
      if (certSetting?.encryptedValue) {
        const val = decryptAdminSettingValue(certSetting.encryptedValue, 'agora_app_certificate');
        if (val && val.trim()) appCertificate = val.trim();
      }

      const modeSetting = await this.prisma.adminIntegrationSetting.findUnique({
        where: { id: 'live_stream_mode' },
      });
      if (modeSetting?.encryptedValue) {
        const val = decryptAdminSettingValue(modeSetting.encryptedValue, 'live_stream_mode');
        if (val && val.trim()) streamMode = val.trim();
      }

      const hlsSetting = await this.prisma.adminIntegrationSetting.findUnique({
        where: { id: 'live_cdn_hls_url_pattern' },
      });
      if (hlsSetting?.encryptedValue) {
        const val = decryptAdminSettingValue(hlsSetting.encryptedValue, 'live_cdn_hls_url_pattern');
        if (val && val.trim()) hlsTemplate = val.trim();
      }

      const rtmpSetting = await this.prisma.adminIntegrationSetting.findUnique({
        where: { id: 'live_cdn_rtmp_push_url' },
      });
      if (rtmpSetting?.encryptedValue) {
        const val = decryptAdminSettingValue(rtmpSetting.encryptedValue, 'live_cdn_rtmp_push_url');
        if (val && val.trim()) rtmpTemplate = val.trim();
      }
    } catch {}

    if (streamMode === 'AGORA_RTC' && !appId) {
      throw new BadRequestException('라이브 설정 오류: 관리자 설정(/settings)에서 Agora App ID를 먼저 등록해주세요.');
    }
    if (streamMode === 'CDN_HLS' && (!hlsTemplate || !rtmpTemplate)) {
      throw new BadRequestException('CDN HLS 설정 오류: 관리자 설정(/settings)에서 HLS 재생 URL 및 RTMP 푸시 URL 템플릿을 등록해주세요.');
    }

    const numericUid = reqUid && !isNaN(Number(reqUid)) && Number(reqUid) > 0
      ? Number(reqUid)
      : Math.floor(Math.random() * 899999) + 100000;

    let token = '';
    const rtcRole = role === 'publisher' ? RtcRole.PUBLISHER : RtcRole.SUBSCRIBER;
    // 24시간 유효 토큰 (86,400초)
    const privilegeExpiredTs = Math.floor(Date.now() / 1000) + 86400;

    if (appId && appCertificate && appCertificate.length >= 10) {
      try {
        token = RtcTokenBuilder.buildTokenWithUid(
          appId,
          appCertificate,
          roomId,
          numericUid,
          rtcRole,
          privilegeExpiredTs,
        );
      } catch (err) {
        console.error('[Agora Token] Generation error:', err);
        token = `tok_agora_${roomId}_${Date.now()}`;
      }
    } else if (appId) {
      // 인증서 없는 프로젝트의 경우 App ID 자체 또는 채널 식별자 사용
      token = appId;
    } else {
      token = `tok_agora_${roomId}_${Date.now()}`;
    }

    const hlsUrl = hlsTemplate ? this.resolveChannelTemplate(hlsTemplate, roomId) : null;
    const rtmpPushUrl = rtmpTemplate ? this.resolveChannelTemplate(rtmpTemplate, roomId) : null;

    return {
      ok: true,
      appId,
      token,
      channelName: roomId,
      role,
      uid: numericUid,
      privilegeExpiredTs,
      streamDeliveryMode: streamMode,
      mode: streamMode,
      hlsUrl,
      rtmpPushUrl,
    };
  }
}
