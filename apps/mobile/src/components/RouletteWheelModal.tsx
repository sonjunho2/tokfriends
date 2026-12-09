import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  Image,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import type { EventCampaignItem, EventProgressItem, RouletteSlotConfig } from '../services/adsService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const WHEEL_SIZE = Math.min(Math.round(SCREEN_WIDTH * 0.88), 350);
const HALF_WHEEL = WHEEL_SIZE / 2;
const BEZEL_PAD = 18;
const OUTER_SIZE = WHEEL_SIZE + BEZEL_PAD * 2;
const BULB_COUNT = 20;

const CONFETTI_COLORS = ['#FF3B6B', '#FBBF24', '#38BDF8', '#34D399', '#A78BFA', '#FFFFFF', '#FB7185'];

interface RouletteWheelModalProps {
  event: EventCampaignItem | null;
  progress: EventProgressItem | null;
  onClose: () => void;
  onSpin: () => Promise<any>;
  onChargeAdSpin: () => Promise<any>;
}

function isDarkHex(hex: string) {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 < 145;
}

export function RouletteWheelModal({
  event,
  progress,
  onClose,
  onSpin,
  onChargeAdSpin,
}: RouletteWheelModalProps) {
  const [spinning, setSpinning] = useState(false);
  const [charging, setCharging] = useState(false);
  const [currentDeg, setCurrentDeg] = useState(0);
  const [wonSlotIndex, setWonSlotIndex] = useState<number | null>(null);
  const [resultInfo, setResultInfo] = useState<{ message: string; isLose: boolean } | null>(null);
  const [bulbTick, setBulbTick] = useState(0);
  const [showConfetti, setShowConfetti] = useState(false);

  const spinAnim = useRef(new Animated.Value(0)).current;
  const tickerAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const confettiAnim = useRef(new Animated.Value(0)).current;
  const bounceAnim = useRef(new Animated.Value(1)).current;
  const shakeAnim = useRef(new Animated.Value(0)).current;

  const confettiParticles = useMemo(() => {
    return Array.from({ length: 48 }, (_, i) => {
      const angle = (i / 48) * Math.PI * 2 + (i % 3) * 0.18;
      const dist = 95 + ((i * 31) % 145);
      return {
        id: i,
        tx: Math.round(Math.cos(angle) * dist),
        ty: Math.round(Math.sin(angle) * dist - 20),
        rot: ((i * 67) % 540) - 270,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        size: 6 + (i % 5),
        isCircle: i % 4 === 0,
      };
    });
  }, []);

  const remainingSpins = progress?.remainingSpins ?? 1;

  useEffect(() => {
    if (event) {
      setWonSlotIndex(null);
      setResultInfo(null);
      setShowConfetti(false);
      confettiAnim.setValue(0);
      bounceAnim.setValue(1);
      shakeAnim.setValue(0);
    }
  }, [event, confettiAnim, bounceAnim, shakeAnim]);

  // Arcade LED bulb chaser
  useEffect(() => {
    if (!event) return;
    const speed = spinning ? 95 : resultInfo && !resultInfo.isLose ? 120 : 520;
    const id = setInterval(() => {
      setBulbTick((prev) => (prev + 1) % BULB_COUNT);
    }, speed);
    return () => clearInterval(id);
  }, [event, spinning, resultInfo]);

  // Center SPIN button pulse
  useEffect(() => {
    if (!event || spinning || remainingSpins <= 0) {
      pulseAnim.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.08, duration: 750, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 750, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [event, spinning, remainingSpins, pulseAnim]);

  if (!event) return null;

  const slots: RouletteSlotConfig[] =
    progress?.rouletteSlots && progress.rouletteSlots.length >= 4
      ? progress.rouletteSlots
      : [
          { index: 0, label: '+50%', slotType: 'REWARD', valuePercent: 50, valuePoint: 0, probability: 25, bgColor: '#FF3B6B', iconType: 'GIFT' },
          { index: 1, label: '꽝', slotType: 'LOSE', valuePercent: 0, valuePoint: 0, probability: 25, bgColor: '#F1F5F9', iconType: 'LOSE_BADGE' },
          { index: 2, label: '100 꿀떡', slotType: 'REWARD', valuePercent: 15, valuePoint: 100, probability: 25, bgColor: '#FFF0F5', iconType: 'COIN' },
          { index: 3, label: '+20%', slotType: 'REWARD', valuePercent: 20, valuePoint: 0, probability: 25, bgColor: '#FFFFFF', iconType: 'GIFT' },
        ];

  const n = slots.length;
  const sectorAngle = 360 / n;
  const canChargeAdSpin = Boolean(progress?.canChargeAdSpin);
  const remainingAdChargesToday = progress?.remainingAdChargesToday ?? 0;
  const adSpinsPerAdView = progress?.adSpinsPerAdView ?? 1;

  const triggerTickerFlick = () => {
    tickerAnim.setValue(-26);
    Animated.spring(tickerAnim, {
      toValue: 0,
      friction: 4,
      tension: 180,
      useNativeDriver: true,
    }).start();
  };

  const triggerWinBurst = () => {
    setShowConfetti(true);
    confettiAnim.setValue(0);
    Animated.timing(confettiAnim, {
      toValue: 1,
      duration: 1350,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    bounceAnim.setValue(0.5);
    Animated.sequence([
      Animated.spring(bounceAnim, { toValue: 1.08, friction: 4, tension: 140, useNativeDriver: true }),
      Animated.spring(bounceAnim, { toValue: 1, friction: 6, tension: 140, useNativeDriver: true }),
    ]).start();
  };

  const triggerLoseShake = () => {
    shakeAnim.setValue(0);
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: -9, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 9, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -6, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 6, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 60, useNativeDriver: true }),
    ]).start();
  };

  const handleTriggerSpin = async () => {
    if (spinning || remainingSpins <= 0) return;
    setSpinning(true);
    setResultInfo(null);
    setWonSlotIndex(null);
    setShowConfetti(false);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      const res = await onSpin();
      const idx = Math.max(0, Math.min(n - 1, Number(res?.wonSlotIndex ?? 0)));
      const centerDeg = (idx + 0.5) * sectorAngle;
      const targetMod = (360 - centerDeg) % 360;
      const curMod = ((currentDeg % 360) + 360) % 360;
      const deltaMod = (targetMod - curMod + 360) % 360;
      const nextDeg = currentDeg + 360 * 6 + deltaMod;

      let lastTickStep = -1;
      const listenerId = spinAnim.addListener(({ value }) => {
        const step = Math.floor(value / sectorAngle);
        if (step !== lastTickStep) {
          lastTickStep = step;
          triggerTickerFlick();
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
      });

      Animated.timing(spinAnim, {
        toValue: nextDeg,
        duration: 3850,
        easing: Easing.bezier(0.12, 0.85, 0.16, 1),
        useNativeDriver: true,
      }).start(() => {
        spinAnim.removeListener(listenerId);
        tickerAnim.setValue(0);
        setCurrentDeg(nextDeg);
        setWonSlotIndex(idx);
        const lose = Boolean(res?.isLose);
        setResultInfo({
          message: res?.message || '룰렛 추첨이 완료되었습니다.',
          isLose: lose,
        });
        if (lose) {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          triggerLoseShake();
        } else {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          triggerWinBurst();
        }
        setSpinning(false);
      });
    } catch {
      setSpinning(false);
    }
  };

  const handleChargeAd = async () => {
    if (charging || spinning) return;
    setCharging(true);
    try {
      await onChargeAdSpin();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } finally {
      setCharging(false);
    }
  };

  const rotateInterpolate = spinAnim.interpolate({
    inputRange: [0, 36000],
    outputRange: ['0deg', '36000deg'],
  });

  const tickerRotate = tickerAnim.interpolate({
    inputRange: [-30, 0],
    outputRange: ['-30deg', '0deg'],
  });

  const confettiOpacity = confettiAnim.interpolate({
    inputRange: [0, 0.75, 1],
    outputRange: [1, 1, 0],
  });

  return (
    <Modal visible={Boolean(event)} transparent animationType="fade" onRequestClose={() => !spinning && onClose()}>
      <View style={styles.backdrop}>
        <View style={styles.stageCard}>
          {!spinning && (
            <TouchableOpacity onPress={onClose} style={styles.closeIconBtn}>
              <Ionicons name="close" size={22} color="#94A3B8" />
            </TouchableOpacity>
          )}

          {/* Crown Ribbon Header */}
          <View style={styles.headerBadge}>
            <Ionicons name="trophy" size={13} color="#FDE047" />
            <Text style={styles.headerBadgeText}>MOCCO LUCKY ROULETTE</Text>
          </View>
          <Text style={styles.title} numberOfLines={2}>
            {event.title}
          </Text>

          {/* Large Roulette Stage */}
          <Animated.View style={[styles.wheelOuterWrap, { transform: [{ translateX: shakeAnim }] }]}>
            {/* 12 o'clock Metallic Flapper Ticker Pin */}
            <Animated.View style={[styles.pointerWrap, { transform: [{ rotate: tickerRotate }] }]}>
              <View style={styles.pointerHead}>
                <View style={styles.pointerDot} />
              </View>
              <View style={styles.pointerTip} />
            </Animated.View>

            {/* 3D Metallic Outer Bezel + 20 Arcade Bulbs */}
            <LinearGradient
              colors={['#334155', '#0F172A', '#1E293B']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.bezelRing}
            >
              {Array.from({ length: BULB_COUNT }, (_, i) => {
                const rad = ((i / BULB_COUNT) * 360 - 90) * (Math.PI / 180);
                const radius = OUTER_SIZE / 2 - 9;
                const left = OUTER_SIZE / 2 + radius * Math.cos(rad) - 4.5;
                const top = OUTER_SIZE / 2 + radius * Math.sin(rad) - 4.5;
                const isLit = spinning
                  ? (i - bulbTick + BULB_COUNT) % 4 === 0
                  : resultInfo && !resultInfo.isLose
                  ? bulbTick % 2 === 0 || i % 2 === 0
                  : i % 2 === bulbTick % 2;
                return (
                  <View
                    key={i}
                    style={[
                      styles.bulbDot,
                      {
                        left,
                        top,
                        backgroundColor: isLit ? (i % 2 === 0 ? '#FDE047' : '#FF3B6B') : '#334155',
                      },
                    ]}
                  />
                );
              })}

              <View style={styles.goldTrimRing}>
                <Animated.View style={[styles.wheelInner, { transform: [{ rotate: rotateInterpolate }] }]}>
                  {slots.map((slot, idx) => {
                    const startDeg = idx * sectorAngle;
                    const bg = slot.bgColor || (idx % 2 === 0 ? '#FF3B6B' : '#F8FAFC');
                    const isWon = wonSlotIndex === idx;
                    return (
                      <View
                        key={`wedge-${idx}`}
                        style={[styles.halfMask, { transform: [{ rotate: `${startDeg}deg` }] }]}
                      >
                        <View
                          style={[
                            styles.halfSlice,
                            {
                              backgroundColor: bg,
                              borderColor: isWon ? '#FBBF24' : 'rgba(255,255,255,0.65)',
                              borderWidth: isWon ? 3 : 0.8,
                              transform: [{ rotate: `${sectorAngle - 180}deg` }],
                            },
                          ]}
                        />
                      </View>
                    );
                  })}

                  {/* Sector Divider Lines */}
                  {slots.map((_, idx) => (
                    <View
                      key={`line-${idx}`}
                      style={[styles.dividerLineWrap, { transform: [{ rotate: `${idx * sectorAngle}deg` }] }]}
                    >
                      <View style={styles.dividerLine} />
                    </View>
                  ))}

                  {/* Sector Labels & Enlarged Icons */}
                  {slots.map((slot, idx) => {
                    const midDeg = (idx + 0.5) * sectorAngle;
                    const bg = slot.bgColor || (idx % 2 === 0 ? '#FF3B6B' : '#F8FAFC');
                    const dark = isDarkHex(bg);
                    return (
                      <View
                        key={`lbl-${idx}`}
                        style={[styles.labelLayer, { transform: [{ rotate: `${midDeg}deg` }] }]}
                      >
                        <View style={styles.labelContent}>
                          {slot.customImageUrl ? (
                            <Image source={{ uri: slot.customImageUrl }} style={styles.slotIconImg} />
                          ) : slot.iconType === 'COIN' ? (
                            <Ionicons name="ellipse" size={18} color={dark ? '#FDE047' : '#F59E0B'} />
                          ) : slot.iconType === 'GIFT' ? (
                            <Ionicons name="gift" size={18} color={dark ? '#FFFFFF' : '#FF3B6B'} />
                          ) : slot.iconType === 'LOSE_BADGE' ? (
                            <Ionicons name="close-circle" size={18} color={dark ? '#CBD5E1' : '#94A3B8'} />
                          ) : null}
                          <Text
                            style={[
                              styles.slotLabel,
                              { color: dark ? '#FFFFFF' : '#0F172A', fontSize: n >= 8 ? 10.5 : 12.5 },
                            ]}
                            numberOfLines={1}
                          >
                            {slot.label}
                          </Text>
                        </View>
                      </View>
                    );
                  })}

                  {/* Center 3D Pulsing SPIN Dome Button */}
                  <Animated.View style={[styles.centerHubWrap, { transform: [{ scale: pulseAnim }] }]}>
                    <TouchableOpacity
                      disabled={spinning || remainingSpins <= 0}
                      onPress={() => void handleTriggerSpin()}
                      activeOpacity={0.85}
                    >
                      <LinearGradient
                        colors={['#FF3B6B', '#BE123C']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.centerHub}
                      >
                        <Ionicons name="sparkles" size={15} color="#FDE047" />
                        <Text style={styles.hubText}>{spinning ? 'SPIN' : '돌리기'}</Text>
                      </LinearGradient>
                    </TouchableOpacity>
                  </Animated.View>
                </Animated.View>
              </View>
            </LinearGradient>

            {/* 48-Particle Confetti Explosion */}
            {showConfetti && (
              <View pointerEvents="none" style={styles.confettiOverlay}>
                {confettiParticles.map((p) => {
                  const tx = confettiAnim.interpolate({ inputRange: [0, 1], outputRange: [0, p.tx] });
                  const ty = confettiAnim.interpolate({ inputRange: [0, 1], outputRange: [0, p.ty] });
                  const rot = confettiAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.rot}deg`] });
                  const sc = confettiAnim.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0.3, 1.15, 0.9] });
                  return (
                    <Animated.View
                      key={p.id}
                      style={{
                        position: 'absolute',
                        width: p.size,
                        height: p.isCircle ? p.size : Math.round(p.size * 1.5),
                        borderRadius: p.isCircle ? 999 : 2,
                        backgroundColor: p.color,
                        opacity: confettiOpacity,
                        transform: [{ translateX: tx }, { translateY: ty }, { rotate: rot }, { scale: sc }],
                      }}
                    />
                  );
                })}
              </View>
            )}
          </Animated.View>

          {resultInfo && (
            <Animated.View
              style={[
                styles.resultBox,
                resultInfo.isLose ? styles.resultLose : styles.resultWin,
                { transform: [{ scale: bounceAnim }] },
              ]}
            >
              <Ionicons
                name={resultInfo.isLose ? 'close-circle-outline' : 'gift'}
                size={18}
                color={resultInfo.isLose ? '#94A3B8' : '#FDE047'}
              />
              <Text style={[styles.resultText, resultInfo.isLose && { color: '#CBD5E1' }]}>
                {resultInfo.message}
              </Text>
            </Animated.View>
          )}

          <View style={styles.actionsWrap}>
            {remainingSpins > 0 ? (
              <TouchableOpacity
                style={styles.spinBtn}
                disabled={spinning}
                onPress={() => void handleTriggerSpin()}
                activeOpacity={0.85}
              >
                <Ionicons name="disc-outline" size={18} color="#FFFFFF" />
                <Text style={styles.spinBtnText}>
                  {spinning ? '행운의 룰렛 회전 중...' : `룰렛 돌리기 (남은 기회 ${remainingSpins}회)`}
                </Text>
              </TouchableOpacity>
            ) : canChargeAdSpin ? (
              <TouchableOpacity
                style={styles.adChargeBtn}
                disabled={charging || spinning}
                onPress={() => void handleChargeAd()}
                activeOpacity={0.85}
              >
                <Ionicons name="play-circle-outline" size={18} color="#FF3B6B" />
                <Text style={styles.adChargeBtnText}>
                  {charging
                    ? '광고 시청 확인 중...'
                    : `광고 보고 스핀 +${adSpinsPerAdView}회 충전 (오늘 ${remainingAdChargesToday}회 남음)`}
                </Text>
              </TouchableOpacity>
            ) : null}

            {resultInfo && (
              <TouchableOpacity style={styles.confirmBtn} onPress={onClose} activeOpacity={0.85}>
                <Text style={styles.confirmBtnText}>확인</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 14,
  },
  stageCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#0B1120',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#1E293B',
    paddingVertical: 22,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 14,
    position: 'relative',
  },
  closeIconBtn: { position: 'absolute', right: 14, top: 14, zIndex: 30, padding: 6 },
  headerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.45)',
    backgroundColor: 'rgba(251, 191, 36, 0.12)',
  },
  headerBadgeText: { fontSize: 10.5, fontWeight: '900', color: '#FDE047', letterSpacing: 0.6 },
  title: { fontSize: 17, fontWeight: '900', color: '#FFFFFF', textAlign: 'center', paddingHorizontal: 28 },
  wheelOuterWrap: {
    width: OUTER_SIZE,
    height: OUTER_SIZE + 12,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  pointerWrap: {
    position: 'absolute',
    top: -6,
    zIndex: 35,
    alignItems: 'center',
  },
  pointerHead: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FF3B6B',
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pointerDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#FDE047' },
  pointerTip: {
    width: 0,
    height: 0,
    marginTop: -5,
    borderLeftWidth: 10,
    borderRightWidth: 10,
    borderTopWidth: 18,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#FF3B6B',
  },
  bezelRing: {
    width: OUTER_SIZE,
    height: OUTER_SIZE,
    borderRadius: OUTER_SIZE / 2,
    borderWidth: 2,
    borderColor: 'rgba(251, 191, 36, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bulbDot: {
    position: 'absolute',
    width: 9,
    height: 9,
    borderRadius: 4.5,
    zIndex: 25,
  },
  goldTrimRing: {
    width: WHEEL_SIZE + 6,
    height: WHEEL_SIZE + 6,
    borderRadius: (WHEEL_SIZE + 6) / 2,
    borderWidth: 3,
    borderColor: '#FBBF24',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  wheelInner: {
    width: WHEEL_SIZE,
    height: WHEEL_SIZE,
    borderRadius: HALF_WHEEL,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  halfMask: {
    position: 'absolute',
    width: WHEEL_SIZE,
    height: WHEEL_SIZE,
    left: 0,
    top: 0,
    overflow: 'hidden',
  },
  halfSlice: {
    position: 'absolute',
    width: HALF_WHEEL,
    height: WHEEL_SIZE,
    left: HALF_WHEEL,
    top: 0,
    transformOrigin: '0% 50%',
  } as any,
  dividerLineWrap: {
    position: 'absolute',
    width: WHEEL_SIZE,
    height: WHEEL_SIZE,
    alignItems: 'center',
  },
  dividerLine: {
    width: 1.5,
    height: HALF_WHEEL,
    backgroundColor: 'rgba(255,255,255,0.6)',
  },
  labelLayer: {
    position: 'absolute',
    width: WHEEL_SIZE,
    height: WHEEL_SIZE,
    alignItems: 'center',
  },
  labelContent: {
    marginTop: 22,
    alignItems: 'center',
    gap: 4,
    maxWidth: 78,
  },
  slotIconImg: { width: 28, height: 28, borderRadius: 6 },
  slotLabel: { fontWeight: '900', textAlign: 'center' },
  centerHubWrap: { zIndex: 25 },
  centerHub: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 3,
    borderColor: '#FDE047',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hubText: { fontSize: 10.5, fontWeight: '900', color: '#FFFFFF', marginTop: 1 },
  confettiOverlay: {
    position: 'absolute',
    inset: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 40,
  },
  resultBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 13,
    borderRadius: 12,
    borderWidth: 1,
  },
  resultWin: { backgroundColor: 'rgba(255, 59, 107, 0.2)', borderColor: 'rgba(251, 191, 36, 0.6)' },
  resultLose: { backgroundColor: '#1E293B', borderColor: '#334155' },
  resultText: { fontSize: 13.5, fontWeight: '800', color: '#FDE047', flexShrink: 1, textAlign: 'center' },
  actionsWrap: { width: '100%', gap: 8 },
  spinBtn: {
    height: 46,
    borderRadius: 12,
    backgroundColor: '#FF3B6B',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  spinBtnText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '800' },
  adChargeBtn: {
    height: 46,
    borderRadius: 12,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#475569',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
  },
  adChargeBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  confirmBtn: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
