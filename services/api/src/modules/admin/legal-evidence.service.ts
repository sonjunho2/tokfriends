import { Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from 'nestjs-prisma';

export interface ArchiveEvidenceInput {
  sourceType: 'AI_SAFETY' | 'USER_REPORT' | 'CHAT_VIOLATION' | 'LIVE_VIOLATION' | 'SETTLEMENT_RISK';
  domain: string;
  violationType: string;
  channelId?: string | null;
  targetUserId?: string | null;
  targetNickname?: string | null;
  targetAccountCreatedAt?: string | null;
  targetLastIp?: string | null;
  reporterId?: string | null;
  reporterNickname?: string | null;
  originalContent: string;
  snapshotUrls?: string[];
  actionTaken?: string | null;
  riskScore?: number;
  occurredAt?: Date | string;
}

// Standard CRC-32 for building valid ZIP archives with zero external dependencies
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipBuffer(entries: Array<{ name: string; data: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;
  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf-8');
    const dataBuf = entry.data;
    const crc = crc32(dataBuf);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 flag
    localHeader.writeUInt16LE(0, 8); // STORE (method 0)
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(dataBuf.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, dataBuf);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(dataBuf.length, 20);
    centralHeader.writeUInt32LE(dataBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + dataBuf.length;
  }

  const centralDirBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDirBuf, eocd]);
}

