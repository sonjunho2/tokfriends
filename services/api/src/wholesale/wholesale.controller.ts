import { Body, Controller, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles, RolesGuard } from '../common/roles.guard';
import { WholesaleService } from './wholesale.service';
import { WholesaleModeType, WholesaleSalesTypeValue } from './wholesale.types';

@ApiTags('admin-wholesale')
@ApiBearerAuth()
@UseGuards(RolesGuard)
@Roles('admin', 'SUPER_ADMIN', 'MANAGER')
@Controller('admin/wholesale')
export class WholesaleController {
  constructor(private readonly wholesaleService: WholesaleService) {}

  @Get('configs')
  @ApiOperation({ summary: '도매처(도매매/온채널) API 연동 설정 목록 조회' })
  getConfigs() {
    return this.wholesaleService.getConfigs();
  }

  @Put('configs/:vendorCode')
  @ApiOperation({ summary: '도매처 API 키 및 MOCK/LIVE 모드 설정 저장' })
  updateConfig(
    @Param('vendorCode') vendorCode: string,
    @Body()
    body: {
      apiKey?: string;
      apiSecret?: string;
      vendorUserId?: string;
      mode?: WholesaleModeType;
      isActive?: boolean;
    },
  ) {
    return this.wholesaleService.updateConfig(vendorCode, body);
  }

  @Post('configs/:vendorCode/test')
  @ApiOperation({ summary: '도매처 연동 테스트 및 예치금 잔액 갱신' })
  testConfig(@Param('vendorCode') vendorCode: string) {
    return this.wholesaleService.testConfig(vendorCode);
  }

  @Get('products/search')
  @ApiOperation({ summary: '도매처 상품 검색 (모꼬 기등록 여부 포함)' })
  searchProducts(
    @Query('vendorCode') vendorCode = 'DOMAEMAE',
    @Query('query') query?: string,
    @Query('page') page?: string,
    @Query('category') category?: string,
    @Query('sort') sort?: 'popular' | 'latest' | 'price_asc',
  ) {
    return this.wholesaleService.searchProducts(vendorCode, {
      query,
      page: page ? Number(page) : 1,
      category,
      sort,
    });
  }

  @Post('products/import')
  @ApiOperation({ summary: '선택한 도매 상품을 모꼬 마켓에 일괄 등록' })
  importProducts(
    @Body()
    body: {
      vendorCode: string;
      marginRate?: number;
      fixedPrice?: number;
      salesType?: WholesaleSalesTypeValue;
      isParty100Event?: boolean;
      party100Price?: number;
      party100Stock?: number;
      category?: string;
      isAutoSync?: boolean;
      isPriceLocked?: boolean;
      items: Array<{
        vendorProductId: string;
        vendorOptionId?: string;
        name: string;
        supplyPrice: number;
        recommendedPrice?: number;
        shippingFee?: number;
        stock?: number;
        imageUrl?: string;
        description?: string;
        category?: string;
      }>;
    },
  ) {
    return this.wholesaleService.importProducts(body);
  }

  @Get('orders/pending')
  @ApiOperation({ summary: '도매 발주 대기 주문 목록 조회' })
  getPendingOrders() {
    return this.wholesaleService.getOrders('PENDING_VENDOR_ORDER');
  }

  @Get('orders')
  @ApiOperation({ summary: '도매 발주 전체/상태별 주문 목록 조회' })
  getOrders(@Query('status') status?: string) {
    return this.wholesaleService.getOrders(status);
  }

  @Post('orders/seed-mock')
  @ApiOperation({ summary: '테스트용 도매 발주 대기 가상 주문 생성' })
  seedMockOrders() {
    return this.wholesaleService.seedMockPendingOrders();
  }

  @Post('orders/batch-order')
  @ApiOperation({ summary: '선택한 주문 도매처 일괄 발주 및 예치금 결제' })
  batchOrder(@Body() body: { orderIds: string[] }) {
    return this.wholesaleService.batchOrder(body?.orderIds || []);
  }

  @Post('orders/sync-tracking')
  @ApiOperation({ summary: '발주 완료 주문의 송장번호 즉시 동기화' })
  syncTracking(@Body() body?: { orderIds?: string[] }) {
    return this.wholesaleService.syncTracking(body?.orderIds);
  }

  @Post('products/sync')
  @ApiOperation({ summary: '소싱 상품 품절·재고·공급가 즉시 동기화' })
  syncProductsCatalog() {
    return this.wholesaleService.syncCatalog();
  }

  @Get('analytics')
  @ApiOperation({ summary: '도매 소싱 및 회사 통합 커머스 수익·정산 요약 조회' })
  getAnalytics() {
    return this.wholesaleService.getAnalyticsSummary();
  }
}
