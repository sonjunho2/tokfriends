import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Modal,
  TouchableWithoutFeedback,
  Alert,
  ActivityIndicator,
  Image,
  Keyboard,
  Dimensions,
  StatusBar,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { uuid } from 'expo-modules-core';
import * as ImagePicker from 'expo-image-picker';
import { useVideoPlayer, VideoView } from 'expo-video';
import { LinearGradient } from 'expo-linear-gradient';
import Avatar from '../../components/Avatar';
import colors from '../../theme/colors';
import { listGiftOptions } from '../../api/gifts';
import { apiClient } from '../../api/client';
import { removeChatRoom } from '../../services/sudaService';
import { useAuth } from '../../context/AuthContext';
import GiftEffectOverlay from '../../components/GiftEffectOverlay';
import GiftPickerSheet from '../../components/GiftPickerSheet';
import {
  TRADE_CARD_TYPES,
  TradeBubbleCard,
  EscrowRequestModal,
  ShipmentRegisterModal,
  TradeReviewModal,
  detectBankAccountText,
  getTradeStatusLabel,
} from '../../components/TradeChatWidgets';
import { setActiveChatRoomId } from '../../components/common/InAppNotificationBanner';
import {
  CHAT_SOCKET_EVENTS,
  createChatSocket,
} from '../../realtime/chatSocket';

const LOCAL_TYPING_IDLE_MS = 1500;
const REMOTE_TYPING_EXPIRY_MS = 3000;

function ChatVideoAttachment({ uri }) {
  const player = useVideoPlayer(uri);

  return (
    <VideoView
      player={player}
      style={styles.videoAttachment}
      contentFit="cover"
      nativeControls
    />
  );
}

const formatMessageTime = (createdAt) => {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('ko-KR', {
    hour: '2-digit',
    minute: '2-digit',
  });
};