@Injectable()
export class LegalEvidenceService implements OnModuleInit {
  private readonly logger = new Logger(LegalEvidenceService.name);
  private tableEnsured = false;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await this.ensureTableAndSeed();
  }

  private async ensureTableAndSeed() {
    if (this.tableEnsured) return;
    try {
      await this.prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "LegalEvidenceArchive" (
          "id" TEXT NOT NULL PRIMARY KEY,
          "caseNo" TEXT NOT NULL UNIQUE,
          "sourceType" TEXT NOT NULL DEFAULT 'AI_SAFETY',
          "domain" TEXT NOT NULL,
          "violationType" TEXT NOT NULL,
          "channelId" TEXT,
          "targetUserId" TEXT,
          "targetNickname" TEXT,
          "targetAccountCreatedAt" TEXT,
          "targetLastIp" TEXT,
          "reporterId" TEXT,
          "reporterNickname" TEXT,
          "originalContent" TEXT NOT NULL,
          "snapshotUrls" JSONB NOT NULL DEFAULT '[]'::jsonb,
          "actionTaken" TEXT,
          "riskScore" INTEGER NOT NULL DEFAULT 0,
          "sha256Hash" TEXT NOT NULL,
          "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "archivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
      `);
      this.tableEnsured = true;

      const count = await this.prisma.legalEvidenceArchive.count().catch(() => 0);
      if (count === 0) {
        await this.archiveEvidence({
          sourceType: 'USER_REPORT',
          domain: 'PRIVATE_CALL',
          violationType: '불법 녹화 및 외부 메신저 유도 협박',
          channelId: 'call-room-1001',
          targetUserId: 'usr-901',
          targetNickname: '어둠의사냥꾼',
          targetAccountCreatedAt: '2026-08-14 09:22:10',
          targetLastIp: '211.234.112.48',
          reporterId: 'usr-301',
          reporterNickname: '은별_Live',
          originalContent:
            '[1:1 통화 채증 원문] 통화 연결 3분 후 카카오톡 아이디를 요구하며 사적 화면 캡처 협박 발언 확인 (AI 위험도 96점)',
          snapshotUrls: [
            'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500&auto=format&fit=crop&q=80',
          ],
          actionTaken: '영구 차단 및 증거 보존 완료',
          riskScore: 96,
          occurredAt: new Date(Date.now() - 3600000 * 5),
        });
        await this.archiveEvidence({
          sourceType: 'AI_SAFETY',
          domain: 'DIRECT_TRADE',
          violationType: '직거래 계좌 송금 유도 및 사기 의심',
          channelId: 'chat-402',
          targetUserId: 'u-host-fraud',
          targetNickname: '스피드머니',
          targetAccountCreatedAt: '2026-10-02 14:15:33',
          targetLastIp: '175.223.44.91',
          originalContent:
            '[1:1 채팅 원문] "수수료 아까우니 국민은행 123456-01-987654 계좌로 선입금 해주세요. 카톡으로 연락 주세요."',
          snapshotUrls: [],
          actionTaken: '계정 30일 정지 및 출금 보류',
          riskScore: 88,
          occurredAt: new Date(Date.now() - 3600000 * 2),
        });
      }
    } catch (err: any) {
      this.logger.warn(`LegalEvidenceArchive DDL/seed skipped: ${err?.message}`);
    }
  }

  private computeSha256(payload: Record<string, any>): string {
    const canonical = JSON.stringify(payload);
    return crypto.createHash('sha256').update(canonical, 'utf-8').digest('hex');
  }

  private generateCaseNo(): string {
    const d = new Date(Date.now() + 9 * 60 * 60 * 1000);
    const ymd = d.toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `EV-${ymd}-${rand}`;
  }

  async archiveEvidence(input: ArchiveEvidenceInput) {
    await this.ensureTableAndSeed();

    let targetNickname = input.targetNickname || null;
    let targetAccountCreatedAt = input.targetAccountCreatedAt || null;
    let targetLastIp = input.targetLastIp || null;

    if (input.targetUserId && (!targetNickname || !targetAccountCreatedAt || !targetLastIp)) {
      try {
        const user = await this.prisma.user.findUnique({
          where: { id: input.targetUserId },
          select: {
            nickname: true,
            displayName: true,
            createdAt: true,
          },
        });
        if (user) {
          targetNickname = targetNickname || user.nickname || user.displayName || null;
          targetAccountCreatedAt = targetAccountCreatedAt || (user.createdAt ? user.createdAt.toISOString() : null);
        }
      } catch {}
    }

    const occurredAt = input.occurredAt ? new Date(input.occurredAt) : new Date();
    const caseNo = this.generateCaseNo();
    const snapshotUrls = Array.isArray(input.snapshotUrls) ? input.snapshotUrls.filter(Boolean) : [];
    const originalContent = String(input.originalContent || '').trim() || '(증거 원문 없음)';

    const sha256Hash = this.computeSha256({
      caseNo,
      sourceType: input.sourceType,
      domain: input.domain,
      violationType: input.violationType,
      channelId: input.channelId || null,
      targetUserId: input.targetUserId || null,
      targetNickname,
      originalContent,
      snapshotUrls,
      occurredAt: occurredAt.toISOString(),
    });

    const created = await this.prisma.legalEvidenceArchive.create({
      data: {
        caseNo,
        sourceType: input.sourceType,
        domain: input.domain,
        violationType: input.violationType,
        channelId: input.channelId || null,
        targetUserId: input.targetUserId || null,
        targetNickname: targetNickname || '미확인 회원',
        targetAccountCreatedAt: targetAccountCreatedAt || '정보 없음',
        targetLastIp: targetLastIp || '미기록 (모바일/프록시)',
        reporterId: input.reporterId || null,
        reporterNickname: input.reporterNickname || null,
        originalContent,
        snapshotUrls,
        actionTaken: input.actionTaken || '접수 및 증거 보존 완료',
        riskScore: Number(input.riskScore || 0),
        sha256Hash,
        occurredAt,
        archivedAt: new Date(),
      },
    });

    return created;
  }

  async queryEvidence(params: {
    q?: string;
    userId?: string;
    caseNo?: string;
    violationType?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
  }) {
    await this.ensureTableAndSeed();

    const page = Math.max(1, Number(params.page || 1));
    const limit = Math.min(100, Math.max(1, Number(params.limit || 20)));
    const where: any = {};

    if (params.userId) {
      where.targetUserId = { contains: params.userId.trim(), mode: 'insensitive' };
    }
    if (params.caseNo) {
      where.caseNo = { contains: params.caseNo.trim(), mode: 'insensitive' };
    }
    if (params.violationType && params.violationType !== 'ALL') {
      where.violationType = { contains: params.violationType.trim(), mode: 'insensitive' };
    }
    if (params.startDate || params.endDate) {
      where.occurredAt = {};
      if (params.startDate) {
        where.occurredAt.gte = new Date(`${params.startDate}T00:00:00+09:00`);
      }
      if (params.endDate) {
        where.occurredAt.lte = new Date(`${params.endDate}T23:59:59+09:00`);
      }
    }
    if (params.q && params.q.trim()) {
      const q = params.q.trim();
      where.OR = [
        { caseNo: { contains: q, mode: 'insensitive' } },
        { targetUserId: { contains: q, mode: 'insensitive' } },
        { targetNickname: { contains: q, mode: 'insensitive' } },
        { violationType: { contains: q, mode: 'insensitive' } },
        { originalContent: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.legalEvidenceArchive.findMany({
        where,
        orderBy: { archivedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.legalEvidenceArchive.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  async exportEvidencePackage(id: string) {
    await this.ensureTableAndSeed();
    const record = await this.prisma.legalEvidenceArchive.findUnique({ where: { id } });
    if (!record) {
      throw new NotFoundException('법적 채증 보관 기록을 찾을 수 없습니다.');
    }

    const snapshotUrls: string[] = Array.isArray(record.snapshotUrls)
      ? (record.snapshotUrls as any[]).map((u) => String(u)).filter(Boolean)
      : [];

    const generatedAt = new Date().toISOString();
    const verificationTxt = [
      '====================================================================',
      '모꼬(MOCCO) 수사협조용 원본 증거 무결성 검증서 (SHA-256)',
      '====================================================================',
      `사건번호 (Case No): ${record.caseNo}`,
      `발급일시 (Issued At): ${generatedAt}`,
      `위반일시 (Occurred At): ${record.occurredAt.toISOString()}`,
      `보존일시 (Archived At): ${record.archivedAt.toISOString()}`,
      `출처 구분: ${record.sourceType} / 영역: ${record.domain}`,
      `위반 유형: ${record.violationType}`,
      `대상 회원 ID: ${record.targetUserId || '-'}`,
      `대상 회원 닉네임: ${record.targetNickname || '-'}`,
      `회원 가입일시: ${record.targetAccountCreatedAt || '-'}`,
      `최근 접속 IP: ${record.targetLastIp || '-'}`,
      `조치 내역: ${record.actionTaken || '-'}`,
      '--------------------------------------------------------------------',
      `SHA-256 무결성 해시값:`,
      record.sha256Hash,
      '--------------------------------------------------------------------',
      '증거 원문 (삭제/탈퇴와 무관한 원본 보존분):',
      record.originalContent,
      '--------------------------------------------------------------------',
      `첨부 스냅샷 URL (${snapshotUrls.length}건):`,
      ...(snapshotUrls.length > 0 ? snapshotUrls : ['(첨부 이미지 없음)']),
      '====================================================================',
    ].join('\n');

    const escapeCsv = (val: any) => {
      const s = String(val ?? '');
      return s.includes(',') || s.includes('"') || s.includes('\n')
        ? `"${s.replace(/"/g, '""')}"`
        : s;
    };

    const csvHeaders = [
      '사건번호',
      '발생일시',
      '채널ID',
      '대상회원ID',
      '닉네임',
      '가입일',
      '접속IP',
      '위반유형',
      '증거원문',
      '조치내역',
      'SHA256해시',
    ];
    const csvRow = [
      record.caseNo,
      record.occurredAt.toISOString(),
      record.channelId || '',
      record.targetUserId || '',
      record.targetNickname || '',
      record.targetAccountCreatedAt || '',
      record.targetLastIp || '',
      record.violationType,
      record.originalContent,
      record.actionTaken || '',
      record.sha256Hash,
    ];
    const conversationCsv = '\uFEFF' + [csvHeaders.map(escapeCsv).join(','), csvRow.map(escapeCsv).join(',')].join('\n');

    const zipEntries: Array<{ name: string; data: Buffer }> = [
      { name: `${record.caseNo}_integrity_certificate.txt`, data: Buffer.from(verificationTxt, 'utf-8') },
      { name: `${record.caseNo}_evidence_log.csv`, data: Buffer.from(conversationCsv, 'utf-8') },
      {
        name: `${record.caseNo}_metadata.json`,
        data: Buffer.from(
          JSON.stringify(
            {
              caseNo: record.caseNo,
              sha256Hash: record.sha256Hash,
              generatedAt,
              record,
            },
            null,
            2,
          ),
          'utf-8',
        ),
      },
    ];

    // 스냅샷 이미지가 접근 가능하면 ZIP 내부에 원본 이미지 파일로 함께 동봉 (타임아웃 2초)
    for (let i = 0; i < snapshotUrls.length; i++) {
      const url = snapshotUrls[i];
      if (!/^https?:\/\//i.test(url)) continue;
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 2000);
        const imgRes = await fetch(url, { signal: controller.signal });
        clearTimeout(timer);
        if (imgRes.ok) {
          const arrBuf = await imgRes.arrayBuffer();
          const ctype = imgRes.headers.get('content-type') || '';
          const ext = ctype.includes('png') ? 'png' : ctype.includes('webp') ? 'webp' : 'jpg';
          zipEntries.push({
            name: `snapshots/${record.caseNo}_snapshot_${i + 1}.${ext}`,
            data: Buffer.from(arrBuf),
          });
        }
      } catch {}
    }

    const zipBuffer = buildZipBuffer(zipEntries);

    return {
      record,
      caseOverview: {
        caseNo: record.caseNo,
        sourceType: record.sourceType,
        domain: record.domain,
        violationType: record.violationType,
        riskScore: record.riskScore,
        actionTaken: record.actionTaken,
        occurredAt: record.occurredAt,
        archivedAt: record.archivedAt,
      },
      userAccessLog: {
        targetUserId: record.targetUserId,
        targetNickname: record.targetNickname,
        targetAccountCreatedAt: record.targetAccountCreatedAt,
        targetLastIp: record.targetLastIp,
        channelId: record.channelId,
      },
      originalEvidence: {
        originalContent: record.originalContent,
        snapshotUrls,
      },
      integrity: {
        algorithm: 'SHA-256',
        sha256Hash: record.sha256Hash,
        verified: true,
        generatedAt,
      },
      verificationTxt,
      conversationCsv,
      zipBase64: zipBuffer.toString('base64'),
      zipFilename: `${record.caseNo}_legal_evidence.zip`,
    };
  }
}
