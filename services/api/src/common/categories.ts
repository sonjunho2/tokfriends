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
  code: StandardCategoryCode;
  label: string;
  order: number;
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
  { code: 'ETC', label: '기타 · 나눔', order: 14 },
];

const VALID_CODES = new Set<string>(STANDARD_CATEGORIES.map((c) => c.code));

const KEYWORD_RULES: Array<{ code: StandardCategoryCode; keywords: string[] }> = [
  {
    code: 'DIGITAL',
    keywords: ['digital', '디지털', '가전', '전자', '모바일', '스마트폰', '노트북', '태블릿', '이어폰', '충전기', '컴퓨터', 'pc', '카메라'],
  },
  {
    code: 'LIVING',
    keywords: ['living', '생활', '주방', '리빙', '세제', '욕실', '수납', '청소', '텀블러', '냄비', '프라이팬', '식기', '생필품', '휴지'],
  },
  {
    code: 'FOOD',
    keywords: ['food', 'food_group', '식품', '신선', '건강', '농축수산', '과일', '음료', '커피', '간식', '밀키트', '영양제', '홍삼', '고기', '김치'],
  },
  {
    code: 'BEAUTY',
    keywords: ['beauty', '뷰티', '미용', '화장품', '스킨케어', '메이크업', '향수', '헤어', '바디', '마스크팩', '선크림', '케어'],
  },
  {
    code: 'FASHION_W',
    keywords: ['fashion_w', '여성의류', '여성패션', '원피스', '블라우스', '여성가방', '핸드백', '주얼리', '여성잡화', '구두'],
  },
  {
    code: 'FASHION_M',
    keywords: ['fashion_m', '남성의류', '남성패션', '정장', '넥타이', '남성잡화', 'fashion', '패션', '의류', '잡화', '모자', '지갑'],
  },
  {
    code: 'KIDS',
    keywords: ['kids', '출산', '유아', '아동', '아기', '육아', '장난감', '완구', '기저귀', '분유', '유모차'],
  },
  {
    code: 'SPORTS',
    keywords: ['sports', '스포츠', '레저', '캠핑', '등산', '골프', '헬스', '요가', '자전거', '낚시', '텐트', '운동'],
  },
  {
    code: 'INTERIOR',
    keywords: ['interior', 'furniture', '가구', '인테리어', '홈데코', '침구', '커튼', '조명', '의자', '책상', '소파', '수납장'],
  },
  {
    code: 'PET',
    keywords: ['pet', '반려', '강아지', '고양이', '애견', '애묘', '사료', '간식', '펫'],
  },
  {
    code: 'CAR',
    keywords: ['car', '자동차', '차량', '공구', '전동드릴', '타이어', '블랙박스', '세차', '오토바이'],
  },
  {
    code: 'HOBBY',
    keywords: ['hobby', '문구', '취미', '도서', '책', '악기', '보드게임', '피규어', '공예', '팬시'],
  },
  {
    code: 'TICKET',
    keywords: ['ticket', '티켓', '교환권', '쿠폰', 'e쿠폰', '기프티콘', '상품권', '이용권'],
  },
];

/**
 * 도매처/구버전 카테고리 문자열 또는 상품명을 14개 표준 카테고리 코드로 안전하게 변환한다.
 * 매칭 실패 시 예외를 발생시키지 않고 'ETC'로 폴백한다.
 */
export function resolveStandardCategory(
  rawCategory?: string | null,
  titleOrKeyword?: string | null,
): StandardCategoryCode {
  try {
    const trimmed = typeof rawCategory === 'string' ? rawCategory.trim() : '';
    const upper = trimmed.toUpperCase();
    if (upper && VALID_CODES.has(upper)) {
      return upper as StandardCategoryCode;
    }

    const combined = `${trimmed} ${typeof titleOrKeyword === 'string' ? titleOrKeyword : ''}`.toLowerCase();
    if (combined.trim()) {
      for (const rule of KEYWORD_RULES) {
        if (rule.keywords.some((kw) => combined.includes(kw))) {
          return rule.code;
        }
      }
    }
  } catch {
    // Never throw on unexpected input
  }
  return 'ETC';
}
