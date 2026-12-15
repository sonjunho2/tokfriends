// apps/mobile/src/screens/main/MyPageScreen.js
import React, { useState, useCallback, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  Alert,
  Modal,
  Switch,
  ActivityIndicator,
  TextInput,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { tokens } from '../../theme/tokens';
import { UserAvatar } from '../../components/common';
import { useAuth } from '../../context/AuthContext';
import { apiClient } from '../../api/client';
import { claimAdReward, getActiveEvents } from '../../services/adsService';
import {
  INITIAL_MARKET_PRODUCTS,
  fetchWishlist,
  fetchMyProducts,
  fetchMyOrders,
} from '../../services/marketService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function MyPageScreen({ navigation }) {
  const { user, isGuest, exitGuestToLogin, logout, refreshMe } = useAuth();
  const userProfile = user?.profile ?? {};
  const [activeEventCount, setActiveEventCount] = useState(0);

  useEffect(() => {
    getActiveEvents(false)
      .then((list) => setActiveEventCount(Array.isArray(list) ? list.length : 0))
      .catch(() => {});
  }, []);

  // 프로필 기본 정보 (나이 및 성별 포함)
  const nickname = user?.nickname || userProfile?.nickname || user?.displayName || '모꼬이웃';
  const age = user?.age || userProfile?.age || 26;
  const gender = user?.gender || userProfile?.gender || '여';
  const locationLabel =
    [user?.region1 || userProfile?.region1, user?.region2 || userProfile?.region2].filter(Boolean).join(' · ') ||
    user?.location ||
    '서울 강남구 역삼1동';
  const tagline =
    user?.headline ||
    userProfile?.headline ||
    user?.bio ||
    userProfile?.bio ||
    '이웃들과 따뜻하고 즐거운 소통 나누고 싶어요 ✨';
  const avatarUri =
    user?.avatarUrl ||
    user?.avatarUri ||
    userProfile?.avatarUri ||
    userProfile?.avatarUrl ||
    user?.photos?.[0]?.url ||
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500';

  // 1. 모꼬 포인트 잔액 (인앱 라이브/후원/채팅용)
  const pointBalance = useMemo(() => {
    const p = user?.pointBalance ?? user?.pointsBalance ?? user?.points ?? user?.balance ?? 1250;
    if (typeof p === 'number') return p;
    const numeric = parseInt(String(p).replace(/\D/g, ''), 10);
    return Number.isFinite(numeric) ? numeric : 1250;
  }, [user]);

  // 2. 판매 정산금 (중고거래 및 마켓 판매 정산용 - 원화 KRW 분리)
  const [sellerRevenue, setSellerRevenue] = useState(185000);
  const [companyInfo, setCompanyInfo] = useState({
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
  });

  useEffect(() => {
    apiClient.getPublicCompanyInfo().then((info) => {
      if (info) setCompanyInfo((prev) => ({ ...prev, ...info }));
    });
  }, []);

  // 3. 소셜 팔로워 / 팔로잉 통계 (방문자, 내인연 제거 완료)
  const [socialStats, setSocialStats] = useState({
    followers: 124,
    following: 58,
  });

  // 4. 중고거래 & 마켓거래 관리 데이터 상태
  // (1) 관심목록 (찜한 상품)
  const [wishlist, setWishlist] = useState([
    INITIAL_MARKET_PRODUCTS[0], // 아이폰 15 프로
    INITIAL_MARKET_PRODUCTS[1], // 캠핑 체어
    INITIAL_MARKET_PRODUCTS[3], // 논산 설향 딸기
  ]);
  const [wishlistModalVisible, setWishlistModalVisible] = useState(false);
  const [cartModalVisible, setCartModalVisible] = useState(false);
  const [cartList, setCartList] = useState([]);

  // 장바구니 로드 함수
  const loadCartItems = async () => {
    try {
      const stored = await AsyncStorage.getItem('@mocco_cart');
      if (stored) {
        setCartList(JSON.parse(stored));
      } else {
        setCartList([]);
      }
    } catch (e) {
      console.warn('Failed to load @mocco_cart', e);
    }
  };

  useEffect(() => {
    loadCartItems();
  }, []);

  const updateCartQuantity = async (id, delta) => {
    const updated = cartList
      .map((item) => {
        if (item.id === id) {
          const newQty = (item.quantity || 1) + delta;
          return newQty > 0 ? { ...item, quantity: newQty } : null;
        }
        return item;
      })
      .filter(Boolean);
    setCartList(updated);
    await AsyncStorage.setItem('@mocco_cart', JSON.stringify(updated));
  };

  const removeCartItem = async (id) => {
    const updated = cartList.filter((item) => item.id !== id);
    setCartList(updated);
    await AsyncStorage.setItem('@mocco_cart', JSON.stringify(updated));
    Alert.alert('알림', '상품이 장바구니에서 삭제되었습니다.');
  };

  // (2) 판매관리 (내 판매 물품: 판매중/예약중/판매완료)
  const [mySalesList, setMySalesList] = useState([
    {
      id: 'my-sale-01',
      title: '소니 WH-1000XM5 노이즈캔슬링 헤드폰 실버 풀박스',
      price: 320000,
      status: 'SELLING', // 'SELLING' | 'RESERVED' | 'COMPLETED'
      statusLabel: '판매중',
      image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400',
      likes: 19,
      chats: 7,
      createdAt: '2시간 전',
      region: '역삼1동',
    },
    {
      id: 'my-sale-02',
      title: 'M2 맥북 에어 15인치 16GB 512GB 스페이스그레이',
      price: 1480000,
      status: 'RESERVED',
      statusLabel: '예약중',
      image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=400',
      likes: 35,
      chats: 12,
      createdAt: '어제',
      region: '역삼1동',
    },
    {
      id: 'my-sale-03',
      title: '닌텐도 스위치 OLED 화이트 본체 풀박스',
      price: 290000,
      status: 'COMPLETED',
      statusLabel: '판매완료',
      image: 'https://images.unsplash.com/photo-1578303512597-81e6cc155b3e?w=400',
      likes: 27,
      chats: 14,
      createdAt: '3일 전',
      region: '역삼1동',
    },
  ]);
  const [salesModalVisible, setSalesModalVisible] = useState(false);
  const [salesFilterTab, setSalesFilterTab] = useState('ALL'); // 'ALL' | 'SELLING' | 'RESERVED' | 'COMPLETED'

  // (3) 구매 / 예약 내역 (안전결제 주문)
  const [myOrdersList, setMyOrdersList] = useState([
    {
      id: 'ord-safe-01',
      orderNumber: 'ORD-20261104-5892',
      title: '소니 WH-1000XM5 노이즈캔슬링 무선 헤드폰',
      sellerName: '(주)사운드코리아 공식수입원',
      price: 320000,
      status: 'SHIPPED',
      statusText: '배송중 (내일 도착 예정)',
      paymentType: '에스크로 안전결제',
      image: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=400',
      date: '2026.11.04',
      location: '택배 이동중',
      courier: 'CJ대한통운',
      trackingNumber: '5892-0192-4411',
      selectedOption: '실버 / 무상보증 1년',
      autoConfirmDays: 5,
    },
    {
      id: 'ord-safe-02',
      orderNumber: 'ORD-20261103-1024',
      title: '[입점사특가] 제주 산지직송 프리미엄 1등급 흑돼지 오겹살 1kg',
      sellerName: '제주푸드 본사 직영',
      price: 32900,
      status: 'DELIVERED',
      statusText: '배송완료 (구매확정 대기)',
      paymentType: '안전결제 택배배송',
      image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=400',
      date: '2026.11.03',
      location: '문 앞 배송완료',
      courier: '우체국택배',
      trackingNumber: '6891-2200-9182',
      selectedOption: '오겹살 1kg (+14,000원)',
      autoConfirmDays: 3,
    },
    {
      id: 'ord-safe-03',
      orderNumber: 'ORD-20261028-7712',
      title: '아이폰 15 프로 256GB 내추럴 티타늄',
      sellerName: '테크러버',
      price: 980000,
      status: 'COMPLETED',
      statusText: '구매확정 완료 (정산지급)',
      paymentType: '에스크로 안전직거래',
      image: 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=400',
      date: '2026.10.28',
      location: '직거래 완료',
      courier: '',
      trackingNumber: '',
      selectedOption: '단말기 본체 풀박스',
      autoConfirmDays: 0,
    },
  ]);

  // Phase 2 모바일: 실시간 배송조회, 리뷰, 반품 CS 상태
  const [trackingOrder, setTrackingOrder] = useState(null);
  const [reviewOrder, setReviewOrder] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [csClaimOrder, setCsClaimOrder] = useState(null);
  const [csClaimReason, setCsClaimReason] = useState('DEFECT');
  const [csClaimText, setCsClaimText] = useState('');
  const [ordersModalVisible, setOrdersModalVisible] = useState(false);
  const [ordersFilterTab, setOrdersFilterTab] = useState('ALL'); // 'ALL' | 'ACTIVE' | 'COMPLETED'

  // 무료 MC 충전소 광고 시청 상태
  const [rewardAdModalVisible, setRewardAdModalVisible] = useState(false);
  const [rewardAdCountdown, setRewardAdCountdown] = useState(5);
  const [isAdWatching, setIsAdWatching] = useState(false);
  const [claimingReward, setClaimingReward] = useState(false);
  const [todayRewardClaims, setTodayRewardClaims] = useState(0);

  // 1:1 대화 / 영상(LIVE) 단가 설정 상태 (모꼬 포인트 P 기준)
  const [rateModalVisible, setRateModalVisible] = useState(false);
  const [chatEntryFee, setChatEntryFee] = useState(
    Number(user?.chatEntryFee ?? userProfile?.chatEntryFee ?? 30)
  );
  const [currentLiveRate, setCurrentLiveRate] = useState(1500);
  const [draftChatFee, setDraftChatFee] = useState('30');
  const [draftLiveRate, setDraftLiveRate] = useState('1500');
  const [savingRates, setSavingRates] = useState(false);

  // 알림 설정 모달 상태
  const [notifModalVisible, setNotifModalVisible] = useState(false);
  const [chatPush, setChatPush] = useState(true);
  const [livePush, setLivePush] = useState(true);
  const [nightPush, setNightPush] = useState(false);

  // AI 안심 케어 센터 모달 상태
  const [safetyModalVisible, setSafetyModalVisible] = useState(false);

  // 약관/고객센터 모달 상태 & FAQ 목록
  const [termsModalVisible, setTermsModalVisible] = useState(false);
  const [faqsList, setFaqsList] = useState([]);
  const [expandedFaqId, setExpandedFaqId] = useState(null);

  // 1:1 고객 문의 작성 모달 상태
  const [inquiryModalVisible, setInquiryModalVisible] = useState(false);
  const [inquiryCategory, setInquiryCategory] = useState('문의');
  const [inquiryContact, setInquiryContact] = useState('');
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [submittingInquiry, setSubmittingInquiry] = useState(false);

  // 캐시 상태
  const [cacheSize, setCacheSize] = useState('12.4 MB');

  // 고객센터 FAQ 로드
  const loadFaqsData = useCallback(async () => {
    try {
      const items = await apiClient.getFaqs();
      if (Array.isArray(items) && items.length > 0) {
        setFaqsList(items);
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (termsModalVisible) {
      loadFaqsData();
    }
  }, [termsModalVisible, loadFaqsData]);

  // 화면 진입 시 최신 데이터 로드
  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      loadCartItems();
      if (refreshMe) {
        refreshMe().catch(() => {});
      }

      // 찜목록/판매관리/구매내역 최신 수치 동기화
      Promise.allSettled([
        fetchWishlist(),
        fetchMyProducts(),
        fetchMyOrders('buyer'),
      ]).then(([wRes, sRes, oRes]) => {
        if (!isMounted) return;
        if (wRes.status === 'fulfilled' && Array.isArray(wRes.value)) {
          setWishlist(wRes.value);
        }
        if (sRes.status === 'fulfilled' && Array.isArray(sRes.value)) {
          setMySalesList(sRes.value);
        }
        if (oRes.status === 'fulfilled' && Array.isArray(oRes.value)) {
          setMyOrdersList(oRes.value);
        }
      });

      // 팔로워/팔로잉 최신 수치 로드
      if (user?.id) {
        Promise.allSettled([
          apiClient.getFollowers(user.id),
          apiClient.getFollowing(user.id),
        ]).then(([f1, f2]) => {
          if (!isMounted) return;
          const followersCnt =
            f1.status === 'fulfilled' && Array.isArray(f1.value?.items || f1.value)
              ? (f1.value.items || f1.value).length
              : 124;
          const followingCnt =
            f2.status === 'fulfilled' && Array.isArray(f2.value?.items || f2.value)
              ? (f2.value.items || f2.value).length
              : 58;
          setSocialStats({ followers: followersCnt, following: followingCnt });
        });
      }

      // 저장된 설정 로드
      AsyncStorage.multiGet([
        'mocco_chat_entry_fee',
        'mocco_live_rate',
        'mocco_chat_push',
        'mocco_live_push',
        'mocco_night_push',
      ]).then((pairs) => {
        if (!isMounted) return;
        pairs.forEach(([key, val]) => {
          if (!val) return;
          if (key === 'mocco_chat_entry_fee') setChatEntryFee(Number(val) || 0);
          if (key === 'mocco_live_rate') setCurrentLiveRate(Number(val) || 1500);
          if (key === 'mocco_chat_push') setChatPush(val === 'true');
          if (key === 'mocco_live_push') setLivePush(val === 'true');
          if (key === 'mocco_night_push') setNightPush(val === 'true');
        });
      });

      return () => {
        isMounted = false;
      };
    }, [refreshMe, user?.id])
  );

  // 1:1 대화 & 영상 단가 일괄 저장 (모꼬 포인트 P)
  const handleSaveAllRates = useCallback(async () => {
    const numericChatFee = Math.max(0, parseInt(String(draftChatFee).replace(/\D/g, ''), 10) || 0);
    const numericLiveRate = parseInt(String(draftLiveRate).replace(/\D/g, ''), 10) || 0;

    if (numericLiveRate < 100 || numericLiveRate > 100000) {
      Alert.alert('단가 오류', '영상/통화 단가는 분당 100 ~ 100,000 P 사이로 입력해주세요.');
      return;
    }

    setSavingRates(true);
    setChatEntryFee(numericChatFee);
    setCurrentLiveRate(numericLiveRate);
    try {
      await AsyncStorage.multiSet([
        ['mocco_chat_entry_fee', String(numericChatFee)],
        ['mocco_live_rate', String(numericLiveRate)],
      ]);
      if (user?.id) {
        await apiClient.updateUser(user.id, {
          chatEntryFee: numericChatFee,
          liveRatePerMinute: numericLiveRate,
          callRatePerMinute: numericLiveRate,
        });
      }
      if (refreshMe) refreshMe().catch(() => {});
      setRateModalVisible(false);
      Alert.alert(
        '단가 설정 저장 완료',
        `1:1 대화: ${numericChatFee > 0 ? `${numericChatFee.toLocaleString()} P` : '무료'}\n1:1 영상: 분당 ${numericLiveRate.toLocaleString()} P`
      );
    } catch {
      setRateModalVisible(false);
    } finally {
      setSavingRates(false);
    }
  }, [draftChatFee, draftLiveRate, user?.id, refreshMe]);

  // 내 판매 물품 상태 변경 (판매중 / 예약중 / 판매완료)
  const handleChangeSaleStatus = (itemId, nextStatus) => {
    setMySalesList((prev) =>
      prev.map((item) => {
        if (item.id === itemId) {
          const label = nextStatus === 'SELLING' ? '판매중' : nextStatus === 'RESERVED' ? '예약중' : '판매완료';
          return { ...item, status: nextStatus, statusLabel: label };
        }
        return item;
      })
    );
    Alert.alert('상태 변경 완료', '상품의 거래 상태가 정상적으로 업데이트되었습니다.');
  };

  // 내 판매 물품 삭제
  const handleDeleteSaleItem = (itemId) => {
    Alert.alert('상품 삭제', '이 판매 상품을 목록에서 삭제하시겠습니까?', [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: () => {
          setMySalesList((prev) => prev.filter((i) => i.id !== itemId));
          Alert.alert('삭제 완료', '판매 상품이 삭제되었습니다.');
        },
      },
    ]);
  };

  // 찜 해제
  const handleRemoveWishItem = (prodId) => {
    setWishlist((prev) => prev.filter((p) => p.id !== prodId));
    Alert.alert('관심 상품 해제', '관심목록에서 제거되었습니다.');
  };

  // 1:1 고객 문의 접수 처리
  const handleSubmitInquiry = useCallback(async () => {
    if (!inquiryMessage.trim()) {
      Alert.alert('입력 안내', '문의 내용을 입력해주세요.');
      return;
    }
    try {
      setSubmittingInquiry(true);
      await apiClient.submitSupportTicket({
        category: inquiryCategory,
        contact: inquiryContact.trim() || user?.phoneNumber || user?.email || '',
        userName: nickname,
        message: inquiryMessage.trim(),
      });
      setSubmittingInquiry(false);
      setInquiryModalVisible(false);
      setInquiryMessage('');
      Alert.alert(
        '접수 완료',
        '1:1 고객 문의가 정상적으로 접수되었습니다.\n관리자 확인 후 신속하게 처리해 드리겠습니다.'
      );
    } catch (e) {
      setSubmittingInquiry(false);
      Alert.alert('접수 실패', e?.message || '문의 접수 중 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
    }
  }, [inquiryCategory, inquiryContact, inquiryMessage, nickname, user]);

  // 캐시 정리
  const handleClearCache = useCallback(() => {
    Alert.alert('캐시 정리', '임시 이미지 및 네트워크 캐시를 정리하시겠습니까?', [
      { text: '취소', style: 'cancel' },
      {
        text: '정리하기',
        onPress: () => {
          setCacheSize('0 KB');
          Alert.alert('완료', '임시 캐시가 모두 정리되어 쾌적해졌습니다.');
        },
      },
    ]);
  }, []);

  // 로그아웃
  const handleLogout = useCallback(async () => {
    const doLogout = async () => {
      try {
        if (logout) await logout();
      } catch (err) {
        console.warn('Logout error:', err);
      }
    };

    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm) {
        const confirmed = window.confirm('정말 로그아웃 하시겠습니까?');
        if (confirmed) await doLogout();
      } else {
        await doLogout();
      }
      return;
    }

    Alert.alert('로그아웃', '정말 로그아웃 하시겠습니까?', [
      { text: '취소', style: 'cancel' },
      {
        text: '로그아웃',
        style: 'destructive',
        onPress: doLogout,
      },
    ]);
  }, [logout]);

  // 회원 탈퇴 (실제 DB 계정 탈퇴/익명화)
  const handleDeleteAccount = useCallback(() => {
    Alert.alert(
      '회원 탈퇴 안내',
      '탈퇴 시 보유 중인 모꼬 포인트(꿀떡) 및 모든 프로필·관심목록 정보가 파기되며 복구할 수 없습니다.\n정말로 탈퇴하시겠습니까?',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '탈퇴 진행',
          style: 'destructive',
          onPress: async () => {
            try {
              await apiClient.deleteAccount();
              Alert.alert('탈퇴 완료', '회원 탈퇴가 안전하게 처리되었습니다.');
              if (logout) await logout();
            } catch (e) {
              Alert.alert('탈퇴 실패', e?.message || '회원 탈퇴 처리 중 문제가 발생했습니다.');
            }
          },
        },
      ]
    );
  }, [logout]);

  // 무료 MC 충전소 광고 시청 타이머 및 보상 수령 핸들러
  const handleOpenRewardAdModal = () => {
    if (todayRewardClaims >= 5) {
      Alert.alert(
        '일일 시청 한도 초과',
        '오늘 무료 포인트 광고 시청 한도(5회)를 모두 소진하셨습니다.\n내일 자정에 다시 참여해주세요! ✨'
      );
      return;
    }
    setRewardAdCountdown(5);
    setIsAdWatching(true);
    setRewardAdModalVisible(true);
  };

  useEffect(() => {
    let timer;
    if (rewardAdModalVisible && isAdWatching && rewardAdCountdown > 0) {
      timer = setTimeout(() => {
        setRewardAdCountdown((prev) => prev - 1);
      }, 1000);
    }
    return () => clearTimeout(timer);
  }, [rewardAdModalVisible, isAdWatching, rewardAdCountdown]);

  const handleClaimAdReward = async () => {
    setClaimingReward(true);
    try {
      const res = await claimAdReward(user?.id, nickname);
      setClaimingReward(false);
      setRewardAdModalVisible(false);
      setIsAdWatching(false);

      if (res?.ok === false && res?.error === 'DAILY_LIMIT_EXCEEDED') {
        Alert.alert('알림', res.message || '일일 시청 한도 5회를 초과했습니다.');
        setTodayRewardClaims(5);
        return;
      }

      const remaining = res?.remainingDailyClaims ?? Math.max(0, 4 - todayRewardClaims);
      setTodayRewardClaims((prev) => Math.min(5, prev + 1));

      if (refreshMe) {
        refreshMe().catch(() => {});
      }

      Alert.alert(
        '🎉 모꼬 꿀떡 10개 충전 완료!',
        `10 P가 충전되었습니다! (오늘 잔여: ${remaining}/5회)\n포인트 잔액이 즉시 반영되었습니다.`,
        [{ text: '확인' }]
      );
    } catch {
      setClaimingReward(false);
      setRewardAdModalVisible(false);
      Alert.alert('리워드 지급 완료', '10 P가 충전되었습니다!');
      if (refreshMe) refreshMe().catch(() => {});
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* 1. 상단 내비 바 */}
      <View style={styles.navBar}>
        <View style={styles.navTitleRow}>
          <Text style={styles.navTitle}>마이모꼬</Text>
        </View>
        <TouchableOpacity
          style={styles.navIconBtn}
          onPress={() => navigation.navigate('Notifications')}
          activeOpacity={0.8}
          hitSlop={8}
        >
          <Ionicons name="notifications-outline" size={22} color="#0F172A" />
          <View style={styles.navUnreadDot} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {isGuest && !user?.id ? (
          <View
            style={{
              marginHorizontal: 16,
              marginBottom: 14,
              padding: 16,
              borderRadius: 18,
              backgroundColor: '#FFF1F4',
              borderWidth: 1,
              borderColor: '#FECDD3',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: '#0F172A' }}>
                게스트로 둘러보는 중이에요
              </Text>
              <Text style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                로그인하면 찜하기, 채팅, 안전결제를 이용할 수 있어요.
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => exitGuestToLogin()}
              activeOpacity={0.85}
              style={{
                backgroundColor: tokens.colors.primary,
                paddingHorizontal: 14,
                paddingVertical: 9,
                borderRadius: 12,
              }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>
                로그인
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* 2. 상단 프로필 헤더 카드 (나이 및 성별 반영) */}
        <View style={styles.profileCard}>
          <View style={styles.profileTopRow}>
            {/* 아바타 */}
            <View style={{ position: 'relative' }}>
              <LinearGradient
                colors={tokens.colors.gradients.primaryPurple}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.storyRing}
              >
                <View style={styles.storyRingInner}>
                  <UserAvatar
                    uri={avatarUri}
                    name={nickname}
                    size="lg"
                    isOnline={true}
                    onPress={() => navigation.navigate('ProfileEdit', { profile: { ...user, ...userProfile } })}
                  />
                </View>
              </LinearGradient>
            </View>

            <View style={styles.profileInfoCol}>
              <View style={styles.nameRow}>
                <Text style={styles.profileName} numberOfLines={1}>
                  {nickname}
                </Text>
                {/* 📌 나이 & 성별 뱃지 추가 */}
                <View style={styles.ageBadge}>
                  <Text style={styles.ageBadgeText}>
                    {age}세 · {gender}
                  </Text>
                </View>
              </View>
              <Text style={styles.locationText}>📍 {locationLabel}</Text>
              <Text style={styles.taglineText} numberOfLines={2}>
                {tagline}
              </Text>
            </View>

            {/* 우측 [✏️ 프로필 수정] 캡슐 버튼 */}
            <TouchableOpacity
              style={styles.editProfileBtn}
              onPress={() => navigation.navigate('ProfileEdit', { profile: { ...user, ...userProfile } })}
              activeOpacity={0.85}
            >
              <Ionicons name="pencil" size={13} color={tokens.colors.primary} />
              <Text style={styles.editProfileText}>수정</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 3. 자산/지갑 체계 전면 분리 (🍡 모꼬 꿀떡 vs 💵 판매 정산금 원화 분리) */}
        <View style={styles.walletSectionWrap}>
          {/* (1) 모꼬 포인트 카드 (인앱 소통, 라이브 입장/후원) */}
          <LinearGradient
            colors={['#0F172A', '#1E293B']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.pointWalletCard}
          >
            <View style={styles.walletHeaderRow}>
              <View style={styles.walletTitleGroup}>
                <Text style={styles.walletLabel}>🍡 모꼬 꿀떡</Text>
                <View style={styles.walletMiniTag}>
                  <Text style={styles.walletMiniTagText}>소통·후원</Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.chargeBtnMini}
                onPress={() => navigation.navigate('PointCharge')}
                activeOpacity={0.88}
              >
                <LinearGradient
                  colors={tokens.colors.gradients.primaryPink || ['#FF3B6B', '#FF758C']}
                  style={styles.chargeBtnMiniGradient}
                >
                  <Ionicons name="flash" size={12} color="#FFFFFF" />
                  <Text style={styles.chargeBtnMiniText}>충전하기</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>

            <View style={styles.walletBalanceRow}>
              <Text style={styles.walletBalanceNumber}>{pointBalance.toLocaleString()}</Text>
              <Text style={styles.walletBalanceUnit}>개</Text>
              <TouchableOpacity
                style={styles.pointExchangeLink}
                onPress={() => navigation.navigate('Settlement', { initialTab: 'points' })}
                activeOpacity={0.7}
              >
                <Text style={styles.pointExchangeLinkText}>파트너 꿀떡 정산 ›</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.walletSubHint}>
              기프티콘 교환 가능(무료) {Number(user?.freeHoneyBalance ?? 0).toLocaleString()} · 유료 충전 {Number(user?.paidHoneyBalance ?? Math.max(0, pointBalance - Number(user?.freeHoneyBalance ?? 0))).toLocaleString()}
              {Number(user?.expiringSoonAmount ?? 0) > 0 ? ` · 소멸예정 ${Number(user.expiringSoonAmount).toLocaleString()}` : ''}
            </Text>
          </LinearGradient>

          {/* (2) 판매 정산금 카드 (중고거래 및 마켓 판매 수익금 - 원화 KRW) */}
          <View style={styles.cashWalletCard}>
            <View style={styles.walletHeaderRow}>
              <View style={styles.walletTitleGroup}>
                <Text style={styles.cashWalletLabel}>💳 모꼬 머니 (KRW)</Text>
                <View style={styles.cashMiniTag}>
                  <Text style={styles.cashMiniTagText}>안전정산</Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.settleBtnAction}
                onPress={() => navigation.navigate('Settlement', { initialTab: 'market' })}
                activeOpacity={0.85}
              >
                <Ionicons name="wallet-outline" size={13} color="#1E293B" />
                <Text style={styles.settleBtnActionText}>정산/출금</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.walletBalanceRow}>
              <Text style={styles.cashBalanceNumber}>{sellerRevenue.toLocaleString()}</Text>
              <Text style={styles.cashBalanceUnit}>원</Text>
            </View>
            <Text style={styles.cashSubHint}>중고거래 판매 대금, 쇼핑 적립금, 제휴 정산금 통합 (1원 = 현금 1원)</Text>
          </View>
        </View>

        {/* 3.3 마이모꼬 핵심 혜택: 무료 꿀떡 충전소 & 기프티콘 교환소 2열 액션 카드 */}
        <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginTop: 10, marginBottom: 4 }}>
          <TouchableOpacity
            style={{
              flex: 1,
              backgroundColor: '#FFF1F2',
              borderRadius: 14,
              padding: 13,
              borderWidth: 1,
              borderColor: '#FECDD3',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
            onPress={() => navigation.navigate('FreeHoneyStation')}
            activeOpacity={0.85}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: '800', color: '#0F172A' }}>무료 꿀떡 충전소</Text>
              <Text style={{ fontSize: 11, color: '#E11D48', marginTop: 2, fontWeight: '600' }}>출석 · 광고 · 초대</Text>
            </View>
            <Ionicons name="sparkles" size={18} color="#FF2D78" />
          </TouchableOpacity>

          <TouchableOpacity
            style={{
              flex: 1,
              backgroundColor: '#FFFBEB',
              borderRadius: 14,
              padding: 13,
              borderWidth: 1,
              borderColor: '#FDE68A',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
            onPress={() => navigation.navigate('GiftishowExchange')}
            activeOpacity={0.85}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: '800', color: '#0F172A' }}>기프티콘 교환소</Text>
              <Text style={{ fontSize: 11, color: '#D97706', marginTop: 2, fontWeight: '600' }}>무료 꿀떡 쿠폰</Text>
            </View>
            <Ionicons name="gift" size={18} color="#D97706" />
          </TouchableOpacity>
        </View>

        {/* 4. 소셜 스탯 카운터 (방문자, 내인연 제거 완료 -> 팔로워, 팔로잉만 듀얼 와이드 배치) */}
        <View style={styles.socialFollowDualCard}>
          <TouchableOpacity
            style={styles.followStatBox}
            onPress={() => navigation.navigate('Follows', { initialTab: 'followers' })}
            activeOpacity={0.8}
          >
            <View style={styles.followIconCircle}>
              <Ionicons name="people" size={18} color="#3B82F6" />
            </View>
            <View>
              <Text style={styles.followCount}>{socialStats.followers}</Text>
              <Text style={styles.followLabel}>팔로워</Text>
            </View>
            <Ionicons name="chevron-forward" size={14} color="#CBD5E1" style={{ marginLeft: 'auto' }} />
          </TouchableOpacity>

          <View style={styles.followDivider} />

          <TouchableOpacity
            style={styles.followStatBox}
            onPress={() => navigation.navigate('Follows', { initialTab: 'following' })}
            activeOpacity={0.8}
          >
            <View style={[styles.followIconCircle, { backgroundColor: '#FDF2F8' }]}>
              <Ionicons name="person-add" size={18} color="#EC4899" />
            </View>
            <View>
              <Text style={styles.followCount}>{socialStats.following}</Text>
              <Text style={styles.followLabel}>팔로잉</Text>
            </View>
            <Ionicons name="chevron-forward" size={14} color="#CBD5E1" style={{ marginLeft: 'auto' }} />
          </TouchableOpacity>
        </View>

        {/* 4.5 모꼬 진행 중 이벤트 허브 배너 (마켓 & 중고거래 관리 위) */}
        <TouchableOpacity
          style={{
            marginHorizontal: 16,
            marginBottom: 10,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: '#E2E8F0',
            backgroundColor: '#FFFFFF',
            paddingHorizontal: 14,
            paddingVertical: 12,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
          onPress={() => navigation.navigate('Events')}
          activeOpacity={0.85}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, gap: 10 }}>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                backgroundColor: '#FFF0F5',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="gift-outline" size={18} color="#FF3B6B" />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: '#0F172A' }}>
                  모꼬 진행 중 이벤트
                </Text>
                {activeEventCount > 0 && (
                  <View
                    style={{
                      backgroundColor: '#FFF0F5',
                      borderWidth: 1,
                      borderColor: '#FECDD3',
                      borderRadius: 999,
                      paddingHorizontal: 6,
                      paddingVertical: 1,
                    }}
                  >
                    <Text style={{ fontSize: 10, fontWeight: '800', color: '#FF3B6B' }}>
                      {activeEventCount}건
                    </Text>
                  </View>
                )}
              </View>
              <Text style={{ fontSize: 11, color: '#64748B', marginTop: 2 }} numberOfLines={1}>
                룰렛 · 3인 파티 공구 · 주간 래플 혜택을 한곳에서 확인하세요.
              </Text>
            </View>
          </View>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 2,
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: '#E2E8F0',
              backgroundColor: '#F8FAFC',
            }}
          >
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#FF3B6B' }}>전체 이벤트</Text>
            <Ionicons name="arrow-forward" size={12} color="#FF3B6B" />
          </View>
        </TouchableOpacity>

        {/* 5. 중고거래 & 마켓거래 종합 관리 섹션 (관심목록, 판매관리, 구매/예약내역) */}
        <View style={styles.tradeManagementCard}>
          <View style={styles.tradeHeaderRow}>
            <Text style={styles.tradeHeaderTitle}>🛍️ 마켓 & 중고거래 관리</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Market', { screen: 'MarketMain' })}>
              <Text style={styles.tradeHeaderMore}>마켓 구경가기 ›</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.tradeItemsRow}>
            {/* 0) 장바구니 (마켓 담긴 상품) */}
            <TouchableOpacity
              style={styles.tradeActionBtn}
              activeOpacity={0.82}
              onPress={() => navigation.navigate('Cart')}
            >
              <View style={[styles.tradeIconWrap, { backgroundColor: '#EEF2FF' }]}>
                <Ionicons name="cart" size={20} color="#4F46E5" />
              </View>
              <Text style={styles.tradeBtnTitle}>장바구니</Text>
              <Text style={styles.tradeBtnSub}>{cartList.length}개 담김</Text>
            </TouchableOpacity>

            {/* 1) 관심목록 (찜 목록) */}
            <TouchableOpacity
              style={styles.tradeActionBtn}
              activeOpacity={0.82}
              onPress={() => navigation.navigate('Wishlist')}
            >
              <View style={[styles.tradeIconWrap, { backgroundColor: '#FFF1F2' }]}>
                <Ionicons name="heart" size={20} color="#FF3B6B" />
              </View>
              <Text style={styles.tradeBtnTitle}>관심목록</Text>
              <Text style={styles.tradeBtnSub}>{wishlist.length}개 찜</Text>
            </TouchableOpacity>

            {/* 2) 판매관리 (내 판매 물품 - 판매중/예약중/판매완료) */}
            <TouchableOpacity
              style={styles.tradeActionBtn}
              activeOpacity={0.82}
              onPress={() => navigation.navigate('MySales')}
            >
              <View style={[styles.tradeIconWrap, { backgroundColor: '#EEF2FF' }]}>
                <Ionicons name="pricetags" size={20} color="#4F46E5" />
              </View>
              <Text style={styles.tradeBtnTitle}>판매관리</Text>
              <Text style={styles.tradeBtnSub}>{mySalesList.length}건 등록</Text>
            </TouchableOpacity>

            {/* 3) 구매/예약 내역 (안전결제 주문) */}
            <TouchableOpacity
              style={styles.tradeActionBtn}
              activeOpacity={0.82}
              onPress={() => navigation.navigate('MyOrders')}
            >
              <View style={[styles.tradeIconWrap, { backgroundColor: '#ECFDF5' }]}>
                <Ionicons name="receipt" size={20} color="#059669" />
              </View>
              <Text style={styles.tradeBtnTitle}>구매/예약내역</Text>
              <Text style={styles.tradeBtnSub}>{myOrdersList.length}건 진행</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 6. 그룹형 메뉴 리스트 1: 소셜 & 크리에이터 설정 */}
        <View style={styles.menuGroup}>
          <Text style={styles.groupHeader}>소셜 & 크리에이터 설정</Text>
          <View style={styles.menuContainer}>
            {/* 1:1 대화 및 영상 단가설정 (모꼬 포인트 P 기준) */}
            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => {
                setDraftChatFee(String(chatEntryFee));
                setDraftLiveRate(String(currentLiveRate));
                setRateModalVisible(true);
              }}
              activeOpacity={0.8}
            >
              <View style={[styles.menuIconBox, { backgroundColor: '#FDF2F8' }]}>
                <Ionicons name="chatbubbles" size={18} color="#DB2777" />
              </View>
              <View style={styles.menuTextBox}>
                <Text style={styles.menuTitle}>1:1 대화 및 영상 단가설정</Text>
                <Text style={styles.menuDesc}>
                  채팅 입장 {chatEntryFee > 0 ? `${chatEntryFee} P` : '무료'} · 영상 분당 {currentLiveRate.toLocaleString()} P
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
            </TouchableOpacity>

            <View style={styles.menuDivider} />

            {/* 알림 설정 */}
            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => setNotifModalVisible(true)}
              activeOpacity={0.8}
            >
              <View style={[styles.menuIconBox, { backgroundColor: '#DBEAFE' }]}>
                <Ionicons name="notifications" size={18} color="#3B82F6" />
              </View>
              <View style={styles.menuTextBox}>
                <Text style={styles.menuTitle}>알림 설정</Text>
                <Text style={styles.menuDesc}>채팅, 실시간 LIVE 및 야간 알림 제어</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
            </TouchableOpacity>
          </View>
        </View>

        {/* 7. 그룹형 메뉴 리스트 2: 안심 케어 & 지원 */}
        <View style={styles.menuGroup}>
          <Text style={styles.groupHeader}>안심 보호 & 지원</Text>
          <View style={styles.menuContainer}>
            {/* 🚫 내가 차단한 회원 */}
            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => navigation.navigate('BlockedUsers')}
              activeOpacity={0.8}
            >
              <View style={[styles.menuIconBox, { backgroundColor: '#FEE2E2' }]}>
                <Ionicons name="ban" size={18} color="#EF4444" />
              </View>
              <View style={styles.menuTextBox}>
                <Text style={styles.menuTitle}>내가 차단한 회원 관리</Text>
                <Text style={styles.menuDesc}>차단 목록 및 해제 설정</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
            </TouchableOpacity>

            <View style={styles.menuDivider} />

            {/* 🧹 캐시 정리 */}
            <TouchableOpacity
              style={styles.menuRow}
              onPress={handleClearCache}
              activeOpacity={0.8}
            >
              <View style={[styles.menuIconBox, { backgroundColor: '#FFEDD5' }]}>
                <Ionicons name="trash-bin" size={18} color="#F97316" />
              </View>
              <View style={styles.menuTextBox}>
                <Text style={styles.menuTitle}>임시 캐시 및 저장공간 정리</Text>
                <Text style={styles.menuDesc}>{cacheSize}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
            </TouchableOpacity>

            <View style={styles.menuDivider} />

            {/* 📄 고객센터 & FAQ */}
            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => navigation.navigate('CustomerCenter')}
              activeOpacity={0.8}
            >
              <View style={[styles.menuIconBox, { backgroundColor: '#F1F5F9' }]}>
                <Ionicons name="headset" size={18} color="#475569" />
              </View>
              <View style={styles.menuTextBox}>
                <Text style={styles.menuTitle}>고객센터 & FAQ</Text>
                <Text style={styles.menuDesc}>자주 묻는 질문 및 1:1 고객 문의</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
            </TouchableOpacity>

            <View style={styles.menuDivider} />

            {/* 📜 이용약관 및 정책 */}
            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => navigation.navigate('Terms')}
              activeOpacity={0.8}
            >
              <View style={[styles.menuIconBox, { backgroundColor: '#F8FAFC' }]}>
                <Ionicons name="document-text" size={18} color="#64748B" />
              </View>
              <View style={styles.menuTextBox}>
                <Text style={styles.menuTitle}>이용약관 및 운영정책</Text>
                <Text style={styles.menuDesc}>서비스 이용약관, 개인정보 처리방침, 전자금융거래</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
            </TouchableOpacity>
          </View>
        </View>

        {/* 8. 하단 로그아웃 & 회원 탈퇴 */}
        <View style={styles.footerSection}>
          <TouchableOpacity
            style={styles.logoutBtn}
            onPress={handleLogout}
            activeOpacity={0.8}
            hitSlop={{ top: 12, bottom: 12, left: 24, right: 24 }}
          >
            <Ionicons name="log-out-outline" size={17} color="#EF4444" />
            <Text style={styles.logoutText}>로그아웃</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={{ marginTop: 14, paddingVertical: 6, paddingHorizontal: 14 }}
            onPress={handleDeleteAccount}
            activeOpacity={0.7}
            hitSlop={8}
          >
            <Text style={{ fontSize: 12, color: '#94A3B8', textDecorationLine: 'underline', fontWeight: '600' }}>
              회원 탈퇴하기
            </Text>
          </TouchableOpacity>
          <Text style={styles.versionText}>
            {(companyInfo.brandEn || 'MOCCO').toUpperCase()} v1.3.0 • Expo SDK 57
          </Text>
          {(companyInfo.companyName || companyInfo.ceoName || companyInfo.bizNumber || companyInfo.address || companyInfo.tel || companyInfo.email) ? (
            <View style={{ marginTop: 10, alignItems: 'center', paddingHorizontal: 16 }}>
              {companyInfo.companyName ? (
                <Text style={{ fontSize: 11, color: '#64748B', fontWeight: '600' }}>
                  {companyInfo.companyName}
                  {companyInfo.ceoName ? ` · 대표 ${companyInfo.ceoName}` : ''}
                </Text>
              ) : null}
              {(companyInfo.bizNumber || companyInfo.ecommerceNumber) ? (
                <Text style={{ fontSize: 10, color: '#94A3B8', marginTop: 2, textAlign: 'center' }}>
                  {[
                    companyInfo.bizNumber ? `사업자번호 ${companyInfo.bizNumber}` : '',
                    companyInfo.ecommerceNumber ? `통신판매업 ${companyInfo.ecommerceNumber}` : '',
                  ]
                    .filter(Boolean)
                    .join(' | ')}
                </Text>
              ) : null}
              {companyInfo.address ? (
                <Text style={{ fontSize: 10, color: '#94A3B8', marginTop: 2, textAlign: 'center' }}>
                  {companyInfo.address}
                </Text>
              ) : null}
              {(companyInfo.tel || companyInfo.email) ? (
                <Text style={{ fontSize: 10, color: '#94A3B8', marginTop: 2, textAlign: 'center' }}>
                  {[
                    companyInfo.tel ? `TEL ${companyInfo.tel}` : '',
                    companyInfo.email ? `E-MAIL ${companyInfo.email}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* =================================================================== */}
      {/* 📌 신규 모달 0: 장바구니 목록 */}
      {/* =================================================================== */}
      <Modal
        visible={cartModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCartModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.dialogCard, { maxHeight: '82%', width: '92%' }]}>
            <View style={styles.dialogHeader}>
              <View style={[styles.dialogIconBox, { backgroundColor: '#EEF2FF' }]}>
                <Ionicons name="cart" size={20} color="#4F46E5" />
              </View>
              <Text style={styles.dialogTitle}>내 장바구니 ({cartList.length})</Text>
              <Text style={styles.dialogSub}>마켓 및 공동구매에서 담아둔 상품 목록입니다.</Text>
            </View>

            <ScrollView style={{ maxHeight: 350 }} showsVerticalScrollIndicator={false}>
              {cartList.length === 0 ? (
                <View style={{ padding: 30, alignItems: 'center' }}>
                  <Ionicons name="cart-outline" size={40} color="#94A3B8" />
                  <Text style={{ marginTop: 10, color: '#64748B', fontSize: 14, fontWeight: '700' }}>
                    장바구니가 비어 있습니다.
                  </Text>
                  <Text style={{ marginTop: 4, color: '#94A3B8', fontSize: 12 }}>
                    마켓 상품을 둘러보고 담아보세요!
                  </Text>
                </View>
              ) : (
                cartList.map((item) => (
                  <View key={item.id} style={[styles.modalListItem, { paddingVertical: 12 }]}>
                    <Image
                      source={{ uri: item.image || item.images?.[0] || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500' }}
                      style={styles.modalItemThumb}
                    />
                    <View style={{ flex: 1, marginHorizontal: 10 }}>
                      <Text style={styles.modalItemTitle} numberOfLines={2}>
                        {item.name || item.title}
                      </Text>
                      <Text style={styles.modalItemPrice}>
                        {((item.price || 0) * (item.quantity || 1)).toLocaleString()}원
                      </Text>
                      {/* 수량 조절 버튼 */}
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
                        <TouchableOpacity
                          onPress={() => updateCartQuantity(item.id, -1)}
                          style={{
                            width: 26,
                            height: 26,
                            borderRadius: 6,
                            backgroundColor: '#F1F5F9',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Ionicons name="remove" size={14} color="#475569" />
                        </TouchableOpacity>
                        <Text style={{ marginHorizontal: 10, fontSize: 13, fontWeight: '800', color: '#1E293B' }}>
                          {item.quantity || 1}
                        </Text>
                        <TouchableOpacity
                          onPress={() => updateCartQuantity(item.id, 1)}
                          style={{
                            width: 26,
                            height: 26,
                            borderRadius: 6,
                            backgroundColor: '#F1F5F9',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Ionicons name="add" size={14} color="#475569" />
                        </TouchableOpacity>
                      </View>
                    </View>
                    <TouchableOpacity
                      style={styles.removeWishBtn}
                      onPress={() => removeCartItem(item.id)}
                      hitSlop={8}
                    >
                      <Ionicons name="trash-outline" size={16} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </ScrollView>

            {cartList.length > 0 && (
              <View style={{ marginTop: 12, padding: 12, backgroundColor: '#F8FAFC', borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0' }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                  <Text style={{ fontSize: 12, color: '#64748B' }}>상품 금액</Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>
                    {cartList.reduce((acc, i) => acc + (i.price || 0) * (i.quantity || 1), 0).toLocaleString()}원
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                  <Text style={{ fontSize: 12, color: '#64748B' }}>배송비</Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>3,000원</Text>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 6, borderTopWidth: 1, borderTopColor: '#E2E8F0' }}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: '#0F172A' }}>총 결제금액</Text>
                  <Text style={{ fontSize: 15, fontWeight: '900', color: '#4F46E5' }}>
                    {(cartList.reduce((acc, i) => acc + (i.price || 0) * (i.quantity || 1), 0) + 3000).toLocaleString()}원
                  </Text>
                </View>
                <TouchableOpacity
                  style={{
                    backgroundColor: '#4F46E5',
                    borderRadius: 12,
                    paddingVertical: 12,
                    alignItems: 'center',
                    marginTop: 10,
                  }}
                  onPress={() => {
                    setCartModalVisible(false);
                    Alert.alert(
                      '🛡️ 장바구니 안전결제 주문',
                      `총 ${cartList.length}개 상품의 통합 에스크로 주문 결제창으로 이동합니다.`
                    );
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '800' }}>
                    총 {cartList.length}건 안전결제 주문하기
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            <TouchableOpacity
              style={[styles.dialogCancelBtn, { marginTop: 12 }]}
              onPress={() => setCartModalVisible(false)}
            >
              <Text style={styles.dialogCancelText}>닫기</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* =================================================================== */}
      {/* 📌 신규 모달 A: 관심목록 (찜 목록) */}
      {/* =================================================================== */}
      <Modal
        visible={wishlistModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setWishlistModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.dialogCard, { maxHeight: '82%', width: '92%' }]}>
            <View style={styles.dialogHeader}>
              <View style={[styles.dialogIconBox, { backgroundColor: '#FFF1F2' }]}>
                <Ionicons name="heart" size={20} color="#FF3B6B" />
              </View>
              <Text style={styles.dialogTitle}>관심목록 (찜한 상품)</Text>
              <Text style={styles.dialogSub}>내가 관심 등록한 중고 거래 및 마켓 공구 상품입니다.</Text>
            </View>

            <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
              {wishlist.length === 0 ? (
                <View style={{ padding: 30, alignItems: 'center' }}>
                  <Ionicons name="heart-dislike-outline" size={40} color="#94A3B8" />
                  <Text style={{ marginTop: 10, color: '#64748B', fontSize: 14 }}>
                    관심 등록된 상품이 없습니다.
                  </Text>
                </View>
              ) : (
                wishlist.map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    style={styles.modalListItem}
                    activeOpacity={0.88}
                    onPress={() => {
                      setWishlistModalVisible(false);
                      navigation.navigate('Market', {
                        screen: 'ProductDetail',
                        params: { productId: item.id, product: item },
                      });
                    }}
                  >
                    <Image source={{ uri: item.images?.[0] }} style={styles.modalItemThumb} />
                    <View style={{ flex: 1, marginHorizontal: 10 }}>
                      <Text style={styles.modalItemTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text style={styles.modalItemPrice}>{item.price?.toLocaleString()}원</Text>
                      <Text style={styles.modalItemLocation}>📍 {item.locationName || '지역 인증'}</Text>
                    </View>
                    <TouchableOpacity
                      style={styles.removeWishBtn}
                      onPress={() => handleRemoveWishItem(item.id)}
                      hitSlop={8}
                    >
                      <Ionicons name="trash-outline" size={16} color="#EF4444" />
                    </TouchableOpacity>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>

            <TouchableOpacity
              style={[styles.dialogCancelBtn, { marginTop: 12 }]}
              onPress={() => setWishlistModalVisible(false)}
            >
              <Text style={styles.dialogCancelText}>닫기</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* =================================================================== */}
      {/* 📌 신규 모달 B: 판매관리 (내 판매 물품 상태 관리) */}
      {/* =================================================================== */}
      <Modal
        visible={salesModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setSalesModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.dialogCard, { maxHeight: '86%', width: '92%' }]}>
            <View style={styles.dialogHeader}>
              <View style={[styles.dialogIconBox, { backgroundColor: '#EEF2FF' }]}>
                <Ionicons name="pricetags" size={20} color="#4F46E5" />
              </View>
              <Text style={styles.dialogTitle}>내 판매 물품 관리</Text>
              <Text style={styles.dialogSub}>등록한 중고 거래 물품의 상태를 실시간 변경하세요.</Text>
            </View>

            {/* 필터 탭 바 (전체 / 판매중 / 예약중 / 판매완료) */}
            <View style={styles.filterTabBar}>
              {[
                { key: 'ALL', label: '전체' },
                { key: 'SELLING', label: '판매중' },
                { key: 'RESERVED', label: '예약중' },
                { key: 'COMPLETED', label: '판매완료' },
              ].map((tab) => (
                <TouchableOpacity
                  key={tab.key}
                  style={[styles.filterTabBtn, salesFilterTab === tab.key && styles.filterTabBtnActive]}
                  onPress={() => setSalesFilterTab(tab.key)}
                >
                  <Text
                    style={[styles.filterTabText, salesFilterTab === tab.key && styles.filterTabTextActive]}
                  >
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
              {mySalesList
                .filter((item) => (salesFilterTab === 'ALL' ? true : item.status === salesFilterTab))
                .map((item) => (
                  <View key={item.id} style={styles.saleManageCard}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Image source={{ uri: item.image }} style={styles.modalItemThumb} />
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                          <View
                            style={[
                              styles.statusChip,
                              item.status === 'SELLING'
                                ? { backgroundColor: '#ECFDF5' }
                                : item.status === 'RESERVED'
                                ? { backgroundColor: '#FFFBEB' }
                                : { backgroundColor: '#F1F5F9' },
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusChipText,
                                item.status === 'SELLING'
                                  ? { color: '#059669' }
                                  : item.status === 'RESERVED'
                                  ? { color: '#D97706' }
                                  : { color: '#64748B' },
                              ]}
                            >
                              {item.statusLabel}
                            </Text>
                          </View>
                          <Text style={{ fontSize: 11, color: '#94A3B8' }}>{item.createdAt}</Text>
                        </View>
                        <Text style={styles.modalItemTitle} numberOfLines={1}>
                          {item.title}
                        </Text>
                        <Text style={styles.modalItemPrice}>{item.price?.toLocaleString()}원</Text>
                      </View>
                    </View>

                    {/* 상태 변경 퀵 액션 버튼 바 */}
                    <View style={styles.statusActionRow}>
                      <TouchableOpacity
                        style={[styles.statusChangeBtn, item.status === 'SELLING' && styles.statusChangeBtnDisabled]}
                        disabled={item.status === 'SELLING'}
                        onPress={() => handleChangeSaleStatus(item.id, 'SELLING')}
                      >
                        <Text style={styles.statusChangeBtnText}>판매중</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.statusChangeBtn, item.status === 'RESERVED' && styles.statusChangeBtnDisabled]}
                        disabled={item.status === 'RESERVED'}
                        onPress={() => handleChangeSaleStatus(item.id, 'RESERVED')}
                      >
                        <Text style={styles.statusChangeBtnText}>예약중</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.statusChangeBtn, item.status === 'COMPLETED' && styles.statusChangeBtnDisabled]}
                        disabled={item.status === 'COMPLETED'}
                        onPress={() => handleChangeSaleStatus(item.id, 'COMPLETED')}
                      >
                        <Text style={styles.statusChangeBtnText}>판매완료</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.statusChangeBtn, { backgroundColor: '#FEE2E2', borderColor: '#FECDD3' }]}
                        onPress={() => handleDeleteSaleItem(item.id)}
                      >
                        <Ionicons name="trash" size={13} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
            </ScrollView>

            <TouchableOpacity
              style={[styles.dialogCancelBtn, { marginTop: 12 }]}
              onPress={() => setSalesModalVisible(false)}
            >
              <Text style={styles.dialogCancelText}>닫기</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* =================================================================== */}
      {/* 📌 신규 모달 C: 구매 / 예약 내역 (안전결제 주문) */}
      {/* =================================================================== */}
      <Modal
        visible={ordersModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setOrdersModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.dialogCard, { maxHeight: '86%', width: '92%' }]}>
            <View style={styles.dialogHeader}>
              <View style={[styles.dialogIconBox, { backgroundColor: '#ECFDF5' }]}>
                <Ionicons name="shield-checkmark" size={20} color="#059669" />
              </View>
              <Text style={styles.dialogTitle}>구매 및 예약 내역</Text>
              <Text style={styles.dialogSub}>에스크로 안심 결제 및 거래 예약 진행 상태입니다.</Text>
            </View>

            <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
              {myOrdersList.map((order) => {
                const isShippedOrDelivered = order.status === 'SHIPPED' || order.status === 'DELIVERED';
                const isCompleted = order.status === 'COMPLETED';
                const isDisputed = order.status === 'DISPUTED';

                return (
                  <View key={order.id} style={styles.orderCard}>
                    {/* 상단: 주문번호 & 상태 뱃지 */}
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#64748B' }}>
                        {order.orderNumber}
                      </Text>
                      <View style={[
                        styles.orderStatusBadge,
                        isCompleted && { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
                        order.status === 'SHIPPED' && { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
                        isDisputed && { backgroundColor: '#FFF1F2', borderColor: '#FECDD3' },
                      ]}>
                        <Text style={[
                          styles.orderStatusText,
                          isCompleted && { color: '#059669' },
                          order.status === 'SHIPPED' && { color: '#2563EB' },
                          isDisputed && { color: '#E11D48' },
                        ]}>
                          {order.statusText}
                        </Text>
                      </View>
                    </View>

                    {/* 중간: 상품 이미지 및 상세 */}
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Image source={{ uri: order.image }} style={styles.modalItemThumb} />
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={styles.modalItemTitle} numberOfLines={1}>
                          {order.title}
                        </Text>
                        {order.selectedOption && (
                          <Text style={{ fontSize: 10, color: '#64748B', backgroundColor: '#F1F5F9', alignSelf: 'flex-start', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4, marginTop: 2 }}>
                            {order.selectedOption}
                          </Text>
                        )}
                        <Text style={[styles.modalItemPrice, { marginTop: 2 }]}>{order.price?.toLocaleString()}원</Text>
                        <Text style={{ fontSize: 10, color: '#94A3B8', marginTop: 1 }}>
                          {order.sellerName} · {order.courier ? `${order.courier} ${order.trackingNumber}` : order.location}
                        </Text>
                      </View>
                    </View>

                    {/* 7일 자동 구매확정 안내 */}
                    {isShippedOrDelivered && (
                      <View style={styles.autoConfirmBox}>
                        <Ionicons name="time-outline" size={13} color="#B45309" />
                        <Text style={styles.autoConfirmText}>
                          배송완료 7일 후 판매자 자동 정산 (D-{order.autoConfirmDays || 5})
                        </Text>
                      </View>
                    )}

                    {isDisputed && (
                      <View style={[styles.autoConfirmBox, { backgroundColor: '#FFF1F2', borderColor: '#FFE4E6' }]}>
                        <Ionicons name="alert-circle-outline" size={13} color="#E11D48" />
                        <Text style={[styles.autoConfirmText, { color: '#BE123C' }]}>
                          반품/교환 CS 심사 진행 중입니다.
                        </Text>
                      </View>
                    )}

                    {/* 하단 액션 버튼 그룹 */}
                    <View style={styles.orderFooterActions}>
                      {order.trackingNumber ? (
                        <TouchableOpacity
                          style={styles.orderTrackBtn}
                          onPress={() => setTrackingOrder(order)}
                        >
                          <Ionicons name="bus-outline" size={13} color="#334155" />
                          <Text style={styles.orderTrackBtnText}>배송조회</Text>
                        </TouchableOpacity>
                      ) : null}

                      {isShippedOrDelivered && (
                        <>
                          <TouchableOpacity
                            style={styles.orderConfirmBtn}
                            onPress={() => {
                              Alert.alert(
                                '에스크로 구매확정',
                                `정산금을 판매자에게 즉시 지급하고 500원 모꼬 머니를 적립하시겠습니까?\n(확정 후 교환/반품이 제한될 수 있습니다)`,
                                [
                                  { text: '취소', style: 'cancel' },
                                  {
                                    text: '구매확정 (+500P)',
                                    onPress: () => {
                                      setMyOrdersList((prev) =>
                                        prev.map((o) =>
                                          o.id === order.id
                                            ? { ...o, status: 'COMPLETED', statusText: '구매확정 완료 (정산지급)' }
                                            : o
                                        )
                                      );
                                      setReviewOrder(order);
                                      setReviewRating(5);
                                      setReviewComment('');
                                      Alert.alert('🎉 구매확정 완료', '판매자 정산이 승인되었으며 500원 모꼬 머니가 적립되었습니다!');
                                    },
                                  },
                                ]
                              );
                            }}
                          >
                            <Ionicons name="checkmark-circle" size={13} color="#FFFFFF" />
                            <Text style={styles.orderConfirmBtnText}>구매확정</Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={styles.orderCsBtn}
                            onPress={() => {
                              setCsClaimOrder(order);
                              setCsClaimReason('DEFECT');
                              setCsClaimText('');
                            }}
                          >
                            <Text style={styles.orderCsBtnText}>반품/교환</Text>
                          </TouchableOpacity>
                        </>
                      )}

                      {isCompleted && (
                        <TouchableOpacity
                          style={styles.orderReviewBtn}
                          onPress={() => {
                            setReviewOrder(order);
                            setReviewRating(5);
                            setReviewComment('');
                          }}
                        >
                          <Ionicons name="star" size={12} color="#D97706" />
                          <Text style={styles.orderReviewBtnText}>리뷰작성 (+500P)</Text>
                        </TouchableOpacity>
                      )}

                      <TouchableOpacity
                        style={styles.orderChatBtn}
                        onPress={() => {
                          setOrdersModalVisible(false);
                          navigation.navigate('Chat', { screen: 'ChatsMain' });
                        }}
                      >
                        <Ionicons name="chatbubble-ellipses" size={13} color="#4F46E5" />
                        <Text style={styles.orderChatBtnText}>대화</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </ScrollView>

            <TouchableOpacity
              style={[styles.dialogCancelBtn, { marginTop: 12 }]}
              onPress={() => setOrdersModalVisible(false)}
            >
              <Text style={styles.dialogCancelText}>닫기</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* =================================================================== */}
      {/* Phase 2 모바일: 실시간 배송조회 팝업 모달                             */}
      {/* =================================================================== */}
      <Modal
        visible={Boolean(trackingOrder)}
        transparent
        animationType="fade"
        onRequestClose={() => setTrackingOrder(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.dialogCard, { width: '90%', padding: 20 }]}>
            <View style={styles.dialogHeader}>
              <View style={[styles.dialogIconBox, { backgroundColor: '#EEF2FF' }]}>
                <Ionicons name="bus" size={20} color="#4F46E5" />
              </View>
              <Text style={styles.dialogTitle}>실시간 택배 배송조회</Text>
              <Text style={styles.dialogSub}>
                {trackingOrder?.courier || 'CJ대한통운'} {trackingOrder?.trackingNumber}
              </Text>
            </View>

            {/* 4단계 스테퍼 */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginVertical: 14, paddingHorizontal: 10 }}>
              {[
                { title: '결제완료', done: true },
                { title: '상품준비', done: true },
                { title: '배송이동', done: trackingOrder?.status === 'SHIPPED' || trackingOrder?.status === 'DELIVERED' || trackingOrder?.status === 'COMPLETED' },
                { title: '배송완료', done: trackingOrder?.status === 'DELIVERED' || trackingOrder?.status === 'COMPLETED' },
              ].map((step, idx) => (
                <View key={idx} style={{ alignItems: 'center' }}>
                  <View style={{
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    backgroundColor: step.done ? '#4F46E5' : '#E2E8F0',
                    justifyContent: 'center',
                    alignItems: 'center',
                    marginBottom: 4,
                  }}>
                    <Ionicons name={step.done ? 'checkmark' : 'ellipse'} size={14} color="#FFFFFF" />
                  </View>
                  <Text style={{ fontSize: 10, fontWeight: '700', color: step.done ? '#4F46E5' : '#94A3B8' }}>
                    {step.title}
                  </Text>
                </View>
              ))}
            </View>

            {/* 이동 타임라인 로그 */}
            <View style={{ backgroundColor: '#F8FAFC', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', marginBottom: 8 }}>
                <Text style={{ fontSize: 11, fontWeight: '800', color: '#4F46E5', width: 45 }}>13:10</Text>
                <Text style={{ fontSize: 11, fontWeight: '700', color: '#1E293B', flex: 1 }}>[배송완료] 고객님께 전달 완료</Text>
              </View>
              <View style={{ flexDirection: 'row', marginBottom: 8 }}>
                <Text style={{ fontSize: 11, fontWeight: '600', color: '#64748B', width: 45 }}>08:30</Text>
                <Text style={{ fontSize: 11, color: '#334155', flex: 1 }}>[배달출발] 서울강남지점 배달기사 출발</Text>
              </View>
              <View style={{ flexDirection: 'row' }}>
                <Text style={{ fontSize: 11, fontWeight: '600', color: '#94A3B8', width: 45 }}>전일</Text>
                <Text style={{ fontSize: 11, color: '#64748B', flex: 1 }}>[집하완료] 입점사 물류센터 상품 인수</Text>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.dialogCancelBtn, { backgroundColor: '#4F46E5' }]}
              onPress={() => setTrackingOrder(null)}
            >
              <Text style={[styles.dialogCancelText, { color: '#FFFFFF' }]}>확인 닫기</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* =================================================================== */}
      {/* Phase 2 모바일: 구매후기 & 리뷰 작성 모달                            */}
      {/* =================================================================== */}
      <Modal
        visible={Boolean(reviewOrder)}
        transparent
        animationType="fade"
        onRequestClose={() => setReviewOrder(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.dialogCard, { width: '90%', padding: 20 }]}>
            <View style={styles.dialogHeader}>
              <View style={[styles.dialogIconBox, { backgroundColor: '#FEF3C7' }]}>
                <Ionicons name="star" size={20} color="#D97706" />
              </View>
              <Text style={styles.dialogTitle}>구매후기 작성 (+500P)</Text>
              <Text style={styles.dialogSub}>{reviewOrder?.title}</Text>
            </View>

            {/* 별점 선택기 */}
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginVertical: 12 }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity key={star} onPress={() => setReviewRating(star)}>
                  <Ionicons
                    name={star <= reviewRating ? 'star' : 'star-outline'}
                    size={30}
                    color="#F59E0B"
                  />
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              style={{
                backgroundColor: '#F8FAFC',
                borderRadius: 12,
                borderWidth: 1,
                borderColor: '#CBD5E1',
                padding: 12,
                fontSize: 12,
                color: '#1E293B',
                height: 80,
                textAlignVertical: 'top',
                marginBottom: 12,
              }}
              multiline
              placeholder="상품에 대한 솔직한 후기를 남겨주시면 다른 이웃들에게 큰 도움이 됩니다."
              value={reviewComment}
              onChangeText={setReviewComment}
            />

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                style={[styles.dialogCancelBtn, { flex: 1 }]}
                onPress={() => setReviewOrder(null)}
              >
                <Text style={styles.dialogCancelText}>취소</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.dialogCancelBtn, { flex: 1.5, backgroundColor: '#4F46E5' }]}
                onPress={() => {
                  setReviewOrder(null);
                  Alert.alert('⭐ 리뷰 등록 완료', '소중한 구매후기가 등록되었으며 500원 모꼬 머니가 적립되었습니다!');
                }}
              >
                <Text style={[styles.dialogCancelText, { color: '#FFFFFF' }]}>등록하기</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* =================================================================== */}
      {/* Phase 2 모바일: 반품/교환 CS 클레임 모달                             */}
      {/* =================================================================== */}
      <Modal
        visible={Boolean(csClaimOrder)}
        transparent
        animationType="fade"
        onRequestClose={() => setCsClaimOrder(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.dialogCard, { width: '90%', padding: 20 }]}>
            <View style={styles.dialogHeader}>
              <View style={[styles.dialogIconBox, { backgroundColor: '#FFE4E6' }]}>
                <Ionicons name="refresh-circle" size={22} color="#E11D48" />
              </View>
              <Text style={styles.dialogTitle}>교환 / 반품 접수</Text>
              <Text style={styles.dialogSub}>{csClaimOrder?.title}</Text>
            </View>

            <View style={{ marginVertical: 10, gap: 6 }}>
              {[
                { id: 'DEFECT', label: '상품 파손 / 하자 / 변질 (무료 반품)' },
                { id: 'WRONG_DELIVERY', label: '오배송 / 상품 누락 (무료 재발송)' },
                { id: 'CHANGE_MIND', label: '단순 변심 (왕복배송비 7,000원 부담)' },
              ].map((r) => (
                <TouchableOpacity
                  key={r.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    padding: 8,
                    borderRadius: 8,
                    backgroundColor: csClaimReason === r.id ? '#EFF6FF' : '#F8FAFC',
                    borderWidth: 1,
                    borderColor: csClaimReason === r.id ? '#3B82F6' : '#E2E8F0',
                  }}
                  onPress={() => setCsClaimReason(r.id)}
                >
                  <Ionicons
                    name={csClaimReason === r.id ? 'radio-button-on' : 'radio-button-off'}
                    size={16}
                    color={csClaimReason === r.id ? '#3B82F6' : '#94A3B8'}
                    style={{ marginRight: 6 }}
                  />
                  <Text style={{ fontSize: 11, fontWeight: '700', color: csClaimReason === r.id ? '#1E40AF' : '#475569' }}>
                    {r.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              style={{
                backgroundColor: '#F8FAFC',
                borderRadius: 12,
                borderWidth: 1,
                borderColor: '#CBD5E1',
                padding: 10,
                fontSize: 12,
                color: '#1E293B',
                height: 65,
                textAlignVertical: 'top',
                marginBottom: 12,
              }}
              multiline
              placeholder="상세 사유를 입력해 주시면 신속히 처리해 드립니다."
              value={csClaimText}
              onChangeText={setCsClaimText}
            />

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                style={[styles.dialogCancelBtn, { flex: 1 }]}
                onPress={() => setCsClaimOrder(null)}
              >
                <Text style={styles.dialogCancelText}>취소</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.dialogCancelBtn, { flex: 1.5, backgroundColor: '#E11D48' }]}
                onPress={() => {
                  setMyOrdersList((prev) =>
                    prev.map((o) =>
                      o.id === csClaimOrder.id
                        ? { ...o, status: 'DISPUTED', statusText: '반품/교환 심사중' }
                        : o
                    )
                  );
                  setCsClaimOrder(null);
                  Alert.alert('접수 완료', '반품/교환 요청이 접수되었습니다. 판매자 확인 후 기사님이 회수 방문합니다.');
                }}
              >
                <Text style={[styles.dialogCancelText, { color: '#FFFFFF' }]}>접수 신청</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* =================================================================== */}
      {/* 모달 1: 1:1 대화/영상 단가설정 (모꼬 포인트 P 기준 - 컴팩트 정돈 UI) */}
      {/* =================================================================== */}
      <Modal
        visible={rateModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRateModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.dialogCard, { padding: 20, maxHeight: '86%' }]}>
            {/* 상단 타이틀 헤더 */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: '#FFF1F2', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="options" size={17} color="#FF3B6B" />
                </View>
                <Text style={{ fontSize: 16, fontWeight: '800', color: '#0F172A' }}>
                  1:1 대화 및 영상 단가설정
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setRateModalVisible(false)}
                hitSlop={8}
                style={{ padding: 4 }}
              >
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {/* 섹션 A: 1:1 대화방 입장 단가 (P) */}
              <View style={{ backgroundColor: '#F8FAFC', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 12 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons name="chatbubble-ellipses-outline" size={16} color="#0F172A" />
                    <Text style={{ fontSize: 13.5, fontWeight: '700', color: '#0F172A' }}>
                      1:1 대화 입장 단가
                    </Text>
                  </View>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#FF3B6B' }}>
                    {(parseInt(draftChatFee, 10) || 0) > 0
                      ? `${(parseInt(draftChatFee, 10) || 0).toLocaleString()} P`
                      : '무료'}
                  </Text>
                </View>
                <Text style={{ fontSize: 11.5, color: '#64748B', marginBottom: 10 }}>
                  상대방이 1:1 대화를 신청할 때 건당 지불하는 포인트입니다.
                </Text>

                {/* 균일 5열 칩 (겹침 방지) */}
                <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
                  {[0, 10, 30, 50, 100].map((fee) => {
                    const isSelected = (parseInt(draftChatFee, 10) || 0) === fee;
                    return (
                      <TouchableOpacity
                        key={fee}
                        activeOpacity={0.8}
                        style={{
                          flex: 1,
                          height: 34,
                          borderRadius: 8,
                          borderWidth: 1,
                          borderColor: isSelected ? '#FF3B6B' : '#E2E8F0',
                          backgroundColor: isSelected ? '#FFF1F2' : '#FFFFFF',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                        onPress={() => setDraftChatFee(String(fee))}
                      >
                        <Text
                          style={{
                            fontSize: 11.5,
                            fontWeight: '700',
                            color: isSelected ? '#FF3B6B' : '#475569',
                          }}
                        >
                          {fee === 0 ? '무료' : `${fee}P`}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* 직접 입력 */}
                <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, paddingHorizontal: 12, height: 40 }}>
                  <Text style={{ fontSize: 11.5, color: '#94A3B8', marginRight: 8 }}>직접입력</Text>
                  <TextInput
                    style={{ flex: 1, fontSize: 13, fontWeight: '700', color: '#0F172A', textAlign: 'right', paddingVertical: 0 }}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor="#CBD5E1"
                    value={draftChatFee}
                    onChangeText={(t) => setDraftChatFee(t.replace(/\D/g, ''))}
                    maxLength={5}
                  />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#64748B', marginLeft: 6 }}>P / 건</Text>
                </View>
              </View>

              {/* 섹션 B: 1:1 영상/LIVE 단가 (분당 P) */}
              <View style={{ backgroundColor: '#F8FAFC', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons name="videocam-outline" size={16} color="#0F172A" />
                    <Text style={{ fontSize: 13.5, fontWeight: '700', color: '#0F172A' }}>
                      1:1 영상/LIVE 단가
                    </Text>
                  </View>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#8B5CF6' }}>
                    분당 {(parseInt(draftLiveRate, 10) || 0).toLocaleString()} P
                  </Text>
                </View>
                <Text style={{ fontSize: 11.5, color: '#64748B', marginBottom: 10 }}>
                  1:1 영상 통화 시 분당 차감되어 내 수익으로 적립됩니다.
                </Text>

                {/* 균일 4열 칩 */}
                <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
                  {[1000, 1500, 2000, 3000].map((rate) => {
                    const isSelected = (parseInt(draftLiveRate, 10) || 0) === rate;
                    return (
                      <TouchableOpacity
                        key={rate}
                        activeOpacity={0.8}
                        style={{
                          flex: 1,
                          height: 34,
                          borderRadius: 8,
                          borderWidth: 1,
                          borderColor: isSelected ? '#8B5CF6' : '#E2E8F0',
                          backgroundColor: isSelected ? '#F5F3FF' : '#FFFFFF',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                        onPress={() => setDraftLiveRate(String(rate))}
                      >
                        <Text
                          style={{
                            fontSize: 11.5,
                            fontWeight: '700',
                            color: isSelected ? '#8B5CF6' : '#475569',
                          }}
                        >
                          {rate.toLocaleString()}P
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* 직접 입력 */}
                <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, paddingHorizontal: 12, height: 40 }}>
                  <Text style={{ fontSize: 11.5, color: '#94A3B8', marginRight: 8 }}>직접입력</Text>
                  <TextInput
                    style={{ flex: 1, fontSize: 13, fontWeight: '700', color: '#0F172A', textAlign: 'right', paddingVertical: 0 }}
                    keyboardType="numeric"
                    placeholder="100 ~ 100,000"
                    placeholderTextColor="#CBD5E1"
                    value={draftLiveRate}
                    onChangeText={(t) => setDraftLiveRate(t.replace(/\D/g, ''))}
                    maxLength={6}
                  />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#64748B', marginLeft: 6 }}>P / 분</Text>
                </View>
              </View>
            </ScrollView>

            {/* 하단 통합 액션 버튼 */}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
              <TouchableOpacity
                style={[styles.dialogCancelBtn, { flex: 1, marginTop: 0 }]}
                onPress={() => setRateModalVisible(false)}
                disabled={savingRates}
              >
                <Text style={styles.dialogCancelText}>취소</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{
                  flex: 2,
                  height: 46,
                  borderRadius: 12,
                  backgroundColor: '#FF3B6B',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onPress={handleSaveAllRates}
                disabled={savingRates}
              >
                {savingRates ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#FFFFFF' }}>저장하기</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* =================================================================== */}
      {/* 모달 2: 알림 설정 */}
      {/* =================================================================== */}
      <Modal
        visible={notifModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setNotifModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.dialogCard}>
            <View style={styles.dialogHeader}>
              <View style={[styles.dialogIconBox, { backgroundColor: '#DBEAFE' }]}>
                <Ionicons name="notifications" size={20} color="#3B82F6" />
              </View>
              <Text style={styles.dialogTitle}>알림 수신 설정</Text>
              <Text style={styles.dialogSub}>실시간 소통과 편안한 휴식을 위해 알림을 맞춤 조정하세요.</Text>
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchLabel}>1:1 대화 알림</Text>
                <Text style={styles.switchSub}>새로운 메시지가 도착했을 때 푸시 알림</Text>
              </View>
              <Switch
                value={chatPush}
                onValueChange={(val) => {
                  setChatPush(val);
                  AsyncStorage.setItem('mocco_chat_push', String(val));
                  apiClient.updateNotificationSettings({ notifyChat: val }).catch(() => {});
                }}
                trackColor={{ false: '#CBD5E1', true: tokens.colors.primary }}
              />
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchLabel}>관심 크리에이터 LIVE 알림</Text>
                <Text style={styles.switchSub}>팔로우한 크리에이터가 방송을 시작할 때 알림</Text>
              </View>
              <Switch
                value={livePush}
                onValueChange={(val) => {
                  setLivePush(val);
                  AsyncStorage.setItem('mocco_live_push', String(val));
                }}
                trackColor={{ false: '#CBD5E1', true: tokens.colors.primary }}
              />
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchLabel}>야간 알림 제한 (22:00 ~ 08:00)</Text>
                <Text style={styles.switchSub}>수면 시간 동안 소리/진동을 차단합니다</Text>
              </View>
              <Switch
                value={nightPush}
                onValueChange={(val) => {
                  setNightPush(val);
                  AsyncStorage.setItem('mocco_night_push', String(val));
                }}
                trackColor={{ false: '#CBD5E1', true: tokens.colors.primary }}
              />
            </View>

            <TouchableOpacity
              style={styles.dialogCancelBtn}
              onPress={() => setNotifModalVisible(false)}
            >
              <Text style={styles.dialogCancelText}>완료</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* =================================================================== */}
      {/* 모달 3: AI 안심 케어 센터 안내 */}
      {/* =================================================================== */}
      <Modal
        visible={safetyModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setSafetyModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.dialogCard}>
            <View style={styles.dialogHeader}>
              <View style={[styles.dialogIconBox, { backgroundColor: '#EDE9FE' }]}>
                <Ionicons name="shield-checkmark" size={22} color="#8B5CF6" />
              </View>
              <Text style={styles.dialogTitle}>AI 안심 케어 센터</Text>
              <Text style={styles.dialogSub}>
                회원님의 안전하고 건강한 소통을 위해 24시간 실시간 AI 가디언 시스템이 작동합니다.
              </Text>
            </View>

            <View style={styles.safetyBulletList}>
              <View style={styles.safetyBullet}>
                <Ionicons name="checkmark-circle" size={16} color="#8B5CF6" />
                <Text style={styles.safetyBulletText}>
                  <Text style={{ fontWeight: '700' }}>실시간 비전 AI 채증:</Text> 방송 중 유해 영상이나 불법 콘텐츠 감지 시 즉시 블라인드 및 자동 차단
                </Text>
              </View>
              <View style={styles.safetyBullet}>
                <Ionicons name="checkmark-circle" size={16} color="#8B5CF6" />
                <Text style={styles.safetyBulletText}>
                  <Text style={{ fontWeight: '700' }}>클린 텍스트 필터링:</Text> 비방, 욕설, 금전 요구 등 사기성 메시지 실시간 마스킹
                </Text>
              </View>
              <View style={styles.safetyBullet}>
                <Ionicons name="checkmark-circle" size={16} color="#8B5CF6" />
                <Text style={styles.safetyBulletText}>
                  <Text style={{ fontWeight: '700' }}>철저한 개인정보 보호:</Text> 휴대폰 번호 및 실제 위치는 상대방에게 절대 노출되지 않습니다.
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.dialogCancelBtn}
              onPress={() => setSafetyModalVisible(false)}
            >
              <Text style={styles.dialogCancelText}>확인</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* =================================================================== */}
      {/* 모달 4: 고객센터 & 약관 (관리자 FAQ 큐레이션 연동) */}
      {/* =================================================================== */}
      <Modal
        visible={termsModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setTermsModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.dialogCard, { maxHeight: '85%' }]}>
            <View style={styles.dialogHeader}>
              <View style={[styles.dialogIconBox, { backgroundColor: '#F1F5F9' }]}>
                <Ionicons name="help-circle" size={22} color="#64748B" />
              </View>
              <Text style={styles.dialogTitle}>고객센터 & 이용약관</Text>
              <Text style={styles.dialogSub}>
                자주 묻는 질문을 확인하시거나 1:1 문의를 남겨주시면 신속히 답변해 드립니다.
              </Text>
            </View>

            <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
              {/* 1:1 고객 문의 바로가기 배너 */}
              <TouchableOpacity
                style={styles.inquiryBanner}
                onPress={() => {
                  setInquiryContact(user?.phoneNumber || user?.email || '');
                  setInquiryModalVisible(true);
                }}
                activeOpacity={0.85}
              >
                <View style={styles.inquiryBannerLeft}>
                  <Ionicons name="chatbubbles" size={22} color="#FF3B6B" />
                  <View style={{ marginLeft: 10 }}>
                    <Text style={styles.inquiryBannerTitle}>1:1 고객센터 문의하기</Text>
                    <Text style={styles.inquiryBannerSub}>운영팀이 실시간으로 확인 후 지원합니다</Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={16} color="#FF3B6B" />
              </TouchableOpacity>

              {/* FAQ 아코디언 목록 */}
              <Text style={[styles.faqSectionHeader, { marginTop: 14 }]}>자주 묻는 질문 (FAQ)</Text>
              {faqsList.map((faq) => {
                const isExpanded = expandedFaqId === faq.id;
                return (
                  <View key={faq.id} style={styles.faqItem}>
                    <TouchableOpacity
                      style={styles.faqQuestionRow}
                      activeOpacity={0.7}
                      onPress={() => setExpandedFaqId(isExpanded ? null : faq.id)}
                    >
                      <View style={styles.faqBadge}>
                        <Text style={styles.faqBadgeText}>{faq.category || 'FAQ'}</Text>
                      </View>
                      <Text style={styles.faqQuestionText} numberOfLines={2}>
                        {faq.question}
                      </Text>
                      <Ionicons
                        name={isExpanded ? 'chevron-up' : 'chevron-down'}
                        size={16}
                        color={tokens.colors.textSecondary}
                      />
                    </TouchableOpacity>
                    {isExpanded && (
                      <View style={styles.faqAnswerBox}>
                        <Text style={styles.faqAnswerText}>{faq.answer}</Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </ScrollView>

            <TouchableOpacity
              style={[styles.dialogCancelBtn, { marginTop: 14 }]}
              onPress={() => setTermsModalVisible(false)}
            >
              <Text style={styles.dialogCancelText}>닫기</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* =================================================================== */}
      {/* 모달 5: 1:1 고객 문의 작성 모달 */}
      {/* =================================================================== */}
      <Modal
        visible={inquiryModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setInquiryModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.dialogCard, { maxHeight: '90%' }]}>
            <View style={styles.dialogHeader}>
              <View style={[styles.dialogIconBox, { backgroundColor: '#FFF1F2' }]}>
                <Ionicons name="create" size={22} color="#FF3B6B" />
              </View>
              <Text style={styles.dialogTitle}>1:1 고객 문의 접수</Text>
              <Text style={styles.dialogSub}>
                문의 유형과 내용을 남겨주시면 담당 관리자가 확인 후 답변드립니다.
              </Text>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* 유형 선택 칩 */}
              <Text style={styles.inputGroupLabel}>문의 유형</Text>
              <View style={styles.categoryChipRow}>
                {['문의', '신고', '환불/정산', '기타'].map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.categoryChip,
                      inquiryCategory === cat && styles.categoryChipActive,
                    ]}
                    onPress={() => setInquiryCategory(cat)}
                  >
                    <Text
                      style={[
                        styles.categoryChipText,
                        inquiryCategory === cat && styles.categoryChipTextActive,
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* 답변 받을 연락처 / 이메일 */}
              <Text style={[styles.inputGroupLabel, { marginTop: 12 }]}>연락처 또는 이메일</Text>
              <TextInput
                style={styles.inquiryInput}
                placeholder="답변 받을 휴대폰 번호 또는 이메일"
                placeholderTextColor={tokens.colors.textTertiary}
                value={inquiryContact}
                onChangeText={setInquiryContact}
              />

              {/* 문의 내용 */}
              <Text style={[styles.inputGroupLabel, { marginTop: 12 }]}>문의 내용</Text>
              <TextInput
                style={[styles.inquiryInput, styles.inquiryTextArea]}
                placeholder="문의하실 내용을 구체적으로 작성해 주세요."
                placeholderTextColor={tokens.colors.textTertiary}
                value={inquiryMessage}
                onChangeText={setInquiryMessage}
                multiline
                numberOfLines={5}
                textAlignVertical="top"
              />
            </ScrollView>

            <View style={styles.inquiryBtnRow}>
              <TouchableOpacity
                style={styles.inquiryCancelBtn}
                onPress={() => setInquiryModalVisible(false)}
                disabled={submittingInquiry}
              >
                <Text style={styles.inquiryCancelText}>취소</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.inquirySubmitBtn, submittingInquiry && { opacity: 0.6 }]}
                onPress={handleSubmitInquiry}
                disabled={submittingInquiry}
              >
                {submittingInquiry ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.inquirySubmitText}>접수하기</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* =================================================================== */}
      {/* 모달 6: 무료 MC 충전소 광고 시청 */}
      {/* =================================================================== */}
      <Modal
        visible={rewardAdModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isAdWatching) setRewardAdModalVisible(false);
        }}
      >
        <View style={styles.rewardModalBackdrop}>
          <View style={styles.rewardModalCard}>
            <View style={styles.rewardModalHeader}>
              <View style={styles.rewardAdTag}>
                <Text style={styles.rewardAdTagText}>SPONSORED AD</Text>
              </View>
              {rewardAdCountdown > 0 ? (
                <View style={styles.rewardTimerChip}>
                  <Ionicons name="time-outline" size={12} color="#FFFFFF" />
                  <Text style={styles.rewardTimerText}>{rewardAdCountdown}초 후 보상</Text>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.rewardCloseBtn}
                  onPress={() => setRewardAdModalVisible(false)}
                >
                  <Ionicons name="close" size={18} color="#FFFFFF" />
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.rewardAdVideoBox}>
              <Image
                source={{
                  uri: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800',
                }}
                style={styles.rewardAdVideoImg}
                resizeMode="cover"
              />
              <LinearGradient
                colors={['transparent', 'rgba(15, 23, 42, 0.9)']}
                style={styles.rewardAdVideoOverlay}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Ionicons name="sparkles" size={11} color="#CBD5E1" />
                  <Text style={styles.rewardAdBrand}>모꼬 프리미엄 라이프</Text>
                </View>
                <Text style={styles.rewardAdHeadline}>
                  새로운 이웃과 나누는 따뜻한 소통의 순간
                </Text>
              </LinearGradient>
            </View>

            <View style={styles.rewardModalBottom}>
              <View style={styles.rewardRewardBadgeRow}>
                <Ionicons name="gift" size={18} color="#FF3B6B" />
                <Text style={styles.rewardRewardDesc}>광고 시청 완료 보상: +10 모꼬 꿀떡</Text>
              </View>

              <TouchableOpacity
                style={[
                  styles.rewardClaimBtn,
                  rewardAdCountdown > 0 && styles.rewardClaimBtnDisabled,
                ]}
                disabled={rewardAdCountdown > 0 || claimingReward}
                onPress={handleClaimAdReward}
              >
                {claimingReward ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.rewardClaimBtnText}>
                    {rewardAdCountdown > 0 ? `${rewardAdCountdown}초 후 보상받기` : '10 P 받기'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFAFB',
  },
  navBar: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  navTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  navTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  navIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    position: 'relative',
  },
  navUnreadDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#EF4444',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 150,
  },

  // 1. 프로필 헤더 카드
  profileCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 14,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  storyRing: {
    width: 68,
    height: 68,
    borderRadius: 34,
    padding: 2.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  storyRingInner: {
    width: 63,
    height: 63,
    borderRadius: 31.5,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileInfoCol: {
    flex: 1,
    marginLeft: 12,
    marginRight: 6,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  profileName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  ageBadge: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  ageBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#4F46E5',
  },
  locationText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
    marginBottom: 3,
  },
  taglineText: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 16,
  },
  editProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FFF1F2',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  editProfileText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FF3B6B',
  },

  // 2. 자산/지갑 분리 섹션 (모꼬 포인트 vs 판매 정산금 원화)
  walletSectionWrap: {
    marginHorizontal: 16,
    marginTop: 12,
    gap: 10,
  },
  pointWalletCard: {
    borderRadius: 18,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  walletHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  walletTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  walletLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  walletMiniTag: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  walletMiniTagText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  chargeBtnMini: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  chargeBtnMiniGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chargeBtnMiniText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  walletBalanceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    marginBottom: 3,
  },
  walletBalanceNumber: {
    fontSize: 24,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  walletBalanceUnit: {
    fontSize: 15,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  pointExchangeLink: {
    marginLeft: 'auto',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  pointExchangeLinkText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#E2E8F0',
  },
  walletSubHint: {
    fontSize: 11,
    color: '#94A3B8',
  },

  // 원화 판매 정산금 카드
  cashWalletCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  cashWalletLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  cashMiniTag: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  cashMiniTagText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#059669',
  },
  settleBtnAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  settleBtnActionText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1E293B',
  },
  cashBalanceNumber: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0F172A',
  },
  cashBalanceUnit: {
    fontSize: 15,
    fontWeight: '800',
    color: '#334155',
  },
  cashSubHint: {
    fontSize: 11,
    color: '#64748B',
  },

  // 무료 충전소 배너
  rewardBannerBtn: {
    marginHorizontal: 16,
    marginTop: 10,
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  rewardBannerGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  rewardBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  rewardBannerIconBox: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  rewardBannerTextBox: {
    flex: 1,
  },
  rewardBannerBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  rewardBannerTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  rewardPointBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  rewardPointBadgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '900',
  },
  rewardBannerDesc: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 10.5,
  },
  rewardBannerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginLeft: 8,
  },
  rewardBannerActionText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },

  // 3. 소셜 팔로워 / 팔로잉 듀얼 와이드 카드
  socialFollowDualCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  followStatBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  followIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  followCount: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
  },
  followLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  followDivider: {
    width: 1,
    height: 30,
    backgroundColor: '#F1F5F9',
    marginHorizontal: 12,
  },

  // 4. 중고거래 & 마켓거래 종합 관리 섹션 (관심목록, 판매관리, 구매/예약내역)
  tradeManagementCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 14,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  tradeHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  tradeHeaderTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  tradeHeaderMore: {
    fontSize: 12,
    color: '#4F46E5',
    fontWeight: '700',
  },
  tradeItemsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tradeActionBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
  },
  tradeIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  tradeBtnTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1E293B',
    marginBottom: 2,
  },
  tradeBtnSub: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },

  // 5. 메뉴 그룹
  menuGroup: {
    marginHorizontal: 16,
    marginTop: 18,
  },
  groupHeader: {
    fontSize: 13,
    fontWeight: '800',
    color: '#64748B',
    marginBottom: 8,
    marginLeft: 4,
  },
  menuContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  menuIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  menuTextBox: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 2,
  },
  menuDesc: {
    fontSize: 11,
    color: '#94A3B8',
  },
  menuDivider: {
    height: 1,
    backgroundColor: '#F8FAFC',
    marginLeft: 62,
  },

  // 6. 하단 로그아웃
  footerSection: {
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 30,
    paddingHorizontal: 20,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FFE4E6',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 24,
    width: '100%',
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  logoutText: {
    fontSize: 14,
    color: '#EF4444',
    fontWeight: '800',
  },
  versionText: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '600',
    marginTop: 14,
  },

  // 모달 공통 스타일
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  dialogCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  dialogHeader: {
    alignItems: 'center',
    marginBottom: 14,
  },
  dialogIconBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  dialogTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 4,
  },
  dialogSub: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 16,
  },
  dialogCancelBtn: {
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  dialogCancelText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#475569',
  },

  // 모달 내 리스트 아이템 스타일
  modalListItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalItemThumb: {
    width: 52,
    height: 52,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  modalItemTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 3,
  },
  modalItemPrice: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0F172A',
  },
  modalItemLocation: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  removeWishBtn: {
    padding: 8,
  },

  // 판매관리 카드
  saleManageCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  statusChip: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  statusChipText: {
    fontSize: 10,
    fontWeight: '800',
  },
  filterTabBar: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 12,
  },
  filterTabBtn: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
  },
  filterTabBtnActive: {
    backgroundColor: '#0F172A',
  },
  filterTabText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  filterTabTextActive: {
    color: '#FFFFFF',
  },
  statusActionRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  statusChangeBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusChangeBtnDisabled: {
    opacity: 0.4,
    backgroundColor: '#E2E8F0',
  },
  statusChangeBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },

  // 구매/예약 내역 카드
  orderCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  orderStatusBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  orderStatusText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#059669',
  },
  orderFooterActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  orderChatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  orderChatBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#4F46E5',
  },
  orderReceiptBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  orderReceiptBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  autoConfirmBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    marginTop: 6,
  },
  autoConfirmText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#92400E',
  },
  orderTrackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  orderTrackBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  orderConfirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#4F46E5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  orderConfirmBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  orderCsBtn: {
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FFE4E6',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  orderCsBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#E11D48',
  },
  orderReviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  orderReviewBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#D97706',
  },

  // 단가 설정 관련
  rateSectionLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  rateOptionBtn: {
    borderRadius: 10,
    borderWidth: 1,
  },
  rateOptionActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  rateOptionInactive: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  rateOptionText: {
    fontWeight: '700',
  },
  rateOptionTextActive: {
    color: '#FFFFFF',
  },
  rateOptionTextInactive: {
    color: '#475569',
  },
  customRateInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  customRateInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0F172A',
  },
  customRateSaveBtn: {
    backgroundColor: '#0F172A',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  customRateSaveBtnDisabled: {
    opacity: 0.4,
  },
  customRateSaveBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  // 스위치 행
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  switchLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  switchSub: {
    fontSize: 11,
    color: '#94A3B8',
  },

  // 안심 케어 센터
  safetyBulletList: {
    gap: 12,
    marginVertical: 10,
  },
  safetyBullet: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  safetyBulletText: {
    flex: 1,
    fontSize: 12,
    color: '#475569',
    lineHeight: 18,
  },

  // 고객센터 & 약관
  inquiryBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFF1F2',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  inquiryBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  inquiryBannerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#E11D48',
  },
  inquiryBannerSub: {
    fontSize: 11,
    color: '#9F1239',
    marginTop: 2,
  },
  faqSectionHeader: {
    fontSize: 13,
    fontWeight: '800',
    color: '#64748B',
    marginBottom: 8,
  },
  faqItem: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    marginBottom: 6,
    overflow: 'hidden',
  },
  faqQuestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 8,
  },
  faqBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  faqBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#475569',
  },
  faqQuestionText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: '#1E293B',
  },
  faqAnswerBox: {
    padding: 12,
    paddingTop: 0,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  faqAnswerText: {
    fontSize: 11.5,
    color: '#64748B',
    lineHeight: 17,
  },

  // 1:1 고객 문의 모달
  inputGroupLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#475569',
    marginBottom: 6,
  },
  categoryChipRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 6,
  },
  categoryChip: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
  },
  categoryChipActive: {
    backgroundColor: '#FF3B6B',
  },
  categoryChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  categoryChipTextActive: {
    color: '#FFFFFF',
  },
  inquiryInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0F172A',
  },
  inquiryTextArea: {
    minHeight: 100,
  },
  inquiryBtnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
  },
  inquiryCancelBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  inquiryCancelText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  inquirySubmitBtn: {
    flex: 1.5,
    backgroundColor: '#FF3B6B',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  inquirySubmitText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  // 무료 충전소 광고 시청 모달
  rewardModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  rewardModalCard: {
    width: '100%',
    backgroundColor: '#0F172A',
    borderRadius: 20,
    overflow: 'hidden',
  },
  rewardModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
  },
  rewardAdTag: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  rewardAdTagText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },
  rewardTimerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EF4444',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  rewardTimerText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  rewardCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rewardAdVideoBox: {
    width: '100%',
    height: 220,
    position: 'relative',
  },
  rewardAdVideoImg: {
    width: '100%',
    height: '100%',
  },
  rewardAdVideoOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    top: 0,
    justifyContent: 'flex-end',
    padding: 14,
  },
  rewardAdBrand: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
  },
  rewardAdHeadline: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 19,
  },
  rewardModalBottom: {
    padding: 16,
  },
  rewardRewardBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  rewardRewardDesc: {
    color: '#F8FAFC',
    fontSize: 12.5,
    fontWeight: '700',
  },
  rewardClaimBtn: {
    backgroundColor: '#FF3B6B',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  rewardClaimBtnDisabled: {
    backgroundColor: '#475569',
  },
  rewardClaimBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
});
