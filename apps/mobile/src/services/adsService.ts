import client from '../api/client';

export interface AdvertisementItem {
  id: string;
  title: string;
  description?: string;
  imageUrl: string;
  targetUrl?: string;
  placement: 'HOME_BANNER' | 'MARKET_BANNER' | 'SHOP_BANNER' | 'LIVE_BANNER' | string;
  priority: number;
  rewardPoints: number;
  clickCount: number;
  impressionCount: number;
  isActive: boolean;
}

const FALLBACK_ADS: Record<string, AdvertisementItem[]> = {
  MARKET_BANNER: [
    {
      id: 'ad-mkt-1',
      title: '[마켓 단독] 제주 직영 1등급 흑돼지 & 한라봉 최대 40% 특가',
      description: '인증 입점사 당일 산지 직송! 신선 보증 에스크로 안전결제',
      imageUrl: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=800&auto=format&fit=crop&q=80',
      targetUrl: 'https://mocco.app/market',
      placement: 'MARKET_BANNER',
      priority: 10,
      rewardPoints: 0,
      clickCount: 120,
      impressionCount: 1540,
      isActive: true,
    },
    {
      id: 'ad-mkt-2',
      title: '모꼬 공식 검증 브랜드 스토어 오픈 페스티벌 🎁',
      description: '입점사 전 상품 무료배송 혜택 + 구매 확정 시 5% 모꼬 머니 적립',
      imageUrl: 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=800&auto=format&fit=crop&q=80',
      targetUrl: 'https://mocco.app/market',
      placement: 'MARKET_BANNER',
      priority: 8,
      rewardPoints: 0,
      clickCount: 95,
      impressionCount: 1120,
      isActive: true,
    },
  ],
  HOME_BANNER: [
    {
      id: 'ad-home-1',
      title: '신규 회원 웰컴 보너스 100P 지급 이벤트',
      description: '가입 즉시 100P가 지갑으로 충전됩니다. 첫 라이브 방송을 응원해보세요!',
      imageUrl: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=800&auto=format&fit=crop&q=80',
      targetUrl: 'https://mocco.app/event/welcome',
      placement: 'HOME_BANNER',
      priority: 10,
      rewardPoints: 0,
      clickCount: 1420,
      impressionCount: 18500,
      isActive: true,
    },
    {
      id: 'ad-home-2',
      title: '무료 충전소 OPEN — 광고 보고 매일 50P 받기',
      description: '동영상 광고를 1회 시청할 때마다 10P가 즉시 적립됩니다. (일일 최대 5회)',
      imageUrl: 'https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?w=800&auto=format&fit=crop&q=80',
      targetUrl: 'https://mocco.app/reward-station',
      placement: 'HOME_BANNER',
      priority: 9,
      rewardPoints: 10,
      clickCount: 3890,
      impressionCount: 29400,
      isActive: true,
    },
  ],
  LIVE_BANNER: [
    {
      id: 'ad-live-1',
      title: '모꼬 공식 크리에이터 2기 대모집 💎',
      description: '최대 80% 업계 최고 환급율! 나만의 팬덤을 만들고 주인공이 되어보세요.',
      imageUrl: 'https://images.unsplash.com/photo-1516280440614-37939bbacd81?w=800&auto=format&fit=crop&q=80',
      targetUrl: 'https://mocco.app/creator/recruit',
      placement: 'LIVE_BANNER',
      priority: 10,
      rewardPoints: 0,
      clickCount: 920,
      impressionCount: 14200,
      isActive: true,
    },
  ],
};

export async function fetchAdsByPlacement(
  placement: 'HOME_BANNER' | 'MARKET_BANNER' | 'SHOP_BANNER' | 'LIVE_BANNER' | string
): Promise<AdvertisementItem[]> {
  try {
    const res = await client.get(`/ads/placements/${placement}`, { timeout: 3500 });
    const items = res?.data?.items || res?.data?.data || res?.data;
    if (Array.isArray(items) && items.length > 0) {
      return items;
    }
  } catch (err) {
    // Network fallback
  }

  const norm = placement.toUpperCase();
  if (norm === 'MARKET_BANNER' || norm === 'SHOP_BANNER') {
    return FALLBACK_ADS.MARKET_BANNER || [];
  }
  return FALLBACK_ADS[norm] || FALLBACK_ADS.HOME_BANNER || [];
}

