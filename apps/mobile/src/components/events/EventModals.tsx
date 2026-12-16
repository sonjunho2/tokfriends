import React, { useEffect, useState } from 'react';
import {
  Alert,
  Animated,
  Image,
  Modal,
  SafeAreaView,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  createEventRaffleReview,
  getEventRaffleStatus,
  startEventPartyRound,
  type Party100ProductItem,
} from '../../services/adsService';

export function SafeProductImage({
  uri,
  style,
  fallbackStyle,
  iconSize = 22,
}: {
  uri?: string | null;
  style: any;
  fallbackStyle: any;
  iconSize?: number;
}) {
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    setBroken(false);
  }, [uri]);

  if (!uri || broken) {
    return (
      <View style={fallbackStyle}>
        <Ionicons name="cube-outline" size={iconSize} color="#94A3B8" />
      </View>
    );
  }
  return <Image source={{ uri }} style={style} resizeMode="cover" onError={() => setBroken(true)} />;
}

export function extractDetailParts(html?: string | null): { images: string[]; text: string } {
  if (!html) return { images: [], text: '' };
  const imgs: string[] = [];
  const imgRegex = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = imgRegex.exec(html)) !== null) {
    if (m[1]) imgs.push(m[1].startsWith('http://') ? `https://${m[1].slice(7)}` : m[1]);
  }
  const text = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .trim();
  return { images: imgs, text };
}

export interface PartyDetailModalState {
  campaignId: string;
  product: Party100ProductItem;
  specialPrice: number;
  requiredInvites: number;
  canStart: boolean;
  hasActiveRound: boolean;
}

export interface CapsuleAnimModalState {
  campaignId: string;
  phase: 'SHAKING' | 'OPENED';
  title: string;
  ticketGained: number;
  bonusHoney: number;
  myTickets: number;
  estimatedWinRatePct: number;
}

export interface RaffleReviewModalState {
  campaignId: string;
  rankLabel: string;
  prizeName: string;
  bonusHoney: number;
}

interface EventModalsProps {
  styles: any;
  partyDetailModal: PartyDetailModalState | null;
  setPartyDetailModal: (val: PartyDetailModalState | null) => void;
  detailImageIdx: number;
  setDetailImageIdx: (idx: number) => void;
  busyId: string | null;
  setBusyId: (id: string | null) => void;
  setPartyStatusMap: React.Dispatch<React.SetStateAction<Record<string, any>>>;
  capsuleAnimModal: CapsuleAnimModalState | null;
  setCapsuleAnimModal: (val: CapsuleAnimModalState | null) => void;
  confettiBurstAnim: Animated.Value;
  capsuleShakeAnim: Animated.Value;
  capsuleSplitAnim: Animated.Value;
  reviewModal: RaffleReviewModalState | null;
  setReviewModal: (val: RaffleReviewModalState | null) => void;
  reviewRating: number;
  setReviewRating: (rating: number) => void;
  reviewContent: string;
  setReviewContent: (content: string) => void;
  submittingReview: boolean;
  setSubmittingReview: (submitting: boolean) => void;
  setRaffleStatusMap: React.Dispatch<React.SetStateAction<Record<string, any>>>;
}

