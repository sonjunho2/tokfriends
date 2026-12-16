import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { AffiliateService } from './affiliate.service';
import {
  ActionAffiliateProposalDto,
  CounterAffiliateProposalDto,
  CreateAffiliateProposalDto,
  PickAffiliateProductDto,
  QueryAffiliateProductsDto,
} from './dto/affiliate.dto';
import { Public } from '../auth/public.decorator';

@ApiTags('Affiliate (스트리머 제휴 위탁 판매)')
@Controller(['affiliate', 'api/affiliate'])
export class AffiliateController {
  constructor(private readonly affiliateService: AffiliateService) {}

  @Get('products')
  @Public()
  @ApiOperation({ summary: '스트리머 방송 판매용 제휴 허용 상품 목록 조회 (본사 직영 + 입점사 상품)' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'category', required: false })
  @ApiQuery({ name: 'ownerType', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'offset', required: false })
  async getAffiliateProducts(@Query() query: QueryAffiliateProductsDto) {
    return this.affiliateService.getAffiliateProducts(query);
  }

  @Post('products/pick')
  @Public()
  @ApiOperation({ summary: '스트리머가 특정 상품을 [내 방송 판매 상품]으로 바구니에 담기' })
  async pickProduct(@Req() req: any, @Body() dto: PickAffiliateProductDto) {
    const streamerId =
      dto.streamerId ||
      req.user?.id ||
      req.user?.sub ||
      req.query?.streamerId ||
      'streamer-default';
    return this.affiliateService.pickProduct(streamerId, dto);
  }

  @Get('my-products')
  @Public()
  @ApiOperation({ summary: '스트리머 본인이 담아둔 제휴 판매 상품 목록 조회 (D LIVE 방송 시 핀 목록에 우선 노출)' })
  @ApiQuery({ name: 'streamerId', required: false })
  async getMyProducts(@Req() req: any, @Query('streamerId') queryStreamerId?: string) {
    const streamerId =
      queryStreamerId ||
      req.user?.id ||
      req.user?.sub ||
      req.query?.streamerId ||
      'streamer-default';
    return this.affiliateService.getMyProducts(streamerId);
  }

  @Delete('my-products/:productId')
  @Public()
  @ApiOperation({ summary: '스트리머 방송 판매 제휴 바구니에서 상품 제거' })
  async unpickProduct(@Req() req: any, @Param('productId') productId: string) {
    const streamerId =
      req.query?.streamerId ||
      req.user?.id ||
      req.user?.sub ||
      'streamer-default';
    return this.affiliateService.unpickProduct(streamerId, productId);
  }

  @Get('stats')
  @Public()
  @ApiOperation({ summary: '스트리머 제휴 판매 실적 및 정산 통계 조회' })
  async getStreamerStats(@Req() req: any, @Query('streamerId') queryStreamerId?: string) {
    const streamerId =
      queryStreamerId ||
      req.user?.id ||
      req.user?.sub ||
      req.query?.streamerId ||
      'streamer-default';
    return this.affiliateService.getStreamerStats(streamerId);
  }

  // =========================================================================
  // 3주체 양방향 제휴 제안 · 역제안(재제안) 협상 API
  // =========================================================================

  @Post('proposals')
  @Public()
  @ApiOperation({ summary: '제휴 신청(스트리머) 또는 섭외 제안(본사/입점사) 생성' })
  async createProposal(@Req() req: any, @Body() dto: CreateAffiliateProposalDto) {
    const actorId = req.user?.id || req.user?.sub || dto.streamerId || 'streamer-default';
    return this.affiliateService.createProposal(actorId, dto);
  }

  @Patch('proposals/:id/counter')
  @Public()
  @ApiOperation({ summary: '커미션율·특가·메시지 역제안(재제안)' })
  async counterProposal(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: CounterAffiliateProposalDto,
  ) {
    const actorId = req.user?.id || req.user?.sub || 'partner-admin';
    return this.affiliateService.counterProposal(id, actorId, dto);
  }

  @Patch('proposals/:id/accept')
  @Public()
  @ApiOperation({ summary: '현재 제안 조건 최종 합의 수락 및 내 제휴 상품 등록' })
  async acceptProposal(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: ActionAffiliateProposalDto,
  ) {
    const actorId = req.user?.id || req.user?.sub || 'partner-admin';
    return this.affiliateService.acceptProposal(id, actorId, dto);
  }

  @Patch('proposals/:id/reject')
  @Public()
  @ApiOperation({ summary: '제휴 제안 거절' })
  async rejectProposal(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: ActionAffiliateProposalDto,
  ) {
    const actorId = req.user?.id || req.user?.sub || 'partner-admin';
    return this.affiliateService.rejectProposal(id, actorId, dto);
  }

  @Get('proposals/product/:productId/my-status')
  @Public()
  @ApiOperation({ summary: '특정 상품에 대한 로그인 스트리머의 제휴 상태 및 확정 커미션율 조회' })
  async getMyProductAffiliateStatus(
    @Req() req: any,
    @Param('productId') productId: string,
    @Query('streamerId') queryStreamerId?: string,
  ) {
    const streamerId = queryStreamerId || req.user?.id || req.user?.sub || 'streamer-default';
    return this.affiliateService.getMyProductAffiliateStatus(productId, streamerId);
  }

  @Get('proposals')
  @Public()
  @ApiOperation({ summary: '권한별 제휴 제안 목록 조회 (HQ / SELLER / STREAMER / ALL)' })
  async listProposals(
    @Req() req: any,
    @Query('scope') scope?: string,
    @Query('status') status?: string,
    @Query('productId') productId?: string,
    @Query('streamerId') streamerId?: string,
    @Query('sellerId') sellerId?: string,
  ) {
    const actorId = req.user?.id || req.user?.sub || 'streamer-default';
    return this.affiliateService.listProposals(actorId, {
      scope,
      status,
      productId,
      streamerId,
      sellerId,
    });
  }

  @Get('streamers')
  @Public()
  @ApiOperation({ summary: '섭외 가능한 활동 스트리머 목록 및 방송·판매 실적 조회' })
  async listAvailableStreamers(@Query('search') search?: string) {
    return this.affiliateService.listAvailableStreamers(search);
  }
}
