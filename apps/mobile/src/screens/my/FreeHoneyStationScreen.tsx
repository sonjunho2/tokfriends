import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { useAuth } from '../../context/AuthContext';
import {
  claimAdReward,
  claimAttendanceReward,
  getMobileOfferwalls,
  getRewardsStatus,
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

  const loadStatus = useCallback(async () => {
    try {
      const [data, owList] = await Promise.all([
        getRewardsStatus(),
        getMobileOfferwalls(),
      ]);
      setStatus(data);
      setOfferwalls(owList);
    } catch {
      // ignore
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleAttendance = async () => {
    setBusyKey('attendance');
    try {
      const res = await claimAttendanceReward();
      Alert.alert('출석체크 완료', res?.message || '무료 꿀떡이 적립되었습니다.');
      await Promise.all([loadStatus(), refreshMe?.()]);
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
        Alert.alert('광고 리워드 적립', res.message || '무료 꿀떡이 적립되었습니다.');
        await Promise.all([loadStatus(), refreshMe?.()]);
      } else {
        Alert.alert('안내', res?.message || '광고 리워드는 서버 검증(SSV) 완료 후 지급됩니다.');
      }
    } catch (err: any) {
      Alert.alert('안내', err?.response?.data?.message || '광고 리워드 처리 중 오류가 발생했습니다.');
    } finally {
      setBusyKey(null);
    }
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
            <WebView source={{ uri: activeOfferwall.webviewUrl }} style={{ flex: 1 }} />
          ) : null}
        </SafeAreaView>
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
});
