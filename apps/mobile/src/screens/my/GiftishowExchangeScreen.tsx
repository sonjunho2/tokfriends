import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import {
  exchangeGiftishowCoupon,
  getGiftishowProducts,
  getMyGiftishowOrders,
  getRewardsStatus,
  type GiftishowOrder,
  type GiftishowProduct,
} from '../../services/adsService';

export default function GiftishowExchangeScreen({ navigation }: any) {
  const { refreshMe } = useAuth();
  const [tab, setTab] = useState<'catalog' | 'orders'>('catalog');
  const [products, setProducts] = useState<GiftishowProduct[]>([]);
  const [orders, setOrders] = useState<GiftishowOrder[]>([]);
  const [freeBalance, setFreeBalance] = useState(0);
  const [paidBalance, setPaidBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [selected, setSelected] = useState<GiftishowProduct | null>(null);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [agreedNonRefund, setAgreedNonRefund] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [prods, myOrders, status] = await Promise.all([
        getGiftishowProducts(),
        getMyGiftishowOrders().catch(() => []),
        getRewardsStatus().catch(() => ({})),
      ]);
      setProducts(prods);
      setOrders(myOrders);
      setFreeBalance(Number(status?.freeHoneyBalance ?? 0));
      setPaidBalance(Number(status?.paidHoneyBalance ?? 0));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleExchange = async () => {
    if (!selected) return;
    if (!agreedNonRefund) {
      Alert.alert('필수 동의', '교환 후 취소·환불 및 유효기간 연장 불가 안내에 동의해주세요.');
      return;
    }
    if (freeBalance < selected.honeyPrice) {
      Alert.alert(
        '무료 꿀떡 부족',
        `기프티콘 교환은 무료 꿀떡만 사용할 수 있습니다.\n(보유 무료 꿀떡: ${freeBalance.toLocaleString()} / 필요: ${selected.honeyPrice.toLocaleString()})\n유료 충전 꿀떡(${paidBalance.toLocaleString()})은 교환에 사용할 수 없습니다.`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await exchangeGiftishowCoupon({
        goodsCode: selected.goodsCode,
        phoneNumber: phoneNumber.trim(),
        agreedNonRefund: true,
      });
      Alert.alert('기프티콘 발송 완료', res?.message || '모바일 쿠폰이 발송되었습니다.');
      setSelected(null);
      setPhoneNumber('');
      setAgreedNonRefund(false);
      setTab('orders');
      await Promise.all([loadAll(), refreshMe?.()]);
    } catch (err: any) {
      Alert.alert('교환 실패', err?.response?.data?.message || '기프티콘 교환 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>기프티콘 교환소</Text>
        <TouchableOpacity onPress={() => navigation.navigate('FreeHoneyStation')} style={styles.headerLink}>
          <Text style={styles.headerLinkText}>무료 모으기</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.balanceBanner}>
        <View>
          <Text style={styles.balanceLabel}>교환 가능 무료 꿀떡</Text>
          <Text style={styles.balanceNum}>{freeBalance.toLocaleString()} 꿀떡</Text>
        </View>
        <View style={styles.paidNote}>
          <Text style={styles.paidNoteText}>유료 충전 꿀떡 {paidBalance.toLocaleString()}개 (교환 불가)</Text>
        </View>
      </View>

      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'catalog' && styles.tabBtnActive]}
          onPress={() => setTab('catalog')}
        >
          <Text style={[styles.tabText, tab === 'catalog' && styles.tabTextActive]}>교환 상품 ({products.length})</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'orders' && styles.tabBtnActive]}
          onPress={() => setTab('orders')}
        >
          <Text style={[styles.tabText, tab === 'orders' && styles.tabTextActive]}>교환 완료 내역 ({orders.length})</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#FF2D78" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadAll(); }} />}
        >
          {tab === 'catalog' ? (
            products.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.productCard}
                activeOpacity={0.85}
                onPress={() => {
                  setSelected(item);
                  setAgreedNonRefund(false);
                }}
              >
                {item.imageUrl ? (
                  <Image source={{ uri: item.imageUrl }} style={styles.productImg} />
                ) : (
                  <View style={[styles.productImg, { backgroundColor: '#E2E8F0' }]} />
                )}
                <View style={styles.productInfo}>
                  <Text style={styles.brandText}>{item.brandName}</Text>
                  <Text style={styles.goodsName} numberOfLines={2}>{item.goodsName}</Text>
                  <Text style={styles.priceText}>{item.honeyPrice.toLocaleString()} 무료 꿀떡</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
              </TouchableOpacity>
            ))
          ) : orders.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>아직 교환한 기프티콘 내역이 없습니다.</Text>
            </View>
          ) : (
            orders.map((ord) => (
              <View key={ord.id} style={styles.orderCard}>
                <View style={styles.orderHeader}>
                  <Text style={styles.orderBrand}>{ord.brandName}</Text>
                  <Text style={styles.orderStatus}>{ord.status}</Text>
                </View>
                <Text style={styles.orderName}>{ord.goodsName}</Text>
                <Text style={styles.orderMeta}>수신번호: {ord.phoneNumber} · {ord.honeySpent.toLocaleString()} 꿀떡</Text>
                {ord.pinNo ? <Text style={styles.pinBox}>쿠폰 PIN: {ord.pinNo}</Text> : null}
              </View>
            ))
          )}
        </ScrollView>
      )}

      {/* 상품 상세 및 교환 모달 */}
      <Modal visible={Boolean(selected)} transparent animationType="slide" onRequestClose={() => setSelected(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>기프티콘 교환 신청</Text>
              <TouchableOpacity onPress={() => setSelected(null)}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>
            {selected && (
              <>
                <Text style={styles.modalGoods}>[{selected.brandName}] {selected.goodsName}</Text>
                <Text style={styles.modalDesc}>{selected.description || `유효기간 ${selected.validDays}일`}</Text>
                <Text style={styles.modalPrice}>차감 무료 꿀떡: {selected.honeyPrice.toLocaleString()} 꿀떡</Text>

                <Text style={styles.inputLabel}>수신 휴대폰 번호</Text>
                <TextInput
                  value={phoneNumber}
                  onChangeText={setPhoneNumber}
                  keyboardType="phone-pad"
                  placeholder="01012345678"
                  style={styles.modalInput}
                />

                <TouchableOpacity
                  style={styles.agreeRow}
                  onPress={() => setAgreedNonRefund((v) => !v)}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name={agreedNonRefund ? 'checkbox' : 'square-outline'}
                    size={20}
                    color={agreedNonRefund ? '#FF2D78' : '#64748B'}
                  />
                  <Text style={styles.agreeText}>
                    [필수] 기프티콘 교환 후 취소·환불 및 유효기간 연장이 불가함에 동의합니다.
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.submitBtn, (!agreedNonRefund || submitting) && styles.submitBtnDisabled]}
                  disabled={!agreedNonRefund || submitting}
                  onPress={handleExchange}
                >
                  <Text style={styles.submitBtnText}>
                    {submitting ? '발송 중...' : `${selected.honeyPrice.toLocaleString()} 무료 꿀떡으로 교환하기`}
                  </Text>
                </TouchableOpacity>
              </>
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
  headerLink: { backgroundColor: '#EEF2FF', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  headerLinkText: { fontSize: 12, fontWeight: '700', color: '#4F46E5' },
  balanceBanner: {
    backgroundColor: '#0F172A',
    margin: 16,
    marginBottom: 8,
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  balanceLabel: { fontSize: 11, color: '#CBD5E1' },
  balanceNum: { fontSize: 20, fontWeight: '800', color: '#FFFFFF', marginTop: 2 },
  paidNote: { backgroundColor: '#1E293B', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  paidNoteText: { fontSize: 11, color: '#94A3B8', fontWeight: '600' },
  tabs: { flexDirection: 'row', paddingHorizontal: 16, gap: 8, marginBottom: 8 },
  tabBtn: { flex: 1, paddingVertical: 9, borderRadius: 10, backgroundColor: '#E2E8F0', alignItems: 'center' },
  tabBtnActive: { backgroundColor: '#0F172A' },
  tabText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  tabTextActive: { color: '#FFFFFF' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { padding: 16, paddingTop: 4, gap: 10 },
  productCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  productImg: { width: 64, height: 64, borderRadius: 10 },
  productInfo: { flex: 1 },
  brandText: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  goodsName: { fontSize: 14, fontWeight: '700', color: '#0F172A', marginTop: 2 },
  priceText: { fontSize: 13, fontWeight: '800', color: '#FF2D78', marginTop: 4 },
  emptyBox: { paddingVertical: 40, alignItems: 'center' },
  emptyText: { fontSize: 13, color: '#64748B' },
  orderCard: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#E2E8F0' },
  orderHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  orderBrand: { fontSize: 11, fontWeight: '700', color: '#64748B' },
  orderStatus: { fontSize: 11, fontWeight: '700', color: '#059669' },
  orderName: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  orderMeta: { fontSize: 12, color: '#64748B', marginTop: 4 },
  pinBox: { marginTop: 8, backgroundColor: '#F1F5F9', padding: 8, borderRadius: 8, fontSize: 12, fontWeight: '700', color: '#0F172A' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  modalGoods: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  modalDesc: { fontSize: 12, color: '#64748B', marginTop: 4 },
  modalPrice: { fontSize: 14, fontWeight: '800', color: '#FF2D78', marginTop: 8 },
  inputLabel: { fontSize: 12, fontWeight: '700', color: '#334155', marginTop: 14, marginBottom: 6 },
  modalInput: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  agreeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 14 },
  agreeText: { flex: 1, fontSize: 12, color: '#334155', lineHeight: 18 },
  submitBtn: { backgroundColor: '#FF2D78', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 16 },
  submitBtnDisabled: { backgroundColor: '#CBD5E1' },
  submitBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
});
