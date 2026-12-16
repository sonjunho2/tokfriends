import { Module, forwardRef } from '@nestjs/common';
import { OrchestratorService } from './orchestrator.service';
import { AdminGateway } from './admin.gateway';
import { AiStaffController } from './ai-staff.controller';
import { AiSourcingService } from './sourcing.service';
import { WsModule } from '../ws/ws.module';
import { WholesaleModule } from '../../wholesale/wholesale.module';
import { AdminModule } from '../admin/admin.module';

@Module({
  imports: [forwardRef(() => WsModule), WholesaleModule, forwardRef(() => AdminModule)],
  controllers: [AiStaffController],
  providers: [OrchestratorService, AdminGateway, AiSourcingService],
  exports: [OrchestratorService, AdminGateway, AiSourcingService],
})
export class AiStaffModule {}