export function EventModals({
  styles,
  partyDetailModal,
  setPartyDetailModal,
  detailImageIdx,
  setDetailImageIdx,
  busyId,
  setBusyId,
  setPartyStatusMap,
  capsuleAnimModal,
  setCapsuleAnimModal,
  confettiBurstAnim,
  capsuleShakeAnim,
  capsuleSplitAnim,
  reviewModal,
  setReviewModal,
  reviewRating,
  setReviewRating,
  reviewContent,
  setReviewContent,
  submittingReview,
  setSubmittingReview,
  setRaffleStatusMap,
}: EventModalsProps) {
  return (
    <>
      {/* 100원 공구 전용 상품 상세 모달 */}
      <Modal
        visible={Boolean(partyDetailModal)}
        animationType="slide"
        onRequestClose={() => setPartyDetailModal(null)}
      >
        <SafeAreaView style={styles.detailModalSafe}>
          {partyDetailModal && (() => {
            const p = partyDetailModal.product;
            const allImages =
              p.images && p.images.length > 0 ? p.images : p.thumbnailUrl ? [p.thumbnailUrl] : [];
            const activeUri = allImages[detailImageIdx] || p.thumbnailUrl || null;
            const discountPct =
              p.originalPrice > 0
                ? Math.max(1, Math.min(99, Math.round(((p.originalPrice - partyDetailModal.specialPrice) / p.originalPrice) * 100)))
                : 99;
            const detailParts = extractDetailParts(p.detailHtml);

            return (
              <>
                <View style={styles.detailHeader}>
                  <Text style={styles.detailHeaderTitle} numberOfLines={1}>{p.title}</Text>
                  <TouchableOpacity onPress={() => setPartyDetailModal(null)} style={styles.detailCloseBtn}>
                    <Ionicons name="close" size={22} color="#0F172A" />
                  </TouchableOpacity>
                </View>

                <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.detailBody}>
                  <View style={styles.detailHeroBox}>
                    <SafeProductImage
                      uri={activeUri}
                      style={styles.detailHeroImg}
                      fallbackStyle={styles.detailHeroFallback}
                      iconSize={48}
                    />
                    <View style={styles.detailDiscountBadge}>
                      <Text style={styles.detailDiscountBadgeText}>
                        {discountPct}% OFF · {partyDetailModal.specialPrice.toLocaleString()}원 특가
                      </Text>
                    </View>
                  </View>

                  {allImages.length > 1 && (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                      {allImages.map((imgUri, idx) => (
                        <TouchableOpacity
                          key={`${imgUri}-${idx}`}
                          onPress={() => setDetailImageIdx(idx)}
                          style={[
                            styles.detailThumbBtn,
                            idx === detailImageIdx && styles.detailThumbBtnActive,
                          ]}
                        >
                          <SafeProductImage
                            uri={imgUri}
                            style={styles.detailThumbMini}
                            fallbackStyle={styles.detailThumbMiniFallback}
                            iconSize={18}
                          />
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  )}

                  <View style={styles.detailMetaRow}>
                    {Boolean(p.category) && (
                      <View style={styles.detailCategoryTag}>
                        <Text style={styles.detailCategoryTagText}>{p.category}</Text>
                      </View>
                    )}
                    {typeof p.party100Stock === 'number' && (
                      <View style={styles.detailStockTag}>
                        <Text style={styles.detailStockTagText}>남은 수량 {p.party100Stock}개</Text>
                      </View>
                    )}
                  </View>

                  <Text style={styles.detailProdTitle}>{p.title}</Text>
                  <View style={styles.detailPriceRow}>
                    <Text style={styles.detailSpecialPrice}>{partyDetailModal.specialPrice.toLocaleString()}원</Text>
                    <Text style={styles.detailOriginalPrice}>{p.originalPrice.toLocaleString()}원</Text>
                  </View>

                  <View style={styles.detailInfoCard}>
                    <View style={styles.detailInfoLine}>
                      <Text style={styles.detailInfoLabel}>배송비</Text>
                      <Text style={styles.detailInfoValue}>
                        {Number(p.shippingFee || 0) === 0 ? '무료배송' : `${Number(p.shippingFee).toLocaleString()}원`}
                      </Text>
                    </View>
                    <View style={styles.detailInfoLine}>
                      <Text style={styles.detailInfoLabel}>참여 조건</Text>
                      <Text style={styles.detailInfoValue}>
                        신규 친구 {partyDetailModal.requiredInvites}명 초대 시 {partyDetailModal.specialPrice.toLocaleString()}원 구매
                      </Text>
                    </View>
                  </View>

                  <View style={styles.detailSection}>
                    <Text style={styles.detailSectionTitle}>상품 상세 정보</Text>
                    {Boolean(p.description) && (
                      <Text style={styles.detailDescText}>{p.description}</Text>
                    )}
                    {detailParts.images.map((dImg, idx) => (
                      <SafeProductImage
                        key={`${dImg}-${idx}`}
                        uri={dImg}
                        style={styles.detailContentImg}
                        fallbackStyle={styles.detailContentImgFallback}
                        iconSize={28}
                      />
                    ))}
                    {Boolean(detailParts.text && detailParts.text !== p.description) && (
                      <Text style={styles.detailDescText}>{detailParts.text}</Text>
                    )}
                    {!p.description && !detailParts.text && detailParts.images.length === 0 && (
                      <Text style={styles.detailEmptyText}>등록된 상세 설명이 없습니다.</Text>
                    )}
                  </View>
                </ScrollView>

                <View style={styles.detailFooter}>
                  <TouchableOpacity
                    style={[
                      styles.primaryBtn,
                      (!partyDetailModal.canStart || busyId === partyDetailModal.campaignId) && styles.claimFinalBtnDisabled,
                    ]}
                    disabled={!partyDetailModal.canStart || busyId === partyDetailModal.campaignId}
                    onPress={async () => {
                      const target = partyDetailModal;
                      setBusyId(target.campaignId);
                      try {
                        const res = await startEventPartyRound(target.campaignId, target.product.id);
                        setPartyStatusMap((prev) => ({ ...prev, [target.campaignId]: res }));
                        setPartyDetailModal(null);
                        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        Alert.alert('100원 공구 시작', '초대 링크를 공유해 신규 친구를 초대해보세요.');
                      } catch (err: any) {
                        Alert.alert('시작 실패', err?.response?.data?.message || '잠시 후 다시 시도해주세요.');
                      } finally {
                        setBusyId(null);
                      }
                    }}
                  >
                    <Text style={styles.primaryBtnText}>
                      {partyDetailModal.hasActiveRound
                        ? '진행 중인 라운드 완료 후 도전 가능'
                        : `이 상품 ${partyDetailModal.specialPrice.toLocaleString()}원 공구 시작하기`}
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            );
          })()}
        </SafeAreaView>
      </Modal>

      {/* 모꼬 3D 입체 2단 가챠 캡슐 오픈 모달 */}
      <Modal
        visible={Boolean(capsuleAnimModal)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (capsuleAnimModal?.phase === 'OPENED') setCapsuleAnimModal(null);
        }}
      >
        <View style={styles.capsuleBackdrop}>
          <View style={styles.capsuleStageCard}>
            <View style={styles.capsuleTitlePill}>
              <Text style={styles.capsuleTitlePillText}>{capsuleAnimModal?.title}</Text>
            </View>

            <View style={styles.capsuleArena}>
              {capsuleAnimModal?.phase === 'OPENED' &&
                Array.from({ length: 42 }).map((_, idx) => {
                  const angle = (idx / 42) * Math.PI * 2 + (idx % 3) * 0.15;
                  const dist = 78 + ((idx * 17) % 80);
                  const tx = confettiBurstAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, Math.cos(angle) * dist],
                  });
                  const ty = confettiBurstAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, Math.sin(angle) * dist],
                  });
                  const opacity = confettiBurstAnim.interpolate({
                    inputRange: [0, 0.7, 1],
                    outputRange: [1, 0.9, 0],
                  });
                  const confettiColors = ['#FF3B6B', '#FBBF24', '#34D399', '#60A5FA', '#F472B6', '#FDE047'];
                  return (
                    <Animated.View
                      key={idx}
                      pointerEvents="none"
                      style={[
                        styles.confettiDot,
                        {
                          backgroundColor: confettiColors[idx % confettiColors.length],
                          width: idx % 3 === 0 ? 8 : 10,
                          height: idx % 3 === 0 ? 8 : 5,
                          borderRadius: idx % 3 === 0 ? 4 : 2,
                          opacity,
                          transform: [{ translateX: tx }, { translateY: ty }],
                        },
                      ]}
                    />
                  );
                })}

              <Animated.View
                style={[
                  styles.capsuleAssembly,
                  capsuleAnimModal?.phase === 'SHAKING'
                    ? { transform: [{ translateX: capsuleShakeAnim }] }
                    : undefined,
                ]}
              >
                {/* Top Coral Dome */}
                <Animated.View
                  style={[
                    styles.capsuleTopDome,
                    capsuleAnimModal?.phase === 'OPENED'
                      ? {
                          transform: [
                            {
                              translateY: capsuleSplitAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0, -46],
                              }),
                            },
                            {
                              rotate: capsuleSplitAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: ['0deg', '-12deg'],
                              }),
                            },
                          ],
                        }
                      : undefined,
                  ]}
                >
                  <View style={styles.capsuleDomeGloss} />
                </Animated.View>

                {/* Center Golden Lock Ring */}
                <Animated.View
                  style={[
                    styles.capsuleGoldRing,
                    capsuleAnimModal?.phase === 'OPENED'
                      ? {
                          opacity: capsuleSplitAnim.interpolate({
                            inputRange: [0, 0.4, 1],
                            outputRange: [1, 0, 0],
                          }),
                        }
                      : undefined,
                  ]}
                >
                  <View style={styles.capsuleGoldButton} />
                </Animated.View>

                {/* Bottom Glow Shell */}
                <Animated.View
                  style={[
                    styles.capsuleBottomShell,
                    capsuleAnimModal?.phase === 'OPENED'
                      ? {
                          transform: [
                            {
                              translateY: capsuleSplitAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0, 44],
                              }),
                            },
                            {
                              rotate: capsuleSplitAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: ['0deg', '8deg'],
                              }),
                            },
                          ],
                        }
                      : undefined,
                  ]}
                />

                {/* Burst Reward Popup */}
                {capsuleAnimModal?.phase === 'OPENED' && (
                  <Animated.View
                    style={[
                      styles.capsuleBurstReward,
                      {
                        opacity: capsuleSplitAnim,
                        transform: [
                          {
                            scale: capsuleSplitAnim.interpolate({
                              inputRange: [0, 1],
                              outputRange: [0.4, 1],
                            }),
                          },
                        ],
                      },
                    ]}
                  >
                    <View style={styles.goldenTicketCard}>
                      <Text style={styles.goldenTicketLabel}>
                        RAFFLE TICKET +{capsuleAnimModal.ticketGained}
                      </Text>
                      <Text style={styles.goldenTicketTitle}>황금 래플 응모권 획득</Text>
                    </View>
                    {capsuleAnimModal.bonusHoney > 0 && (
                      <View style={styles.bonusHoneyPill}>
                        <Text style={styles.bonusHoneyPillText}>
                          +{capsuleAnimModal.bonusHoney.toLocaleString()} 무료 꿀떡 지급!
                        </Text>
                      </View>
                    )}
                  </Animated.View>
                )}
              </Animated.View>
            </View>

            {capsuleAnimModal?.phase === 'SHAKING' ? (
              <View style={{ alignItems: 'center', gap: 4 }}>
                <Text style={styles.capsuleStageHeading}>모꼬 캡슐 충전 중...</Text>
                <Text style={styles.capsuleStageSub}>황금 티켓과 보너스 꿀떡이 곧 터집니다!</Text>
              </View>
            ) : (
              <View style={{ width: '100%', gap: 12 }}>
                <View style={styles.capsuleStatsBanner}>
                  <View style={{ alignItems: 'center', flex: 1 }}>
                    <Text style={styles.capsuleStatsLabel}>내 누적 티켓</Text>
                    <Text style={styles.capsuleStatsValGold}>{capsuleAnimModal?.myTickets ?? 0}장</Text>
                  </View>
                  <View style={{ width: 1, height: 28, backgroundColor: 'rgba(255,255,255,0.16)' }} />
                  <View style={{ alignItems: 'center', flex: 1 }}>
                    <Text style={styles.capsuleStatsLabel}>예상 당첨 확률</Text>
                    <Text style={styles.capsuleStatsVal}>{capsuleAnimModal?.estimatedWinRatePct ?? 0}%</Text>
                  </View>
                </View>
                <TouchableOpacity style={styles.primaryBtn} onPress={() => setCapsuleAnimModal(null)}>
                  <Text style={styles.primaryBtnText}>확인</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* 당첨 인증 후기 작성 모달 */}
      <Modal
        visible={Boolean(reviewModal)}
        transparent
        animationType="slide"
        onRequestClose={() => setReviewModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { alignItems: 'stretch' }]}>
            <Text style={styles.modalTitle}>당첨 인증 후기 작성</Text>
            {reviewModal && (
              <>
                <View style={styles.raffleWinBanner}>
                  <Text style={styles.raffleWinBannerTitle}>
                    {reviewModal.rankLabel} · {reviewModal.prizeName}
                  </Text>
                  {reviewModal.bonusHoney > 0 && (
                    <Text style={styles.raffleWinBannerSub}>
                      작성 즉시 +{reviewModal.bonusHoney.toLocaleString()} 무료 꿀떡 지급
                    </Text>
                  )}
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <TouchableOpacity key={star} onPress={() => setReviewRating(star)}>
                      <Ionicons
                        name={star <= reviewRating ? 'star' : 'star-outline'}
                        size={28}
                        color={star <= reviewRating ? '#F59E0B' : '#CBD5E1'}
                      />
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput
                  multiline
                  numberOfLines={4}
                  value={reviewContent}
                  onChangeText={setReviewContent}
                  placeholder="당첨 소감 및 인증 후기를 5자 이상 남겨주세요."
                  style={styles.reviewInput}
                  textAlignVertical="top"
                />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    style={[styles.stepBtnOutline, { flex: 1, alignItems: 'center', justifyContent: 'center', height: 42 }]}
                    onPress={() => setReviewModal(null)}
                  >
                    <Text style={styles.stepBtnOutlineText}>취소</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.primaryBtn, { flex: 2 }, (submittingReview || reviewContent.trim().length < 5) && styles.claimFinalBtnDisabled]}
                    disabled={submittingReview || reviewContent.trim().length < 5}
                    onPress={async () => {
                      setSubmittingReview(true);
                      try {
                        const res = await createEventRaffleReview(reviewModal.campaignId, {
                          rating: reviewRating,
                          content: reviewContent.trim(),
                        });
                        const refreshed = await getEventRaffleStatus(reviewModal.campaignId);
                        if (refreshed) {
                          setRaffleStatusMap((prev) => ({ ...prev, [reviewModal.campaignId]: refreshed }));
                        }
                        Alert.alert(
                          '후기 등록 완료',
                          res.bonusHoney > 0
                            ? `보너스 ${res.bonusHoney.toLocaleString()} 무료 꿀떡이 지급되었습니다.`
                            : '소중한 후기가 등록되었습니다.',
                        );
                        setReviewModal(null);
                      } catch (err: any) {
                        Alert.alert('등록 실패', err?.response?.data?.message || '잠시 후 다시 시도해주세요.');
                      } finally {
                        setSubmittingReview(false);
                      }
                    }}
                  >
                    <Text style={styles.primaryBtnText}>{submittingReview ? '등록 중...' : '후기 등록하기'}</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}
