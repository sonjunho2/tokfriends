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
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useAuth } from '../../context/AuthContext';
import { RouletteWheelModal } from '../../components/RouletteWheelModal';
import {
  adStepEventCampaign,
  chargeAdSpinCampaign,
  claimEventCampaign,
  claimEventPartyOrder,
  createEventRaffleReview,
  getActiveEvents,
  getEndedEvents,
  getEventPartyStatus,
  getEventProgress,
  getEventRaffleStatus,
  getRewardsStatus,
  getWeeklyRaffle,
  openEventRaffleCapsule,
  openRewardCapsule,
  spinEventCampaign,
  startEventPartyRound,
  verifyEventPartyAd,
  type EventCampaignItem,
  type EventPartyStatus,
  type EventProgressItem,
  type EventRaffleStatus,
  type Party100ProductItem,
} from '../../services/adsService';

function SafeProductImage({
  uri,
  style,
  fallbackStyle,
  iconSize = 22,
}: {
  uri?: string | null;
  style: any;
  fallbackStyle: any;
  iconSize?: number;
}) {
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    setBroken(false);
  }, [uri]);

  if (!uri || broken) {
    return (
      <View style={fallbackStyle}>
        <Ionicons name="cube-outline" size={iconSize} color="#94A3B8" />
      </View>
    );
  }
  return <Image source={{ uri }} style={style} resizeMode="cover" onError={() => setBroken(true)} />;
}

function extractDetailParts(html?: string | null): { images: string[]; text: string } {
  if (!html) return { images: [], text: '' };
  const imgs: string[] = [];
  const imgRegex = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = imgRegex.exec(html)) !== null) {
    if (m[1]) imgs.push(m[1].startsWith('http://') ? `https://${m[1].slice(7)}` : m[1]);
  }
  const text = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .trim();
  return { images: imgs, text };
}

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

function AnimatedGaugeBar({ percent }: { percent: number }) {
  const anim = useRef(new Animated.Value(percent)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: Math.max(0, Math.min(100, percent)),
      duration: 650,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [percent, anim]);

  const widthInterpolated = anim.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.gaugeTrack}>
      <Animated.View style={[styles.gaugeFill, { width: widthInterpolated }]} />
    </View>
  );
}

function EventBannerBox({ ev, badgeText }: { ev: EventCampaignItem; badgeText: string }) {
  const [broken, setBroken] = useState(false);
  const accent = ev.themeColor || '#FF3B6B';
  const iconName =
    ev.engineType === 'WELCOME_SPIN'
      ? 'disc-outline'
      : ev.engineType === 'PARTY_GROUP_BUY'
      ? 'people-outline'
      : ev.engineType === 'RAFFLE_CAPSULE'
      ? 'trophy-outline'
      : 'gift-outline';

  return (
    <View style={styles.bannerWrap}>
      {ev.bannerImageUrl && !broken ? (
        <Image
          source={{ uri: ev.bannerImageUrl }}
          style={styles.cardBanner}
          resizeMode="cover"
          onError={() => setBroken(true)}
        />
      ) : (
        <View style={[styles.fallbackBanner, { backgroundColor: accent }]}>
          <View style={styles.fallbackTextWrap}>
            <View style={styles.fallbackTag}>
              <Text style={styles.fallbackTagText}>MOCCO EVENT</Text>
            </View>
            <Text style={styles.fallbackTitle} numberOfLines={2}>
              {ev.title}
            </Text>
          </View>
          <View style={styles.fallbackIconBox}>
            <Ionicons name={iconName} size={28} color="#FFFFFF" />
          </View>
        </View>
      )}
      <View style={styles.dDayBadge}>
        <Text style={styles.dDayText}>{badgeText}</Text>
      </View>
    </View>
  );
}

