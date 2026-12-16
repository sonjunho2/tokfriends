import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsString, IsOptional, IsIn, IsNumber, IsArray, IsBoolean, Min, Max } from 'class-validator';
import { OrchestratorService } from './orchestrator.service';
import { AdminGateway } from './admin.gateway';
import { AiSourcingService } from './sourcing.service';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { CurrentUser } from '../auth/current-user.decorator';

export class ReviewDecisionDto {
  @IsString()
  @IsIn(['APPROVED', 'REJECTED', 'MODIFIED'])
  action: 'APPROVED' | 'REJECTED' | 'MODIFIED';

  @IsOptional()
  @IsString()
  overrideAction?: string;

  @IsOptional()
  @IsString()
  adminMemo?: string;
}

export class TestTriggerDto {
  @IsString()
  channelId: string;

  @IsString()
  hostId: string;

  @IsOptional()
  @IsNumber()
  riskScore?: number;

  @IsOptional()
  @IsArray()
  violationTags?: string[];

  @IsOptional()
  @IsString()
  rationale?: string;

  @IsOptional()
  @IsString()
  snapshotUrl?: string;
}

export class UpdateSourcingConfigDto {
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(30)
  pgFeeRate?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(40)
  taxReserveRate?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(20)
  csReserveRate?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  minNetProfit?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  party100MaxCost?: number;
}

export class AnalyzeSourcingDto {
  @IsString()
  @IsIn(['DOMAEMAE', 'ONCHANNEL'])
  vendorCode: 'DOMAEMAE' | 'ONCHANNEL';

  @IsOptional()
  @IsString()
  @IsIn(['ALL_RECOMMEND', 'KEYWORD'])
  mode?: 'ALL_RECOMMEND' | 'KEYWORD';

  @IsOptional()
  @IsString()
  @IsIn(['ALL', 'GENERAL', 'GROUP_BUY', 'PARTY_100'])
  targetChannel?: 'ALL' | 'GENERAL' | 'GROUP_BUY' | 'PARTY_100';

  @IsOptional()
  @IsString()
  keyword?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(30)
  limit?: number;
}

export class ApproveSourcingProposalDto {
  @IsOptional()
  @IsString()
  finalTitle?: string;

  @IsNumber()
  @Min(100)
  finalPrice: number;

  @IsString()
  @IsIn(['GENERAL', 'GROUP_BUY', 'PARTY_100'])
  finalSalesType: 'GENERAL' | 'GROUP_BUY' | 'PARTY_100';

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsBoolean()
  isPriceLocked?: boolean;
}

@ApiTags('ai-staff')
@Controller(['ai-staff', 'admin/ai-staff'])
export class AiStaffController {
  constructor(
    private readonly orchestratorService: OrchestratorService,
    private readonly adminGateway: AdminGateway,
    private readonly sourcingService: AiSourcingService,
  ) {}

  /**
   * 8인 AI 직원 실시간 현황 및 처리 건수 조회
   */
  @Get('metrics')
  getMetrics() {
    return {
      ok: true,
      data: this.adminGateway.getStaffMetrics(),
    };
  }

  /**
   * 동적 AI 모델 레지스트리 및 3단계 지능 티어 조회
   */
  @Get('models')
  async getModels() {
    const data = await this.orchestratorService.getModelsRegistry();
    return {
      ok: true,
      data,
    };
  }

  /**
   * Google Gemini API v1beta/models 실시간 동기화
   */
  @Post('models/sync')
  async syncModels() {
    const data = await this.orchestratorService.syncGeminiModels();
    return {
      ok: true,
      data,
    };
  }

  /**
   * AI 직원 업무 정책 및 모델/민감도/일일 한도 설정 조회
   */
  @Get('policy')
  async getPolicy() {
    const data = await this.orchestratorService.getPolicyConfig();
    return {
      ok: true,
      data,
    };
  }

