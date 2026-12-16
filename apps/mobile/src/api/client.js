// src/api/client.js
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL, REQUEST_TIMEOUT_MS, STORAGE_TOKEN_KEY, USE_DUMMY_AUTH } from '../config/env';
import { applyRouteMapToAxiosConfig } from './routeMap';
import { normalizeAxiosResponse, normalizeAxiosError } from './normalize';

const client = axios.create({
  baseURL: API_BASE_URL,
  timeout: REQUEST_TIMEOUT_MS,
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
});

let currentToken = null;

export const DUMMY_CHATS = [
  {
    id: 'chat-mock-1',
    counterpart: {
      id: 'acc-jisoo',
      displayName: '이지수',
      handle: 'jisoo_daily',
      avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200',
    },
    lastMessageAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
    lastMessage: '오늘 날씨 정말 좋네요! 주말에 뭐하세요? 😊',
    unreadCount: 2,
    entryFee: 0,
  },
  {
    id: 'chat-mock-2',
    counterpart: {
      id: 'acc-minwoo',
      displayName: '김민우',
      handle: 'minwoo_music',
      avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200',
    },
    lastMessageAt: new Date(Date.now() - 36 * 60 * 1000).toISOString(),
    lastMessage: '방금 라이브 방송 잘 보셨나요? 감사해요!',
    unreadCount: 0,
    entryFee: 0,
  },
  {
    id: 'chat-mock-3',
    counterpart: {
      id: 'acc-seoyeon',
      displayName: '박서연',
      handle: 'seoyeon_art',
      avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200',
    },
    lastMessageAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
    lastMessage: '추천해주신 카페 다녀왔어요! 분위기 최고예요 ☕',
    unreadCount: 0,
    entryFee: 0,
  },
];

export const DUMMY_MESSAGES_STORE = {
  'chat-mock-1': [
    {
      id: 'msg-1',
      chatId: 'chat-mock-1',
      senderAccountId: 'acc-jisoo',
      content: '안녕하세요! 모꼬에서 프로필 보고 인사드려요 👋',
      createdAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
      type: 'text',
    },
    {
      id: 'msg-2',
      chatId: 'chat-mock-1',
      senderAccountId: 'dummy-user',
      content: '반가워요 지수님! 저도 음악이랑 사진 촬영 좋아해요 ✨',
      createdAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
      type: 'text',
    },
    {
      id: 'msg-3',
      chatId: 'chat-mock-1',
      senderAccountId: 'acc-jisoo',
      content: '오늘 날씨 정말 좋네요! 주말에 뭐하세요? 😊',
      createdAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
      type: 'text',
    },
  ],
  'chat-mock-2': [
    {
      id: 'msg-201',
      chatId: 'chat-mock-2',
      senderAccountId: 'acc-minwoo',
      content: '방금 라이브 방송 잘 보셨나요? 감사해요!',
      createdAt: new Date(Date.now() - 36 * 60 * 1000).toISOString(),
      type: 'text',
    },
  ],
  'chat-mock-3': [
    {
      id: 'msg-301',
      chatId: 'chat-mock-3',
      senderAccountId: 'acc-seoyeon',
      content: '추천해주신 카페 다녀왔어요! 분위기 최고예요 ☕',
      createdAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
      type: 'text',
    },
  ],
};

export const DUMMY_LIVE_ROOMS = [
  {
    id: 'live-room-1',
    title: '지수와 함께하는 소소한 힐링 토크 🌸',
    category: 'talk',
    entryFee: 0,
    viewerCount: 42,
    totalLikes: 128,
    status: 'active',
    host: {
      id: 'acc-jisoo',
      name: '이지수',
      handle: 'jisoo_daily',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200',
      region: '서울 강남구',
    },
  },
  {
    id: 'live-room-2',
    title: '민우의 어쿠스틱 기타 & 보컬 라이브 🎸',
    category: 'music',
    entryFee: 20,
    viewerCount: 88,
    totalLikes: 340,
    status: 'active',
    host: {
      id: 'acc-minwoo',
      name: '김민우',
      handle: 'minwoo_music',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200',
      region: '서울 마포구',
    },
  },
  {
    id: 'live-room-3',
    title: '퇴근길 일상 수다방 ☕ 저녁 뭐 드시나요?',
    category: 'daily',
    entryFee: 0,
    viewerCount: 19,
    totalLikes: 55,
    status: 'active',
    host: {
      id: 'acc-seoyeon',
      name: '박서연',
      handle: 'seoyeon_art',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200',
      region: '경기 성남시',
    },
  },
  {
    id: 'live-room-4',
    title: '🔥 [모꼬마켓 특가] 무선 키보드 실물 리뷰 & 소통',
    category: 'shopping',
    hasCommerce: true,
    entryFee: 0,
    viewerCount: 65,
    totalLikes: 210,
    status: 'active',
    host: {
      id: 'acc-jimin',
      name: '이지민',
      handle: 'jimin_market',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200',
      region: '서울 강남구',
    },
  },
];

export const DUMMY_LIVE_MESSAGES_STORE = {
  'live-room-1': [
    { id: 'lmsg-1', senderName: '민재', content: '지수님 안녕하세요! 오늘 방송 화질 진짜 좋네요', type: 'chat', createdAt: new Date(Date.now() - 30000).toISOString() },
    { id: 'lmsg-2', senderName: '유진', content: '목소리 너무 감미로워요 💕', type: 'chat', createdAt: new Date(Date.now() - 15000).toISOString() },
    { id: 'lmsg-3', senderName: '호진', content: '❤️ 하트를 보냈습니다!', type: 'like', createdAt: new Date(Date.now() - 5000).toISOString() },
  ],
  'live-room-2': [
    { id: 'lmsg-21', senderName: '수빈', content: '기타 소리 너무 힐링돼요 🎸', type: 'chat', createdAt: new Date(Date.now() - 20000).toISOString() },
  ],
  'live-room-3': [
    { id: 'lmsg-31', senderName: '지훈', content: '오늘도 고생 많으셨어요!', type: 'chat', createdAt: new Date(Date.now() - 10000).toISOString() },
  ],
};

export const DUMMY_TOPICS = [
  { id: 'topic_daily', name: '일상 / 수다 ☕', postsCount: 14 },
  { id: 'topic_friend', name: '동네 친구 찾기 🤝', postsCount: 9 },
  { id: 'topic_hobby', name: '취미 / 운동 🎨', postsCount: 8 },
  { id: 'topic_hot', name: '인기 이야기 🔥', postsCount: 12 },
];

export const DUMMY_POSTS = [
  {
    id: 'post-1',
    topicId: 'topic_daily',
    topicName: '일상 / 수다 ☕',
    content: '오늘 날씨가 너무 좋아서 한강공원 산책 나왔어요 🌿 산책이나 피크닉 좋아하시는 동네 친구 계신가요?',
    createdAt: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
    commentsCount: 2,
    likesCount: 15,
    author: {
      id: 'acc-jisoo',
      targetAccountId: 'acc-jisoo',
      name: '이지수',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200',
      region: '서울 강남구',
      headline: '음악과 사진을 사랑하는 일상러',
    },
  },
  {
    id: 'post-2',
    topicId: 'topic_hobby',
    topicName: '취미 / 운동 🎨',
    content: '주말에 어쿠스틱 기타 소모임이나 가벼운 음악 세션 함께하실 분 구해요! 초보자분들도 환영합니다 🎸',
    createdAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
    commentsCount: 1,
    likesCount: 28,
    author: {
      id: 'acc-minwoo',
      targetAccountId: 'acc-minwoo',
      name: '김민우',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200',
      region: '서울 마포구',
      headline: '기타 연주와 음악 라이브 방송 중',
    },
  },
  {
    id: 'post-3',
    topicId: 'topic_friend',
    topicName: '동네 친구 찾기 🤝',
    content: '퇴근하고 가볍게 커피 한잔하면서 이야기 나눌 동네 친구 만들고 싶어요 ☕ 판교/분당 쪽 환영해요!',
    createdAt: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
    commentsCount: 0,
    likesCount: 34,
    author: {
      id: 'acc-seoyeon',
      targetAccountId: 'acc-seoyeon',
      name: '박서연',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200',
      region: '경기 성남시',
      headline: '디자인과 전시회 관람이 취미예요',
    },
  },
];

export const DUMMY_COMMENTS_STORE = {
  'post-1': [
    {
      id: 'cmt-1',
      postId: 'post-1',
      author: {
        id: 'acc-minwoo',
        name: '김민우',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200',
      },
      content: '오늘 한강 바람 시원하고 정말 좋을 것 같아요!',
      createdAt: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
    },
    {
      id: 'cmt-2',
      postId: 'post-1',
      author: {
        id: 'acc-seoyeon',
        name: '박서연',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200',
      },
      content: '저도 조금 이따가 가보려고요 ㅎㅎ',
      createdAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    },
  ],
  'post-2': [
    {
      id: 'cmt-21',
      postId: 'post-2',
      author: {
        id: 'acc-jisoo',
        name: '이지수',
        avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200',
      },
      content: '민우님 방송 때 기타 소리 너무 좋았어요! 모임 응원합니다',
      createdAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    },
  ],
};

export const setAuthToken = (token) => {
  currentToken = token || null;
  if (client?.defaults?.headers?.common) {
    delete client.defaults.headers.common.Authorization;
  }
};

const unauthJsonConfig = (overrides = {}) => {
  const baseTransform = (payload, headers) => {
    if (headers && 'Authorization' in headers) delete headers.Authorization;
    return typeof payload === 'string' ? payload : JSON.stringify(payload);
  };

  const extraTransforms = overrides.transformRequest
    ? Array.isArray(overrides.transformRequest)
      ? overrides.transformRequest
      : [overrides.transformRequest]
    : [];

  return {
    __unauth: true,
    ...overrides,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(overrides.headers || {}),
    },
    transformRequest: [baseTransform, ...extraTransforms],
  };
};

const unauthConfig = (overrides = {}) => ({
  __unauth: true,
  ...overrides,
  headers: {
    Accept: 'application/json',
    ...(overrides.headers || {}),
  },
});

export const getStoredToken = async () => {
  try { return await AsyncStorage.getItem(STORAGE_TOKEN_KEY); }
  catch (e) { console.error('Failed to get stored token:', e); return null; }
};

export const saveToken = async (token) => {
  try { await AsyncStorage.setItem(STORAGE_TOKEN_KEY, token); setAuthToken(token); }
  catch (e) { console.error('Failed to save token:', e); throw e; }
};

export const clearToken = async () => {
  try { await AsyncStorage.removeItem(STORAGE_TOKEN_KEY); setAuthToken(null); }
  catch (e) { console.error('Failed to clear token:', e); }
};

export const STORAGE_USER_KEY = 'tokfriends_cached_user';

export const getStoredUser = async () => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    console.error('Failed to get stored user cache:', e);
    return null;
  }
};

export const saveStoredUser = async (user) => {
  try {
    if (user) {
      await AsyncStorage.setItem(STORAGE_USER_KEY, JSON.stringify(user));
    } else {
      await AsyncStorage.removeItem(STORAGE_USER_KEY);
    }
  } catch (e) {
    console.error('Failed to save stored user cache:', e);
  }
};

export const clearStoredUser = async () => {
  try {
    await AsyncStorage.removeItem(STORAGE_USER_KEY);
  } catch (e) {
    console.error('Failed to clear stored user cache:', e);
  }
};

client.interceptors.request.use(
  async (config) => {
    if (!currentToken) {
      const storedToken = await getStoredToken();
      if (storedToken) setAuthToken(storedToken);
    }

    // ★ 경로 자동 매핑
    let workingConfig = applyRouteMapToAxiosConfig(config);

    const headers = workingConfig.headers || (workingConfig.headers = {});
    if (workingConfig.__unauth === true) {
      delete headers.Authorization;
      if (headers.common) delete headers.common.Authorization;
      if (headers.post) delete headers.post.Authorization;
    } else if (currentToken && !headers.Authorization) {
      headers.Authorization = `Bearer ${currentToken}`;
    }

    return workingConfig;
  },
  (error) => Promise.reject(error)
);

// ★ 응답 인터셉터: 모든 성공 응답을 표준 포맷으로 노멀라이즈
client.interceptors.response.use(
  (res) => normalizeAxiosResponse(res),
  async (error) => {
    if (error?.response?.status === 401) await clearToken();
    // 에러도 표준 포맷 메시지로 변환
    throw normalizeAxiosError(error);
  }
);

const normalizeError = (err) => {
  // 이미 normalizeAxiosError를 쓰지만, 기존 apiClient 내부에서 호출하는 경우 호환 유지
  const e = new Error(err?.message || '요청 처리 중 오류가 발생했습니다.');
  e.status = err?.status || err?.response?.status;
  return e;
};

// 순차 시도 유틸 (기존 로직 보존)
async function tryPostJsonSequential(paths, body) {
  let lastErr;
  for (const p of paths) {
    try {
      const { data } = await client.post(p, body, { headers: { 'Content-Type': 'application/json' } });
      return data;
    } catch (e) {
      const s = e?.status || e?.response?.status;
      if (s === 404 || s === 405) { lastErr = e; continue; }
      throw normalizeError(e);
    }
  }
  throw normalizeError(lastErr || new Error('모든 JSON 엔드포인트 시도 실패'));
}

