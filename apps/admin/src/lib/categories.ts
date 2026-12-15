export type StandardCategoryCode =
  | 'DIGITAL'
  | 'LIVING'
  | 'FOOD'
  | 'BEAUTY'
  | 'FASHION_W'
  | 'FASHION_M'
  | 'KIDS'
  | 'SPORTS'
  | 'INTERIOR'
  | 'PET'
  | 'CAR'
  | 'HOBBY'
  | 'TICKET'
  | 'ETC'

export interface StandardCategoryItem {
  code: StandardCategoryCode
  label: string
  order: number
}

export const STANDARD_CATEGORIES: StandardCategoryItem[] = [
  { code: 'DIGITAL', label: '디지털 · 가전', order: 1 },
  { code: 'LIVING', label: '생활 · 주방용품', order: 2 },
  { code: 'FOOD', label: '식품 · 건강식품', order: 3 },
  { code: 'BEAUTY', label: '뷰티 · 미용', order: 4 },
  { code: 'FASHION_W', label: '여성의류 · 잡화', order: 5 },
  { code: 'FASHION_M', label: '남성의류 · 잡화', order: 6 },
  { code: 'KIDS', label: '출산 · 유아동', order: 7 },
  { code: 'SPORTS', label: '스포츠 · 레저 · 캠핑', order: 8 },
  { code: 'INTERIOR', label: '가구 · 홈인테리어', order: 9 },
  { code: 'PET', label: '반려동물용품', order: 10 },
  { code: 'CAR', label: '자동차 · 공구', order: 11 },
  { code: 'HOBBY', label: '문구 · 취미 · 도서', order: 12 },
  { code: 'TICKET', label: '티켓 · 교환권 · E쿠폰', order: 13 },
  { code: 'ETC', label: '기타', order: 14 },
]

const LABEL_MAP = new Map<string, string>(STANDARD_CATEGORIES.map((c) => [c.code, c.label]))
const VALID_CODES = new Set<string>(STANDARD_CATEGORIES.map((c) => c.code))

const KEYWORD_RULES: Array<{ code: StandardCategoryCode; keywords: string[] }> = [
  { code: 'DIGITAL', keywords: ['digital', '디지털', '가전', '전자', '모바일', '스마트폰', '노트북', '태블릿', '이어폰', '충전기'] },
  { code: 'LIVING', keywords: ['living', '생활', '주방', '리빙', '세제', '욕실', '수납', '텀블러', '냄비', '생필품'] },
  { code: 'FOOD', keywords: ['food', 'food_group', '식품', '신선', '건강', '농축수산', '과일', '음료', '커피', '간식'] },
  { code: 'BEAUTY', keywords: ['beauty', '뷰티', '미용', '화장품', '스킨케어', '메이크업', '향수', '케어'] },
  { code: 'FASHION_W', keywords: ['fashion_w', '여성의류', '여성패션', '원피스', '블라우스', '여성잡화'] },
  { code: 'FASHION_M', keywords: ['fashion_m', '남성의류', '남성패션', '남성잡화', 'fashion', '패션', '의류', '잡화'] },
  { code: 'KIDS', keywords: ['kids', '출산', '유아', '아동', '아기', '육아', '완구'] },
  { code: 'SPORTS', keywords: ['sports', '스포츠', '레저', '캠핑', '등산', '골프', '헬스', '자전거'] },
  { code: 'INTERIOR', keywords: ['interior', 'furniture', '가구', '인테리어', '홈데코', '침구', '조명'] },
  { code: 'PET', keywords: ['pet', '반려', '강아지', '고양이', '애견', '애묘'] },
  { code: 'CAR', keywords: ['car', '자동차', '차량', '공구', '전동드릴'] },
  { code: 'HOBBY', keywords: ['hobby', '문구', '취미', '도서', '책', '악기', '보드게임'] },
  { code: 'TICKET', keywords: ['ticket', '티켓', '교환권', '쿠폰', 'e쿠폰', '기프티콘', '상품권'] },
]

export function resolveStandardCategory(
  rawCategory?: string | null,
  titleOrKeyword?: string | null,
): StandardCategoryCode {
  const trimmed = typeof rawCategory === 'string' ? rawCategory.trim() : ''
  const upper = trimmed.toUpperCase()
  if (upper && VALID_CODES.has(upper)) return upper as StandardCategoryCode

  const combined = `${trimmed} ${typeof titleOrKeyword === 'string' ? titleOrKeyword : ''}`.toLowerCase()
  if (combined.trim()) {
    for (const rule of KEYWORD_RULES) {
      if (rule.keywords.some((kw) => combined.includes(kw))) return rule.code
    }
  }
  return 'ETC'
}

export function getCategoriesForContext(context: 'USED' | 'DEFAULT' = 'DEFAULT'): StandardCategoryItem[] {
  if (context === 'USED') {
    return STANDARD_CATEGORIES.map((c) => (c.code === 'ETC' ? { ...c, label: '기타 · 나눔' } : c))
  }
  return STANDARD_CATEGORIES
}

export function getCategoryLabel(
  rawCategory?: string | null,
  options?: { context?: 'USED' | 'DEFAULT' },
): string {
  const code = resolveStandardCategory(rawCategory)
  if (code === 'ETC' && options?.context === 'USED') {
    return '기타 · 나눔'
  }
  return LABEL_MAP.get(code) || '기타'
}
