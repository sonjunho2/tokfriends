import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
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
}
