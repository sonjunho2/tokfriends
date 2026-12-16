import React from 'react';
import { Alert, Modal, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface MyPageOrderSupportModalsProps {
  styles: any;
  trackingOrder: any;
  setTrackingOrder: (order: any) => void;
  reviewOrder: any;
  setReviewOrder: (order: any) => void;
  reviewRating: number;
  setReviewRating: (rating: number) => void;
  reviewComment: string;
  setReviewComment: (comment: string) => void;
  csClaimOrder: any;
  setCsClaimOrder: (order: any) => void;
  csClaimReason: string;
  setCsClaimReason: (reason: string) => void;
  csClaimText: string;
  setCsClaimText: (text: string) => void;
  setMyOrdersList: React.Dispatch<React.SetStateAction<any[]>>;
}

export function MyPageOrderSupportModals({
  styles,
  trackingOrder,
  setTrackingOrder,
  reviewOrder,
  setReviewOrder,
  reviewRating,
  setReviewRating,
  reviewComment,
  setReviewComment,
  csClaimOrder,
  setCsClaimOrder,
  csClaimReason,
  setCsClaimReason,
  csClaimText,
  setCsClaimText,
  setMyOrdersList,
}: MyPageOrderSupportModalsProps) {
  return (
    <>
      {/* Phase 2 모바일: 실시간 배송조회 팝업 모달 */}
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

      {/* Phase 2 모바일: 구매후기 & 리뷰 작성 모달 */}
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

      {/* Phase 2 모바일: 반품/교환 CS 클레임 모달 */}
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
    </>
  );
}
