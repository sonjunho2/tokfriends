import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ChatService } from './chat.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { Public } from '../auth/public.decorator';
import { HoneyWalletService } from '../honey-wallet/honey-wallet.service';
import { SendChatGiftDto } from './dto/send-chat-gift.dto';

const isAdminAccount = (idOrName?: string) => {
  if (!idOrName) return false;
  const s = String(idOrName).trim().toLowerCase();
  return ['super admin', 'admin', 'admin_super_user', '관리자', '슈퍼어드민'].includes(s);
};

@ApiTags('chats')
@ApiBearerAuth()
@Controller(['chats', 'chat'])
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly honeyWallet: HoneyWalletService,
  ) {}

  // =========================================================================
  // 🛡️ 1:1 대화 관리 및 AI 안전 정책 컨트롤 패널 API (정적 라우트 우선 선언)
  // =========================================================================
  @Public()
  @Get('control-panel')
  async getChatSafetySnapshot() {
    const snapshot = await this.chatService.getChatSafetySnapshot();
    return snapshot;
  }

  @Public()
  @Post('control-panel/memo')
  async saveChatSafetyMemo(@Body() body: { memo: string }) {
    const res = await this.chatService.saveChatSafetyMemo(body.memo || '');
    return res;
  }

  @Public()
  @Post('control-panel/keywords')
  async updateBannedKeywords(@Body() body: { keywords: string[] }) {
    const res = await this.chatService.updateBannedKeywords(body.keywords || []);
    return res;
  }

  @Public()
  @Patch('policy-rules/:id')
  async updateChatPolicyRule(@Param('id') id: string, @Body() body: any) {
    const res = await this.chatService.updateChatPolicyRule(id, body);
    return res;
  }

  @Public()
  @Post('reports/:id/resolve')
  async resolveChatReport(@Param('id') id: string, @Body() body: any) {
    const res = await this.chatService.resolveChatReport(id, body);
    return res;
  }

  @Public()
  @Patch('rooms/:id')
  async updateRoomByAdmin(@Param('id') id: string, @Body() body: any) {
    const res = await this.chatService.updateRoomByAdmin(id, body);
    return res;
  }

  @Public()
  @Get(['', 'rooms'])
  async getChats(
    @CurrentUser() user?: any,
    @Query('userId') queryUserId?: string,
    @Query('nickname') queryNickname?: string,
  ) {
    const userId = user?.id || user?.sub || queryUserId || 'guest';
    const nickname = user?.nickname || user?.displayName || queryNickname;
    const list = await this.chatService.getChats(userId, nickname);
    return { ok: true, data: list, items: list };
  }

  @Public()
  @Post('direct')
  async ensureDirectRoom(@CurrentUser() user: any, @Body() body: any) {
    const isCallerAdmin = user?.id === 'admin_super_user' || user?.role === 'SUPER_ADMIN' || isAdminAccount(user?.nickname);
    let userId = body.userId || body.senderAccountId;
    if (!userId || (isCallerAdmin && isAdminAccount(userId))) {
      userId = isCallerAdmin ? 'u-tester-02' : (user?.id || user?.sub || 'u-tester-02');
    }
    const targetUserId = body.targetUserId || body.targetAccountId;
    let senderNickname = body.senderNickname || body.senderName;
    if (!senderNickname || isAdminAccount(senderNickname)) {
      senderNickname = isCallerAdmin ? '테스터02' : (user?.nickname || user?.displayName || '테스터02');
      if (isAdminAccount(senderNickname)) {
        senderNickname = '테스터02';
      }
    }
    const targetNickname = body.targetNickname || body.targetName;
    const room = await this.chatService.ensureDirectRoom(userId, targetUserId, senderNickname, targetNickname);
    return { ok: true, data: room, room };
  }

  @Public()
  @Post(':id/read')
  async markChatRead(@CurrentUser() user: any, @Param('id') id: string, @Body() body: any) {
    const userId = user?.id || user?.sub || body.userId || body.readerId || body.readerAccountId || 'guest';
    this.chatService.markAsRead(id, userId);
    return { ok: true };
  }

  @Public()
  @Post('rooms')
  async createChatRoom(@CurrentUser() user: any, @Body() body: any) {
    const userId = user?.id || user?.sub || body.userId || body.creatorId || 'guest';
    const room = await this.chatService.createChatRoom(userId, body);
    return { ok: true, data: room, room };
  }

  @Public()
  @Get('rooms/:roomId/trade-state')
  async getRoomTradeState(
    @CurrentUser() user: any,
    @Param('roomId') roomId: string,
    @Query('userId') queryUserId?: string,
  ) {
    const userId = user?.id || user?.sub || queryUserId || '';
    return this.chatService.getRoomTradeState(roomId, userId);
  }

  @Public()
  @Post('rooms/:roomId/escrow-request')
  async requestTradeEscrow(
    @CurrentUser() user: any,
    @Param('roomId') roomId: string,
    @Body() body: any,
  ) {
    const userId = user?.id || user?.sub || body?.userId || body?.senderId || 'guest';
    return this.chatService.requestTradeEscrow(userId, roomId, body);
  }

  @Public()
  @Post('rooms/:roomId/escrow-pay')
  async payTradeEscrow(
    @CurrentUser() user: any,
    @Param('roomId') roomId: string,
    @Body() body: any,
  ) {
    const userId = user?.id || user?.sub || body?.userId || body?.buyerId || 'guest';
    return this.chatService.payTradeEscrow(userId, roomId, body);
  }

  @Public()
  @Post('rooms/:roomId/shipment')
  async registerTradeShipment(
    @CurrentUser() user: any,
    @Param('roomId') roomId: string,
    @Body() body: any,
  ) {
    const userId = user?.id || user?.sub || body?.userId || body?.sellerId || 'guest';
    return this.chatService.registerTradeShipment(userId, roomId, body);
  }

  @Public()
  @Post('rooms/:roomId/confirm')
  async confirmTradePurchase(
    @CurrentUser() user: any,
    @Param('roomId') roomId: string,
    @Body() body: any,
  ) {
    const userId = user?.id || user?.sub || body?.userId || body?.buyerId || 'guest';
    return this.chatService.confirmTradePurchase(userId, roomId, body);
  }

  @Public()
  @Post('rooms/:roomId/review')
  async submitTradeReview(
    @CurrentUser() user: any,
    @Param('roomId') roomId: string,
    @Body() body: any,
  ) {
    const userId = user?.id || user?.sub || body?.userId || body?.reviewerId || 'guest';
    return this.chatService.submitTradeReview(userId, roomId, body);
  }

  @Public()
  @Get('users/:userId/trade-reviews')
  async getUserTradeReviews(@Param('userId') userId: string) {
    return this.chatService.getUserTradeReviews(userId);
  }

  @Public()
  @Get(':id')
  async getChatRoom(@Param('id') id: string) {
    const room = await this.chatService.getRoomById(id);
    return { ok: true, data: room, room };
  }

  @Public()
  @Get(':id/messages')
  async getChatMessages(@Param('id') id: string, @Query('limit') limit?: string) {
    const res = await this.chatService.getMessages(id, limit ? Number(limit) : 50);
    return { ok: true, data: res.items, items: res.items, pageInfo: res.pageInfo };
  }

  @Public()
  @Post([':id/messages', 'message'])
  async sendChatMessage(
    @CurrentUser() user: any,
    @Param('id') routeChatId: string | undefined,
    @Body() body: any,
  ) {
    const isCallerAdmin = user?.id === 'admin_super_user' || user?.role === 'SUPER_ADMIN' || isAdminAccount(user?.nickname);
    let userId = body.senderAccountId || body.senderId || body.userId;
    if (!userId || (isCallerAdmin && isAdminAccount(userId))) {
      userId = isCallerAdmin ? 'u-tester-02' : (user?.id || 'u-tester-02');
    }
    let senderNickname = body.senderNickname || body.senderName;
    if (!senderNickname || isAdminAccount(senderNickname)) {
      senderNickname = isCallerAdmin ? '테스터02' : (user?.nickname || user?.displayName || '테스터02');
      if (isAdminAccount(senderNickname)) {
        senderNickname = '테스터02';
      }
    }
    const payload = {
      ...body,
      senderAccountId: userId,
      senderId: userId,
      senderNickname,
      senderName: senderNickname,
      chatId: routeChatId || body.chatId,
    };
    const msg = await this.chatService.sendMessage(userId, payload);
    return { ok: true, data: msg, message: msg };
  }

  @Public()
  @Delete(':id')
  async deleteChat(@CurrentUser() user: any, @Param('id') id: string) {
    const userId = user?.id || user?.sub || 'guest';
    const res = await this.chatService.deleteChat(userId, id);
    return { ok: true, ...res };
  }

  @Public()
  @Post('gift')
  async sendChatGift(@CurrentUser() user: any, @Body() body: SendChatGiftDto) {
    const isCallerAdmin = user?.id === 'admin_super_user' || user?.role === 'SUPER_ADMIN' || isAdminAccount(user?.nickname);
    let userId = body.senderAccountId || body.senderId || body.userId;
    if (!userId || (isCallerAdmin && isAdminAccount(userId))) {
      userId = isCallerAdmin ? 'u-tester-02' : (user?.id || 'u-tester-02');
    }
    let senderNickname = body.senderNickname || body.senderName;
    if (!senderNickname || isAdminAccount(senderNickname)) {
      senderNickname = isCallerAdmin ? '테스터02' : (user?.nickname || user?.displayName || '테스터02');
      if (isAdminAccount(senderNickname)) {
        senderNickname = '테스터02';
      }
    }
    const chatId = body.chatId || body.roomId || `chat-gift-${Date.now()}`;
    const rawPoints = Number(body.points ?? body.honeyAmount ?? body.amount ?? body.pricePoints ?? 100);
    const points = Number.isFinite(rawPoints) && rawPoints > 0 ? Math.floor(rawPoints) : 100;
    const giftName = body.giftName || body.name || '선물';
    const giftIcon = body.icon || body.thumbnailUrl || null;

    // 수신자(상대방/방주인) 확인 및 자가 선물 방지
    const room = this.chatService.getRoom(chatId);
    let receiverId = body.receiverId || body.targetUserId;
    if (!receiverId && room) {
      if (room.counterpart?.id && room.counterpart.id !== userId) {
        receiverId = room.counterpart.id;
      } else {
        receiverId = room.participantIds.find((id) => id !== userId) || room.counterpart?.displayName;
      }
    }

    if (room?.isWaiting && !receiverId) {
      throw new BadRequestException(
        '상대방이 입장한 후 호감 표시로 선물을 보내주세요.',
      );
    }

    if (receiverId && receiverId === userId) {
      throw new BadRequestException(
        '본인에게는 선물을 보낼 수 없습니다.',
      );
    }

    if (!receiverId) {
      receiverId = 'demo-receiver';
    }

    let updatedBalance: number | null = null;
    try {
      const spendRes = await this.honeyWallet.spendHoneyForGiftOrItem({
        senderId: userId,
        receiverId,
        amount: points,
        kind: 'GIFT_SENT',
        referenceId: chatId,
        memo: `1:1 채팅 선물 (${giftName})`,
      });
      updatedBalance = spendRes.pointBalance;
    } catch (err: any) {
      if (err?.status === 400) {
        const msgText = String(err?.message || '');
        if (msgText.includes('사용자 정보를 찾을 수 없습니다')) {
          // 웹 포털 데모/시드 계정 등 DB에 없는 발신자인 경우 데모 지갑으로 안전 처리
          updatedBalance = Math.max(0, 10000 - points);
        } else {
          // 보유 꿀떡 부족, 동일 명의 CI 차단, 1일 무료 한도 초과 등 명확한 사유 전달
          throw err;
        }
      } else {
        updatedBalance = await this.chatService.deductPoints(userId, points);
        if (receiverId) {
          await this.chatService.addPoints(receiverId, points).catch(() => {});
        }
      }
    }

    const msg = await this.chatService.sendMessage(userId, {
      chatId,
      content: `🎁 [선물] ${giftName} (${points} 꿀떡)을 보냈습니다!`,
      type: 'gift',
      clientMessageId: body.clientMessageId,
      giftPoints: points,
      giftName,
      giftIcon,
      senderNickname,
      senderName: senderNickname,
    });
    return {
      ok: true,
      data: msg,
      message: msg,
      spendableBalance: updatedBalance !== null ? updatedBalance : Math.max(0, 10000 - points),
      transactionId: `gift-tx-${Date.now()}`,
    };
  }

  // =========================================================================
  // 1. 추천 대화방 (Open Waiting Rooms)
  // =========================================================================
  @Public()
  @Get('open-rooms')
  async getOpenRooms(@CurrentUser() user?: any) {
    const userId = user?.id || user?.sub || 'guest';
    const list = await this.chatService.getOpenRooms(userId);
    return { ok: true, data: list, items: list };
  }

  @Public()
  @Post('open-rooms')
  async createOpenRoom(@CurrentUser() user: any, @Body() body: any) {
    const userId = user?.id || user?.sub || body.userId || 'guest';
    const room = await this.chatService.createOpenRoom(userId, body);
    return { ok: true, data: room, room };
  }

  @Public()
  @Post('open-rooms/:id/join')
  async joinOpenRoom(@CurrentUser() user: any, @Param('id') id: string) {
    const userId = user?.id || user?.sub || 'guest';
    const res = await this.chatService.joinOpenRoom(userId, id);
    return { ok: true, ...res };
  }

  // =========================================================================
  // 2. 1:1 대화 신청/수락/거절 시스템 (Chat Requests)
  // =========================================================================
  @Public()
  @Get('requests')
  async getChatRequests(@CurrentUser() user?: any) {
    const userId = user?.id || user?.sub || 'guest';
    const list = await this.chatService.getReceivedRequests(userId);
    return { ok: true, data: list, items: list };
  }

  @Public()
  @Post('requests')
  async sendChatRequest(@CurrentUser() user: any, @Body() body: any) {
    const userId = user?.id || user?.sub || body.senderId || 'guest';
    const item = await this.chatService.sendChatRequest(userId, body);
    return { ok: true, data: item, request: item };
  }

  @Public()
  @Post('requests/:id/accept')
  async acceptChatRequest(@CurrentUser() user: any, @Param('id') id: string) {
    const userId = user?.id || user?.sub || 'guest';
    const res = await this.chatService.acceptChatRequest(userId, id);
    return { ok: true, ...res };
  }

  @Public()
  @Post('requests/:id/reject')
  async rejectChatRequest(@CurrentUser() user: any, @Param('id') id: string) {
    const userId = user?.id || user?.sub || 'guest';
    const res = await this.chatService.rejectChatRequest(userId, id);
    return { ok: true, ...res };
  }
}