export function recordAdImpression(adId: string) {
  if (!adId) return;
  client.post(`/ads/${adId}/impression`, {}, { timeout: 3000 }).catch(() => {});
}

export function recordAdClick(adId: string) {
  if (!adId) return;
  client.post(`/ads/${adId}/click`, {}, { timeout: 3000 }).catch(() => {});
}

export async function claimAdReward(userId?: string, userNickname?: string) {
  try {
    const res = await client.post('/ads/reward/claim', {
      userId,
      userNickname,
    }, { timeout: 4000 });
    return res?.data || res;
  } catch (err: any) {
    const data = err?.response?.data;
    if (data) return data;
    return {
      ok: false,
      message: err?.message || '광고 리워드 적립 요청에 실패했습니다.',
    };
  }
}

export async function getRewardsStatus() {
  const res = await client.get('/store/rewards/summary', { timeout: 5000 });
  return res?.data?.data || res?.data || {};
}

export async function claimWelcomeSpin() {
  const res = await client.post('/store/rewards/welcome-spin', {}, { timeout: 5000 });
  return res?.data || res;
}

export async function openRewardCapsule(source?: string) {
  const res = await client.post('/store/rewards/capsule-open', { source }, { timeout: 5000 });
  return res?.data || res;
}

export async function getWeeklyRaffle() {
  const res = await client.get('/store/rewards/raffle', { timeout: 5000 });
  return res?.data?.data || res?.data || {};
}

export async function claimAttendanceReward() {
  const res = await client.post('/store/rewards/attendance', {}, { timeout: 5000 });
  return res?.data || res;
}

export async function verifyCiAndReferral(payload: {
  referralCode?: string;
  identityCi?: string;
  partyInviteCode?: string;
}) {
  const res = await client.post('/store/rewards/referral/verify-ci', payload, { timeout: 5000 });
  return res?.data || res;
}

export interface GiftishowProduct {
  id: string;
  goodsCode: string;
  goodsName: string;
  brandName: string;
  category: string;
  imageUrl?: string | null;
  realPrice: number;
  honeyPrice: number;
  validDays: number;
  description?: string | null;
}

export interface GiftishowOrder {
  id: string;
  goodsCode: string;
  goodsName: string;
  brandName: string;
  phoneNumber: string;
  honeySpent: number;
  trId: string;
  pinNo?: string | null;
  couponImageUrl?: string | null;
  status: string;
  expiresAt?: string | null;
  createdAt: string;
}

export async function getGiftishowProducts(category?: string): Promise<GiftishowProduct[]> {
  const res = await client.get('/store/giftishow/products', {
    params: category && category !== 'ALL' ? { category } : {},
    timeout: 5000,
  });
  return res?.data?.items || [];
}

export async function exchangeGiftishowCoupon(payload: {
  goodsCode: string;
  phoneNumber: string;
  agreedNonRefund: boolean;
}) {
  const res = await client.post('/store/giftishow/exchange', payload, { timeout: 6000 });
  return res?.data || res;
}

export async function getMyGiftishowOrders(): Promise<GiftishowOrder[]> {
  const res = await client.get('/store/giftishow/orders/me', { timeout: 5000 });
  return res?.data?.items || [];
}

export interface PublicOfferwallItem {
  providerCode: string;
  displayName: string;
  description: string;
  supportWeb: boolean;
  payoutRatePercent: number;
  webviewUrl: string;
}

export async function getMobileOfferwalls(): Promise<PublicOfferwallItem[]> {
  try {
    const res = await client.get('/store/rewards/offerwalls', {
      params: { platform: 'app' },
      timeout: 5000,
    });
    return res?.data?.items || [];
  } catch {
    return [];
  }
}

export type EventEngineType =
  | 'WELCOME_SPIN'
  | 'PARTY_GROUP_BUY'
  | 'RAFFLE_CAPSULE'
  | 'PROMO_BANNER';

