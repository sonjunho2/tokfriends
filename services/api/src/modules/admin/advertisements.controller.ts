import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags, ApiQuery } from '@nestjs/swagger';
import { RolesGuard, Roles } from '../../common/roles.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { Public } from '../auth/public.decorator';
import { AdsRewardsService, AdvertisementItem } from './ads-rewards.service';
import { OfferwallService } from '../honey-wallet/offerwall.service';

@ApiTags('advertisements & ads')
@Controller(['ads', 'advertisements'])
export class AdvertisementsController {
  constructor(
    private readonly adsRewardsService: AdsRewardsService,
    private readonly offerwallService: OfferwallService,
  ) {}

  /**
   * 활성화된 배너 광고 조회 (HOME_BANNER, MARKET_BANNER, LIVE_BANNER 등)
   */
  @Public()
  @Get('placements/:placement')
  @ApiOperation({ summary: '구좌별 활성화된 배너 광고 목록 조회' })
  async getPlacements(@Param('placement') placement: string) {
    const list = await this.adsRewardsService.getPlacements(placement);
    return { ok: true, data: list, items: list };
  }

  /**
   * Google AdMob SSV(Server-Side Verification) 콜백 엔드포인트
   */
  @Public()
  @Get('ssv/admob')
  @ApiOperation({ summary: 'Google AdMob SSV 서버 측 검증 및 무료 꿀떡 적립 콜백' })
  async handleAdMobSsv(@Req() req: any, @Query() query: Record<string, any>) {
    const rawUrl = String(req?.originalUrl || req?.url || '');
    const qIndex = rawUrl.indexOf('?');
    const rawQueryString = qIndex >= 0 ? rawUrl.slice(qIndex + 1) : '';
    return this.adsRewardsService.verifyAdMobSsvAndAward(query, rawQueryString);
  }

  /**
   * 오퍼월(Offerwall) Postback 검증 및 적립 엔드포인트 (POST / GET 공용)
   */
  @Public()
  @Post('ssv/offerwall/:provider')
  @ApiOperation({ summary: '오퍼월 Postback 리워드 적립 콜백 (POST)' })
  async handleOfferwallPostback(
    @Param('provider') provider: string,
    @Body()
    body: {
      userId?: string;
      transactionId?: string;
      rewardAmount?: number;
      grossAmount?: number;
      campaignName?: string;
      signature?: string;
      token?: string;
    },
  ) {
    return this.offerwallService.handlePostback(provider, body || {});
  }

  @Public()
  @Get('ssv/offerwall/:provider')
  @ApiOperation({ summary: '오퍼월 Postback 리워드 적립 콜백 (GET)' })
  async handleOfferwallPostbackGet(
    @Param('provider') provider: string,
    @Query() query: Record<string, any>,
  ) {
    return this.offerwallService.handlePostback(provider, {
      userId: query.userId || query.usrkey || query.usn || query.user_id,
      transactionId: query.transactionId || query.seq_id || query.tx_id || query.transaction_id,
      grossAmount: Number(query.grossAmount ?? query.cost ?? query.rewardAmount ?? query.point ?? 0),
      campaignName: query.campaignName || query.title,
      signature: query.signature || query.sig,
      token: query.token,
    });
  }

  /**
   * 보상형 광고 시청 완료 콜백 시 유저 지갑에 무료 꿀떡 지급 (SSV 강제 모드 시 차단)
   */
  @Public()
  @Post('reward/claim')
  @ApiOperation({ summary: '보상형 광고 시청 완료 콜백 및 10 ON 리워드 지급 (일일 5회 제한)' })
  async claimAdReward(
    @Req() req: any,
    @CurrentUser() user: any,
    @Body() body: { userId?: string; userNickname?: string },
  ) {
    const effectiveUserId = user?.id || user?.sub || body?.userId || req.user?.id || 'usr_guest';
    const effectiveNickname = user?.nickname || user?.displayName || body?.userNickname || '회원';

    return this.adsRewardsService.claimAdReward(effectiveUserId, effectiveNickname);
  }

  /**
   * 광고 노출 수 증가
   */
  @Public()
  @Post(':id/impression')
  @ApiOperation({ summary: '광고 노출(Impression) 카운트 기록' })
  async recordImpression(@Param('id') id: string) {
    return this.adsRewardsService.recordImpression(id);
  }

  /**
   * 광고 클릭 수 증가
   */
  @Public()
  @Post(':id/click')
  @ApiOperation({ summary: '광고 클릭(Click) 카운트 기록' })
  async recordClick(@Param('id') id: string) {
    return this.adsRewardsService.recordClick(id);
  }

  // ==========================================
  // 관리자 전용 배너 광고 관리 API
  // ==========================================

  @Get('admin/list')
  @Public()
  async getAdminAds(@Query('placement') placement?: string) {
    const list = await this.adsRewardsService.getAdvertisements(placement);
    return { ok: true, data: list, items: list };
  }

  @Get('admin/stats')
  @Public()
  async getAdminAdStats() {
    const stats = await this.adsRewardsService.getAdStats();
    return { ok: true, data: stats };
  }

  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @Post('admin')
  async createAdminAd(
    @CurrentUser() actor: any,
    @Body() dto: Partial<AdvertisementItem>,
  ) {
    const created = await this.adsRewardsService.createAdvertisement(dto);
    return { ok: true, data: created };
  }

  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @Patch('admin/:id')
  async updateAdminAd(
    @CurrentUser() actor: any,
    @Param('id') id: string,
    @Body() dto: Partial<AdvertisementItem>,
  ) {
    const updated = await this.adsRewardsService.updateAdvertisement(id, dto);
    return { ok: true, data: updated };
  }

  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @Delete('admin/:id')
  async deleteAdminAd(@CurrentUser() actor: any, @Param('id') id: string) {
    await this.adsRewardsService.deleteAdvertisement(id);
    return { ok: true, id };
  }
}
