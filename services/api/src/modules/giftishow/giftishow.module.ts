import { Module } from '@nestjs/common';
import { GiftishowController } from './giftishow.controller';
import { GiftishowService } from './giftishow.service';

@Module({
  controllers: [GiftishowController],
  providers: [GiftishowService],
  exports: [GiftishowService],
})
export class GiftishowModule {}
