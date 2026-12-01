import { Global, Module } from '@nestjs/common';
import { HoneyWalletService } from './honey-wallet.service';
import { OfferwallService } from './offerwall.service';

@Global()
@Module({
  providers: [HoneyWalletService, OfferwallService],
  exports: [HoneyWalletService, OfferwallService],
})
export class HoneyWalletModule {}
