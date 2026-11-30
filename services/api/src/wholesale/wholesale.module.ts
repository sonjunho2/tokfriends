import { Module } from '@nestjs/common';
import { DomaemaeAdapter } from './adapters/domaemae.adapter';
import { OnchannelAdapter } from './adapters/onchannel.adapter';
import { WholesaleController } from './wholesale.controller';
import { WholesaleService } from './wholesale.service';

@Module({
  controllers: [WholesaleController],
  providers: [WholesaleService, DomaemaeAdapter, OnchannelAdapter],
  exports: [WholesaleService],
})
export class WholesaleModule {}
