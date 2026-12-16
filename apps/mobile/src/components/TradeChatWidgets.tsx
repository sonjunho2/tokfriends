import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  TextInput,
  StyleSheet,
  Linking,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export const TRADE_CARD_TYPES = [
  'ESCROW_REQUEST',
  'ESCROW_PAID',
  'SHIPMENT_TRACKING',
  'PURCHASE_CONFIRMED',
  'TRADE_REVIEW',
];

export const COURIER_OPTIONS = [
  { code: 'CJ', name: 'CJ대한통운' },
  { code: 'HANJIN', name: '한진택배' },
  { code: 'LOTTE', name: '롯데택배' },
  { code: 'POST', name: '우체국택배' },
  { code: 'LOGEN', name: '로젠택배' },
  { code: 'GS25', name: 'GS25 반값택배' },
];

export const PRAISE_TAGS = [
  '응답이 빨라요',
  '상품 상태가 좋아요',
  '포장이 꼼꼼해요',
  '약속을 잘 지켜요',
];

export function detectBankAccountText(text: string): boolean {
  if (!text) return false;
  const normalized = String(text);
  const hasKeywords =
    /(계좌번호|선입금|직거래\s*입금|입금\s*해|카카오뱅크|국민은행|신한은행|우리은행|하나은행|토스뱅크|농협|기업은행)/.test(
      normalized,
    );
  const digitsOnly = normalized.replace(/[^0-9]/g, '');
  const hasLongAccountDigits = /\d{3,4}[-\s]?\d{2,6}[-\s]?\d{4,7}/.test(normalized) || digitsOnly.length >= 10;
  return hasKeywords || hasLongAccountDigits;
}

export function getTradeStatusLabel(status?: string | null): { label: string; bg: string; color: string } {
  switch (String(status || '').toUpperCase()) {
    case 'REQUESTED':
      return { label: '결제요청', bg: '#FFF1F2', color: '#FF3B6B' };
    case 'PAID':
      return { label: '안전결제 완료', bg: '#ECFDF5', color: '#059669' };
    case 'SHIPPED':
      return { label: '배송중', bg: '#EFF6FF', color: '#2563EB' };
    case 'CONFIRMED':
      return { label: '거래완료', bg: '#F1F5F9', color: '#0F172A' };
    default:
      return { label: '판매중', bg: '#FFF1F2', color: '#FF3B6B' };
  }
}

interface TradeBubbleCardProps {
  type: string;
  meta: any;
  isMe: boolean;
  tradeStatus?: string | null;
  tradeRole?: 'SELLER' | 'BUYER' | 'NONE';
  onPayEscrow?: (meta: any) => void;
  onOpenShipment?: () => void;
  onConfirmPurchase?: (meta: any) => void;
  onOpenReview?: () => void;
  busy?: boolean;
}

