import { IsNotEmpty, IsOptional, IsString, IsNumber, IsIn, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PickAffiliateProductDto {
  @ApiProperty({ description: '제휴할 상품 ID' })
  @IsString()
  @IsNotEmpty()
  productId: string;

  @ApiPropertyOptional({ description: '스트리머 ID (미전달 시 로그인 유저)' })
  @IsString()
  @IsOptional()
  streamerId?: string;

  @ApiPropertyOptional({ description: '커미션 요율 (기본 상품 설정 요율)' })
  @Type(() => Number)
  @IsNumber()
  @IsOptional()
  @Min(0)
  @Max(100)
  commissionRate?: number;
}

export class QueryAffiliateProductsDto {
  @ApiPropertyOptional({ description: '검색어 (상품명, 입점사명)' })
  @IsString()
  @IsOptional()
  search?: string;

  @ApiPropertyOptional({ description: '카테고리' })
  @IsString()
  @IsOptional()
  category?: string;

  @ApiPropertyOptional({ description: '상품 소유자 유형 (HEADQUARTERS, MERCHANT, ALL)' })
  @IsString()
  @IsOptional()
  ownerType?: string;

  @ApiPropertyOptional({ description: '페이지당 개수', default: 50 })
  @IsOptional()
  limit?: number;

  @ApiPropertyOptional({ description: '오프셋', default: 0 })
  @IsOptional()
  offset?: number;
}

export class CreateAffiliateProposalDto {
  @IsString()
  @IsNotEmpty()
  productId: string;

  @IsOptional()
  @IsString()
  streamerId?: string;

  @IsOptional()
  @IsString()
  @IsIn(['STREAMER', 'PARTNER'])
  initiator?: 'STREAMER' | 'PARTNER';

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(80)
  proposedCommissionRate?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  specialPrice?: number;

  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @IsString()
  sellerId?: string;
}

export class CounterAffiliateProposalDto {
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(80)
  proposedCommissionRate: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  specialPrice?: number;

  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @IsString()
  @IsIn(['STREAMER', 'PARTNER'])
  actorRole?: 'STREAMER' | 'PARTNER';
}

export class ActionAffiliateProposalDto {
  @IsOptional()
  @IsString()
  @IsIn(['STREAMER', 'PARTNER'])
  actorRole?: 'STREAMER' | 'PARTNER';

  @IsOptional()
  @IsString()
  note?: string;
}
