import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Linking,
  Modal,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';
import * as Haptics from 'expo-haptics';
import { useAuth } from '../../context/AuthContext';
import {
  claimAdReward,
  claimAttendanceReward,
  claimWelcomeSpin,
  getMobileOfferwalls,
  getRewardsStatus,
  getWeeklyRaffle,
  openRewardCapsule,
  verifyCiAndReferral,
  type PublicOfferwallItem,
} from '../../services/adsService';

export default function FreeHoneyStationScreen({ navigation }: any) {
  const { user, refreshMe } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [status, setStatus] = useState<any>(null);
  const [offerwalls, setOfferwalls] = useState<PublicOfferwallItem[]>([]);
  const [activeOfferwall, setActiveOfferwall] = useState<PublicOfferwallItem | null>(null);
  const [inviteCodeInput, setInviteCodeInput] = useState('');

  // Game events state
  const [raffleInfo, setRaffleInfo] = useState<any>(null);
  const [countdownSec, setCountdownSec] = useState(0);
  const [spinModalVisible, setSpinModalVisible] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [spinResultText, setSpinResultText] = useState<string | null>(null);
  const [capsuleModalVisible, setCapsuleModalVisible] = useState(false);
  const [openingCapsule, setOpeningCapsule] = useState(false);
  const [capsuleResult, setCapsuleResult] = useState<any>(null);

  const gaugeAnim = useRef(new Animated.Value(0)).current;
  const spinAnim = useRef(new Animated.Value(0)).current;
  const capsuleScaleAnim = useRef(new Animated.Value(1)).current;

  const loadStatus = useCallback(async () => {
    try {
      const [data, owList, raffle] = await Promise.all([
        getRewardsStatus(),
        getMobileOfferwalls(),
        getWeeklyRaffle().catch(() => null),
      ]);
      setStatus(data);
      setOfferwalls(owList);
      if (raffle) {
        setRaffleInfo(raffle);
        setCountdownSec(Number(raffle.remainingSeconds ?? 0));
      }
      const pct = Number(data?.welcomeMission?.progressPercent ?? 0);
      Animated.timing(gaugeAnim, {
        toValue: pct,
        duration: 650,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start();
    } catch {
      // ignore
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [gaugeAnim]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    if (countdownSec <= 0) return;
    const timer = setInterval(() => {
      setCountdownSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdownSec > 0]);

  const handleAttendance = async () => {
    setBusyKey('attendance');
    try {
      const res = await claimAttendanceReward();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await Promise.all([loadStatus(), refreshMe?.()]);
      setCapsuleResult(null);
      setCapsuleModalVisible(true);
      if (!res?.ok) {
        Alert.alert('출석체크 완료', res?.message || '무료 꿀떡이 적립되었습니다.');
      }
    } catch (err: any) {
      Alert.alert('안내', err?.response?.data?.message || '오늘 출석체크는 이미 완료했습니다.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleWatchAd = async () => {
    setBusyKey('ad');
    try {
      const authUser = user as any;
      const res = await claimAdReward(authUser?.id, authUser?.nickname || authUser?.displayName);
      if (res?.ok) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        await Promise.all([loadStatus(), refreshMe?.()]);
        setCapsuleResult(null);
        setCapsuleModalVisible(true);
      } else {
        Alert.alert('안내', res?.message || '광고 리워드는 서버 검증(SSV) 완료 후 지급됩니다.');
      }
    } catch (err: any) {
      Alert.alert('안내', err?.response?.data?.message || '광고 리워드 처리 중 오류가 발생했습니다.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSpinRoulette = async () => {
    if (spinning) return;
    setSpinning(true);
    setSpinResultText(null);
    spinAnim.setValue(0);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});

    Animated.timing(spinAnim, {
      toValue: 1,
      duration: 1400,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    try {
      const res = await claimWelcomeSpin();
      setTimeout(async () => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setSpinResultText(res?.message || '웰컴 룰렛 보상이 지급되었습니다.');
        await Promise.all([loadStatus(), refreshMe?.()]);
        setSpinning(false);
      }, 1400);
    } catch (err: any) {
      setSpinning(false);
      Alert.alert('웰컴 룰렛 안내', err?.response?.data?.message || '웰컴 룰렛 참여 조건을 확인해주세요.');
    }
  };

  const handleOpenCapsule = async () => {
    if (openingCapsule) return;
    setOpeningCapsule(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    Animated.sequence([
      Animated.timing(capsuleScaleAnim, { toValue: 1.15, duration: 150, useNativeDriver: true }),
      Animated.timing(capsuleScaleAnim, { toValue: 0.95, duration: 150, useNativeDriver: true }),
      Animated.timing(capsuleScaleAnim, { toValue: 1, duration: 150, useNativeDriver: true }),
    ]).start();

    try {
      const res = await openRewardCapsule('MOBILE_APP');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setCapsuleResult(res);
      await Promise.all([loadStatus(), refreshMe?.()]);
    } catch (err: any) {
      Alert.alert('캡슐 오픈 안내', err?.response?.data?.message || '출석 또는 광고 시청 후 열 수 있습니다.');
    } finally {
      setOpeningCapsule(false);
    }
  };

  const formatCountdown = (sec: number) => {
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${d}일 ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleOfferwallShouldStartLoad = (request: { url?: string }) => {
    const url = String(request?.url || '');
    if (!url) return true;
    if (url.startsWith('http://') || url.startsWith('https://') || url === 'about:blank') {
      return true;
    }
    Linking.openURL(url).catch(() => {
      Alert.alert('앱 실행 안내', '연결된 외부 앱 또는 스토어를 열 수 없습니다.');
    });
    return false;
  };

  const handleShareCode = async () => {
    const code = status?.referral?.referralCode || 'MOCCO01';
    await Share.share({
      message: `모꼬(MOCCO)에 초대합니다! 가입 후 본인인증을 완료하고 초대코드 [${code}]를 입력하면 무료 꿀떡을 드려요.`,
    }).catch(() => {});
  };

  const handleVerifyCiReferral = async () => {
    setBusyKey('referral');
    try {
      const res = await verifyCiAndReferral({
        referralCode: inviteCodeInput.trim() || undefined,
      });
      Alert.alert('본인인증 · 초대 보상', res?.message || '처리가 완료되었습니다.');
      setInviteCodeInput('');
      await Promise.all([loadStatus(), refreshMe?.()]);
    } catch (err: any) {
      Alert.alert('안내', err?.response?.data?.message || '본인인증 및 초대 코드 처리에 실패했습니다.');
    } finally {
      setBusyKey(null);
    }
  };

  const freeBalance = Number(status?.freeHoneyBalance ?? 0);
  const expiringSoon = Number(status?.expiringSoonAmount ?? 0);
  const expiryDays = Number(status?.policies?.freeHoneyExpiryDays ?? 60);
  const adWatchCount = Number(status?.adReward?.todayWatchCount ?? 0);
  const adDailyLimit = Number(status?.adReward?.dailyLimit ?? 5);
  const adRewardPts = Number(status?.adReward?.rewardPoints ?? 10);
  const attRewardPts = Number(status?.attendance?.rewardPoints ?? 5);
  const refRewardPts = Number(status?.referral?.rewardPoints ?? 50);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>무료 꿀떡 충전소</Text>
        <TouchableOpacity onPress={() => navigation.navigate('GiftishowExchange')} style={styles.headerAction}>
          <Text style={styles.headerActionText}>기프티콘 교환</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#FF2D78" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadStatus(); }} />}
        >
          {/* 보유 무료 꿀떡 요약 */}
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>기프티콘 교환 가능 무료 꿀떡</Text>
            <Text style={styles.summaryValue}>{freeBalance.toLocaleString()} 꿀떡</Text>
            <Text style={styles.summaryHint}>
              유효기간 {expiryDays}일 · 14일 내 소멸 예정 {expiringSoon.toLocaleString()} 꿀떡 · 현금 출금 불가
            </Text>
          </View>

          {/* 첫 기프티콘 달성 꿀떡 항아리 게이지 */}
          <View style={styles.card}>
            <View style={styles.gaugeHeaderRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={[styles.iconBox, { backgroundColor: '#FFEBF0', width: 36, height: 36 }]}>
                  <Ionicons name="gift" size={18} color="#FF3B6B" />
                </View>
                <View>
                  <Text style={styles.cardTitle}>첫 기프티콘 달성 꿀떡 게이지</Text>
                  <Text style={styles.cardDesc}>
                    목표 {(status?.welcomeMission?.targetHoney ?? 2000).toLocaleString()} 꿀떡 달성 시 쿠폰 교환
                  </Text>
                </View>
              </View>
              <View style={styles.percentPill}>
                <Text style={styles.percentPillText}>
                  {Number(status?.welcomeMission?.progressPercent ?? 0)}%
                </Text>
              </View>
            </View>

            <View style={styles.progressTrack}>
              <Animated.View
                style={[
                  styles.progressFill,
                  {
                    width: gaugeAnim.interpolate({
                      inputRange: [0, 100],
                      outputRange: ['0%', '100%'],
                    }),
                  },
                ]}
              />
            </View>

            <View style={styles.gaugeFooterRow}>
              <Text style={styles.gaugeSubText}>
                {(status?.welcomeMission?.remainingHoney ?? 2000) === 0
                  ? '목표 달성! 지금 바로 기프티콘으로 교환하세요.'
                  : `목표까지 ${(status?.welcomeMission?.remainingHoney ?? 2000).toLocaleString()} 꿀떡 남음`}
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {!status?.welcomeMission?.claimed && (
                  <TouchableOpacity
                    style={styles.primaryBtn}
                    onPress={() => setSpinModalVisible(true)}
                  >
                    <Text style={styles.primaryBtnText}>웰컴 룰렛</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={styles.outlineBtn} onPress={handleShareCode}>
                  <Text style={styles.outlineBtnText}>친구 초대</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* 주간 꿀떡 래플 & 캡슐 보드 */}
          <View style={styles.card}>
            <View style={styles.gaugeHeaderRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <View style={[styles.iconBox, { backgroundColor: '#F1F5F9', width: 36, height: 36 }]}>
                  <Ionicons name="trophy" size={18} color="#0F172A" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>주간 꿀떡 래플 추첨</Text>
                  <Text style={styles.cardDesc} numberOfLines={1}>
                    {raffleInfo?.prizeName || status?.raffle?.prizeName || '교촌치킨 허니콤보 + 콜라 1.25L'}
                  </Text>
                </View>
              </View>
              <View style={styles.countdownBadge}>
                <Ionicons name="time-outline" size={12} color="#FF3B6B" />
                <Text style={styles.countdownText}>{formatCountdown(countdownSec)}</Text>
              </View>
            </View>

            <View style={styles.raffleMetricsRow}>
              <View style={styles.raffleMetricBox}>
                <Text style={styles.raffleMetricLabel}>내 응모권</Text>
                <Text style={[styles.raffleMetricVal, { color: '#FF3B6B' }]}>
                  {raffleInfo?.myTickets ?? status?.raffle?.tickets ?? 0}매
                </Text>
              </View>
              <View style={styles.raffleMetricBox}>
                <Text style={styles.raffleMetricLabel}>전체 참여자</Text>
                <Text style={styles.raffleMetricVal}>
                  {(raffleInfo?.totalParticipants ?? 0).toLocaleString()}명
                </Text>
              </View>
              <TouchableOpacity
                style={[
                  styles.capsuleTriggerBtn,
                  (status?.capsule?.availableCount ?? 0) <= 0 && styles.disabledBtn,
                ]}
                disabled={(status?.capsule?.availableCount ?? 0) <= 0}
                onPress={() => {
                  setCapsuleResult(null);
                  setCapsuleModalVisible(true);
                }}
              >
                <Ionicons name="cube-outline" size={15} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>
                  캡슐 ({status?.capsule?.availableCount ?? 0})
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* 보너스 이벤트: 친구 2명 초대 100원 공구 교차 연결 */}
          <TouchableOpacity
            style={styles.card}
            activeOpacity={0.85}
            onPress={() =>
              navigation.navigate('Market', {
                screen: 'MarketMain',
                params: { initialTab: 'B2C_GROUP' },
              })
            }
          >
            <View style={styles.cardRow}>
              <View style={[styles.iconBox, { backgroundColor: '#FFEBF0' }]}>
                <Ionicons name="people" size={20} color="#FF3B6B" />
              </View>
              <View style={styles.cardBody}>
                <Text style={styles.cardTitle}>[보너스 이벤트] 친구 2명 초대 100원 공구</Text>
                <Text style={styles.cardDesc}>
                  생필품을 100원에 결제하고 친구 2명 초대 시 즉시 발송됩니다.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#FF3B6B" />
            </View>
          </TouchableOpacity>

          {/* 1. AdMob 보상형 동영상 광고 */}
          <View style={styles.card}>
            <View style={styles.cardRow}>
              <View style={[styles.iconBox, { backgroundColor: '#FEF3C7' }]}>
                <Ionicons name="play-circle" size={22} color="#D97706" />
              </View>
              <View style={styles.cardBody}>
                <Text style={styles.cardTitle}>보상형 동영상 광고 시청</Text>
                <Text style={styles.cardDesc}>
                  1회 시청 시 +{adRewardPts} 무료 꿀떡 (오늘 {adWatchCount}/{adDailyLimit}회)
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.primaryBtn, adWatchCount >= adDailyLimit && styles.disabledBtn]}
                disabled={busyKey === 'ad' || adWatchCount >= adDailyLimit}
                onPress={handleWatchAd}
              >
                <Text style={styles.primaryBtnText}>
                  {busyKey === 'ad' ? '처리중' : adWatchCount >= adDailyLimit ? '완료' : '시청하기'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* 2. 일일 출석체크 */}
          <View style={styles.card}>
            <View style={styles.cardRow}>
              <View style={[styles.iconBox, { backgroundColor: '#DBEAFE' }]}>
                <Ionicons name="calendar-outline" size={22} color="#2563EB" />
              </View>
              <View style={styles.cardBody}>
                <Text style={styles.cardTitle}>매일 출석체크 보너스</Text>
                <Text style={styles.cardDesc}>출석 시 즉시 +{attRewardPts} 무료 꿀떡 적립</Text>
              </View>
              <TouchableOpacity
                style={[styles.primaryBtn, status?.attendance?.checkedInToday && styles.disabledBtn]}
                disabled={busyKey === 'attendance' || Boolean(status?.attendance?.checkedInToday)}
                onPress={handleAttendance}
              >
                <Text style={styles.primaryBtnText}>
                  {status?.attendance?.checkedInToday ? '출석완료' : '출석하기'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* 3. 친구초대 (본인인증 CI 완료 트리거) */}
          <View style={styles.card}>
            <View style={styles.cardRow}>
              <View style={[styles.iconBox, { backgroundColor: '#F3E8FF' }]}>
                <Ionicons name="people-outline" size={22} color="#7C3AED" />
              </View>
              <View style={styles.cardBody}>
                <Text style={styles.cardTitle}>친구초대 이벤트 (+{refRewardPts} 꿀떡)</Text>
                <Text style={styles.cardDesc}>
                  내 초대코드: <Text style={{ fontWeight: '700', color: '#0F172A' }}>{status?.referral?.referralCode || 'MOCCO01'}</Text> (본인인증 완료 시 양측 지급)
                </Text>
              </View>
              <TouchableOpacity style={styles.outlineBtn} onPress={handleShareCode}>
                <Text style={styles.outlineBtnText}>공유</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.referralBox}>
              <TextInput
                value={inviteCodeInput}
                onChangeText={setInviteCodeInput}
                placeholder="초대 코드 입력 (선택)"
                autoCapitalize="characters"
                style={styles.input}
              />
              <TouchableOpacity
                style={styles.secondaryBtn}
                disabled={busyKey === 'referral'}
                onPress={handleVerifyCiReferral}
              >
                <Text style={styles.secondaryBtnText}>
                  {status?.referral?.ciVerified ? '초대코드 등록' : '본인인증 · 받기'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* 4. 무료 꿀떡 미션 충전소 (활성화된 오퍼월이 1개 이상일 때만 노출 - 심사 안전) */}
          {offerwalls.length > 0 && (
            <View style={{ gap: 10 }}>
              <Text style={{ fontSize: 13, fontWeight: '800', color: '#0F172A', marginTop: 4 }}>
                무료 꿀떡 미션 충전소
              </Text>
              {offerwalls.map((ow) => (
                <TouchableOpacity
                  key={ow.providerCode}
                  style={styles.card}
                  activeOpacity={0.85}
                  onPress={() => setActiveOfferwall(ow)}
                >
                  <View style={styles.cardRow}>
                    <View style={[styles.iconBox, { backgroundColor: '#FFF1F2' }]}>
                      <Ionicons name="sparkles" size={20} color="#FF2D78" />
                    </View>
                    <View style={styles.cardBody}>
                      <Text style={styles.cardTitle}>{ow.displayName}</Text>
                      <Text style={styles.cardDesc}>{ow.description}</Text>
                    </View>
                    <View style={styles.primaryBtn}>
                      <Text style={styles.primaryBtnText}>참여</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </ScrollView>
      )}

      {/* 오퍼월 인앱 웹뷰 모달 (닫기 시 잔액 자동 새로고침) */}
      <Modal
        visible={Boolean(activeOfferwall)}
        animationType="slide"
        onRequestClose={() => {
          setActiveOfferwall(null);
          void Promise.all([loadStatus(), refreshMe?.()]);
        }}
      >
        <SafeAreaView style={styles.container} edges={['top']}>
          <View style={styles.header}>
            <TouchableOpacity
              onPress={() => {
                setActiveOfferwall(null);
                void Promise.all([loadStatus(), refreshMe?.()]);
              }}
              style={styles.backBtn}
            >
              <Ionicons name="close" size={22} color="#0F172A" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>{activeOfferwall?.displayName || '미션 충전소'}</Text>
            <View style={{ width: 30 }} />
          </View>
          {activeOfferwall?.webviewUrl ? (
            <WebView
              source={{ uri: activeOfferwall.webviewUrl }}
              style={{ flex: 1 }}
              onShouldStartLoadWithRequest={handleOfferwallShouldStartLoad}
              originWhitelist={['http://*', 'https://*', 'intent://*', 'market://*', 'kakaotalk://*', 'instagram://*']}
            />
          ) : null}
        </SafeAreaView>
      </Modal>

      {/* 6칸 원형 웰컴 스핀 룰렛 모달 */}
      <Modal
        visible={spinModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setSpinModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>신규 웰컴 기프티콘 룰렛</Text>
              <TouchableOpacity onPress={() => setSpinModalVisible(false)}>
                <Ionicons name="close" size={22} color="#475569" />
              </TouchableOpacity>
            </View>

            <View style={styles.rouletteContainer}>
              <View style={styles.roulettePointer}>
                <Ionicons name="caret-down" size={22} color="#FF3B6B" />
              </View>
              <Animated.View
                style={[
                  styles.rouletteWheel,
                  {
                    transform: [
                      {
                        rotate: spinAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: ['0deg', '1440deg'],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <View style={styles.rouletteInner}>
                  <Text style={styles.rouletteLabel}>50% START</Text>
                  <Text style={styles.rouletteAmount}>
                    {(status?.welcomeMission?.spinRewardHoney ?? 1000).toLocaleString()}
                  </Text>
                  <Text style={styles.rouletteUnit}>무료 꿀떡</Text>
                </View>
              </Animated.View>
            </View>

            {spinResultText ? (
              <View style={styles.resultBox}>
                <Text style={styles.resultText}>{spinResultText}</Text>
                <TouchableOpacity style={styles.modalPrimaryBtn} onPress={handleShareCode}>
                  <Ionicons name="share-social" size={16} color="#FFFFFF" />
                  <Text style={styles.modalPrimaryBtnText}>친구 초대하고 나머지 채우기</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.modalPrimaryBtn, spinning && styles.disabledBtn]}
                disabled={spinning}
                onPress={handleSpinRoulette}
              >
                <Text style={styles.modalPrimaryBtnText}>
                  {spinning ? '룰렛 회전 중...' : '룰렛 돌리고 50% 시작 혜택 받기'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>

      {/* 모꼬 캡슐 오픈 모달 */}
      <Modal
        visible={capsuleModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCapsuleModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>모꼬 보너스 캡슐</Text>
              <TouchableOpacity onPress={() => setCapsuleModalVisible(false)}>
                <Ionicons name="close" size={22} color="#475569" />
              </TouchableOpacity>
            </View>

            <Animated.View
              style={[styles.capsuleIconWrap, { transform: [{ scale: capsuleScaleAnim }] }]}
            >
              <Ionicons
                name={capsuleResult ? 'ticket' : 'cube'}
                size={40}
                color="#FF3B6B"
              />
            </Animated.View>

            {capsuleResult ? (
              <View style={styles.resultBox}>
                <Text style={styles.capsuleResultTitle}>
                  +{capsuleResult.bonusHoney} 무료 꿀떡 &amp; 래플 응모권 1매
                </Text>
                <Text style={styles.capsuleResultDesc}>{capsuleResult.message}</Text>
                <Text style={styles.capsuleTicketInfo}>
                  현재 보유 응모권: {capsuleResult.raffleTickets}매
                </Text>
                <TouchableOpacity
                  style={styles.modalPrimaryBtn}
                  onPress={() => setCapsuleModalVisible(false)}
                >
                  <Text style={styles.modalPrimaryBtnText}>확인</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ gap: 12 }}>
                <Text style={styles.capsuleResultDesc}>
                  캡슐을 열면 5~50 무료 꿀떡 랜덤 보너스와 주간 래플 응모권 1매가 지급됩니다.
                </Text>
                <TouchableOpacity
                  style={[styles.modalPrimaryBtn, openingCapsule && styles.disabledBtn]}
                  disabled={openingCapsule}
                  onPress={handleOpenCapsule}
                >
                  <Text style={styles.modalPrimaryBtnText}>
                    {openingCapsule ? '캡슐 여는 중...' : '모꼬 캡슐 지금 열기'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  headerAction: { backgroundColor: '#FFF1F2', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  headerActionText: { fontSize: 12, fontWeight: '700', color: '#E11D48' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, gap: 12 },
  summaryCard: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 18,
  },
  summaryLabel: { fontSize: 12, color: '#CBD5E1', fontWeight: '600' },
  summaryValue: { fontSize: 26, fontWeight: '800', color: '#FFFFFF', marginTop: 4 },
  summaryHint: { fontSize: 11, color: '#94A3B8', marginTop: 6 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cardBody: { flex: 1 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  cardDesc: { fontSize: 12, color: '#64748B', marginTop: 2 },
  primaryBtn: { backgroundColor: '#FF2D78', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  disabledBtn: { backgroundColor: '#94A3B8' },
  primaryBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  outlineBtn: { borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
  outlineBtnText: { color: '#334155', fontSize: 12, fontWeight: '700' },
  referralBox: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  input: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0F172A',
  },
  secondaryBtn: { backgroundColor: '#1E293B', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10 },
  secondaryBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  gaugeHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  percentPill: { backgroundColor: '#FFEBF0', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  percentPillText: { fontSize: 12, fontWeight: '700', color: '#FF3B6B' },
  progressTrack: {
    height: 10,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: '#FF3B6B', borderRadius: 999 },
  gaugeFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    gap: 8,
  },
  gaugeSubText: { flex: 1, fontSize: 11, color: '#475569', fontWeight: '600' },
  countdownBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  countdownText: { fontSize: 11, fontWeight: '700', color: '#0F172A' },
  raffleMetricsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  raffleMetricBox: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 10,
  },
  raffleMetricLabel: { fontSize: 11, color: '#64748B' },
  raffleMetricVal: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  capsuleTriggerBtn: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 20,
    gap: 16,
  },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  rouletteContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 8 },
  roulettePointer: { marginBottom: -8, zIndex: 2 },
  rouletteWheel: {
    width: 156,
    height: 156,
    borderRadius: 78,
    borderWidth: 5,
    borderColor: '#FF3B6B',
    backgroundColor: '#FFEBF0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rouletteInner: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rouletteLabel: { fontSize: 10, fontWeight: '700', color: '#64748B' },
  rouletteAmount: { fontSize: 24, fontWeight: '800', color: '#FF3B6B' },
  rouletteUnit: { fontSize: 11, fontWeight: '700', color: '#0F172A' },
  resultBox: { gap: 10, alignItems: 'center' },
  resultText: { fontSize: 13, fontWeight: '700', color: '#E02956', textAlign: 'center' },
  modalPrimaryBtn: {
    width: '100%',
    backgroundColor: '#FF3B6B',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  modalPrimaryBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  capsuleIconWrap: {
    width: 76,
    height: 76,
    borderRadius: 20,
    backgroundColor: '#FFEBF0',
    borderWidth: 1,
    borderColor: '#FECDD3',
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  capsuleResultTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A', textAlign: 'center' },
  capsuleResultDesc: { fontSize: 12, color: '#475569', textAlign: 'center', lineHeight: 18 },
  capsuleTicketInfo: { fontSize: 12, fontWeight: '700', color: '#FF3B6B' },
});
