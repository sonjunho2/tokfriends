import { Module, forwardRef } from '@nestjs/common';
import { OrchestratorService } from './orchestrator.service';
import { AdminGateway } from './admin.gateway';
import { AiStaffController } from './ai-staff.controller';
import { AiSourcingService } from './sourcing.service';
import { WsModule } from '../ws/ws.module';
import { WholesaleModule } from '../../wholesale/wholesale.module';

@Module({
  imports: [forwardRef(() => WsModule), WholesaleModule],
  controllers: [AiStaffController],
  providers: [OrchestratorService, AdminGateway, AiSourcingService],
  exports: [OrchestratorService, AdminGateway, AiSourcingService],
})
export class AiStaffModule {}