export function TradeBubbleCard({
  type,
  meta = {},
  tradeStatus,
  tradeRole = 'NONE',
  onPayEscrow,
  onOpenShipment,
  onConfirmPurchase,
  onOpenReview,
  busy,
}: TradeBubbleCardProps) {
  const handleCopyTracking = (trackingNumber: string) => {
    try {
      const { Clipboard } = require('react-native');
      if (Clipboard?.setString) {
        Clipboard.setString(trackingNumber);
        Alert.alert('복사 완료', `운송장 번호(${trackingNumber})가 복사되었습니다.`);
      }
    } catch {
      Alert.alert('운송장 번호', trackingNumber);
    }
  };

  if (type === 'ESCROW_REQUEST') {
    const total = Number(meta.totalAmount ?? meta.agreedPrice ?? 0);
    const isPaid = ['PAID', 'SHIPPED', 'CONFIRMED'].includes(String(tradeStatus || '').toUpperCase());
    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={[styles.iconCircle, { backgroundColor: '#FFF1F2' }]}>
            <Ionicons name="shield-checkmark" size={16} color="#FF3B6B" />
          </View>
          <Text style={styles.cardHeaderTitle}>에스크로 안전결제 요청서</Text>
        </View>
        <View style={styles.cardBody}>
          <Text style={styles.productName} numberOfLines={1}>
            {meta.productTitle || '중고거래 상품'}
          </Text>
          <View style={styles.rowBetween}>
            <Text style={styles.mutedLabel}>합의 금액</Text>
            <Text style={styles.amountValue}>{Number(meta.agreedPrice ?? total).toLocaleString()}원</Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={styles.mutedLabel}>배송비</Text>
            <Text style={styles.detailValue}>
              {meta.includeShipping !== false ? '배송비 포함' : `${Number(meta.shippingFee || 0).toLocaleString()}원`}
            </Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.rowBetween}>
            <Text style={styles.totalLabel}>총 결제 금액</Text>
            <Text style={styles.totalValue}>{total.toLocaleString()}원</Text>
          </View>
        </View>
        {!isPaid ? (
          tradeRole === 'BUYER' ? (
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => onPayEscrow?.(meta)}
              disabled={busy}
              activeOpacity={0.85}
            >
              {busy ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="lock-closed" size={14} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>에스크로 안전결제하기</Text>
                </>
              )}
            </TouchableOpacity>
          ) : (
            <View style={[styles.doneBadge, { backgroundColor: '#FFF1F2' }]}>
              <Ionicons name="time-outline" size={14} color="#FF3B6B" />
              <Text style={[styles.doneBadgeText, { color: '#FF3B6B' }]}>구매자 결제 대기 중</Text>
            </View>
          )
        ) : (
          <View style={styles.doneBadge}>
            <Ionicons name="checkmark-circle" size={14} color="#059669" />
            <Text style={styles.doneBadgeText}>안전결제가 완료되었습니다</Text>
          </View>
        )}
      </View>
    );
  }

  if (type === 'ESCROW_PAID') {
    const total = Number(meta.totalAmount ?? 0);
    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={[styles.iconCircle, { backgroundColor: '#ECFDF5' }]}>
            <Ionicons name="checkmark-circle" size={16} color="#059669" />
          </View>
          <Text style={styles.cardHeaderTitle}>안전결제 대금 예치 완료</Text>
        </View>
        <View style={styles.cardBody}>
          <Text style={styles.descText}>
            모꼬 안심 계좌에 <Text style={{ fontWeight: '700', color: '#0F172A' }}>{total.toLocaleString()}원</Text>이
            안전하게 보관되었습니다. 판매자님께서는 물품 발송 후 송장을 등록해 주세요.
          </Text>
        </View>
        {String(tradeStatus || '').toUpperCase() === 'PAID' &&
          (tradeRole === 'SELLER' && onOpenShipment ? (
            <TouchableOpacity style={styles.outlineBtn} onPress={onOpenShipment} activeOpacity={0.85}>
              <Ionicons name="cube-outline" size={14} color="#0F172A" />
              <Text style={styles.outlineBtnText}>택배 송장 등록하기</Text>
            </TouchableOpacity>
          ) : (
            <View style={[styles.doneBadge, { backgroundColor: '#EFF6FF' }]}>
              <Ionicons name="cube-outline" size={14} color="#2563EB" />
              <Text style={[styles.doneBadgeText, { color: '#2563EB' }]}>판매자 발송 준비 중</Text>
            </View>
          ))}
      </View>
    );
  }

  if (type === 'SHIPMENT_TRACKING') {
    const isConfirmed = String(tradeStatus || '').toUpperCase() === 'CONFIRMED';
    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={[styles.iconCircle, { backgroundColor: '#EFF6FF' }]}>
            <Ionicons name="car-outline" size={16} color="#2563EB" />
          </View>
          <Text style={styles.cardHeaderTitle}>택배 발송 · 송장 등록</Text>
        </View>
        <View style={styles.cardBody}>
          <View style={styles.rowBetween}>
            <Text style={styles.mutedLabel}>택배사</Text>
            <Text style={styles.detailValue}>{meta.courierName || meta.courierCode || '일반택배'}</Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={styles.mutedLabel}>운송장 번호</Text>
            <TouchableOpacity
              style={styles.copyRow}
              onPress={() => handleCopyTracking(String(meta.trackingNumber || ''))}
            >
              <Text style={styles.trackingNumText}>{meta.trackingNumber}</Text>
              <Ionicons name="copy-outline" size={13} color="#64748B" />
            </TouchableOpacity>
          </View>
        </View>
        <View style={styles.btnStack}>
          {meta.trackingUrl && (
            <TouchableOpacity
              style={styles.outlineBtn}
              onPress={() => Linking.openURL(meta.trackingUrl).catch(() => {})}
              activeOpacity={0.85}
            >
              <Ionicons name="navigate-outline" size={14} color="#0F172A" />
              <Text style={styles.outlineBtnText}>실시간 배송조회</Text>
            </TouchableOpacity>
          )}
          {!isConfirmed &&
            (tradeRole === 'BUYER' && onConfirmPurchase ? (
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => onConfirmPurchase(meta)}
                disabled={busy}
                activeOpacity={0.85}
              >
                <Ionicons name="checkmark-done" size={15} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>물품 수령 · 구매확정</Text>
              </TouchableOpacity>
            ) : (
              <View style={[styles.doneBadge, { backgroundColor: '#F1F5F9' }]}>
                <Ionicons name="time-outline" size={14} color="#475569" />
                <Text style={[styles.doneBadgeText, { color: '#475569' }]}>구매자 구매확정 대기 중</Text>
              </View>
            ))}
        </View>
      </View>
    );
  }

  if (type === 'PURCHASE_CONFIRMED') {
    const settled = Number(meta.settledAmount ?? 0);
    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={[styles.iconCircle, { backgroundColor: '#FFF1F2' }]}>
            <Ionicons name="ribbon-outline" size={16} color="#FF3B6B" />
          </View>
          <Text style={styles.cardHeaderTitle}>구매확정 및 정산 완료</Text>
        </View>
        <View style={styles.cardBody}>
          <Text style={styles.descText}>
            구매확정이 완료되어 판매자님께{' '}
            <Text style={{ fontWeight: '700', color: '#0F172A' }}>{settled.toLocaleString()}원</Text> 정산이 완료되었습니다.
            서로의 매너 거래후기를 남겨보세요.
          </Text>
        </View>
        {onOpenReview && (tradeRole === 'SELLER' || tradeRole === 'BUYER') && (
          <TouchableOpacity style={styles.primaryBtn} onPress={onOpenReview} activeOpacity={0.85}>
            <Ionicons name="star-outline" size={14} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>
              {tradeRole === 'SELLER' ? '구매자 후기 남기기' : '판매자 후기 남기기'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  if (type === 'TRADE_REVIEW') {
    const rating = Number(meta.rating ?? 5);
    const tags: string[] = Array.isArray(meta.tags) ? meta.tags : [];
    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={[styles.iconCircle, { backgroundColor: '#FEF3C7' }]}>
            <Ionicons name="star" size={16} color="#D97706" />
          </View>
          <Text style={styles.cardHeaderTitle}>매너 거래후기 도착</Text>
        </View>
        <View style={styles.cardBody}>
          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((s) => (
              <Ionicons key={s} name={s <= rating ? 'star' : 'star-outline'} size={15} color="#F59E0B" />
            ))}
            <Text style={styles.ratingNumText}>{rating}.0</Text>
          </View>
          {tags.length > 0 && (
            <View style={styles.tagWrap}>
              {tags.map((t, idx) => (
                <View key={idx} style={styles.tagChip}>
                  <Text style={styles.tagChipText}>{t}</Text>
                </View>
              ))}
            </View>
          )}
          {Boolean(meta.comment) && <Text style={styles.reviewComment}>"{meta.comment}"</Text>}
        </View>
      </View>
    );
  }

  return null;
}

export function EscrowRequestModal({
  visible,
  defaultPrice,
  productTitle,
  onClose,
  onSubmit,
  loading,
}: {
  visible: boolean;
  defaultPrice: number;
  productTitle: string;
  onClose: () => void;
  onSubmit: (payload: { agreedPrice: number; includeShipping: boolean; shippingFee: number }) => void;
  loading: boolean;
}) {
  const [priceText, setPriceText] = useState(String(defaultPrice || 10000));
  const [includeShipping, setIncludeShipping] = useState(true);
  const [shippingFeeText, setShippingFeeText] = useState('3000');

  useEffect(() => {
    if (visible) {
      setPriceText(String(defaultPrice || 10000));
    }
  }, [visible, defaultPrice]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalSheet}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>에스크로 안전결제 요청</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color="#64748B" />
            </TouchableOpacity>
          </View>
          <Text style={styles.modalSub} numberOfLines={1}>
            상품: {productTitle || '중고거래 상품'}
          </Text>
          <Text style={styles.inputLabel}>최종 합의 금액 (원)</Text>
          <TextInput
            style={styles.inputBox}
            value={priceText}
            onChangeText={setPriceText}
            keyboardType="number-pad"
            placeholder="합의된 금액 입력"
          />
          <View style={styles.toggleRow}>
            <Text style={styles.inputLabel}>배송비 포함 여부</Text>
            <View style={styles.segmentRow}>
              <TouchableOpacity
                style={[styles.segmentBtn, includeShipping && styles.segmentBtnActive]}
                onPress={() => setIncludeShipping(true)}
              >
                <Text style={[styles.segmentText, includeShipping && styles.segmentTextActive]}>배송비 포함</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.segmentBtn, !includeShipping && styles.segmentBtnActive]}
                onPress={() => setIncludeShipping(false)}
              >
                <Text style={[styles.segmentText, !includeShipping && styles.segmentTextActive]}>별도 부담</Text>
              </TouchableOpacity>
            </View>
          </View>
          {!includeShipping && (
            <>
              <Text style={styles.inputLabel}>추가 배송비 (원)</Text>
              <TextInput
                style={styles.inputBox}
                value={shippingFeeText}
                onChangeText={setShippingFeeText}
                keyboardType="number-pad"
                placeholder="예: 3000"
              />
            </>
          )}
          <TouchableOpacity
            style={styles.modalPrimaryBtn}
            disabled={loading}
            onPress={() =>
              onSubmit({
                agreedPrice: Math.max(100, parseInt(priceText || '0', 10) || 10000),
                includeShipping,
                shippingFee: includeShipping ? 0 : Math.max(0, parseInt(shippingFeeText || '0', 10) || 0),
              })
            }
          >
            {loading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.modalPrimaryBtnText}>안전결제 요청서 보내기</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