export interface EventCampaignItem {
  id: string;
  title: string;
  subtitle: string;
  description?: string | null;
  bannerImageUrl?: string | null;
  themeColor: string;
  engineType: EventEngineType;
  configJson: Record<string, any>;
  isActive: boolean;
  showOnHomeBanner: boolean;
  sortOrder: number;
  startAt: string;
  endAt: string;
}

export async function getActiveEvents(homeOnly = false): Promise<EventCampaignItem[]> {
  try {
    const res = await client.get('/events/active', {
      params: homeOnly ? { homeOnly: 'true' } : {},
      timeout: 5000,
    });
    return res?.data?.items || [];
  } catch {
    return [];
  }
}

export async function getEndedEvents(): Promise<EventCampaignItem[]> {
  try {
    const res = await client.get('/events/ended', { timeout: 5000 });
    return res?.data?.items || [];
  } catch {
    return [];
  }
}

export interface RouletteSlotConfig {
  index: number;
  label: string;
  slotType: 'REWARD' | 'LOSE';
  valuePercent: number;
  valuePoint: number;
  probability: number;
  dailyWinLimit?: number | null;
  iconType?: 'NONE' | 'COIN' | 'GIFT' | 'LOSE_BADGE';
  customImageUrl?: string;
  bgColor?: string;
}

export interface EventProgressItem {
  campaignId: string;
  progressPct: number;
  spinDone: boolean;
  spinCount: number;
  bonusSpins: number;
  dailyAdSpinCount: number;
  remainingSpins: number;
  canChargeAdSpin: boolean;
  remainingAdChargesToday: number;
  rouletteMode: 'PROBABILITY' | 'SEQUENCE';
  rouletteSlots: RouletteSlotConfig[];
  rouletteSequence: number[];
  maxSpinsPerUser: number;
  enableAdSpin: boolean;
  adSpinsPerAdView: number;
  maxAdSpinsPerDay: number;
  adViewsCount: number;
  inviteCount: number;
  claimedAt: string | null;
  rewardedText: string | null;
  canClaim: boolean;
  enableSpin: boolean;
  spinPercent: number;
  enableAdMission: boolean;
  requiredAds: number;
  adPercentPerView: number;
  enableInviteMission: boolean;
  requiredInvites: number;
  invitePercentPerUser: number;
  rewardType: 'POINT' | 'PRODUCT';
  rewardHoney: number;
  targetHoney: number;
  productId: string;
  productName: string;
  productImageUrl: string;
}

export async function getEventProgress(id: string): Promise<EventProgressItem | null> {
  try {
    const res = await client.get(`/events/${id}/progress`, { timeout: 5000 });
    return res?.data?.progress || null;
  } catch {
    return null;
  }
}

export async function spinEventCampaign(id: string) {
  const res = await client.post(`/events/${id}/spin`, {}, { timeout: 6000 });
  return res?.data || res;
}

export async function chargeAdSpinCampaign(id: string) {
  const res = await client.post(`/events/${id}/ad-spin-charge`, {}, { timeout: 6000 });
  return res?.data || res;
}

export async function adStepEventCampaign(id: string) {
  const res = await client.post(`/events/${id}/ad-step`, {}, { timeout: 6000 });
  return res?.data || res;
}

export async function claimEventCampaign(id: string) {
  const res = await client.post(`/events/${id}/claim`, {}, { timeout: 6000 });
  return res?.data || res;
}

export interface Party100ProductItem {
  id: string;
  sourceModel: 'MARKET' | 'NORMAL';
  title: string;
  originalPrice: number;
  party100Price: number;
  party100Stock: number | null;
  thumbnailUrl: string | null;
  images?: string[];
  description?: string;
  detailHtml?: string | null;
  shippingFee?: number;
  category?: string;
  vendorCode: string | null;
  salesType: string;
  isParty100Event: boolean;
}