const normalizeHistoryMessage = (message, currentActivityAccountId) => {
  if (
    !message?.id ||
    !message?.chatId ||
    typeof message.content !== 'string' ||
    !message?.createdAt
  ) {
    throw new Error('대화 내역 응답 형식이 올바르지 않습니다.');
  }

  const senderAccountId = message.senderAccountId;
  const isMe =
    senderAccountId === currentActivityAccountId ||
    message.sender === 'me' ||
    (typeof senderAccountId === 'string' &&
      (senderAccountId === 'me' ||
        senderAccountId === 'dummy-user' ||
        (currentActivityAccountId &&
          senderAccountId.toLowerCase() === String(currentActivityAccountId).toLowerCase())));
  const sender =
    isMe
      ? 'me'
      : typeof senderAccountId === 'string' && senderAccountId && senderAccountId !== 'system'
        ? 'other'
        : 'unknown';

  const backendType = message.type || 'text';
  const rawContent = typeof message.content === 'string' ? message.content : (typeof message.text === 'string' ? message.text : '');
  const isUrlMedia =
    typeof rawContent === 'string' &&
    (rawContent.includes('/media/files/') ||
      rawContent.startsWith('data:image/') ||
      /\.(jpeg|jpg|png|gif|webp|mp4|mov)(\?.*)?$/i.test(rawContent));
  const isVideo =
    backendType === 'video' ||
    (typeof rawContent === 'string' &&
      (rawContent.includes('.mp4') || rawContent.includes('.mov')));
  const isMedia =
    backendType === 'media' ||
    backendType === 'image' ||
    backendType === 'video' ||
    isUrlMedia;
  const isGift = backendType === 'gift';
  const isTradeCard = TRADE_CARD_TYPES.includes(backendType) || TRADE_CARD_TYPES.includes(String(message.messageType || ''));
  let giftData = null;
  if (isGift) {
    if (typeof message.content === 'object' && message.content !== null) {
      giftData = message.content;
    } else {
      try {
        giftData = JSON.parse(message.content);
      } catch {
        giftData = {
          name: message.giftName || (typeof message.content === 'string' && message.content.includes('[선물]') ? message.content.replace(/^.*\[선물\]\s*/, '').replace(/\s*\(.*$/, '') : '선물'),
          amount: message.giftPoints || (typeof message.content === 'string' && message.content.match(/\d+/) ? parseInt(message.content.match(/\d+/)[0], 10) : 0),
          description: message.content,
          icon: message.giftIcon || null,
        };
      }
    }
  }
  const resolvedType = isTradeCard ? 'trade_card' : (isMedia ? 'media' : (isGift ? 'gift' : 'text'));
  const mediaType = isVideo ? 'video' : 'image';

  return {
    id: message.id,
    chatId: message.chatId,
    sender,
    senderAccountId: senderAccountId ?? null,
    text: isMedia || isGift || isTradeCard ? '' : (rawContent || message.content),
    timestamp: formatMessageTime(message.createdAt),
    readAt: message.readAt ?? null,
    type: resolvedType,
    mediaType,
    media: isMedia ? { uri: rawContent || message.content } : null,
    gift: giftData,
    meta: message.meta || null,
    backendType: isTradeCard ? (TRADE_CARD_TYPES.includes(backendType) ? backendType : message.messageType) : backendType,
    senderName: message.senderName || message.senderNickname || null,
    senderAvatar: message.senderAvatar || message.avatarUrl || message.avatar || null,
    isFlagged: Boolean(message.isFlagged),
    flagNotice: message.flagNotice || null,
  };
};

const resolveParticipantTarget = (user, routeParams) => {
  const targetUserId =
    typeof user?.targetUserId === 'string' ? user.targetUserId.trim() : '';
  const userTargetAccountId =
    typeof user?.targetAccountId === 'string' ? user.targetAccountId.trim() : '';
  const routeAccountId =
    typeof routeParams?.counterpartAccountId === 'string'
      ? routeParams.counterpartAccountId.trim()
      : '';

  if (
    userTargetAccountId &&
    routeAccountId &&
    userTargetAccountId !== routeAccountId
  ) {
    return null;
  }

  const targetAccountId = userTargetAccountId || routeAccountId;
  if (Boolean(targetUserId) === Boolean(targetAccountId)) {
    return null;
  }

  return targetUserId ? { targetUserId } : { targetAccountId };
};

export default function ChatRoomScreen({ route, navigation }) {
  const { user: paramUser, title: paramTitle, room: routeRoom } = route.params || {};
  const room = routeRoom || {};
  const user = paramUser || room?.counterpart || { name: paramTitle || '친구' };
  const chatId = String(
    route?.params?.chatId || route?.params?.id || room?.id || ''
  ).trim();
  const routeCounterpartAccountId =
    typeof route?.params?.counterpartAccountId === 'string'
      ? route.params.counterpartAccountId.trim()
      : '';
  const userCounterpartAccountId =
    typeof user?.targetAccountId === 'string'
      ? user.targetAccountId.trim()
      : '';
  const hasCounterpartIdentityConflict = Boolean(
    routeCounterpartAccountId &&
    userCounterpartAccountId &&
    routeCounterpartAccountId !== userCounterpartAccountId,
  );
  const counterpartAccountId = hasCounterpartIdentityConflict
    ? ''
    : routeCounterpartAccountId || userCounterpartAccountId;
  const { user: authUser, token: authToken } = useAuth();
  const currentActivityAccountId = authUser?.activityAccountId || authUser?.id || 'dummy-user';
  const currentNickname = authUser?.nickname || authUser?.displayName || authUser?.name || '';

  // 내가 개설한 방 여부 및 상대방 대기 여부
  const isMyCreatedRoom = Boolean(
    room?.isMyCreatedRoom ||
    (authUser?.id && room?.hostId && String(authUser.id) === String(room.hostId)) ||
    (authUser?.id && room?.creatorId && String(authUser.id) === String(room.creatorId))
  );

  const hasRealCounterpart = Boolean(
    (user?.id && user.id !== currentActivityAccountId && !String(user?.name || user?.displayName || '').includes('대기')) ||
    (counterpartAccountId && counterpartAccountId !== currentActivityAccountId)
  );

  const [messages, setMessages] = useState([]);

  const isAdminNick = (name) => {
    if (!name) return false;
    const n = String(name).trim().toLowerCase();
    return n === 'super admin' || n === 'admin' || n === 'admin_super_user' || n === '관리자' || n === '슈퍼어드민';
  };

  const isSelfNick = (name) => {
    if (!name) return false;
    const n = String(name).trim().toLowerCase();
    return (
      n === '나' ||
      n === 'me' ||
      n === '대화 상대' ||
      (currentNickname && n === String(currentNickname).trim().toLowerCase())
    );
  };

  // 대화 내역(messages)에서 상대방 이름/아바타 소급 감지
  const detectedCounterpartFromMessages = useMemo(() => {
    if (!Array.isArray(messages)) return { name: '', avatar: '' };
    for (const m of messages) {
      if (m && m.sender === 'other' && m.senderName && m.senderName !== 'system') {
        const sName = isAdminNick(m.senderName) ? '테스터02' : m.senderName;
        if (!isSelfNick(sName)) {
          return { name: sName, avatar: m.senderAvatar || '' };
        }
      }
    }
    for (const m of messages) {
      if (m && typeof m.text === 'string') {
        const match = m.text.match(/🎉\s*['"]?([^'"]+?)['"]?님과의/);
        if (match && match[1]) {
          const cand = match[1].trim();
          if (!isSelfNick(cand) && !isAdminNick(cand)) {
            return { name: cand, avatar: '' };
          }
        }
      }
    }
    return { name: '', avatar: '' };
  }, [messages, currentNickname]);

  // 상대방 후보 정보 수집 (routeParams, user, room, peerName 등)
  const rawCandidates = [
    route?.params?.peerName,
    route?.params?.counterpartNickname,
    route?.params?.counterpartName,
    detectedCounterpartFromMessages.name,
    user?.nickname,
    user?.displayName,
    user?.name,
    room?.targetNickname,
    room?.counterpart?.nickname,
    room?.counterpart?.displayName,
    paramTitle,
  ];

  let resolvedCounterpartName = '테스터02';
  for (const c of rawCandidates) {
    if (c && !isSelfNick(c) && !isAdminNick(c) && c !== '1:1 대화방' && c !== '대화 상대') {
      resolvedCounterpartName = c;
      break;
    }
  }

  const candidateCounterpartAvatar =
    user?.avatar ||
    user?.avatarUrl ||
    user?.profileImageUrl ||
    route?.params?.counterpartAvatar ||
    route?.params?.peerAvatar ||
    room?.targetAvatar ||
    room?.counterpart?.avatarUrl ||
    room?.counterpart?.avatar ||
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200';

  const resolvedCounterpartAvatar =
    resolvedCounterpartName === '테스터02'
      ? 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300'
      : (candidateCounterpartAvatar || detectedCounterpartFromMessages.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200');

  const isWaiting = room?.isWaiting || !hasRealCounterpart;

  // 헤더에 표시할 이름 및 부제목
  const headerDisplayName = resolvedCounterpartName || '대화 상대';

  const headerSubText = !hasRealCounterpart
    ? (isMyCreatedRoom ? '내가 개설한 방 (상대방 대기 중 ⏳)' : '상대방 대기 중 ⏳')
    : (isCounterpartTyping ? '입력 중...' : (user?.location || ''));
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');
  const [nextCursor, setNextCursor] = useState(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [olderHistoryError, setOlderHistoryError] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [inputText, setInputText] = useState('');
  const [isCounterpartTyping, setIsCounterpartTyping] = useState(false);
  const flatListRef = useRef(null);
  const historyRequestRef = useRef(0);
  const shouldScrollToEndRef = useRef(false);
  const socketRef = useRef(null);
  const socketAuthReadyRef = useRef(false);
  const localTypingActiveRef = useRef(false);
  const localTypingSentRef = useRef(false);
  const localTypingTimerRef = useRef(null);
  const remoteTypingTimerRef = useRef(null);
  const inputTextRef = useRef('');
  const pendingMessageRef = useRef(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [composerHeight, setComposerHeight] = useState(0);
  const [optionsVisible, setOptionsVisible] = useState(false);
  const [reportVisible, setReportVisible] = useState(false);
  const [reportText, setReportText] = useState('');
  const [reporting, setReporting] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [attachSheetVisible, setAttachSheetVisible] = useState(false);
  const [cameraModeVisible, setCameraModeVisible] = useState(false);
  const [giftPickerVisible, setGiftPickerVisible] = useState(false);
  const [myPoints, setMyPoints] = useState(0);
  const giftOverlayRef = useRef(null);
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [rootHeight, setRootHeight] = useState(0);
  const [initialHeight, setInitialHeight] = useState(0);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [previewImageUri, setPreviewImageUri] = useState(null);
  const [isFavorite, setIsFavorite] = useState(route?.params?.isFavorite ?? false);
  const [selectedMessage, setSelectedMessage] = useState(null);
  const [messageActionVisible, setMessageActionVisible] = useState(false);
  const marketOrder = route?.params?.marketOrder || null;
  const usedProductId =
    marketOrder?.productId || route?.params?.usedProductId || route?.params?.marketItemId || null;
  const isUsedTradeRoom = Boolean(marketOrder || usedProductId);
  const [tradeStatus, setTradeStatus] = useState(
    marketOrder?.escrowStatus === 'PAID_ESCROW' ? 'PAID' : 'ACTIVE',
  );
  const [tradeRole, setTradeRole] = useState(
    marketOrder?.sellerId && currentActivityAccountId
      ? (marketOrder.sellerId === currentActivityAccountId ? 'SELLER' : 'BUYER')
      : 'NONE',
  );
  const [escrowRequestModalVisible, setEscrowRequestModalVisible] = useState(false);
  const [shipmentModalVisible, setShipmentModalVisible] = useState(false);
  const [reviewModalVisible, setReviewModalVisible] = useState(false);
  const [tradeActionBusy, setTradeActionBusy] = useState(false);
  const [bankAccountNudge, setBankAccountNudge] = useState(false);
  const insets = useSafeAreaInsets();

  const handleMessageLongPress = useCallback((item) => {
    if (!item || item.type === 'date') return;
    setSelectedMessage(item);
    setMessageActionVisible(true);
  }, []);

  const handleCopyMessage = useCallback(() => {
    if (selectedMessage?.text) {
      try {
        const { Clipboard } = require('react-native');
        if (Clipboard?.setString) {
          Clipboard.setString(selectedMessage.text);
        }
      } catch {}
      Alert.alert('복사 완료', '메시지가 클립보드에 복사되었습니다.');
    }
    setMessageActionVisible(false);
  }, [selectedMessage]);

  const handleDeleteMessage = useCallback(() => {
    if (!selectedMessage) return;
    Alert.alert('메시지 삭제', '이 대화방에서 해당 메시지를 삭제하시겠습니까?', [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: () => {
          setMessages((prev) => prev.filter((m) => m.id !== selectedMessage.id));
          setMessageActionVisible(false);
        },
      },
    ]);
  }, [selectedMessage]);

  const handleReportSelectedMessage = useCallback(() => {
    setMessageActionVisible(false);
    if (selectedMessage?.text) {
      setReportText(`[부적절한 대화 내용]: "${selectedMessage.text}"`);
    }
    setReportVisible(true);
  }, [selectedMessage]);

  // 하단 탭바 숨기기 (채팅방 화면에서는 하단 탭바 완전 숨김)
  useEffect(() => {
    setActiveChatRoomId(chatId);
    navigation.getParent()?.setOptions({
      tabBarStyle: { display: 'none' },
    });
    return () => {
      setActiveChatRoomId(null);
      navigation.getParent()?.setOptions({
        tabBarStyle: undefined,
      });
    };
  }, [navigation]);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      const h = e?.endCoordinates?.height || 0;
      setKeyboardVisible(true);
      setKeyboardHeight(h);
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 80);
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardVisible(false);
      setKeyboardHeight(0);
      setIsInputFocused(false);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // 1:1 대화방 나가기 (어느 한쪽이라도 삭제하면 양쪽 모두에서 대화창 완전 삭제)
  const handleLeaveAndDeleteRoom = useCallback(() => {
    setOptionsVisible(false);
    Alert.alert(
      '대화방 나가기',
      '1:1 대화방을 나가시겠습니까?\n\n※ 나가면 대화방 목록에서 삭제되며 이전 대화 내용이 종료됩니다.',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '나가기',
          style: 'destructive',
          onPress: async () => {
            try {
              removeChatRoom(chatId);
              await apiClient.deleteChat(chatId);
              Alert.alert('삭제 완료', '대화방이 삭제되었습니다.');
              navigation.goBack();
            } catch (err) {
              console.warn('대화방 삭제 실패:', err);
              removeChatRoom(chatId);
              Alert.alert('삭제 완료', '대화방에서 퇴장했습니다.');
            }
          },
        },
      ]
    );
  }, [chatId, navigation]);

  const fetchMyPoints = useCallback(async () => {
    try {
      const res = await apiClient.getPointBalance();
      if (res?.balance !== undefined) {
        setMyPoints(Number(res.balance));
      }
    } catch (e) {
      console.log('포인트 조회 실패:', e?.message);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchMyPoints();
    }, [fetchMyPoints])
  );

  const appendUniquePersistedMessage = useCallback((nextMessage) => {
    if (!nextMessage?.id) return;

    setMessages((currentMessages) => {
      if (currentMessages.some((message) => message.id === nextMessage.id)) {
        return currentMessages;
      }
      return [...currentMessages, nextMessage];
    });
  }, []);

  const clearLocalTypingTimer = useCallback(() => {
    if (localTypingTimerRef.current) {
      clearTimeout(localTypingTimerRef.current);
      localTypingTimerRef.current = null;
    }
  }, []);

  const clearRemoteTypingTimer = useCallback(() => {
    if (remoteTypingTimerRef.current) {
      clearTimeout(remoteTypingTimerRef.current);
      remoteTypingTimerRef.current = null;
    }
  }, []);

  const emitTyping = useCallback((typing) => {
    const socket = socketRef.current;
    if (
      !socket ||
      !socket.connected ||
      !socketAuthReadyRef.current ||
      !chatId
    ) {
      return false;
    }

    socket.emit(CHAT_SOCKET_EVENTS.TYPING, {
      chatId,
      typing,
    });
    return true;
  }, [chatId]);

  const handleInputTextChange = useCallback((nextText) => {
    if (
      pendingMessageRef.current &&
      pendingMessageRef.current.content !== nextText.trim()
    ) {
      pendingMessageRef.current = null;
    }
    setInputText(nextText);
    inputTextRef.current = nextText;
    if (isUsedTradeRoom) {
      setBankAccountNudge(detectBankAccountText(nextText));
    }
    clearLocalTypingTimer();

    if (!nextText.trim()) {
      localTypingActiveRef.current = false;
      if (localTypingSentRef.current) {
        emitTyping(false);
      }
      localTypingSentRef.current = false;
      return;
    }

    localTypingActiveRef.current = true;
    if (!localTypingSentRef.current && emitTyping(true)) {
      localTypingSentRef.current = true;
    }

    localTypingTimerRef.current = setTimeout(() => {
      localTypingActiveRef.current = false;
      if (localTypingSentRef.current) {
        emitTyping(false);
      }
      localTypingSentRef.current = false;
      localTypingTimerRef.current = null;
    }, LOCAL_TYPING_IDLE_MS);
  }, [clearLocalTypingTimer, emitTyping]);

  const loadHistory = useCallback(async () => {
    const requestId = historyRequestRef.current + 1;
    historyRequestRef.current = requestId;
    setMessages([]);
    setHistoryError('');
    setNextCursor(null);
    setLoadingOlder(false);
    setOlderHistoryError('');
    shouldScrollToEndRef.current = false;

    if (!chatId) {
      setHistoryLoading(false);
      setHistoryError('대화방 정보를 확인할 수 없습니다.');
      return;
    }

    if (chatId.startsWith('direct_')) {
      try {
        const response = await apiClient.getChatMessages(chatId);
        const nextMessages = (response?.items || []).map((message) =>
          normalizeHistoryMessage(message, currentActivityAccountId),
        );
        setMessages(nextMessages);
      } catch {
        setMessages([]);
      }
      setHistoryLoading(false);
      setHistoryError('');
      return;
    }
    if (!currentActivityAccountId) {
      setHistoryLoading(false);
      setHistoryError('활성 프로필 정보를 확인할 수 없습니다.');
      return;
    }

    setHistoryLoading(true);
    try {
      const response = await apiClient.getChatMessages(chatId);
      const nextMessages = response.items.map((message) =>
        normalizeHistoryMessage(message, currentActivityAccountId),
      );

      if (historyRequestRef.current === requestId) {
        shouldScrollToEndRef.current = true;
        setMessages((currentMessages) => {
          const historyIds = new Set(
            nextMessages.map((message) => message.id),
          );

          const currentOnlyMessages = currentMessages.filter(
            (message) =>
              message?.id &&
              !historyIds.has(message.id),
          );

          return [...nextMessages, ...currentOnlyMessages];
        });
        setNextCursor(response.nextCursor || null);
        try {
          apiClient.markChatRead(chatId).catch(() => {});
          if (socketRef.current?.connected && socketAuthReadyRef.current) {
            socketRef.current.emit(CHAT_SOCKET_EVENTS.READ, { chatId });
          }
        } catch {}
      }
    } catch (error) {
      if (historyRequestRef.current === requestId) {
        const errorMsg = error?.response?.data?.message || error?.message || '';
        if (typeof errorMsg === 'string' && (errorMsg.includes('포인트가 부족합니다') || errorMsg.includes('부족합니다'))) {
          Alert.alert(
            '꿀떡 부족',
            '1:1 채팅방 참여에 필요한 꿀떡이 부족합니다.\n\n꿀떡 충전소로 이동하시겠습니까?',
            [
              { text: '닫기', style: 'cancel', onPress: () => navigation.goBack() },
              {
                text: '충전하러 가기',
                onPress: () => {
                  navigation.goBack();
                  navigation.navigate('Shop');
                },
              },
            ]
          );
        }
        setHistoryError(errorMsg || '대화 내역을 불러오지 못했습니다.');
      }
    } finally {
      if (historyRequestRef.current === requestId) {
        setHistoryLoading(false);
      }
    }
  }, [chatId, currentActivityAccountId]);

  const loadOlderHistory = useCallback(async () => {
    if (
      !chatId ||
      !currentActivityAccountId ||
      !nextCursor ||
      historyLoading ||
      historyError ||
      loadingOlder
    ) {
      return;
    }

    const requestId = historyRequestRef.current;
    const cursor = nextCursor;
    setLoadingOlder(true);
    setOlderHistoryError('');

    try {
      const response = await apiClient.getChatMessages(chatId, cursor);
      const olderMessages = response.items.map((message) =>
        normalizeHistoryMessage(message, currentActivityAccountId),
      );

      if (historyRequestRef.current === requestId) {
        setMessages((currentMessages) => {
          const currentIds = new Set(currentMessages.map((message) => message.id));
          const pageIds = new Set();
          const uniqueOlderMessages = olderMessages.filter((message) => {
            if (currentIds.has(message.id) || pageIds.has(message.id)) return false;
            pageIds.add(message.id);
            return true;
          });
          return [...uniqueOlderMessages, ...currentMessages];
        });
        setNextCursor(response.nextCursor || null);
      }
    } catch (error) {
      if (historyRequestRef.current === requestId) {
        setOlderHistoryError(
          error?.message || '이전 대화를 불러오지 못했습니다.',
        );
      }
    } finally {
      if (historyRequestRef.current === requestId) {
        setLoadingOlder(false);
      }
    }
  }, [
    chatId,
    currentActivityAccountId,
    nextCursor,
    historyLoading,
    historyError,
    loadingOlder,
  ]);

  useEffect(() => {
    loadHistory();
    return () => {
      historyRequestRef.current += 1;
    };
  }, [loadHistory]);

  useEffect(() => {
    clearRemoteTypingTimer();
    setIsCounterpartTyping(false);

    const normalizedToken =
      typeof authToken === 'string'
        ? authToken.trim()
        : '';

    if (!normalizedToken || !chatId || !currentActivityAccountId) {
      return undefined;
    }

    const socket = createChatSocket(normalizedToken);
    socketRef.current = socket;
    socketAuthReadyRef.current = false;
    localTypingSentRef.current = false;

    const handleAuthReady = (payload) => {
      if (payload?.ok !== true) return;

      socketAuthReadyRef.current = true;
      localTypingSentRef.current = false;
      socket.emit(CHAT_SOCKET_EVENTS.JOIN, {
        chatId,
        userId: currentActivityAccountId,
        nickname: currentNickname,
      });

      if (localTypingActiveRef.current && emitTyping(true)) {
        localTypingSentRef.current = true;
      }
    };

    const handleConnect = () => {
      if (chatId) {
        socket.emit(CHAT_SOCKET_EVENTS.JOIN, {
          chatId,
          userId: currentActivityAccountId,
          nickname: currentNickname,
        });
        socket.emit(CHAT_SOCKET_EVENTS.READ, {
          chatId,
          readerId: currentActivityAccountId,
          readerAccountId: currentActivityAccountId,
        });
        try { apiClient.markChatRead(chatId).catch(() => {}); } catch {}
      }
    };

    const handleRealtimeMessage = (message) => {
      if (message?.chatId !== chatId) return;

      try {
        const nextMessage = normalizeHistoryMessage(
          message,
          currentActivityAccountId,
        );

        appendUniquePersistedMessage(nextMessage);

        if (nextMessage.sender === 'other') {
          setMessages((currentMessages) =>
            currentMessages.map((msg) =>
              msg.sender === 'me' && !msg.readAt ? { ...msg, readAt: new Date().toISOString() } : msg,
            ),
          );
          try {
            apiClient.markChatRead(chatId).catch(() => {});
            if (socket.connected) {
              socket.emit(CHAT_SOCKET_EVENTS.READ, {
                chatId,
                readerId: currentActivityAccountId,
                readerAccountId: currentActivityAccountId,
              });
            }
          } catch {}

          if (nextMessage.type === 'gift' || nextMessage.backendType === 'gift') {
            const g = nextMessage.gift;
            giftOverlayRef.current?.enqueueGift({
              giftId: g?.id || 'gift',
              giftName: g?.name || '선물',
              name: g?.name || '선물',
              amount: g?.amount || g?.pricePoints || 0,
              pricePoints: g?.amount || g?.pricePoints || 0,
              animationUrl: g?.animationUrl || null,
              animationType: g?.animationType || (g?.name?.includes('폭죽') ? 'fireworks' : g?.name?.includes('하트') ? '3d_heart' : 'none'),
              thumbnailUrl: g?.thumbnailUrl || null,
              icon: g?.icon || null,
              senderNickname: user?.name || user?.profile?.nickname || '상대방',
              senderName: user?.name || user?.profile?.nickname || '상대방',
            });
            fetchMyPoints();
          }
        }

        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: true });
        }, 100);
      } catch {
        // Ignore malformed realtime payloads without affecting HTTP chat flows.
      }
    };

    const handleRealtimeTyping = (payload) => {
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return;
      if (payload.chatId !== chatId || typeof payload.typing !== 'boolean') return;

      const senderAccountId =
        typeof payload.senderAccountId === 'string'
          ? payload.senderAccountId.trim()
          : '';
      if (!senderAccountId || senderAccountId === currentActivityAccountId) return;
      if (hasCounterpartIdentityConflict) return;
      if (counterpartAccountId && senderAccountId !== counterpartAccountId) return;

      clearRemoteTypingTimer();
      if (!payload.typing) {
        setIsCounterpartTyping(false);
        return;
      }

      setIsCounterpartTyping(true);
      remoteTypingTimerRef.current = setTimeout(() => {
        setIsCounterpartTyping(false);
        remoteTypingTimerRef.current = null;
      }, REMOTE_TYPING_EXPIRY_MS);
    };

    const handleRealtimeRead = (payload) => {
      if (!payload || payload.chatId !== chatId) return;
      const readerId =
        (typeof payload.readerAccountId === 'string' && payload.readerAccountId.trim())
          || (typeof payload.readerId === 'string' && payload.readerId.trim())
          || '';
      if (!readerId || readerId !== currentActivityAccountId) {
        const readAt = payload.readAt || new Date().toISOString();
        setMessages((currentMessages) =>
          currentMessages.map((msg) =>
            msg.sender === 'me' && !msg.readAt ? { ...msg, readAt } : msg,
          ),
        );
      }
    };

    const handleRoomDeleted = (payload) => {
      const deletedId = payload?.chatId || payload?.id;
      if (deletedId && String(deletedId) === String(chatId)) {
        Alert.alert(
          '🚪 대화방 종료',
          '대화 상대방이 퇴장하여 1:1 대화방이 종료되었습니다.',
          [
            {
              text: '확인',
              onPress: () => {
                removeChatRoom(chatId);
                navigation.goBack();
              },
            },
          ]
        );
      }
    };

    const handleAdminWarning = (payload) => {
      if (payload?.message) {
        Alert.alert(
          '⚠️ 관리자 주의 경고',
          payload.message,
          [{ text: '확인' }]
        );
      }
    };

    const handleUserRestricted = (payload) => {
      if (payload?.message) {
        Alert.alert(
          '🚫 계정 이용 제한 안내',
          payload.message,
          [
            {
              text: '확인',
              onPress: () => {
                removeChatRoom(chatId);
                navigation.goBack();
              },
            },
          ]
        );
      }
    };

    socket.on('connect', handleConnect);
    socket.on(CHAT_SOCKET_EVENTS.AUTH_READY, handleAuthReady);
    socket.on(CHAT_SOCKET_EVENTS.MESSAGE, handleRealtimeMessage);
    socket.on(CHAT_SOCKET_EVENTS.TYPING, handleRealtimeTyping);
    socket.on(CHAT_SOCKET_EVENTS.READ, handleRealtimeRead);
    socket.on(CHAT_SOCKET_EVENTS.ROOM_DELETED, handleRoomDeleted);
    socket.on('chat:admin_warning', handleAdminWarning);
    socket.on('chat:user_restricted', handleUserRestricted);
    socket.connect();

    return () => {
      clearLocalTypingTimer();
      clearRemoteTypingTimer();
      if (
        socket.connected &&
        socketAuthReadyRef.current &&
        localTypingSentRef.current
      ) {
        socket.emit(CHAT_SOCKET_EVENTS.TYPING, {
          chatId,
          typing: false,
        });
      }
      localTypingActiveRef.current = false;
      localTypingSentRef.current = false;
      socketAuthReadyRef.current = false;

      if (socket.connected) {
        socket.emit(CHAT_SOCKET_EVENTS.LEAVE, {
          chatId,
        });
      }

      socket.off('connect', handleConnect);
      socket.off(
        CHAT_SOCKET_EVENTS.AUTH_READY,
        handleAuthReady,
      );
      socket.off(
        CHAT_SOCKET_EVENTS.MESSAGE,
        handleRealtimeMessage,
      );
      socket.off(
        CHAT_SOCKET_EVENTS.TYPING,
        handleRealtimeTyping,
      );
      socket.off(
        CHAT_SOCKET_EVENTS.READ,
        handleRealtimeRead,
      );
      socket.off(
        CHAT_SOCKET_EVENTS.ROOM_DELETED,
        handleRoomDeleted,
      );
      socket.off('chat:admin_warning', handleAdminWarning);
      socket.off('chat:user_restricted', handleUserRestricted);
      socket.disconnect();
      if (socketRef.current === socket) {
        socketRef.current = null;
      }
    };
  }, [
    authToken,
    chatId,
    currentActivityAccountId,
    counterpartAccountId,
    hasCounterpartIdentityConflict,
    appendUniquePersistedMessage,
    clearLocalTypingTimer,
    clearRemoteTypingTimer,
    emitTyping,
  ]);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showListener = Keyboard.addListener(showEvent, (e) => {
      const h = e?.endCoordinates?.height || 0;
      setKeyboardHeight(h);
      setKeyboardVisible(true);
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 80);
    });
    const hideListener = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
      setKeyboardVisible(false);
      setIsInputFocused(false);
    });

    return () => {
      showListener.remove();
      hideListener.remove();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      const parent = navigation.getParent();
      parent?.setOptions({
        tabBarStyle: { display: 'none' },
      });
      
      return () => {
        parent?.setOptions({ tabBarStyle: undefined });
      };
    }, [navigation])
  );

    useEffect(() => {
    if (typeof route?.params?.isFavorite === 'boolean') {
      setIsFavorite(route.params.isFavorite);
    }
  }, [route?.params?.isFavorite]);

  const formatPoints = useCallback((amount) => {
    const numeric = Number(amount);
    if (!Number.isFinite(numeric)) return '0';
    try {
      if (typeof Intl !== 'undefined' && typeof Intl.NumberFormat === 'function') {
        return new Intl.NumberFormat('ko-KR').format(numeric);
      }
    } catch (error) {
      console.warn('Intl format failed:', error);
    }
    return Math.round(numeric)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }, []);

  const appendMessage = useCallback((message = {}) => {
    const { sender = 'me', timestamp, ...rest } = message;
    const resolvedTimestamp =
      timestamp ??
      new Date().toLocaleTimeString('ko-KR', {
        hour: '2-digit',
        minute: '2-digit',
      });

    setMessages((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
        sender,
        timestamp: resolvedTimestamp,
        ...rest,
      },
    ]);

    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);
      }, []);

  const appendMediaMessage = useCallback(
    async (asset) => {
      if (!asset?.uri || !chatId || !currentActivityAccountId) return;
      const assetType = (asset?.type || '').toLowerCase();
      const mediaType = assetType.includes('video') ? 'video' : 'image';
      const clientMessageId = uuid.v4();

      setUploadingMedia(true);
      try {
        const uploadResult = await apiClient.uploadChatMedia(asset);
        const mediaUrl = uploadResult?.url || asset.uri;

        const confirmedMessage = await apiClient.sendChatMessage({
          chatId,
          content: mediaUrl,
          type: mediaType,
          clientMessageId,
          senderAccountId: currentActivityAccountId,
        });

        const normalized = normalizeHistoryMessage(
          confirmedMessage,
          currentActivityAccountId,
        );
        normalized.sender = 'me';
        normalized.senderAccountId = currentActivityAccountId;
        appendUniquePersistedMessage(normalized);

        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: true });
        }, 100);
      } catch (error) {
        Alert.alert(
          '전송 실패',
          error?.message || '사진/동영상을 전송하지 못했습니다. 다시 시도해 주세요.',
        );
      } finally {
        setUploadingMedia(false);
      }
    },
    [chatId, currentActivityAccountId, appendUniquePersistedMessage]
  );

  const ensureCameraPermission = useCallback(async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('권한 필요', '카메라 접근을 허용해 주세요. 설정에서 권한을 변경할 수 있습니다.');
      return false;
    }
    return true;
  }, []);

  const ensureLibraryPermission = useCallback(async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('권한 필요', '앨범 접근 권한이 필요합니다. 설정에서 권한을 허용해 주세요.');
      return false;
    }
    return true;
  }, []);

  const handleLaunchCamera = useCallback(
    async (mode) => {
      setCameraModeVisible(false);
      const hasPermission = await ensureCameraPermission();
      if (!hasPermission) return;

      try {
        const result = await ImagePicker.launchCameraAsync({
          mediaTypes:
            mode === 'video'
              ? ImagePicker.MediaTypeOptions?.Videos ?? ['videos']
              : ImagePicker.MediaTypeOptions?.Images ?? ['images'],
          quality: 1,
          videoMaxDuration: 60,
        });

        if (!result.canceled && Array.isArray(result.assets)) {
          result.assets.forEach(appendMediaMessage);
        }
      } catch (error) {
        console.error('Camera launch error:', error);
        Alert.alert('오류', '카메라를 여는 중 문제가 발생했습니다.');
      }
    },
    [appendMediaMessage, ensureCameraPermission]
  );

  const handlePickFromLibrary = useCallback(async () => {
    setKeyboardVisible(false);
    setAttachSheetVisible(false);
    const hasPermission = await ensureLibraryPermission();
    if (!hasPermission) return;

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions?.All ?? ['images', 'videos'],
        allowsMultipleSelection: true,
        quality: 1,
      });

      if (!result.canceled && Array.isArray(result.assets)) {
        result.assets.forEach(appendMediaMessage);
      }
    } catch (error) {
      console.error('Library pick error:', error);
      Alert.alert('오류', '앨범을 여는 중 문제가 발생했습니다.');
    }
  }, [appendMediaMessage, ensureLibraryPermission]);

  const handleOpenCameraOptions = useCallback(() => {
    setKeyboardVisible(false);
    setAttachSheetVisible(false);
    setCameraModeVisible(true);
  }, []);

  const handleOpenGiftSheet = useCallback(() => {
    Keyboard.dismiss();
    setKeyboardVisible(false);
    setAttachSheetVisible(false);

    if (isWaiting || !hasRealCounterpart) {
      Alert.alert(
        '선물하기 안내',
        '현재 대화방에 상대방이 없습니다.\n상대방이 입장한 후 호감 표시로 선물을 보내실 수 있습니다.',
      );
      return;
    }

    fetchMyPoints();
    setGiftPickerVisible(true);
  }, [fetchMyPoints, isWaiting, hasRealCounterpart]);

  const handleToggleFavorite = useCallback(() => {
    setOptionsVisible(false);
    setIsFavorite((prev) => {
      const next = !prev;
      route?.params?.onToggleFavorite?.(next);
      navigation.setParams({ isFavorite: next });
      Alert.alert(
        '즐겨찾기',
        next
          ? `${headerDisplayName}님을 즐겨찾기에 추가했어요.`
          : `${headerDisplayName}님을 즐겨찾기에서 삭제했어요.`
      );
      return next;
    });
  }, [navigation, route?.params, headerDisplayName]);

  const handleSendGift = useCallback(
    async (gift) => {
      if (!gift?.id || !chatId || !currentActivityAccountId) return;
      if (isWaiting || !hasRealCounterpart) {
        Alert.alert('선물 전송 불가', '대화 상대방이 없습니다. 상대방이 입장한 후 선물을 보내실 수 있습니다.');
        return;
      }

      const targetReceiverId = (user?.id && user.id !== currentActivityAccountId) ? user.id : counterpartAccountId;
      if (!targetReceiverId || targetReceiverId === currentActivityAccountId) {
        Alert.alert('선물 전송 불가', '본인에게는 선물을 보낼 수 없습니다.');
        return;
      }

      const clientMessageId = uuid.v4();
      const giftPoints = gift.amount || gift.pricePoints || 0;
      const giftName = gift.name || '선물';
      const giftIcon = gift.icon || gift.thumbnailUrl || null;

      try {
        const response = await apiClient.sendChatGift({
          chatId,
          giftId: gift.id,
          giftName,
          points: giftPoints,
          icon: giftIcon,
          clientMessageId,
          senderAccountId: currentActivityAccountId,
          senderNickname: authUser?.nickname || authUser?.name || '나',
          receiverId: targetReceiverId,
          targetUserId: targetReceiverId,
        });

        const confirmedMessage = response?.message || response?.data;
        if (confirmedMessage && typeof confirmedMessage === 'object') {
          const normalized = normalizeHistoryMessage(
            confirmedMessage,
            currentActivityAccountId,
          );
          normalized.sender = 'me';
          normalized.senderAccountId = currentActivityAccountId;
          appendUniquePersistedMessage(normalized);
        } else {
          // 낙관적 선물 메시지 즉시 등록
          appendUniquePersistedMessage({
            id: clientMessageId,
            chatId,
            sender: 'me',
            senderAccountId: currentActivityAccountId,
            text: `🎁 [선물] ${giftName} (${giftPoints} 꿀떡)을 선물했습니다!`,
            timestamp: formatMessageTime(new Date()),
            type: 'gift',
            backendType: 'gift',
            gift: {
              id: gift.id,
              name: giftName,
              amount: giftPoints,
              icon: giftIcon,
            },
          });
        }

        if (response?.spendableBalance !== undefined) {
          setMyPoints(Number(response.spendableBalance));
        } else {
          setMyPoints((prev) => Math.max(0, prev - giftPoints));
        }
        setGiftPickerVisible(false);

        // 로컬 3D 이펙트 렌더링
        giftOverlayRef.current?.enqueueGift({
          giftId: gift.id,
          giftName,
          name: giftName,
          amount: giftPoints,
          pricePoints: giftPoints,
          animationUrl: gift.animationUrl,
          animationType: gift.animationType || (giftName.includes('폭죽') ? 'fireworks' : giftName.includes('하트') ? '3d_heart' : 'none'),
          thumbnailUrl: giftIcon,
          icon: giftIcon,
          senderNickname: authUser?.displayName || authUser?.profile?.nickname || '나',
          senderName: authUser?.displayName || authUser?.profile?.nickname || '나',
        });

        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: true });
        }, 100);
      } catch (error) {
        Alert.alert(
          '선물 전송 실패',
          error?.message || '선물을 전송하지 못했습니다. 보유 꿀떡을 확인해 주세요.',
        );
      }
    },
    [chatId, currentActivityAccountId, appendUniquePersistedMessage, authUser]
  );

  const sendMessage = async () => {
    if (sendingMessage) return;
    const content = inputText.trim();
    if (
      !content ||
      !chatId ||
      !currentActivityAccountId ||
      historyLoading ||
      historyError
    ) {
      return;
    }

    clearLocalTypingTimer();
    localTypingActiveRef.current = false;
    if (localTypingSentRef.current) {
      emitTyping(false);
    }
    localTypingSentRef.current = false;

    setSendingMessage(true);
    try {
      const clientMessageId = uuid.v4();
      const pendingMessage =
        pendingMessageRef.current?.chatId === chatId &&
        pendingMessageRef.current?.content === content
          ? pendingMessageRef.current
          : {
              chatId,
              content,
              clientMessageId,
              senderAccountId: currentActivityAccountId,
            };
      pendingMessageRef.current = pendingMessage;

      const sent = await apiClient.sendChatMessage(pendingMessage);

      const nextMessage = {
        id: sent?.id || clientMessageId,
        chatId: chatId,
        sender: 'me',
        senderAccountId: currentActivityAccountId,
        text: sent?.content || content,
        timestamp: formatMessageTime(sent?.createdAt || new Date()),
        type: 'text',
        backendType: sent?.type || 'text',
      };

      appendUniquePersistedMessage(nextMessage);
      pendingMessageRef.current = null;
      setInputText('');
      inputTextRef.current = '';
      Keyboard.dismiss();
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch (error) {
      Alert.alert(
        '메시지 전송 실패',
        error?.message || '메시지를 전송하지 못했습니다.',
      );
    } finally {
      setSendingMessage(false);
    }
  };

  useEffect(() => {
    if (!isUsedTradeRoom || !chatId) return;
    let mounted = true;
    apiClient
      .getRoomTradeState(chatId, currentActivityAccountId)
      .then((res) => {
        if (mounted && res) {
          if (res.tradeStatus) setTradeStatus(res.tradeStatus);
          if (res.role && res.role !== 'NONE') setTradeRole(res.role);
          else if (res.sellerId && currentActivityAccountId) {
            setTradeRole(res.sellerId === currentActivityAccountId ? 'SELLER' : 'BUYER');
          }
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [isUsedTradeRoom, chatId]);

  const handleRequestEscrow = async ({ agreedPrice, includeShipping, shippingFee }) => {
    if (!chatId || tradeActionBusy) return;
    try {
      setTradeActionBusy(true);
      const res = await apiClient.requestTradeEscrow(chatId, {
        userId: currentActivityAccountId,
        peerId: counterpartAccountId || user?.id,
        peerName: user?.name,
        usedProductId,
        productTitle: marketOrder?.title || marketOrder?.productTitle || '중고거래 상품',
        productPrice: marketOrder?.price || agreedPrice,
        productImage: marketOrder?.productImage || null,
        agreedPrice,
        includeShipping,
        shippingFee,
      });
      const msg = res?.message || res?.data;
      if (msg) {
        appendUniquePersistedMessage(normalizeMessage(msg, currentActivityAccountId, user?.name));
      }
      setTradeStatus('REQUESTED');
      setEscrowRequestModalVisible(false);
    } catch (err) {
      Alert.alert('요청 실패', err?.message || '안전결제 요청을 보내지 못했습니다.');
    } finally {
      setTradeActionBusy(false);
    }
  };

  const handlePayEscrow = async (meta) => {
    if (!chatId || tradeActionBusy) return;
    try {
      setTradeActionBusy(true);
      const res = await apiClient.payTradeEscrow(chatId, {
        userId: currentActivityAccountId,
        usedProductId: meta?.usedProductId || usedProductId,
        totalAmount: meta?.totalAmount || marketOrder?.price,
        agreedPrice: meta?.agreedPrice || marketOrder?.price,
        sellerId: meta?.sellerId || counterpartAccountId,
        productTitle: meta?.productTitle || marketOrder?.title,
      });
      const msg = res?.message || res?.data;
      if (msg) {
        appendUniquePersistedMessage(normalizeMessage(msg, currentActivityAccountId, user?.name));
      }
      setTradeStatus('PAID');
    } catch (err) {
      Alert.alert('결제 실패', err?.message || '안전결제 처리에 실패했습니다.');
    } finally {
      setTradeActionBusy(false);
    }
  };

  const handleRegisterShipment = async ({ courierCode, courierName, trackingNumber }) => {
    if (!chatId || tradeActionBusy) return;
    try {
      setTradeActionBusy(true);
      const res = await apiClient.registerTradeShipment(chatId, {
        userId: currentActivityAccountId,
        usedProductId,
        productTitle: marketOrder?.title || marketOrder?.productTitle,
        courierCode,
        courierName,
        trackingNumber,
      });
      const msg = res?.message || res?.data;
      if (msg) {
        appendUniquePersistedMessage(normalizeMessage(msg, currentActivityAccountId, user?.name));
      }
      setTradeStatus('SHIPPED');
      setShipmentModalVisible(false);
    } catch (err) {
      Alert.alert('송장 등록 실패', err?.message || '송장을 등록하지 못했습니다.');
    } finally {
      setTradeActionBusy(false);
    }
  };

  const handleConfirmPurchase = async (meta) => {
    if (!chatId || tradeActionBusy) return;
    try {
      setTradeActionBusy(true);
      const res = await apiClient.confirmTradePurchase(chatId, {
        userId: currentActivityAccountId,
        usedProductId: meta?.usedProductId || usedProductId,
        sellerId: meta?.sellerId || counterpartAccountId,
        totalAmount: meta?.totalAmount || marketOrder?.price,
        productTitle: meta?.productTitle || marketOrder?.title,
      });
      const msg = res?.message || res?.data;
      if (msg) {
        appendUniquePersistedMessage(normalizeMessage(msg, currentActivityAccountId, user?.name));
      }
      setTradeStatus('CONFIRMED');
    } catch (err) {
      Alert.alert('구매확정 실패', err?.message || '구매확정을 처리하지 못했습니다.');
    } finally {
      setTradeActionBusy(false);
    }
  };

  const handleSubmitTradeReview = async ({ rating, tags, comment }) => {
    if (!chatId || tradeActionBusy) return;
    try {
      setTradeActionBusy(true);
      const res = await apiClient.submitTradeReview(chatId, {
        userId: currentActivityAccountId,
        usedProductId,
        targetUserId: counterpartAccountId || user?.id,
        rating,
        tags,
        comment,
      });
      const msg = res?.message || res?.data;
      if (msg) {
        appendUniquePersistedMessage(normalizeMessage(msg, currentActivityAccountId, user?.name));
      }
      setReviewModalVisible(false);
    } catch (err) {
      Alert.alert('후기 등록 실패', err?.message || '거래후기를 등록하지 못했습니다.');
    } finally {
      setTradeActionBusy(false);
    }
  };

  const openReport = () => {
    setOptionsVisible(false);
    setReportVisible(true);
  };

  const handleBlockUser = () => {
    if (blocking) return;

    const participantTarget = resolveParticipantTarget(user, route?.params);
    if (!participantTarget) {
      setOptionsVisible(false);
      Alert.alert('차단 실패', '차단할 회원 정보를 찾을 수 없습니다.');
      return;
    }

    setOptionsVisible(false);

    Alert.alert(
      '회원 차단',
      '이 회원을 차단하시겠습니까?',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '차단',
          style: 'destructive',
          onPress: async () => {
            setBlocking(true);

            try {
              await apiClient.blockUser(
                participantTarget.targetUserId
                  ? { blockedUserId: participantTarget.targetUserId }
                  : { targetAccountId: participantTarget.targetAccountId },
              );
              Alert.alert('차단 완료', '회원이 차단되었습니다.', [
                {
                  text: '확인',
                  onPress: () => navigation.goBack(),
                },
              ]);
            } catch (error) {
              Alert.alert(
                '차단 실패',
                error?.message || '회원을 차단하지 못했습니다.',
              );
            } finally {
              setBlocking(false);
            }
          },
        },
      ],
    );
  };

  const submitReport = async () => {
    if (reporting) return;

    const reason = reportText.trim();
    if (!reason) {
      Alert.alert('알림', '신고 내용을 입력해 주세요.');
      return;
    }

    const participantTarget = resolveParticipantTarget(user, route?.params);
    if (!participantTarget) {
      Alert.alert('신고 실패', '신고할 회원 정보를 찾을 수 없습니다.');
      return;
    }

    setReporting(true);

    try {
      await apiClient.reportUser({ ...participantTarget, reason });

      setReportVisible(false);
      setReportText('');
      Alert.alert('신고 완료', '신고가 정상적으로 접수되었습니다.');
    } catch (error) {
      Alert.alert(
        '신고 실패',
        error?.message || '신고를 접수하지 못했습니다.',
      );
    } finally {
      setReporting(false);
    }
  };

  const renderMessage = ({ item, index }) => {
        if (item.type === 'date') {
      return (
        <View style={styles.daySeparator}>
          <Text style={styles.daySeparatorText}>{item.text}</Text>
        </View>
      );
    }

    const isMe = item.sender === 'me';
    const bubbleStyles = [
      styles.messageBubble,
      isMe ? styles.myMessageBubble : styles.otherMessageBubble,
    ];

    if (item.type === 'media') {
      bubbleStyles.push(styles.mediaMessageBubble);
    }

    if (item.type === 'gift') {
      bubbleStyles.push(styles.giftMessageBubble);
    }

    // 카카오톡 규칙: 상대방이 이후에 직접 답장을 보냈다면 이전 내 글은 100% 읽음 처리 ('1' 제거)
    let isUnread = isMe && !item.readAt;
    if (isUnread && Array.isArray(messages)) {
      const hasLaterOtherReply = messages.slice(index + 1).some(
        (laterMsg) => laterMsg && (laterMsg.sender === 'other' || (!laterMsg.isMe && laterMsg.sender !== 'me' && laterMsg.type !== 'date' && laterMsg.sender !== 'system'))
      );
      if (hasLaterOtherReply) {
        isUnread = false;
      }
    }

    const renderBubbleContent = () => {
      if (item.type === 'media' && item.media?.uri) {
        if (item.mediaType === 'video') {
          return (
            <View style={styles.videoAttachmentContainer}>
              <ChatVideoAttachment uri={item.media.uri} />
            </View>
          );
        }

        return (
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => setPreviewImageUri(item.media.uri)}
          >
            <Image
              source={{ uri: item.media.uri }}
              style={styles.imageAttachment}
              resizeMode="cover"
            />
          </TouchableOpacity>
        );
      }

      if (item.type === 'gift' && item.gift) {
        const giftTextColor = isMe ? '#1F2937' : '#0F172A';
        const giftAccentColor = isMe ? '#92400E' : colors.primary;
        const giftAmount = item.gift.amount ?? item.gift.pricePoints ?? item.gift.points ?? 0;
        const thumbUrl = item.gift.thumbnailUrl || item.gift.icon;
        const isVip = item.gift.animationType === 'alpha_video' || giftAmount >= 15000;

        return (
          <View
            style={[
              styles.giftCardCapsule,
              isMe ? styles.myGiftCardCapsule : styles.otherGiftCardCapsule,
            ]}
          >
            <View
              style={[
                styles.giftCardThumbBox,
                isMe ? styles.myGiftCardThumbBox : styles.otherGiftCardThumbBox,
              ]}
            >
              {thumbUrl ? (
                <Image
                  source={{ uri: thumbUrl }}
                  style={styles.giftCardThumbImage}
                  resizeMode="contain"
                />
              ) : (
                <Ionicons name="gift" size={24} color={giftAccentColor} />
              )}
            </View>
            <View style={styles.giftCardInfoCol}>
              <View style={styles.giftCardTitleRow}>
                <Text style={[styles.giftCardTitle, { color: giftTextColor }]} numberOfLines={1}>
                  {item.gift.name || '선물'}
                </Text>
                {isVip && (
                  <View style={styles.gift3DBadge}>
                    <Text style={styles.gift3DBadgeText}>VIP</Text>
                  </View>
                )}
              </View>
              <Text style={[styles.giftCardPointsText, { color: giftAccentColor }]} numberOfLines={1}>
                {giftAmount ? `${formatPoints(giftAmount)}P ` : ''}선물 {isMe ? '보냄' : '도착'} 🎁
              </Text>
            </View>
          </View>
        );
      }

      if (item.type === 'trade_card') {
        return (
          <TradeBubbleCard
            type={item.backendType}
            meta={item.meta || {}}
            isMe={isMe}
            tradeStatus={tradeStatus}
            tradeRole={tradeRole}
            busy={tradeActionBusy}
            onPayEscrow={handlePayEscrow}
            onOpenShipment={() => setShipmentModalVisible(true)}
            onConfirmPurchase={handleConfirmPurchase}
            onOpenReview={() => setReviewModalVisible(true)}
          />
        );
      }

      return (
        <Text
          style={[
            styles.messageText,
            isMe ? styles.myMessageText : styles.otherMessageText,
          ]}
        >
          {item.text}
        </Text>
      );
    };

    if (isMe) {
      return (
        <View style={styles.myMessageContainer}>
          <View style={styles.myTimeBadgeCol}>
            {isUnread && (
              <Text style={styles.kakaoUnreadNum}>1</Text>
            )}
            <Text style={styles.kakaoTimeText}>{item.timestamp}</Text>
          </View>
          {item.type === 'gift' || item.type === 'trade_card' ? (
            renderBubbleContent()
          ) : (
            <TouchableOpacity
              activeOpacity={0.88}
              onLongPress={() => handleMessageLongPress(item)}
              style={[styles.messageBubble, styles.myMessageBubble]}
            >
              {renderBubbleContent()}
            </TouchableOpacity>
          )}
        </View>
      );
    }

    return (
      <View style={styles.otherMessageContainer}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => {
            if (user?.id || counterpartAccountId) {
              navigation.navigate('ProfileDetail', {
                profile: {
                  id: user.id || counterpartAccountId,
                  targetUserId: user.id || counterpartAccountId,
                  targetAccountId: counterpartAccountId,
                  name: user.name,
                  avatar: user.avatar,
                  location: user.location,
                  headline: user.headline,
                },
              });
            }
          }}
        >
          <Avatar
            name={item.senderName || resolvedCounterpartName}
            size={38}
            shape="circle"
            uri={item.senderAvatar || resolvedCounterpartAvatar}
            style={styles.messageAvatar}
          />
        </TouchableOpacity>
        <View style={styles.otherMessageCol}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              if (user?.id || counterpartAccountId) {
                navigation.navigate('ProfileDetail', {
                  profile: {
                    id: user.id || counterpartAccountId,
                    targetUserId: user.id || counterpartAccountId,
                    targetAccountId: counterpartAccountId,
                    name: item.senderName || resolvedCounterpartName,
                    avatar: item.senderAvatar || resolvedCounterpartAvatar,
                    location: user.location,
                    headline: user.headline,
                  },
                });
              }
            }}
          >
            <Text style={styles.otherAuthorName}>{item.senderName || resolvedCounterpartName}</Text>
          </TouchableOpacity>
          <View style={styles.otherBubbleRow}>
            {item.type === 'gift' || item.type === 'trade_card' ? (
              renderBubbleContent()
            ) : (
              <TouchableOpacity
                activeOpacity={0.88}
                onLongPress={() => handleMessageLongPress(item)}
                style={[styles.messageBubble, styles.otherMessageBubble]}
              >
                {renderBubbleContent()}
              </TouchableOpacity>
            )}
            <View style={styles.otherTimeBadgeCol}>
              <Text style={styles.kakaoTimeText}>{item.timestamp}</Text>
            </View>
          </View>
        </View>
      </View>
    );
  };

  const renderGiftOption = ({ item }) => (
    <TouchableOpacity
      style={styles.giftOptionButton}
      onPress={() => handleSendGift(item)}
    >
      <View style={styles.giftOptionTextWrapper}>
        <Text style={styles.giftOptionAmount}>{formatPoints(item.amount)}P</Text>
        <Text style={styles.giftOptionName}>{item.name}</Text>
        {item.description ? (
          <Text style={styles.giftOptionDescription}>{item.description}</Text>
        ) : null}
      </View>
      <Ionicons name="paper-plane" size={18} color={colors.primary} />
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#B2C7DA" />
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        {/* =================================================================
            1. 카카오톡 채팅방 헤더
            ================================================================= */}
        <View
          style={styles.header}
          onLayout={(event) => {
            const nextHeight = event.nativeEvent.layout.height;
            if (nextHeight !== headerHeight) {
              setHeaderHeight(nextHeight);
            }
          }}
        >
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            hitSlop={8}
          >
            <Ionicons name="arrow-back" size={24} color="#191919" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.headerTitleWrap}
            activeOpacity={0.8}
            onPress={() => {
              if (hasRealCounterpart && (user?.id || counterpartAccountId)) {
                navigation.navigate('ProfileDetail', {
                  profile: {
                    id: user.id || counterpartAccountId,
                    targetUserId: user.id || counterpartAccountId,
                    targetAccountId: counterpartAccountId,
                    name: headerDisplayName,
                    avatar: user.avatar || user.avatarUrl,
                    location: user.location,
                    headline: user.headline,
                  },
                });
              }
            }}
          >
            <Text style={styles.headerTitle} numberOfLines={1}>{headerDisplayName}</Text>
            {headerSubText ? (
              <Text style={styles.typingIndicatorText} numberOfLines={1}>{headerSubText}</Text>
            ) : null}
          </TouchableOpacity>

          <View style={styles.headerRightActions}>
            <TouchableOpacity
              style={styles.headerActionBtn}
              onPress={handleToggleFavorite}
              hitSlop={8}
            >
              <Ionicons
                name={isFavorite ? 'star' : 'star-outline'}
                size={22}
                color={isFavorite ? '#F59E0B' : '#191919'}
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.headerActionBtn}
              onPress={() => setOptionsVisible(true)}
              hitSlop={8}
            >
              <Ionicons name="menu-outline" size={26} color="#191919" />
            </TouchableOpacity>
          </View>
        </View>

        {/* 상거래 전용 거래 톡 상단 고정 바 (마켓 에스크로 연동) */}
        {isUsedTradeRoom && (
          <View style={styles.marketOrderFixedBar}>
            <Image
              source={{
                uri:
                  marketOrder?.productImage ||
                  'https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=600',
              }}
              style={styles.marketOrderThumb}
            />
            <View style={styles.marketOrderTextBox}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View
                  style={{
                    backgroundColor: getTradeStatusLabel(tradeStatus).bg,
                    paddingHorizontal: 7,
                    paddingVertical: 2,
                    borderRadius: 999,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: '700',
                      color: getTradeStatusLabel(tradeStatus).color,
                    }}
                  >
                    {getTradeStatusLabel(tradeStatus).label}
                  </Text>
                </View>
                <Text style={[styles.marketOrderTitle, { flex: 1 }]} numberOfLines={1}>
                  {marketOrder?.title || marketOrder?.productTitle || '거래 물품'}
                </Text>
              </View>
              <Text style={styles.marketOrderPrice}>
                {(marketOrder?.price || 0).toLocaleString()}원
              </Text>
            </View>
            {tradeRole === 'SELLER' ? (
              <TouchableOpacity
                style={[styles.marketOrderBadge, tradeStatus === 'SHIPPED' && { backgroundColor: '#64748B' }]}
                activeOpacity={0.85}
                disabled={tradeStatus === 'SHIPPED'}
                onPress={() => {
                  if (tradeStatus === 'PAID') setShipmentModalVisible(true);
                  else if (tradeStatus === 'CONFIRMED') setReviewModalVisible(true);
                  else setEscrowRequestModalVisible(true);
                }}
              >
                <Ionicons name="shield-checkmark" size={12} color="#FFFFFF" />
                <Text style={styles.marketOrderBadgeText}>
                  {tradeStatus === 'PAID'
                    ? '송장등록'
                    : tradeStatus === 'SHIPPED'
                    ? '구매확정 대기'
                    : tradeStatus === 'CONFIRMED'
                    ? '구매자 후기'
                    : '안전결제 요청'}
                </Text>
              </TouchableOpacity>
            ) : tradeRole === 'BUYER' ? (
              <TouchableOpacity
                style={[
                  styles.marketOrderBadge,
                  (tradeStatus === 'ACTIVE' || tradeStatus === 'PAID') && { backgroundColor: '#64748B' },
                ]}
                activeOpacity={0.85}
                disabled={tradeStatus === 'ACTIVE' || tradeStatus === 'PAID'}
                onPress={() => {
                  if (tradeStatus === 'REQUESTED') handlePayEscrow({});
                  else if (tradeStatus === 'SHIPPED') handleConfirmPurchase({});
                  else if (tradeStatus === 'CONFIRMED') setReviewModalVisible(true);
                }}
              >
                <Ionicons name="shield-checkmark" size={12} color="#FFFFFF" />
                <Text style={styles.marketOrderBadgeText}>
                  {tradeStatus === 'REQUESTED'
                    ? '에스크로 결제'
                    : tradeStatus === 'PAID'
                    ? '발송 준비중'
                    : tradeStatus === 'SHIPPED'
                    ? '구매확정'
                    : tradeStatus === 'CONFIRMED'
                    ? '판매자 후기'
                    : '결제 대기'}
                </Text>
              </TouchableOpacity>
            ) : (
              <View style={[styles.marketOrderBadge, { backgroundColor: '#64748B' }]}>
                <Ionicons name="shield-checkmark" size={12} color="#FFFFFF" />
                <Text style={styles.marketOrderBadgeText}>안전결제</Text>
              </View>
            )}
          </View>
        )}

        {isUsedTradeRoom && bankAccountNudge && (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              backgroundColor: '#FFF1F2',
              borderBottomWidth: 1,
              borderBottomColor: '#FECDD3',
              paddingHorizontal: 14,
              paddingVertical: 8,
            }}
          >
            <Ionicons name="shield-half" size={16} color="#FF3B6B" />
            <Text style={{ flex: 1, fontSize: 12, fontWeight: '600', color: '#9F1239' }}>
              계좌이체 유도 주의! 모꼬 에스크로 안전결제로 안전하게 거래하세요.
            </Text>
            <TouchableOpacity onPress={() => setEscrowRequestModalVisible(true)}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#FF3B6B' }}>안전결제</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* 상대방 대기 안내 배너 */}
        {isWaiting && (
          <View style={styles.waitingNoticeBanner}>
            <Ionicons name="time-outline" size={16} color="#B45309" />
            <Text style={styles.waitingNoticeBannerText}>
              {isMyCreatedRoom
                ? '내가 개설한 1:1 대화방입니다. 상대방이 입장하면 대화와 선물을 나누실 수 있습니다.'
                : '대화 상대방을 기다리는 중입니다.'}
            </Text>
          </View>
        )}

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.chatContainer}
          keyboardVerticalOffset={Platform.OS === 'ios' ? (headerHeight + insets.top) : 0}
        >
          <FlatList
            ref={flatListRef}
            data={messages}
            renderItem={renderMessage}
            keyExtractor={(item) => item.id}
            style={styles.messagesListContainer}
            contentContainerStyle={[
              styles.messagesList,
              { paddingBottom: 16 },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
            onContentSizeChange={() => {
              if (!shouldScrollToEndRef.current) return;
              shouldScrollToEndRef.current = false;
              flatListRef.current?.scrollToEnd({ animated: false });
            }}
            ListHeaderComponent={
              messages.length > 0 && (nextCursor || loadingOlder || olderHistoryError) ? (
                <View style={styles.olderHistoryContainer}>
                  {loadingOlder ? (
                    <>
                      <ActivityIndicator size="small" color="#FEE500" />
                      <Text style={styles.olderHistoryText}>이전 대화를 불러오는 중...</Text>
                    </>
                  ) : olderHistoryError ? (
                    <>
                      <Text style={styles.olderHistoryErrorText}>{olderHistoryError}</Text>
                      <TouchableOpacity
                        style={styles.olderHistoryButton}
                        onPress={loadOlderHistory}
                      >
                        <Text style={styles.olderHistoryButtonText}>다시 시도</Text>
                      </TouchableOpacity>
                    </>
                  ) : (
                    <TouchableOpacity
                      style={styles.olderHistoryButton}
                      onPress={loadOlderHistory}
                    >
                      <Text style={styles.olderHistoryButtonText}>이전 대화 불러오기</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ) : null
            }
            ListEmptyComponent={
              <View style={styles.historyStateContainer}>
                {historyLoading ? (
                  <>
                    <ActivityIndicator size="small" color="#FEE500" />
                    <Text style={styles.historyStateText}>대화 내역을 불러오는 중...</Text>
                  </>
                ) : historyError ? (
                  <>
                    <Text style={styles.historyStateText}>{historyError}</Text>
                    <TouchableOpacity style={styles.historyRetryButton} onPress={loadHistory}>
                      <Text style={styles.historyRetryText}>다시 시도</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <View style={styles.emptyPromptBox}>
                    <Text style={styles.emptyPromptText}>따뜻한 첫 인사를 건네보세요 ✨</Text>
                  </View>
                )}
              </View>
            }
          />

          {uploadingMedia ? (
            <View style={styles.uploadingBar}>
              <ActivityIndicator size="small" color="#191919" />
              <Text style={styles.uploadingText}>사진/동영상을 전송하고 있습니다...</Text>
            </View>
          ) : null}

          {/* =================================================================
              카카오톡 하단 메시지 입력창
              ================================================================= */}
          <View
            style={[
              styles.inputContainer,
              { paddingBottom: isKeyboardVisible ? 8 : Math.max(insets.bottom, 8) },
            ]}
            onLayout={(event) => {
              const nextHeight = event.nativeEvent.layout.height;
              if (nextHeight !== composerHeight) {
                setComposerHeight(nextHeight);
              }
            }}
          >
            <TouchableOpacity
              style={styles.attachButton}
              onPress={() => {
                Keyboard.dismiss();
                setKeyboardVisible(false);
                setAttachSheetVisible(true);
              }}
              hitSlop={6}
            >
              <Ionicons name="add" size={28} color="#707070" />
            </TouchableOpacity>

            <View
              style={[
                styles.inputWrapper,
                (isKeyboardVisible || isInputFocused) && styles.inputWrapperFocused,
              ]}
            >
              <TextInput
                style={styles.textInput}
                placeholder="메시지 입력"
                placeholderTextColor="#999999"
                value={inputText}
                onChangeText={handleInputTextChange}
                onFocus={() => setIsInputFocused(true)}
                onBlur={() => setIsInputFocused(false)}
                multiline
                maxLength={500}
              />
              <TouchableOpacity
                style={styles.emoticonButton}
                onPress={handleOpenGiftSheet}
                hitSlop={6}
              >
                <Ionicons name="gift-outline" size={22} color="#707070" />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[
                styles.sendButton,
                inputText.trim() ? styles.sendButtonActive : styles.sendButtonInactive,
              ]}
              onPress={sendMessage}
              disabled={
                inputText.trim() === '' ||
                sendingMessage ||
                historyLoading ||
                !!historyError ||
                !chatId ||
                !currentActivityAccountId
              }
            >
              {sendingMessage ? (
                <ActivityIndicator size="small" color="#191919" />
              ) : (
                <Ionicons
                  name="arrow-up"
                  size={20}
                  color={inputText.trim() ? '#191919' : '#B8B8B8'}
                />
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>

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

      {/* Gift Picker Bottom Sheet */}
      <GiftPickerSheet
        visible={giftPickerVisible}
        onClose={() => setGiftPickerVisible(false)}
        onSendGift={handleSendGift}
        myPoints={myPoints}
        onGoToShop={() => navigation.navigate('Shop')}
        context="chat"
      />
      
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
      </SafeAreaView>
      {/* Fullscreen 3D Gift Effect Overlay (Floating above the entire chat screen, just like live broadcast) */}
      <GiftEffectOverlay ref={giftOverlayRef} />

      <EscrowRequestModal
        visible={escrowRequestModalVisible}
        defaultPrice={Number(marketOrder?.price || 10000)}
        productTitle={marketOrder?.title || marketOrder?.productTitle || '중고거래 상품'}
        onClose={() => setEscrowRequestModalVisible(false)}
        onSubmit={handleRequestEscrow}
        loading={tradeActionBusy}
      />
      <ShipmentRegisterModal
        visible={shipmentModalVisible}
        onClose={() => setShipmentModalVisible(false)}
        onSubmit={handleRegisterShipment}
        loading={tradeActionBusy}
      />
      <TradeReviewModal
        visible={reviewModalVisible}
        onClose={() => setReviewModalVisible(false)}
        onSubmit={handleSubmitTradeReview}
        loading={tradeActionBusy}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#B2C7DA',
    position: 'relative',
    overflow: 'hidden',
  },
  safeArea: {
    flex: 1,
    backgroundColor: '#B2C7DA',
  },
  header: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    backgroundColor: '#B2C7DA',
  },
  backButton: {
    padding: 4,
    marginRight: 6,
  },
  headerTitleWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#191919',
    letterSpacing: -0.3,
  },
  typingIndicatorText: {
    fontSize: 11,
    color: '#3A506B',
    marginTop: 2,
    fontWeight: '600',
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  headerActionBtn: {
    padding: 4,
  },
  waitingNoticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 16,
    paddingVertical: 9,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#FDE68A',
  },
  waitingNoticeBannerText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#92400E',
    flex: 1,
  },
  chatContainer: {
    flex: 1,
  },
  messagesListContainer: {
    flex: 1,
  },
  messagesList: {
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  historyStateContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    gap: 12,
  },
  historyStateText: {
    fontSize: 13,
    color: '#4B5563',
    textAlign: 'center',
  },
  emptyPromptBox: {
    backgroundColor: 'rgba(0,0,0,0.14)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    alignSelf: 'center',
  },
  emptyPromptText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  historyRetryButton: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#FEE500',
  },
  historyRetryText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#191919',
  },
  olderHistoryContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 16,
    gap: 8,
  },
  olderHistoryText: {
    fontSize: 12,
    color: '#4B5563',
  },
  olderHistoryErrorText: {
    fontSize: 12,
    color: '#EF4444',
    textAlign: 'center',
  },
  olderHistoryButton: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  olderHistoryButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#191919',
  },
  // 카카오톡 메시지 컨테이너 & 배치
  myMessageContainer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
    marginBottom: 8,
    alignSelf: 'flex-end',
    maxWidth: '82%',
  },
  myTimeBadgeCol: {
    alignItems: 'flex-end',
    marginRight: 5,
    marginBottom: 2,
  },
  kakaoUnreadNum: {
    fontSize: 10,
    fontWeight: '900',
    color: '#FEE500',
    marginBottom: 2,
    textShadowColor: 'rgba(0,0,0,0.15)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 1,
  },
  kakaoTimeText: {
    fontSize: 10,
    color: '#556677',
    fontWeight: '500',
  },
  otherMessageContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 10,
    alignSelf: 'flex-start',
    maxWidth: '82%',
  },
  messageAvatar: {
    marginRight: 8,
    marginTop: 2,
  },
  otherMessageCol: {
    flex: 1,
  },
  otherAuthorName: {
    fontSize: 12,
    color: '#374151',
    marginBottom: 4,
    fontWeight: '600',
  },
  otherBubbleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  otherTimeBadgeCol: {
    marginLeft: 5,
    marginBottom: 2,
  },
  daySeparator: {
    alignSelf: 'center',
    marginVertical: 14,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 14,
    backgroundColor: 'rgba(0, 0, 0, 0.16)',
  },
  daySeparatorText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  messageBubble: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
  },
  mediaMessageBubble: {
    paddingHorizontal: 0,
    paddingVertical: 0,
    borderRadius: 14,
    backgroundColor: 'transparent',
    overflow: 'hidden',
  },
  giftMessageBubble: {
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  // 카카오톡 옐로우 말풍선 (우측 상단 꼬리)
  myMessageBubble: {
    backgroundColor: '#FEE500',
    borderTopRightRadius: 2,
  },
  // 카카오톡 화이트 말풍선 (좌측 상단 꼬리)
  otherMessageBubble: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 2,
  },
  messageText: {
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: -0.2,
  },
  myMessageText: {
    color: '#191919',
    fontWeight: '500',
  },
  otherMessageText: {
    color: '#191919',
    fontWeight: '500',
  },
  // 카카오톡 하단 입력창
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingTop: 8,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E8EAED',
  },
  attachButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  inputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 8 : 4,
    minHeight: 38,
    maxHeight: 110,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  inputWrapperFocused: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D1D5DB',
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    color: '#191919',
    paddingVertical: 0,
    maxHeight: 90,
  },
  emoticonButton: {
    padding: 4,
    marginLeft: 4,
  },
  sendButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  sendButtonActive: {
    backgroundColor: '#FEE500',
  },
  sendButtonInactive: {
    backgroundColor: '#EBEBEB',
  },
  bottomSheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.28)',
    justifyContent: 'flex-end',
  },
  bottomSheetContainer: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 18,
    shadowColor: '#0F172A',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -2 },
    elevation: 4,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#191919',
  },
  sheetActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  sheetActionButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E8EAED',
    backgroundColor: '#F7F8FA',
    gap: 8,
  },
  sheetActionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FEE500',
    alignItems: 'center',
    justifyContent: 'center',    
  },
  sheetActionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#191919',
  },
  sheetOptionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8EAED',
    paddingHorizontal: 14,
    marginTop: 4,
    gap: 12,
    backgroundColor: '#FFFFFF',
  },
  sheetOptionIcon: {
    width: 28,
    textAlign: 'center',
  },
  sheetOptionLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#191919',
  },
  giftSheetContainer: {
    gap: 16,
  },
  giftSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  giftSheetHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  giftHeaderButton: {
    padding: 8,
    borderRadius: 12,
    backgroundColor: colors.background,
  },
  giftHeaderButtonDisabled: {
    opacity: 0.6,
  },
  giftList: {
    gap: 12,
    paddingBottom: 8,
  },
  giftSeparator: {
    height: 10,
  },
  giftOptionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F5',
    backgroundColor: '#FFFFFF',
    gap: 16,
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  giftOptionTextWrapper: {
    flex: 1,
  },
  giftOptionAmount: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primary,
  },
  giftOptionName: {
    marginTop: 4,
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2A44',
  },
  giftOptionDescription: {
    marginTop: 4,
    fontSize: 12,
    color: colors.textSecondary,
  },
  giftLoadingContainer: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 24,
  },
  giftLoadingText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  giftErrorContainer: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 24,
  },
  giftErrorText: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  giftRetryButton: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#E2E8F5',
  },
  giftRetryText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  imageAttachment: {
    width: 220,
    height: 220,
    borderRadius: 18,
  },
  uploadingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 8,
    backgroundColor: 'rgba(235, 241, 255, 0.95)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(206, 218, 248, 0.8)',
  },
  uploadingText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  videoAttachmentContainer: {
    width: 220,
    height: 220,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  videoAttachment: {
    width: '100%',
    height: '100%',
  },
  giftCardCapsule: {
    width: 216,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
  },
  myGiftCardCapsule: {
    backgroundColor: '#FFE812',
    borderColor: '#F5CE00',
    borderTopRightRadius: 4,
  },
  otherGiftCardCapsule: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderTopLeftRadius: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  giftCardThumbBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    borderWidth: 1,
  },
  myGiftCardThumbBox: {
    backgroundColor: 'rgba(255, 255, 255, 0.75)',
    borderColor: 'rgba(234, 179, 8, 0.35)',
  },
  otherGiftCardThumbBox: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  giftCardThumbImage: {
    width: 36,
    height: 36,
    borderRadius: 8,
  },
  giftCardInfoCol: {
    flex: 1,
    justifyContent: 'center',
  },
  giftCardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  giftCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  gift3DBadge: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
  },
  gift3DBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },
  giftCardPointsText: {
    marginTop: 3,
    fontSize: 12,
    fontWeight: '700',
  },
  optionsBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(30, 41, 59, 0.25)',
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingHorizontal: 18,
    paddingTop: 72,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  optionCard: {
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 18,
    minWidth: 160,
    shadowColor: '#0F172A',
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  optionDivider: {
    height: 1,
    backgroundColor: '#E4E9F6',
    marginVertical: 6,
  },
  optionText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1F2A44',
  },
  reportCard: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 24,
    paddingHorizontal: 26,
    paddingVertical: 26,
    width: '100%',
    maxWidth: 420,
    shadowColor: '#0F172A',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  reportTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#1F2A44',
  },
  reportDescription: {
    marginTop: 10,
    color: '#5B657A',
    lineHeight: 20,
  },
  reportInput: {
    marginTop: 18,
    minHeight: 130,
    borderWidth: 1,
    borderColor: '#E2E8F5',
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 14,
    textAlignVertical: 'top',
    backgroundColor: '#FFFFFF',
    color: colors.text,
  },
  reportActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 20,
  },
  secondaryBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#F2F4FF',
  },
  secondaryBtnTxt: {
    color: '#5B657A',
    fontWeight: '700',
  },
  primaryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.primary,
    shadowColor: '#0F172A',
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  primaryBtnDisabled: {
    opacity: 0.5,
    shadowOpacity: 0,
    elevation: 0,
  },
  primaryBtnTxt: {
    color: colors.textInverse,
    fontWeight: '800',
  },
  imagePreviewModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imagePreviewCloseBtn: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 10,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullscreenPreviewImage: {
    width: '100%',
    height: '85%',
  },
  marketOrderFixedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingHorizontal: 16,
    paddingVertical: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  marketOrderThumb: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  marketOrderTextBox: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  marketOrderTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  marketOrderPrice: {
    fontSize: 13,
    fontWeight: '800',
    color: '#4F46E5',
  },
  marketOrderBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#10B981',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  marketOrderBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
});