export function ShipmentRegisterModal({
  visible,
  onClose,
  onSubmit,
  loading,
}: {
  visible: boolean;
  onClose: () => void;
  onSubmit: (payload: { courierCode: string; courierName: string; trackingNumber: string }) => void;
  loading: boolean;
}) {
  const [courierCode, setCourierCode] = useState('CJ');
  const [trackingNumber, setTrackingNumber] = useState('');

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalSheet}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>택배 송장 등록</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color="#64748B" />
            </TouchableOpacity>
          </View>
          <Text style={styles.inputLabel}>택배사 선택</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            {COURIER_OPTIONS.map((c) => {
              const active = courierCode === c.code;
              return (
                <TouchableOpacity
                  key={c.code}
                  style={[styles.courierChip, active && styles.courierChipActive]}
                  onPress={() => setCourierCode(c.code)}
                >
                  <Text style={[styles.courierChipText, active && styles.courierChipTextActive]}>{c.name}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          <Text style={styles.inputLabel}>운송장 번호</Text>
          <TextInput
            style={styles.inputBox}
            value={trackingNumber}
            onChangeText={setTrackingNumber}
            keyboardType="number-pad"
            placeholder="숫자만 입력해 주세요 (예: 651234567890)"
          />
          <TouchableOpacity
            style={styles.modalPrimaryBtn}
            disabled={loading || trackingNumber.trim().length < 6}
            onPress={() => {
              const found = COURIER_OPTIONS.find((c) => c.code === courierCode);
              onSubmit({
                courierCode,
                courierName: found?.name || courierCode,
                trackingNumber: trackingNumber.trim(),
              });
            }}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.modalPrimaryBtnText}>송장 등록 및 발송 알림 보내기</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

export function TradeReviewModal({
  visible,
  onClose,
  onSubmit,
  loading,
}: {
  visible: boolean;
  onClose: () => void;
  onSubmit: (payload: { rating: number; tags: string[]; comment: string }) => void;
  loading: boolean;
}) {
  const [rating, setRating] = useState(5);
  const [selectedTags, setSelectedTags] = useState<string[]>(['응답이 빨라요']);
  const [comment, setComment] = useState('');

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalSheet}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>매너 거래후기 남기기</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color="#64748B" />
            </TouchableOpacity>
          </View>
          <Text style={styles.inputLabel}>거래 만족도 별점</Text>
          <View style={styles.ratingSelectRow}>
            {[1, 2, 3, 4, 5].map((s) => (
              <TouchableOpacity key={s} onPress={() => setRating(s)} style={{ padding: 4 }}>
                <Ionicons name={s <= rating ? 'star' : 'star-outline'} size={30} color="#F59E0B" />
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.inputLabel}>칭찬 태그 선택</Text>
          <View style={styles.tagWrap}>
            {PRAISE_TAGS.map((t) => {
              const active = selectedTags.includes(t);
              return (
                <TouchableOpacity
                  key={t}
                  style={[styles.praiseChip, active && styles.praiseChipActive]}
                  onPress={() => toggleTag(t)}
                >
                  <Text style={[styles.praiseChipText, active && styles.praiseChipTextActive]}>{t}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={styles.inputLabel}>한줄 거래 후기 (선택)</Text>
          <TextInput
            style={styles.inputBox}
            value={comment}
            onChangeText={setComment}
            placeholder="친절하고 깔끔한 거래 감사합니다."
            maxLength={120}
          />
          <TouchableOpacity
            style={styles.modalPrimaryBtn}
            disabled={loading}
            onPress={() => onSubmit({ rating, tags: selectedTags, comment: comment.trim() })}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.modalPrimaryBtnText}>거래후기 등록하기</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 248,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHeaderTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
  },
  cardBody: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    gap: 6,
  },
  productName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
    marginBottom: 2,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  mutedLabel: {
    fontSize: 12,
    color: '#64748B',
  },
  amountValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  detailValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  divider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 2,
  },
  totalLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  totalValue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FF3B6B',
  },
  descText: {
    fontSize: 12,
    lineHeight: 18,
    color: '#475569',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FF3B6B',
    borderRadius: 10,
    paddingVertical: 10,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingVertical: 9,
  },
  outlineBtnText: {
    color: '#0F172A',
    fontSize: 12,
    fontWeight: '700',
  },
  doneBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    borderRadius: 8,
    paddingVertical: 7,
  },
  doneBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#059669',
  },
  btnStack: {
    gap: 6,
  },
  copyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  trackingNumText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ratingNumText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginLeft: 4,
  },
  tagWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  tagChip: {
    backgroundColor: '#FFF1F2',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  tagChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#FF3B6B',
  },
  reviewComment: {
    fontSize: 12,
    color: '#334155',
    marginTop: 4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 28,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSub: {
    fontSize: 13,
    color: '#64748B',
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
    marginTop: 6,
  },
  inputBox: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
    marginBottom: 10,
  },
  toggleRow: {
    marginBottom: 10,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  segmentBtnActive: {
    borderColor: '#FF3B6B',
    backgroundColor: '#FFF1F2',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  segmentTextActive: {
    color: '#FF3B6B',
  },
  courierChip: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginRight: 8,
    backgroundColor: '#FFFFFF',
  },
  courierChipActive: {
    borderColor: '#FF3B6B',
    backgroundColor: '#FFF1F2',
  },
  courierChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  courierChipTextActive: {
    color: '#FF3B6B',
  },
  ratingSelectRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  praiseChip: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#FFFFFF',
  },
  praiseChipActive: {
    borderColor: '#FF3B6B',
    backgroundColor: '#FFF1F2',
  },
  praiseChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  praiseChipTextActive: {
    color: '#FF3B6B',
  },
  modalPrimaryBtn: {
    backgroundColor: '#FF3B6B',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 12,
  },
  modalPrimaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
