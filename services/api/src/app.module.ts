import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from 'nestjs-prisma';
import { APP_GUARD } from '@nestjs/core';

import { HealthModule } from './modules/health/health.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { CallsModule } from './modules/calls/calls.module';
import { StreamingModule } from './modules/streaming/streaming.module';
import { AiStaffModule } from './modules/ai-staff/ai-staff.module';
import { AdminModule } from './modules/admin/admin.module';
import { GiftsModule } from './modules/gifts/gifts.module';
import { StoreModule } from './modules/store/store.module';
import { WsModule } from './modules/ws/ws.module';
import { ChatModule } from './modules/chat/chat.module';
import { MediaModule } from './modules/media/media.module';
import { MarketModule } from './modules/market/market.module';
import { MerchantsModule } from './modules/merchants/merchants.module';
import { SudaModule } from './modules/suda/suda.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { AffiliateModule } from './modules/affiliate/affiliate.module';
import { WholesaleModule } from './wholesale/wholesale.module';
import { HoneyWalletModule } from './modules/honey-wallet/honey-wallet.module';
import { GiftishowModule } from './modules/giftishow/giftishow.module';
import { EventsModule } from './modules/events/events.module';
import { JwtAuthGuard } from './modules/auth/jwt.guard';
import { AdminPermissionsGuard } from './common/admin-permissions.guard';
import { AppController } from './app.controller';

@Module({
  controllers: [AppController],
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
    PrismaModule.forRoot({ isGlobal: true }),
    HealthModule,
    AuthModule,
    UsersModule,
    CallsModule,
    StreamingModule,
    AiStaffModule,
    AdminModule,
    GiftsModule,
    StoreModule,
    WsModule,
    ChatModule,
    MediaModule,
    MarketModule,
    MerchantsModule,
    SudaModule,
    PaymentsModule,
    AffiliateModule,
    WholesaleModule,
    HoneyWalletModule,
    GiftishowModule,
    EventsModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: AdminPermissionsGuard },
  ],
})
export class AppModule {}