  /**
   * AI 직원 업무 정책 및 모델/민감도/일일 한도 설정 업데이트
   */
  @Post('policy')
  async updatePolicy(
    @Body()
    dto: {
      apiKey?: string;
      sensitivity?: number;
      models?: Record<string, string>;
      toggles?: Record<string, boolean>;
      legalPromptPolicy?: string;
      zevAiPromptPolicy?: string;
      dailyCallLimit?: number;
    },
  ) {
    const data = await this.orchestratorService.updatePolicyConfig(dto);
    return {
      ok: true,
      data,
    };
  }

  /**
   * 대표님 결재 대기 안건 목록 조회
   */
  @Get('decisions/pending')
  async getPendingDecisions() {
    const data = await this.orchestratorService.getPendingDecisions();
    return {
      ok: true,
      data,
    };
  }

  /**
   * 대표님 원클릭 승인 / 기각 / 처분 수위 변경
   */
  @Post('decisions/:id/review')
  @UseGuards(JwtAuthGuard)
  async reviewDecision(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReviewDecisionDto,
    @CurrentUser() admin: any,
  ) {
    const adminId = admin?.id || admin?.sub || 'SYSTEM_ADMIN';
    const data = await this.orchestratorService.processDecisionApproval(
      id,
      adminId,
      dto.action,
      dto.overrideAction,
      dto.adminMemo,
    );
    return {
      ok: true,
      data,
    };
  }

  /**
   * 실시간 파이프라인 테스트 트리거
   */
  @Post('test-trigger')
  async testTrigger(@Body() dto: TestTriggerDto) {
    const result = await this.orchestratorService.escalateViolation({
      domain: 'LIVE_STREAM_SAFETY',
      targetId: dto.channelId || 'test_channel_001',
      targetUserId: dto.hostId || 'test_host_001',
      riskScore: dto.riskScore || 85,
      evidenceImageUrl: dto.snapshotUrl || 'https://picsum.photos/800/450',
      violationTags: dto.violationTags || ['NUDITY', 'PROHIBITED_ACTION'],
      preliminaryRationale: dto.rationale || '성인용 선정적 행위 및 신체 노출 포착',
    });

    return {
      ok: true,
      data: result,
    };
  }

  /**
   * AI 소싱 세무·손익 기준 설정 조회
   */
  @Get('sourcing/config')
  async getSourcingConfig() {
    const data = await this.sourcingService.getSourcingConfig();
    return { ok: true, data };
  }

  /**
   * AI 소싱 세무·손익 기준 설정 저장
   */
  @Post('sourcing/config')
  async updateSourcingConfig(@Body() dto: UpdateSourcingConfigDto) {
    const data = await this.sourcingService.updateSourcingConfig(dto);
    return { ok: true, data };
  }

  /**
   * 온디맨드 AI 소싱 분석 실행 (수동 버튼 클릭 시 1회 실행, 기등록 상품 자동 제외)
   */
  @Post('sourcing/analyze')
  async analyzeSourcing(@Body() dto: AnalyzeSourcingDto) {
    const data = await this.sourcingService.analyzeSourcing(dto);
    return data;
  }

  /**
   * AI 소싱 제안 목록 조회
   */
  @Get('sourcing/proposals')
  async listSourcingProposals(@Query('status') status?: string) {
    return this.sourcingService.listProposals(status);
  }

  /**
   * 사람 직원 검토·수정 후 승인 등록
   */
  @Post('sourcing/proposals/:id/approve')
  async approveSourcingProposal(
    @Param('id') id: string,
    @Body() dto: ApproveSourcingProposalDto,
  ) {
    return this.sourcingService.approveProposal(id, dto);
  }

  /**
   * AI 소싱 제안 반려
   */
  @Post('sourcing/proposals/:id/reject')
  async rejectSourcingProposal(@Param('id') id: string) {
    return this.sourcingService.rejectProposal(id);
  }
}
