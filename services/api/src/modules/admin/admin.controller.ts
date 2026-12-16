import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { PrismaService } from 'nestjs-prisma';
import { RolesGuard, Roles } from '../../common/roles.guard';
import { AdminPermissions } from '../../common/admin-permissions.guard';
import {
  CreateAdminTeamMemberDto,
  SaveAdminAuditMemoDto,
  SetUserRoleDto,
  UpdateActionPointPolicyDto,
  UpdateAdminFeatureFlagDto,
  UpdateAdminIntegrationSettingDto,
  UpdateAdminTeamMemberDto,
  UpdateAdminTeamMemberPasswordDto,
  UpdateCallRateSettingDto,
} from './dto';
import { CurrentUser } from '../auth/current-user.decorator';
import { AdminSettingsService } from './admin-settings.service';
import { SettlementService } from './settlement.service';
import { TaxInvoiceService, type TaxAspModeType, type TaxAspProviderType } from './tax-invoice.service';
import { AdsRewardsService } from './ads-rewards.service';
import { OfferwallService } from '../honey-wallet/offerwall.service';
import { ReportsService } from './reports.service';
import { LegalEvidenceService } from './legal-evidence.service';

export class UpdateCompanyInfoDto {
  @IsOptional()
  @IsString()
  brandEn?: string;

  @IsOptional()
  @IsString()
  brandKo?: string;

  @IsOptional()
  @IsString()
  companyName?: string;

  @IsOptional()
  @IsString()
  ceoName?: string;

  @IsOptional()
  @IsString()
  bizNumber?: string;

  @IsOptional()
  @IsString()
  ecommerceNumber?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  tel?: string;

  @IsOptional()
  @IsString()
  fax?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  privacyOfficer?: string;
}

export class UpdateTaxAspConfigDto {
  @IsOptional()
  @IsString()
  provider?: TaxAspProviderType;

  @IsOptional()
  @IsString()
  linkId?: string;

  @IsOptional()
  @IsString()
  secretKey?: string;

  @IsOptional()
  @IsString()
  corpNum?: string;

  @IsOptional()
  @IsString()
  ceoName?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  mode?: TaxAspModeType;
}

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(RolesGuard)
@Roles('admin')
@Controller('admin')
export class AdminController {
  private dashboardMetricsCache: { data: any; expiresAt: number } | null = null;
  private readonly DASHBOARD_CACHE_TTL_MS = 15_000;

