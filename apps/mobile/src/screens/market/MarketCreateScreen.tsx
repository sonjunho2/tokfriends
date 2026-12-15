import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { tokens } from '../../theme/tokens';
import * as ImagePicker from 'expo-image-picker';
import apiClient from '../../api/client';
import { getMarketCategories } from '../../constants/categories';
import {
  createMarketProduct,
} from '../../services/marketService';

const SAMPLE_IMAGES = [
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&auto=format&fit=crop&q=80',
];

export default function MarketCreateScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('DIGITAL');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');
  const [locationName, setLocationName] = useState('전국 (택배/직거래)');
  const [images, setImages] = useState<string[]>([SAMPLE_IMAGES[0]]);
  const [allowLiveSale, setAllowLiveSale] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // 갤러리에서 사진 직접 선택
  const handlePickImages = async () => {
    if (images.length >= 10) {
      Alert.alert('알림', '사진은 최대 10장까지 등록할 수 있습니다.');
      return;
    }
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('권한 필요', '갤러리에서 사진을 선택하기 위해 사진 접근 권한을 허용해 주세요.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: 10 - images.length,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const pickedUris = result.assets.map((a) => a.uri);
        if (images.length === 1 && images[0] === SAMPLE_IMAGES[0]) {
          setImages(pickedUris.slice(0, 10));
        } else {
          setImages((prev) => [...prev, ...pickedUris].slice(0, 10));
        }
      }
    } catch (err) {
      console.warn('Image picker error', err);
      handleAddSampleImage();
    }
  };

  const handleAddSampleImage = () => {
    if (images.length >= 10) {
      Alert.alert('알림', '사진은 최대 10장까지 등록할 수 있습니다.');
      return;
    }
    const nextImg = SAMPLE_IMAGES[images.length % SAMPLE_IMAGES.length];
    setImages([...images, nextImg]);
  };

  const handleRemoveImage = (index: number) => {
    if (images.length === 1) {
      Alert.alert('알림', '최소 1장의 사진이 필요합니다.');
      return;
    }
    setImages(images.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (!title.trim()) {
      Alert.alert('입력 오류', '상품명을 입력해주세요.');
      return;
    }
    const numPrice = parseInt(price.replace(/[^0-9]/g, ''), 10);
    if (!numPrice || numPrice <= 0) {
      Alert.alert('입력 오류', '올바른 판매 가격을 입력해주세요.');
      return;
    }
    if (!description.trim()) {
      Alert.alert('입력 오류', '상품 설명을 입력해주세요.');
      return;
    }

    setSubmitting(true);
    try {
      // 갤러리 로컬 사진(file://, content://)이 있을 경우 서버 미디어 저장소로 선제 업로드
      const uploadedImages: string[] = [];
      for (const imgUri of images) {
        if (imgUri && (imgUri.startsWith('file:') || imgUri.startsWith('content:'))) {
          try {
            const upRes = await (apiClient as any).uploadChatMedia({ uri: imgUri });
            if (upRes?.url && (upRes.url.startsWith('http://') || upRes.url.startsWith('https://'))) {
              uploadedImages.push(upRes.url);
            }
          } catch (upErr) {
            console.warn('[MarketCreate] Media upload failed, skipping local uri:', upErr);
          }
        } else if (imgUri && (imgUri.startsWith('http://') || imgUri.startsWith('https://'))) {
          uploadedImages.push(imgUri);
        }
      }

      const finalImages = uploadedImages.length > 0 ? uploadedImages : [SAMPLE_IMAGES[0]];

      await createMarketProduct({
        type: 'C2C_USED',
        title: title.trim(),
        description: description.trim(),
        category,
        price: numPrice,
        images: finalImages,
        status: 'ACTIVE',
        locationName: locationName.trim() || '전국 (택배/직거래)',
        distanceKm: 0.5,
        allowLiveSale,
        seller: {
          id: 'my-user-id',
          nickname: '나 (판매자)',
          avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
          trustScore: 99.0,
        },
      });

      Alert.alert(
        '중고물품 등록 완료',
        allowLiveSale
          ? '상품이 등록되었습니다!\n지금 바로 라이브 방송을 켜서 시청자들에게 이 상품을 소개·판매하시겠습니까?'
          : '상품이 성공적으로 등록되었습니다.',
        [
          ...(allowLiveSale
            ? [
                {
                  text: '🎙️ 지금 방송 켜기',
                  onPress: () => {
                    navigation.replace('Live');
                  },
                },
              ]
            : []),
          {
            text: '마켓 목록 보기',
            onPress: () => navigation.goBack(),
          },
        ]
      );
    } catch (err) {
      Alert.alert('오류', '물품 등록에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* 1. 상단 56px 헤더 (뒤로가기 버튼 탑재) */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.closeBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={24} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>중고 물품 등록</Text>
        <TouchableOpacity
          style={styles.submitTopBtn}
          onPress={handleSubmit}
          activeOpacity={0.8}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#FF3B6B" />
          ) : (
            <Text style={styles.submitTopText}>완료</Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* 2. 사진 등록 슬롯 */}
        <Text style={[styles.sectionLabel, { marginTop: 0 }]}>사진 등록 ({images.length}/10)</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.imagesRow}>
          <TouchableOpacity
            style={styles.addPhotoBox}
            onPress={handlePickImages}
            activeOpacity={0.8}
          >
            <Ionicons name="camera-outline" size={24} color="#64748B" />
            <Text style={styles.addPhotoText}>내 사진 추가</Text>
          </TouchableOpacity>

          {images.map((img, idx) => (
            <View key={idx} style={styles.photoThumbBox}>
              <Image source={{ uri: img }} style={styles.photoThumb as any} />
              {idx === 0 && (
                <View style={styles.primaryBadge}>
                  <Text style={styles.primaryBadgeText}>대표</Text>
                </View>
              )}
              <TouchableOpacity
                style={styles.removePhotoBtn}
                onPress={() => handleRemoveImage(idx)}
                activeOpacity={0.8}
              >
                <Ionicons name="close" size={14} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>

        {/* 3. 상품 제목 */}
        <Text style={styles.sectionLabel}>상품명</Text>
        <TextInput
          style={styles.textInput}
          placeholder="상품명을 입력하세요"
          placeholderTextColor="#94A3B8"
          value={title}
          onChangeText={setTitle}
        />

        {/* 4. 카테고리 선택 */}
        <Text style={styles.sectionLabel}>카테고리</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
          {getMarketCategories('USED')
            .filter((c) => c.id !== 'ALL')
            .map((c) => {
            const isSelected = category === c.id;
            return (
              <TouchableOpacity
                key={c.id}
                style={[styles.categoryPill, isSelected && styles.categoryPillActive]}
                onPress={() => setCategory(c.id)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.categoryPillText,
                    isSelected && styles.categoryPillTextActive,
                  ]}
                >
                  {c.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* 5. 판매 가격 (원 표기) */}
        <Text style={styles.sectionLabel}>판매 가격 (원)</Text>
        <View style={styles.priceInputBox}>
          <TextInput
            style={styles.priceInput}
            placeholder="0"
            placeholderTextColor="#94A3B8"
            keyboardType="numeric"
            value={price}
            onChangeText={(txt) => setPrice(txt.replace(/[^0-9]/g, ''))}
          />
          <Text style={styles.priceUnitLabel}>원</Text>
        </View>
        <Text style={styles.policyNotice}>
          💡 모꼬 정책: <Text style={{ fontWeight: '800' }}>에스크로 100% 안전결제</Text>로 구매 확정 시까지 대금이 안전하게 보호됩니다.
        </Text>

        {/* 6. 거래 희망 지역 */}
        <Text style={styles.sectionLabel}>거래 희망 지역</Text>
        <TextInput
          style={styles.textInput}
          placeholder="예: 서울 강남구 역삼동 또는 전국 (택배 가능)"
          placeholderTextColor="#94A3B8"
          value={locationName}
          onChangeText={setLocationName}
        />

        {/* 7. 상세 설명 */}
        <Text style={styles.sectionLabel}>상품 설명</Text>
        <TextInput
          style={[styles.textInput, styles.multilineInput]}
          placeholder="상품 상태, 실사용 기간, 하자 유무, 직거래/택배 희망 여부 등 자세한 정보를 작성해주세요. 사기 예방을 위해 에스크로 안심결제를 권장합니다."
          placeholderTextColor="#94A3B8"
          multiline
          numberOfLines={6}
          textAlignVertical="top"
          value={description}
          onChangeText={setDescription}
        />

        {/* 7-1. 라이브 방송 중 판매 연동 옵션 */}
        <TouchableOpacity
          style={[styles.liveOptionBox, allowLiveSale && styles.liveOptionBoxActive]}
          activeOpacity={0.8}
          onPress={() => setAllowLiveSale(!allowLiveSale)}
        >
          <View style={styles.liveOptionLeft}>
            <View style={[styles.liveIconCircle, allowLiveSale && styles.liveIconCircleActive]}>
              <Ionicons name="radio" size={18} color={allowLiveSale ? '#FFFFFF' : '#FF3B6B'} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={styles.liveOptionTitle}>라이브 방송 판매 연동</Text>
                <View style={styles.liveBadge}>
                  <Text style={styles.liveBadgeText}>ON-AIR 핀</Text>
                </View>
              </View>
              <Text style={styles.liveOptionSub}>
                내가 라이브 방송을 켤 때 이 물품을 화면 핀(PIN)으로 즉시 소개·판매합니다.
              </Text>
            </View>
          </View>
          <Ionicons
            name={allowLiveSale ? 'checkbox' : 'square-outline'}
            size={22}
            color={allowLiveSale ? '#FF3B6B' : '#94A3B8'}
          />
        </TouchableOpacity>

        {/* 8. 하단 등록 버튼 */}
        <TouchableOpacity
          style={styles.submitBottomBtn}
          onPress={handleSubmit}
          activeOpacity={0.85}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.submitBottomText}>
              중고물품 안전결제 등록하기
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  closeBtn: {
    padding: 6,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  submitTopBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  submitTopText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FF3B6B',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 60,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 8,
    marginTop: 14,
  },
  imagesRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  addPhotoBox: {
    width: 76,
    height: 76,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    marginRight: 10,
  },
  addPhotoText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 4,
  },
  photoThumbBox: {
    width: 76,
    height: 76,
    borderRadius: 14,
    marginRight: 10,
    position: 'relative',
    overflow: 'hidden',
  },
  photoThumb: {
    width: '100%',
    height: '100%',
  },
  primaryBadge: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    paddingVertical: 2,
    alignItems: 'center',
  },
  primaryBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
  },
  removePhotoBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textInput: {
    height: 46,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 14,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  multilineInput: {
    height: 120,
    paddingTop: 12,
    paddingBottom: 12,
  },
  categoryScroll: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  categoryPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    marginRight: 8,
  },
  categoryPillActive: {
    backgroundColor: '#0F172A',
  },
  categoryPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  categoryPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  priceInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: '#F8FAFC',
    height: 46,
  },
  priceInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  priceUnitLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FF3B6B',
  },
  policyNotice: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 6,
  },
  b2cFieldsBox: {
    marginTop: 10,
    padding: 12,
    backgroundColor: '#FFF7ED',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FFEDD5',
  },
  liveOptionBox: {
    marginTop: 18,
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#FFF1F2',
    borderWidth: 1.5,
    borderColor: '#FFE4E6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  liveOptionBoxActive: {
    borderColor: '#FF3B6B',
    backgroundColor: '#FFF5F7',
  },
  liveOptionLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginRight: 10,
  },
  liveIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFE4E6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveIconCircleActive: {
    backgroundColor: '#FF3B6B',
  },
  liveOptionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  liveBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    backgroundColor: '#FF3B6B',
  },
  liveBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  liveOptionSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
    lineHeight: 15,
  },
  submitBottomBtn: {
    height: 50,
    borderRadius: 14,
    backgroundColor: '#FF3B6B',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 32,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  submitBottomText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