export default function EventsScreen({ navigation }: any) {
  const { user } = useAuth() as any;
  const [tab, setTab] = useState<'ACTIVE' | 'ENDED'>('ACTIVE');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeList, setActiveList] = useState<EventCampaignItem[]>([]);
  const [endedList, setEndedList] = useState<EventCampaignItem[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, EventProgressItem>>({});
  const [partyStatusMap, setPartyStatusMap] = useState<Record<string, EventPartyStatus>>({});
  const [raffleStatusMap, setRaffleStatusMap] = useState<Record<string, EventRaffleStatus>>({});

  // Pure roulette modal
  const [spinModalEvent, setSpinModalEvent] = useState<EventCampaignItem | null>(null);
  const [partyDetailModal, setPartyDetailModal] = useState<{
    campaignId: string;
    product: Party100ProductItem;
    requiredInvites: number;
    specialPrice: number;
    canStart: boolean;
    hasActiveRound: boolean;
  } | null>(null);
  const [detailImageIdx, setDetailImageIdx] = useState(0);

  // Raffle / reward status
  const [rewardStatus, setRewardStatus] = useState<any>(null);
  const [raffleInfo, setRaffleInfo] = useState<any>(null);
  const [countdownSec, setCountdownSec] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [openingCapsule, setOpeningCapsule] = useState(false);
  const [capsuleAnimModal, setCapsuleAnimModal] = useState<{
    campaignId: string;
    title: string;
    phase: 'SHAKING' | 'OPENED';
    ticketGained: number;
    bonusHoney: number;
    myTickets: number;
    estimatedWinRatePct: number;
  } | null>(null);
  const capsuleShakeAnim = useRef(new Animated.Value(0)).current;
  const capsuleSplitAnim = useRef(new Animated.Value(0)).current;
  const confettiBurstAnim = useRef(new Animated.Value(0)).current;
  const [reviewModal, setReviewModal] = useState<{
    campaignId: string;
    rankLabel: string;
    prizeName: string;
    bonusHoney: number;
  } | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewContent, setReviewContent] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [act, end, status, raffle] = await Promise.all([
        getActiveEvents(false),
        getEndedEvents(),
        getRewardsStatus().catch(() => null),
        getWeeklyRaffle().catch(() => null),
      ]);
      setActiveList(act);
      setEndedList(end);
      setRewardStatus(status);
      if (raffle) {
        setRaffleInfo(raffle);
        setCountdownSec(Number(raffle.remainingSeconds ?? 0));
      }

      const entries = await Promise.all(
        act
          .filter((ev) => ev.engineType === 'WELCOME_SPIN')
          .map(async (ev) => {
            const p = await getEventProgress(ev.id);
            return [ev.id, p] as const;
          }),
      );
      const nextMap: Record<string, EventProgressItem> = {};
      for (const [id, p] of entries) {
        if (p) nextMap[id] = p;
      }
      setProgressMap(nextMap);

      const partyEntries = await Promise.all(
        act
          .filter((ev) => ev.engineType === 'PARTY_GROUP_BUY')
          .map(async (ev) => {
            const st = await getEventPartyStatus(ev.id);
            return [ev.id, st] as const;
          }),
      );
      const nextPartyMap: Record<string, EventPartyStatus> = {};
      for (const [id, st] of partyEntries) {
        if (st) nextPartyMap[id] = st;
      }
      setPartyStatusMap(nextPartyMap);

      const raffleEntries = await Promise.all(
        act
          .filter((ev) => ev.engineType === 'RAFFLE_CAPSULE')
          .map(async (ev) => {
            const st = await getEventRaffleStatus(ev.id);
            return [ev.id, st] as const;
          }),
      );
      const nextRaffleMap: Record<string, EventRaffleStatus> = {};
      for (const [id, st] of raffleEntries) {
        if (st) nextRaffleMap[id] = st;
      }
      setRaffleStatusMap(nextRaffleMap);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (countdownSec <= 0) return;
    const t = setInterval(() => {
      setCountdownSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [countdownSec]);

  const handleOpenSpinModal = (ev: EventCampaignItem) => {
    setSpinModalEvent(ev);
  };

  const handleRunPureSpin = async () => {
    if (!spinModalEvent) return null;
    try {
      const res = await spinEventCampaign(spinModalEvent.id);
      if (res?.progress) {
        setProgressMap((prev) => ({ ...prev, [spinModalEvent.id]: res.progress }));
      }
      return res;
    } catch (err: any) {
      Alert.alert('스핀 안내', err?.response?.data?.message || '룰렛 스핀을 진행할 수 없습니다.');
      throw err;
    }
  };

  const handleChargeAdSpin = async () => {
    if (!spinModalEvent) return null;
    try {
      const res = await chargeAdSpinCampaign(spinModalEvent.id);
      if (res?.progress) {
        setProgressMap((prev) => ({ ...prev, [spinModalEvent.id]: res.progress }));
      }
      Alert.alert('스핀 충전 완료', res?.message || '스핀 기회가 충전되었습니다.');
      return res;
    } catch (err: any) {
      Alert.alert('충전 안내', err?.response?.data?.message || '광고 스핀 충전을 진행할 수 없습니다.');
      throw err;
    }
  };

  const handleCloseSpinModal = async () => {
    setSpinModalEvent(null);
    await loadAll();
  };

  const handleAdStep = async (ev: EventCampaignItem) => {
    setBusyId(ev.id);
    try {
      const res = await adStepEventCampaign(ev.id);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (res?.progress) {
        setProgressMap((prev) => ({ ...prev, [ev.id]: res.progress }));
      }
      Alert.alert('광고 시청 미션', res?.message || '게이지가 적립되었습니다.');
    } catch (err: any) {
      Alert.alert('미션 안내', err?.response?.data?.message || '광고 미션을 진행할 수 없습니다.');
    } finally {
      setBusyId(null);
    }
  };

  const handleClaimReward = async (ev: EventCampaignItem) => {
    setBusyId(ev.id);
    try {
      const res = await claimEventCampaign(ev.id);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (res?.progress) {
        setProgressMap((prev) => ({ ...prev, [ev.id]: res.progress }));
      }
      Alert.alert('최종 보상 수령 완료', res?.rewardedText || '보상이 지급되었습니다.');
      await loadAll();
    } catch (err: any) {
      Alert.alert('보상 수령 안내', err?.response?.data?.message || '아직 보상 조건을 달성하지 못했습니다.');
    } finally {
      setBusyId(null);
    }
  };

  const handleShareInvite = async () => {
    const code = rewardStatus?.referralCode || user?.referralCode || '';
    await Share.share({
      message: `모꼬(MOCCO) 이벤트에 함께 참여하고 혜택을 받아보세요! 초대코드: ${code}`,
    });
  };

  const handleOpenCapsule = async () => {
    setOpeningCapsule(true);
    try {
      const res = await openRewardCapsule();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert('모꼬 캡슐 오픈', res?.message || '보너스 꿀떡과 주간 응모권을 획득했습니다.');
      await loadAll();
    } catch (err: any) {
      Alert.alert('캡슐 안내', err?.response?.data?.message || '무료 꿀떡 충전소에서 출석/광고 완료 후 열 수 있습니다.');
    } finally {
      setOpeningCapsule(false);
    }
  };

  const displayList = tab === 'ACTIVE' ? activeList : endedList;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} activeOpacity={0.7}>
          <Ionicons name="chevron-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>이벤트 허브</Text>
        <TouchableOpacity
          onPress={() => navigation.navigate('FreeHoneyStation')}
          style={styles.stationBtn}
          activeOpacity={0.8}
        >
          <Ionicons name="sparkles-outline" size={14} color="#FF3B6B" />
          <Text style={styles.stationBtnText}>충전소</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.tabBar}>
        <TouchableOpacity
          onPress={() => setTab('ACTIVE')}
          style={[styles.tabPill, tab === 'ACTIVE' && styles.tabPillActive]}
          activeOpacity={0.8}
        >
          <Text style={[styles.tabText, tab === 'ACTIVE' && styles.tabTextActive]}>
            진행 중 ({activeList.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setTab('ENDED')}
          style={[styles.tabPill, tab === 'ENDED' && styles.tabPillEndedActive]}
          activeOpacity={0.8}
        >
          <Text style={[styles.tabText, tab === 'ENDED' && styles.tabTextActive]}>
            종료됨 ({endedList.length})
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#FF3B6B" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadAll(); }} />}
        >
          {displayList.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="calendar-outline" size={28} color="#94A3B8" />
              <Text style={styles.emptyText}>
                {tab === 'ACTIVE' ? '현재 진행 중인 이벤트가 없습니다.' : '종료된 이벤트가 없습니다.'}
              </Text>
            </View>
          ) : (
            displayList.map((ev) => {
              const prog = progressMap[ev.id];
              const cfg = (ev.configJson || {}) as Record<string, any>;
              const pct = prog?.progressPct ?? 0;

              return (
                <View key={ev.id} style={[styles.card, tab === 'ENDED' && { opacity: 0.7 }]}>
                  <EventBannerBox ev={ev} badgeText={tab === 'ACTIVE' ? formatDDay(ev.endAt) : '종료'} />

                  <View style={styles.cardBody}>
                    <Text style={styles.cardTitle}>{ev.title}</Text>
                    <Text style={styles.cardSubtitle}>{ev.subtitle}</Text>
                    <View style={styles.cardDateRow}>
                      <Ionicons name="calendar-outline" size={13} color="#64748B" />
                      <Text style={styles.cardDateText}>
                        {String(ev.startAt).slice(0, 10)} ~ {String(ev.endAt).slice(0, 10)}
                      </Text>
                    </View>

                    {tab === 'ACTIVE' && ev.engineType === 'WELCOME_SPIN' && (
                      <View style={styles.trackBox}>
                        <View style={styles.gaugeHeader}>
                          <Text style={styles.gaugeTitle}>
                            {cfg.rewardType === 'PRODUCT'
                              ? `목표 보상: ${cfg.productName || ev.title}`
                              : `목표 보상: ${Number(cfg.rewardHoney ?? 1000).toLocaleString()} 무료 꿀떡`}
                          </Text>
                          <Text style={styles.gaugePct}>{pct}% 달성</Text>
                        </View>
                        <AnimatedGaugeBar percent={pct} />
                        <Text style={styles.gaugeSub}>
                          {pct >= 100
                            ? '목표 100%를 달성했습니다! 아래에서 보상을 수령하세요.'
                            : `보상 수령까지 ${100 - pct}% 남았습니다.`}
                        </Text>

                        {(() => {
                          const hasSpin = prog?.enableSpin ?? cfg.enableSpin !== false;
                          const hasAd = prog?.enableAdMission ?? cfg.enableAdMission === true;
                          const hasInvite = prog?.enableInviteMission ?? cfg.enableInviteMission === true;
                          const stepOrder: Array<'SPIN' | 'AD' | 'INVITE'> = [];
                          if (hasSpin) stepOrder.push('SPIN');
                          if (hasAd) stepOrder.push('AD');
                          if (hasInvite) stepOrder.push('INVITE');
                          const stepNum = (key: 'SPIN' | 'AD' | 'INVITE') => stepOrder.indexOf(key) + 1;
                          const finalStepNum = stepOrder.length + 1;

                          return (
                            <>
                              {hasSpin && (
                                <View style={styles.stepRow}>
                                  <View style={styles.stepLeft}>
                                    <Ionicons
                                      name={prog?.spinDone ? 'checkmark-circle' : 'disc-outline'}
                                      size={18}
                                      color={prog?.spinDone ? '#10B981' : '#FF3B6B'}
                                    />
                                    <View>
                                      <Text style={styles.stepTitle}>STEP {stepNum('SPIN')}. 룰렛 돌리기</Text>
                                      <Text style={styles.stepSub}>남은 기회 {prog?.remainingSpins ?? 1}회</Text>
                                    </View>
                                  </View>
                                  <TouchableOpacity
                                    disabled={(prog?.remainingSpins ?? 1) <= 0 && !prog?.canChargeAdSpin}
                                    onPress={() => handleOpenSpinModal(ev)}
                                    style={[
                                      styles.stepBtn,
                                      (prog?.remainingSpins ?? 1) <= 0 && !prog?.canChargeAdSpin && styles.stepBtnDone,
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.stepBtnText,
                                        (prog?.remainingSpins ?? 1) <= 0 && !prog?.canChargeAdSpin && styles.stepBtnTextDone,
                                      ]}
                                    >
                                      {(prog?.remainingSpins ?? 1) > 0
                                        ? `룰렛 돌리기 (${prog?.remainingSpins ?? 1}회)`
                                        : prog?.canChargeAdSpin
                                        ? '광고로 스핀 충전'
                                        : '완료됨'}
                                    </Text>
                                  </TouchableOpacity>
                                </View>
                              )}

                              {hasAd && (
                                <View style={styles.stepRow}>
                                  <View style={styles.stepLeft}>
                                    <Ionicons
                                      name={
                                        (prog?.adViewsCount ?? 0) >= (prog?.requiredAds ?? cfg.requiredAds ?? 2)
                                          ? 'checkmark-circle'
                                          : 'play-circle-outline'
                                      }
                                      size={18}
                                      color={
                                        (prog?.adViewsCount ?? 0) >= (prog?.requiredAds ?? cfg.requiredAds ?? 2)
                                          ? '#10B981'
                                          : '#FF3B6B'
                                      }
                                    />
                                    <View>
                                      <Text style={styles.stepTitle}>
                                        STEP {stepNum('AD')}. 광고 {prog?.requiredAds ?? cfg.requiredAds ?? 2}회 보기 ({prog?.adViewsCount ?? 0}/
                                        {prog?.requiredAds ?? cfg.requiredAds ?? 2})
                                      </Text>
                                      <Text style={styles.stepSub}>회당 +{prog?.adPercentPerView ?? cfg.adPercentPerView ?? 15}%</Text>
                                    </View>
                                  </View>
                                  <TouchableOpacity
                                    disabled={
                                      busyId === ev.id ||
                                      (prog?.adViewsCount ?? 0) >= (prog?.requiredAds ?? cfg.requiredAds ?? 2)
                                    }
                                    onPress={() => void handleAdStep(ev)}
                                    style={[
                                      styles.stepBtnOutline,
                                      (prog?.adViewsCount ?? 0) >= (prog?.requiredAds ?? cfg.requiredAds ?? 2) && styles.stepBtnDone,
                                    ]}
                                  >
                                    <Text style={styles.stepBtnOutlineText}>
                                      {(prog?.adViewsCount ?? 0) >= (prog?.requiredAds ?? cfg.requiredAds ?? 2) ? '완료됨' : '광고 보기'}
                                    </Text>
                                  </TouchableOpacity>
                                </View>
                              )}

                              {hasInvite && (
                                <View style={styles.stepRow}>
                                  <View style={styles.stepLeft}>
                                    <Ionicons
                                      name={
                                        (prog?.inviteCount ?? 0) >= (prog?.requiredInvites ?? cfg.requiredInvites ?? 1)
                                          ? 'checkmark-circle'
                                          : 'share-social-outline'
                                      }
                                      size={18}
                                      color={
                                        (prog?.inviteCount ?? 0) >= (prog?.requiredInvites ?? cfg.requiredInvites ?? 1)
                                          ? '#10B981'
                                          : '#FF3B6B'
                                      }
                                    />
                                    <View>
                                      <Text style={styles.stepTitle}>
                                        STEP {stepNum('INVITE')}. 친구 {prog?.requiredInvites ?? cfg.requiredInvites ?? 1}명 초대 ({prog?.inviteCount ?? 0}/
                                        {prog?.requiredInvites ?? cfg.requiredInvites ?? 1})
                                      </Text>
                                      <Text style={styles.stepSub}>인당 +{prog?.invitePercentPerUser ?? cfg.invitePercentPerUser ?? 20}%</Text>
                                    </View>
                                  </View>
                                  <TouchableOpacity onPress={() => void handleShareInvite()} style={styles.stepBtnOutline}>
                                    <Text style={styles.stepBtnOutlineText}>초대 공유</Text>
                                  </TouchableOpacity>
                                </View>
                              )}

                              <TouchableOpacity
                                disabled={!prog?.canClaim || busyId === ev.id}
                                onPress={() => void handleClaimReward(ev)}
                                style={[styles.claimFinalBtn, (!prog?.canClaim || prog?.claimedAt) && styles.claimFinalBtnDisabled]}
                              >
                                <Ionicons name="gift-outline" size={16} color="#FFFFFF" />
                                <Text style={styles.claimFinalBtnText}>
                                  {prog?.claimedAt ? '최종 보상 수령 완료' : `STEP ${finalStepNum}. 최종 보상 받기`}
                                </Text>
                              </TouchableOpacity>
                            </>
                          );
                        })()}
                      </View>
                    )}

                    {tab === 'ACTIVE' && ev.engineType === 'PARTY_GROUP_BUY' && (() => {
                      const party = partyStatusMap[ev.id];
                      const requiredInvites = party?.requiredInvites ?? Number(cfg.requiredInvites ?? cfg.inviteRequiredCount ?? 2);
                      const specialPrice = party?.specialPrice ?? Number(cfg.specialPrice ?? cfg.dealPriceKrw ?? 100);
                      const maxComp = party?.maxCompletionsPerUser ?? Number(cfg.maxCompletionsPerUser ?? 3);
                      const completedRounds = party?.completedRounds ?? 0;
                      const activeRound = party?.activeRound || null;
                      const catalog = party?.catalog || [];
                      const canStart = party?.canStartNewRound ?? true;
                      const isBusy = busyId === ev.id;

                      return (
                        <View style={styles.inlineInfoBox}>
                          <View style={styles.partyHeaderRow}>
                            <Text style={styles.inlineInfoTitle}>
                              신규 친구 {requiredInvites}명 초대 시 {specialPrice.toLocaleString()}원
                            </Text>
                            <View style={styles.partyRoundBadge}>
                              <Text style={styles.partyRoundBadgeText}>
                                {completedRounds}/{maxComp === 0 ? '무제한' : `${maxComp}회`} 완료
                              </Text>
                            </View>
                          </View>

                          {activeRound && (
                            <View style={styles.partyActiveCard}>
                              <View style={styles.partyActiveTop}>
                                <SafeProductImage
                                  uri={activeRound.product?.thumbnailUrl}
                                  style={styles.partyThumb}
                                  fallbackStyle={styles.partyThumbFallback}
                                  iconSize={20}
                                />
                                <View style={{ flex: 1 }}>
                                  <Text style={styles.partyRoundLabel}>진행 중 라운드 #{activeRound.roundNumber}</Text>
                                  <Text style={styles.partyProdTitle} numberOfLines={1}>
                                    {activeRound.product?.title || '100원 공구 선택 상품'}
                                  </Text>
                                  <Text style={styles.partyInviteStatus}>
                                    초대 현황: {activeRound.invitedCount} / {activeRound.requiredInvites}명
                                  </Text>
                                </View>
                                <Text style={styles.partyPriceTag}>{activeRound.specialPrice.toLocaleString()}원</Text>
                              </View>

                              <View style={styles.partyActionRow}>
                                <TouchableOpacity
                                  style={styles.stepBtnOutline}
                                  onPress={async () => {
                                    const code = rewardStatus?.referralCode || '';
                                    const inviteUrl = `https://tok-friends-admin.vercel.app/?ref=${encodeURIComponent(code)}`;
                                    try {
                                      await Share.share({
                                        message: `[모꼬 100원 공구] 친구 초대하고 ${activeRound.product?.title || '특가 상품'}을 ${activeRound.specialPrice}원에 받으세요!\n${inviteUrl}`,
                                      });
                                    } catch {}
                                  }}
                                >
                                  <Text style={styles.stepBtnOutlineText}>초대 링크 공유</Text>
                                </TouchableOpacity>

                                {party?.requireAdView && !activeRound.adVerified && (
                                  <TouchableOpacity
                                    style={styles.stepBtnOutline}
                                    disabled={isBusy}
                                    onPress={async () => {
                                      setBusyId(ev.id);
                                      try {
                                        const res = await verifyEventPartyAd(ev.id);
                                        setPartyStatusMap((prev) => ({ ...prev, [ev.id]: res }));
                                        Alert.alert('광고 조건 완료', '추가 광고 시청 조건이 충족되었습니다.');
                                      } catch (err: any) {
                                        Alert.alert('처리 실패', err?.response?.data?.message || '잠시 후 다시 시도해주세요.');
                                      } finally {
                                        setBusyId(null);
                                      }
                                    }}
                                  >
                                    <Text style={styles.stepBtnOutlineText}>광고 조건 완료</Text>
                                  </TouchableOpacity>
                                )}

                                <TouchableOpacity
                                  style={[
                                    styles.partyClaimBtn,
                                    (isBusy ||
                                      activeRound.invitedCount < activeRound.requiredInvites ||
                                      (Boolean(party?.requireAdView) && !activeRound.adVerified)) &&
                                      styles.claimFinalBtnDisabled,
                                  ]}
                                  disabled={
                                    isBusy ||
                                    activeRound.invitedCount < activeRound.requiredInvites ||
                                    (Boolean(party?.requireAdView) && !activeRound.adVerified)
                                  }
                                  onPress={async () => {
                                    setBusyId(ev.id);
                                    try {
                                      const res = await claimEventPartyOrder(ev.id);
                                      if (res?.status) {
                                        setPartyStatusMap((prev) => ({ ...prev, [ev.id]: res.status }));
                                      }
                                      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                                      Alert.alert('100원 공구 주문 확정', `주문번호 ${res.orderNumber}가 생성되었습니다.`);
                                    } catch (err: any) {
                                      Alert.alert('주문 확정 실패', err?.response?.data?.message || '초대 인원 달성 후 주문 가능합니다.');
                                    } finally {
                                      setBusyId(null);
                                    }
                                  }}
                                >
                                  <Text style={styles.stepBtnText}>{specialPrice.toLocaleString()}원 주문 확정</Text>
                                </TouchableOpacity>
                              </View>
                            </View>
                          )}

                          {catalog.length === 0 ? (
                            <Text style={styles.inlineInfoSub}>현재 등록된 100원 공구 상품이 없습니다.</Text>
                          ) : (
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.partyCatalogScroll}>
                              {catalog.map((prod) => (
                                <View key={prod.id} style={styles.partyCatalogCard}>
                                  <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={() => {
                                      setDetailImageIdx(0);
                                      setPartyDetailModal({
                                        campaignId: ev.id,
                                        product: prod,
                                        requiredInvites,
                                        specialPrice,
                                        canStart,
                                        hasActiveRound: Boolean(activeRound),
                                      });
                                    }}
                                  >
                                    <SafeProductImage
                                      uri={prod.thumbnailUrl}
                                      style={styles.partyCatalogThumb}
                                      fallbackStyle={styles.partyCatalogThumbFallback}
                                      iconSize={24}
                                    />
                                    <Text style={styles.partyCatalogTitle} numberOfLines={2}>{prod.title}</Text>
                                    <View style={styles.partyPriceRow}>
                                      <Text style={styles.partyStrikePrice}>{prod.originalPrice.toLocaleString()}원</Text>
                                      <View style={styles.party100Badge}>
                                        <Text style={styles.party100BadgeText}>{specialPrice.toLocaleString()}원</Text>
                                      </View>
                                    </View>
                                    <Text style={styles.partyDetailHint}>상세 보기 &gt;</Text>
                                  </TouchableOpacity>
                                  <TouchableOpacity
                                    style={[styles.partyStartBtn, (!canStart || isBusy) && styles.claimFinalBtnDisabled]}
                                    disabled={!canStart || isBusy}
                                    onPress={async () => {
                                      setBusyId(ev.id);
                                      try {
                                        const res = await startEventPartyRound(ev.id, prod.id);
                                        setPartyStatusMap((prev) => ({ ...prev, [ev.id]: res }));
                                        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                                        Alert.alert('100원 공구 시작', '초대 링크를 공유해 신규 친구를 초대해보세요.');
                                      } catch (err: any) {
                                        Alert.alert('시작 실패', err?.response?.data?.message || '잠시 후 다시 시도해주세요.');
                                      } finally {
                                        setBusyId(null);
                                      }
                                    }}
                                  >
                                    <Text style={styles.partyStartBtnText}>
                                      {activeRound ? '진행 중' : `${specialPrice.toLocaleString()}원 공구 시작`}
                                    </Text>
                                  </TouchableOpacity>
                                </View>
                              ))}
                            </ScrollView>
                          )}
                        </View>
                      );
                    })()}

                    {tab === 'ACTIVE' && ev.engineType === 'RAFFLE_CAPSULE' && (() => {
                      const rStatus = raffleStatusMap[ev.id];
                      const prizes = rStatus?.prizes || [
                        {
                          rankLabel: '1등',
                          prizeName: cfg.prizeName || raffleInfo?.prizeTitle || '주간 경품',
                          prizeType: 'GIFTISHOW' as const,
                          winnerCount: cfg.winnerCount ?? 3,
                        },
                      ];
                      const remSec = rStatus ? rStatus.remainingSeconds : countdownSec;
                      const remainingToday = rStatus?.remainingCapsulesToday ?? Number(cfg.dailyMaxCapsules ?? 3);
                      const showTotal = rStatus ? rStatus.showTotalTickets : cfg.showTotalTickets !== false;

                      return (
                        <View style={styles.inlineInfoBox}>
                          <View style={styles.partyHeaderRow}>
                            <Text style={styles.inlineInfoTitle}>
                              {rStatus?.roundNo ?? 1}회차 추첨까지 {formatCountdown(remSec)}
                            </Text>
                            {showTotal && (
                              <View style={styles.raffleTotalBadge}>
                                <Text style={styles.raffleTotalBadgeText}>
                                  총 {(rStatus?.totalTickets ?? 0).toLocaleString()}장 응모 중
                                </Text>
                              </View>
                            )}
                          </View>

                          <View style={styles.raffleStatsGrid}>
                            <View style={styles.raffleStatCard}>
                              <Text style={styles.raffleStatLabel}>내 티켓</Text>
                              <Text style={styles.raffleStatValuePink}>{rStatus?.myTickets ?? 0}장</Text>
                            </View>
                            <View style={styles.raffleStatCard}>
                              <Text style={styles.raffleStatLabel}>예상 당첨 확률</Text>
                              <Text style={styles.raffleStatValue}>{rStatus?.estimatedWinRatePct ?? 0}%</Text>
                            </View>
                            <View style={styles.raffleStatCard}>
                              <Text style={styles.raffleStatLabel}>오늘 남은 기회</Text>
                              <Text style={styles.raffleStatValue}>
                                {remainingToday}/{rStatus?.dailyMaxCapsules ?? 3}회
                              </Text>
                            </View>
                          </View>

                          <View style={styles.rafflePrizeListBox}>
                            <Text style={styles.raffleSectionTitle}>등수별 경품 라인업</Text>
                            {prizes.map((p, idx) => (
                              <View key={idx} style={styles.rafflePrizeRow}>
                                <Text style={styles.rafflePrizeRank}>{p.rankLabel}</Text>
                                <Text style={styles.rafflePrizeName} numberOfLines={1}>{p.prizeName}</Text>
                                <Text style={styles.rafflePrizeCount}>{p.winnerCount}명</Text>
                              </View>
                            ))}
                          </View>

                          <TouchableOpacity
                            style={[styles.primaryBtn, (openingCapsule || remainingToday <= 0) && styles.claimFinalBtnDisabled]}
                            disabled={openingCapsule || remainingToday <= 0}
                            onPress={async () => {
                              setOpeningCapsule(true);
                              setCapsuleAnimModal({
                                campaignId: ev.id,
                                title: ev.title,
                                phase: 'SHAKING',
                                ticketGained: 1,
                                bonusHoney: 0,
                                myTickets: rStatus?.myTickets ?? 0,
                                estimatedWinRatePct: rStatus?.estimatedWinRatePct ?? 0,
                              });
                              capsuleShakeAnim.setValue(0);
                              capsuleSplitAnim.setValue(0);
                              confettiBurstAnim.setValue(0);
                              const loop = Animated.loop(
                                Animated.sequence([
                                  Animated.timing(capsuleShakeAnim, { toValue: -11, duration: 70, useNativeDriver: true }),
                                  Animated.timing(capsuleShakeAnim, { toValue: 11, duration: 70, useNativeDriver: true }),
                                  Animated.timing(capsuleShakeAnim, { toValue: 0, duration: 70, useNativeDriver: true }),
                                ]),
                              );
                              loop.start();
                              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

                              try {
                                const [res] = await Promise.all([
                                  openEventRaffleCapsule(ev.id),
                                  new Promise((r) => setTimeout(r, 1100)),
                                ]);
                                loop.stop();
                                if (res?.status) {
                                  setRaffleStatusMap((prev) => ({ ...prev, [ev.id]: res.status }));
                                }
                                void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                                setCapsuleAnimModal({
                                  campaignId: ev.id,
                                  title: ev.title,
                                  phase: 'OPENED',
                                  ticketGained: res.ticketGained ?? 1,
                                  bonusHoney: res.bonusHoney ?? 0,
                                  myTickets: res.status?.myTickets ?? (rStatus?.myTickets ?? 0) + 1,
                                  estimatedWinRatePct: res.status?.estimatedWinRatePct ?? rStatus?.estimatedWinRatePct ?? 0,
                                });
                                Animated.parallel([
                                  Animated.spring(capsuleSplitAnim, {
                                    toValue: 1,
                                    friction: 5,
                                    tension: 75,
                                    useNativeDriver: true,
                                  }),
                                  Animated.timing(confettiBurstAnim, {
                                    toValue: 1,
                                    duration: 950,
                                    easing: Easing.out(Easing.cubic),
                                    useNativeDriver: true,
                                  }),
                                ]).start();
                              } catch (err: any) {
                                loop.stop();
                                setCapsuleAnimModal(null);
                                Alert.alert('캡슐 오픈 실패', err?.response?.data?.message || '오늘의 캡슐 횟수를 확인해주세요.');
                              } finally {
                                setOpeningCapsule(false);
                              }
                            }}
                          >
                            <Text style={styles.primaryBtnText}>
                              {remainingToday <= 0 ? '오늘 캡슐 오픈 완료' : `모꼬 캡슐 열기 (${remainingToday}회 남음)`}
                            </Text>
                          </TouchableOpacity>

                          {rStatus?.pendingReviewWin && (
                            <View style={styles.raffleWinBanner}>
                              <Text style={styles.raffleWinBannerTitle}>
                                {rStatus.pendingReviewWin.rankLabel} ({rStatus.pendingReviewWin.prizeName}) 당첨!
                              </Text>
                              <Text style={styles.raffleWinBannerSub}>
                                인증 후기를 작성하면 {rStatus.reviewBonusHoney > 0 ? `+${rStatus.reviewBonusHoney} 무료 꿀떡이 지급됩니다.` : '다른 회원들에게 공유됩니다.'}
                              </Text>
                              <TouchableOpacity
                                style={styles.confirmBtn}
                                onPress={() => {
                                  setReviewRating(5);
                                  setReviewContent('');
                                  setReviewModal({
                                    campaignId: ev.id,
                                    rankLabel: rStatus.pendingReviewWin!.rankLabel,
                                    prizeName: rStatus.pendingReviewWin!.prizeName,
                                    bonusHoney: rStatus.reviewBonusHoney,
                                  });
                                }}
                              >
                                <Text style={styles.primaryBtnText}>당첨 인증 후기 작성하기</Text>
                              </TouchableOpacity>
                            </View>
                          )}

                          {(rStatus?.winners?.length || 0) > 0 && (
                            <View style={styles.rafflePrizeListBox}>
                              <Text style={styles.raffleSectionTitle}>최근 당첨자 발표</Text>
                              {rStatus!.winners.slice(0, 6).map((w) => (
                                <Text key={w.id} style={styles.inlineInfoSub}>
                                  {w.rankLabel} · {w.maskedNickname} ({w.prizeName})
                                </Text>
                              ))}
                            </View>
                          )}

                          <View style={styles.rafflePrizeListBox}>
                            <Text style={styles.raffleSectionTitle}>실제 당첨자 인증 후기</Text>
                            {!rStatus?.reviews || rStatus.reviews.length === 0 ? (
                              <Text style={styles.inlineInfoSub}>아직 등록된 당첨 인증 후기가 없습니다.</Text>
                            ) : (
                              rStatus.reviews.map((rev) => (
                                <View key={rev.id} style={styles.raffleReviewCard}>
                                  <View style={styles.partyHeaderRow}>
                                    <Text style={styles.raffleReviewAuthor}>
                                      {rev.maskedNickname} · {rev.rankLabel}
                                    </Text>
                                    <Text style={styles.raffleReviewStars}>{'★'.repeat(rev.rating)}</Text>
                                  </View>
                                  {Boolean(rev.imageUrl) && (
                                    <SafeProductImage
                                      uri={rev.imageUrl}
                                      style={styles.raffleReviewImg}
                                      fallbackStyle={{ display: 'none' }}
                                    />
                                  )}
                                  <Text style={styles.raffleReviewText}>{rev.content}</Text>
                                </View>
                              ))
                            )}
                          </View>
                        </View>
                      );
                    })()}
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {/* Multi-Sector Roulette Wheel Modal */}
      <RouletteWheelModal
        event={spinModalEvent}
        progress={spinModalEvent ? progressMap[spinModalEvent.id] ?? null : null}
        onClose={() => void handleCloseSpinModal()}
        onSpin={handleRunPureSpin}
        onChargeAdSpin={handleChargeAdSpin}
      />

      {/* 100원 공구 전용 상품 상세 모달 */}
      <Modal
        visible={Boolean(partyDetailModal)}
        animationType="slide"
        onRequestClose={() => setPartyDetailModal(null)}
      >
        <SafeAreaView style={styles.detailModalSafe}>
          {partyDetailModal && (() => {
            const p = partyDetailModal.product;
            const allImages =
              p.images && p.images.length > 0 ? p.images : p.thumbnailUrl ? [p.thumbnailUrl] : [];
            const activeUri = allImages[detailImageIdx] || p.thumbnailUrl || null;
            const discountPct =
              p.originalPrice > 0
                ? Math.max(1, Math.min(99, Math.round(((p.originalPrice - partyDetailModal.specialPrice) / p.originalPrice) * 100)))
                : 99;
            const detailParts = extractDetailParts(p.detailHtml);

            return (
              <>
                <View style={styles.detailHeader}>
                  <Text style={styles.detailHeaderTitle} numberOfLines={1}>{p.title}</Text>
                  <TouchableOpacity onPress={() => setPartyDetailModal(null)} style={styles.detailCloseBtn}>
                    <Ionicons name="close" size={22} color="#0F172A" />
                  </TouchableOpacity>
                </View>

                <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.detailBody}>
                  <View style={styles.detailHeroBox}>
                    <SafeProductImage
                      uri={activeUri}
                      style={styles.detailHeroImg}
                      fallbackStyle={styles.detailHeroFallback}
                      iconSize={48}
                    />
                    <View style={styles.detailDiscountBadge}>
                      <Text style={styles.detailDiscountBadgeText}>
                        {discountPct}% OFF · {partyDetailModal.specialPrice.toLocaleString()}원 특가
                      </Text>
                    </View>
                  </View>

                  {allImages.length > 1 && (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                      {allImages.map((imgUri, idx) => (
                        <TouchableOpacity
                          key={`${imgUri}-${idx}`}
                          onPress={() => setDetailImageIdx(idx)}
                          style={[
                            styles.detailThumbBtn,
                            idx === detailImageIdx && styles.detailThumbBtnActive,
                          ]}
                        >
                          <SafeProductImage
                            uri={imgUri}
                            style={styles.detailThumbMini}
                            fallbackStyle={styles.detailThumbMiniFallback}
                            iconSize={18}
                          />
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  )}

                  <View style={styles.detailMetaRow}>
                    {Boolean(p.category) && (
                      <View style={styles.detailCategoryTag}>
                        <Text style={styles.detailCategoryTagText}>{p.category}</Text>
                      </View>
                    )}
                    {typeof p.party100Stock === 'number' && (
                      <View style={styles.detailStockTag}>
                        <Text style={styles.detailStockTagText}>남은 수량 {p.party100Stock}개</Text>
                      </View>
                    )}
                  </View>

                  <Text style={styles.detailProdTitle}>{p.title}</Text>
                  <View style={styles.detailPriceRow}>
                    <Text style={styles.detailSpecialPrice}>{partyDetailModal.specialPrice.toLocaleString()}원</Text>
                    <Text style={styles.detailOriginalPrice}>{p.originalPrice.toLocaleString()}원</Text>
                  </View>

                  <View style={styles.detailInfoCard}>
                    <View style={styles.detailInfoLine}>
                      <Text style={styles.detailInfoLabel}>배송비</Text>
                      <Text style={styles.detailInfoValue}>
                        {Number(p.shippingFee || 0) === 0 ? '무료배송' : `${Number(p.shippingFee).toLocaleString()}원`}
                      </Text>
                    </View>
                    <View style={styles.detailInfoLine}>
                      <Text style={styles.detailInfoLabel}>참여 조건</Text>
                      <Text style={styles.detailInfoValue}>
                        신규 친구 {partyDetailModal.requiredInvites}명 초대 시 {partyDetailModal.specialPrice.toLocaleString()}원 구매
                      </Text>
                    </View>
                  </View>

                  <View style={styles.detailSection}>
                    <Text style={styles.detailSectionTitle}>상품 상세 정보</Text>
                    {Boolean(p.description) && (
                      <Text style={styles.detailDescText}>{p.description}</Text>
                    )}
                    {detailParts.images.map((dImg, idx) => (
                      <SafeProductImage
                        key={`${dImg}-${idx}`}
                        uri={dImg}
                        style={styles.detailContentImg}
                        fallbackStyle={styles.detailContentImgFallback}
                        iconSize={28}
                      />
                    ))}
                    {Boolean(detailParts.text && detailParts.text !== p.description) && (
                      <Text style={styles.detailDescText}>{detailParts.text}</Text>
                    )}
                    {!p.description && !detailParts.text && detailParts.images.length === 0 && (
                      <Text style={styles.detailEmptyText}>등록된 상세 설명이 없습니다.</Text>
                    )}
                  </View>
                </ScrollView>

                <View style={styles.detailFooter}>
                  <TouchableOpacity
                    style={[
                      styles.primaryBtn,
                      (!partyDetailModal.canStart || busyId === partyDetailModal.campaignId) && styles.claimFinalBtnDisabled,
                    ]}
                    disabled={!partyDetailModal.canStart || busyId === partyDetailModal.campaignId}
                    onPress={async () => {
                      const target = partyDetailModal;
                      setBusyId(target.campaignId);
                      try {
                        const res = await startEventPartyRound(target.campaignId, target.product.id);
                        setPartyStatusMap((prev) => ({ ...prev, [target.campaignId]: res }));
                        setPartyDetailModal(null);
                        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        Alert.alert('100원 공구 시작', '초대 링크를 공유해 신규 친구를 초대해보세요.');
                      } catch (err: any) {
                        Alert.alert('시작 실패', err?.response?.data?.message || '잠시 후 다시 시도해주세요.');
                      } finally {
                        setBusyId(null);
                      }
                    }}
                  >
                    <Text style={styles.primaryBtnText}>
                      {partyDetailModal.hasActiveRound
                        ? '진행 중인 라운드 완료 후 도전 가능'
                        : `이 상품 ${partyDetailModal.specialPrice.toLocaleString()}원 공구 시작하기`}
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            );
          })()}
        </SafeAreaView>
      </Modal>

      {/* 모꼬 3D 입체 2단 가챠 캡슐 오픈 모달 */}
      <Modal
        visible={Boolean(capsuleAnimModal)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (capsuleAnimModal?.phase === 'OPENED') setCapsuleAnimModal(null);
        }}
      >
        <View style={styles.capsuleBackdrop}>
          <View style={styles.capsuleStageCard}>
            <View style={styles.capsuleTitlePill}>
              <Text style={styles.capsuleTitlePillText}>{capsuleAnimModal?.title}</Text>
            </View>

            <View style={styles.capsuleArena}>
              {capsuleAnimModal?.phase === 'OPENED' &&
                Array.from({ length: 42 }).map((_, idx) => {
                  const angle = (idx / 42) * Math.PI * 2 + (idx % 3) * 0.15;
                  const dist = 78 + ((idx * 17) % 80);
                  const tx = confettiBurstAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, Math.cos(angle) * dist],
                  });
                  const ty = confettiBurstAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, Math.sin(angle) * dist],
                  });
                  const opacity = confettiBurstAnim.interpolate({
                    inputRange: [0, 0.7, 1],
                    outputRange: [1, 0.9, 0],
                  });
                  const colors = ['#FF3B6B', '#FBBF24', '#34D399', '#60A5FA', '#F472B6', '#FDE047'];
                  return (
                    <Animated.View
                      key={idx}
                      pointerEvents="none"
                      style={[
                        styles.confettiDot,
                        {
                          backgroundColor: colors[idx % colors.length],
                          width: idx % 3 === 0 ? 8 : 10,
                          height: idx % 3 === 0 ? 8 : 5,
                          borderRadius: idx % 3 === 0 ? 4 : 2,
                          opacity,
                          transform: [{ translateX: tx }, { translateY: ty }],
                        },
                      ]}
                    />
                  );
                })}

              <Animated.View
                style={[
                  styles.capsuleAssembly,
                  capsuleAnimModal?.phase === 'SHAKING'
                    ? { transform: [{ translateX: capsuleShakeAnim }] }
                    : undefined,
                ]}
              >
                {/* Top Coral Dome */}
                <Animated.View
                  style={[
                    styles.capsuleTopDome,
                    capsuleAnimModal?.phase === 'OPENED'
                      ? {
                          transform: [
                            {
                              translateY: capsuleSplitAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0, -46],
                              }),
                            },
                            {
                              rotate: capsuleSplitAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: ['0deg', '-12deg'],
                              }),
                            },
                          ],
                        }
                      : undefined,
                  ]}
                >
                  <View style={styles.capsuleDomeGloss} />
                </Animated.View>

                {/* Center Golden Lock Ring */}
                <Animated.View
                  style={[
                    styles.capsuleGoldRing,
                    capsuleAnimModal?.phase === 'OPENED'
                      ? {
                          opacity: capsuleSplitAnim.interpolate({
                            inputRange: [0, 0.4, 1],
                            outputRange: [1, 0, 0],
                          }),
                        }
                      : undefined,
                  ]}
                >
                  <View style={styles.capsuleGoldButton} />
                </Animated.View>

                {/* Bottom Glow Shell */}
                <Animated.View
                  style={[
                    styles.capsuleBottomShell,
                    capsuleAnimModal?.phase === 'OPENED'
                      ? {
                          transform: [
                            {
                              translateY: capsuleSplitAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0, 44],
                              }),
                            },
                            {
                              rotate: capsuleSplitAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: ['0deg', '8deg'],
                              }),
                            },
                          ],
                        }
                      : undefined,
                  ]}
                />

                {/* Burst Reward Popup */}
                {capsuleAnimModal?.phase === 'OPENED' && (
                  <Animated.View
                    style={[
                      styles.capsuleBurstReward,
                      {
                        opacity: capsuleSplitAnim,
                        transform: [
                          {
                            scale: capsuleSplitAnim.interpolate({
                              inputRange: [0, 1],
                              outputRange: [0.4, 1],
                            }),
                          },
                        ],
                      },
                    ]}
                  >
                    <View style={styles.goldenTicketCard}>
                      <Text style={styles.goldenTicketLabel}>
                        RAFFLE TICKET +{capsuleAnimModal.ticketGained}
                      </Text>
                      <Text style={styles.goldenTicketTitle}>황금 래플 응모권 획득</Text>
                    </View>
                    {capsuleAnimModal.bonusHoney > 0 && (
                      <View style={styles.bonusHoneyPill}>
                        <Text style={styles.bonusHoneyPillText}>
                          +{capsuleAnimModal.bonusHoney.toLocaleString()} 무료 꿀떡 지급!
                        </Text>
                      </View>
                    )}
                  </Animated.View>
                )}
              </Animated.View>
            </View>

            {capsuleAnimModal?.phase === 'SHAKING' ? (
              <View style={{ alignItems: 'center', gap: 4 }}>
                <Text style={styles.capsuleStageHeading}>모꼬 캡슐 충전 중...</Text>
                <Text style={styles.capsuleStageSub}>황금 티켓과 보너스 꿀떡이 곧 터집니다!</Text>
              </View>
            ) : (
              <View style={{ width: '100%', gap: 12 }}>
                <View style={styles.capsuleStatsBanner}>
                  <View style={{ alignItems: 'center', flex: 1 }}>
                    <Text style={styles.capsuleStatsLabel}>내 누적 티켓</Text>
                    <Text style={styles.capsuleStatsValGold}>{capsuleAnimModal?.myTickets ?? 0}장</Text>
                  </View>
                  <View style={{ width: 1, height: 28, backgroundColor: 'rgba(255,255,255,0.16)' }} />
                  <View style={{ alignItems: 'center', flex: 1 }}>
                    <Text style={styles.capsuleStatsLabel}>예상 당첨 확률</Text>
                    <Text style={styles.capsuleStatsVal}>{capsuleAnimModal?.estimatedWinRatePct ?? 0}%</Text>
                  </View>
                </View>
                <TouchableOpacity style={styles.primaryBtn} onPress={() => setCapsuleAnimModal(null)}>
                  <Text style={styles.primaryBtnText}>확인</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* 당첨 인증 후기 작성 모달 */}
      <Modal
        visible={Boolean(reviewModal)}
        transparent
        animationType="slide"
        onRequestClose={() => setReviewModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { alignItems: 'stretch' }]}>
            <Text style={styles.modalTitle}>당첨 인증 후기 작성</Text>
            {reviewModal && (
              <>
                <View style={styles.raffleWinBanner}>
                  <Text style={styles.raffleWinBannerTitle}>
                    {reviewModal.rankLabel} · {reviewModal.prizeName}
                  </Text>
                  {reviewModal.bonusHoney > 0 && (
                    <Text style={styles.raffleWinBannerSub}>
                      작성 즉시 +{reviewModal.bonusHoney.toLocaleString()} 무료 꿀떡 지급
                    </Text>
                  )}
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <TouchableOpacity key={star} onPress={() => setReviewRating(star)}>
                      <Ionicons
                        name={star <= reviewRating ? 'star' : 'star-outline'}
                        size={28}
                        color={star <= reviewRating ? '#F59E0B' : '#CBD5E1'}
                      />
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput
                  multiline
                  numberOfLines={4}
                  value={reviewContent}
                  onChangeText={setReviewContent}
                  placeholder="당첨 소감 및 인증 후기를 5자 이상 남겨주세요."
                  style={styles.reviewInput}
                  textAlignVertical="top"
                />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    style={[styles.stepBtnOutline, { flex: 1, alignItems: 'center', justifyContent: 'center', height: 42 }]}
                    onPress={() => setReviewModal(null)}
                  >
                    <Text style={styles.stepBtnOutlineText}>취소</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.primaryBtn, { flex: 2 }, (submittingReview || reviewContent.trim().length < 5) && styles.claimFinalBtnDisabled]}
                    disabled={submittingReview || reviewContent.trim().length < 5}
                    onPress={async () => {
                      setSubmittingReview(true);
                      try {
                        const res = await createEventRaffleReview(reviewModal.campaignId, {
                          rating: reviewRating,
                          content: reviewContent.trim(),
                        });
                        const refreshed = await getEventRaffleStatus(reviewModal.campaignId);
                        if (refreshed) {
                          setRaffleStatusMap((prev) => ({ ...prev, [reviewModal.campaignId]: refreshed }));
                        }
                        Alert.alert(
                          '후기 등록 완료',
                          res.bonusHoney > 0
                            ? `보너스 ${res.bonusHoney.toLocaleString()} 무료 꿀떡이 지급되었습니다.`
                            : '소중한 후기가 등록되었습니다.',
                        );
                        setReviewModal(null);
                      } catch (err: any) {
                        Alert.alert('등록 실패', err?.response?.data?.message || '잠시 후 다시 시도해주세요.');
                      } finally {
                        setSubmittingReview(false);
                      }
                    }}
                  >
                    <Text style={styles.primaryBtnText}>{submittingReview ? '등록 중...' : '후기 등록하기'}</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    height: 52,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
  },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  stationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#FECDD3',
    backgroundColor: '#FFF1F2',
  },
  stationBtnText: { fontSize: 12, fontWeight: '700', color: '#FF3B6B' },
  tabBar: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  tabPillActive: { backgroundColor: '#FF3B6B', borderColor: '#FF3B6B' },
  tabPillEndedActive: { backgroundColor: '#0F172A', borderColor: '#0F172A' },
  tabText: { fontSize: 13, fontWeight: '700', color: '#475569' },
  tabTextActive: { color: '#FFFFFF' },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scrollContent: { padding: 16, gap: 14 },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 48,
    alignItems: 'center',
    gap: 8,
  },
  emptyText: { fontSize: 13, color: '#64748B' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  bannerWrap: { position: 'relative' },
  cardBanner: { width: '100%', height: 150, backgroundColor: '#F1F5F9' },
  fallbackBanner: {
    width: '100%',
    height: 150,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fallbackTextWrap: { flex: 1, paddingRight: 12, gap: 6 },
  fallbackTag: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  fallbackTagText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  fallbackTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800', lineHeight: 22 },
  fallbackIconBox: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dDayBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(15,23,42,0.85)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  dDayText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  cardBody: { padding: 14, gap: 8 },
  cardTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  cardSubtitle: { fontSize: 13, color: '#475569', lineHeight: 18 },
  cardDateRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  cardDateText: { fontSize: 12, color: '#64748B' },
  trackBox: {
    marginTop: 6,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    gap: 10,
  },
  gaugeHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  gaugeTitle: { fontSize: 12, fontWeight: '700', color: '#0F172A', flex: 1 },
  gaugePct: { fontSize: 13, fontWeight: '800', color: '#FF3B6B' },
  gaugeTrack: { height: 10, borderRadius: 999, backgroundColor: '#E2E8F0', overflow: 'hidden' },
  gaugeFill: { height: '100%', backgroundColor: '#FF3B6B', borderRadius: 999 },
  gaugeSub: { fontSize: 11, color: '#64748B' },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  stepLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  stepTitle: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  stepSub: { fontSize: 11, color: '#64748B' },
  stepBtn: {
    backgroundColor: '#FF3B6B',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  stepBtnDone: { backgroundColor: '#E2E8F0', borderColor: '#E2E8F0' },
  stepBtnText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  stepBtnTextDone: { color: '#64748B' },
  stepBtnOutline: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  stepBtnOutlineText: { fontSize: 11, fontWeight: '700', color: '#0F172A' },
  claimFinalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#0F172A',
  },
  claimFinalBtnDisabled: { backgroundColor: '#CBD5E1' },
  claimFinalBtnText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  inlineInfoBox: {
    marginTop: 6,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    gap: 8,
  },
  inlineInfoTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  inlineInfoSub: { fontSize: 12, color: '#475569' },
  primaryBtn: {
    width: '100%',
    height: 42,
    borderRadius: 10,
    backgroundColor: '#FF3B6B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtn: {
    width: '100%',
    height: 42,
    borderRadius: 10,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
    gap: 16,
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A', textAlign: 'center' },
  wheelCircle: {
    width: 148,
    height: 148,
    borderRadius: 74,
    borderWidth: 4,
    borderColor: '#FF3B6B',
    backgroundColor: '#FFF1F2',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  wheelAmount: { fontSize: 22, fontWeight: '900', color: '#FF3B6B' },
  wheelUnit: { fontSize: 11, fontWeight: '700', color: '#475569' },
  resultBox: { width: '100%', gap: 12 },
  resultText: {
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '800',
    color: '#E02956',
    backgroundColor: '#FFF1F2',
    padding: 12,
    borderRadius: 10,
  },
  partyHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  partyRoundBadge: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  partyRoundBadgeText: { fontSize: 11, fontWeight: '700', color: '#0F172A' },
  partyActiveCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FF3B6B',
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  partyActiveTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  partyThumb: { width: 46, height: 46, borderRadius: 8, borderWidth: 1, borderColor: '#E2E8F0' },
  partyThumbFallback: {
    width: 46,
    height: 46,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  partyRoundLabel: { fontSize: 11, fontWeight: '800', color: '#FF3B6B' },
  partyProdTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  partyInviteStatus: { fontSize: 11, color: '#475569', marginTop: 2 },
  partyPriceTag: { fontSize: 14, fontWeight: '900', color: '#FF3B6B' },
  partyActionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  partyClaimBtn: {
    backgroundColor: '#FF3B6B',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  partyCatalogScroll: { gap: 10, paddingVertical: 2 },
  partyCatalogCard: {
    width: 152,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 10,
    gap: 6,
  },
  partyCatalogThumb: { width: '100%', height: 92, borderRadius: 8, backgroundColor: '#F1F5F9' },
  partyCatalogThumbFallback: {
    width: '100%',
    height: 92,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  partyCatalogTitle: { fontSize: 12, fontWeight: '700', color: '#0F172A', minHeight: 32 },
  partyPriceRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  partyStrikePrice: { fontSize: 11, color: '#94A3B8', textDecorationLine: 'line-through' },
  party100Badge: { backgroundColor: '#FF3B6B', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  party100BadgeText: { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },
  partyStartBtn: {
    height: 34,
    borderRadius: 8,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  partyStartBtnText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  partyDetailHint: { fontSize: 10, fontWeight: '600', color: '#64748B', marginTop: 2 },
  detailModalSafe: { flex: 1, backgroundColor: '#FFFFFF' },
  detailHeader: {
    height: 52,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  detailHeaderTitle: { flex: 1, fontSize: 15, fontWeight: '800', color: '#0F172A', marginRight: 8 },
  detailCloseBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  detailBody: { padding: 16, gap: 14, paddingBottom: 32 },
  detailHeroBox: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F1F5F9',
    position: 'relative',
  },
  detailHeroImg: { width: '100%', height: '100%' },
  detailHeroFallback: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F9' },
  detailDiscountBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: '#FF3B6B',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  detailDiscountBadgeText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  detailThumbBtn: { borderRadius: 8, borderWidth: 2, borderColor: '#E2E8F0', overflow: 'hidden' },
  detailThumbBtnActive: { borderColor: '#FF3B6B' },
  detailThumbMini: { width: 52, height: 52 },
  detailThumbMiniFallback: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F9' },
  detailMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  detailCategoryTag: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  detailCategoryTagText: { fontSize: 11, fontWeight: '600', color: '#475569' },
  detailStockTag: { backgroundColor: '#0F172A', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  detailStockTagText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  detailProdTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A', lineHeight: 24 },
  detailPriceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  detailSpecialPrice: { fontSize: 24, fontWeight: '900', color: '#FF3B6B' },
  detailOriginalPrice: { fontSize: 14, color: '#94A3B8', textDecorationLine: 'line-through' },
  detailInfoCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    padding: 12,
    gap: 8,
  },
  detailInfoLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  detailInfoLabel: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  detailInfoValue: { fontSize: 12, fontWeight: '700', color: '#0F172A', flexShrink: 1, textAlign: 'right' },
  detailSection: { borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 14, gap: 10 },
  detailSectionTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  detailDescText: { fontSize: 13, color: '#334155', lineHeight: 20 },
  detailContentImg: { width: '100%', height: 220, borderRadius: 10, backgroundColor: '#F1F5F9' },
  detailContentImgFallback: { width: '100%', height: 120, borderRadius: 10, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  detailEmptyText: { fontSize: 12, color: '#94A3B8' },
  detailFooter: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  raffleTotalBadge: {
    backgroundColor: '#0F172A',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  raffleTotalBadgeText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  raffleStatsGrid: { flexDirection: 'row', gap: 8 },
  raffleStatCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 10,
  },
  raffleStatLabel: { fontSize: 10, color: '#64748B', fontWeight: '600' },
  raffleStatValue: { fontSize: 15, fontWeight: '900', color: '#0F172A', marginTop: 2 },
  raffleStatValuePink: { fontSize: 15, fontWeight: '900', color: '#FF3B6B', marginTop: 2 },
  rafflePrizeListBox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 10,
    gap: 6,
  },
  raffleSectionTitle: { fontSize: 12, fontWeight: '800', color: '#0F172A' },
  rafflePrizeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rafflePrizeRank: { fontSize: 11, fontWeight: '800', color: '#FF3B6B', width: 32 },
  rafflePrizeName: { flex: 1, fontSize: 12, fontWeight: '600', color: '#0F172A' },
  rafflePrizeCount: { fontSize: 11, fontWeight: '700', color: '#64748B' },
  raffleWinBanner: {
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FF3B6B',
    borderRadius: 12,
    padding: 12,
    gap: 6,
  },
  raffleWinBannerTitle: { fontSize: 13, fontWeight: '800', color: '#FF3B6B' },
  raffleWinBannerSub: { fontSize: 11, color: '#475569' },
  raffleReviewCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 10,
    gap: 6,
  },
  raffleReviewAuthor: { fontSize: 11, fontWeight: '800', color: '#0F172A' },
  raffleReviewStars: { fontSize: 11, fontWeight: '700', color: '#F59E0B' },
  raffleReviewImg: { width: '100%', height: 120, borderRadius: 8, backgroundColor: '#E2E8F0' },
  raffleReviewText: { fontSize: 12, color: '#334155', lineHeight: 18 },
  reviewInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    padding: 12,
    minHeight: 96,
    fontSize: 13,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  capsuleBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.90)',
    justifyContent: 'center',
    padding: 20,
  },
  capsuleStageCard: {
    backgroundColor: '#0F172A',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    padding: 22,
    alignItems: 'center',
    gap: 16,
  },
  capsuleTitlePill: {
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  capsuleTitlePillText: { fontSize: 11, fontWeight: '700', color: '#FDE047' },
  capsuleArena: {
    width: 260,
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  confettiDot: { position: 'absolute' },
  capsuleAssembly: { alignItems: 'center', justifyContent: 'center' },
  capsuleTopDome: {
    width: 128,
    height: 64,
    borderTopLeftRadius: 64,
    borderTopRightRadius: 64,
    backgroundColor: '#FF3B6B',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.45)',
    overflow: 'hidden',
  },
  capsuleDomeGloss: {
    position: 'absolute',
    top: 10,
    left: 20,
    width: 40,
    height: 14,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.35)',
    transform: [{ rotate: '-12deg' }],
  },
  capsuleGoldRing: {
    width: 142,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#F59E0B',
    borderWidth: 1,
    borderColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: -6,
    zIndex: 10,
  },
  capsuleGoldButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FDE68A',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  capsuleBottomShell: {
    width: 128,
    height: 64,
    borderBottomLeftRadius: 64,
    borderBottomRightRadius: 64,
    backgroundColor: '#F1F5F9',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.6)',
  },
  capsuleBurstReward: {
    position: 'absolute',
    width: 220,
    alignItems: 'center',
    gap: 8,
    zIndex: 20,
  },
  goldenTicketCard: {
    width: '100%',
    backgroundColor: '#FBBF24',
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#FEF3C7',
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
  },
  goldenTicketLabel: { fontSize: 10, fontWeight: '900', color: '#78350F', letterSpacing: 0.6 },
  goldenTicketTitle: { fontSize: 14, fontWeight: '900', color: '#0F172A', marginTop: 2 },
  bonusHoneyPill: {
    backgroundColor: '#FF3B6B',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#FBCFE8',
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  bonusHoneyPillText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  capsuleStageHeading: { fontSize: 16, fontWeight: '900', color: '#FFFFFF' },
  capsuleStageSub: { fontSize: 12, color: '#CBD5E1' },
  capsuleStatsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  capsuleStatsLabel: { fontSize: 11, color: '#CBD5E1' },
  capsuleStatsValGold: { fontSize: 16, fontWeight: '900', color: '#FDE047', marginTop: 2 },
  capsuleStatsVal: { fontSize: 16, fontWeight: '900', color: '#FFFFFF', marginTop: 2 },
});