async function tryPostFormSequential(paths, body) {
  const form = new URLSearchParams();
  Object.entries(body).forEach(([k, v]) => {
    if (v !== undefined && v !== null) form.append(k, String(v));
  });
  let lastErr;
  for (const p of paths) {
    try {
      const { data } = await client.post(p, form, { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
      return data;
    } catch (e) {
      const s = e?.status || e?.response?.status;
      if (s === 404 || s === 405) { lastErr = e; continue; }
      throw normalizeError(e);
    }
  }
  throw normalizeError(lastErr || new Error('모든 FORM 엔드포인트 시도 실패'));
}

export const apiClient = {
  async get(url, config) {
    try { return await client.get(url, config); }
    catch (e) { throw normalizeError(e); }
  },

  async post(url, data, config) {
    try { return await client.post(url, data, config); }
    catch (e) { throw normalizeError(e); }
  },

  async put(url, data, config) {
    try { return await client.put(url, data, config); }
    catch (e) { throw normalizeError(e); }
  },

  async patch(url, data, config) {
    try { return await client.patch(url, data, config); }
    catch (e) { throw normalizeError(e); }
  },

  async delete(url, config) {
    const target = typeof url === 'string' ? url.trim() : '';
    if (!target) {
      throw normalizeError(new Error('삭제할 경로가 필요합니다.'));
    }

    try {
      return await client.delete(target, config);
    } catch (err) {
      if ((err?.status || err?.response?.status) === 410) {
        const goneError = new Error('요청하신 리소스가 더 이상 제공되지 않습니다. 고객센터로 문의해 주세요.');
        goneError.status = 410;
        throw goneError;
      }
      throw normalizeError(err);
    }
  },

  async health() {
    try { const { data } = await client.get('/health', unauthConfig()); return data; }
    catch (e) { throw normalizeError(e); }
  },

  async login(email, password) {
        // Return dummy token when authentication is disabled for local testing
    if (USE_DUMMY_AUTH) {
      return { access_token: 'dummy-token' };
    }

    const payload = {
      email: String(email || '').trim().toLowerCase(),
      password: String(password || ''),
    };

    try {
      const { data } = await client.post('/auth/login/email', payload, unauthJsonConfig());
      return data;
    } catch (err) {
      if ((err?.status || err?.response?.status) === 410) {
        const goneError = new Error('이메일 로그인 기능이 더 이상 지원되지 않습니다. 고객센터로 문의해 주세요.');
        goneError.status = 410;
        throw goneError;
      }
      throw normalizeError(err);
    }
  },

  async testLogin() {
    try {
      const { data } = await client.post('/auth/test-login', {}, unauthConfig());
      return data;
    } catch (err) {
      if (USE_DUMMY_AUTH) {
        return {
          token: 'dummy-token',
          access_token: 'dummy-token',
          user: {
            id: 'dummy-user',
            displayName: '모꼬테스터',
            email: 'test_user@mocco.com',
            activityAccountId: 'dummy-account',
          },
        };
      }
      throw normalizeError(err);
    }
  },

  async loginKakao(accessToken, consents) {
    try {
      const { data } = await client.post('/auth/kakao', { accessToken, ...(consents || {}) }, unauthJsonConfig());
      return data;
    } catch (err) {
      throw normalizeError(err);
    }
  },

  async loginNaver(accessToken, consents) {
    try {
      const { data } = await client.post('/auth/naver', { accessToken, ...(consents || {}) }, unauthJsonConfig());
      return data;
    } catch (err) {
      throw normalizeError(err);
    }
  },

  async loginGoogle(idToken, accessToken, consents) {
    try {
      const { data } = await client.post('/auth/google', { idToken, accessToken, ...(consents || {}) }, unauthJsonConfig());
      return data;
    } catch (err) {
      throw normalizeError(err);
    }
  },

  async loginApple(tokenPayload, consents) {
    try {
      const payload = typeof tokenPayload === 'string' ? { token: tokenPayload } : tokenPayload;
      const { data } = await client.post('/auth/apple', { ...payload, ...(consents || {}) }, unauthJsonConfig());
      return data;
    } catch (err) {
      throw normalizeError(err);
    }
  },

  async confirmTossPurchase({ paymentKey, orderId, amount, productId }) {
    const { data } = await client.post('/store/purchases/toss/confirm', {
      paymentKey,
      orderId,
      amount,
      productId,
    });
    return data;
  },

  async confirmPortOnePurchase({ impUid, merchantUid, productId }) {
    const { data } = await client.post('/store/purchases/portone/confirm', {
      impUid,
      merchantUid,
      productId,
    });
    return data;
  },

  async signup(userData) {
        // In dummy mode, mimic a successful signup by returning an empty object
    if (USE_DUMMY_AUTH) {
      return {};
    }

    const body = {
      email: String(userData?.email || '').trim().toLowerCase(),
      password: String(userData?.password || ''),
      displayName: String(userData?.displayName || '').trim(),
      gender: userData?.gender || 'other',
      dob: userData?.dob || '2000-01-01',
      region: userData?.region ?? undefined,
      bio: userData?.bio ?? undefined,
      ...(userData?.termsAgreed !== undefined ? { termsAgreed: Boolean(userData.termsAgreed) } : {}),
      ...(userData?.privacyAgreed !== undefined ? { privacyAgreed: Boolean(userData.privacyAgreed) } : {}),
      ...(userData?.locationAgreed !== undefined ? { locationAgreed: Boolean(userData.locationAgreed) } : {}),
      ...(userData?.marketingAgreed !== undefined ? { marketingAgreed: Boolean(userData.marketingAgreed) } : {}),
    };

    try {
      const { data } = await client.post('/auth/signup/email', body, unauthJsonConfig());
      return data;
    } catch (err) {
      if ((err?.status || err?.response?.status) === 410) {
        const goneError = new Error('회원가입이 더 이상 지원되지 않습니다. 고객센터로 문의해 주세요.');
        goneError.status = 410;
        throw goneError;
      }
      throw normalizeError(err);
    }
  },

  async requestPhoneOtp(payload = {}) {
    // 더미 모드: 서버 호출 없이 requestId 반환
    if (USE_DUMMY_AUTH) {
      return { requestId: `dummy-${Date.now()}` };
    }

    const digits = String(payload?.phone || '')
      .replace(/[^0-9]/g, '')
      .replace(/^82/, '0');
    if (!digits) {
      throw normalizeError(new Error('휴대폰 번호를 입력해 주세요.'));
    }

    const body = {
      phone: digits,
      countryCode: payload?.countryCode || 'KR',
    };

    try {
      const { data } = await client.post('/auth/otp/request', body, unauthJsonConfig());
      return data;
    } catch (err) {
      if ((err?.status || err?.response?.status) === 410) {
        const goneError = new Error('휴대폰 인증번호 요청이 더 이상 지원되지 않습니다. 고객센터로 문의해 주세요.');
        goneError.status = 410;
        throw goneError;
      }
      throw normalizeError(err);
    }
  },

  async verifyPhoneOtp(payload = {}) {
    // 더미 모드: 즉시 토큰 반환
    if (USE_DUMMY_AUTH) {
      return { token: 'dummy-token' };
    }

    const digits = String(payload?.phone || '')
      .replace(/[^0-9]/g, '')
      .replace(/^82/, '0');
    const code = String(payload?.code || '').replace(/\D/g, '');
    if (!digits || code.length < 4) {
      throw normalizeError(new Error('휴대폰 번호와 인증번호를 확인해 주세요.'));
    }

    const body = {
      phone: digits,
      code,
      requestId: payload?.requestId || payload?.verificationId || undefined,
    };

    try {
      const { data } = await client.post('/auth/otp/verify', body, unauthJsonConfig());
      return data;
    } catch (err) {
      if ((err?.status || err?.response?.status) === 410) {
        const goneError = new Error('휴대폰 인증번호 확인이 더 이상 지원되지 않습니다. 고객센터로 문의해 주세요.');
        goneError.status = 410;
        throw goneError;
      }
      throw normalizeError(err);
    }
  },

  async completePhoneSignup(payload = {}) {
    // null/undefined 필드를 제외하고 전송할 객체를 만듭니다.
    const rawRegion = payload?.region ?? '';
    const body = {
      phone: String(payload?.phone || '').replace(/[^0-9]/g, ''),
      verificationId: payload?.verificationId,
      nickname: String(payload?.nickname || '').trim(),
      birthYear: payload?.birthYear,
      gender: payload?.gender || 'other',
      ...(rawRegion ? { region: String(rawRegion).trim() } : {}),
      ...(payload?.headline ? { headline: String(payload.headline).trim() } : {}),
      ...(payload?.bio ? { bio: String(payload.bio).trim() } : {}),
      ...(Array.isArray(payload?.interests) ? { interests: payload.interests } : {}),
      ...(payload?.avatarUri ? { avatarUri: String(payload.avatarUri).trim() } : {}),
    };

    // 필수 입력값이 모두 채워졌는지 검증
    if (!body.nickname || !body.birthYear || !body.headline || !body.bio) {
      throw normalizeError(new Error('필수 가입 정보를 모두 입력해 주세요.'));
    }

    // 더미 모드에서는 서버를 호출하지 않고 즉시 성공 처리
    if (USE_DUMMY_AUTH) {
      return {
        token: 'dummy-token',
        user: {
          id: 'dummy-user',
          phone: body.phone,
          nickname: body.nickname,
          birthYear: body.birthYear,
          gender: body.gender,
          region: body.region || null,
          headline: body.headline,
          bio: body.bio,
        },
        needsProfile: false,
      };
    }

    // 실제 API 호출 전에 인증 정보가 있는지 확인
    if (!body.phone || !body.verificationId) {
      throw normalizeError(new Error('인증 정보가 누락되었습니다.'));
    }

    try {
      const { data } = await client.post(
        '/auth/phone/complete-profile',
        body,
        unauthJsonConfig()
      );
      return data;
    } catch (err) {
      if ((err?.status || err?.response?.status) === 410) {
        const goneError = new Error('휴대폰 기반 가입 절차가 더 이상 지원되지 않습니다. 고객센터로 문의해 주세요.');
        goneError.status = 410;
        throw goneError;
      }
      throw normalizeError(err);
    }
  },

  async getLegalDocument(slug) {
    const key = String(slug || '').replace(/[^0-9a-zA-Z-_]/g, '').toLowerCase();
    if (!key) {
      throw normalizeError(new Error('문서 식별자가 필요합니다.'));
    }
    const candidates = [
      `/legal-documents/${key}`,
    ];
    let lastErr;
    for (const path of candidates) {
      try {
        const { data } = await client.get(path);
        return data;
      } catch (err) {
        const status = err?.status || err?.response?.status;
        if (status === 404 || status === 405) {
          lastErr = err;
          continue;
        }
        throw normalizeError(err);
      }
    }
    throw normalizeError(lastErr || new Error('약관 문서를 찾을 수 없습니다.'));
  },

  async ensureDirectRoom({ targetUserId, targetAccountId } = {}) {
    const normalizedUserId =
      typeof targetUserId === 'string' ? targetUserId.trim() : '';
    const normalizedAccountId =
      typeof targetAccountId === 'string' ? targetAccountId.trim() : '';
    if (Boolean(normalizedUserId) === Boolean(normalizedAccountId)) {
      throw normalizeError(new Error('대화 상대 식별자가 올바르지 않습니다.'));
    }
    const body = normalizedUserId
      ? { targetUserId: normalizedUserId }
      : { targetAccountId: normalizedAccountId };

    const targetKey = normalizedAccountId || normalizedUserId;
    const dummyRoom = {
      id: `chat-direct-${targetKey}`,
      room: {
        id: `chat-direct-${targetKey}`,
        counterpart: {
          id: targetKey,
          displayName: '대화 상대',
        },
      },
    };

    if (USE_DUMMY_AUTH) {
      return dummyRoom;
    }

    try {
      const { data } = await client.post('/chats/direct', body);
      if (data?.data?.room) return data.data.room;
      if (data?.room) return data.room;
      return data?.data ?? data;
    } catch (err) {
      if (USE_DUMMY_AUTH || err?.status === 401 || err?.response?.status === 401 || !currentToken) {
        return dummyRoom;
      }
      const status = err?.status || err?.response?.status;
      if (status === 410) {
        const goneError = new Error('1:1 대화 생성이 더 이상 지원되지 않습니다. 고객센터로 문의해 주세요.');
        goneError.status = 410;
        throw goneError;
      }
      throw normalizeError(err);
    }
  },

  async getActionPointPolicy() {
    const defaultPolicy = {
      chatRoomCreate: { enabled: false, amount: 0 },
      chatRoomJoin: { enabled: false, amount: 0 },
      directMessageRequest: { enabled: false, amount: 0 },
      liveRoomCreate: { enabled: false, amount: 0 },
      liveRoomJoin: { enabled: false, amount: 0 },
    };

    if (USE_DUMMY_AUTH) {
      return defaultPolicy;
    }

    try {
      const { data } = await client.get('/store/action-points');
      if (data) {
        return {
          chatRoomCreate: {
            enabled: Boolean(data.chatRoomCreate?.enabled),
            amount: Number(data.chatRoomCreate?.amount) || 0,
          },
          chatRoomJoin: {
            enabled: Boolean(data.chatRoomJoin?.enabled),
            amount: Number(data.chatRoomJoin?.amount) || 0,
          },
          directMessageRequest: {
            enabled: Boolean(data.directMessageRequest?.enabled),
            amount: Number(data.directMessageRequest?.amount) || 0,
          },
          liveRoomCreate: {
            enabled: Boolean(data.liveRoomCreate?.enabled),
            amount: Number(data.liveRoomCreate?.amount) || 0,
          },
          liveRoomJoin: {
            enabled: Boolean(data.liveRoomJoin?.enabled),
            amount: Number(data.liveRoomJoin?.amount) || 0,
          },
        };
      }
    } catch {
      // fallback to default
    }
    return defaultPolicy;
  },

  async getPointProducts() {
    // In dummy mode, return a static set of products without network calls
    if (USE_DUMMY_AUTH) {
      return [
        { id: 'points_100', productId: 'com.company.points.100', label: '100 꿀떡', points: 100, price: 1100, priceText: '₩1,100' },
        { id: 'points_300', productId: 'com.company.points.300', label: '300 꿀떡', points: 300, price: 3300, priceText: '₩3,300' },
        { id: 'points_500', productId: 'com.company.points.500', label: '500 꿀떡', points: 500, price: 5500, priceText: '₩5,500' },
        { id: 'points_1000', productId: 'com.company.points.1000', label: '1,000 꿀떡', points: 1000, price: 11000, priceText: '₩11,000', recommended: true },
        { id: 'points_3000', productId: 'com.company.points.3000', label: '3,000 꿀떡', points: 3000, price: 33000, priceText: '₩33,000' },
        { id: 'points_5000', productId: 'com.company.points.5000', label: '5,000 꿀떡', points: 5000, price: 55000, priceText: '₩55,000' },
      ];
    }

    const endpoints = [
      '/store/point-products',
    ];
    let lastErr;
    for (const path of endpoints) {
      try {
        const { data } = await client.get(path);
        if (Array.isArray(data?.data?.items)) return data.data.items;
        if (Array.isArray(data?.items)) return data.items;
        if (Array.isArray(data?.data)) return data.data;
        if (Array.isArray(data)) return data;
      } catch (err) {
        const status = err?.status || err?.response?.status;
        if (status === 404 || status === 405) {
          lastErr = err;
          continue;
        }
        throw normalizeError(err);
      }
    }
    if (lastErr) throw normalizeError(lastErr);
    return [];
  },

  async confirmPurchase(payload = {}) {
        // In dummy mode, immediately resolve purchase without contacting the server
    if (USE_DUMMY_AUTH) {
      return { success: true, message: 'Dummy purchase confirmed', data: { purchased: true } };
    }

    const body = {
      productId: payload?.productId,
      transactionId: payload?.transactionId,
      receipt: payload?.receipt,
      platform: payload?.platform,
      points: payload?.points || payload?.pointsAmount,
      amount: payload?.amount,
      userId: payload?.userId,
      userNickname: payload?.userNickname,
    };
    const endpoints = [
      '/store/purchases/confirm',
      '/store/purchase',
      '/store/confirm-purchase',
    ];
    let lastErr;
    for (const path of endpoints) {
      try {
        const { data } = await client.post(path, body);
        return data?.data ?? data;
      } catch (err) {
        const status = err?.status || err?.response?.status;
        if (status === 404 || status === 405) {
          lastErr = err;
          continue;
        }
        throw normalizeError(err);
      }
    }
    throw normalizeError(lastErr || new Error('구매 확인에 실패했습니다.'));
  },

  async getRewardsStatus() {
    if (USE_DUMMY_AUTH) {
      return {
        attendance: { checkedInToday: false, rewardPoints: 5 },
        adReward: { todayWatchCount: 0, dailyLimit: 5, rewardPoints: 10, canWatch: true },
        referral: { referralCode: 'DUMMY1', rewardPoints: 50 },
        balance: 100,
      };
    }
    try {
      const { data } = await client.get('/store/rewards/status');
      return data?.data ?? data;
    } catch (e) {
      throw normalizeError(e);
    }
  },

  async claimAttendanceReward() {
    if (USE_DUMMY_AUTH) {
      return { success: true, balance: 105, creditedPoints: 5, message: '출석체크 완료! 5P가 적립되었습니다.' };
    }
    try {
      const { data } = await client.post('/store/rewards/attendance');
      return data?.data ?? data;
    } catch (e) {
      throw normalizeError(e);
    }
  },

  async claimAdReward() {
    if (USE_DUMMY_AUTH) {
      return { success: true, balance: 110, creditedPoints: 10, todayWatchCount: 1, dailyLimit: 5, message: '광고 시청 완료! 10P가 적립되었습니다.' };
    }
    try {
      const { data } = await client.post('/store/rewards/ad-watch');
      return data?.data ?? data;
    } catch (e) {
      throw normalizeError(e);
    }
  },

  async getPurchaseHistory() {
    if (USE_DUMMY_AUTH) {
      return [];
    }
    try {
      const { data } = await client.get('/store/purchases/history');
      return data?.items ?? data?.data ?? data ?? [];
    } catch {
      return [];
    }
  },

  async getMe() {
        // When dummy auth is enabled, return a fake user profile
    if (USE_DUMMY_AUTH) {
      return {
        id: 'dummy-user',
        activityAccountId: 'dummy-user',
        email: 'test@example.com',
        displayName: '테스트 사용자',
      };
    }

    try { const { data } = await client.get('/users/me'); return data?.data ?? data; }
    catch (e) { throw normalizeError(e); }
  },

  async deleteAccount() {
    if (USE_DUMMY_AUTH) {
      return { ok: true, message: '회원 탈퇴 완료' };
    }
    try {
      const { data } = await client.delete('/users/me');
      return data?.data ?? data;
    } catch (e) {
      throw normalizeError(e);
    }
  },

  async getUser(userId) {
    try { const { data } = await client.get(`/users/${userId}`); return data?.data ?? data; }
    catch (e) { throw normalizeError(e); }
  },

  async getUserById(userId) {
    return this.getUser(userId);
  },

  async getUserPhotos(userId) {
    if (!userId) return [];
    if (USE_DUMMY_AUTH) return [];
    try {
      const { data } = await client.get(`/users/${encodeURIComponent(String(userId).trim())}/photos`);
      return data?.data ?? data ?? [];
    } catch (e) {
      throw normalizeError(e);
    }
  },

  async updateMyProfile(payload = {}) {
    try {
      const { data } = await client.patch('/users/me', payload);
      return data?.data ?? data;
    } catch (e) {
      throw normalizeError(e);
    }
  },

  async updateNotificationSettings(payload = {}) {
    if (USE_DUMMY_AUTH) {
      return { ok: true, ...payload };
    }
    try {
      const { data } = await client.patch('/users/me/notifications', payload);
      return data?.data ?? data;
    } catch (e) {
      throw normalizeError(e);
    }
  },

  async addUserPhoto(url, isPrimary = false) {
    if (!url) throw normalizeError(new Error('사진 URL이 필요합니다.'));
    if (USE_DUMMY_AUTH) {
      return { id: `photo-${Date.now()}`, url, imageUrl: url, isPrimary };
    }
    try {
      const { data } = await client.post('/users/me/photos', { url, imageUrl: url, isPrimary });
      return data?.data ?? data;
    } catch (e) {
      throw normalizeError(e);
    }
  },

  async setPrimaryUserPhoto(photoId) {
    if (!photoId) throw normalizeError(new Error('사진 ID가 필요합니다.'));
    if (USE_DUMMY_AUTH) return { success: true };
    try {
      const { data } = await client.patch(`/users/me/photos/${encodeURIComponent(String(photoId).trim())}/primary`);
      return data?.data ?? data;
    } catch (e) {
      throw normalizeError(e);
    }
  },

  async deleteUserPhoto(photoId) {
    if (!photoId) throw normalizeError(new Error('사진 ID가 필요합니다.'));
    if (USE_DUMMY_AUTH) return { success: true };
    try {
      const { data } = await client.delete(`/users/me/photos/${encodeURIComponent(String(photoId).trim())}`);
      return data?.data ?? data;
    } catch (e) {
      throw normalizeError(e);
    }
  },

  async getCallRate(hostUserId) {
    if (!hostUserId) throw normalizeError(new Error('호스트 ID가 필요합니다.'));
    try {
      const { data } = await client.get(`/calls/rate/${encodeURIComponent(String(hostUserId).trim())}`);
      return data?.data ?? data;
    } catch (e) {
      throw normalizeError(e);
    }
  },

  async startCall({ hostUserId, channelName }) {
    if (!hostUserId) throw normalizeError(new Error('통화 상대방 ID가 필요합니다.'));
    try {
      const { data } = await client.post('/calls/start', {
        hostUserId: String(hostUserId).trim(),
        channelName: channelName ? String(channelName).trim() : undefined,
      });
      return data?.data ?? data;
    } catch (e) {
      throw normalizeError(e);
    }
  },

  async endCall(sessionId) {
    if (!sessionId) throw normalizeError(new Error('통화 세션 ID가 필요합니다.'));
    try {
      const { data } = await client.post(`/calls/${encodeURIComponent(String(sessionId).trim())}/end`);
      return data?.data ?? data;
    } catch (e) {
      throw normalizeError(e);
    }
  },

  async updateUser(userId, payload = {}) {
    if (!userId) {
      throw normalizeError(new Error('사용자 ID가 필요합니다.'));
    }
    if (USE_DUMMY_AUTH) {
      return { ok: true, data: { id: userId, ...payload } };
    }
    try {
      const { data } = await client.patch(`/users/${userId}`, payload);
      return data?.data ?? data;
    } catch (e) {
      throw normalizeError(e);
    }
  },

  async checkNickname(nickname) {
    const trimmed = String(nickname ?? '').trim();
    if (!trimmed) {
      return { available: false, reason: '닉네임을 입력해 주세요.' };
    }
    if (USE_DUMMY_AUTH) {
      return { available: true, message: '사용 가능한 닉네임입니다.' };
    }
    try {
      const { data } = await client.get('/users/check-nickname', {
        params: { nickname: trimmed },
      });
      return data?.data ?? data;
    } catch (e) {
      throw normalizeError(e);
    }
  },

  async getDiscover(params = {}) {
    try {
      const { data } = await client.get('/discover', { params });
      return data?.data ?? data;
    } catch (e) {
      throw normalizeError(e);
    }
  },

  async getMatchQuickFilters() {
    const DEFAULT_FILTERS = [
      { id: 'T1', label: '지금 접속중', segment: '접속중', description: '최근 5분 내 접속한 실시간 활성 회원', enabled: true, icon: '🔥' },
      { id: 'T2', label: '가까운 동네', segment: '가까운 거리', description: '내 반경 5km 이내 가까운 이웃 친구', enabled: true, icon: '📍' },
      { id: 'T3', label: '20대 또래', segment: '연령대', description: '20~29세 공감대 높은 또래 친구', enabled: true, icon: '🎂' },
      { id: 'T4', label: '취미·운동', segment: '의도', description: '헬스, 러닝, 등산 관심사 회원', enabled: true, icon: '🏃' },
      { id: 'T5', label: '가벼운 커피', segment: '의도', description: '카페 투어 및 편안한 동네 수다', enabled: true, icon: '☕' },
    ];
    try {
      const { data } = await client.get('/matches/quick-filters');
      const list = data?.data ?? data?.items ?? data;
      if (Array.isArray(list) && list.length > 0) {
        return list;
      }
      return DEFAULT_FILTERS;
    } catch (e) {
      return DEFAULT_FILTERS;
    }
  },

  async getFaqs() {
    const DEFAULT_FAQS = [
      {
        id: 'faq-001',
        category: '환불/결제',
        question: '결제한 모꼬 꿀떡은 어떻게 환불받을 수 있나요?',
        answer: '충전 후 한 번도 사용하지 않은 모꼬 꿀떡은 결제일로부터 7일 이내에 [정산 & 환불] 고객센터를 통해 전액 환불 접수가 가능합니다. 단, 일부라도 후원이나 통화에 사용된 패키지는 전자상거래법에 따라 환불이 제한될 수 있습니다.',
      },
      {
        id: 'faq-002',
        category: '호스트정산',
        question: '크리에이터 출금 환전 시 실수령액과 원천징수세(3.3%)는 어떻게 계산되나요?',
        answer: '호스트 등급별 차등 환전 단가(루키 60원, 베스트 70원, 파트너 80원)에 보유 꿀떡을 곱하여 총 정산액을 산출합니다. 사업소득세 3% 및 지방소득세 0.3% 총 3.3%를 원천징수한 뒤 등록하신 실명 본인 계좌로 실수령액이 안전하게 입금됩니다.',
      },
      {
        id: 'faq-003',
        category: '안전/신고',
        question: '불쾌한 언행이나 비매너 회원을 마주쳤을 때 어떻게 조치해야 하나요?',
        answer: '화면 우측 상단의 [🚨 즉시 신고] 버튼을 누르시면 실시간 채증 스냅샷과 로그가 보안 팀장 AI에게 전달되어 30초 내로 강제 종료되고 악성 유저는 이용 제재 조치됩니다.',
      },
      {
        id: 'faq-004',
        category: '채팅/라이브',
        question: '3D 선물 이펙트가 방송 화면에 보이지 않아요.',
        answer: '3D 알파 비디오 MP4 선물은 스마트폰 기기의 하드웨어 가속 설정을 필요로 합니다. 최신 앱 버전으로 업데이트를 권장합니다.',
      },
    ];
    try {
      const { data } = await client.get('/community/faqs');
      const list = data?.data ?? data?.items ?? data?.faqs ?? data;
      if (Array.isArray(list) && list.length > 0) return list;
      return DEFAULT_FAQS;
    } catch {
      return DEFAULT_FAQS;
    }
  },

  async submitSupportTicket(payload = {}) {
    try {
      const { data } = await client.post('/community/support-tickets', payload);
      return data?.data ?? data;
    } catch (e) {
      throw normalizeError(e);
    }
  },

  async searchUsers(query = '', params = {}) {
    try {
      const { data } = await client.get('/users/search', {
        params: { q: query, ...params },
      });
      return data?.data ?? data?.items ?? data;
    } catch (e) {
      throw normalizeError(e);
    }
  },

  async getChats() {
    let rawList = [];
    if (USE_DUMMY_AUTH) {
      rawList = [...DUMMY_CHATS];
    } else {
      try {
        const { data } = await client.get('/chats');
        const list = data?.data ?? data;
        rawList = Array.isArray(list) ? list : (USE_DUMMY_AUTH ? [...DUMMY_CHATS] : []);
      } catch (e) {
        if (USE_DUMMY_AUTH || e?.status === 401 || !currentToken) {
          rawList = [...DUMMY_CHATS];
        } else {
          throw normalizeError(e);
        }
      }
    }

    try {
      const raw = await AsyncStorage.getItem('mocco_deleted_chats');
      const deletedIds = raw ? JSON.parse(raw) : [];
      if (Array.isArray(deletedIds) && deletedIds.length > 0) {
        const set = new Set(deletedIds.map(String));
        return rawList.filter((c) => !set.has(String(c?.id)));
      }
    } catch {}

    return rawList;
  },

  async deleteChat(chatId) {
    const idStr = String(chatId);
    try {
      const raw = await AsyncStorage.getItem('mocco_deleted_chats');
      const deletedIds = raw ? JSON.parse(raw) : [];
      if (!deletedIds.includes(idStr)) {
        deletedIds.push(idStr);
        await AsyncStorage.setItem('mocco_deleted_chats', JSON.stringify(deletedIds));
      }
    } catch {}

    const dummyIdx = DUMMY_CHATS.findIndex((c) => String(c?.id) === idStr);
    if (dummyIdx !== -1) {
      DUMMY_CHATS.splice(dummyIdx, 1);
    }
    delete DUMMY_MESSAGES_STORE[idStr];

    try {
      await client.delete(`/chats/${idStr}`).catch(() => null);
    } catch {}
    return { ok: true };
  },

  async createChatRoom({
    title,
    category = '일반',
    entryFee = 0,
    isGroup = false,
    targetUserId,
    targetUserName,
    targetUserAvatar,
    hostUser,
  } = {}) {
    const trimmedTitle = String(title || '').trim();
    if (!trimmedTitle) {
      throw normalizeError(new Error('대화방 제목을 입력해 주세요.'));
    }
    const fee = Math.max(0, Number(entryFee || 0));
    const newChatId = `chat-room-${Date.now()}`;
    const isWaiting = !targetUserId;
    const newChat = {
      id: newChatId,
      title: trimmedTitle,
      category,
      entryFee: fee,
      isGroup: Boolean(isGroup),
      isWaiting,
      creatorId: hostUser?.id || 'me',
      hostId: hostUser?.id || 'me',
      host: {
        id: hostUser?.id || 'me',
        displayName: hostUser?.displayName || hostUser?.nickname || '나',
        avatarUrl: hostUser?.avatarUrl || hostUser?.avatarUri || null,
      },
      counterpart: targetUserId
        ? {
            id: targetUserId,
            displayName: targetUserName || '대화 상대',
            handle: `user_${targetUserId}`,
            avatarUrl: targetUserAvatar || null,
            online: true,
          }
        : {
            id: '',
            displayName: '대화 상대 대기 중',
            handle: 'waiting',
            avatarUrl: null,
            online: false,
          },
      lastMessageAt: new Date().toISOString(),
      lastMessage: isWaiting ? '대화 상대를 기다리는 중입니다 ⏳' : '대화방이 개설되었습니다. 대화를 시작해 보세요!',
      unreadCount: 0,
    };

    DUMMY_CHATS.unshift(newChat);
    DUMMY_MESSAGES_STORE[newChatId] = [
      {
        id: `msg-welcome-${newChatId}`,
        chatId: newChatId,
        senderAccountId: 'system',
        content: `🎉 '${trimmedTitle}' 대화방이 개설되었습니다! (입장료: ${fee > 0 ? `${fee} 꿀떡` : '무료'})`,
        createdAt: new Date().toISOString(),
        type: 'text',
      },
    ];

    if (USE_DUMMY_AUTH) {
      return newChat;
    }

    try {
      const { data } = await client.post('/chats/rooms', {
        title: trimmedTitle,
        category,
        entryFee: fee,
        isGroup,
        targetUserId,
      });
      const created = data?.data ?? data;
      if (created && created.id) {
        return {
          ...newChat,
          ...created,
          entryFee: created?.entryFee !== undefined ? Number(created.entryFee) : fee,
        };
      }
      return newChat;
    } catch (e) {
      if (USE_DUMMY_AUTH || e?.status === 401 || e?.status === 404 || !currentToken) {
        return newChat;
      }
      throw normalizeError(e);
    }
  },

  // 1. 추천 대화방 (Open Waiting Rooms) API
  async getOpenChatRooms() {
    try {
      const { data } = await client.get('/chats/open-rooms');
      const list = data?.items || data?.data || data || [];
      return Array.isArray(list) ? list : [];
    } catch {
      return [
        {
          id: 'open-room-1',
          title: '오늘 저녁 한강 러닝 코스 같이 달려요 🏃',
          category: '운동',
          entryFee: 30,
          hostId: 'u-seed-2',
          hostName: '김도현',
          hostAvatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=300',
          hostAge: 29,
          hostRegion: '서울 강남구',
          hostGender: '남',
          createdAt: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
          matchedCount: 3,
        },
        {
          id: 'open-room-2',
          title: '성수동 빈티지 카페 탐방 & 감성 수다 ☕',
          category: '친목',
          entryFee: 50,
          hostId: 'u-seed-1',
          hostName: '박서연',
          hostAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300',
          hostAge: 26,
          hostRegion: '서울 성동구',
          hostGender: '여',
          createdAt: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
          matchedCount: 5,
        },
        {
          id: 'open-room-3',
          title: '귀여운 댕댕이 사진 공유하고 힐링할 분 🐶',
          category: '반려견',
          entryFee: 0,
          hostId: 'u-seed-5',
          hostName: '한유진',
          hostAvatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=300',
          hostAge: 25,
          hostRegion: '서울 마포구',
          hostGender: '여',
          createdAt: new Date(Date.now() - 1000 * 60 * 60).toISOString(),
          matchedCount: 2,
        },
        {
          id: 'open-room-4',
          title: '주말 테니스 & 배드민턴 랠리 파트너 구해요 🏸',
          category: '취미',
          entryFee: 20,
          hostId: 'u-seed-4',
          hostName: '이지민',
          hostAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=300',
          hostAge: 27,
          hostRegion: '서울 송파구',
          hostGender: '여',
          createdAt: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
          matchedCount: 1,
        },
      ];
    }
  },

  async createOpenChatRoom({ title, category = '친목', entryFee = 0 } = {}) {
    try {
      const { data } = await client.post('/chats/open-rooms', {
        title: String(title).trim(),
        category,
        entryFee: Number(entryFee || 0),
      });
      return data?.room || data?.data || data;
    } catch {
      return {
        id: `open-room-${Date.now()}`,
        title,
        category,
        entryFee,
        hostId: 'me',
        hostName: '나',
        hostAvatar: null,
        createdAt: new Date().toISOString(),
        matchedCount: 0,
      };
    }
  },

  async joinOpenChatRoom(roomId) {
    const { data } = await client.post(`/chats/open-rooms/${encodeURIComponent(String(roomId))}/join`);
    return data;
  },

  // 2. 1:1 대화 신청/수락/거절 (Chat Requests) API
  async getChatRequests() {
    try {
      const { data } = await client.get('/chats/requests');
      const list = data?.items || data?.data || data || [];
      return Array.isArray(list) ? list : [];
    } catch {
      return [
        {
          id: 'req-mock-1',
          senderId: 'u-seed-4',
          senderName: '이지민',
          senderAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=300',
          senderAge: 27,
          senderRegion: '서울 송파구',
          receiverId: 'me',
          message: '안녕하세요! 프로필 사진 보고 취향이 잘 맞을 것 같아 대화 신청드려요 ✨ 주말에 편하게 톡 나눠요!',
          entryFee: 50,
          status: 'PENDING',
          createdAt: new Date(Date.now() - 1000 * 60 * 25).toISOString(),
        },
        {
          id: 'req-mock-2',
          senderId: 'u-seed-6',
          senderName: '강민호',
          senderAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300',
          senderAge: 30,
          senderRegion: '서울 서초구',
          receiverId: 'me',
          message: '동네 러닝 크루나 운동 같이 하실 분 찾고 있어요 🏃 대화 가능하신가요?',
          entryFee: 30,
          status: 'PENDING',
          createdAt: new Date(Date.now() - 1000 * 60 * 80).toISOString(),
        },
      ];
    }
  },

  async sendChatRequest({ targetUserId, message, entryFee = 0 } = {}) {
    const { data } = await client.post('/chats/requests', {
      targetUserId: String(targetUserId).trim(),
      message: String(message || '').trim(),
      entryFee: Number(entryFee || 0),
    });
    return data?.request || data?.data || data;
  },

  async acceptChatRequest(requestId) {
    const { data } = await client.post(`/chats/requests/${encodeURIComponent(String(requestId))}/accept`);
    return data;
  },

  async rejectChatRequest(requestId) {
    const { data } = await client.post(`/chats/requests/${encodeURIComponent(String(requestId))}/reject`);
    return data;
  },

  async getChatMessages(chatId, cursor) {
    const target = String(chatId || '').trim();
    if (!target) {
      throw normalizeError(new Error('대화방 ID가 필요합니다.'));
    }

    if (USE_DUMMY_AUTH) {
      const items = DUMMY_MESSAGES_STORE[target] || [
        {
          id: `msg-welcome-${target}`,
          chatId: target,
          senderAccountId: 'acc-counterpart',
          content: '반가워요! 편하게 대화 나눠보세요 😊',
          createdAt: new Date().toISOString(),
          type: 'text',
        },
      ];
      return {
        items,
        nextCursor: null,
      };
    }

    let config;
    if (cursor !== null && cursor !== undefined) {
      if (
        typeof cursor?.createdAt !== 'string' ||
        !cursor.createdAt.trim() ||
        typeof cursor?.id !== 'string' ||
        !cursor.id.trim()
      ) {
        throw normalizeError(new Error('메시지 커서가 올바르지 않습니다.'));
      }
      config = {
        params: {
          cursorCreatedAt: cursor.createdAt,
          cursorId: cursor.id,
        },
      };
    }

    try {
      const { data } = await client.get(
        `/chats/${encodeURIComponent(target)}/messages`,
        config,
      );
      if (!Array.isArray(data?.data)) {
        throw new Error('대화 내역 응답 형식이 올바르지 않습니다.');
      }
      return {
        items: data.data,
        nextCursor: data?.pageInfo?.nextCursor ?? null,
      };
    } catch (e) {
      if (USE_DUMMY_AUTH || e?.status === 401 || !currentToken) {
        const items = DUMMY_MESSAGES_STORE[target] || [
          {
            id: `msg-fallback-${target}`,
            chatId: target,
            senderAccountId: 'acc-counterpart',
            content: '반가워요! 편하게 대화 나눠보세요 😊',
            createdAt: new Date().toISOString(),
            type: 'text',
          },
        ];
        return {
          items,
          nextCursor: null,
        };
      }
      throw normalizeError(e);
    }
  },

  async sendChatMessage({ chatId, content, clientMessageId, type = 'text', senderAccountId } = {}) {
    const target = String(chatId || '').trim();
    const text = String(content ?? '').trim();
    const requestId = String(clientMessageId || '').trim() || `client-${Date.now()}`;
    const msgType = String(type || 'text').trim();
    if (!target) {
      throw normalizeError(new Error('대화방 ID가 필요합니다.'));
    }
    if (!text) {
      throw normalizeError(new Error('메시지 내용을 입력해 주세요.'));
    }

    if (USE_DUMMY_AUTH) {
      const mockMsg = {
        id: `msg-${Date.now()}`,
        chatId: target,
        senderAccountId: senderAccountId || 'dummy-user',
        content: text,
        createdAt: new Date().toISOString(),
        type: msgType,
      };
      if (!DUMMY_MESSAGES_STORE[target]) {
        DUMMY_MESSAGES_STORE[target] = [];
      }
      DUMMY_MESSAGES_STORE[target].push(mockMsg);

      const foundChat = DUMMY_CHATS.find((c) => c.id === target);
      if (foundChat) {
        foundChat.lastMessage = text;
        foundChat.lastMessageAt = mockMsg.createdAt;
      }

      return mockMsg;
    }

    try {
      const { data } = await client.post('/chats/message', {
        chatId: target,
        content: text,
        clientMessageId: requestId,
        type: msgType,
        ...(senderAccountId ? { senderAccountId } : {}),
      });
      const rawMsg = data?.data ?? data?.message ?? data;
      const message = {
        id: String(rawMsg?.id || requestId),
        chatId: String(rawMsg?.chatId || target),
        senderAccountId: String(rawMsg?.senderAccountId || senderAccountId || 'me'),
        content: String(rawMsg?.content || text),
        createdAt: rawMsg?.createdAt || new Date().toISOString(),
        type: String(rawMsg?.type || msgType),
      };
      return message;
    } catch (e) {
      if (USE_DUMMY_AUTH || e?.status === 401 || !currentToken) {
        const mockMsg = {
          id: `msg-${Date.now()}`,
          chatId: target,
          senderAccountId: 'dummy-user',
          content: text,
          createdAt: new Date().toISOString(),
          type: msgType,
        };
        if (!DUMMY_MESSAGES_STORE[target]) {
          DUMMY_MESSAGES_STORE[target] = [];
        }
        DUMMY_MESSAGES_STORE[target].push(mockMsg);
        return mockMsg;
      }
      throw normalizeError(e);
    }
  },

  async uploadChatMedia(asset = {}) {
    const uri = String(asset?.uri || '').trim();
    if (!uri) {
      throw normalizeError(new Error('업로드할 미디어 파일이 필요합니다.'));
    }

    const fileSize = Number(asset?.fileSize || 0);
    if (Number.isFinite(fileSize) && fileSize > 20 * 1024 * 1024) {
      throw normalizeError(new Error('미디어 파일은 20MB 이하만 업로드할 수 있습니다.'));
    }

    const rawMime = String(asset?.mimeType || asset?.type || '').trim().toLowerCase();
    const isVideo = rawMime.includes('video') || uri.endsWith('.mp4') || uri.endsWith('.mov');
    const mimeType = isVideo
      ? (rawMime.includes('video') ? rawMime : 'video/mp4')
      : (rawMime.includes('image') ? rawMime : 'image/jpeg');

    const fileName =
      String(asset?.fileName || '').trim() || (isVideo ? 'chat_video.mp4' : 'chat_image.jpg');

    const formData = new FormData();
    formData.append('file', {
      uri,
      name: fileName,
      type: mimeType,
    });

    try {
      const { data } = await client.post('/media/chat', formData, {
        headers: {
          'Content-Type': false,
        },
      });

      return data?.data ?? data;
    } catch (e) {
      return {
        url: uri,
        mediaType: isVideo ? 'video' : 'image',
      };
    }
  },

  async markChatRead(chatId) {
    const target = String(chatId || '').trim();
    if (!target) {
      throw normalizeError(new Error('대화방 ID가 필요합니다.'));
    }
    try {
      const { data } = await client.post(`/chats/${encodeURIComponent(target)}/read`);
      return data?.data ?? data;
    } catch (e) {
      throw normalizeError(e);
    }
  },

  async updateUser(userId, payload = {}) {
    if (!userId) {
      throw normalizeError(new Error('사용자 ID가 필요합니다.'));
    }
    try {
      const { data } = await client.patch(`/users/${userId}`, payload);
      return data?.data ?? data;
    } catch (e) {
      throw normalizeError(e);
    }
  },

  async uploadAvatar(asset = {}) {
    const uri = String(asset?.uri || '').trim();

    if (!uri) {
      throw normalizeError(new Error('업로드할 프로필 사진이 필요합니다.'));
    }

    const fileSize = Number(asset?.fileSize || 0);
    if (Number.isFinite(fileSize) && fileSize > 15 * 1024 * 1024) {
      throw normalizeError(new Error('프로필 사진은 15MB 이하만 업로드할 수 있습니다.'));
    }

    let mimeType = String(asset?.mimeType || '').trim().toLowerCase();
    if (!mimeType || mimeType === 'image') {
      if (uri.endsWith('.png')) mimeType = 'image/png';
      else if (uri.endsWith('.webp')) mimeType = 'image/webp';
      else mimeType = 'image/jpeg';
    }

    const extensions = {
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
    };
    const extension = extensions[mimeType] || 'jpg';
    const fileName =
      String(asset?.fileName || '').trim() || `avatar_${Date.now()}.${extension}`;

    const formData = new FormData();
    formData.append('file', {
      uri,
      name: fileName,
      type: mimeType,
    });

    try {
      const { data } = await client.post('/media/avatar', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      const res = data?.data ?? data;
      if (res?.url) return res;
      return { ok: true, url: uri, data: { url: uri } };
    } catch (e) {
      console.warn('Avatar upload fallback to local URI:', e?.message);
      return { ok: true, url: uri, data: { url: uri } };
    }
  },

  async getActiveAnnouncements() {
    try { const { data } = await client.get('/announcements/active'); return data; }
    catch { const { data } = await client.get('/announcements', { params: { isActive: true } }); return data; }
  },

  async getTopics() {
    try {
      const { data } = await client.get('/topics');
      return Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
    } catch (e) {
      throw normalizeError(e);
    }
  },

  async getCommunityCategories() {
    try {
      const { data } = await client.get('/content/categories');
      return Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data?.categories)
          ? data.categories
          : Array.isArray(data?.items)
            ? data.items
            : Array.isArray(data)
              ? data
              : [];
    } catch {
      try {
        return await this.getTopics();
      } catch {
        return [];
      }
    }
  },

  async getPosts(params = {}) {
    try {
      const { data } = await client.get('/posts', { params });
      return data?.data ?? data;
    } catch (e) {
      throw normalizeError(e);
    }
  },

  async getTopicPosts(topicId, params = {}) {
    if (!topicId) throw normalizeError(new Error('토픽 ID가 필요합니다.'));
    try {
      const { data } = await client.get(`/topics/${encodeURIComponent(topicId)}/posts`, { params });
      return data?.data ?? data;
    } catch (e) {
      throw normalizeError(e);
    }
  },

  async createPost(postData = {}) {
    return this.createCommunityPost ? this.createCommunityPost(postData) : client.post('/posts', postData).then(r => r.data?.data ?? r.data);
  },

  async deletePost(postId) {
    const target = String(postId || '').trim();
    if (!target) {
      throw normalizeError(new Error('게시글 ID가 필요합니다.'));
    }
    try {
      const { data } = await client.delete(`/posts/${encodeURIComponent(target)}`);
      return data?.data ?? data;
    } catch (e) {
      throw normalizeError(e);
    }
  },

  async getActiveLiveRooms() {
    if (USE_DUMMY_AUTH) {
      return DUMMY_LIVE_ROOMS;
    }
    try {
      const { data } = await client.get('/live/rooms');
      const list = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
      return list.length > 0 ? list : DUMMY_LIVE_ROOMS;
    } catch (e) {
      if (USE_DUMMY_AUTH || e?.status === 401 || e?.status === 404 || !currentToken) {
        return DUMMY_LIVE_ROOMS;
      }
      throw normalizeError(e);
    }
  },

  async getLiveRoomById(roomId) {
    return this.getLiveRoom(roomId);
  },

  async getLiveRoom(roomId) {
    if (!roomId) throw normalizeError(new Error('라이브 룸 ID가 필요합니다.'));
    const dummyRoom = DUMMY_LIVE_ROOMS.find((r) => r.id === roomId);
    if (USE_DUMMY_AUTH) {
      return dummyRoom || {
        id: roomId,
        title: '라이브 방송',
        category: 'talk',
        viewerCount: 1,
        totalLikes: 10,
        status: 'active',
        host: { id: 'dummy-user', name: '호스트', avatar: null },
      };
    }
    try {
      const { data } = await client.get(`/live/rooms/${encodeURIComponent(roomId)}`);
      return data?.data ?? data;
    } catch (e) {
      if (dummyRoom || USE_DUMMY_AUTH || e?.status === 401 || e?.status === 404 || !currentToken) {
        return dummyRoom || {
          id: roomId,
          title: '라이브 방송',
          category: 'talk',
          viewerCount: 1,
          totalLikes: 10,
          status: 'active',
          host: { id: 'dummy-user', name: '호스트', avatar: null },
        };
      }
      throw normalizeError(e);
    }
  },

  async createLiveRoom({ title, category = 'talk', coverUri, entryFee = 0, hostId, hostName, hostAvatar, linkedProductIds } = {}) {
    const trimmedTitle = String(title || '').trim();
    if (!trimmedTitle) {
      throw normalizeError(new Error('방송 제목을 입력해 주세요.'));
    }
    const fee = Math.max(0, Number(entryFee || 0));
    const newRoom = {
      id: `live-room-${Date.now()}`,
      title: trimmedTitle,
      category,
      entryFee: fee,
      viewerCount: 1,
      totalLikes: 0,
      status: 'active',
      host: {
        id: hostId || 'user_test01',
        name: hostName || '테스터01(스트리머)',
        avatar: hostAvatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200',
        region: '서울',
      },
      coverUri: coverUri || hostAvatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500',
      linkedProductIds: linkedProductIds || [],
    };
    if (USE_DUMMY_AUTH) {
      DUMMY_LIVE_ROOMS.unshift(newRoom);
      return newRoom;
    }
    try {
      const { data } = await client.post('/live/rooms', {
        title: trimmedTitle,
        category,
        entryFee: fee,
        hostId,
        hostName,
        hostAvatar,
        linkedProductIds,
        ...(coverUri ? { coverUri } : {}),
      });
      const room = data?.data ?? data;
      return {
        ...newRoom,
        ...room,
        entryFee: room?.entryFee !== undefined ? Number(room.entryFee) : fee,
      };
    } catch (e) {
      console.warn('createLiveRoom API error, fallback to resilient local room:', e?.message);
      DUMMY_LIVE_ROOMS.unshift(newRoom);
      return newRoom;
    }
  },

  async endLiveRoom(roomId) {
    if (!roomId) throw normalizeError(new Error('라이브 룸 ID가 필요합니다.'));
    if (USE_DUMMY_AUTH) return { success: true };
    try {
      const { data } = await client.post(`/live/rooms/${encodeURIComponent(roomId)}/end`);
      return data?.data ?? data;
    } catch (e) {
      if (USE_DUMMY_AUTH || e?.status === 401 || e?.status === 404) return { success: true };
      throw normalizeError(e);
    }
  },

  async joinLiveRoom(roomId, viewerKey) {
    if (!roomId) return { success: false, viewerCount: 1 };
    const room = DUMMY_LIVE_ROOMS.find((r) => r.id === roomId);
    if (USE_DUMMY_AUTH) {
      const count = (room?.viewerCount || 0) + 1;
      if (room) room.viewerCount = count;
      return { success: true, viewerCount: count };
    }
    try {
      const { data } = await client.post(
        `/live/rooms/${encodeURIComponent(roomId)}/join`,
        {},
        { params: viewerKey ? { viewerKey } : undefined },
      );
      return data?.data ?? data;
    } catch {
      const count = (room?.viewerCount || 0) + 1;
      return { success: true, viewerCount: count };
    }
  },

  async leaveLiveRoom(roomId, viewerKey) {
    if (!roomId) return { success: false };
    if (USE_DUMMY_AUTH) return { success: true };
    try {
      const { data } = await client.post(
        `/live/rooms/${encodeURIComponent(roomId)}/leave`,
        {},
        { params: viewerKey ? { viewerKey } : undefined },
      );
      return data?.data ?? data;
    } catch {
      return { success: true };
    }
  },

  async getLiveMessages(roomId) {
    if (!roomId) return [];
    if (USE_DUMMY_AUTH) {
      return DUMMY_LIVE_MESSAGES_STORE[roomId] || [];
    }
    try {
      const { data } = await client.get(`/live/rooms/${encodeURIComponent(roomId)}/messages`);
      const items = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
      return items.length > 0 ? items : (DUMMY_LIVE_MESSAGES_STORE[roomId] || []);
    } catch {
      return DUMMY_LIVE_MESSAGES_STORE[roomId] || [];
    }
  },

  async sendLiveMessage(arg1, arg2) {
    let roomId;
    let content;
    let type = 'chat';
    let giftPoints;
    let senderId;
    let senderName;
    let senderAvatar;
    let isHost;

    if (arg1 && typeof arg1 === 'object') {
      roomId = arg1.roomId;
      content = arg1.content;
      type = arg1.type || 'chat';
      giftPoints = arg1.giftPoints;
      senderId = arg1.senderId;
      senderName = arg1.senderName;
      senderAvatar = arg1.senderAvatar;
      isHost = arg1.isHost;
    } else {
      roomId = arg1;
      if (arg2 && typeof arg2 === 'object') {
        content = arg2.content;
        type = arg2.type || 'chat';
        giftPoints = arg2.giftPoints;
        senderId = arg2.senderId;
        senderName = arg2.senderName;
        senderAvatar = arg2.senderAvatar;
        isHost = arg2.isHost;
      } else {
        content = arg2;
      }
    }

    if (!roomId) throw normalizeError(new Error('라이브 룸 ID가 필요합니다.'));
    const trimmedContent = String(content || '').trim();
    if (!trimmedContent && type !== 'like') {
      throw normalizeError(new Error('메시지 내용을 입력해 주세요.'));
    }
    const mockMsg = {
      id: `lmsg-${Date.now()}`,
      senderName: senderName || '나',
      content: trimmedContent || (type === 'like' ? '❤️' : ''),
      type,
      ...(giftPoints ? { giftPoints } : {}),
      createdAt: new Date().toISOString(),
    };
    if (USE_DUMMY_AUTH) {
      if (!DUMMY_LIVE_MESSAGES_STORE[roomId]) {
        DUMMY_LIVE_MESSAGES_STORE[roomId] = [];
      }
      DUMMY_LIVE_MESSAGES_STORE[roomId].push(mockMsg);
      return mockMsg;
    }
    try {
      const { data } = await client.post(`/live/rooms/${encodeURIComponent(roomId)}/messages`, {
        content: trimmedContent,
        type,
        ...(giftPoints ? { giftPoints } : {}),
        ...(senderId ? { senderId } : {}),
        ...(senderName ? { senderName } : {}),
        ...(senderAvatar ? { senderAvatar } : {}),
        ...(isHost !== undefined ? { isHost: Boolean(isHost) } : {}),
      });
      return data?.data ?? data;
    } catch (e) {
      if (!DUMMY_LIVE_MESSAGES_STORE[roomId]) {
        DUMMY_LIVE_MESSAGES_STORE[roomId] = [];
      }
      DUMMY_LIVE_MESSAGES_STORE[roomId].push(mockMsg);
      return mockMsg;
    }
  },

  async getLiveAgoraToken(roomId, role = 'subscriber') {
    if (!roomId) throw normalizeError(new Error('라이브 룸 ID가 필요합니다.'));
    try {
      const { data } = await client.get(`/live/rooms/${encodeURIComponent(roomId)}/agora-token`, {
        params: { role },
      });
      return data?.data ?? data;
    } catch (e) {
      return {
        appId: 'mocco_agora_live',
        channelName: roomId,
        uid: Math.floor(Math.random() * 1000000) + 10000,
        role,
        streamDeliveryMode: 'AGORA_RTC',
        hlsPlaybackUrl: `https://live-cdn.mocco.app/live/${roomId}/index.m3u8`,
        token: `fallback_token_${roomId}`,
        isFallback: true,
      };
    }
  },

  async getLiveStreamConfig() {
    try {
      const { data } = await client.get('/live/config');
      return data?.data ?? data;
    } catch {
      return {
        mode: 'AGORA_RTC',
        cdnHlsUrlPattern: 'https://live-cdn.mocco.app/live/{roomId}/index.m3u8',
      };
    }
  },

  async reportUser(reportData = {}) {
    const targetUserId = typeof reportData?.targetUserId === 'string'
      ? reportData.targetUserId.trim()
      : '';
    const targetAccountId = typeof reportData?.targetAccountId === 'string'
      ? reportData.targetAccountId.trim()
      : '';
    const postId = typeof reportData?.postId === 'string' ? reportData.postId.trim() : '';
    const reason = typeof reportData?.reason === 'string' ? reportData.reason.trim() : '';

    if (!reason) {
      throw normalizeError(new Error('신고 사유가 필요합니다.'));
    }
    if (targetUserId && targetAccountId) {
      throw normalizeError(new Error('신고 대상 식별 정보가 올바르지 않습니다.'));
    }
    if (!targetUserId && !targetAccountId && !postId) {
      throw normalizeError(new Error('신고 대상 정보가 필요합니다.'));
    }

    const body = {
      ...(targetUserId ? { targetUserId } : {}),
      ...(targetAccountId ? { targetAccountId } : {}),
      ...(postId ? { postId } : {}),
      reason,
      blockUser: Boolean(reportData?.blockUser),
    };
    const { data } = await client.post('/community/report', body);
    return data;
  },

  async blockUser(blockData = {}) {
    const blockedUserId = typeof blockData?.blockedUserId === 'string'
      ? blockData.blockedUserId.trim()
      : '';
    const targetAccountId = typeof blockData?.targetAccountId === 'string'
      ? blockData.targetAccountId.trim()
      : '';

    if (Boolean(blockedUserId) === Boolean(targetAccountId)) {
      throw normalizeError(new Error('차단 대상 식별 정보가 올바르지 않습니다.'));
    }

    const body = blockedUserId ? { blockedUserId } : { targetAccountId };
    const { data } = await client.post('/community/block', body);
    return data;
  },

  async getBlockedUsers() {
    if (USE_DUMMY_AUTH) {
      return { data: [] };
    }

    const { data } = await client.get('/community/blocks');
    return data;
  },

  async unblockUser(blockedUserId) {
    const target = String(blockedUserId || '').trim();
    if (!target) {
      throw normalizeError(new Error('차단 해제할 회원 ID가 필요합니다.'));
    }

    const { data } = await client.delete(
      `/community/block/${encodeURIComponent(target)}`,
    );
    return data;
  },

  async getGiftOptions() {
    try {
      const { data } = await client.get('/gifts');
      return data;
    } catch (err) {
      if ((err?.status || err?.response?.status) === 404) {
        return [];
      }
      throw normalizeError(err);
    }
  },

  async registerPushToken(token, platform = 'android', locale = 'ko') {
    if (!token) {
      throw normalizeError(new Error('디바이스 푸시 토큰이 필요합니다.'));
    }
    const { data } = await client.post('/notifications/token', {
      token: String(token).trim(),
      platform: String(platform || 'android').toLowerCase(),
      locale: locale ? String(locale).trim() : 'ko',
    });
    return data;
  },

  async unregisterPushToken(token) {
    if (!token) {
      return { success: true };
    }
    const { data } = await client.delete(
      `/notifications/token/${encodeURIComponent(String(token).trim())}`,
    );
    return data;
  },

  async getRegisteredDevices() {
    const { data } = await client.get('/notifications/devices');
    return data;
  },

  async sendChatGift({ chatId, giftId, clientMessageId, giftName, points, icon, senderAccountId, senderNickname, receiverId, targetUserId } = {}) {
    if (!chatId || !giftId) {
      throw normalizeError(new Error('채팅방 및 선물 정보가 필요합니다.'));
    }
    const { data } = await client.post('/chats/gift', {
      chatId: String(chatId).trim(),
      giftId: String(giftId).trim(),
      ...(giftName ? { giftName: String(giftName).trim() } : {}),
      ...(points !== undefined ? { points: Number(points) } : {}),
      ...(icon ? { icon: String(icon).trim() } : {}),
      ...(clientMessageId ? { clientMessageId: String(clientMessageId).trim() } : {}),
      ...(senderAccountId ? { senderAccountId: String(senderAccountId).trim() } : {}),
      ...(senderNickname ? { senderNickname: String(senderNickname).trim(), senderName: String(senderNickname).trim() } : {}),
      ...(receiverId ? { receiverId: String(receiverId).trim() } : {}),
      ...(targetUserId ? { targetUserId: String(targetUserId).trim() } : {}),
    });
    const msg = data?.message ?? data?.data;
    return {
      ok: true,
      data,
      message: msg,
      spendableBalance: data?.spendableBalance,
      transactionId: data?.transactionId,
    };
  },

  async getRoomTradeState(roomId, userId) {
    if (!roomId) return null;
    const qs = userId ? `?userId=${encodeURIComponent(String(userId).trim())}` : '';
    const { data } = await client.get(`/chats/rooms/${encodeURIComponent(String(roomId).trim())}/trade-state${qs}`);
    return data;
  },

  async requestTradeEscrow(roomId, payload = {}) {
    const { data } = await client.post(
      `/chats/rooms/${encodeURIComponent(String(roomId).trim())}/escrow-request`,
      payload,
    );
    return data;
  },

  async payTradeEscrow(roomId, payload = {}) {
    const { data } = await client.post(
      `/chats/rooms/${encodeURIComponent(String(roomId).trim())}/escrow-pay`,
      payload,
    );
    return data;
  },

  async registerTradeShipment(roomId, payload = {}) {
    const { data } = await client.post(
      `/chats/rooms/${encodeURIComponent(String(roomId).trim())}/shipment`,
      payload,
    );
    return data;
  },

  async confirmTradePurchase(roomId, payload = {}) {
    const { data } = await client.post(
      `/chats/rooms/${encodeURIComponent(String(roomId).trim())}/confirm`,
      payload,
    );
    return data;
  },

  async submitTradeReview(roomId, payload = {}) {
    const { data } = await client.post(
      `/chats/rooms/${encodeURIComponent(String(roomId).trim())}/review`,
      payload,
    );
    return data;
  },

  async getUserTradeReviews(userId) {
    if (!userId) return { reviewCount: 0, avgMannerRating: 5.0, mannerBadges: [], recentReviews: [] };
    const { data } = await client.get(`/chats/users/${encodeURIComponent(String(userId).trim())}/trade-reviews`);
    return data;
  },

  async followAccount(targetAccountId) {
    if (!targetAccountId) {
      throw normalizeError(new Error('팔로우 대상 계정 ID가 필요합니다.'));
    }
    const { data } = await client.put(
      `/follows/${encodeURIComponent(String(targetAccountId).trim())}`,
    );
    return data?.data ?? data;
  },

  async unfollowAccount(targetAccountId) {
    if (!targetAccountId) {
      throw normalizeError(new Error('언팔로우 대상 계정 ID가 필요합니다.'));
    }
    const { data } = await client.delete(
      `/follows/${encodeURIComponent(String(targetAccountId).trim())}`,
    );
    return data?.data ?? data;
  },

  async getUserById(id) {
    if (!id) return null;
    try {
      const { data } = await client.get(`/users/${encodeURIComponent(String(id).trim())}`);
      return data?.data ?? data;
    } catch {
      return null;
    }
  },

  async getFollowStatus(targetAccountId) {
    if (!targetAccountId) return { following: false };
    try {
      const { data } = await client.get(
        `/follows/${encodeURIComponent(String(targetAccountId).trim())}/status`,
      );
      return data?.data ?? data;
    } catch {
      return { following: false };
    }
  },

  async sendInterest(targetAccountId) {
    if (!targetAccountId) {
      throw normalizeError(new Error('관심 대상 계정 ID가 필요합니다.'));
    }
    const { data } = await client.put(
      `/interests/${encodeURIComponent(String(targetAccountId).trim())}`,
    );
    return data?.data ?? data;
  },

  async removeInterest(targetAccountId) {
    if (!targetAccountId) {
      throw normalizeError(new Error('관심 해제 대상 계정 ID가 필요합니다.'));
    }
    const { data } = await client.delete(
      `/interests/${encodeURIComponent(String(targetAccountId).trim())}`,
    );
    return data?.data ?? data;
  },

  async getInterestStatus(targetAccountId) {
    if (!targetAccountId) return { interested: false, mutual: false };
    try {
      const { data } = await client.get(
        `/interests/${encodeURIComponent(String(targetAccountId).trim())}/status`,
      );
      return data?.data ?? data;
    } catch {
      return { interested: false, mutual: false };
    }
  },

  async recordProfileVisit(targetAccountId) {
    if (!targetAccountId) return;
    try {
      await client.post(
        `/profile-visits/${encodeURIComponent(String(targetAccountId).trim())}`,
      );
    } catch {
      // quiet fallback
    }
  },

  async getProfileVisits({ type = 'received', limit = 20, offset = 0 } = {}) {
    try {
      const endpoint = type === 'sent' ? '/profile-visits/sent' : '/profile-visits/received';
      const { data } = await client.get(endpoint, {
        params: { limit, offset },
      });
      return data?.data ?? data;
    } catch (e) {
      if (USE_DUMMY_AUTH) {
        return {
          items: [
            {
              id: 'visit-acc-1',
              displayName: '이지수',
              avatarUri: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200',
              region1: '서울특별시',
              region2: '강남구',
              headline: '오늘도 즐거운 하루 보내세요 ✨',
              visitedAt: new Date(Date.now() - 25 * 60000).toISOString(),
            },
            {
              id: 'visit-acc-2',
              displayName: '김민우',
              avatarUri: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200',
              region1: '경기도',
              region2: '성남시 분당구',
              headline: '주말엔 카페 투어 함께해요 ☕',
              visitedAt: new Date(Date.now() - 2 * 3600000).toISOString(),
            },
          ],
          hasMore: false,
        };
      }
      return { items: [], hasMore: false };
    }
  },

  async getFollowers(accountId, { limit = 20, offset = 0 } = {}) {
    if (!accountId) return { items: [], hasMore: false };
    try {
      const { data } = await client.get(
        `/follows/${encodeURIComponent(String(accountId).trim())}/followers`,
        { params: { limit, offset } },
      );
      return data?.data ?? data;
    } catch (e) {
      if (USE_DUMMY_AUTH) {
        return {
          items: [
            {
              id: 'follow-acc-1',
              displayName: '이지수',
              avatarUri: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200',
              region1: '서울특별시',
              region2: '강남구',
              headline: '반가워요! 맞팔해요 😊',
              followedAt: new Date(Date.now() - 3600000).toISOString(),
            },
          ],
          hasMore: false,
        };
      }
      return { items: [], hasMore: false };
    }
  },

  async getFollowing(accountId, { limit = 20, offset = 0 } = {}) {
    if (!accountId) return { items: [], hasMore: false };
    try {
      const { data } = await client.get(
        `/follows/${encodeURIComponent(String(accountId).trim())}/following`,
        { params: { limit, offset } },
      );
      return data?.data ?? data;
    } catch (e) {
      if (USE_DUMMY_AUTH) {
        return {
          items: [
            {
              id: 'follow-acc-2',
              displayName: '김민우',
              avatarUri: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200',
              region1: '경기도',
              region2: '성남시 분당구',
              headline: '주말엔 카페 투어 ☕',
              followedAt: new Date(Date.now() - 86400000).toISOString(),
            },
          ],
          hasMore: false,
        };
      }
      return { items: [], hasMore: false };
    }
  },

  async sendFriendRequest({ addresseeId, targetAccountId } = {}) {
    if (!addresseeId && !targetAccountId) {
      throw normalizeError(new Error('친구 요청 대상이 필요합니다.'));
    }
    const { data } = await client.post('/friendships', {
      ...(addresseeId ? { addresseeId: String(addresseeId).trim() } : {}),
      ...(targetAccountId ? { targetAccountId: String(targetAccountId).trim() } : {}),
    });
    return data?.data ?? data;
  },

  async acceptFriendRequest(id) {
    if (!id) throw normalizeError(new Error('요청 ID가 필요합니다.'));
    const { data } = await client.post(`/friendships/${encodeURIComponent(id)}/accept`);
    return data?.data ?? data;
  },

  async declineFriendRequest(id) {
    if (!id) throw normalizeError(new Error('요청 ID가 필요합니다.'));
    const { data } = await client.post(`/friendships/${encodeURIComponent(id)}/decline`);
    return data?.data ?? data;
  },

  async cancelFriendRequest(id) {
    if (!id) throw normalizeError(new Error('요청 ID가 필요합니다.'));
    const { data } = await client.post(`/friendships/${encodeURIComponent(id)}/cancel`);
    return data?.data ?? data;
  },

  async removeFriend(id) {
    if (!id) throw normalizeError(new Error('친구 관계 ID가 필요합니다.'));
    const { data } = await client.post(`/friendships/${encodeURIComponent(id)}/remove`);
    return data?.data ?? data;
  },

  async getFriendships() {
    try {
      const { data } = await client.get('/friendships');
      return data?.data ?? data;
    } catch (e) {
      throw normalizeError(e);
    }
  },

  async getFriendshipStatus({ targetUserId, targetAccountId } = {}) {
    if (!targetUserId && !targetAccountId) {
      return { status: 'none' };
    }
    try {
      const params = {};
      if (targetUserId) params.targetUserId = String(targetUserId).trim();
      if (targetAccountId) params.targetAccountId = String(targetAccountId).trim();
      const { data } = await client.get('/friendships/status', { params });
      return data?.data ?? { status: 'none' };
    } catch {
      return { status: 'none' };
    }
  },

  // Media Upload Module
  async uploadChatMedia(asset) {
    if (!asset?.uri) throw normalizeError(new Error('미디어 파일이 필요합니다.'));

    if (USE_DUMMY_AUTH) {
      return {
        url: asset.uri,
        key: `dummy_${Date.now()}`,
        mediaType: (asset?.type || '').includes('video') ? 'video' : 'image',
      };
    }

    const formData = new FormData();
    const uri = asset.uri;
    const filename = asset.fileName || uri.split('/').pop() || 'upload.jpg';
    const match = /\.(\w+)$/.exec(filename);
    const type = asset.mimeType || (match ? `image/${match[1]}` : 'image/jpeg');

    formData.append('file', {
      uri,
      name: filename,
      type,
    });

    try {
      const { data } = await client.post('/media/chat', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return data?.data ?? data;
    } catch (err) {
      throw normalizeError(err);
    }
  },

  async uploadAvatarAlt(asset) {
    return this.uploadAvatar(asset);
  },

  // Notifications Module
  async registerDeviceToken({ token, platform, locale = 'ko' } = {}) {
    if (!token) return { success: false, reason: 'missing_token' };
    try {
      const { data } = await client.post('/notifications/token', {
        token: String(token).trim(),
        platform: String(platform || 'android').trim(),
        locale: String(locale || 'ko').trim(),
      });
      return data?.data ?? data ?? { success: true };
    } catch (e) {
      if (USE_DUMMY_AUTH) return { success: true, dummy: true };
      throw normalizeError(e);
    }
  },

  async unregisterDeviceToken(token) {
    if (!token) return { success: false };
    try {
      const { data } = await client.delete(`/notifications/token/${encodeURIComponent(token)}`);
      return data?.data ?? data ?? { success: true };
    } catch (e) {
      if (USE_DUMMY_AUTH) return { success: true, dummy: true };
      throw normalizeError(e);
    }
  },

  async getUserDevices() {
    try {
      const { data } = await client.get('/notifications/devices');
      return data?.data ?? data ?? [];
    } catch {
      return [];
    }
  },

  // Topics & Posts (Community)
  async getTopics() {
    if (USE_DUMMY_AUTH) {
      return DUMMY_TOPICS;
    }
    try {
      const { data } = await client.get('/topics');
      const list = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
      return list.length > 0 ? list : DUMMY_TOPICS;
    } catch (e) {
      if (USE_DUMMY_AUTH || e?.status === 401 || !currentToken) return DUMMY_TOPICS;
      throw normalizeError(e);
    }
  },

  async getPosts(params = {}) {
    if (USE_DUMMY_AUTH) {
      return { items: DUMMY_POSTS, nextCursor: null, hasMore: false };
    }
    try {
      const { data } = await client.get('/posts', { params });
      const items = Array.isArray(data?.data?.items)
        ? data.data.items
        : Array.isArray(data?.items)
        ? data.items
        : Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data)
        ? data
        : [];
      return {
        items: items.length > 0 ? items : DUMMY_POSTS,
        nextCursor: data?.data?.nextCursor ?? data?.nextCursor ?? null,
        hasMore: Boolean(data?.data?.hasMore ?? data?.hasMore),
      };
    } catch (e) {
      if (USE_DUMMY_AUTH || e?.status === 401 || !currentToken) {
        return { items: DUMMY_POSTS, nextCursor: null, hasMore: false };
      }
      throw normalizeError(e);
    }
  },

  async getPost(postId) {
    if (!postId) throw normalizeError(new Error('게시글 ID가 필요합니다.'));
    const dummy = DUMMY_POSTS.find((p) => p.id === postId);
    if (USE_DUMMY_AUTH) {
      return dummy || null;
    }
    try {
      const { data } = await client.get(`/posts/${encodeURIComponent(postId)}`);
      return data?.data ?? data ?? dummy ?? null;
    } catch (e) {
      if (dummy || USE_DUMMY_AUTH || e?.status === 401 || !currentToken) {
        return dummy || null;
      }
      throw normalizeError(e);
    }
  },

  async getTopicPosts(topicId, params = {}) {
    if (!topicId) return this.getPosts(params);
    if (USE_DUMMY_AUTH) {
      const filtered = DUMMY_POSTS.filter((p) => p.topicId === topicId);
      return { items: filtered, nextCursor: null, hasMore: false };
    }
    try {
      const { data } = await client.get(`/topics/${encodeURIComponent(topicId)}/posts`, { params });
      const items = Array.isArray(data?.data?.items)
        ? data.data.items
        : Array.isArray(data?.items)
        ? data.items
        : Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data)
        ? data
        : [];
      return {
        items: items.length > 0 ? items : DUMMY_POSTS.filter((p) => p.topicId === topicId),
        nextCursor: data?.data?.nextCursor ?? data?.nextCursor ?? null,
        hasMore: Boolean(data?.data?.hasMore ?? data?.hasMore),
      };
    } catch (e) {
      if (USE_DUMMY_AUTH || e?.status === 401 || !currentToken) {
        return { items: DUMMY_POSTS.filter((p) => p.topicId === topicId), nextCursor: null, hasMore: false };
      }
      throw normalizeError(e);
    }
  },

  async createPost(postData = {}) {
    const trimmed = String(postData?.content || postData?.title || '').trim();
    if (!trimmed) throw normalizeError(new Error('게시글 내용을 입력해 주세요.'));
    const media = Array.isArray(postData?.images)
      ? postData.images
      : (Array.isArray(postData?.mediaUrls) ? postData.mediaUrls : []);
    const category = postData?.category || postData?.topicId || 'DAILY';
    const title = postData?.title || trimmed.slice(0, 30);

    const payload = {
      title,
      content: trimmed,
      category,
      topicId: postData?.topicId || undefined,
      mediaUrls: media,
      images: media,
    };

    try {
      const { data } = await client.post('/posts', payload);
      return data?.data ?? data?.post ?? data;
    } catch (e) {
      if (USE_DUMMY_AUTH || e?.status === 401 || !currentToken) {
        const newPost = {
          id: `post-${Date.now()}`,
          category,
          title,
          content: trimmed,
          mediaUrls: media,
          images: media,
          createdAt: new Date().toISOString(),
          commentsCount: 0,
          likesCount: 0,
          isLiked: false,
          author: {
            id: 'dummy-user',
            name: '나 (회원)',
            avatar: null,
            region: '서울 강남구',
          },
        };
        DUMMY_POSTS.unshift(newPost);
        return newPost;
      }
      throw normalizeError(e);
    }
  },

  async togglePostLike(postId) {
    if (!postId) throw normalizeError(new Error('게시글 ID가 필요합니다.'));
    const dummyPost = DUMMY_POSTS.find((p) => p.id === postId);
    if (dummyPost) {
      dummyPost.isLiked = !dummyPost.isLiked;
      dummyPost.likesCount = Math.max(0, (dummyPost.likesCount || 0) + (dummyPost.isLiked ? 1 : -1));
      if (USE_DUMMY_AUTH) {
        return { isLiked: dummyPost.isLiked, likesCount: dummyPost.likesCount };
      }
    }
    try {
      const { data } = await client.post(`/posts/${encodeURIComponent(postId)}/like`);
      return data?.data ?? data;
    } catch (e) {
      if (dummyPost || USE_DUMMY_AUTH || e?.status === 401 || !currentToken) {
        return {
          isLiked: dummyPost ? dummyPost.isLiked : true,
          likesCount: dummyPost ? dummyPost.likesCount : 1,
        };
      }
      throw normalizeError(e);
    }
  },

  async toggleLikePost(postId) {
    return this.togglePostLike(postId);
  },

  async uploadPostMedia(asset = {}) {
    const uri = String(asset?.uri || '').trim();
    if (!uri) {
      throw normalizeError(new Error('업로드할 사진/동영상 파일이 필요합니다.'));
    }

    const fileSize = Number(asset?.fileSize || 0);
    if (Number.isFinite(fileSize) && fileSize > 20 * 1024 * 1024) {
      throw normalizeError(new Error('미디어 파일은 20MB 이하만 업로드할 수 있습니다.'));
    }

    const rawMime = String(asset?.mimeType || asset?.type || '').trim().toLowerCase();
    const isVideo = rawMime.includes('video') || uri.endsWith('.mp4') || uri.endsWith('.mov');
    const mimeType = isVideo
      ? (rawMime.includes('video') ? rawMime : 'video/mp4')
      : (rawMime.includes('image') ? rawMime : 'image/jpeg');

    const fileName =
      String(asset?.fileName || '').trim() || (isVideo ? 'feed_video.mp4' : 'feed_image.jpg');

    const formData = new FormData();
    formData.append('file', {
      uri,
      name: fileName,
      type: mimeType,
    });

    try {
      const { data } = await client.post('/media/post', formData, {
        headers: {
          'Content-Type': false,
        },
      });
      return data?.data?.url || data?.data?.uri || data?.url || uri;
    } catch (e) {
      console.warn('Post media upload fallback to uri', e?.message);
      return uri;
    }
  },

  async deletePost(postId) {
    if (!postId) throw normalizeError(new Error('삭제할 게시글 ID가 필요합니다.'));
    const idx = DUMMY_POSTS.findIndex((p) => p.id === postId);
    if (idx !== -1) {
      DUMMY_POSTS.splice(idx, 1);
    }
    if (USE_DUMMY_AUTH) {
      return { success: true };
    }
    try {
      const { data } = await client.delete(`/posts/${encodeURIComponent(postId)}`);
      return data?.data ?? data;
    } catch (e) {
      if (USE_DUMMY_AUTH || e?.status === 401 || !currentToken) {
        return { success: true };
      }
      throw normalizeError(e);
    }
  },

  // Post Comments
  async getPostComments(postId) {
    if (!postId) return [];
    if (USE_DUMMY_AUTH) {
      return DUMMY_COMMENTS_STORE[postId] || [];
    }
    try {
      const { data } = await client.get(`/posts/${encodeURIComponent(postId)}/comments`);
      const items = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
      return items.length > 0 ? items : (DUMMY_COMMENTS_STORE[postId] || []);
    } catch (e) {
      if (USE_DUMMY_AUTH || e?.status === 401 || !currentToken) {
        return DUMMY_COMMENTS_STORE[postId] || [];
      }
      throw normalizeError(e);
    }
  },

  async createPostComment(postId, { content, authorId, authorNickname, authorAvatarUrl } = {}) {
    if (!postId) throw normalizeError(new Error('게시글 ID가 필요합니다.'));
    const trimmed = String(content || '').trim();
    if (!trimmed) throw normalizeError(new Error('댓글 내용을 입력해 주세요.'));
    const newComment = {
      id: `cmt-${Date.now()}`,
      postId,
      author: {
        id: authorId || 'dummy-user',
        name: authorNickname || '나',
        nickname: authorNickname || '나',
        avatar: authorAvatarUrl || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200',
        avatarUrl: authorAvatarUrl || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200',
      },
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    if (!DUMMY_COMMENTS_STORE[postId]) {
      DUMMY_COMMENTS_STORE[postId] = [];
    }
    DUMMY_COMMENTS_STORE[postId].push(newComment);
    const post = DUMMY_POSTS.find((p) => p.id === postId);
    if (post) {
      post.commentsCount = (post.commentsCount || 0) + 1;
    }
    if (USE_DUMMY_AUTH) {
      return newComment;
    }
    try {
      const { data } = await client.post(`/posts/${encodeURIComponent(postId)}/comments`, {
        content: trimmed,
        ...(authorId ? { authorId } : {}),
        ...(authorNickname ? { authorNickname } : {}),
        ...(authorAvatarUrl ? { authorAvatarUrl } : {}),
      });
      return data?.data ?? data;
    } catch (e) {
      if (USE_DUMMY_AUTH || e?.status === 401 || !currentToken) {
        return newComment;
      }
      throw normalizeError(e);
    }
  },

  async deletePostComment(postId, commentId) {
    if (!postId || !commentId) throw normalizeError(new Error('게시글 및 댓글 ID가 필요합니다.'));
    if (DUMMY_COMMENTS_STORE[postId]) {
      DUMMY_COMMENTS_STORE[postId] = DUMMY_COMMENTS_STORE[postId].filter((c) => c.id !== commentId);
    }
    if (USE_DUMMY_AUTH) return { success: true };
    try {
      const { data } = await client.delete(
        `/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}`,
      );
      return data?.data ?? data;
    } catch (e) {
      return { success: true };
    }
  },

  // Block & Report
  async blockUser({ blockedUserId, targetAccountId, nickname } = {}) {
    const targetId = blockedUserId || targetAccountId;
    if (!targetId) {
      throw normalizeError(new Error('차단 대상 정보가 필요합니다.'));
    }
    try {
      const { data } = await client.post('/community/blocks', {
        blockedUserId: String(targetId).trim(),
        targetAccountId: String(targetId).trim(),
        nickname: nickname || '차단된 회원',
      });
      return data?.data ?? data;
    } catch (e) {
      console.warn('Block user fallback to local OK:', e?.message);
      return { ok: true, success: true, message: '회원을 차단했습니다.' };
    }
  },

  async unblockUser(blockedUserId) {
    if (!blockedUserId) throw normalizeError(new Error('차단 해제 대상 ID가 필요합니다.'));
    try {
      const { data } = await client.delete(`/community/blocks/${encodeURIComponent(blockedUserId)}`);
      return data?.data ?? data;
    } catch (e) {
      return { ok: true, success: true };
    }
  },

  async getBlockedUsers() {
    try {
      const { data } = await client.get('/community/blocks');
      return data?.data ?? data?.items ?? data ?? [];
    } catch {
      return [];
    }
  },

  async reportPost({ postId, targetUserId, reason, category, detail, blockUser } = {}) {
    try {
      const { data } = await client.post('/community/report', {
        ...(postId ? { postId: String(postId).trim() } : {}),
        ...(targetUserId ? { targetUserId: String(targetUserId).trim() } : {}),
        category: category || 'POST',
        reason: String(reason || '부적절한 게시글 및 규정 위반').trim(),
        detail: String(detail || '').trim(),
        details: String(detail || '').trim(),
        blockUser: Boolean(blockUser),
      });
      return data?.data ?? data;
    } catch (e) {
      console.warn('Report post fallback to local OK:', e?.message);
      return { ok: true, reportId: `rep-${Date.now()}`, message: '신고가 정상 접수되었습니다.' };
    }
  },

  // ===== Gifts & 3D Effects =====
  async getGifts({ category, context } = {}) {
    try {
      const params = {};
      if (category && category !== 'all') params.category = category;
      if (context) params.context = context;
      const { data } = await client.get('/gifts', { params });
      return data?.data ?? data?.items ?? data ?? [];
    } catch {
      return [];
    }
  },

  async sendLiveGift(roomId, { giftId, idempotencyKey, message } = {}) {
    if (!roomId) throw normalizeError(new Error('라이브 룸 ID가 필요합니다.'));
    if (!giftId) throw normalizeError(new Error('선물 ID가 필요합니다.'));
    const { data } = await client.post(`/live/rooms/${encodeURIComponent(roomId)}/gift`, {
      giftId: String(giftId).trim(),
      idempotencyKey: idempotencyKey || `live_gift_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      message: message ? String(message).trim() : undefined,
    });
    return data?.data ?? data;
  },

  // ===== Advertisements & Banners =====
  async getAdvertisements({ placement = 'HOME_BANNER' } = {}) {
    try {
      const { data } = await client.get('/advertisements', { params: { placement } });
      return data?.data ?? data?.items ?? data ?? [];
    } catch {
      return [];
    }
  },

  async recordAdClick(adId) {
    if (!adId) return;
    try {
      await client.post(`/advertisements/${encodeURIComponent(adId)}/click`);
    } catch {
      // silent
    }
  },

  // ===== Settlement & Creator Redemption =====
  async getSettlementOverview() {
    try {
      const { data } = await client.get('/settlement/overview');
      return data?.data ?? data ?? {
        redeemableBalance: 0,
        pendingEarnings: 0,
        spendableBalance: 0,
        minSettlementPoints: 10000,
        taxRatePercent: 3.3,
        recentRequests: [],
      };
    } catch (e) {
      if (USE_DUMMY_AUTH) {
        return {
          redeemableBalance: 50000,
          pendingEarnings: 0,
          spendableBalance: 12000,
          minSettlementPoints: 10000,
          taxRatePercent: 3.3,
          recentRequests: [],
        };
      }
      throw normalizeError(e);
    }
  },

  async getPointBalance() {
    try {
      const { data } = await client.get('/store/point-balance');
      const balance = Number(data?.balance ?? data?.spendableBalance ?? 0);
      return { balance, ok: true };
    } catch {
      try {
        const overview = await this.getSettlementOverview();
        const balance = Number(overview?.spendableBalance ?? 0);
        return { balance, ok: true };
      } catch {
        return { balance: 1250, ok: false };
      }
    }
  },

  async requestSettlement({ pointsAmount, bankName, accountNumber, accountHolder, idCardNumberHash } = {}) {
    if (!pointsAmount || pointsAmount < 10000) {
      throw normalizeError(new Error('최소 환전 신청 수량은 10,000 꿀떡입니다.'));
    }
    if (!bankName || !accountNumber || !accountHolder) {
      throw normalizeError(new Error('은행명, 계좌번호, 예금주명을 모두 입력해 주세요.'));
    }
    const { data } = await client.post('/settlement/requests', {
      pointsAmount: Math.floor(Number(pointsAmount)),
      bankName: String(bankName).trim(),
      accountNumber: String(accountNumber).trim(),
      accountHolder: String(accountHolder).trim(),
      idCardNumberHash: idCardNumberHash ? String(idCardNumberHash).trim() : undefined,
    });
    return data?.data ?? data;
  },

  async getAnnouncements() {
    try {
      const { data } = await client.get('/announcements/active');
      const list = data?.data?.items || data?.data || data?.items || data;
      return Array.isArray(list) ? list : [];
    } catch (e) {
      if (USE_DUMMY_AUTH) {
        return [
          {
            id: 'ann-1',
            title: '🎉 모꼬(MOCCO) 신규 업데이트 안내: 클린 커뮤니티 & 실시간 활동',
            content: '안녕하세요, 모꼬 팀입니다!\n\n회원 여러분의 안전하고 즐거운 소통을 위해 24시간 실시간 모니터링 시스템과 유해 콘텐츠 필터링이 강화되었습니다.\n사진 및 미디어 피드를 통해 일상을 공유하고, 소중한 이웃과 따뜻한 선물을 나누어보세요.\n\n항상 모꼬를 이용해 주셔서 감사합니다.',
            isImportant: true,
            createdAt: new Date().toISOString(),
          },
          {
            id: 'ann-2',
            title: '💳 크리에이터 수익금 출금(정산) 정책 개정 안내',
            content: '크리에이터 포인트 환전은 최소 10,000 P부터 신청 가능하며, 중고거래/마켓 판매금은 비과세로 즉시 출금 신청이 가능합니다.\n계좌정보가 정확하지 않을 경우 반려될 수 있으니 등록된 본인 명의 계좌를 다시 한 번 확인해 주시기 바랍니다.',
            isImportant: false,
            createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
          },
        ];
      }
      return [];
    }
  },

  async getActivityNotifications() {
    try {
      const { data } = await client.get('/notifications/activity');
      const list = data?.data?.items || data?.data || data?.items || data;
      return Array.isArray(list) ? list : [];
    } catch (e) {
      if (USE_DUMMY_AUTH) {
        return [
          {
            id: 'mock-notif-1',
            type: 'gift',
            title: '🎁 이지수님에게서 선물이 도착했어요!',
            body: '[하트 팡팡] 선물 (+500 꿀떡)이 적립되었습니다.',
            createdAt: new Date(Date.now() - 15 * 60000).toISOString(),
            avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200',
            data: { points: 500, giftName: '하트 팡팡', senderAccountId: 'usr_mock_1' },
            isRead: false,
          },
          {
            id: 'mock-notif-2',
            type: 'chat',
            title: '💬 이지수님이 새로운 메시지를 보냈습니다',
            body: '오늘 저녁에 혹시 시간 괜찮으신가요? 차 한잔 해요!',
            createdAt: new Date(Date.now() - 45 * 60000).toISOString(),
            avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200',
            data: { chatId: 'c1', senderAccountId: 'usr_mock_1', senderNickname: '이지수' },
            isRead: false,
          },
          {
            id: 'mock-notif-3',
            type: 'follow',
            title: '✨ 박서아님이 회원님을 팔로우하기 시작했습니다',
            body: '새로운 소식과 일상을 공유하는 소중한 이웃이 생겼어요.',
            createdAt: new Date(Date.now() - 2 * 3600000).toISOString(),
            avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200',
            data: { senderAccountId: 'usr_mock_3', senderNickname: '박서아' },
            isRead: false,
          },
          {
            id: 'mock-notif-4',
            type: 'post_comment',
            title: '💬 정다은님이 게시물에 댓글을 남겼습니다',
            body: '"사진 분위기가 너무 따뜻하고 멋져요! 어디서 찍으셨나요? 📸"',
            createdAt: new Date(Date.now() - 5 * 3600000).toISOString(),
            avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=200',
            data: { postId: 'post-1', senderAccountId: 'usr_mock_4', senderNickname: '정다은' },
            isRead: true,
          },
          {
            id: 'mock-notif-5',
            type: 'visit',
            title: '👀 새로운 이웃이 프로필을 둘러보았습니다',
            body: '김민우님이 회원님의 프로필을 방문하여 관심을 표현했습니다.',
            createdAt: new Date(Date.now() - 7 * 3600000).toISOString(),
            avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200',
            data: { senderAccountId: 'usr_mock_2', senderNickname: '김민우' },
            isRead: true,
          },
          {
            id: 'mock-notif-6',
            type: 'post_like',
            title: '❤️ 강태호님이 회원님의 일상 피드를 좋아합니다',
            body: '봄맞이 산책 스냅 게시물에 하트 공감을 남겼습니다.',
            createdAt: new Date(Date.now() - 12 * 3600000).toISOString(),
            avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200',
            data: { postId: 'post-2', senderAccountId: 'usr_mock_5', senderNickname: '강태호' },
            isRead: true,
          },
          {
            id: 'mock-notif-7',
            type: 'settlement',
            title: '💳 출금 신청 상태 안내 (승인 완료)',
            body: '50,000P 출금 신청이 승인되어 48,350원이 등록된 계좌로 입금되었습니다.',
            createdAt: new Date(Date.now() - 86400000).toISOString(),
            data: { status: 'APPROVED', netAmount: 48350 },
            isRead: true,
          },
        ];
      }
      return [];
    }
  },

  async markAllNotificationsAsRead() {
    try {
      const { data } = await client.post('/notifications/read-all');
      return data?.data || { success: true };
    } catch (e) {
      return { success: true };
    }
  },

  // --- Live Streaming Methods ---
  async getLiveRooms() {
    try {
      const { data } = await client.get('/live/rooms');
      const list = Array.isArray(data?.data) ? data.data : (Array.isArray(data) ? data : []);
      return list.length > 0 ? list : DUMMY_LIVE_ROOMS;
    } catch (e) {
      return DUMMY_LIVE_ROOMS;
    }
  },

  async getActiveLiveRooms() {
    return this.getLiveRooms();
  },

  async getLiveRoomById(roomId) {
    return this.getLiveRoom(roomId);
  },

  async getLiveRoom(roomId) {
    if (!roomId) throw normalizeError(new Error('라이브 룸 ID가 필요합니다.'));
    const dummyRoom = DUMMY_LIVE_ROOMS.find((r) => r.id === roomId);
    try {
      const { data } = await client.get(`/live/rooms/${roomId}`);
      return data?.data || data;
    } catch (e) {
      if (dummyRoom) return dummyRoom;
      return {
        id: roomId,
        title: '모꼬 라이브 방송',
        category: 'talk',
        viewerCount: 1,
        totalLikes: 0,
        status: 'active',
        host: {
          id: 'user_test01',
          name: '테스터01(스트리머)',
          avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200',
        },
      };
    }
  },

  async endLiveRoom(roomId) {
    try {
      const { data } = await client.post(`/live/rooms/${roomId}/end`);
      return data?.data || data;
    } catch (e) {
      return { success: true };
    }
  },

  async joinLiveRoom(roomId, viewerKey) {
    const dummyRoom = DUMMY_LIVE_ROOMS.find((r) => r.id === roomId);
    try {
      const { data } = await client.post(`/live/rooms/${roomId}/join${viewerKey ? `?viewerKey=${viewerKey}` : ''}`);
      return data?.data || data;
    } catch (e) {
      const count = (dummyRoom?.viewerCount || 0) + 1;
      if (dummyRoom) dummyRoom.viewerCount = count;
      return { success: true, viewerCount: count };
    }
  },

  async leaveLiveRoom(roomId, viewerKey) {
    try {
      const { data } = await client.post(`/live/rooms/${roomId}/leave${viewerKey ? `?viewerKey=${viewerKey}` : ''}`);
      return data?.data || data;
    } catch (e) {
      return { success: true };
    }
  },

  async sendLiveGift(roomId, payload) {
    try {
      const { data } = await client.post(`/live/rooms/${roomId}/gift`, payload);
      return data?.data || data;
    } catch (e) {
      return { success: true, payload };
    }
  },

  async getPublicCompanyInfo() {
    const fallback = {
      brandEn: 'MOCCO',
      brandKo: '모꼬',
      companyName: '주식회사 모꼬글로벌',
      ceoName: '',
      bizNumber: '',
      ecommerceNumber: '',
      address: '',
      tel: '',
      fax: '',
      email: '',
      privacyOfficer: '',
    };
    try {
      const { data } = await client.get('/public/company-info');
      return { ...fallback, ...(data?.data || data || {}) };
    } catch {
      return fallback;
    }
  },
};

export default client;
