import React, { useEffect, useRef, useState } from 'react';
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
import * as Haptics from 'expo-haptics';
import type { EventCampaignItem, EventProgressItem, RouletteSlotConfig } from '../services/adsService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const WHEEL_SIZE = Math.min(Math.round(SCREEN_WIDTH * 0.84), 320);
const HALF_WHEEL = WHEEL_SIZE / 2;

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
  const spinAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (event) {
      setWonSlotIndex(null);
      setResultInfo(null);
    }
  }, [event]);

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
  const remainingSpins = progress?.remainingSpins ?? 1;
  const canChargeAdSpin = Boolean(progress?.canChargeAdSpin);
  const remainingAdChargesToday = progress?.remainingAdChargesToday ?? 0;
  const adSpinsPerAdView = progress?.adSpinsPerAdView ?? 1;

  const handleTriggerSpin = async () => {
    if (spinning || remainingSpins <= 0) return;
    setSpinning(true);
    setResultInfo(null);
    setWonSlotIndex(null);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      const res = await onSpin();
      const idx = Math.max(0, Math.min(n - 1, Number(res?.wonSlotIndex ?? 0)));
      const centerDeg = (idx + 0.5) * sectorAngle;
      const targetMod = (360 - centerDeg) % 360;
      const curMod = ((currentDeg % 360) + 360) % 360;
      const deltaMod = (targetMod - curMod + 360) % 360;
      const nextDeg = currentDeg + 360 * 5 + deltaMod;

      // Haptic tick during spin deceleration
      let lastTickStep = -1;
      const listenerId = spinAnim.addListener(({ value }) => {
        const step = Math.floor(value / sectorAngle);
        if (step !== lastTickStep) {
          lastTickStep = step;
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
      });

      Animated.timing(spinAnim, {
        toValue: nextDeg,
        duration: 3800,
        easing: Easing.bezier(0.12, 0.85, 0.18, 1),
        useNativeDriver: true,
      }).start(() => {
        spinAnim.removeListener(listenerId);
        setCurrentDeg(nextDeg);
        setWonSlotIndex(idx);
        setResultInfo({
          message: res?.message || '룰렛 추첨이 완료되었습니다.',
          isLose: Boolean(res?.isLose),
        });
        if (res?.isLose) {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        } else {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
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

  return (
    <Modal visible={Boolean(event)} transparent animationType="fade" onRequestClose={() => !spinning && onClose()}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <Text style={styles.title} numberOfLines={1}>
              {event.title}
            </Text>
            {!spinning && (
              <TouchableOpacity onPress={onClose} style={styles.closeIconBtn}>
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            )}
          </View>

          {/* Wheel Container */}
          <View style={styles.wheelOuterWrap}>
            {/* 12 o'clock Fixed Pointer */}
            <View style={styles.pointerPin} />

            <View style={styles.wheelRim}>
              <Animated.View style={[styles.wheelInner, { transform: [{ rotate: rotateInterpolate }] }]}>
                {/* Sector Color Wedges using pure RN View masks */}
                {slots.map((slot, idx) => {
                  const startDeg = idx * sectorAngle;
                  const bg = slot.bgColor || (idx % 2 === 0 ? '#FF3B6B' : '#F8FAFC');
                  const isWon = wonSlotIndex === idx;
                  return (
                    <View
                      key={`wedge-${idx}`}
                      style={[
                        styles.halfMask,
                        { transform: [{ rotate: `${startDeg}deg` }] },
                      ]}
                    >
                      <View
                        style={[
                          styles.halfSlice,
                          {
                            backgroundColor: bg,
                            borderColor: isWon ? '#0F172A' : '#E2E8F0',
                            borderWidth: isWon ? 2 : 0.5,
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
                    style={[
                      styles.dividerLineWrap,
                      { transform: [{ rotate: `${idx * sectorAngle}deg` }] },
                    ]}
                  >
                    <View style={styles.dividerLine} />
                  </View>
                ))}

                {/* Sector Labels & Icons */}
                {slots.map((slot, idx) => {
                  const midDeg = (idx + 0.5) * sectorAngle;
                  const bg = slot.bgColor || (idx % 2 === 0 ? '#FF3B6B' : '#F8FAFC');
                  const dark = isDarkHex(bg);
                  return (
                    <View
                      key={`lbl-${idx}`}
                      style={[
                        styles.labelLayer,
                        { transform: [{ rotate: `${midDeg}deg` }] },
                      ]}
                    >
                      <View style={styles.labelContent}>
                        {slot.customImageUrl ? (
                          <Image source={{ uri: slot.customImageUrl }} style={styles.slotIconImg} />
                        ) : slot.iconType === 'COIN' ? (
                          <Ionicons name="ellipse" size={14} color={dark ? '#FDE68A' : '#F59E0B'} />
                        ) : slot.iconType === 'GIFT' ? (
                          <Ionicons name="gift" size={14} color={dark ? '#FFFFFF' : '#FF3B6B'} />
                        ) : slot.iconType === 'LOSE_BADGE' ? (
                          <Ionicons name="close-circle" size={14} color={dark ? '#CBD5E1' : '#94A3B8'} />
                        ) : null}
                        <Text
                          style={[
                            styles.slotLabel,
                            { color: dark ? '#FFFFFF' : '#0F172A', fontSize: n >= 8 ? 10 : 11.5 },
                          ]}
                          numberOfLines={1}
                        >
                          {slot.label}
                        </Text>
                      </View>
                    </View>
                  );
                })}

                {/* Center Hub */}
                <View style={styles.centerHub}>
                  <Ionicons name="sparkles" size={14} color="#FF3B6B" />
                  <Text style={styles.hubText}>MOCCO</Text>
                </View>
              </Animated.View>
            </View>
          </View>

          {resultInfo && (
            <View style={[styles.resultBox, resultInfo.isLose ? styles.resultLose : styles.resultWin]}>
              <Ionicons
                name={resultInfo.isLose ? 'close-circle-outline' : 'gift-outline'}
                size={16}
                color={resultInfo.isLose ? '#64748B' : '#E02956'}
              />
              <Text style={[styles.resultText, resultInfo.isLose && { color: '#475569' }]}>
                {resultInfo.message}
              </Text>
            </View>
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
    backgroundColor: 'rgba(15,23,42,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 18,
    alignItems: 'center',
    gap: 16,
  },
  headerRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  title: { fontSize: 16, fontWeight: '800', color: '#0F172A', paddingHorizontal: 28 },
  closeIconBtn: { position: 'absolute', right: 0, padding: 4 },
  wheelOuterWrap: {
    width: WHEEL_SIZE + 16,
    height: WHEEL_SIZE + 16,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  pointerPin: {
    position: 'absolute',
    top: -4,
    zIndex: 30,
    width: 0,
    height: 0,
    borderLeftWidth: 11,
    borderRightWidth: 11,
    borderTopWidth: 20,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#FF3B6B',
  },
  wheelRim: {
    width: WHEEL_SIZE + 12,
    height: WHEEL_SIZE + 12,
    borderRadius: (WHEEL_SIZE + 12) / 2,
    backgroundColor: '#0F172A',
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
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
    width: 1,
    height: HALF_WHEEL,
    backgroundColor: 'rgba(15,23,42,0.18)',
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
    gap: 3,
    maxWidth: 72,
  },
  slotIconImg: { width: 22, height: 22, borderRadius: 4 },
  slotLabel: { fontWeight: '800', textAlign: 'center' },
  centerHub: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    borderColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
  },
  hubText: { fontSize: 9, fontWeight: '900', color: '#0F172A', marginTop: 1 },
  resultBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  resultWin: { backgroundColor: '#FFF0F5', borderColor: '#FECDD3' },
  resultLose: { backgroundColor: '#F1F5F9', borderColor: '#E2E8F0' },
  resultText: { fontSize: 13, fontWeight: '700', color: '#E02956', flexShrink: 1, textAlign: 'center' },
  actionsWrap: { width: '100%', gap: 8 },
  spinBtn: {
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FF3B6B',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  spinBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  adChargeBtn: {
    height: 44,
    borderRadius: 12,
    backgroundColor: '#0F172A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
  },
  adChargeBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  confirmBtn: {
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnText: { color: '#0F172A', fontSize: 14, fontWeight: '700' },
});
