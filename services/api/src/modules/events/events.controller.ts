import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UnauthorizedException } from '@nestjs/common';
import { Public } from '../auth/public.decorator';
import { EventsService, type UpsertEventCampaignDto } from './events.service';

@Controller()
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Public()
  @Get('events/active')
  async getActiveEvents(@Query('homeOnly') homeOnly?: string) {
    const items = await this.eventsService.listActive(homeOnly === 'true');
    return { ok: true, items };
  }

  @Public()
  @Get('events/ended')
  async getEndedEvents() {
    const items = await this.eventsService.listEnded();
    return { ok: true, items };
  }

  @Public()
  @Get('events/:id/progress')
  async getEventProgress(@Param('id') id: string, @Req() req: any) {
    const userId = req?.user?.id || req?.user?.sub;
    const progress = await this.eventsService.getCampaignProgress(id, userId);
    return { ok: true, progress };
  }

  @Post('events/:id/spin')
  async spinEvent(@Param('id') id: string, @Req() req: any) {
    const userId = req?.user?.id || req?.user?.sub;
    if (!userId) throw new UnauthorizedException('로그인이 필요합니다.');
    return this.eventsService.executeSpin(id, userId);
  }

  @Post('events/:id/ad-spin-charge')
  async chargeAdSpin(@Param('id') id: string, @Req() req: any) {
    const userId = req?.user?.id || req?.user?.sub;
    if (!userId) throw new UnauthorizedException('로그인이 필요합니다.');
    return this.eventsService.chargeAdSpin(id, userId);
  }

  @Post('events/:id/ad-step')
  async adStepEvent(@Param('id') id: string, @Req() req: any) {
    const userId = req?.user?.id || req?.user?.sub;
    if (!userId) throw new UnauthorizedException('로그인이 필요합니다.');
    return this.eventsService.executeAdStep(id, userId);
  }

  @Post('events/:id/claim')
  async claimEvent(@Param('id') id: string, @Req() req: any) {
    const userId = req?.user?.id || req?.user?.sub;
    if (!userId) throw new UnauthorizedException('로그인이 필요합니다.');
    return this.eventsService.claimCampaignReward(id, userId);
  }

  @Public()
  @Get('events/:id/party/status')
  async getPartyStatus(@Param('id') id: string, @Req() req: any) {
    const userId = req?.user?.id || req?.user?.sub;
    const status = await this.eventsService.getPartyStatus(id, userId);
    return { ok: true, ...status };
  }

  @Post('events/:id/party/start')
  async startPartyRound(
    @Param('id') id: string,
    @Req() req: any,
    @Body() body: { productId: string },
  ) {
    const userId = req?.user?.id || req?.user?.sub;
    if (!userId) throw new UnauthorizedException('로그인이 필요합니다.');
    const status = await this.eventsService.startPartyRound(id, userId, body?.productId);
    return { ok: true, ...status };
  }

  @Post('events/:id/party/ad-step')
  async verifyPartyAdStep(@Param('id') id: string, @Req() req: any) {
    const userId = req?.user?.id || req?.user?.sub;
    if (!userId) throw new UnauthorizedException('로그인이 필요합니다.');
    const status = await this.eventsService.verifyPartyAdStep(id, userId);
    return { ok: true, ...status };
  }

  @Post('events/:id/party/claim-order')
  async claimPartyOrder(
    @Param('id') id: string,
    @Req() req: any,
    @Body() body?: { recipientName?: string; recipientPhone?: string; shippingAddress?: string },
  ) {
    const userId = req?.user?.id || req?.user?.sub;
    if (!userId) throw new UnauthorizedException('로그인이 필요합니다.');
    return this.eventsService.claimPartyOrder(id, userId, body);
  }

  @Public()
  @Get('events/:id/raffle/status')
  async getRaffleStatus(@Param('id') id: string, @Req() req: any) {
    const userId = req?.user?.id || req?.user?.sub;
    const status = await this.eventsService.getRaffleStatus(id, userId);
    return { ok: true, ...status };
  }

  @Post('events/:id/raffle/open-capsule')
  async openRaffleCapsule(@Param('id') id: string, @Req() req: any) {
    const userId = req?.user?.id || req?.user?.sub;
    if (!userId) throw new UnauthorizedException('로그인이 필요합니다.');
    return this.eventsService.openRaffleCapsule(id, userId);
  }

  @Post('events/:id/raffle/reviews')
  async createRaffleReview(
    @Param('id') id: string,
    @Req() req: any,
    @Body() body: { rating?: number; content: string; imageUrl?: string },
  ) {
    const userId = req?.user?.id || req?.user?.sub;
    if (!userId) throw new UnauthorizedException('로그인이 필요합니다.');
    return this.eventsService.createRaffleReview(id, userId, body);
  }

  @Post('admin/events/:id/raffle/draw-now')
  async drawRaffleNow(
    @Param('id') id: string,
    @Body() body?: { dryRun?: boolean },
  ) {
    return this.eventsService.executeRaffleDraw(id, true, Boolean(body?.dryRun));
  }

  @Patch('admin/events/raffle/reviews/:reviewId/hide')
  async toggleRaffleReviewHidden(
    @Param('reviewId') reviewId: string,
    @Body() body: { isHidden: boolean },
  ) {
    return this.eventsService.toggleRaffleReviewHidden(reviewId, Boolean(body?.isHidden));
  }

  @Get('admin/events/party-products')
  async listAdminPartyProducts() {
    return this.eventsService.getAdminParty100Pool();
  }

  @Patch('admin/events/party-products/:id/thumbnail')
  async updateAdminPartyProductThumbnail(
    @Param('id') id: string,
    @Body() body: { thumbnailUrl: string },
  ) {
    return this.eventsService.updateAdminPartyProductThumbnail(id, body?.thumbnailUrl);
  }

  @Get('admin/events')
  async listAdminEvents() {
    const items = await this.eventsService.listAllAdmin();
    return { ok: true, items };
  }

  @Post('admin/events')
  async createAdminEvent(@Body() body: UpsertEventCampaignDto) {
    const item = await this.eventsService.create(body);
    return { ok: true, item };
  }

  @Patch('admin/events/:id')
  async updateAdminEvent(
    @Param('id') id: string,
    @Body() body: Partial<UpsertEventCampaignDto>,
  ) {
    const item = await this.eventsService.update(id, body);
    return { ok: true, item };
  }

  @Delete('admin/events/:id')
  async deleteAdminEvent(@Param('id') id: string) {
    return this.eventsService.remove(id);
  }

  @Post('admin/events/:id/duplicate')
  async duplicateAdminEvent(
    @Param('id') id: string,
    @Body() body?: { title?: string; startAt?: string; endAt?: string },
  ) {
    const item = await this.eventsService.duplicate(id, body);
    return { ok: true, item };
  }

  @Post('admin/events/:id/simulate')
  async simulateAdminEvent(
    @Param('id') id: string,
    @Body() body: { action?: string; count?: number; productId?: string },
  ) {
    return this.eventsService.simulateCampaign(id, body || {});
  }

  @Post('admin/events/:id/reset-progress')
  async resetCampaignProgress(@Param('id') id: string) {
    return this.eventsService.resetProgress(id);
  }

  @Post('admin/events/reset-all-progress')
  async resetAllCampaignProgress() {
    return this.eventsService.resetProgress();
  }
}
