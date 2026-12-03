import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useAuth } from '../../context/AuthContext';
import {
  claimWelcomeSpin,
  getActiveEvents,
  getEndedEvents,
  getRewardsStatus,
  getWeeklyRaffle,
  openRewardCapsule,
  type EventCampaignItem,
} from '../../services/adsService';

function formatDDay(endAt: string): string {
  const diff = new Date(endAt).getTime() - Date.now();
  if (diff <= 0) return '종료됨';
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
  if (days >= 180) return '상시 진행';
  return `D-${days}`;
}

function formatCountdown(sec: number): string {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${d}일 ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function EventsScreen({ navigation }: any) {
  const { refreshMe } = useAuth();
  const [tab, setTab] = useState<'ACTIVE' | 'ENDED'>('ACTIVE');
  const [activeEvents, setActiveEvents] = useState<EventCampaignItem[]>([]);
  const [endedEvents, setEndedEvents] = useState<EventCampaignItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [selectedEvent, setSelectedEvent] = useState<EventCampaignItem | null>(null);
  const [rewardStatus, setRewardStatus] = useState<any>(null);
  const [raffleInfo, setRaffleInfo] = useState<any>(null);
  const [countdownSec, setCountdownSec] = useState(0);

  const [spinning, setSpinning] = useState(false);
  const [spinResultText, setSpinResultText] = useState<string | null>(null);
  const [openingCapsule, setOpeningCapsule] = useState(false);
  const [capsuleResult, setCapsuleResult] = useState<any>(null);

  const spinAnim = useRef(new Animated.Value(0)).current;
  const gaugeAnim = useRef(new Animated.Value(0)).current;
  const capsuleScaleAnim = useRef(new Animated.Value(1)).current;

  const loadAll = useCallback(async () => {
    try {
      const [act, end, status, raffle] = await Promise.all([
        getActiveEvents(false),
        getEndedEvents(),
        getRewardsStatus().catch(() => null),
        getWeeklyRaffle().catch(() => null),
      ]);
      setActiveEvents(act);
      setEndedEvents(end);
      setRewardStatus(status);
      if (raffle) {
        setRaffleInfo(raffle);
        setCountdownSec(Number(raffle.remainingSeconds ?? 0));
      }
      const pct = Number(status?.welcomeMission?.progressPercent ?? 0);
      Animated.timing(gaugeAnim, {
        toValue: pct,
        duration: 600,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start();
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [gaugeAnim]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (countdownSec <= 0) return;
    const t = setInterval(() => {
      setCountdownSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [countdownSec > 0]);

  const handleOpenEvent = (ev: EventCampaignItem) => {
    if (tab === 'ENDED') return;
    setSpinResultText(null);
    setCapsuleResult(null);
    setSelectedEvent(ev);
  };

  const handleSpin = async () => {
    if (spinning) return;
    setSpinning(true);
    setSpinResultText(null);
    spinAnim.setValue(0);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});

    Animated.timing(spinAnim, {
      toValue: 1,
      duration: 1300,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    try {
      const res = await claimWelcomeSpin();
      setTimeout(async () => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setSpinResultText(res?.message || '웰컴 룰렛 보상이 지급되었습니다.');
        await Promise.all([loadAll(), refreshMe?.()]);
        setSpinning(false);
      }, 1300);
    } catch (err: any) {
      setSpinning(false);
      Alert.alert('안내', err?.response?.data?.message || '본인인증 완료 후 1회 참여할 수 있습니다.');
    }
  };

  const handleOpenCapsule = async () => {
    if (openingCapsule) return;
    setOpeningCapsule(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    Animated.sequence([
      Animated.timing(capsuleScaleAnim, { toValue: 1.15, duration: 140, useNativeDriver: true }),
      Animated.timing(capsuleScaleAnim, { toValue: 1, duration: 140, useNativeDriver: true }),
    ]).start();
    try {
      const res = await openRewardCapsule('MOBILE_EVENTS_HUB');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setCapsuleResult(res);
      await Promise.all([loadAll(), refreshMe?.()]);
    } catch (err: any) {
      Alert.alert('캡슐 안내', err?.response?.data?.message || '무료 꿀떡 충전소에서 출석/광고 완료 후 열 수 있습니다.');
    } finally {
      setOpeningCapsule(false);
    }
  };

  const list = tab === 'ACTIVE' ? activeEvents : endedEvents;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>모꼬 이벤트</Text>
        <TouchableOpacity
          onPress={() => navigation.navigate('FreeHoneyStation')}
          style={styles.headerAction}
        >
          <Text style={styles.headerActionText}>충전소</Text>
        </TouchableOpacity>
      </View>

      {/* Segment Tab Bar */}
      <View style={styles.segmentWrap}>
        <TouchableOpacity
          style={[styles.segmentBtn, tab === 'ACTIVE' && styles.segmentBtnActive]}
          onPress={() => setTab('ACTIVE')}
        >
          <Text style={[styles.segmentText, tab === 'ACTIVE' && styles.segmentTextActive]}>
            진행 중인 이벤트 ({activeEvents.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segmentBtn, tab === 'ENDED' && styles.segmentBtnActive]}
          onPress={() => setTab('ENDED')}
        >
          <Text style={[styles.segmentText, tab === 'ENDED' && styles.segmentTextActive]}>
            종료된 이벤트 ({endedEvents.length})
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#FF3B6B" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void loadAll();
              }}
            />
          }
        >
          {list.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="gift-outline" size={32} color="#94A3B8" />
              <Text style={styles.emptyText}>
                {tab === 'ACTIVE' ? '현재 진행 중인 이벤트가 없습니다.' : '종료된 이벤트가 없습니다.'}
              </Text>
            </View>
          ) : (
            list.map((ev) => (
              <TouchableOpacity
                key={ev.id}
                activeOpacity={tab === 'ACTIVE' ? 0.88 : 1}
                style={[styles.eventCard, tab === 'ENDED' && { opacity: 0.7 }]}
                onPress={() => handleOpenEvent(ev)}
              >
                {ev.bannerImageUrl ? (
                  <View style={styles.bannerBox}>
                    <Image source={{ uri: ev.bannerImageUrl }} style={styles.bannerImg} resizeMode="cover" />
                    <View style={styles.ddayBadge}>
                      <Text style={styles.ddayText}>
                        {tab === 'ACTIVE' ? formatDDay(ev.endAt) : '종료'}
                      </Text>
                    </View>
                  </View>
                ) : null}
                <View style={styles.cardBody}>
                  <View style={styles.cardTitleRow}>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {ev.title}
                    </Text>
                    {!ev.bannerImageUrl ? (
                      <View style={styles.inlineDday}>
                        <Text style={styles.inlineDdayText}>
                          {tab === 'ACTIVE' ? formatDDay(ev.endAt) : '종료'}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.cardSub} numberOfLines={2}>
                    {ev.subtitle}
                  </Text>
                  <View style={styles.cardFooter}>
                    <Text style={styles.periodText}>
                      {String(ev.startAt).slice(0, 10)} ~ {String(ev.endAt).slice(0, 10)}
                    </Text>
                    {tab === 'ACTIVE' ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                        <Text style={styles.ctaLink}>참여하기</Text>
                        <Ionicons name="chevron-forward" size={14} color="#FF3B6B" />
                      </View>
                    ) : null}
                  </View>
                </View>
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      )}

      {/* Event Detail Modal */}
      <Modal
        visible={Boolean(selectedEvent)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedEvent(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} numberOfLines={1}>
                {selectedEvent?.title}
              </Text>
              <TouchableOpacity onPress={() => setSelectedEvent(null)}>
                <Ionicons name="close" size={22} color="#475569" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalDesc}>
              {selectedEvent?.description || selectedEvent?.subtitle}
            </Text>

            {selectedEvent?.engineType === 'WELCOME_SPIN' ? (
              <View style={{ gap: 14 }}>
                <View style={styles.gaugeBox}>
                  <View style={styles.gaugeRow}>
                    <Text style={styles.gaugeLabel}>첫 기프티콘 목표 게이지</Text>
                    <Text style={styles.gaugePct}>
                      {Number(rewardStatus?.welcomeMission?.progressPercent ?? 0)}%
                    </Text>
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
                </View>

                <View style={{ alignItems: 'center', paddingVertical: 6 }}>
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
                      <Text style={styles.rouletteLabel}>WELCOME</Text>
                      <Text style={styles.rouletteAmount}>
                        {Number(selectedEvent.configJson?.rewardHoney ?? 1000).toLocaleString()}
                      </Text>
                      <Text style={styles.rouletteUnit}>무료 꿀떡</Text>
                    </View>
                  </Animated.View>
                </View>

                {spinResultText ? (
                  <View style={styles.resultBox}>
                    <Text style={styles.resultText}>{spinResultText}</Text>
                    <TouchableOpacity
                      style={styles.primaryBtn}
                      onPress={() => {
                        const code = rewardStatus?.referral?.referralCode || 'MOCCO01';
                        void Share.share({
                          message: `모꼬(MOCCO) 초대 코드 [${code}]로 가입하고 무료 꿀떡을 받아보세요!`,
                        }).catch(() => {});
                      }}
                    >
                      <Text style={styles.primaryBtnText}>친구 초대 링크 공유</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={[
                      styles.primaryBtn,
                      (spinning || rewardStatus?.welcomeMission?.claimed) && styles.disabledBtn,
                    ]}
                    disabled={spinning || Boolean(rewardStatus?.welcomeMission?.claimed)}
                    onPress={handleSpin}
                  >
                    <Text style={styles.primaryBtnText}>
                      {rewardStatus?.welcomeMission?.claimed
                        ? '이미 참여 완료'
                        : spinning
                          ? '룰렛 회전 중...'
                          : '룰렛 돌리고 보상 받기'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : null}

            {selectedEvent?.engineType === 'RAFFLE_CAPSULE' ? (
              <View style={{ gap: 12 }}>
                <View style={styles.raffleSummaryBox}>
                  <View style={styles.gaugeRow}>
                    <Text style={styles.gaugeLabel}>
                      {selectedEvent.configJson?.prizeName || raffleInfo?.prizeName}
                    </Text>
                    <Text style={styles.countdownText}>{formatCountdown(countdownSec)}</Text>
                  </View>
                  <View style={styles.raffleStatsRow}>
                    <View style={styles.raffleStatItem}>
                      <Text style={styles.raffleStatLabel}>내 응모권</Text>
                      <Text style={[styles.raffleStatVal, { color: '#FF3B6B' }]}>
                        {raffleInfo?.myTickets ?? rewardStatus?.raffle?.tickets ?? 0}매
                      </Text>
                    </View>
                    <View style={styles.raffleStatItem}>
                      <Text style={styles.raffleStatLabel}>오픈 가능 캡슐</Text>
                      <Text style={styles.raffleStatVal}>
                        {rewardStatus?.capsule?.availableCount ?? 0}개
                      </Text>
                    </View>
                  </View>
                </View>

                {capsuleResult ? (
                  <View style={styles.resultBox}>
                    <Text style={styles.resultText}>
                      +{capsuleResult.bonusHoney} 무료 꿀떡 &amp; 응모권 1매 획득
                    </Text>
                  </View>
                ) : (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      style={[
                        styles.primaryBtn,
                        { flex: 1 },
                        (openingCapsule || (rewardStatus?.capsule?.availableCount ?? 0) <= 0) &&
                          styles.disabledBtn,
                      ]}
                      disabled={openingCapsule || (rewardStatus?.capsule?.availableCount ?? 0) <= 0}
                      onPress={handleOpenCapsule}
                    >
                      <Text style={styles.primaryBtnText}>
                        {openingCapsule ? '여는 중...' : '캡슐 열기'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.outlineBtn}
                      onPress={() => {
                        setSelectedEvent(null);
                        navigation.navigate('FreeHoneyStation');
                      }}
                    >
                      <Text style={styles.outlineBtnText}>충전소 미션</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ) : null}

            {selectedEvent?.engineType === 'PARTY_GROUP_BUY' ? (
              <View style={{ gap: 12 }}>
                <View style={styles.partySlotsRow}>
                  <View style={[styles.partySlot, styles.partySlotFilled]}>
                    <Ionicons name="checkmark-circle" size={16} color="#FF3B6B" />
                    <Text style={styles.partySlotFilledText}>나 (결제)</Text>
                  </View>
                  <View style={styles.partySlot}>
                    <Ionicons name="person-add-outline" size={16} color="#94A3B8" />
                    <Text style={styles.partySlotEmptyText}>빈 슬롯 1</Text>
                  </View>
                  <View style={styles.partySlot}>
                    <Ionicons name="person-add-outline" size={16} color="#94A3B8" />
                    <Text style={styles.partySlotEmptyText}>빈 슬롯 2</Text>
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={() => {
                    setSelectedEvent(null);
                    const linkedId = selectedEvent.configJson?.linkedProductId;
                    if (linkedId) {
                      navigation.navigate('Market', {
                        screen: 'ProductDetail',
                        params: { productId: linkedId },
                      });
                    } else {
                      navigation.navigate('Market', {
                        screen: 'MarketMain',
                        params: { initialTab: 'B2C_GROUP' },
                      });
                    }
                  }}
                >
                  <Text style={styles.primaryBtnText}>100원 공구 상품 보러가기</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {selectedEvent?.engineType === 'PROMO_BANNER' ? (
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => {
                  void Share.share({
                    message: `[모꼬 이벤트] ${selectedEvent.title} - ${selectedEvent.subtitle}`,
                  }).catch(() => {});
                }}
              >
                <Text style={styles.primaryBtnText}>이벤트 공유하기</Text>
              </TouchableOpacity>
            ) : null}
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
  headerAction: { backgroundColor: '#FFEBF0', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  headerActionText: { fontSize: 12, fontWeight: '700', color: '#FF3B6B' },
  segmentWrap: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 12,
    padding: 4,
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  segmentBtn: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  segmentBtnActive: { backgroundColor: '#FFFFFF' },
  segmentText: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  segmentTextActive: { color: '#FF3B6B', fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, gap: 12 },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 36,
    alignItems: 'center',
    gap: 8,
  },
  emptyText: { fontSize: 13, color: '#64748B' },
  eventCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  bannerBox: { height: 130, backgroundColor: '#F1F5F9', position: 'relative' },
  bannerImg: { width: '100%', height: '100%' },
  ddayBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  ddayText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  cardBody: { padding: 14, gap: 6 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { flex: 1, fontSize: 15, fontWeight: '800', color: '#0F172A' },
  inlineDday: { backgroundColor: '#FFEBF0', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  inlineDdayText: { fontSize: 11, fontWeight: '700', color: '#FF3B6B' },
  cardSub: { fontSize: 12, color: '#475569', lineHeight: 18 },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  periodText: { fontSize: 11, color: '#94A3B8' },
  ctaLink: { fontSize: 12, fontWeight: '700', color: '#FF3B6B' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    gap: 14,
  },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  modalTitle: { flex: 1, fontSize: 16, fontWeight: '800', color: '#0F172A' },
  modalDesc: { fontSize: 13, color: '#475569', lineHeight: 19 },
  gaugeBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  gaugeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  gaugeLabel: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  gaugePct: { fontSize: 12, fontWeight: '800', color: '#FF3B6B' },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: '#FF3B6B', borderRadius: 999 },
  rouletteWheel: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 5,
    borderColor: '#FF3B6B',
    backgroundColor: '#FFEBF0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rouletteInner: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rouletteLabel: { fontSize: 10, fontWeight: '700', color: '#64748B' },
  rouletteAmount: { fontSize: 22, fontWeight: '800', color: '#FF3B6B' },
  rouletteUnit: { fontSize: 11, fontWeight: '700', color: '#0F172A' },
  resultBox: {
    backgroundColor: '#FFEBF0',
    borderRadius: 12,
    padding: 12,
    gap: 10,
    alignItems: 'center',
  },
  resultText: { fontSize: 13, fontWeight: '700', color: '#E02956', textAlign: 'center' },
  primaryBtn: {
    backgroundColor: '#FF3B6B',
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: { backgroundColor: '#94A3B8' },
  primaryBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  outlineBtn: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  outlineBtnText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  raffleSummaryBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  countdownText: { fontSize: 11, fontWeight: '700', color: '#FF3B6B' },
  raffleStatsRow: { flexDirection: 'row', gap: 8 },
  raffleStatItem: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    padding: 8,
    alignItems: 'center',
  },
  raffleStatLabel: { fontSize: 11, color: '#64748B' },
  raffleStatVal: { fontSize: 14, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  partySlotsRow: { flexDirection: 'row', gap: 8 },
  partySlot: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 4,
  },
  partySlotFilled: { borderColor: '#FF3B6B', backgroundColor: '#FFEBF0' },
  partySlotFilledText: { fontSize: 11, fontWeight: '700', color: '#FF3B6B' },
  partySlotEmptyText: { fontSize: 11, fontWeight: '600', color: '#64748B' },
});
