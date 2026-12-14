// 기본 금칙어 및 사기/불법 유도 키워드 필터
const BADWORDS = [
  'badword1',
  'badword2',
  'spam',
  '시발',
  '씨발',
  '병신',
  '개새끼',
  '존나',
  '미친놈',
  '미친년',
  '조건만남',
  '스폰서',
  '출장안마',
  '성인광고',
  '카톡문의',
  '텔레그램',
  '토토',
  '바카라',
  '먹튀',
];

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function containsBadWord(text: string): boolean {
  const t = (text || '').toLowerCase();
  return BADWORDS.some((w) => t.includes(w.toLowerCase()));
}

export function maskBadWords(text: string): string {
  let out = String(text || '');
  if (!out) return out;
  for (const word of BADWORDS) {
    if (!word) continue;
    const regex = new RegExp(escapeRegex(word), 'gi');
    out = out.replace(regex, '***');
  }
  return out;
}
