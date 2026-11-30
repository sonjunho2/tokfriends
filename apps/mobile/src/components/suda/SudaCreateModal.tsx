import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Keyboard,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { tokens } from '../../theme/tokens';
import { createSudaPost } from '../../services/sudaService';
import { useAuth } from '../../context/AuthContext';

interface SudaCreateModalProps {
  visible: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export default function SudaCreateModal({
  visible,
  onClose,
  onCreated,
}: SudaCreateModalProps) {
  const { user } = useAuth() as any;
  const [title, setTitle] = useState('');
  const [entryFee, setEntryFee] = useState<number>(300);
  const [submitting, setSubmitting] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        setKeyboardHeight(e.endCoordinates.height);
      }
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        setKeyboardHeight(0);
      }
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (visible && user?.chatEntryFee !== undefined) {
      setEntryFee(Number(user.chatEntryFee) || 0);
    }
  }, [visible, user?.chatEntryFee]);

  const FEE_OPTIONS = [
    { label: '✨ 무료', value: 0 },
    { label: '💰 50 꿀떡', value: 50 },
    { label: '💰 100 꿀떡', value: 100 },
    { label: '💰 300 꿀떡', value: 300 },
    { label: '💰 500 꿀떡', value: 500 },
  ];

  const handleSubmit = async () => {
    Keyboard.dismiss();
    if (!title.trim()) {
      Alert.alert('알림', '방 제목을 입력해주세요.');
      return;
    }
    setSubmitting(true);
    try {
      const myNickname = user?.nickname || user?.displayName || (user as any)?.name || '테스트01';
      const myId = user?.id || (user as any)?.activityAccountId || 'u-tester-01';
      const myAvatar = user?.avatarUrl || (user as any)?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200';
      await createSudaPost(title.trim(), title.trim(), entryFee, '역삼1동', {
        id: myId,
        nickname: myNickname,
        avatarUrl: myAvatar,
      });
      setTitle('');
      onCreated();
      onClose();
    } catch (err) {
      Alert.alert('오류', '방 만들기에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={() => {
            Keyboard.dismiss();
            onClose();
          }}
        />
        <View
          style={[
            styles.sheetCard,
            Platform.OS === 'android' && keyboardHeight > 0
              ? { marginBottom: keyboardHeight }
              : null,
          ]}
        >
          <ScrollView
            bounces={false}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
          <View style={styles.headerRow}>
            <View style={styles.badgeRow}>
              <Ionicons name="chatbubbles" size={18} color="#FF3B6B" />
              <Text style={styles.sheetTitle}>방 만들기</Text>
              <View style={styles.townBadge}>
                <Text style={styles.townBadgeText}>역삼1동</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color="#64748B" />
            </TouchableOpacity>
          </View>

          {/* 방 제목 단일 인풋 (웹과 동일한 1줄 제목 입력) */}
          <TextInput
            style={[styles.textInput, { minHeight: 48, maxHeight: 56, marginBottom: 14, fontWeight: '700' }]}
            placeholder="방 제목을 입력해주세요 (예: 오늘 퇴근 후 강남역 맥주 한잔 🍺)"
            placeholderTextColor="#94A3B8"
            maxLength={60}
            value={title}
            onChangeText={setTitle}
            autoFocus
          />

          {/* 입장 비용 직접 입력 & 퀵 선택 */}
          <View style={{ marginBottom: 14 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#475569' }}>
                💰 1:1 대화방 입장 비용
              </Text>
              <Text style={{ fontSize: 10, color: '#94A3B8' }}>
                0원 입력 시 무료 입장
              </Text>
            </View>

            {/* 직접 입력 인풋 박스 */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: '#F8FAFC',
                borderWidth: 1,
                borderColor: '#E2E8F0',
                borderRadius: 12,
                paddingHorizontal: 12,
                height: 44,
                marginBottom: 8,
              }}
            >
              <TextInput
                style={{
                  flex: 1,
                  fontSize: 14,
                  fontWeight: '800',
                  color: '#0F172A',
                  paddingVertical: 0,
                }}
                keyboardType="numeric"
                placeholder="입장 비용 직접 입력 (예: 500)"
                placeholderTextColor="#94A3B8"
                value={entryFee === 0 ? '' : String(entryFee)}
                onChangeText={(text) => {
                  const num = parseInt(text.replace(/[^0-9]/g, ''), 10);
                  setEntryFee(isNaN(num) ? 0 : num);
                }}
              />
              <Text style={{ fontSize: 13, fontWeight: '900', color: '#FF3B6B', marginLeft: 6 }}>
                ON
              </Text>
            </View>

            {/* 빠른 선택 칩 버튼 */}
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {FEE_OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  onPress={() => setEntryFee(opt.value)}
                  style={{
                    flex: 1,
                    paddingVertical: 6,
                    borderRadius: 8,
                    alignItems: 'center',
                    backgroundColor: entryFee === opt.value ? '#FFF0F3' : '#F1F5F9',
                    borderWidth: 1,
                    borderColor: entryFee === opt.value ? '#FF3B6B' : 'transparent',
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '800',
                      color: entryFee === opt.value ? '#E11D48' : '#64748B',
                    }}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.charCount}>{title.length} / 60자</Text>
            <TouchableOpacity
              style={[
                styles.submitBtn,
                !title.trim() && styles.submitBtnDisabled,
              ]}
              onPress={handleSubmit}
              disabled={!title.trim() || submitting}
              activeOpacity={0.85}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.submitBtnText}>방 만들기</Text>
              )}
            </TouchableOpacity>
          </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
  },
  backdrop: {
    flex: 1,
  },
  sheetCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    maxHeight: '85%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 10,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  townBadge: {
    backgroundColor: '#FFF0F3',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  townBadgeText: {
    color: '#FF3B6B',
    fontSize: 11,
    fontWeight: '800',
  },
  closeBtn: {
    padding: 4,
  },
  textInput: {
    height: 110,
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    fontSize: 14,
    color: '#0F172A',
    lineHeight: 20,
    textAlignVertical: 'top',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },
  charCount: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
  },
  submitBtn: {
    backgroundColor: '#FF3B6B',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
  },
  submitBtnDisabled: {
    backgroundColor: '#CBD5E1',
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
});
