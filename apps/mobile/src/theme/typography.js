// apps/mobile/src/theme/typography.js
// OS 시스템 기본 폰트 기반 계층형 타이포그래피 시스템

export default {
  // 거대 헤드라인
  display: {
    fontWeight: '700',
    fontSize: 28,
    lineHeight: 36,
    letterSpacing: -0.6,
  },

  // 페이지 메인 타이틀
  titleLarge: {
    fontWeight: '700',
    fontSize: 22,
    lineHeight: 30,
    letterSpacing: -0.4,
  },

  // 섹션 제목 / 카드 타이틀
  titleMedium: {
    fontWeight: '700',
    fontSize: 18,
    lineHeight: 25,
    letterSpacing: -0.3,
  },

  // 서브헤더 / 작은 카드 타이틀
  titleSmall: {
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: -0.2,
  },

  // 본문 (기본 강조)
  bodyLarge: {
    fontWeight: '500',
    fontSize: 15,
    lineHeight: 22,
    letterSpacing: -0.2,
  },

  // 본문 (일반 텍스트)
  bodyMedium: {
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 21,
    letterSpacing: -0.1,
  },

  // 본문 (소형 텍스트)
  bodySmall: {
    fontWeight: '400',
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0,
  },

  // 캡션 / 날짜 / 부가 정보
  caption: {
    fontWeight: '400',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0,
  },

  // 초소형 라벨 / 배지
  labelSmall: {
    fontWeight: '500',
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.2,
  },

  // 버튼
  buttonMedium: {
    fontWeight: '700',
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: -0.2,
  },
  buttonSmall: {
    fontWeight: '500',
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: -0.1,
  },

  // 기존 호환성용 alias
  H1: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  H2: { fontSize: 20, fontWeight: '700' },
  Body: { fontSize: 15 },
  Caption: { fontSize: 12 },
};
