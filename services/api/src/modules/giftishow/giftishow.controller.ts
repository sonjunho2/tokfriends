import { BadRequestException, Body, Controller, Get, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles, RolesGuard } from '../../common/roles.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { Public } from '../auth/public.decorator';
import { GiftishowService } from './giftishow.service';

@ApiTags('giftishow')
@Controller()
export class GiftishowController {
  constructor(private readonly giftishow: GiftishowService) {}

  @Public()
  @Get('store/giftishow/products')
  @ApiOperation({ summary: '모바일 기프티콘 교환소 노출 상품 목록 조회' })
  listPublicProducts(@Query('category') category?: string) {
    return this.giftishow.listPublicProducts(category);
  }

  @Post('store/giftishow/exchange')
  @ApiBearerAuth()
  @ApiOperation({ summary: '무료 꿀떡 전용 기프티쇼 비즈 모바일 쿠폰 교환' })
  exchangeCoupon(
    @CurrentUser() user: any,
    @Body() body: { goodsCode: string; phoneNumber: string; agreedNonRefund?: boolean },
  ) {
    const userId = user?.id || user?.sub;
    if (!userId) throw new BadRequestException('로그인이 필요합니다.');
    return this.giftishow.exchangeCoupon(userId, body);
  }

  @Get('store/giftishow/orders/me')
  @ApiBearerAuth()
  @ApiOperation({ summary: '내 기프티콘 교환/발송 내역 조회' })
  listMyOrders(@CurrentUser() user: any) {
    const userId = user?.id || user?.sub;
    if (!userId) return { ok: true, items: [] };
    return this.giftishow.listMyOrders(userId);
  }

  // ===== 관리자 전용 =====
  @UseGuards(RolesGuard)
  @Roles('admin', 'SUPER_ADMIN', 'MANAGER')
  @ApiBearerAuth()
  @Get('admin/giftishow/config')
  @ApiOperation({ summary: '기프티쇼 비즈 API 설정 조회 (마스킹)' })
  getAdminConfig() {
    return this.giftishow.getAdminConfig();
  }

  @UseGuards(RolesGuard)
  @Roles('admin', 'SUPER_ADMIN', 'MANAGER')
  @ApiBearerAuth()
  @Put('admin/giftishow/config')
  @ApiOperation({ summary: '기프티쇼 비즈 API 키 및 운영 모드(MOCK/LIVE) 저장' })
  updateAdminConfig(
    @Body()
    body: {
      authKey?: string;
      tokenKey?: string;
      userId?: string;
      mode?: 'MOCK' | 'LIVE';
      lowBalanceThreshold?: number;
    },
  ) {
    return this.giftishow.updateAdminConfig(body);
  }

  @UseGuards(RolesGuard)
  @Roles('admin', 'SUPER_ADMIN', 'MANAGER')
  @ApiBearerAuth()
  @Post('admin/giftishow/config/test')
  @ApiOperation({ summary: '기프티쇼 비즈 API 연결 테스트 (비즈머니 조회)' })
  testConnection() {
    return this.giftishow.testConnection();
  }

  @UseGuards(RolesGuard)
  @Roles('admin', 'SUPER_ADMIN', 'MANAGER')
  @ApiBearerAuth()
  @Get('admin/giftishow/products')
  @ApiOperation({ summary: '관리자 기프티쇼 비즈 상품 전체 조회' })
  listAdminProducts() {
    return this.giftishow.listAdminProducts();
  }

  @UseGuards(RolesGuard)
  @Roles('admin', 'SUPER_ADMIN', 'MANAGER')
  @ApiBearerAuth()
  @Post('admin/giftishow/products/sync')
  @ApiOperation({ summary: '기프티쇼 비즈 상품 카탈로그 동기화' })
  syncProducts() {
    return this.giftishow.syncProducts();
  }

  @UseGuards(RolesGuard)
  @Roles('admin', 'SUPER_ADMIN', 'MANAGER')
  @ApiBearerAuth()
  @Patch('admin/giftishow/products/:id')
  @ApiOperation({ summary: '기프티쇼 비즈 상품 노출 ON/OFF 및 가격 수정' })
  updateProduct(
    @Param('id') id: string,
    @Body() body: { isVisible?: boolean; honeyPrice?: number; sortOrder?: number },
  ) {
    return this.giftishow.updateProduct(id, body);
  }

  @UseGuards(RolesGuard)
  @Roles('admin', 'SUPER_ADMIN', 'MANAGER')
  @ApiBearerAuth()
  @Get('admin/giftishow/bizmoney')
  @ApiOperation({ summary: '기프티쇼 비즈머니 예치금 잔액 조회' })
  getBizMoney() {
    return this.giftishow.getBizMoneyBalance();
  }

  @UseGuards(RolesGuard)
  @Roles('admin', 'SUPER_ADMIN', 'MANAGER')
  @ApiBearerAuth()
  @Get('admin/giftishow/orders')
  @ApiOperation({ summary: '기프티쇼 비즈 발송 이력 조회' })
  listAdminOrders() {
    return this.giftishow.listAdminOrders();
  }

  @UseGuards(RolesGuard)
  @Roles('admin', 'SUPER_ADMIN', 'MANAGER')
  @ApiBearerAuth()
  @Post('admin/giftishow/orders/:id/resend')
  @ApiOperation({ summary: '기프티쇼 비즈 쿠폰 재발송' })
  resendOrder(@Param('id') id: string) {
    return this.giftishow.resendOrder(id);
  }
}
