import React from 'react';
import {
  ActivityIndicator,
  Image,
  Keyboard,
  Modal,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors from '../../theme/colors';

interface ChatRoomModalsProps {
  styles: any;
  insets: { bottom: number };
  attachSheetVisible: boolean;
  setAttachSheetVisible: (visible: boolean) => void;
  setKeyboardVisible: (visible: boolean) => void;
  handleOpenCameraOptions: () => void;
  handlePickFromLibrary: () => void;
  handleOpenGiftSheet: () => void;
  isUsedTradeRoom: boolean;
  tradeRole: string;
  tradeStatus: string;
  setEscrowRequestModalVisible: (visible: boolean) => void;
  setShipmentModalVisible: (visible: boolean) => void;
  setReviewModalVisible: (visible: boolean) => void;
  cameraModeVisible: boolean;
  setCameraModeVisible: (visible: boolean) => void;
  handleLaunchCamera: (mode: 'photo' | 'video') => void;
  previewImageUri: string | null;
  setPreviewImageUri: (uri: string | null) => void;
  optionsVisible: boolean;
  setOptionsVisible: (visible: boolean) => void;
  isFavorite: boolean;
  handleToggleFavorite: () => void;
  openReport: () => void;
  handleBlockUser: () => void;
  blocking: boolean;
  handleLeaveAndDeleteRoom: () => void;
  reportVisible: boolean;
  setReportVisible: (visible: boolean) => void;
  reportText: string;
  setReportText: (text: string) => void;
  reporting: boolean;
  submitReport: () => void;
  messageActionVisible: boolean;
  setMessageActionVisible: (visible: boolean) => void;
  selectedMessage: any;
  handleCopyMessage: () => void;
  handleDeleteMessage: () => void;
  handleReportSelectedMessage: () => void;
}

export function ChatRoomModals({
  styles,
  insets,
  attachSheetVisible,
  setAttachSheetVisible,
  setKeyboardVisible,
  handleOpenCameraOptions,
  handlePickFromLibrary,
  handleOpenGiftSheet,
  isUsedTradeRoom,
  tradeRole,
  tradeStatus,
  setEscrowRequestModalVisible,
  setShipmentModalVisible,
  setReviewModalVisible,
  cameraModeVisible,
  setCameraModeVisible,
  handleLaunchCamera,
  previewImageUri,
  setPreviewImageUri,
  optionsVisible,
  setOptionsVisible,
  isFavorite,
  handleToggleFavorite,
  openReport,
  handleBlockUser,
  blocking,
  handleLeaveAndDeleteRoom,
  reportVisible,
  setReportVisible,
  reportText,
  setReportText,
  reporting,
  submitReport,
  messageActionVisible,
  setMessageActionVisible,
  selectedMessage,
  handleCopyMessage,
  handleDeleteMessage,
  handleReportSelectedMessage,
}: ChatRoomModalsProps) {
  return (
    <>
      {/* 빠른 첨부 바텀시트 */}
      <Modal
        transparent
        visible={attachSheetVisible}
        animationType="fade"
        onRequestClose={() => {
          Keyboard.dismiss();
          setKeyboardVisible(false);
          setAttachSheetVisible(false);
        }}
      >
        <TouchableWithoutFeedback
          onPress={() => {
            Keyboard.dismiss();
            setKeyboardVisible(false);
            setAttachSheetVisible(false);
          }}
        >
          <View style={styles.bottomSheetBackdrop}>
            <TouchableWithoutFeedback onPress={() => {}}>
              <View style={[styles.bottomSheetContainer, { paddingBottom: insets.bottom + 16 }]}>
                <Text style={styles.sheetTitle}>빠른 첨부</Text>
                <View style={styles.sheetActionsRow}>
                  <TouchableOpacity
                    style={styles.sheetActionButton}
                    onPress={handleOpenCameraOptions}
                  >
                    <View style={styles.sheetActionIcon}>
                      <Ionicons name="camera-outline" size={22} color={colors.primary} />
                    </View>
                    <Text style={styles.sheetActionLabel}>카메라</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.sheetActionButton}
                    onPress={handlePickFromLibrary}
                  >
                    <View style={styles.sheetActionIcon}>
                      <Ionicons name="images-outline" size={22} color={colors.primary} />
                    </View>
                    <Text style={styles.sheetActionLabel}>앨범</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.sheetActionButton}
                    onPress={handleOpenGiftSheet}
                  >
                    <View style={styles.sheetActionIcon}>
                      <Ionicons name="gift-outline" size={22} color={colors.primary} />
                    </View>
                    <Text style={styles.sheetActionLabel}>선물하기</Text>
                  </TouchableOpacity>
                  {isUsedTradeRoom && (
                    <>
                      {tradeRole === 'SELLER' && (
                        <>
                          <TouchableOpacity
                            style={styles.sheetActionButton}
                            onPress={() => {
                              setAttachSheetVisible(false);
                              setEscrowRequestModalVisible(true);
                            }}
                          >
                            <View style={styles.sheetActionIcon}>
                              <Ionicons name="shield-checkmark-outline" size={22} color="#FF3B6B" />
                            </View>
                            <Text style={styles.sheetActionLabel}>안전결제 요청</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.sheetActionButton}
                            onPress={() => {
                              setAttachSheetVisible(false);
                              setShipmentModalVisible(true);
                            }}
                          >
                            <View style={styles.sheetActionIcon}>
                              <Ionicons name="cube-outline" size={22} color="#2563EB" />
                            </View>
                            <Text style={styles.sheetActionLabel}>송장 등록</Text>
                          </TouchableOpacity>
                        </>
                      )}
                      {tradeStatus === 'CONFIRMED' && (tradeRole === 'SELLER' || tradeRole === 'BUYER') && (
                        <TouchableOpacity
                          style={styles.sheetActionButton}
                          onPress={() => {
                            setAttachSheetVisible(false);
                            setReviewModalVisible(true);
                          }}
                        >
                          <View style={styles.sheetActionIcon}>
                            <Ionicons name="star-outline" size={22} color="#D97706" />
                          </View>
                          <Text style={styles.sheetActionLabel}>
                            {tradeRole === 'SELLER' ? '구매자 후기' : '판매자 후기'}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </>
                  )}
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* 촬영 모드 선택 모달 */}
      <Modal
        transparent
        visible={cameraModeVisible}
        animationType="fade"
        onRequestClose={() => setCameraModeVisible(false)}
      >
        <TouchableWithoutFeedback onPress={() => setCameraModeVisible(false)}>
          <View style={styles.bottomSheetBackdrop}>
            <TouchableWithoutFeedback onPress={() => {}}>
              <View style={[styles.bottomSheetContainer, { paddingBottom: insets.bottom + 16 }]}>
                <Text style={styles.sheetTitle}>촬영 모드 선택</Text>
                <TouchableOpacity
                  style={styles.sheetOptionButton}
                  onPress={() => handleLaunchCamera('photo')}
                >
                  <Ionicons name="camera" size={20} color={colors.primary} style={styles.sheetOptionIcon} />
                  <Text style={styles.sheetOptionLabel}>사진 촬영</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.sheetOptionButton}
                  onPress={() => handleLaunchCamera('video')}
                >
                  <Ionicons name="videocam" size={20} color={colors.primary} style={styles.sheetOptionIcon} />
                  <Text style={styles.sheetOptionLabel}>동영상 촬영</Text>
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Fullscreen Image Preview Modal */}
      <Modal
        visible={Boolean(previewImageUri)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewImageUri(null)}
      >
        <View style={styles.imagePreviewModalBackdrop}>
          <TouchableOpacity
            style={styles.imagePreviewCloseBtn}
            onPress={() => setPreviewImageUri(null)}
            hitSlop={12}
          >
            <Ionicons name="close" size={28} color="#FFFFFF" />
          </TouchableOpacity>
          {previewImageUri ? (
            <Image
              source={{ uri: previewImageUri }}
              style={styles.fullscreenPreviewImage}
              resizeMode="contain"
            />
          ) : null}
        </View>
      </Modal>

      {/* 대화방 옵션 메뉴 모달 */}
      <Modal
        transparent
        visible={optionsVisible}
        animationType="fade"
        onRequestClose={() => setOptionsVisible(false)}
      >
        <TouchableWithoutFeedback onPress={() => setOptionsVisible(false)}>
          <View style={styles.optionsBackdrop}>
            <TouchableWithoutFeedback onPress={() => {}}>
              <View style={styles.optionCard}>
                <TouchableOpacity style={styles.optionItem} onPress={handleToggleFavorite}>
                  <Ionicons
                    name={isFavorite ? 'star' : 'star-outline'}
                    size={18}
                    color={isFavorite ? '#FFC93D' : '#1F2A44'}
                  />
                  <Text style={styles.optionText}>
                    {isFavorite ? '즐겨찾기 삭제' : '즐겨찾기 추가'}
                  </Text>
                </TouchableOpacity>
                <View style={styles.optionDivider} />
                <TouchableOpacity style={styles.optionItem} onPress={openReport}>
                  <Ionicons name="flag-outline" size={18} color={colors.primary} />
                  <Text style={styles.optionText}>신고하기</Text>
                </TouchableOpacity>
                <View style={styles.optionDivider} />
                <TouchableOpacity
                  style={styles.optionItem}
                  onPress={handleBlockUser}
                  disabled={blocking}
                >
                  {blocking ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <Ionicons name="ban-outline" size={18} color={colors.primary} />
                  )}
                  <Text style={styles.optionText}>차단하기</Text>
                </TouchableOpacity>
                <View style={styles.optionDivider} />
                <TouchableOpacity
                  style={styles.optionItem}
                  onPress={handleLeaveAndDeleteRoom}
                >
                  <Ionicons name="trash-outline" size={18} color="#FF3B30" />
                  <Text style={[styles.optionText, { color: '#FF3B30', fontWeight: '700' }]}>
                    대화방 나가기
                  </Text>
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* 신고하기 모달 */}
      <Modal
        transparent
        visible={reportVisible}
        animationType="fade"
        onRequestClose={() => setReportVisible(false)}
      >
        <TouchableWithoutFeedback onPress={() => setReportVisible(false)}>
          <View style={styles.modalBackdrop}>
            <TouchableWithoutFeedback onPress={() => {}}>
              <View style={styles.reportCard}>
                <Text style={styles.reportTitle}>신고하기</Text>
                <Text style={styles.reportDescription}>
                  문제가 되는 내용을 자세히 작성해 주세요. 확인 후 신속히 조치하겠습니다.
                </Text>
                <TextInput
                  style={styles.reportInput}
                  multiline
                  placeholder="신고 내용을 입력하세요"
                  placeholderTextColor={colors.textTertiary}
                  value={reportText}
                  onChangeText={setReportText}
                  maxLength={500}
                />
                <View style={styles.reportActions}>
                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={() => setReportVisible(false)}
                  >
                    <Text style={styles.secondaryBtnTxt}>취소</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.primaryBtn, (reportText.trim() === '' || reporting) && styles.primaryBtnDisabled]}
                    onPress={submitReport}
                    disabled={reportText.trim() === '' || reporting}
                    activeOpacity={0.85}
                  >
                    {reporting ? (
                      <ActivityIndicator size="small" color={colors.textInverse} />
                    ) : (
                      <Text style={styles.primaryBtnTxt}>신고 보내기</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Message Long Press Context Action Modal */}
      <Modal
        transparent
        visible={messageActionVisible}
        animationType="fade"
        onRequestClose={() => setMessageActionVisible(false)}
      >
        <TouchableWithoutFeedback onPress={() => setMessageActionVisible(false)}>
          <View style={styles.optionsBackdrop}>
            <TouchableWithoutFeedback onPress={() => {}}>
              <View style={styles.optionCard}>
                {selectedMessage?.text ? (
                  <>
                    <TouchableOpacity style={styles.optionItem} onPress={handleCopyMessage}>
                      <Ionicons name="copy-outline" size={18} color="#1F2A44" />
                      <Text style={styles.optionText}>내용 복사</Text>
                    </TouchableOpacity>
                    <View style={styles.optionDivider} />
                  </>
                ) : null}

                {selectedMessage?.sender === 'me' ? (
                  <TouchableOpacity style={styles.optionItem} onPress={handleDeleteMessage}>
                    <Ionicons name="trash-outline" size={18} color="#DC2626" />
                    <Text style={[styles.optionText, { color: '#DC2626' }]}>메시지 삭제</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity style={styles.optionItem} onPress={handleReportSelectedMessage}>
                    <Ionicons name="flag-outline" size={18} color={colors.primary} />
                    <Text style={styles.optionText}>이 메시지 신고</Text>
                  </TouchableOpacity>
                )}
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </>
  );
}