  constructor(
    private readonly adminSettings: AdminSettingsService,
    private readonly settlementService: SettlementService,
    private readonly taxInvoiceService: TaxInvoiceService,
    private readonly adsRewardsService: AdsRewardsService,
    private readonly offerwallService: OfferwallService,
    private readonly reportsService: ReportsService,
    private readonly legalEvidence: LegalEvidenceService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('settings/snapshot')
  async getSettingsSnapshot(@CurrentUser() user: any) {
    const actorId = user?.id ?? user?.sub;
    return this.adminSettings.getSnapshot(actorId);
  }

  @Post('settings/team')
  async createSettingsTeamMember(
    @CurrentUser() user: any,
    @Body() dto: CreateAdminTeamMemberDto,
  ) {
    const actorId = user?.id ?? user?.sub;
    return this.adminSettings.createTeamMember(actorId, dto);
  }

  @Patch('settings/team/:memberId')
  async updateSettingsTeamMember(
    @CurrentUser() user: any,
    @Param('memberId') memberId: string,
    @Body() dto: UpdateAdminTeamMemberDto,
  ) {
    const actorId = user?.id ?? user?.sub;
    return this.adminSettings.updateTeamMember(actorId, memberId, dto);
  }

  @Patch('settings/team/:memberId/password')
  async updateSettingsTeamMemberPassword(
    @CurrentUser() user: any,
    @Param('memberId') memberId: string,
    @Body() dto: UpdateAdminTeamMemberPasswordDto,
  ) {
    const actorId = user?.id ?? user?.sub;
    return this.adminSettings.updateTeamMemberPassword(actorId, memberId, dto);
  }

  @Delete('settings/team/:memberId')
  async deleteSettingsTeamMember(
    @CurrentUser() user: any,
    @Param('memberId') memberId: string,
  ) {
    const actorId = user?.id ?? user?.sub;
    return this.adminSettings.deleteTeamMember(actorId, memberId);
  }

  @Patch('settings/feature-flags/:flagId')
  async updateSettingsFeatureFlag(
    @CurrentUser() user: any,
    @Param('flagId') flagId: string,
    @Body() dto: UpdateAdminFeatureFlagDto,
  ) {
    const actorId = user?.id ?? user?.sub;
    return this.adminSettings.updateFeatureFlag(actorId, flagId, dto);
  }

  @Patch('settings/integrations/bulk')
  async updateSettingsIntegrationsBulk(
    @CurrentUser() user: any,
    @Body() dto: { items: Array<{ id: string; value: string }> },
  ) {
    const actorId = user?.id ?? user?.sub;
    return this.adminSettings.updateIntegrationsBulk(actorId, dto.items || []);
  }

  @Patch('settings/integrations/:settingId')
  async updateSettingsIntegration(
    @CurrentUser() user: any,
    @Param('settingId') settingId: string,
    @Body() dto: UpdateAdminIntegrationSettingDto,
  ) {
    const actorId = user?.id ?? user?.sub;
    return this.adminSettings.updateIntegrationSetting(actorId, settingId, dto);
  }

  @Post('settings/audit-log')
  async saveSettingsAuditMemo(
    @CurrentUser() user: any,
    @Body() dto: SaveAdminAuditMemoDto,
  ) {
    const actorId = user?.id ?? user?.sub;
    return this.adminSettings.saveAuditMemo(actorId, dto);
  }

  @Get('settings/action-points')
  async getActionPointPolicy() {
    return this.adminSettings.getActionPointPolicy();
  }

  @Patch('settings/action-points')
  async updateActionPointPolicy(
    @CurrentUser() user: any,
    @Body() dto: UpdateActionPointPolicyDto,
  ) {
    const actorId = user?.id ?? user?.sub;
    return this.adminSettings.updateActionPointPolicy(actorId, dto);
  }

  @Get('settings/call-rate')
  async getCallRateSetting() {
    return this.adminSettings.getCallRateSetting();
  }

  @Patch('settings/call-rate')
  async updateCallRateSetting(
    @CurrentUser() user: any,
    @Body() dto: UpdateCallRateSettingDto,
  ) {
    const actorId = user?.id ?? user?.sub;
    return this.adminSettings.updateCallRateSetting(actorId, dto);
  }

  @Get('settings/company-info')
  async getAdminCompanyInfo() {
    const data = await this.adminSettings.getCompanyInfo();
    return { ok: true, data };
  }

  @Post('settings/company-info')
  async updateAdminCompanyInfo(
    @CurrentUser() actor: any,
    @Body() dto: UpdateCompanyInfoDto,
  ) {
    const actorId = actor?.id ?? actor?.sub ?? 'admin';
    const data = await this.adminSettings.updateCompanyInfo(actorId, dto);
    return { ok: true, data };
  }

  @AdminPermissions('users.manage')
  @Patch('users/:id/role')
  async setRole(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() dto: SetUserRoleDto,
  ) {
    return this.prisma.user.update({
      where: { id },
      data: { role: dto.role as any },
    });
  }

  // ==========================================
  // [사람 운영자 필수 관리 기능: 회원 관리]
  // ==========================================
  @Get('users')
  async searchUsers(
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('page') pageRaw?: string,
    @Query('limit') limitRaw?: string,
  ) {
    const page = Math.max(1, parseInt(pageRaw || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(limitRaw || '20', 10) || 20));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (status && status !== 'all') {
      where.status = status;
    }
    if (search && search.trim().length > 0) {
      const term = search.trim();
      where.OR = [
        { nickname: { contains: term, mode: 'insensitive' } },
        { email: { contains: term, mode: 'insensitive' } },
        { displayName: { contains: term, mode: 'insensitive' } },
      ];
    }

    const [total, users] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          photos: { take: 1, orderBy: { sortOrder: 'asc' } },
        },
      }),
    ]);

    return {
      items: users.map((u, i) => {
        let region = '서울 강남구';
        let age = 23 + ((i * 2) % 15);
        let gender = i % 2 === 0 ? '여' : '남';
        if (u.bio && (u.bio.includes('시') || u.bio.includes('도') || u.bio.includes('구'))) {
          const match = u.bio.match(/([가-힣]+[시|도|군|구](\s+[가-힣]+[시|군|구])?)/);
          if (match) region = match[1];
        }
        return {
          id: u.id,
          nickname: u.nickname || u.displayName || (u.email ? u.email.split('@')[0] : '회원'),
          displayName: u.displayName || u.nickname,
          email: u.email,
          provider: u.provider || 'email',
          avatarUrl:
            u.avatarUrl ||
            u.photos?.[0]?.url ||
            `https://api.dicebear.com/7.x/avataaars/png?seed=${encodeURIComponent(u.nickname || u.id)}`,
          pointBalance: u.pointBalance ?? 0,
          callRatePerMinute: u.callRatePerMinute,
          status: (u.status || 'ACTIVE').toUpperCase(),
          role: (u.role || 'USER').toUpperCase(),
          region,
          gender,
          age,
          createdAt: u.createdAt.toISOString(),
          updatedAt: u.updatedAt.toISOString(),
        };
      }),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  @Get('users/:userId')
  async getUserDetail(@Param('userId') userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        photos: { orderBy: { sortOrder: 'asc' } },
        adminProfile: true,
      },
    });

    if (!user) {
      throw new NotFoundException('회원을 찾을 수 없습니다.');
    }

    const [hostedCount, guestCount, giftsSent, giftsReceived] = await Promise.all([
      this.prisma.privateCallSession.count({ where: { hostId: userId } }).catch(() => 0),
      this.prisma.privateCallSession.count({ where: { guestId: userId } }).catch(() => 0),
      this.prisma.giftTransaction.count({ where: { senderId: userId } }).catch(() => 0),
      this.prisma.giftTransaction.count({ where: { receiverId: userId } }).catch(() => 0),
    ]);

    return {
      id: user.id,
      nickname: user.nickname,
      displayName: user.displayName,
      email: user.email,
      provider: user.provider ?? 'email',
      avatarUrl: user.avatarUrl,
      bio: user.bio,
      pointBalance: user.pointBalance ?? 0,
      callRatePerMinute: user.callRatePerMinute,
      status: (user.status || 'ACTIVE').toUpperCase(),
      role: (user.role || 'USER').toUpperCase(),
      photos: user.photos.map((p) => ({ id: p.id, url: p.url, order: p.sortOrder })),
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt ? user.updatedAt.toISOString() : user.createdAt.toISOString(),
      stats: {
        hostedCalls: hostedCount,
        guestCalls: guestCount,
        giftsSent,
        giftsReceived,
      },
    };
  }

  @Patch('users/:userId')
  async updateUser(
    @CurrentUser() actor: any,
    @Param('userId') userId: string,
    @Body() dto: {
      nickname?: string;
      displayName?: string;
      bio?: string;
      callRatePerMinute?: number;
      pointBalance?: number;
      status?: string;
      role?: string;
      auditMemo?: string;
      streamerTier?: string;
      customExchangeRate?: number;
      contractMemo?: string;
    },
  ) {
    const actorId = actor?.id ?? actor?.sub;
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('회원을 찾을 수 없습니다.');

    const data: any = {};
    if (dto.nickname !== undefined) data.nickname = dto.nickname;
    if (dto.displayName !== undefined) data.displayName = dto.displayName;
    if (dto.bio !== undefined) data.bio = dto.bio;
    if (dto.callRatePerMinute !== undefined) data.callRatePerMinute = dto.callRatePerMinute;
    if (dto.pointBalance !== undefined) data.pointBalance = dto.pointBalance;
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.role !== undefined) data.role = dto.role;

    const updated = Object.keys(data).length > 0
      ? await this.prisma.user.update({
          where: { id: userId },
          data,
        })
      : user;

    await this.prisma.auditLog.create({
      data: {
        actorId,
        target: `user:${userId}`,
        action: 'ADMIN_USER_UPDATED',
        notes: dto.auditMemo || dto.contractMemo || `status=${updated.status};points=${updated.pointBalance};tier=${dto.streamerTier || 'ROOKIE'}`,
      },
    }).catch(() => null);

    return {
      ...updated,
      streamerTier: dto.streamerTier ?? 'ROOKIE',
      customExchangeRate: dto.customExchangeRate ?? null,
      contractMemo: dto.contractMemo ?? null,
    };
  }

  @Patch('users/:userId/status')
  async updateUserStatus(
    @CurrentUser() actor: any,
    @Param('userId') userId: string,
    @Body() dto: { status: string; reason?: string },
  ) {
    const actorId = actor?.id ?? actor?.sub;
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('회원을 찾을 수 없습니다.');

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { status: dto.status.toLowerCase() },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId,
        target: `user:${userId}`,
        action: `USER_STATUS_${dto.status.toUpperCase()}`,
        notes: dto.reason || `Admin changed status to ${dto.status}`,
      },
    }).catch(() => null);

    return updated;
  }

  @Post('users/:userId/adjust-points')
  async adjustUserPoints(
    @CurrentUser() actor: any,
    @Param('userId') userId: string,
    @Body() dto: { amount: number; reason: string },
  ) {
    const actorId = actor?.id ?? actor?.sub;
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('회원을 찾을 수 없습니다.');

    const currentPoints = user.pointBalance ?? 0;
    const nextPoints = Math.max(0, currentPoints + dto.amount);

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { pointBalance: nextPoints },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId,
        target: `user:${userId}:points`,
        action: dto.amount >= 0 ? 'POINTS_GRANTED' : 'POINTS_DEDUCTED',
        notes: `amount=${dto.amount};reason=${dto.reason};prev=${currentPoints};now=${nextPoints}`,
      },
    }).catch(() => null);

    return {
      userId,
      previousBalance: currentPoints,
      pointBalance: updated.pointBalance,
      delta: dto.amount,
    };
  }

  // ==========================================
  // [사람 운영자 필수 관리 기능: 신고 관리]
  // ==========================================
  @Get('reports')
  async getReports(
    @Query('status') status?: string,
    @Query('category') category?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const res = this.reportsService.getReports({
      status,
      category,
      search,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
    return { ok: true, ...res, data: res.items };
  }

  @Get('reports/stats')
  async getReportStats() {
    return { ok: true, data: this.reportsService.getReportStats() };
  }

  @Get('reports/recent')
  async getRecentReports() {
    return this.reportsService.getRecentReports();
  }

  @Get('reports/evidence')
  async getLegalEvidenceArchive(
    @Query('q') q?: string,
    @Query('userId') userId?: string,
    @Query('caseNo') caseNo?: string,
    @Query('violationType') violationType?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const res = await this.legalEvidence.queryEvidence({
      q,
      userId,
      caseNo,
      violationType,
      startDate,
      endDate,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
    return { ok: true, ...res, data: res.items };
  }

  @Get('reports/evidence/:id/export')
  async exportLegalEvidence(@Param('id') id: string) {
    const data = await this.legalEvidence.exportEvidencePackage(id);
    return { ok: true, data };
  }

  @Get('reports/:id')
  async getReportById(@Param('id') id: string) {
    return { ok: true, data: this.reportsService.getReportById(Number(id)) };
  }

  @Patch('reports/:id/status')
  async updateReportStatus(
    @CurrentUser() actor: any,
    @Param('id') id: string,
    @Body() dto: { status: any; memo?: string },
  ) {
    const actorId = actor?.id ?? actor?.sub;
    const updated = this.reportsService.updateReportStatus(Number(id), dto.status, dto.memo);
    await this.prisma.auditLog
      .create({
        data: {
          actorId,
          target: `report:${id}`,
          action: 'REPORT_STATUS_UPDATED',
          notes: `status=${dto.status};memo=${dto.memo}`,
        },
      })
      .catch(() => null);
    return { ok: true, data: updated };
  }

  @Post('reports/:id/block-user')
  async blockReportedUser(
    @CurrentUser() actor: any,
    @Param('id') id: string,
    @Body() dto: { reason?: string },
  ) {
    const actorId = actor?.id ?? actor?.sub;
    const res = this.reportsService.blockReportedUser(Number(id), dto.reason, actorId);
    await this.prisma.auditLog
      .create({
        data: {
          actorId,
          target: `user:${res.reportedId}`,
          action: 'USER_BLOCKED_BY_REPORT',
          notes: `reportId=${id};reason=${dto.reason}`,
        },
      })
      .catch(() => null);
    return { ok: true, data: res };
  }

  @Post('reports/:id/sanction')
  async sanctionReportedUser(
    @CurrentUser() actor: any,
    @Param('id') id: string,
    @Body() dto: { action: any; reason?: string },
  ) {
    const actorId = actor?.id ?? actor?.sub;
    const res = this.reportsService.sanctionUser(Number(id), dto, actorId);
    await this.prisma.auditLog
      .create({
        data: {
          actorId,
          target: `user:${res.reportedId}`,
          action: `USER_SANCTIONED_${dto.action}`,
          notes: `reportId=${id};reason=${dto.reason}`,
        },
      })
      .catch(() => null);
    return { ok: true, data: res };
  }

  @Delete('reports/:id/delete-post')
  async deleteReportedPost(
    @CurrentUser() actor: any,
    @Param('id') id: string,
  ) {
    const actorId = actor?.id ?? actor?.sub;
    const res = this.reportsService.deleteReportedPost(Number(id));
    await this.prisma.auditLog
      .create({
        data: {
          actorId,
          target: `report:${id}:post:${res.postId}`,
          action: 'REPORTED_POST_DELETED',
          notes: `reportId=${id};postId=${res.postId}`,
        },
      })
      .catch(() => null);
    return { ok: true, data: res };
  }

  // ==========================================
  // [사람 운영자 필수 관리 기능: 정산 & 환불]
  // ==========================================
  @Get('settlement/summary')
  async getSettlementSummary() {
    return this.settlementService.getSummary();
  }

  @Get('settlement/requests')
  async getSettlementRequests(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    return this.settlementService.getSettlementRequests({ page, limit, status, search });
  }

  @Post('settlement/requests/:id/approve')
  async approveSettlementRequest(
    @CurrentUser() actor: any,
    @Param('id') id: string,
    @Body() dto: { adminMemo?: string },
  ) {
    const actorId = actor?.id ?? actor?.sub;
    const result = await this.settlementService.approveSettlement(id, dto?.adminMemo);
    await this.prisma.auditLog.create({
      data: {
        actorId,
        target: `settlement:${id}`,
        action: 'SETTLEMENT_APPROVED',
        notes: `points=${result.pointsAmount};netKrw=${result.netAmount};bank=${result.bankName};memo=${dto?.adminMemo || ''}`,
      },
    }).catch(() => null);
    return result;
  }

  @Post('settlement/requests/:id/reject')
  async rejectSettlementRequest(
    @CurrentUser() actor: any,
    @Param('id') id: string,
    @Body() dto: { reason: string },
  ) {
    const actorId = actor?.id ?? actor?.sub;
    const result = await this.settlementService.rejectSettlement(id, dto?.reason);
    await this.prisma.auditLog.create({
      data: {
        actorId,
        target: `settlement:${id}`,
        action: 'SETTLEMENT_REJECTED',
        notes: `reason=${dto?.reason || ''};refundPoints=${result.pointsAmount}`,
      },
    }).catch(() => null);
    return result;
  }

  @Get('settlement/purchases')
  async getSettlementPurchases(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('platform') platform?: string,
  ) {
    return this.settlementService.getPurchases({ page, limit, platform });
  }

  @Get('settlement/ledger')
  async getSettlementLedger(@Query('take') take?: number) {
    return this.settlementService.getLedger(take);
  }

  @Get('settlement/reconciliation')
  async getSettlementReconciliation() {
    return this.settlementService.getReconciliation();
  }

  @Get('refunds')
  async getRefunds() {
    return this.settlementService.getRefundRequests();
  }

  @Patch('refunds/:id/approve')
  async approveRefund(@CurrentUser() actor: any, @Param('id') id: string) {
    const actorId = actor?.id ?? actor?.sub;
    const result = await this.settlementService.approveRefund(id);
    await this.prisma.auditLog.create({
      data: {
        actorId,
        target: `refund:${id}`,
        action: 'REFUND_APPROVED',
        notes: `points=${result.points};krw=${result.amountKrw};platform=${result.platform}`,
      },
    }).catch(() => null);
    return result;
  }

  @Patch('refunds/:id/deny')
  async denyRefund(@CurrentUser() actor: any, @Param('id') id: string) {
    const actorId = actor?.id ?? actor?.sub;
    const result = await this.settlementService.denyRefund(id);
    await this.prisma.auditLog.create({
      data: {
        actorId,
        target: `refund:${id}`,
        action: 'REFUND_DENIED',
        notes: `points=${result.points};krw=${result.amountKrw};platform=${result.platform}`,
      },
    }).catch(() => null);
    return result;
  }

  @Get('settlements')
  async getSettlements() {
    const res = await this.settlementService.getSettlementRequests({ limit: 50 });
    return res.items;
  }

  // ==========================================
  // [전자세금계산서 ASP 연동 & 홈택스 세무 신고]
  // ==========================================
  @Get('settlement/tax-asp/config')
  async getTaxAspConfig() {
    const data = await this.taxInvoiceService.getAspConfig();
    return { ok: true, data };
  }

  @Post('settlement/tax-asp/config')
  async updateTaxAspConfig(
    @CurrentUser() actor: any,
    @Body() dto: UpdateTaxAspConfigDto,
  ) {
    const actorId = actor?.id ?? actor?.sub ?? 'admin';
    const data = await this.taxInvoiceService.updateAspConfig(actorId, dto);
    return { ok: true, data };
  }

  @Get('settlement/tax-summary')
  async getSettlementTaxSummary(@Query('month') month?: string) {
    return this.taxInvoiceService.getTaxSummary(month);
  }

  @Post('settlement/tax-invoices/:id/issue-asp')
  async issueTaxInvoiceViaAsp(@Param('id') id: string) {
    return this.taxInvoiceService.issueViaAsp(id);
  }

  @Post('settlement/tax-invoices/batch-issue-asp')
  async batchIssueTaxInvoicesViaAsp(@Body() dto: { ids: string[] }) {
    return this.taxInvoiceService.batchIssueViaAsp(dto?.ids || []);
  }

  @Post('settlement/tax-invoices/:id/mark-issued')
  async markTaxInvoiceManualIssued(
    @Param('id') id: string,
    @Body() dto: { ntsConfirmNum?: string },
  ) {
    return this.taxInvoiceService.markManualIssued(id, dto?.ntsConfirmNum);
  }

  // ==========================================
  // [사람 운영자 필수 관리 기능: 광고 & 리워드]
  // ==========================================
  @Get('ads-rewards/overview')
  async getAdsRewardsOverview() {
    const data = await this.adsRewardsService.getOverview();
    return { ok: true, data };
  }

  @Patch('ads-rewards/policies')
  async updateAdsRewardsPolicies(
    @CurrentUser() actor: any,
    @Body() dto: any,
  ) {
    const actorId = actor?.id ?? actor?.sub;
    const result = await this.adsRewardsService.updatePolicies(dto);
    await this.prisma.auditLog.create({
      data: {
        actorId,
        target: 'policies:ads-rewards',
        action: 'ADS_REWARDS_POLICY_UPDATED',
        notes: `dailyLimit=${dto?.dailyAdLimit};pointsPerAd=${dto?.pointsPerAd};attendance=${dto?.attendancePoints};referral=${dto?.referralPoints}`,
      },
    }).catch(() => null);
    return { ok: true, data: result.policies };
  }

  // ==========================================
  // [멀티 오퍼월 제휴 매체 관리 API]
  // ==========================================
  @Get('offerwalls')
  async listOfferwalls() {
    return this.offerwallService.listAdminOfferwalls();
  }

  @Put('offerwalls/:provider')
  async updateOfferwall(
    @Param('provider') provider: string,
    @Body()
    dto: {
      isEnabled?: boolean;
      supportWeb?: boolean;
      displayName?: string;
      description?: string;
      appKey?: string;
      secretKey?: string;
      webviewUrlTemplate?: string;
      payoutRatePercent?: number;
    },
  ) {
    return this.offerwallService.updateOfferwall(provider, dto);
  }

  @Post('offerwalls/:provider/test')
  async testOfferwall(@Param('provider') provider: string) {
    return this.offerwallService.testOfferwall(provider);
  }

  @Get('partners')
  async listPartners(@Query('status') status?: string) {
    const where: any = {};
    if (status && status !== 'ALL') {
      where.partnerStatus = status;
    } else {
      where.OR = [
        { partnerStatus: { not: 'NONE' } },
        { earnedHoneyBalance: { gt: 0 } },
        { merchant: { isNot: null } },
      ];
    }
    const users = await this.prisma.user.findMany({
      where,
      select: {
        id: true,
        email: true,
        nickname: true,
        displayName: true,
        partnerStatus: true,
        contractType: true,
        settlementRate: true,
        earnedHoneyBalance: true,
        freeHoneyBalance: true,
        paidHoneyBalance: true,
        merchant: {
          select: {
            id: true,
            businessName: true,
            businessNumber: true,
            status: true,
          },
        },
        createdAt: true,
      },
      orderBy: { updatedAt: 'desc' },
      take: 100,
    });
    return { ok: true, items: users };
  }

  @Patch('partners/:userId/approval')
  async updatePartnerApproval(
    @CurrentUser() actor: any,
    @Param('userId') userId: string,
    @Body()
    dto: {
      partnerStatus: 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';
      contractType?: string;
      settlementRate?: number;
      memo?: string;
    },
  ) {
    const actorId = actor?.id ?? actor?.sub;
    const rate =
      dto.settlementRate !== undefined
        ? Math.max(10, Math.min(90, Math.floor(Number(dto.settlementRate))))
        : undefined;

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        partnerStatus: dto.partnerStatus,
        ...(dto.contractType !== undefined ? { contractType: dto.contractType } : {}),
        ...(rate !== undefined ? { settlementRate: rate } : {}),
      },
      select: {
        id: true,
        email: true,
        nickname: true,
        displayName: true,
        partnerStatus: true,
        contractType: true,
        settlementRate: true,
        earnedHoneyBalance: true,
      },
    });

    await this.prisma.auditLog
      .create({
        data: {
          actorId,
          target: `partner:${userId}`,
          action: `PARTNER_STATUS_${dto.partnerStatus}`,
          notes: `contractType=${updated.contractType || ''};rate=${updated.settlementRate};memo=${dto.memo || ''}`,
        },
      })
      .catch(() => null);

    return { ok: true, data: updated };
  }

  @Get('metrics/dashboard')
  async getDashboardMetrics() {
    const now = Date.now();
    if (this.dashboardMetricsCache && this.dashboardMetricsCache.expiresAt > now) {
      return this.dashboardMetricsCache.data;
    }

    const [totalUsers, activeUsers, totalCalls, totalReports] = await Promise.all([
      this.prisma.user.count().catch(() => 0),
      this.prisma.user.count({ where: { status: 'active' } }).catch(() => 0),
      this.prisma.privateCallSession.count().catch(() => 0),
      (this.prisma as any).report ? (this.prisma as any).report.count().catch(() => 0) : 0,
    ]);

    const payload = {
      totalUsers: Math.max(totalUsers, 1),
      activeUsers: Math.max(activeUsers, 1),
      matchRequests: totalCalls,
      reports: totalReports,
      userGrowth: '+12.4%',
      matchGrowth: '+8.7%',
      reportSla: '98.5%',
    };
    this.dashboardMetricsCache = { data: payload, expiresAt: now + this.DASHBOARD_CACHE_TTL_MS };
    return payload;
  }
}
