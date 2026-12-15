import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AdminSettingsService } from './admin-settings.service';
import { STANDARD_CATEGORIES } from '../../common/categories';

@ApiTags('public')
@Controller('public')
export class PublicCompanyController {
  constructor(private readonly adminSettings: AdminSettingsService) {}

  @Get('company-info')
  async getPublicCompanyInfo() {
    const data = await this.adminSettings.getCompanyInfo();
    return { ok: true, data };
  }

  @Get('categories')
  getPublicCategories() {
    return {
      ok: true,
      categories: STANDARD_CATEGORIES,
    };
  }
}
