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
  | 'ETC';

export interface StandardCategoryItem {
  id: StandardCategoryCode;
  code: StandardCategoryCode;
  label: string;
  order: number;
}

export const STANDARD_CATEGORIES: StandardCategoryItem[] = [
  { id: 'DIGITAL', code: 'DIGITAL', label: '디지털 · 가전', order: 1 },
  { id: 'LIVING', code: 'LIVING', label: '생활 · 주방용품', order: 2 },
  { id: 'FOOD', code: 'FOOD', label: '식품 · 건강식품', order: 3 },
  { id: 'BEAUTY', code: 'BEAUTY', label: '뷰티 · 미용', order: 4 },
  { id: 'FASHION_W', code: 'FASHION_W', label: '여성의류 · 잡화', order: 5 },
  { id: 'FASHION_M', code: 'FASHION_M', label: '남성의류 · 잡화', order: 6 },
  { id: 'KIDS', code: 'KIDS', label: '출산 · 유아동', order: 7 },
  { id: 'SPORTS', code: 'SPORTS', label: '스포츠 · 레저 · 캠핑', order: 8 },
  { id: 'INTERIOR', code: 'INTERIOR', label: '가구 · 홈인테리어', order: 9 },
  { id: 'PET', code: 'PET', label: '반려동물용품', order: 10 },
  { id: 'CAR', code: 'CAR', label: '자동차 · 공구', order: 11 },
  { id: 'HOBBY', code: 'HOBBY', label: '문구 · 취미 · 도서', order: 12 },
  { id: 'TICKET', code: 'TICKET', label: '티켓 · 교환권 · E쿠폰', order: 13 },
  { id: 'ETC', code: 'ETC', label: '기타', order: 14 },
];

export const MARKET_CATEGORIES = [
  { id: 'ALL', label: '전체' },
  ...STANDARD_CATEGORIES.map((c) => ({ id: c.code, label: c.label })),
];

export function getMarketCategories(context: 'USED' | 'DEFAULT' = 'DEFAULT') {
  return [
    { id: 'ALL', label: '전체' },
    ...STANDARD_CATEGORIES.map((c) => ({
      id: c.code,
      label: c.code === 'ETC' && context === 'USED' ? '기타 · 나눔' : c.label,
    })),
  ];
}

const VALID_CODES = new Set<string>(STANDARD_CATEGORIES.map((c) => c.code));

export function resolveStandardCategory(rawCategory?: string | null): StandardCategoryCode {
  const upper = typeof rawCategory === 'string' ? rawCategory.trim().toUpperCase() : '';
  if (upper && VALID_CODES.has(upper)) return upper as StandardCategoryCode;
  return 'ETC';
}
