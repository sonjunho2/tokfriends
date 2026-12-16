import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  Image,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Dimensions,
  Share,
  Modal,
  TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { tokens } from '../../theme/tokens';
import { useAuth } from '../../context/AuthContext';
import { http } from '../../api/http';
import {
  MarketProduct,
  NormalProduct,
  fetchMarketProductById,
  fetchNormalProductById,
  resolveMobileImageUrl,
  toggleProductLike,
} from '../../services/marketService';
import PgPaymentBottomSheet from '../../components/live/PgPaymentBottomSheet';

function extractDetailHtmlImages(html?: string | null): string[] {
  if (!html) return [];
  const urls: string[] = [];
  const regex = /<img[^>]+src=["']([^"']+)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    if (match[1]) urls.push(resolveMobileImageUrl(match[1]));
  }
  return urls;
}

function stripHtmlTags(html?: string | null): string {
  if (!html) return '';
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

const { width } = Dimensions.get('window');

export default function ProductDetailScreen({ route, navigation }: any) {
  const insets = useSafeAreaInsets();
  const { user: authUser } = useAuth();
  const { productId, isNormalProduct: paramIsNormal, normalProduct: paramNormal } = route.params || {};

  const isStreamerUser = Boolean(
    authUser &&
      (['CREATOR', 'STREAMER', 'HOST', 'ADMIN', 'SUPER_ADMIN'].includes(
        String((authUser as any)?.role || '').toUpperCase()
      ) ||
        Boolean((authUser as any)?.creatorInfo) ||
        Boolean((authUser as any)?.isStreamer))
  );

  const [product, setProduct] = useState<MarketProduct | null>(null);
  const [normalProduct, setNormalProduct] = useState<NormalProduct | null>(paramNormal || null);
  const [isNormal, setIsNormal] = useState<boolean>(
    Boolean(paramIsNormal || (productId && String(productId).startsWith('np-')))
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [isLiked, setIsLiked] = useState<boolean>(false);
  const [activeImageIndex, setActiveImageIndex] = useState<number>(0);
  const [showPgBottomSheet, setShowPgBottomSheet] = useState<boolean>(false);
  const [partySuccessInfo, setPartySuccessInfo] = useState<{
    orderNumber: string;
    title: string;
  } | null>(null);
  const [cartCount, setCartCount] = useState<number>(0);
  const [cartModalVisible, setCartModalVisible] = useState<boolean>(false);
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [sellerTradeReviews, setSellerTradeReviews] = useState<{
    reviewCount: number;
    avgMannerRating: number;
    mannerBadges: Array<{ label: string; count: number }>;
  } | null>(null);

  useEffect(() => {
    const sellerId = product?.seller?.id;
    if (!sellerId) return;
    let mounted = true;
    http
      .get(`/chats/users/${encodeURIComponent(sellerId)}/trade-reviews`)
      .then((res: any) => {
        const data = res?.data ?? res;
        if (mounted && data) {
          setSellerTradeReviews({
            reviewCount: Number(data.reviewCount || 0),
            avgMannerRating: Number(data.avgMannerRating || 5.0),
            mannerBadges: Array.isArray(data.mannerBadges) ? data.mannerBadges : [],
          });
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [product?.seller?.id]);
  const [optionSheetVisible, setOptionSheetVisible] = useState<boolean>(false);
  const [selectedOption, setSelectedOption] = useState<any>(null);

  // 스트리머 제휴 상태 및 신청 모달
  const [affiliateStatus, setAffiliateStatus] = useState<'NONE' | 'PENDING' | 'COUNTER_OFFERED' | 'ACCEPTED' | 'REJECTED'>('NONE');
  const [affiliateAgreedRate, setAffiliateAgreedRate] = useState<number | null>(null);
  const [affiliateModalVisible, setAffiliateModalVisible] = useState<boolean>(false);
  const [affiliateRateInput, setAffiliateRateInput] = useState<string>('10');
  const [affiliateNoteInput, setAffiliateNoteInput] = useState<string>('');
  const [affiliateSubmitting, setAffiliateSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (!isStreamerUser || !productId) return;
    let mounted = true;
    http
      .get(`/affiliate/proposals/product/${productId}/my-status`, {
        params: { streamerId: (authUser as any)?.id },
      })
      .then((res: any) => {
        if (!mounted) return;
        const d = res?.data;
        if (d?.status) setAffiliateStatus(d.status);
        if (d?.agreedCommissionRate !== null && d?.agreedCommissionRate !== undefined) {
          setAffiliateAgreedRate(Number(d.agreedCommissionRate));
        }
        if (d?.defaultCommissionRate) {
          setAffiliateRateInput(String(d.defaultCommissionRate));
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [isStreamerUser, productId, authUser]);

  const handleSubmitAffiliateProposal = async () => {
    if (!productId) return;
    const rate = Math.max(0, Math.min(60, Number(affiliateRateInput) || 10));
    setAffiliateSubmitting(true);
    try {
      const res: any = await http.post('/affiliate/proposals', {
        productId,
        streamerId: (authUser as any)?.id,
        initiator: 'STREAMER',
        proposedCommissionRate: rate,
        note: affiliateNoteInput.trim() || '라이브 방송 제휴 판매를 신청합니다.',
      });
      const data = res?.data?.data || res?.data;
      const nextStatus = data?.status || (res?.data?.instantAccepted ? 'ACCEPTED' : 'PENDING');
      setAffiliateStatus(nextStatus);
      if (nextStatus === 'ACCEPTED') {
        setAffiliateAgreedRate(Number(data?.agreedCommissionRate ?? rate));
      }
      setAffiliateModalVisible(false);
      Alert.alert(
        nextStatus === 'ACCEPTED' ? '제휴 등록 완료' : '라이브 제휴 신청 완료',
        nextStatus === 'ACCEPTED'
          ? `커미션 ${rate}%로 내 제휴 상품함에 즉시 등록되었습니다.`
          : `희망 커미션 ${rate}%로 제휴 제안을 보냈습니다.`
      );
    } catch (e: any) {
      Alert.alert('신청 실패', e?.message || '제휴 신청 중 오류가 발생했습니다.');
    } finally {
      setAffiliateSubmitting(false);
    }
  };

  const renderStreamerAffiliateBanner = (targetPrice: number, targetName: string) => {
    if (!isStreamerUser) return null;
    const isNegotiating = affiliateStatus === 'PENDING' || affiliateStatus === 'COUNTER_OFFERED';
    const isAccepted = affiliateStatus === 'ACCEPTED';
    const btnLabel = isAccepted
      ? `내 제휴 상품 (확정 ${affiliateAgreedRate ?? affiliateRateInput}%) · 방송 핀 설정`
      : isNegotiating
      ? '제휴 협상 중 · 상태 확인'
      : '라이브 제휴 신청';

    return (
      <View style={styles.affiliateCard}>
        <View style={styles.affiliateCardHeader}>
          <View style={styles.affiliateBadgeRow}>
            <Ionicons name="radio" size={14} color="#FF3B6B" />
            <Text style={styles.affiliateCardTitle}>스트리머 라이브 커머스 제휴</Text>
          </View>
          <Text style={styles.affiliateSubText}>판매가 ₩{targetPrice.toLocaleString()}</Text>
        </View>
        <TouchableOpacity
          style={[
            styles.affiliateActionBtn,
            isAccepted && styles.affiliateActionBtnAccepted,
            isNegotiating && styles.affiliateActionBtnPending,
          ]}
          onPress={() => {
            if (isAccepted) {
              Alert.alert(
                '방송 핀 설정 완료',
                `[${targetName}] 상품(커미션 ${affiliateAgreedRate ?? affiliateRateInput}%)을 다음 라이브 방송에서 바로 핀으로 고정할 수 있습니다.`
              );
              return;
            }
            setAffiliateModalVisible(true);
          }}
        >
          <Ionicons
            name={isAccepted ? 'checkmark-circle' : isNegotiating ? 'time-outline' : 'pricetag-outline'}
            size={16}
            color="#FFFFFF"
          />
          <Text style={styles.affiliateActionBtnText}>{btnLabel}</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderAffiliateApplyModal = (targetPrice: number, targetName: string) => {
    const rateNum = Math.max(0, Math.min(60, Number(affiliateRateInput) || 0));
    const estProfit = Math.round((targetPrice * rateNum) / 100);
    return (
      <Modal
        visible={affiliateModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAffiliateModalVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.55)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#0F172A' }}>라이브 커머스 제휴 신청</Text>
              <TouchableOpacity onPress={() => setAffiliateModalVisible(false)}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>

            <View style={{ padding: 12, borderRadius: 10, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0' }}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }} numberOfLines={1}>
                {targetName}
              </Text>
              <Text style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                판매가 ₩{targetPrice.toLocaleString()}
              </Text>
            </View>

            <View style={{ gap: 6 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155' }}>희망 커미션율 (%)</Text>
              <TextInput
                value={affiliateRateInput}
                onChangeText={setAffiliateRateInput}
                keyboardType="decimal-pad"
                placeholder="10"
                style={{
                  borderWidth: 1,
                  borderColor: '#CBD5E1',
                  borderRadius: 10,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  fontSize: 14,
                  fontWeight: '700',
                  color: '#0F172A',
                }}
              />
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#FF3B6B' }}>
                1개 판매당 예상 정산 수익: ₩{estProfit.toLocaleString()}
              </Text>
            </View>

            <View style={{ gap: 6 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155' }}>한 줄 제안 메시지 (선택)</Text>
              <TextInput
                value={affiliateNoteInput}
                onChangeText={setAffiliateNoteInput}
                placeholder="예: 오늘 밤 라이브 방송에서 집중 소개하고 싶습니다."
                style={{
                  borderWidth: 1,
                  borderColor: '#CBD5E1',
                  borderRadius: 10,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  fontSize: 13,
                  color: '#0F172A',
                }}
              />
            </View>

            <TouchableOpacity
              disabled={affiliateSubmitting}
              onPress={handleSubmitAffiliateProposal}
              style={{
                backgroundColor: '#FF3B6B',
                paddingVertical: 13,
                borderRadius: 12,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {affiliateSubmitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '800' }}>제휴 신청 발송</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    );
  };

  const loadCartCount = async () => {
    try {
      const stored = await AsyncStorage.getItem('@mocco_cart');
      if (stored) {
        const items = JSON.parse(stored);
        setCartItems(items);
        setCartCount(items.reduce((acc: number, cur: any) => acc + (cur.quantity || 1), 0));
      } else {
        setCartItems([]);
        setCartCount(0);
      }
    } catch (e) {
      console.warn('Failed to load @mocco_cart', e);
    }
  };

  useEffect(() => {
    loadCartCount();
  }, []);

  const handleAddToCart = async () => {
    try {
      const stored = await AsyncStorage.getItem('@mocco_cart');
      const items = stored ? JSON.parse(stored) : [];
      const targetId = isNormal ? normalProduct?.id : product?.id;
      const targetName = isNormal ? normalProduct?.name : ((product as any)?.name || (product as any)?.title);
      const basePrice = isNormal ? ((normalProduct as any)?.salePriceKrw || (normalProduct as any)?.salePrice || (normalProduct as any)?.priceKrw || (normalProduct as any)?.price) : product?.price;
      const extraPrice = Number(selectedOption?.extraPrice || 0);
      const targetPrice = Number(basePrice || 0) + extraPrice;
      const targetImg = isNormal ? (normalProduct?.images?.[0] || (normalProduct as any)?.thumbnailUrl) : (product?.images?.[0] || (product as any)?.imageUrl);
      const optLabel = selectedOption ? (selectedOption.value ? `${selectedOption.name || '옵션'}: ${selectedOption.value}` : (selectedOption.optionName || selectedOption.name)) : '';

      const idx = items.findIndex((i: any) => i.id === targetId && (i.selectedOptionName || '') === optLabel);
      if (idx > -1) {
        items[idx].quantity = (items[idx].quantity || 1) + 1;
      } else {
        items.push({
          id: targetId,
          name: optLabel ? `${targetName} (${optLabel})` : targetName,
          price: targetPrice,
          quantity: 1,
          image: targetImg,
          shippingFee: 3000,
          vendorOptionId: selectedOption?.vendorOptionId || selectedOption?.optionId || null,
          selectedOptionName: optLabel || null,
        });
      }

      await AsyncStorage.setItem('@mocco_cart', JSON.stringify(items));
      setCartItems(items);
      setCartCount(items.reduce((acc: number, cur: any) => acc + (cur.quantity || 1), 0));
      Alert.alert('🛒 장바구니 담기 완료', `${targetName} 1개가 장바구니에 담겼습니다.`, [
        { text: '계속 쇼핑' },
        { text: '장바구니 보기', onPress: () => setCartModalVisible(true) },
      ]);
    } catch (e) {
      console.warn('Failed to add to cart', e);
    }
  };

  const updateCartQuantity = async (id: string, delta: number) => {
    const updated = cartItems
      .map((item) => {
        if (item.id === id) {
          const newQty = (item.quantity || 1) + delta;
          return newQty > 0 ? { ...item, quantity: newQty } : null;
        }
        return item;
      })
      .filter(Boolean);
    setCartItems(updated);
    setCartCount(updated.reduce((acc: number, cur: any) => acc + (cur.quantity || 1), 0));
    await AsyncStorage.setItem('@mocco_cart', JSON.stringify(updated));
  };

  const removeCartItem = async (id: string) => {
    const updated = cartItems.filter((item) => item.id !== id);
    setCartItems(updated);
    setCartCount(updated.reduce((acc: number, cur: any) => acc + (cur.quantity || 1), 0));
    await AsyncStorage.setItem('@mocco_cart', JSON.stringify(updated));
    Alert.alert('알림', '상품이 장바구니에서 삭제되었습니다.');
  };

  // 추천/좋아요(하트) 토글 핸들러
  const handleToggleLike = () => {
    const nextLiked = !isLiked;
    setIsLiked(nextLiked);
    if (product) {
      setProduct({
        ...product,
        likesCount: Math.max(0, (product.likesCount || 0) + (nextLiked ? 1 : -1)),
        isLiked: nextLiked,
      });
    }
    const pId = productId || (isNormal ? normalProduct?.id : product?.id);
    if (pId) {
      toggleProductLike(pId).catch(() => {});
    }
    Alert.alert(
      nextLiked ? '❤️ 관심 상품 등록' : '관심 상품 해제',
      nextLiked
        ? '관심 상품(추천)에 등록되었습니다.'
        : '관심 상품(추천)에서 해제되었습니다.'
    );
  };

  // SNS 공유하기 (React Native Share.share)
  const handleShareProduct = async () => {
    try {
      const pId = productId || (isNormal ? normalProduct?.id : product?.id);
      const name = isNormal ? normalProduct?.name : ((product as any)?.name || (product as any)?.title);
      const shareUrl = `https://mocco.app/share/market/${pId}`;
      let discountRate = 0;
      if (isNormal && normalProduct) {
        const orig = normalProduct.priceKrw || 0;
        const sale = normalProduct.salePriceKrw || normalProduct.priceKrw || 0;
        if (orig > sale) {
          discountRate = Math.round(((orig - sale) / orig) * 100);
        }
      } else if (product && product.originalPrice && product.originalPrice > product.price) {
        discountRate = Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100);
      }

      const discountMsg = discountRate > 0 ? ` - ${discountRate}% 특가 할인!` : '';
      const message = `[모꼬] ${name || '특가 상품'}${discountMsg} 지금 확인해보세요.\n${shareUrl}`;

      await Share.share({
        title: `[모꼬] ${name || '상품 안내'}`,
        message,
        url: shareUrl,
      });
    } catch (err: any) {
      console.warn('Share error:', err?.message);
    }
  };

  useEffect(() => {
    async function load() {
      if (!productId) return;
      try {
        if (isNormal) {
          if (!normalProduct) {
            const np = await fetchNormalProductById(productId);
            if (np) {
              setNormalProduct(np);
            }
          }
        } else {
          const item = await fetchMarketProductById(productId);
          if (item) {
            setProduct(item);
            setIsLiked(Boolean(item.isLiked));
          } else {
            // C2C에서 못 찾으면 B2C 일반 상품에서 탐색
            const np = await fetchNormalProductById(productId);
            if (np) {
              setNormalProduct(np);
              setIsNormal(true);
            }
          }
        }
      } catch (err) {
        console.warn('[ProductDetailScreen] load error:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [productId, isNormal]);

  if (loading || (!product && !normalProduct)) {
    return (
      <View style={[styles.centerContainer, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={tokens.colors.primary} />
        <Text style={styles.loadingText}>상품 정보를 불러오는 중...</Text>
      </View>
    );
  }

  // B2C 일반 상품 뷰 렌더링
  if (isNormal && normalProduct) {
    const images = normalProduct.images?.length > 0
      ? normalProduct.images
      : ['https://images.unsplash.com/photo-1544025162-d76694265947?w=600'];
    const originalPrice = normalProduct.priceKrw;
    const finalPrice = normalProduct.salePriceKrw || normalProduct.priceKrw;
    const discountRate =
      originalPrice && originalPrice > finalPrice
        ? Math.round(((originalPrice - finalPrice) / originalPrice) * 100)
        : 0;
    const isOutOfStock = normalProduct.stock <= 0 || normalProduct.status === 'OUT_OF_STOCK';
    const merchantInfo = normalProduct.merchant || {
      businessName: normalProduct.merchantName || '제주푸드 본사 직영',
      representative: '고성훈',
      businessNumber: '616-81-99201',
      onlineOrderNumber: '2025-제주오라-0112',
    };

    // PgPaymentBottomSheet 호환 객체
    const convertedMarketProduct: MarketProduct = {
      id: normalProduct.id,
      type: 'B2C_GROUP',
      title: normalProduct.name,
      description: normalProduct.description,
      category: normalProduct.category,
      price: finalPrice,
      originalPrice: originalPrice,
      images: images,
      status: isOutOfStock ? 'COMPLETED' : 'ACTIVE',
      locationName: '전국 무료배송',
      distanceKm: 0,
      seller: {
        id: normalProduct.merchantId || 'merchant-seller',
        nickname: merchantInfo.businessName,
        avatarUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=200',
        trustScore: 99.5,
      },
      likesCount: 38,
      chatsCount: 5,
      createdAt: normalProduct.createdAt || '방금 전',
    };

    const isGroupDeal = (normalProduct as any).type === 'B2C_GROUP' || Boolean((normalProduct as any).targetQuantity);

    return (
      <View style={styles.container}>
        {/* 상단 플로팅 헤더 */}
        <View style={[styles.floatingHeader, { top: insets.top }]}>
          <TouchableOpacity
            style={styles.headerCircleBtn}
            onPress={() => navigation.goBack()}
            activeOpacity={0.8}
          >
            <Ionicons name="arrow-back" size={20} color="#0F172A" />
          </TouchableOpacity>
          <View style={styles.headerRightActions}>
            {/* 🛒 장바구니 카트 버튼 (일반 마켓 상품일 때만 노출: 공구는 장바구니 없음) */}
            {!isGroupDeal && (
              <TouchableOpacity
                style={styles.headerCircleBtn}
                activeOpacity={0.8}
                onPress={() => {
                  loadCartCount();
                  setCartModalVisible(true);
                }}
              >
                <Ionicons name="cart-outline" size={20} color="#0F172A" />
                {cartCount > 0 && (
                  <View style={styles.headerCartBadge}>
                    <Text style={styles.headerCartBadgeText}>{cartCount}</Text>
                  </View>
                )}
              </TouchableOpacity>
            )}

            <TouchableOpacity style={styles.headerCircleBtn} activeOpacity={0.8} onPress={handleShareProduct}>
              <Ionicons name="share-social-outline" size={20} color="#0F172A" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.headerCircleBtn} activeOpacity={0.8}>
              <Ionicons name="ellipsis-vertical" size={20} color="#0F172A" />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 120 }}
        >
          {/* 1. 상품 이미지 슬라이더 */}
          <View style={styles.carouselWrapper}>
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onScroll={(e) => {
                const x = e.nativeEvent.contentOffset.x;
                setActiveImageIndex(Math.round(x / width));
              }}
              scrollEventThrottle={16}
            >
              {images.map((img, idx) => (
                <Image key={idx} source={{ uri: img }} style={styles.carouselImage} resizeMode="cover" />
              ))}
            </ScrollView>
            {images.length > 1 && (
              <View style={styles.pageIndicator}>
                <Text style={styles.pageIndicatorText}>
                  {activeImageIndex + 1} / {images.length}
                </Text>
              </View>
            )}
          </View>

          {/* 2. 입점사 정보 카드 (상호, 대표자, 사업자번호 등) */}
          <View style={styles.merchantSection}>
            <View style={styles.merchantHeaderRow}>
              <View style={styles.merchantBadgeBox}>
                <Ionicons name="shield-checkmark" size={13} color="#4F46E5" />
                <Text style={styles.merchantBadgeText}>공식인증 입점사</Text>
              </View>
              <Text style={styles.merchantTrustScore}>신뢰도 99.5%</Text>
            </View>

            <Text style={styles.merchantTitle}>{merchantInfo.businessName}</Text>

            <View style={styles.merchantDetailsGrid}>
              <View style={styles.merchantDetailRow}>
                <Text style={styles.merchantDetailKey}>대표자</Text>
                <Text style={styles.merchantDetailVal}>{merchantInfo.representative || '대표'}</Text>
              </View>
              <View style={styles.merchantDetailRow}>
                <Text style={styles.merchantDetailKey}>사업자등록번호</Text>
                <Text style={styles.merchantDetailVal}>{merchantInfo.businessNumber || '미등록'}</Text>
              </View>
              {merchantInfo.onlineOrderNumber ? (
                <View style={styles.merchantDetailRow}>
                  <Text style={styles.merchantDetailKey}>통신판매업신고</Text>
                  <Text style={styles.merchantDetailVal}>{merchantInfo.onlineOrderNumber}</Text>
                </View>
              ) : null}
            </View>
          </View>

          <View style={styles.divider} />

          {/* 3. 상품 상세 본문 */}
          <View style={styles.contentSection}>
            <View style={styles.categoryBadgeRow}>
              <Text style={styles.categoryText}>{normalProduct.category}</Text>
              <Text style={styles.dotSeparator}>·</Text>
              <Text style={styles.timeText}>{normalProduct.createdAt || '최근 등록'}</Text>
            </View>

            <Text style={styles.productTitle}>{normalProduct.name}</Text>

            {renderStreamerAffiliateBanner(
              Number(normalProduct.salePriceKrw || normalProduct.priceKrw || 0),
              normalProduct.name
            )}

            {/* 가격 정보 */}
            <View style={styles.b2cPriceContainer}>
              {discountRate > 0 && (
                <View style={styles.discountRow}>
                  <Text style={styles.discountBigText}>{discountRate}% OFF</Text>
                  <Text style={styles.originalBigPriceText}>
                    {originalPrice.toLocaleString()}원
                  </Text>
                </View>
              )}
              <View style={styles.finalPriceRow}>
                <Text style={styles.finalPriceText}>
                  {finalPrice.toLocaleString()}원
                </Text>
                <Text style={styles.finalPriceSubText}>(에스크로 안전결제)</Text>
              </View>
            </View>

            {/* 배송비 및 재고 안내 카드 */}
            <View style={styles.shippingNoticeBox}>
              <View style={styles.shippingNoticeRow}>
                <Ionicons name="cube-outline" size={18} color="#059669" />
                <View style={styles.shippingNoticeTextCol}>
                  <Text style={styles.shippingNoticeTitle}>
                    {normalProduct.shippingFee === 0
                      ? '전국 무료배송 (제주/도서산간 3,000원 추가)'
                      : `배송비: ${normalProduct.shippingFee?.toLocaleString()}원`}
                  </Text>
                  <Text style={styles.shippingNoticeSub}>
                    오후 2시 이전 결제 완료 시 오늘 출발 · 안심포장 배송
                  </Text>
                </View>
              </View>
              <View style={styles.stockStatusRow}>
                <Text style={styles.stockStatusLabel}>재고 상태</Text>
                <Text style={[styles.stockStatusVal, isOutOfStock && styles.stockStatusOutOfStock]}>
                  {isOutOfStock ? '일시품절' : `구매가능 (잔여 ${normalProduct.stock}개)`}
                </Text>
              </View>
            </View>

            {/* 상품 옵션 선택 안내 (옵션 존재 시) */}
            {Array.isArray((normalProduct as any).options) && (normalProduct as any).options.length > 0 && (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setOptionSheetVisible(true)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: 12,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: '#E2E8F0',
                  backgroundColor: '#F8FAFC',
                  marginBottom: 14,
                }}
              >
                <View>
                  <Text style={{ fontSize: 11, color: '#64748B', fontWeight: '600' }}>상품 옵션 선택</Text>
                  <Text style={{ fontSize: 13, color: '#0F172A', fontWeight: '700', marginTop: 2 }}>
                    {selectedOption
                      ? `${selectedOption.value || selectedOption.optionName || selectedOption.name}${selectedOption.extraPrice > 0 ? ` (+${Number(selectedOption.extraPrice).toLocaleString()}원)` : ''}`
                      : `옵션을 선택해 주세요 (${(normalProduct as any).options.length}종)`}
                  </Text>
                </View>
                <Ionicons name="chevron-down" size={18} color="#475569" />
              </TouchableOpacity>
            )}

            {/* 상품 설명 */}
            <Text style={styles.descriptionText}>{normalProduct.description}</Text>

            {/* detailHtml 이미지/텍스트 경량 렌더링 */}
            {Boolean((normalProduct as any).detailHtml) && (
              <View style={styles.detailImagesContainer}>
                {extractDetailHtmlImages((normalProduct as any).detailHtml).map((hImg, idx) => (
                  <Image
                    key={`html-img-${idx}`}
                    source={{ uri: hImg }}
                    style={{ width: width - 36, height: (width - 36) * 0.9, borderRadius: 12, backgroundColor: '#F1F5F9' }}
                    resizeMode="contain"
                  />
                ))}
                {Boolean(stripHtmlTags((normalProduct as any).detailHtml)) && (
                  <Text style={[styles.descriptionText, { marginTop: 8 }]}>
                    {stripHtmlTags((normalProduct as any).detailHtml)}
                  </Text>
                )}
              </View>
            )}

            {/* 상세페이지 디자인/통 이미지 갤러리 */}
            {(normalProduct as any).detailImages && (normalProduct as any).detailImages.length > 0 && (
              <View style={styles.detailImagesContainer}>
                {(normalProduct as any).detailImages.map((dImg: string, idx: number) => (
                  <Image
                    key={idx}
                    source={{ uri: dImg }}
                    style={styles.detailImageItem}
                    resizeMode="contain"
                  />
                ))}
              </View>
            )}

            {/* 4. 에스크로 안전결제 보증 카드 */}
            <View style={styles.escrowGuaranteeCard}>
              <View style={styles.escrowGuaranteeIconBox}>
                <Ionicons name="shield-checkmark" size={24} color="#10B981" />
              </View>
              <View style={styles.escrowGuaranteeTextBox}>
                <Text style={styles.escrowGuaranteeTitle}>토스페이먼츠 PG 에스크로 100% 안전결제</Text>
                <Text style={styles.escrowGuaranteeDesc}>
                  주문하신 상품을 정상 수령하고 [구매 확정]을 누르기 전까지 결제 대금이 플랫폼 금고에 안전하게 보관됩니다.
                </Text>
              </View>
            </View>
          </View>
        </ScrollView>

        {/* 5. 하단 고정 바: [장바구니 담기] + [바로구매] */}
        <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 14) }]}>
          <TouchableOpacity
            style={styles.likeBtn}
            onPress={handleToggleLike}
            activeOpacity={0.8}
          >
            <Ionicons
              name={isLiked ? 'heart' : 'heart-outline'}
              size={24}
              color={isLiked ? '#FF3B6B' : tokens.colors.textSecondary}
            />
          </TouchableOpacity>

          <View style={styles.bottomDivider} />

          <View style={styles.bottomPriceBox}>
            <Text style={styles.bottomPriceText}>
              {finalPrice.toLocaleString()}원
            </Text>
            <Text style={styles.bottomPriceSub}>(에스크로 안전결제)</Text>
          </View>

          <View style={styles.bottomBtnGroup}>
            {!isGroupDeal && (
              <TouchableOpacity
                style={styles.cartActionBtn}
                onPress={handleAddToCart}
                activeOpacity={0.8}
              >
                <Ionicons name="cart-outline" size={15} color="#4F46E5" />
                <Text style={styles.cartActionBtnText}>장바구니 담기</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.b2cBuyBtn, isOutOfStock && styles.b2cBuyBtnDisabled]}
              disabled={isOutOfStock}
              onPress={() => {
                const opts = (normalProduct as any).options;
                if (Array.isArray(opts) && opts.length > 0 && !selectedOption) {
                  setOptionSheetVisible(true);
                  return;
                }
                setShowPgBottomSheet(true);
              }}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={
                  isOutOfStock
                    ? ['#94A3B8', '#64748B']
                    : isGroupDeal
                    ? ['#FF3B6B', '#FF758C']
                    : ['#4F46E5', '#6366F1']
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.b2cBuyBtnGradient}
              >
                <Ionicons
                  name={isGroupDeal ? 'sparkles' : 'flash'}
                  size={15}
                  color="#FFFFFF"
                  style={{ marginRight: 3 }}
                />
                <Text style={styles.b2cBuyBtnText}>
                  {isOutOfStock ? '품절' : isGroupDeal ? '특가 공구 참여' : '바로구매'}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>

        
        {/* 장바구니 모달 다이얼로그 */}
        <Modal
          visible={cartModalVisible}
          transparent
          animationType="slide"
          onRequestClose={() => setCartModalVisible(false)}
        >
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
            <View style={{ backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '80%' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="cart" size={22} color="#4F46E5" />
                  <Text style={{ fontSize: 17, fontWeight: '800', color: '#0F172A' }}>내 장바구니 ({cartCount})</Text>
                </View>
                <TouchableOpacity onPress={() => setCartModalVisible(false)} hitSlop={10}>
                  <Ionicons name="close" size={22} color="#64748B" />
                </TouchableOpacity>
              </View>

              <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
                {cartItems.length === 0 ? (
                  <View style={{ paddingVertical: 40, alignItems: 'center' }}>
                    <Ionicons name="cart-outline" size={40} color="#94A3B8" />
                    <Text style={{ marginTop: 10, color: '#64748B', fontSize: 14, fontWeight: '700' }}>장바구니가 비어 있습니다.</Text>
                  </View>
                ) : (
                  cartItems.map((item) => (
                    <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}>
                      <Image source={{ uri: item.image }} style={{ width: 56, height: 56, borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0' }} />
                      <View style={{ flex: 1, marginHorizontal: 12 }}>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }} numberOfLines={2}>{item.name}</Text>
                        <Text style={{ fontSize: 13, fontWeight: '800', color: '#4F46E5', marginTop: 2 }}>{((item.price || 0) * (item.quantity || 1)).toLocaleString()}원</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
                          <TouchableOpacity onPress={() => updateCartQuantity(item.id, -1)} style={{ width: 24, height: 24, borderRadius: 6, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' }}>
                            <Ionicons name="remove" size={14} color="#475569" />
                          </TouchableOpacity>
                          <Text style={{ marginHorizontal: 10, fontSize: 12, fontWeight: '800' }}>{item.quantity || 1}</Text>
                          <TouchableOpacity onPress={() => updateCartQuantity(item.id, 1)} style={{ width: 24, height: 24, borderRadius: 6, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' }}>
                            <Ionicons name="add" size={14} color="#475569" />
                          </TouchableOpacity>
                        </View>
                      </View>
                      <TouchableOpacity onPress={() => removeCartItem(item.id)} hitSlop={8}>
                        <Ionicons name="trash-outline" size={18} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  ))
                )}
              </ScrollView>

              {cartItems.length > 0 && (
                <View style={{ marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#E2E8F0' }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: '#0F172A' }}>총 결제금액 (배송비 포함)</Text>
                    <Text style={{ fontSize: 16, fontWeight: '900', color: '#4F46E5' }}>
                      {(cartItems.reduce((acc, i) => acc + (i.price || 0) * (i.quantity || 1), 0) + 3000).toLocaleString()}원
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={{ backgroundColor: '#4F46E5', borderRadius: 14, paddingVertical: 14, alignItems: 'center' }}
                    onPress={() => {
                      setCartModalVisible(false);
                      Alert.alert('🛡️ 안전결제 주문', `장바구니 총 ${cartCount}건의 상품을 결제합니다.`);
                    }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '800' }}>총 {cartCount}건 안전결제 주문하기</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        </Modal>

        {/* 옵션 선택 바텀시트 모달 */}
        <Modal
          visible={optionSheetVisible}
          transparent
          animationType="slide"
          onRequestClose={() => setOptionSheetVisible(false)}
        >
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}>
            <View style={{ backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '65%' }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: '#0F172A' }}>옵션 선택</Text>
                <TouchableOpacity onPress={() => setOptionSheetVisible(false)}>
                  <Ionicons name="close" size={22} color="#64748B" />
                </TouchableOpacity>
              </View>
              <ScrollView>
                {((normalProduct as any).options || []).map((opt: any, idx: number) => {
                  const label = opt.value ? `${opt.name || '옵션'}: ${opt.value}` : (opt.optionName || opt.name || `옵션 ${idx + 1}`);
                  const isSelected = selectedOption === opt;
                  return (
                    <TouchableOpacity
                      key={idx}
                      onPress={() => {
                        setSelectedOption(opt);
                        setOptionSheetVisible(false);
                      }}
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: 14,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: isSelected ? '#4F46E5' : '#E2E8F0',
                        backgroundColor: isSelected ? '#EEF2FF' : '#FFFFFF',
                        marginBottom: 8,
                      }}
                    >
                      <Text style={{ fontSize: 14, fontWeight: '600', color: '#0F172A' }}>{label}</Text>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: '#4F46E5' }}>
                        {Number(opt.extraPrice || 0) > 0 ? `+${Number(opt.extraPrice).toLocaleString()}원` : '추가금 없음'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* PG 에스크로 결제 바텀시트 */}
        <PgPaymentBottomSheet
          visible={showPgBottomSheet}
          product={convertedMarketProduct}
          selectedOptionName={
            selectedOption
              ? selectedOption.value
                ? `${selectedOption.name || '옵션'}: ${selectedOption.value}`
                : selectedOption.optionName || selectedOption.name
              : undefined
          }
          vendorOptionId={selectedOption?.vendorOptionId || selectedOption?.optionId || null}
          optionExtraPrice={Number(selectedOption?.extraPrice || 0)}
          onClose={() => setShowPgBottomSheet(false)}
          onSuccess={(orderId, orderNumber) => {
            setShowPgBottomSheet(false);
            const isPartyDeal =
              Number((normalProduct as any)?.inviteRequiredCount ?? 0) > 0 ||
              Number((normalProduct as any)?.effectivePrice ?? (normalProduct as any)?.priceKrw ?? 999999) <= 100;
            if (isPartyDeal) {
              setPartySuccessInfo({
                orderNumber,
                title: (normalProduct as any)?.name || '100원 팀원 공구',
              });
              return;
            }
            Alert.alert(
              '안전결제(에스크로) 승인 완료',
              `주문번호: ${orderNumber}\n\n입점사에서 확인 후 신속하게 발송을 시작합니다. 배송 현황은 마이페이지에서 확인하실 수 있습니다.`,
              [
                {
                  text: '확인',
                  onPress: () => navigation.goBack(),
                },
              ]
            );
          }}
        />
        {renderAffiliateApplyModal(
          Number((normalProduct as any)?.salePriceKrw || (normalProduct as any)?.priceKrw || 0),
          (normalProduct as any)?.name || '상품'
        )}
      </View>
    );
  }

  // C2C 중고 & 기존 B2C 공구 뷰
  if (!product) return null;
  const isB2C = product.type === 'B2C_GROUP';
  const progressPercent =
    isB2C && product.targetQuantity
      ? Math.min(100, Math.round(((product.currentQuantity || 0) / product.targetQuantity) * 100))
      : 0;

  return (
    <View style={styles.container}>
      {/* 1. 상단 플로팅 헤더 (뒤로가기 / 공유 / 옵션) */}
      <View style={[styles.floatingHeader, { top: insets.top }]}>
        <TouchableOpacity
          style={styles.headerCircleBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.8}
        >
          <Ionicons name="arrow-back" size={20} color="#0F172A" />
        </TouchableOpacity>
        <View style={styles.headerRightActions}>
          <TouchableOpacity style={styles.headerCircleBtn} activeOpacity={0.8} onPress={handleShareProduct}>
            <Ionicons name="share-social-outline" size={20} color="#0F172A" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerCircleBtn} activeOpacity={0.8}>
            <Ionicons name="ellipsis-vertical" size={20} color="#0F172A" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }}
      >
        {/* 2. 사진 캐러셀 슬라이더 */}
        <View style={styles.carouselWrapper}>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={(e) => {
              const x = e.nativeEvent.contentOffset.x;
              setActiveImageIndex(Math.round(x / width));
            }}
            scrollEventThrottle={16}
          >
            {product.images.map((img, idx) => (
              <Image key={idx} source={{ uri: img }} style={styles.carouselImage} resizeMode="cover" />
            ))}
          </ScrollView>
          {product.images.length > 1 && (
            <View style={styles.pageIndicator}>
              <Text style={styles.pageIndicatorText}>
                {activeImageIndex + 1} / {product.images.length}
              </Text>
            </View>
          )}
        </View>

        {/* 3. 판매자 프로필 정보 (매너온도 / 신뢰지수) */}
        <View style={styles.sellerSection}>
          <TouchableOpacity
            style={styles.sellerLeft}
            activeOpacity={0.85}
            onPress={() => {
              navigation.navigate('ProfileDetail', {
                profile: {
                  id: product.seller.id,
                  targetUserId: product.seller.id,
                  name: product.seller.nickname,
                  nickname: product.seller.nickname,
                  avatar: product.seller.avatarUrl,
                  avatarUrl: product.seller.avatarUrl,
                  avatarUri: product.seller.avatarUrl,
                  location: product.locationName,
                  headline: `${product.locationName} 이웃 회원`,
                  age: 26,
                  gender: '여',
                },
              });
            }}
          >
            <Image source={{ uri: product.seller.avatarUrl }} style={styles.sellerAvatar} />
            <View style={styles.sellerNameBox}>
              <View style={styles.sellerBadgeRow}>
                <Text style={styles.sellerNickname}>{product.seller.nickname}</Text>
                {isB2C && (
                  <View style={styles.verifiedStoreBadge}>
                    <Text style={styles.verifiedStoreText}>입점인증</Text>
                  </View>
                )}
              </View>
              <Text style={styles.sellerLocation}>
                {product.locationName} · {product.distanceKm > 0 ? `${product.distanceKm}km 이내` : '로컬 인증'}
              </Text>
            </View>
          </TouchableOpacity>

          <View style={styles.trustScoreBox}>
            <View style={styles.trustScoreRow}>
              <Text style={styles.trustScoreValue}>{product.seller.trustScore}°C</Text>
              <Ionicons name="happy" size={18} color="#FF3B6B" />
            </View>
            <View style={styles.trustScoreBarBg}>
              <View
                style={[
                  styles.trustScoreBarFill,
                  { width: `${Math.min(100, product.seller.trustScore)}%` },
                ]}
              />
            </View>
            <Text style={styles.trustScoreLabel}>매너신뢰온도</Text>
          </View>
        </View>

        {sellerTradeReviews && (
          <View
            style={{
              marginHorizontal: 16,
              marginBottom: 12,
              backgroundColor: '#F8FAFC',
              borderWidth: 1,
              borderColor: '#E2E8F0',
              borderRadius: 12,
              padding: 12,
              gap: 8,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="star" size={14} color="#F59E0B" />
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>
                  거래후기 {sellerTradeReviews.reviewCount}건 · 매너 평점 {sellerTradeReviews.avgMannerRating.toFixed(1)}
                </Text>
              </View>
              <Text style={{ fontSize: 11, fontWeight: '600', color: '#64748B' }}>에스크로 인증</Text>
            </View>
            {sellerTradeReviews.mannerBadges.length > 0 && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {sellerTradeReviews.mannerBadges.map((b, i) => (
                  <View
                    key={i}
                    style={{
                      backgroundColor: '#FFF1F2',
                      borderRadius: 999,
                      paddingHorizontal: 9,
                      paddingVertical: 4,
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '600', color: '#FF3B6B' }}>
                      {b.label} ({b.count})
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        <View style={styles.divider} />

        {/* 4. 상품 상세 본문 */}
        <View style={styles.contentSection}>
          <View style={styles.categoryBadgeRow}>
            <Text style={styles.categoryText}>{product.category}</Text>
            <Text style={styles.dotSeparator}>·</Text>
            <Text style={styles.timeText}>{product.createdAt}</Text>
          </View>

          <Text style={styles.productTitle}>{product.title}</Text>

          {isB2C && renderStreamerAffiliateBanner(Number(product.price || 0), product.title)}

          {/* B2C 공구 달성률 프로그레스 카드 */}
          {isB2C && (
            <View style={styles.groupDealCard}>
              <View style={styles.groupDealHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Ionicons name="flame" size={15} color="#EF4444" />
                  <Text style={styles.groupDealTitle}>마감임박 공동구매</Text>
                </View>
                <Text style={styles.groupDealTimer}>마감 카운트다운</Text>
              </View>
              <View style={styles.groupDealProgressBarBg}>
                <View style={[styles.groupDealProgressBarFill, { width: `${progressPercent}%` }]} />
              </View>
              <View style={styles.groupDealFooter}>
                <Text style={styles.groupDealPercentText}>{progressPercent}% 달성</Text>
                <Text style={styles.groupDealCountText}>
                  목표 {product.targetQuantity}명 중 {product.currentQuantity}명 참여 완료
                </Text>
              </View>

              {(Number((product as any).inviteRequiredCount ?? 0) > 0 || product.price <= 100) && (
                <View style={styles.partyBox}>
                  <Text style={styles.partyTitle}>3인 파티 특가 (친구 2명 초대 시 발송 시작)</Text>
                  <View style={styles.partySlotsRow}>
                    <View style={[styles.partySlot, styles.partySlotFilled]}>
                      <Ionicons name="checkmark-circle" size={16} color="#FF3B6B" />
                      <Text style={styles.partySlotFilledText}>나 (결제완료)</Text>
                    </View>
                    <View style={styles.partySlot}>
                      <Ionicons name="person-add-outline" size={16} color="#94A3B8" />
                      <Text style={styles.partySlotEmptyText}>빈 슬롯 1</Text>
                    </View>
                    <View style={styles.partySlot}>
                      <Ionicons name="person-add-outline" size={16} color="#94A3B8" />
                      <Text style={styles.partySlotEmptyText}>빈 슬롯 2</Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    style={styles.partyShareBtn}
                    onPress={() => void handleShareProduct()}
                  >
                    <Ionicons name="share-social-outline" size={15} color="#FFFFFF" />
                    <Text style={styles.partyShareBtnText}>친구 초대 링크 공유하기</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          <Text style={styles.descriptionText}>{product.description}</Text>

          {/* 상세페이지 디자인/통 이미지 갤러리 */}
          {(product as any).detailImages && (product as any).detailImages.length > 0 && (
            <View style={styles.detailImagesContainer}>
              {(product as any).detailImages.map((dImg: string, idx: number) => (
                <Image
                  key={idx}
                  source={{ uri: dImg }}
                  style={styles.detailImageItem}
                  resizeMode="contain"
                />
              ))}
            </View>
          )}

          {/* 5. 에스크로 안전결제 보증 카드 */}
          <View style={styles.escrowGuaranteeCard}>
            <View style={styles.escrowGuaranteeIconBox}>
              <Ionicons name="shield-checkmark" size={24} color="#10B981" />
            </View>
            <View style={styles.escrowGuaranteeTextBox}>
              <Text style={styles.escrowGuaranteeTitle}>모꼬 에스크로 100% 안전거래</Text>
              <Text style={styles.escrowGuaranteeDesc}>
                구매자가 물품을 정상 수령하고 [구매 확정]을 누르기 전까지 결제 대금이 플랫폼 금고에 안전하게 보관됩니다.
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* 6. 하단 고정 액션 바 */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        <TouchableOpacity
          style={styles.likeBtn}
          onPress={handleToggleLike}
          activeOpacity={0.8}
        >
          <Ionicons
            name={isLiked ? 'heart' : 'heart-outline'}
            size={24}
            color={isLiked ? '#FF3B6B' : tokens.colors.textSecondary}
          />
        </TouchableOpacity>

        <View style={styles.bottomDivider} />

        <View style={styles.bottomPriceBox}>
          <Text style={styles.bottomPriceText}>
            {product.price.toLocaleString()}원
          </Text>
          <Text style={styles.bottomPriceSub}>(에스크로 안전거래)</Text>
        </View>

        <View style={styles.bottomBtnGroup}>
          {product.seller?.id && (authUser as any)?.id && product.seller.id === (authUser as any).id ? (
            <TouchableOpacity
              style={[styles.buyBtn, { flex: 1 }]}
              onPress={() => (navigation as any).navigate('MarketCreate', { editProduct: product })}
              activeOpacity={0.85}
            >
              <Ionicons name="settings-outline" size={16} color="#FFFFFF" />
              <Text style={styles.buyBtnText}>내 판매 상품 관리</Text>
            </TouchableOpacity>
          ) : (
            <>
              <TouchableOpacity
                style={styles.chatBtn}
                onPress={() => {
                  navigation.navigate('ChatRoom', {
                    peerId: product.seller.id,
                    peerName: product.seller.nickname,
                    marketOrder: {
                      productId: product.id,
                      sellerId: product.seller.id,
                      title: product.title,
                      price: product.price,
                      productImage: product.thumbnailUrl || product.images?.[0] || null,
                    },
                  });
                }}
                activeOpacity={0.8}
              >
                <Ionicons name="chatbubble-outline" size={16} color="#0F172A" />
                <Text style={styles.chatBtnText}>거래톡</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.buyBtn}
                onPress={() => setShowPgBottomSheet(true)}
                activeOpacity={0.85}
              >
                <Ionicons name="shield-checkmark" size={16} color="#FFFFFF" />
                <Text style={styles.buyBtnText}>안전구매</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>

      {/* PG 에스크로 결제 바텀시트 */}
      <PgPaymentBottomSheet
        visible={showPgBottomSheet}
        product={product}
        onClose={() => setShowPgBottomSheet(false)}
        onSuccess={(orderId, orderNumber) => {
          setShowPgBottomSheet(false);
          const isPartyDeal =
            Number((product as any)?.inviteRequiredCount ?? 0) > 0 ||
            Number(product?.price ?? 999999) <= 100;
          if (isPartyDeal) {
            setPartySuccessInfo({
              orderNumber,
              title: product.title,
            });
            return;
          }
          Alert.alert(
            '안전결제(에스크로) 완료',
            `주문번호: ${orderNumber}\n대금이 안전하게 예치되었습니다. 물품 수령 후 [구매 확정]을 진행해주세요.`,
            [
              {
                text: '거래 톡으로 이동',
                onPress: () => {
                  navigation.navigate('ChatRoom', {
                    peerId: product.seller.id,
                    peerName: product.seller.nickname,
                    marketOrder: {
                      productId: product.id,
                      orderNumber,
                      title: product.title,
                      price: product.price,
                      escrowStatus: 'PAID_ESCROW',
                    },
                  });
                },
              },
              { text: '확인' },
            ]
          );
        }}
      />

      {/* 100원 3인 파티 결제 직후 자동 친구 초대 모달 */}
      <Modal
        visible={Boolean(partySuccessInfo)}
        transparent
        animationType="fade"
        onRequestClose={() => setPartySuccessInfo(null)}
      >
        <View style={styles.partyModalOverlay}>
          <View style={styles.partyModalCard}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="people" size={18} color="#FF3B6B" />
                <Text style={{ fontSize: 16, fontWeight: '800', color: '#0F172A' }}>
                  내 3인 파티 보드 오픈
                </Text>
              </View>
              <TouchableOpacity onPress={() => setPartySuccessInfo(null)}>
                <Ionicons name="close" size={22} color="#475569" />
              </TouchableOpacity>
            </View>
            <Text style={{ fontSize: 12, color: '#475569', lineHeight: 18 }}>
              {partySuccessInfo?.title} 결제가 완료되었습니다. 친구 2명이 초대 링크로 가입 후 본인인증(CI)을 완료하면 즉시 발송이 시작됩니다.
            </Text>
            <View style={styles.partySlotsRow}>
              <View style={[styles.partySlot, styles.partySlotFilled]}>
                <Ionicons name="checkmark-circle" size={16} color="#FF3B6B" />
                <Text style={styles.partySlotFilledText}>나 (결제완료)</Text>
              </View>
              <View style={styles.partySlot}>
                <Ionicons name="person-add-outline" size={16} color="#94A3B8" />
                <Text style={styles.partySlotEmptyText}>빈 슬롯 1</Text>
              </View>
              <View style={styles.partySlot}>
                <Ionicons name="person-add-outline" size={16} color="#94A3B8" />
                <Text style={styles.partySlotEmptyText}>빈 슬롯 2</Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.partyShareBtn}
              onPress={() => {
                void Share.share({
                  message: `[모꼬 100원 팀원 공구] ${partySuccessInfo?.title} 파티에 참여해주세요! 주문번호 [${partySuccessInfo?.orderNumber}]`,
                }).catch(() => {});
              }}
            >
              <Ionicons name="share-social-outline" size={16} color="#FFFFFF" />
              <Text style={styles.partyShareBtnText}>친구 초대 링크 즉시 공유하기</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      {renderAffiliateApplyModal(Number(product?.price || 0), product?.title || '상품')}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },
  floatingHeader: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  headerCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  carouselWrapper: {
    width,
    height: width,
    position: 'relative',
    backgroundColor: '#F8FAFC',
  },
  carouselImage: {
    width,
    height: width,
  },
  pageIndicator: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  pageIndicatorText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },

  // 입점사 정보 카드
  merchantSection: {
    padding: 16,
    backgroundColor: '#F8FAFC',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  merchantHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  merchantBadgeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  merchantBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#4F46E5',
  },
  merchantTrustScore: {
    fontSize: 12,
    fontWeight: '700',
    color: '#059669',
  },
  merchantTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 8,
  },
  merchantDetailsGrid: {
    gap: 4,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  merchantDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  merchantDetailKey: {
    fontSize: 11,
    color: '#64748B',
  },
  merchantDetailVal: {
    fontSize: 11,
    color: '#334155',
    fontWeight: '600',
  },

  // C2C 판매자 섹션
  sellerSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  sellerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  sellerAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: 12,
  },
  sellerNameBox: {
    flex: 1,
  },
  sellerBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sellerNickname: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  verifiedStoreBadge: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  verifiedStoreText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#4F46E5',
  },
  sellerLocation: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  trustScoreBox: {
    alignItems: 'flex-end',
  },
  trustScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  trustScoreValue: {
    fontSize: 15,
    fontWeight: '900',
    color: '#FF3B6B',
  },
  trustScoreBarBg: {
    width: 60,
    height: 4,
    backgroundColor: '#F1F5F9',
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 4,
    marginBottom: 2,
  },
  trustScoreBarFill: {
    height: '100%',
    backgroundColor: '#FF3B6B',
  },
  trustScoreLabel: {
    fontSize: 10,
    color: '#94A3B8',
  },

  divider: {
    height: 8,
    backgroundColor: '#F8FAFC',
  },

  // 본문 상세
  contentSection: {
    padding: 18,
  },
  categoryBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  dotSeparator: {
    marginHorizontal: 6,
    color: '#CBD5E1',
  },
  timeText: {
    fontSize: 12,
    color: '#94A3B8',
  },
  productTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
    lineHeight: 24,
    marginBottom: 12,
  },

  // B2C 가격 컨테이너
  b2cPriceContainer: {
    backgroundColor: '#FFF1F2',
    padding: 14,
    borderRadius: 12,
    marginBottom: 14,
  },
  discountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  discountBigText: {
    fontSize: 18,
    fontWeight: '900',
    color: '#E11D48',
  },
  originalBigPriceText: {
    fontSize: 13,
    color: '#94A3B8',
    textDecorationLine: 'line-through',
  },
  finalPriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  finalPriceText: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0F172A',
  },
  finalPriceUnit: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FF3B6B',
  },
  finalPriceSubText: {
    fontSize: 11,
    color: '#64748B',
  },

  // 배송 및 재고 안내
  shippingNoticeBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  shippingNoticeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  shippingNoticeTextCol: {
    flex: 1,
  },
  shippingNoticeTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },
  shippingNoticeSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  stockStatusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  stockStatusLabel: {
    fontSize: 12,
    color: '#64748B',
  },
  stockStatusVal: {
    fontSize: 12,
    fontWeight: '700',
    color: '#059669',
  },
  stockStatusOutOfStock: {
    color: '#EF4444',
  },

  // 공구 카드
  groupDealCard: {
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FFEDD5',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
  },
  partyBox: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#FED7AA',
    gap: 10,
  },
  partyTitle: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  partySlotsRow: { flexDirection: 'row', gap: 8 },
  partySlot: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  partySlotFilled: { borderColor: '#FF3B6B', backgroundColor: '#FFEBF0' },
  partySlotFilledText: { fontSize: 11, fontWeight: '700', color: '#FF3B6B' },
  partySlotEmptyText: { fontSize: 11, fontWeight: '600', color: '#64748B' },
  partyShareBtn: {
    backgroundColor: '#FF3B6B',
    borderRadius: 10,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  partyShareBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  partyModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  partyModalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 20,
    gap: 14,
  },
  groupDealHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  groupDealTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#C2410C',
  },
  groupDealTimer: {
    fontSize: 11,
    fontWeight: '700',
    color: '#EA580C',
  },
  groupDealProgressBarBg: {
    height: 6,
    backgroundColor: '#FFEDD5',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 6,
  },
  groupDealProgressBarFill: {
    height: '100%',
    backgroundColor: '#EA580C',
  },
  groupDealFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  groupDealPercentText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#EA580C',
  },
  groupDealCountText: {
    fontSize: 11,
    color: '#9A3412',
  },

  descriptionText: {
    fontSize: 14,
    color: '#334155',
    lineHeight: 22,
    marginBottom: 20,
  },
  detailImagesContainer: {
    marginTop: 4,
    marginBottom: 16,
    gap: 12,
  },
  detailImageItem: {
    width: '100%',
    height: 360,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
  },

  escrowGuaranteeCard: {
    flexDirection: 'row',
    backgroundColor: '#ECFDF5',
    borderRadius: 12,
    padding: 14,
    gap: 12,
    alignItems: 'center',
  },
  escrowGuaranteeIconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#D1FAE5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  escrowGuaranteeTextBox: {
    flex: 1,
  },
  escrowGuaranteeTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#065F46',
    marginBottom: 2,
  },
  escrowGuaranteeDesc: {
    fontSize: 11,
    color: '#047857',
    lineHeight: 16,
  },

  // 하단 고정 바
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 8,
  },
  likeBtn: {
    padding: 8,
  },
  bottomDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 10,
  },
  bottomPriceBox: {
    flex: 1,
  },
  bottomPriceText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
  },
  bottomCurrencyUnit: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FF3B6B',
  },
  bottomPriceSub: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 1,
  },
  bottomBtnGroup: {
    flexDirection: 'row',
    gap: 8,
  },
  chatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 10,
  },
  chatBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  buyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FF3B6B',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 10,
  },
  buyBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  cartActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },
  cartActionBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4F46E5',
  },
  b2cBuyBtn: {
    borderRadius: 10,
    overflow: 'hidden',
  },
  b2cBuyBtnDisabled: {
    opacity: 0.6,
  },
  b2cBuyBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  b2cBuyBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  headerCartBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#FF3B6B',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  headerCartBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },
  bottomCartBtn: {
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  affiliateCard: {
    marginTop: 12,
    marginBottom: 8,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    backgroundColor: '#F8FAFC',
    gap: 10,
  },
  affiliateCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  affiliateBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  affiliateCardTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  affiliateSubText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  affiliateActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FF3B6B',
    paddingVertical: 11,
    borderRadius: 10,
  },
  affiliateActionBtnPending: {
    backgroundColor: '#4F46E5',
  },
  affiliateActionBtnAccepted: {
    backgroundColor: '#059669',
  },
  affiliateActionBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
