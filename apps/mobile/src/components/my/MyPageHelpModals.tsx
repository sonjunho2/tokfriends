import React from 'react';
import { ActivityIndicator, Modal, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { tokens } from '../../theme/tokens';

interface MyPageHelpModalsProps {
  styles: any;
  user: any;
  safetyModalVisible: boolean;
  setSafetyModalVisible: (visible: boolean) => void;
  termsModalVisible: boolean;
  setTermsModalVisible: (visible: boolean) => void;
  faqsList: any[];
  expandedFaqId: string | null;
  setExpandedFaqId: (id: string | null) => void;
  inquiryModalVisible: boolean;
  setInquiryModalVisible: (visible: boolean) => void;
  inquiryCategory: string;
  setInquiryCategory: (category: string) => void;
  inquiryContact: string;
  setInquiryContact: (contact: string) => void;
  inquiryMessage: string;
  setInquiryMessage: (msg: string) => void;
  submittingInquiry: boolean;
  handleSubmitInquiry: () => void;
}

export function MyPageHelpModals({
  styles,
  user,
  safetyModalVisible,
  setSafetyModalVisible,
  termsModalVisible,
  setTermsModalVisible,
  faqsList,
  expandedFaqId,
  setExpandedFaqId,
  inquiryModalVisible,
  setInquiryModalVisible,
  inquiryCategory,
  setInquiryCategory,
  inquiryContact,
  setInquiryContact,
  inquiryMessage,
  setInquiryMessage,
  submittingInquiry,
  handleSubmitInquiry,
}: MyPageHelpModalsProps) {
  return (
    <>
      {/* 모달 3: AI 안심 케어 센터 안내 */}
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

      {/* 모달 4: 고객센터 & 약관 (관리자 FAQ 큐레이션 연동) */}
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

      {/* 모달 5: 1:1 고객 문의 작성 모달 */}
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

              <Text style={[styles.inputGroupLabel, { marginTop: 12 }]}>연락처 또는 이메일</Text>
              <TextInput
                style={styles.inquiryInput}
                placeholder="답변 받을 휴대폰 번호 또는 이메일"
                placeholderTextColor={tokens.colors.textTertiary}
                value={inquiryContact}
                onChangeText={setInquiryContact}
              />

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
    </>
  );
}
