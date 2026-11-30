// tokfriends-admin/admin-web/src/lib/routeMap.ts
// 맵핑 표: 관리자 콘솔에서 기대하는 엔드포인트와 실제 API 제공 경로를 1:1로 정리합니다.
// UI 코드가 기능 키(route key)를 통해 경로를 요청하면, 여기에서 현재 API의 실제 경로를 돌려줍니다.

export type HttpVerb = 'get' | 'post' | 'patch' | 'put' | 'delete'

type RouteDefinition = {
  key: string
  required: string
  actual: string
  method: HttpVerb
  description?: string
}

function defineRouteMap<const T extends Record<string, RouteDefinition>>(map: T) {
  return map
}

const routeMap = defineRouteMap({
  'auth.health': {
    key: 'auth.health',
    required: '/health',
    actual: '/health',
    method: 'get',
    description: '로그인 화면의 상태 점검용 헬스체크.',
  },
  'auth.login.email': {
    key: 'auth.login.email',
    required: '/auth/login/email',
    actual: '/auth/login/email',
    method: 'post',
    description: '이메일 아이디 + 비밀번호 기반 관리자 로그인. 백엔드 미구현 시 로컬 슈퍼 관리자 계정을 사용합니다.',
  },
  'users.me': {
    key: 'users.me',
    required: '/users/me',
    actual: '/users/me',
    method: 'get',
    description: '현재 로그인한 사용자 정보를 조회합니다.',
  },
  'dashboard.metrics': {
    key: 'dashboard.metrics',
    required: '/metrics/dashboard',
    actual: '/metrics/dashboard',
    method: 'get',
    description: '대시보드 KPI 메트릭 스냅샷.',
  },
  'reports.recent': {
    key: 'reports.recent',
    required: '/admin/reports/recent',
    actual: '/admin/reports/recent',
    method: 'get',
    description: '최근 커뮤니티 신고 내역.',
  },
  'users.search': {
    key: 'users.search',
    required: '/users/search',
    actual: '/admin/users',
    method: 'get',
    description: '관리자 전용 사용자 목록/검색. 정렬/필터/페이지를 모두 지원하는 실제 API로 매핑.',
  },
  'users.detail': {
    key: 'users.detail',
    required: '/users/{userId}',
    actual: '/admin/users/:userId',
    method: 'get',
    description: '관리자 상세 보기. 감사 로그/노트 포함.',
  },
  'users.update': {
    key: 'users.update',
    required: '/users/{userId}',
    actual: '/admin/users/:userId',
    method: 'patch',
    description: '관리자 권한으로 사용자 프로필/상태 수정.',
  },
  'users.status': {
    key: 'users.status',
    required: '/users/{userId}/status',
    actual: '/admin/users/:userId/status',
    method: 'patch',
    description: '사용자 상태 변경 전용 엔드포인트.',
  },
  'users.adjustPoints': {
    key: 'users.adjustPoints',
    required: '/users/{userId}/adjust-points',
    actual: '/admin/users/:userId/adjust-points',
    method: 'post',
    description: '관리자 수동 꿀떡 지급 및 회수.',
  },
  'community.report': {
    key: 'community.report',
    required: '/community/report',
    actual: '/community/report',
    method: 'post',
    description: '관리자 수동 신고 작성.',
  },
  'community.block': {
    key: 'community.block',
    required: '/community/block',
    actual: '/community/block',
    method: 'post',
    description: '관리자 차단 등록.',
  },
  'wholesale.configs': {
    key: 'wholesale.configs',
    required: '/admin/wholesale/configs',
    actual: '/admin/wholesale/configs',
    method: 'get',
    description: 'B2B 도매처(도매매/온채널) API 연동 설정 목록 조회.',
  },
  'wholesale.config.update': {
    key: 'wholesale.config.update',
    required: '/admin/wholesale/configs/:vendorCode',
    actual: '/admin/wholesale/configs/:vendorCode',
    method: 'put',
    description: '도매처 API 키 및 MOCK/LIVE 모드 저장.',
  },
  'wholesale.config.test': {
    key: 'wholesale.config.test',
    required: '/admin/wholesale/configs/:vendorCode/test',
    actual: '/admin/wholesale/configs/:vendorCode/test',
    method: 'post',
    description: '도매처 연동 테스트 및 예치금 잔액 갱신.',
  },
  'wholesale.products.search': {
    key: 'wholesale.products.search',
    required: '/admin/wholesale/products/search',
    actual: '/admin/wholesale/products/search',
    method: 'get',
    description: '도매처 상품 검색 (기등록 여부 포함).',
  },
  'wholesale.products.import': {
    key: 'wholesale.products.import',
    required: '/admin/wholesale/products/import',
    actual: '/admin/wholesale/products/import',
    method: 'post',
    description: '도매처 상품 모꼬 마켓 일괄 등록.',
  },
  'wholesale.orders.pending': {
    key: 'wholesale.orders.pending',
    required: '/admin/wholesale/orders/pending',
    actual: '/admin/wholesale/orders/pending',
    method: 'get',
    description: '도매 발주 대기 주문 목록 조회.',
  },
  'wholesale.orders.batchOrder': {
    key: 'wholesale.orders.batchOrder',
    required: '/admin/wholesale/orders/batch-order',
    actual: '/admin/wholesale/orders/batch-order',
    method: 'post',
    description: '선택 주문 도매처 일괄 발주 실행.',
  },
  'wholesale.orders.syncTracking': {
    key: 'wholesale.orders.syncTracking',
    required: '/admin/wholesale/orders/sync-tracking',
    actual: '/admin/wholesale/orders/sync-tracking',
    method: 'post',
    description: '발주 완료 주문 송장번호 동기화.',
  },
} as const)

export type RouteKey = keyof typeof routeMap
export type RouteEntry = (typeof routeMap)[RouteKey]

function replaceToken(path: string, token: string, value: string) {
  return path.replace(new RegExp(`:${token}\\b`, 'g'), value).replace(new RegExp(`{${token}}`, 'g'), value)
}

function applyPathParams(pattern: string, params: Record<string, string | number | undefined> = {}) {
  let path = pattern
  for (const [token, value] of Object.entries(params)) {
    if (value === undefined) continue
    path = replaceToken(path, token, encodeURIComponent(String(value)))
  }
  return path
}

export function resolveRoute(key: RouteKey): RouteEntry {
  const entry = routeMap[key]
  if (!entry) {
    throw new Error(`routeMap: unknown route key "${key}"`)
  }
  return entry
}

export function buildRoutePath(key: RouteKey, params: Record<string, string | number | undefined> = {}) {
  const entry = resolveRoute(key)
  return applyPathParams(entry.actual, params)
}

export function listRouteMap(): RouteEntry[] {
  return Object.values(routeMap)
}
