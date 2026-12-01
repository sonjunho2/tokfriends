import { Global, Module } from '@nestjs/common';
import { HoneyWalletService } from './honey-wallet.service';

@Global()
@Module({
  providers: [HoneyWalletService],
  exports: [HoneyWalletService],
})
export class HoneyWalletModule {}