export interface EventPartyRound {
  id: string;
  campaignId: string;
  productId: string;
  sourceModel: string;
  roundNumber: number;
  requiredInvites: number;
  specialPrice: number;
  invitedUserIds: string[];
  invitedCount: number;
  adVerified: boolean;
  status: 'IN_PROGRESS' | 'READY_TO_CLAIM' | 'CLAIMED';
  orderId: string | null;
  product: Party100ProductItem | null;
}

export interface EventPartyStatus {
  campaignId: string;
  requiredInvites: number;
  specialPrice: number;
  maxCompletionsPerUser: number;
  requireAdView: boolean;
  completedRounds: number;
  canStartNewRound: boolean;
  catalog: Party100ProductItem[];
  activeRound: EventPartyRound | null;
  claimedRounds: Array<{
    id: string;
    productId: string;
    roundNumber: number;
    specialPrice: number;
    orderId: string | null;
    createdAt: string;
  }>;
}

export async function getEventPartyStatus(id: string): Promise<EventPartyStatus | null> {
  try {
    const res = await client.get(`/events/${id}/party/status`, { timeout: 5000 });
    return res?.data || null;
  } catch {
    return null;
  }
}

export async function startEventPartyRound(id: string, productId: string): Promise<EventPartyStatus> {
  const res = await client.post(`/events/${id}/party/start`, { productId }, { timeout: 6000 });
  return res?.data || res;
}

export async function verifyEventPartyAd(id: string): Promise<EventPartyStatus> {
  const res = await client.post(`/events/${id}/party/ad-step`, {}, { timeout: 6000 });
  return res?.data || res;
}

export async function claimEventPartyOrder(
  id: string,
  body?: { recipientName?: string; recipientPhone?: string; shippingAddress?: string },
) {
  const res = await client.post(`/events/${id}/party/claim-order`, body || {}, { timeout: 6000 });
  return res?.data || res;
}

export interface RafflePrizeConfig {
  rankLabel: string;
  prizeName: string;
  prizeType: 'GIFTISHOW' | 'POINT' | 'PRODUCT';
  winnerCount: number;
  goodsCode?: string;
  honeyAmount?: number;
}

export interface RaffleWinnerItem {
  id: string;
  roundNo: number;
  maskedNickname: string;
  rankLabel: string;
  prizeName: string;
  prizeType: string;
  couponStatus: string;
  drawnAt: string;
}

export interface RaffleReviewItem {
  id: string;
  winnerId: string;
  rating: number;
  content: string;
  imageUrl?: string | null;
  maskedNickname: string;
  rankLabel: string;
  prizeName: string;
  createdAt: string;
}

export interface EventRaffleStatus {
  campaignId: string;
  roundNo: number;
  isDrawn: boolean;
  drawAt: string;
  remainingSeconds: number;
  dailyMaxCapsules: number;
  dailyOpenCount: number;
  remainingCapsulesToday: number;
  minBonusHoney: number;
  maxBonusHoney: number;
  showTotalTickets: boolean;
  entryConditions: string[];
  prizes: RafflePrizeConfig[];
  autoNotifyWinner: boolean;
  autoSendReward: boolean;
  reviewBonusHoney: number;
  totalTickets: number;
  participantCount: number;
  myTickets: number;
  estimatedWinRatePct: number;
  winners: RaffleWinnerItem[];
  reviews: RaffleReviewItem[];
  pendingReviewWin: {
    winnerId: string;
    roundNo: number;
    rankLabel: string;
    prizeName: string;
    drawnAt: string;
  } | null;
}

export async function getEventRaffleStatus(id: string): Promise<EventRaffleStatus | null> {
  try {
    const res = await client.get(`/events/${id}/raffle/status`, { timeout: 5000 });
    return res?.data || null;
  } catch {
    return null;
  }
}

export async function openEventRaffleCapsule(id: string) {
  const res = await client.post(`/events/${id}/raffle/open-capsule`, {}, { timeout: 6000 });
  return res?.data || res;
}

export async function createEventRaffleReview(
  id: string,
  body: { rating?: number; content: string; imageUrl?: string },
) {
  const res = await client.post(`/events/${id}/raffle/reviews`, body, { timeout: 6000 });
  return res?.data || res;
}


