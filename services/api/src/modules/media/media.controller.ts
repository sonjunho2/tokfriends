import {
  Controller,
  Post,
  Get,
  Param,
  UploadedFile,
  UseInterceptors,
  Req,
  Res,
  Body,
  Logger,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { PrismaService } from 'nestjs-prisma';
import { Public } from '../auth/public.decorator';
import { decryptAdminSettingValue } from '../admin/admin-settings.crypto';
import type { Request, Response } from 'express';
import * as fs from 'fs';
import * as path from 'path';

@Controller('media')
export class MediaController {
  private readonly logger = new Logger(MediaController.name);
  private readonly uploadDir = path.join(process.cwd(), 'data', 'uploads');
  private readonly s3Client: S3Client | null;
  private readonly s3Bucket: string;
  private readonly s3PublicUrl: string;

  constructor(private readonly prisma: PrismaService) {
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }

    const bucket = (process.env.S3_BUCKET || process.env.R2_BUCKET || '').trim();
    const accessKeyId = (process.env.S3_ACCESS_KEY_ID || process.env.R2_ACCESS_KEY_ID || '').trim();
    const secretAccessKey = (process.env.S3_SECRET_ACCESS_KEY || process.env.R2_SECRET_ACCESS_KEY || '').trim();
    const endpoint = (process.env.S3_ENDPOINT || process.env.R2_ENDPOINT || '').trim();
    const region = (process.env.S3_REGION || 'auto').trim();

    this.s3Bucket = bucket;
    this.s3PublicUrl = (process.env.S3_PUBLIC_URL || process.env.R2_PUBLIC_URL || '').trim().replace(/\/+$/, '');

    if (bucket && accessKeyId && secretAccessKey) {
      this.s3Client = new S3Client({
        region,
        ...(endpoint ? { endpoint } : {}),
        credentials: { accessKeyId, secretAccessKey },
        forcePathStyle: Boolean(endpoint),
      });
      this.logger.log(`Cloud object storage enabled (bucket=${bucket})`);
    } else {
      this.s3Client = null;
    }
  }

  private async getSupabaseStorageConfig(): Promise<{
    supabaseUrl: string;
    supabaseServiceRoleKey: string;
    bucket: string;
  } | null> {
    let supabaseUrl = (process.env.SUPABASE_URL || '').trim();
    let supabaseServiceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
    let bucket = (process.env.SUPABASE_STORAGE_BUCKET || 'media').trim();

    try {
      const rows = await this.prisma.adminIntegrationSetting.findMany({
        where: {
          id: { in: ['supabase_url', 'supabase_service_role_key', 'supabase_storage_bucket'] },
        },
      });
      for (const row of rows) {
        if (!row.encryptedValue) continue;
        const val = decryptAdminSettingValue(row.encryptedValue, row.id)?.trim();
        if (!val) continue;
        if (row.id === 'supabase_url') supabaseUrl = val;
        else if (row.id === 'supabase_service_role_key') supabaseServiceRoleKey = val;
        else if (row.id === 'supabase_storage_bucket') bucket = val;
      }
    } catch (err: any) {
      this.logger.warn(`Failed to load Supabase settings from DB: ${err?.message || err}`);
    }

    if (!supabaseUrl || !supabaseServiceRoleKey) {
      return null;
    }

    return {
      supabaseUrl: supabaseUrl.replace(/\/+$/, ''),
      supabaseServiceRoleKey,
      bucket: bucket || 'media',
    };
  }

  @Public()
  @Post(['avatar', 'chat', 'post', 'upload'])
  @UseInterceptors(FileInterceptor('file'))
  async uploadMedia(
    @UploadedFile() file: any,
    @Body() body: any,
    @Req() req: Request,
  ) {
    let filename = `media_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`;

    if (file && file.buffer) {
      const maxSizeBytes = 5 * 1024 * 1024;
      if ((file.size || file.buffer.length) > maxSizeBytes) {
        return {
          ok: false,
          message: '이미지 파일 용량은 최대 5MB 이하만 업로드할 수 있습니다.',
        };
      }
      if (file.originalname) {
        const ext = (path.extname(file.originalname) || '.jpg').toLowerCase();
        const allowed = ['.jpg', '.jpeg', '.png', '.webp'];
        if (!allowed.includes(ext)) {
          return {
            ok: false,
            message: '지원하지 않는 이미지 형식입니다. (JPG, PNG, WEBP만 가능)',
          };
        }
        filename = `media_${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`;
      }

      const objectKey = `uploads/${filename}`;

      // 1순위: S3 호환 오브젝트 스토리지 환경변수 (AWS S3 / Cloudflare R2)
      if (this.s3Client && this.s3Bucket) {
        try {
          await this.s3Client.send(
            new PutObjectCommand({
              Bucket: this.s3Bucket,
              Key: objectKey,
              Body: file.buffer,
              ContentType: file.mimetype || 'image/jpeg',
              CacheControl: 'public, max-age=31536000, immutable',
            }),
          );
          const cloudUrl = this.s3PublicUrl
            ? `${this.s3PublicUrl}/${objectKey}`
            : `https://${this.s3Bucket}.s3.amazonaws.com/${objectKey}`;
          this.logger.log(`Uploaded media to S3/R2: ${objectKey}`);
          return {
            ok: true,
            url: cloudUrl,
            data: { url: cloudUrl, filename, storage: 's3' },
          };
        } catch (err: any) {
          this.logger.warn(`S3 upload failed, falling back to Supabase/local: ${err?.message || err}`);
        }
      }

      // 2순위: 어드민 /settings DB에 저장된 Supabase Storage REST API 직접 연동
      const supa = await this.getSupabaseStorageConfig();
      if (supa) {
        try {
          const uploadEndpoint = `${supa.supabaseUrl}/storage/v1/object/${encodeURIComponent(supa.bucket)}/${objectKey}`;
          const resp = await fetch(uploadEndpoint, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${supa.supabaseServiceRoleKey}`,
              apikey: supa.supabaseServiceRoleKey,
              'Content-Type': file.mimetype || 'image/jpeg',
              'x-upsert': 'true',
            },
            body: file.buffer,
          });
          if (resp.ok) {
            const publicUrl = `${supa.supabaseUrl}/storage/v1/object/public/${encodeURIComponent(supa.bucket)}/${objectKey}`;
            this.logger.log(`Uploaded media to Supabase Storage (${supa.bucket}): ${objectKey}`);
            return {
              ok: true,
              url: publicUrl,
              data: { url: publicUrl, filename, bucket: supa.bucket, storage: 'supabase' },
            };
          } else {
            const errText = await resp.text().catch(() => '');
            this.logger.warn(`Supabase Storage upload failed (${resp.status}): ${errText}`);
          }
        } catch (err: any) {
          this.logger.warn(`Supabase Storage upload error, falling back to local: ${err?.message || err}`);
        }
      }

      // 3순위: 로컬 디스크 폴백
      fs.writeFileSync(path.join(this.uploadDir, filename), file.buffer);
      this.logger.log(`Uploaded media file saved: ${filename} (${file.size || file.buffer.length} bytes)`);
    } else if (body?.url || body?.uri || body?.imageUrl) {
      const directUrl = body.url || body.uri || body.imageUrl;
      return {
        ok: true,
        url: directUrl,
        data: { url: directUrl },
      };
    }

    const host = req.get('x-forwarded-host') || req.get('host') || 'localhost:4000';
    const rawProto = req.get('x-forwarded-proto') || req.protocol || 'http';
    const protocol = rawProto.split(',')[0].trim();
    const fileUrl = `${protocol}://${host}/v1/media/files/${filename}`;

    return {
      ok: true,
      url: fileUrl,
      data: {
        url: fileUrl,
        filename,
        storage: 'local',
      },
    };
  }

  @Public()
  @Get('files/:filename')
  serveFile(@Param('filename') filename: string, @Res() res: Response) {
    const filePath = path.join(this.uploadDir, filename);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ ok: false, message: '파일을 찾을 수 없습니다.' });
    }
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.sendFile(filePath);
  }
}
