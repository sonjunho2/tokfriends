/* eslint-disable @next/next/no-img-element */
'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
const WebLoginModal = dynamic(() => import('@/components/auth/WebLoginModal'), { ssr: false })
import {
  Smartphone,
  Home,
  Store,
  ShoppingBag,
  Radio,
  MessageCircle,
  User,
  Heart,
  Maximize2,
  Share2,
  ExternalLink,
  CheckCircle2,
  X,
  CreditCard,
  Sparkles,
  ArrowRight,
  Package,
  Crown,
  UserCheck,
  ChevronDown,
  ChevronUp,
  Clock,
  MapPin,
  Flame,
  Percent,
  Video,
  Send,
  PlusCircle,
  LogIn,
  LogOut,
  Building2,
  Mic,
  Settings,
  HelpCircle,
  Layers,
  Check,
  Volume2,
  VolumeX,
  ShieldCheck,
  Truck,
  Search,
  Download,
  QrCode,
  ThumbsUp,
  Coins,
  ShoppingCart,
  Plus,
  Minus,
  Wallet,
  Award,
  Filter,
  FileText,
  Scale,
  PhoneCall,
  Info,
  Users,
  UserPlus,
  Trophy,
  Gift,
  MoreVertical,
  Battery,
  Wifi,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Phone,
  Camera,
  Ban,
  Play,
  Trash2,
  Sliders,
  Bell,
  Star,
  Copy,
  RotateCcw,
  AlertTriangle,
  AlertCircle,
  Menu,
  ImageIcon,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/components/ui/use-toast'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { useWebAuth, type UserRole, type MerchantApplication, type CreatorApplication } from '@/lib/auth-context'
import { RoleSwitcherFloating } from '@/components/common/RoleSwitcherFloating'
import {
  api,
  getLiveTop3Rooms,
  getLiveRankings,
  getLiveRooms,
  sendWebLiveMessage,
  sendWebLiveGift,
  getAdminLiveMessages,
  getAdminGifts,
  getMarketProducts,
  getNormalProducts,
  saveMarketPreviewCache,
  isBuiltInSeedProductId,
  createMarketProduct,
  getActiveEvents,
  type EventCampaignItem,
  getPublicCompanyInfo,
  DEFAULT_COMPANY_INFO,
  type CompanyInfo,
  getSudaPosts,
  createSudaPost,
  deleteSudaPost,
  getChatRooms,
  deleteChatRoom,
  createDirectChat,
  sendChatMessage,
  sendChatGift,
  getChatMessages,
  uploadChatMedia,
  getRoomTradeState,
  requestTradeEscrow,
  payTradeEscrow,
  registerTradeShipment,
  confirmTradePurchase,
  submitTradeReview,
} from '@/lib/api'
import {
  TRADE_CARD_TYPES,
  WebTradeBubbleCard,
  WebEscrowRequestModal,
  WebShipmentRegisterModal,
  WebTradeReviewModal,
  detectBankAccountText,
  getTradeStatusBadge,
} from '@/components/TradeChatWidgets'
import { resolveDisplayImageUrl, getCategoryFallbackImage } from '@/lib/normalize'
import { STANDARD_CATEGORIES, getCategoriesForContext, resolveStandardCategory } from '@/lib/categories'
import { io, type Socket } from 'socket.io-client'

let singletonWebSocket: Socket | null = null
let singletonSocketKey = ''
import { ToastAction } from '@/components/ui/toast'
import type { MarketProductDetail } from '@/components/market/MarketProductDetailModal'
import type { CreateProductPayload } from '@/components/market/MarketProductCreateModal'

const MarketProductDetailModal = dynamic(
  () => import('@/components/market/MarketProductDetailModal').then((m) => m.MarketProductDetailModal),
  { ssr: false },
)
const MarketProductCreateModal = dynamic(
  () => import('@/components/market/MarketProductCreateModal').then((m) => m.MarketProductCreateModal),
  { ssr: false },
)
const MoccoPointChargeModal = dynamic(
  () => import('@/components/payment/MoccoPointChargeModal').then((m) => m.MoccoPointChargeModal),
  { ssr: false },
)

function RankBadgeImage({ rank, className = 'w-24 h-auto' }: { rank: 1 | 2 | 3; className?: string }) {
  return (
    <img
      src={`/images/rank-badge-${rank}.png`}
      alt={`Rank ${rank}`}
      className={`pointer-events-none drop-shadow-xl shrink-0 object-contain ${className}`}
    />
  )
}

// ==========================================
// 1. Data Models

export interface MoccoChatGiftItem {
  id: string
  name: string
  description: string
  pricePoints: number
  amount?: number
  points?: number
  thumbnailUrl?: string | null
  icon?: string
  category: string
  animationType?: string
}

const MOCCO_CHAT_GIFTS: MoccoChatGiftItem[] = [
  {
    id: 'gift-mocco-1',
    name: '볼빨간 모꼬 (소형)',
    description: '모꼬가 부끄러워하며 화면에 핑크빛 하트 구름 방울을 퐁퐁 뿜어냅니다 ☁️💖',
    pricePoints: 1000,
    amount: 1000,
    thumbnailUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200',
    icon: '☁️💖',
    category: 'mocco_special',
    animationType: 'BLUSHING_MOCCO',
  },
  {
    id: 'gift-mocco-2',
    name: '구름카 탄 모꼬 (중형)',
    description: '모꼬가 핑크빛 오픈카를 타고 화면을 가로지르며 꽃가루 폭죽을 쏘아 올립니다 🚗🎉',
    pricePoints: 5000,
    amount: 5000,
    thumbnailUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200',
    icon: '🚗🎉',
    category: 'mocco_special',
    animationType: 'CLOUD_CAR_MOCCO',
  },
  {
    id: 'gift-mocco-3',
    name: '골든 킹 모꼬의 축제 (VIP 대형)',
    description: '황금 왕관을 쓴 거대 황금 모꼬가 나타나 화면 전체에 골드 코인과 축제 폭죽을 쏟아붓습니다 👑🪙🎆',
    pricePoints: 30000,
    amount: 30000,
    thumbnailUrl: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=200',
    icon: '👑🪙',
    category: 'mocco_vip',
    animationType: 'GOLDEN_KING_MOCCO',
  },
  {
    id: 'gift-cafe-1',
    name: '달콤 마카롱 세트',
    description: '따뜻한 대화에 달콤한 활력을 주는 5색 프리미엄 마카롱 세트 🍬',
    pricePoints: 3000,
    amount: 3000,
    thumbnailUrl: 'https://images.unsplash.com/photo-1569864358642-9d1684040f43?w=200',
    icon: '🍬',
    category: 'general',
  },
  {
    id: 'gift-cafe-2',
    name: '스타벅스 아메리카노',
    description: '기분 좋은 하루를 응원하는 모바일 커피 쿠폰 ☕',
    pricePoints: 4500,
    amount: 4500,
    thumbnailUrl: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=200',
    icon: '☕',
    category: 'general',
  },
  {
    id: 'gift-special-1',
    name: '따뜻한 커피',
    description: '친구에게 마음을 전하는 따뜻한 커피 한 잔',
    pricePoints: 100,
    amount: 100,
    thumbnailUrl: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=200',
    icon: '☕',
    category: 'general',
  },
  {
    id: 'gift-special-2',
    name: '달콤한 아이스크림',
    description: '기분 좋은 시원하고 달콤한 선물',
    pricePoints: 300,
    amount: 300,
    thumbnailUrl: 'https://images.unsplash.com/photo-1497034825429-c343d7c6a68f?w=200',
    icon: '🍦',
    category: 'general',
  },
  {
    id: 'gift-special-3',
    name: '조각 케이크',
    description: '특별한 날을 축하하는 달콤한 케이크',
    pricePoints: 500,
    amount: 500,
    thumbnailUrl: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=200',
    icon: '🍰',
    category: 'general',
  },
  {
    id: 'gift-special-4',
    name: '아름다운 꽃다발',
    description: '진심 어린 감동을 전하는 꽃다발 선물',
    pricePoints: 1000,
    amount: 1000,
    thumbnailUrl: 'https://images.unsplash.com/photo-1561181286-d3fee7d55364?w=200',
    icon: '💐',
    category: 'general',
  },
  {
    id: 'gift-special-5',
    name: '영롱한 다이아몬드',
    description: '최고의 찬사를 보내는 영롱한 보석',
    pricePoints: 5000,
    amount: 5000,
    thumbnailUrl: 'https://images.unsplash.com/photo-1599707367072-cd6ada2bc375?w=200',
    icon: '💎',
    category: 'general',
  },
  {
    id: 'gift-vip-1',
    name: '네온 슈퍼카 (3D)',
    description: '화려한 라이브를 수놓는 3D 슈퍼카 이펙트',
    pricePoints: 10000,
    amount: 10000,
    thumbnailUrl: 'https://images.unsplash.com/photo-1617814076367-b759c7d7e738?w=200',
    icon: '🏎️',
    category: 'mocco_vip',
    animationType: 'alpha_video',
  },
  {
    id: 'gift-vip-2',
    name: '골든 드래곤 (3D)',
    description: '화면 전체를 압도하는 헐리우드급 3D 황금 드래곤',
    pricePoints: 50000,
    amount: 50000,
    thumbnailUrl: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=200',
    icon: '🐉',
    category: 'mocco_vip',
    animationType: 'alpha_video',
  },
]


// ==========================================

export interface LiveRoomItem {
  id: string
  title: string
  category: string
  hostNickname: string
  hostAvatar: string
  viewerCount: number
  coverUrl: string
  coverUri?: string
  streamVideoUri?: string
  hasCommerce: boolean
  isOfficialCreator?: boolean
  rank?: number
  broadcastType?: 'PUBLIC' | 'PRIVATE'
  entryFee?: number
  pinnedProduct?: {
    id: string
    title: string
    price: number
    originalPrice?: number
    image: string
    type?: 'USED' | 'NORMAL'
  }
}

export interface LiveChatMessageItem {
  sender: string
  text: string
  isSystem?: boolean
  isHost?: boolean
  isGift?: boolean
  gift?: {
    id: string
    name: string
    amount: number
    description: string
    icon?: string
  }
  time?: string
}

export interface ChatMessageItem {
  id: string
  senderId: string
  senderNickname: string
  senderAvatar?: string
  text: string
  time: string
  isMe?: boolean
  unread?: boolean
  type?: string
  meta?: any
  media?: {
    uri: string
  }
  gift?: {
    id: string
    name: string
    amount: number
    description: string
    icon?: string
  }
}

export interface ChatRoomItem {
  id: string
  type: 'SUDA' | 'MARKET'
  targetUserId?: string
  targetNickname: string
  targetAvatar: string
  lastMessage: string
  lastTime: string
  unreadCount: number
  productInfo?: {
    id: string
    sellerId?: string
    title: string
    price: number
    image: string
  }
  messages: ChatMessageItem[]
}

export interface UsedProductItem {
  id: string
  title: string
  description: string
  price: number
  category: string
  locationName: string
  sellerNickname: string
  sellerAvatar: string
  mannerTemp: number
  images: string[]
  likesCount: number
  chatsCount: number
  createdAt: string
  status: 'ACTIVE' | 'RESERVED' | 'COMPLETED'
  allowLiveSale?: boolean
}

export interface MarketProductItem {
  id: string
  title: string
  description: string
  price: number
  originalPrice?: number
  type: 'B2C_NORMAL' | 'B2C_GROUP'
  ownerType: 'HEADQUARTERS' | 'MERCHANT'
  isHqDirect?: boolean
  category: string
  images: string[]
  sellerName: string
  shippingFee: number
  stock: number
  status: string
  targetQuantity?: number
  currentQuantity?: number
  affiliateCommissionRate?: number
  detailImages?: string[]
  detailNotice?: string
  manufacturer?: string
  origin?: string
  csPhone?: string
  // 실제 서비스 집계 및 랭킹 산출 메트릭
  salesCount?: number        // 누적 실시간 판매량
  orderCount?: number        // 최근 실시간 주문 건수
  rating?: number            // 고객 만족 평점 (예: 4.9)
  reviewCount?: number       // 구매 후기 건수
  deadline?: string          // 공구 마감일/시간 (예: "마감 D-1")
}

export interface SudaPostItem {
  id: string
  nickname: string
  avatar: string
  region: string
  distance?: string
  title?: string // 1:1 수다 대기방 제목 (예: 나랑 술 마실 사람 구해요 🍺)
  content: string // 한 줄 소개 / 만남 내용
  entryFee?: number // 1:1 라이브 단가 설정 (예: 50 꿀떡, 100 꿀떡, 0)
  category?: string // 테마 (술한잔/맛집, 카페, 산책, 일상)
  time: string
  likes: number
  comments: number
  isLiked?: boolean
}

export interface FollowUserItem {
  id: string
  nickname: string
  avatar: string
  region: string
  gender: string
  age: number
  mannerTemp: number
  headline: string
  followersCount: number
  followingCount: number
  isOnline: boolean
  isLive?: boolean
  liveTitle?: string
  isFollowing: boolean
  interests: string[]
  photos?: string[]
}

const INITIAL_FOLLOWERS: FollowUserItem[] = [
  {
    id: 'f-1',
    nickname: '민지',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500',
    region: '서울 강남구 역삼동',
    gender: '여',
    age: 24,
    mannerTemp: 38.2,
    headline: '역삼동 카페 투어 좋아하는 직장인이에요 ☕',
    followersCount: 142,
    followingCount: 89,
    isOnline: true,
    isFollowing: true,
    interests: ['카페투어', '베이킹', '소통', '일상'],
  },
  {
    id: 'f-2',
    nickname: '지훈',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=500',
    region: '서울 강남구 논현동',
    gender: '남',
    age: 27,
    mannerTemp: 36.5,
    headline: '퇴근 후 양재천 러닝 크루 모집합니다 🏃‍♂️',
    followersCount: 95,
    followingCount: 64,
    isOnline: true,
    isFollowing: false,
    interests: ['러닝', '헬스', '반려견', '등산'],
  },
  {
    id: 'f-3',
    nickname: '유진',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=500',
    region: '서울 강남구 대치동',
    gender: '여',
    age: 25,
    mannerTemp: 41.0,
    headline: '따뜻한 나눔 & 중고거래 소통해요 ✨',
    followersCount: 230,
    followingCount: 120,
    isOnline: false,
    isFollowing: true,
    interests: ['소통', '중고거래', '식물가꾸기', '영화'],
  },
  {
    id: 'f-4',
    nickname: '서준',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=500',
    region: '서울 강남구 삼성동',
    gender: '남',
    age: 28,
    mannerTemp: 37.0,
    headline: '모꼬 LIVE 스트리머! 음악과 일상 소통 라이브 방송 🎙️',
    followersCount: 512,
    followingCount: 180,
    isOnline: true,
    isLive: true,
    liveTitle: '강남역 루프탑 어쿠스틱 감성 라이브 🎸',
    isFollowing: false,
    interests: ['라이브방송', '음악', '기타연주', '맛집탐방'],
  },
  {
    id: 'f-5',
    nickname: '하은',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=500',
    region: '서울 강남구 청담동',
    gender: '여',
    age: 26,
    mannerTemp: 39.5,
    headline: '골든리트리버 뭉치 견주입니다 🐶 함께 산책해요!',
    followersCount: 310,
    followingCount: 145,
    isOnline: true,
    isFollowing: true,
    interests: ['반려견', '한강산책', '캠핑', '사진'],
  },
  {
    id: 'f-6',
    nickname: '수빈',
    avatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=500',
    region: '서울 강남구 도곡동',
    gender: '여',
    age: 23,
    mannerTemp: 36.8,
    headline: '베이킹과 디저트 맛집 탐방이 취미예요 🍰',
    followersCount: 88,
    followingCount: 52,
    isOnline: false,
    isFollowing: false,
    interests: ['디저트', '베이킹', '인테리어', '소통'],
  },
  {
    id: 'f-7',
    nickname: '태호',
    avatar: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=500',
    region: '서울 강남구 역삼2동',
    gender: '남',
    age: 29,
    mannerTemp: 36.5,
    headline: '자전거 라이딩 & 테니스 치실 분 편하게 연락주세요 🎾',
    followersCount: 120,
    followingCount: 90,
    isOnline: true,
    isFollowing: false,
    interests: ['테니스', '자전거', '피트니스', '테크'],
  },
  {
    id: 'f-8',
    nickname: '소율',
    avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=500',
    region: '서울 강남구 개포동',
    gender: '여',
    age: 24,
    mannerTemp: 40.2,
    headline: '양재천 벚꽃 산책과 독서를 즐깁니다 📚',
    followersCount: 185,
    followingCount: 110,
    isOnline: true,
    isFollowing: true,
    interests: ['독서', '산책', '전시회', '힐링'],
  },
]

const INITIAL_FOLLOWING: FollowUserItem[] = [
  INITIAL_FOLLOWERS[0],
  INITIAL_FOLLOWERS[2],
  INITIAL_FOLLOWERS[4],
  INITIAL_FOLLOWERS[7],
  {
    id: 'ing-1',
    nickname: '제주푸드마켓',
    avatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=500',
    region: '제주 제주시 (공식입점)',
    gender: '여',
    age: 32,
    mannerTemp: 45.0,
    headline: '산지직송 제철 농수산물 전문 모꼬 공식 파트너 스토어 🍊',
    followersCount: 1240,
    followingCount: 25,
    isOnline: true,
    isFollowing: true,
    interests: ['산지직송', '특가공구', '제주특산물', '신선식품'],
  },
  {
    id: 'ing-2',
    nickname: '재즈피아노_현우',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=500',
    region: '서울 서초구 서초동',
    gender: '남',
    age: 27,
    mannerTemp: 37.8,
    headline: '매주 주말 밤 재즈 연주 라이브 방송을 진행합니다 🎹',
    followersCount: 890,
    followingCount: 112,
    isOnline: true,
    isLive: false,
    isFollowing: true,
    interests: ['재즈', '피아노', '라이브방송', '음악'],
  },
]

export interface NeighborFriendItem {
  id: string
  nickname: string
  avatar: string
  region: string
  distance: string
  mannerTemp: number
  statusMessage: string
  isOnline: boolean
  gender: string
  age: number
}

// ==========================================
// 2. Initial Sample Data (모꼬 리브랜딩)
// ==========================================

const INITIAL_HERO_BANNERS = [
  {
    id: 'hero-party-100',
    badge: '100원 팀원 공구',
    title: '신규 친구 2명 초대하면 생필품이 100원! (선착순 3인 파티 공구)',
    desc: '결제 후 친구 2명만 초대하면 100원 특가 상품이 즉시 발송됩니다.',
    image: 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=1200',
    linkTab: 'MARKET' as const,
  },
  {
    id: 'hero-1',
    badge: '산지직송 핫딜',
    title: '제주 청정 흑돼지 1등급 오겹살 & 목살 산지직송 라이브 특가',
    desc: '당일 도축 후 신선 보랭 포장 발송! 모꼬 LIVE 단독 35% 파격 할인',
    image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=1200',
    linkTab: 'LIVE' as const,
  },
  {
    id: 'hero-2',
    badge: '특가 공동구매',
    title: '당도 13Brix 보장 나주 특등급 햇배 5kg 공동구매 오픈!',
    desc: '목표 수량 20박스 달성 시 43% 할인 혜택! 모꼬 이웃 전원 무료배송',
    image: 'https://images.unsplash.com/photo-1514756331096-242fdeb7004a?w=1200',
    linkTab: 'MARKET' as const,
  },
  {
    id: 'hero-3',
    badge: '웰컴 이벤트',
    title: '모꼬 신규 가입 시 웰컴 1,000 모꼬 꿀떡 즉시 지급!',
    desc: '라이브 방송 후원, 1:1 대화 입장, 마켓 안전결제 시 현금처럼 사용 가능',
    image: 'https://images.unsplash.com/photo-1556742049-0a67e557224f?w=1200',
    linkTab: 'MY' as const,
  },
]

const INITIAL_LIVES: LiveRoomItem[] = [
  {
    id: 'live-01',
    rank: 1,
    title: '🔴 [본사특가] 당일 도축 제주 흑돼지 1등급 오겹살 & 목살 실시간 구이 먹방 라이브!',
    category: '쇼핑/커머스',
    hostNickname: '제주푸드 본사 직영',
    hostAvatar: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=500',
    viewerCount: 2480,
    coverUrl: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=800',
    hasCommerce: true,
    isOfficialCreator: true,
    pinnedProduct: {
      id: 'np-001',
      title: '[모꼬 LIVE 단독특가] 제주 흑돼지 1등급 오겹살 1kg (산지직송 냉장)',
      price: 28900,
      originalPrice: 38000,
      image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600',
    },
  },
  {
    id: 'live-02',
    rank: 2,
    title: '✨ [이웃소통] 오늘 밤 판교 직장인의 힐링 토크 & 인생 음향기기 솔직 리뷰',
    category: '토크/소통',
    hostNickname: '별빛소통_민지 (크리에이터)',
    hostAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=500',
    viewerCount: 1350,
    coverUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800',
    hasCommerce: true,
    isOfficialCreator: true,
    pinnedProduct: {
      id: 'c2c-1',
      title: '소니 WH-1000XM5 노이즈캔슬링 무선 헤드폰',
      price: 320000,
      originalPrice: 479000,
      image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600',
    },
  },
  {
    id: 'live-03',
    rank: 3,
    title: '🍊 제주 유기농 감귤 순수 착즙 원액주스 1000ml 현장 맛보기 방송!',
    category: '쇼핑/커머스',
    hostNickname: '제주푸드 공식몰',
    hostAvatar: 'https://images.unsplash.com/photo-1613478223719-2ab802602423?w=500',
    viewerCount: 890,
    coverUrl: 'https://images.unsplash.com/photo-1613478223719-2ab802602423?w=800',
    hasCommerce: true,
    isOfficialCreator: true,
    pinnedProduct: {
      id: 'np-002',
      title: '제주 유기농 감귤 착즙 원액주스 1000ml 3병 세트',
      price: 24900,
      originalPrice: 29000,
      image: 'https://images.unsplash.com/photo-1613478223719-2ab802602423?w=600',
    },
  },
  {
    id: 'live-04',
    rank: 4,
    title: '☕ [일반회원 자유방송] 핫플레이스 카페 투어 & 홈카페 감성 소통!',
    category: '일상/토크',
    hostNickname: '카페라떼러버 (모꼬 이웃)',
    hostAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500',
    viewerCount: 620,
    coverUrl: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=800',
    hasCommerce: false,
    isOfficialCreator: false,
  },
  {
    id: 'live-05',
    rank: 5,
    title: '🎤 화이팅 노래 라이브 & 신청곡 어쿠스틱 감성 버스킹',
    category: '음악/소통',
    hostNickname: '혜니',
    hostAvatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=500',
    viewerCount: 556,
    coverUrl: 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=800',
    hasCommerce: false,
    isOfficialCreator: true,
  },
  {
    id: 'live-06',
    rank: 6,
    title: '🎮 모바일 배틀그라운드 신맵 탐방 & 실시간 스쿼드 대전',
    category: '게임/e스포츠',
    hostNickname: '게이머_준호',
    hostAvatar: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=500',
    viewerCount: 480,
    coverUrl: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800',
    hasCommerce: false,
    isOfficialCreator: true,
  },
  {
    id: 'live-07',
    rank: 7,
    title: '🍐 나주 햇배 특등급 당도 선별 실시간 패킹 현장 직송',
    category: '산지직송/특가',
    hostNickname: '로컬푸드_나주',
    hostAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=500',
    viewerCount: 438,
    coverUrl: 'https://images.unsplash.com/photo-1514756331096-242fdeb7004a?w=800',
    hasCommerce: true,
    isOfficialCreator: false,
    pinnedProduct: {
      id: 'gp-001',
      title: '나주 특등급 햇배 5kg (당도 13Brix 보장)',
      price: 19900,
      originalPrice: 35000,
      image: 'https://images.unsplash.com/photo-1514756331096-242fdeb7004a?w=600',
    },
  },
  {
    id: 'live-08',
    rank: 8,
    title: '👗 가을 데일리룩 코디 & 옷장 털기 중고 라이브',
    category: '패션/뷰티',
    hostNickname: '패션_은지',
    hostAvatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=500',
    viewerCount: 324,
    coverUrl: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800',
    hasCommerce: false,
    isOfficialCreator: true,
  },
]

interface LiveRankingItem {
  rank: number
  nickname: string
  avatar: string
  badgeText: string
  scoreText: string
  isLive: boolean
  liveId?: string
}

const LIVE_RANKINGS: LiveRankingItem[] = [
  {
    rank: 1,
    nickname: '별빛소통_민지',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=500',
    badgeText: '공식 크리에이터',
    scoreText: '7,006,391 P',
    isLive: true,
    liveId: 'live-02',
  },
  {
    rank: 2,
    nickname: '제주푸드 본사 직영',
    avatar: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=500',
    badgeText: '공식 입점사',
    scoreText: '6,568,816 P',
    isLive: true,
    liveId: 'live-01',
  },
  {
    rank: 3,
    nickname: '혜니',
    avatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=500',
    badgeText: '음악 크리에이터',
    scoreText: '6,403,437 P',
    isLive: true,
    liveId: 'live-05',
  },
  {
    rank: 4,
    nickname: '테크러버',
    avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=500',
    badgeText: '인증 이웃',
    scoreText: '6,101,965 P',
    isLive: false,
  },
  {
    rank: 5,
    nickname: '카페라떼러버',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500',
    badgeText: '모꼬 이웃',
    scoreText: '5,869,450 P',
    isLive: true,
    liveId: 'live-04',
  },
  {
    rank: 6,
    nickname: '게이머_준호',
    avatar: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=500',
    badgeText: '게임 스트리머',
    scoreText: '5,030,438 P',
    isLive: true,
    liveId: 'live-06',
  },
  {
    rank: 7,
    nickname: '로컬푸드_나주',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=500',
    badgeText: '공식 입점사',
    scoreText: '4,520,098 P',
    isLive: true,
    liveId: 'live-07',
  },
  {
    rank: 8,
    nickname: '패션_은지',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=500',
    badgeText: '패션 크리에이터',
    scoreText: '4,049,562 P',
    isLive: true,
    liveId: 'live-08',
  },
]

const INITIAL_USED_PRODUCTS: UsedProductItem[] = [
  {
    id: 'c2c-1',
    title: '아이폰 15 프로 256GB 내추럴 티타늄 풀박스 (배터리 99%)',
    description: '구매 직후 케이스와 강화유리를 상시 착용하여 흠집 전혀 없는 특S급 상태입니다. 충전 케이블 미사용 풀박스입니다. 역삼역 인근 직거래 또는 안전결제 택배 가능합니다.',
    price: 980000,
    category: '디지털/가전',
    locationName: '서울 강남구 역삼역 3번출구',
    sellerNickname: '테크러버 (인증 이웃)',
    sellerAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=500',
    mannerTemp: 39.2,
    images: [
      'https://images.unsplash.com/photo-1511707171634-5f897ff02560?w=800',
      'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?w=800',
    ],
    likesCount: 28,
    chatsCount: 9,
    createdAt: '10분 전',
    status: 'ACTIVE',
  },
  {
    id: 'c2c-2',
    title: '미개봉 소니 WH-1000XM5 노이즈캔슬링 무선 헤드폰 실버',
    description: '선물 받고 비닐도 뜯지 않은 새상품입니다. 국내 정식 발매 정품 영수증 포함입니다.',
    price: 320000,
    category: '디지털/가전',
    locationName: '경기 성남시 판교역 1번출구',
    sellerNickname: '오디오매니아',
    sellerAvatar: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=500',
    mannerTemp: 38.5,
    images: [
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800',
    ],
    likesCount: 19,
    chatsCount: 6,
    createdAt: '35분 전',
    status: 'ACTIVE',
  },
  {
    id: 'c2c-3',
    title: '캠핑 감성 우드 롤테이블 120cm + 전용 보관가방',
    description: '실사용 2회로 상판 스크래치 없이 깨끗합니다. 부피가 있어 직접 오셔서 수령 부탁드립니다.',
    price: 45000,
    category: '가구/인테리어',
    locationName: '서울 송파구 잠실새내역',
    sellerNickname: '주말캠퍼',
    sellerAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=500',
    mannerTemp: 37.8,
    images: [
      'https://images.unsplash.com/photo-1506197603052-3cc9c3a201bd?w=800',
    ],
    likesCount: 14,
    chatsCount: 4,
    createdAt: '1시간 전',
    status: 'ACTIVE',
  },
  {
    id: 'c2c-4',
    title: '파타고니아 레트로X 후리스 자켓 아이보리 (M사이즈)',
    description: '작년 겨울 백화점에서 구매 후 4~5회 착용 후 드라이 완료하여 보관 중입니다. 보풀 없습니다.',
    price: 135000,
    category: '패션/의류',
    locationName: '서울 마포구 공덕역',
    sellerNickname: '옷장정리중',
    sellerAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=500',
    mannerTemp: 36.9,
    images: [
      'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800',
    ],
    likesCount: 22,
    chatsCount: 8,
    createdAt: '2시간 전',
    status: 'ACTIVE',
  },
]

const INITIAL_MARKET_PRODUCTS: MarketProductItem[] = [
  {
    id: 'np-001',
    title: '[모꼬직영] 제주 산지직송 프리미엄 1등급 흑돼지 오겹살 1kg (신선 냉장)',
    description: '제주 청정 농가에서 당일 도축 후 신선 보랭 포장 발송하는 1등급 명품 흑돼지 오겹살입니다.',
    price: 32900,
    originalPrice: 38000,
    type: 'B2C_NORMAL',
    ownerType: 'HEADQUARTERS',
    isHqDirect: true,
    category: '식품/신선',
    images: [
      'https://images.unsplash.com/photo-1544025162-d76694265947?w=800',
      'https://images.unsplash.com/photo-1558030006-450675393462?w=800',
    ],
    sellerName: '모꼬(MOCCO) 본사 직영',
    shippingFee: 3000,
    stock: 150,
    status: 'ACTIVE',
    affiliateCommissionRate: 10.0,
    salesCount: 3420,
    orderCount: 820,
    rating: 4.9,
    reviewCount: 1280,
  },
  {
    id: 'np-002',
    title: '제주 유기농 감귤 착즙 원액주스 1000ml (3병 선물세트)',
    description: '물 한 방울 섞지 않은 무가당 100% 제주 감귤 순수 착즙 프리미엄 주스입니다.',
    price: 24900,
    originalPrice: 29000,
    type: 'B2C_NORMAL',
    ownerType: 'MERCHANT',
    isHqDirect: false,
    category: '식품/음료',
    images: [
      'https://images.unsplash.com/photo-1613478223719-2ab802602423?w=800',
    ],
    sellerName: '제주푸드 본사 직영',
    shippingFee: 0,
    stock: 80,
    status: 'ACTIVE',
    affiliateCommissionRate: 12.0,
    salesCount: 2890,
    orderCount: 640,
    rating: 4.8,
    reviewCount: 950,
  },
  {
    id: 'gp-003',
    title: '[특가공구] 당일 도축 제주 1++ 한우 꽃등심 500g (냉장 구이용)',
    description: '입에서 사르르 녹는 마블링 No.9 프리미엄 1++ 제주 한우 등심 산지 직송 공구 45% 할인.',
    price: 48900,
    originalPrice: 89000,
    type: 'B2C_GROUP',
    ownerType: 'HEADQUARTERS',
    isHqDirect: true,
    category: '식품/신선',
    images: [
      'https://images.unsplash.com/photo-1544025162-d76694265947?w=800',
    ],
    sellerName: '모꼬(MOCCO) 축산 직영',
    shippingFee: 0,
    stock: 50,
    targetQuantity: 50,
    currentQuantity: 46,
    status: 'ACTIVE',
    affiliateCommissionRate: 10.0,
    salesCount: 46,
    orderCount: 46,
    rating: 4.9,
    reviewCount: 38,
    deadline: '마감 D-1',
  },
  {
    id: 'np-003',
    title: '고순도 프리미엄 알티지 오메가3 120캡슐 (4개월분)',
    description: 'IFOS 최고등급 원료 사용, 흡수율 높은 rTG형 오메가3로 혈행 및 눈 건강을 지켜드립니다.',
    price: 42000,
    originalPrice: 55000,
    type: 'B2C_NORMAL',
    ownerType: 'MERCHANT',
    isHqDirect: false,
    category: '건강/헬스',
    images: [
      'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=800',
    ],
    sellerName: '메디컬 헬스케어랩',
    shippingFee: 2500,
    stock: 200,
    status: 'ACTIVE',
    affiliateCommissionRate: 15.0,
    salesCount: 1940,
    orderCount: 480,
    rating: 4.9,
    reviewCount: 710,
  },
  {
    id: 'gp-004',
    title: '[특가공구] 지리산 100% 천연 벌꿀 1.2kg 튜브형 1+1 기획',
    description: '물 한 방울 섞이지 않은 지리산 깊은 숲 자연 숙성 천연 벌꿀 튜브형 공동구매 42% 할인.',
    price: 28000,
    originalPrice: 48000,
    type: 'B2C_GROUP',
    ownerType: 'HEADQUARTERS',
    isHqDirect: true,
    category: '식품/건강',
    images: [
      'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=800',
    ],
    sellerName: '지리산 농가 협동조합',
    shippingFee: 0,
    stock: 40,
    targetQuantity: 40,
    currentQuantity: 34,
    status: 'ACTIVE',
    affiliateCommissionRate: 12.0,
    salesCount: 34,
    orderCount: 34,
    rating: 4.8,
    reviewCount: 29,
    deadline: '마감 D-2',
  },
  {
    id: 'np-004',
    title: '무소음 초음파 감성 아로마 무드등 가습기 500ml',
    description: '심플한 모던 인테리어 디자인과 7가지 은은한 LED 무드등 기능이 탑재된 초음파 가습기.',
    price: 35000,
    originalPrice: 42000,
    type: 'B2C_NORMAL',
    ownerType: 'MERCHANT',
    isHqDirect: false,
    category: '생활/가전',
    images: [
      'https://images.unsplash.com/photo-1585771724684-38269d6639fd?w=800',
    ],
    sellerName: '어반 라이프 스타일',
    shippingFee: 3000,
    stock: 60,
    status: 'ACTIVE',
    affiliateCommissionRate: 10.0,
    salesCount: 1350,
    orderCount: 320,
    rating: 4.7,
    reviewCount: 430,
  },
  {
    id: 'gp-002',
    title: '[특가공구] 호텔식 프리미엄 40수 코마사 순면 수건 10장 세트',
    description: '특급 호텔에서 사용하는 최고급 코마사 40수 200g 도톰한 프리미엄 순면 타월 세트.',
    price: 24000,
    originalPrice: 42000,
    type: 'B2C_GROUP',
    ownerType: 'HEADQUARTERS',
    isHqDirect: true,
    category: '생활/리빙',
    images: [
      'https://images.unsplash.com/photo-1616627547584-bf28cee262db?w=800',
    ],
    sellerName: '모꼬(MOCCO) 리빙 직영',
    shippingFee: 0,
    stock: 50,
    targetQuantity: 30,
    currentQuantity: 22,
    status: 'ACTIVE',
    affiliateCommissionRate: 10.0,
    salesCount: 22,
    orderCount: 22,
    rating: 4.8,
    reviewCount: 19,
    deadline: '마감 D-3',
  },
  {
    id: 'np-005',
    title: '[모꼬직영] 지리산 흑돼지 고추장 불고기 밀키트 600g (2인분)',
    description: '국내산 지리산 흑돼지에 특제 비법 고추장 양념을 버무린 초간편 신선 밀키트입니다.',
    price: 16900,
    originalPrice: 24000,
    type: 'B2C_NORMAL',
    ownerType: 'HEADQUARTERS',
    isHqDirect: true,
    category: '식품/신선',
    images: [
      'https://images.unsplash.com/photo-1544025162-d76694265947?w=800',
    ],
    sellerName: '모꼬(MOCCO) 본사 직영',
    shippingFee: 3000,
    stock: 120,
    status: 'ACTIVE',
    affiliateCommissionRate: 10.0,
    salesCount: 980,
    orderCount: 260,
    rating: 4.9,
    reviewCount: 320,
  },
  {
    id: 'gp-001',
    title: '[특가공구] 산지직송 나주 배 5kg 특등급 (목표 20박스 한정 43% OFF)',
    description: '당도 13브릭스 이상 보장 나주 특등급 햇배 공동구매 43% 파격 할인 딜입니다.',
    price: 19900,
    originalPrice: 35000,
    type: 'B2C_GROUP',
    ownerType: 'HEADQUARTERS',
    isHqDirect: true,
    category: '식품/과일',
    images: [
      'https://images.unsplash.com/photo-1514756331096-242fdeb7004a?w=800',
    ],
    sellerName: '모꼬(MOCCO) 공구 추진팀',
    shippingFee: 0,
    stock: 20,
    targetQuantity: 20,
    currentQuantity: 14,
    status: 'ACTIVE',
    affiliateCommissionRate: 10.0,
    salesCount: 14,
    orderCount: 14,
    rating: 4.9,
    reviewCount: 12,
    deadline: '마감 D-2',
  },
  {
    id: 'gp-005',
    title: '[특가공구] 완도 활전복 1kg 10~12미 당일 산지직송 (특가 41% OFF)',
    description: '청정 완도 바다에서 당일 채취하여 해수 산소포장으로 살아있는 채로 배송되는 명품 활전복.',
    price: 34900,
    originalPrice: 59000,
    type: 'B2C_GROUP',
    ownerType: 'MERCHANT',
    isHqDirect: false,
    category: '식품/신선',
    images: [
      'https://images.unsplash.com/photo-1534483509719-3feaee7c30da?w=800',
    ],
    sellerName: '완도 수산 협동조합',
    shippingFee: 0,
    stock: 60,
    targetQuantity: 60,
    currentQuantity: 38,
    status: 'ACTIVE',
    affiliateCommissionRate: 10.0,
    salesCount: 38,
    orderCount: 38,
    rating: 4.9,
    reviewCount: 25,
    deadline: '마감 D-4',
  },
]

const INITIAL_SUDA_POSTS: SudaPostItem[] = [
  {
    id: 'suda-sua',
    nickname: '수아',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300',
    region: '역삼1동',
    distance: '0.6km',
    time: '5분 전',
    title: '오늘 퇴근하고 강남역에서 시원하게 맥주 한잔 하실 분 🍺',
    content: '역삼/강남 근처 직장인 이웃 환영합니다! 가볍게 치맥 하면서 오늘 하루 털어내요~',
    entryFee: 500,
    category: '술 한잔/맛집',
    likes: 0,
    comments: 0,
  },
  {
    id: 'suda-dohyun',
    nickname: '도현',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300',
    region: '역삼2동',
    distance: '1.1km',
    time: '12분 전',
    title: '역삼역 스타벅스에서 커피 마시며 가볍게 수다 떨 이웃 ☕',
    content: '저녁 7시쯤 책 읽거나 일상 대화 나누실 분 편하게 입장해주세요!',
    entryFee: 300,
    category: '카페/디저트',
    likes: 0,
    comments: 0,
  },
  {
    id: 'suda-yujin',
    nickname: '유진',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=300',
    region: '도곡동',
    distance: '1.8km',
    time: '25분 전',
    title: '양재천 반려견 저녁 산책 같이 하실 견주님 찾아요 🐶',
    content: '소형견/중형견 견주님 환영! 매너 산책 코스 같이 돌아요 ✨',
    entryFee: 0,
    category: '산책/운동',
    likes: 0,
    comments: 0,
  },
  {
    id: 'suda-jiwoo',
    nickname: '지우',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=300',
    region: '논현1동',
    distance: '2.2km',
    time: '42분 전',
    title: '금요일 저녁 신사 가로수길 와인바 같이 가실 분 🍷',
    content: '분위기 좋은 곳 예약해뒀어요. 맛있는 안주에 수다 떨어봐요!',
    entryFee: 1000,
    category: '술 한잔/맛집',
    likes: 0,
    comments: 0,
  },
]

const INITIAL_FRIENDS: NeighborFriendItem[] = [
  {
    id: 'friend-1',
    nickname: '민지 (모꼬지)',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300',
    region: '서울 강남구',
    distance: '0.4km',
    mannerTemp: 39.2,
    statusMessage: '오늘 날씨 너무 좋아요 ☀️ 실시간 소통 환영해요!',
    isOnline: true,
    gender: '여',
    age: 26,
  },
  {
    id: 'friend-2',
    nickname: '준호',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300',
    region: '전남 여수시',
    distance: '1.2km',
    mannerTemp: 38.5,
    statusMessage: '여수 밤바다 보며 일상 수다 나눌 친구 찾아요 🌊',
    isOnline: true,
    gender: '남',
    age: 29,
  },
  {
    id: 'friend-3',
    nickname: '지은',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=300',
    region: '전북 전주시',
    distance: '1.8km',
    mannerTemp: 37.8,
    statusMessage: '한옥마을 카페 투어 & 음악 감상 좋아합니다 ☕',
    isOnline: true,
    gender: '여',
    age: 24,
  },
  {
    id: 'friend-4',
    nickname: '도윤',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=300',
    region: '부산 해운대구',
    distance: '3.1km',
    mannerTemp: 36.5,
    statusMessage: '비즈니스 & 맛집 정보 공유해요 ✨',
    isOnline: true,
    gender: '남',
    age: 34,
  },
  {
    id: 'friend-5',
    nickname: '하은',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=300',
    region: '경기 성남시 분당',
    distance: '2.5km',
    mannerTemp: 37.2,
    statusMessage: '퇴근 후 소소한 대화 신청 환영해요!',
    isOnline: true,
    gender: '여',
    age: 31,
  },
  {
    id: 'friend-6',
    nickname: '태우',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=300',
    region: '인천 송도',
    distance: '4.8km',
    mannerTemp: 36.8,
    statusMessage: '골프 & 등산 취미 나누실 분 계신가요 ⛳',
    isOnline: false,
    gender: '남',
    age: 42,
  },
  {
    id: 'friend-7',
    nickname: '지수',
    avatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=300',
    region: '대전 유성구',
    distance: '5.2km',
    mannerTemp: 38.0,
    statusMessage: '주말 과학공원 산책 & 디저트 카페 탐방 🍰',
    isOnline: true,
    gender: '여',
    age: 25,
  },
  {
    id: 'friend-8',
    nickname: '현우',
    avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=300',
    region: '광주 상무지구',
    distance: '6.1km',
    mannerTemp: 37.5,
    statusMessage: '상무지구 맛집 공유 & 저녁 가벼운 맥주 친구 🍻',
    isOnline: false,
    gender: '남',
    age: 30,
  },
  {
    id: 'friend-9',
    nickname: '다은',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300',
    region: '대구 수성구',
    distance: '3.4km',
    mannerTemp: 38.2,
    statusMessage: '수성못 산책길 러닝 & 사진 찍기 📸',
    isOnline: true,
    gender: '여',
    age: 28,
  },
  {
    id: 'friend-10',
    nickname: '시우',
    avatar: 'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=300',
    region: '울산 남구',
    distance: '7.0km',
    mannerTemp: 36.9,
    statusMessage: '태화강 십리대숲 자전거 라이딩 좋아해요 🚴',
    isOnline: true,
    gender: '남',
    age: 32,
  },
  {
    id: 'friend-11',
    nickname: '유나',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=300',
    region: '세종 보람동',
    distance: '8.3km',
    mannerTemp: 38.7,
    statusMessage: '금강 보행교 야경 보면서 커피 한잔 어때요? 🌉',
    isOnline: true,
    gender: '여',
    age: 27,
  },
  {
    id: 'friend-12',
    nickname: '동현',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300',
    region: '강원 춘천시',
    distance: '9.5km',
    mannerTemp: 37.1,
    statusMessage: '공지천 피크닉 & 주말 캠핑 메이트 찾아요 ⛺',
    isOnline: true,
    gender: '남',
    age: 33,
  },
  {
    id: 'friend-13',
    nickname: '서연',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=300',
    region: '충북 청주시',
    distance: '10.2km',
    mannerTemp: 37.9,
    statusMessage: '수암골 벽화마을 야경 투어 & 전시회 관람 🎨',
    isOnline: false,
    gender: '여',
    age: 26,
  },
  {
    id: 'friend-14',
    nickname: '민재',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=300',
    region: '충남 천안시',
    distance: '11.0km',
    mannerTemp: 36.6,
    statusMessage: '불당동 카페거리에서 책 읽고 공부하기 📖',
    isOnline: true,
    gender: '남',
    age: 28,
  },
  {
    id: 'friend-15',
    nickname: '수빈',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=300',
    region: '경북 포항시',
    distance: '12.5km',
    mannerTemp: 38.4,
    statusMessage: '영일대 해수욕장 모닝 산책 & 맛있는 회 🐟',
    isOnline: true,
    gender: '여',
    age: 29,
  },
  {
    id: 'friend-16',
    nickname: '정우',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=300',
    region: '경남 창원시',
    distance: '13.1km',
    mannerTemp: 37.0,
    statusMessage: '용지호수 음악분수 보며 가벼운 운동해요 🏃',
    isOnline: false,
    gender: '남',
    age: 31,
  },
  {
    id: 'friend-17',
    nickname: '예린',
    avatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=300',
    region: '제주 제주시',
    distance: '15.0km',
    mannerTemp: 39.5,
    statusMessage: '함덕 에메랄드빛 바다 보며 힐링 수다 나눌 분 🌊',
    isOnline: true,
    gender: '여',
    age: 27,
  },
]

const INITIAL_CHAT_ROOMS: ChatRoomItem[] = [
  {
    id: 'chat-01',
    type: 'MARKET',
    targetNickname: '테크러버 (아이폰 판매자)',
    targetAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=500',
    lastMessage: '네! 역삼역 3번출구에서 오늘 저녁 7시 직거래 가능합니다.',
    lastTime: '오후 1:20',
    unreadCount: 1,
    productInfo: {
      id: 'c2c-1',
      title: '아이폰 15 프로 256GB 내추럴 티타늄 풀박스',
      price: 980000,
      image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02560?w=400',
    },
    messages: [
      {
        id: 'msg-1',
        senderId: 'target',
        senderNickname: '테크러버',
        text: '안녕하세요! 등록하신 아이폰 15 프로 상품 문의주셨죠?',
        time: '오후 1:15',
      },
      {
        id: 'msg-2',
        senderId: 'me',
        senderNickname: '나',
        text: '네 오늘 역삼역에서 직거래 가능하신가요? 에스크로 안전결제도 가능할까요?',
        time: '오후 1:18',
        isMe: true,
      },
      {
        id: 'msg-3',
        senderId: 'target',
        senderNickname: '테크러버',
        text: '네! 역삼역 3번출구에서 오늘 저녁 7시 직거래 가능합니다. 에스크로 안전결제 신청해주시면 승인해 드릴게요!',
        time: '오후 1:20',
      },
    ],
  },
  {
    id: 'chat-02',
    type: 'MARKET',
    targetNickname: '제주푸드 본사 직영',
    targetAvatar: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=500',
    lastMessage: '고객님 주문하신 흑돼지 신선 냉장 상품 오늘 정상 출고되었습니다!',
    lastTime: '오전 11:40',
    unreadCount: 0,
    messages: [
      {
        id: 'msg-4',
        senderId: 'target',
        senderNickname: '제주푸드',
        text: '고객님 주문하신 흑돼지 신선 냉장 상품 오늘 정상 출고되었습니다! 송장번호는 CJ 681920391823 입니다.',
        time: '오전 11:40',
      },
    ],
  },
  {
    id: 'chat-03',
    type: 'SUDA',
    targetNickname: '민지 (모꼬이웃)',
    targetAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300',
    lastMessage: '안녕하세요! 역삼동 근처 사시나봐요 반가워요 😊',
    lastTime: '어제',
    unreadCount: 0,
    messages: [
      {
        id: 'msg-5',
        senderId: 'target',
        senderNickname: '민지',
        text: '안녕하세요! 역삼동 근처 사시나봐요 반가워요 😊',
        time: '어제 오후 5:10',
      },
    ],
  },
]

// Legal Documents Dictionary for Modal
const LEGAL_DOCUMENTS = {
  'terms-of-service': {
    title: '주식회사 모꼬글로벌 서비스 이용약관',
    category: '전자상거래법 & 약관규제법 준수',
    body: `제1조 (목적)
본 약관은 주식회사 모꼬글로벌(이하 "회사")이 운영하는 모꼬(MOCCO) 웹사이트 및 모바일 애플리케이션(이하 "몰" 또는 "서비스")에서 제공하는 전자상거래 및 실시간 스트리밍, 실시간 1:1 소통 커뮤니티 서비스를 이용함에 있어 회사와 이용자의 권리·의무 및 책임사항을 규정함을 목적으로 합니다.

제2조 (통신판매중개자로서의 지위 및 면책)
1. 회사는 통신판매중개자로서 이용자 간의 자유로운 재화 또는 용역의 거래 및 라이브 방송 후원을 위한 전자상거래 시스템을 운영 및 관리, 제공할 뿐입니다.
2. 개별 판매자 및 회원이 등록한 상품의 정보, 배송, 교환, 환불 및 라이브 방송 내용에 대한 책임은 해당 정보를 등록한 당사자에게 있습니다.
3. 단, 회사는 전자상거래 등에서의 소비자보호에 관한 법률(전자상거래법)에 따라 구매자의 안전한 거래를 보장하기 위해 100% 에스크로(매매보호) 서비스를 제공합니다.

제3조 (서비스의 제공 및 변경)
1. 회사는 다음과 같은 서비스를 제공합니다:
  - 전국 및 지역 기반 실시간 라이브 스트리밍 및 라이브커머스 중개
  - 개인 간 중고물품 매매 중개 (에스크로 안전결제)
  - 본사 직영 및 공식 입점사의 상품 판매 및 공동구매 중개
  - 실시간 1:1 수다(SUDA) 및 1:1 대화방 커뮤니티

제4조 (청약철회 및 환불)
1. 회사 및 입점사 상품을 구매한 이용자는 전자상거래법 제17조에 따라 상품 수령 후 7일 이내에 청약철회를 요청할 수 있습니다.
2. 단, 소비자의 귀책사유로 상품이 멸실/훼손된 경우 또는 신선식품 등 시간의 경과에 의해 재판매가 불가능한 상품은 청약철회가 제한될 수 있습니다.`,
  },
  'privacy-policy': {
    title: '주식회사 모꼬글로벌 개인정보처리방침',
    category: '개인정보 보호법 제30조 준수',
    body: `주식회사 모꼬글로벌(이하 "회사")은 정보주체의 자유와 권리 보호를 위해 「개인정보 보호법」 및 관계 법령이 정한 바를 준수하여, 적법하게 개인정보를 처리하고 안전하게 관리하고 있습니다.

1. 개인정보의 수집 및 이용 목적
- 회원 가입 및 본인 확인, 부정이용 방지
- 상품 주문, 에스크로 결제 이행, 배송 및 정산금 지급
- 거리 및 위치기반 이웃 추천 및 지역 라이브 방송 추천
- 고객 불만 처리 및 분쟁 조정을 위한 기록 보존

2. 수집하는 개인정보 항목
- 필수 항목: 휴대전화번호, 닉네임, 성별, 연령, 계좌번호(판매자 및 크리에이터)
- 선택 항목: 프로필 사진, 관심사, 행정동 단위 위치정보(동 단위 마스킹)

3. 개인정보의 보유 및 이용 기간
- 회원 탈퇴 시 지체 없이 5일 이내 파기 원칙.
- 관계 법령에 따른 보존:
  • 대금결제 및 재화공급에 관한 기록: 5년 (전자상거래법)
  • 계약 또는 청약철회 등에 관한 기록: 5년 (전자상거래법)
  • 소비자의 불만 또는 분쟁처리에 관한 기록: 3년 (전자상거래법)
  • 웹사이트 접속 기록: 3개월 (통신비밀보호법)

4. 개인정보보호책임자
- 성명: 정진우
- 직책: 대표이사 / 개인정보보호책임자 (CPO)
- 문의처: privacy@mocco.kr / 1588-0000`,
  },
  'financial-terms': {
    title: '전자금융거래 이용약관',
    category: '전자금융거래법 준수',
    body: `제1조 (목적)
본 약관은 주식회사 모꼬글로벌(이하 "회사")이 제공하는 전자지급결제대행서비스, 선불전자지급수단(모꼬 머니 및 모꼬 꿀떡) 발행 및 관리서비스, 결제대금예치(에스크로) 서비스를 이용자가 이용함에 있어 회사와 이용자 간의 전자금융거래의 법률관계를 정하는 것을 목적으로 합니다.

제2조 (결제대금예치서비스 - 에스크로)
1. 회사는 전자상거래 등에서의 소비자보호에 관한 법률 제24조에 따라 선지급식 통신판매에 있어서 소비자가 요청하는 경우 토스페이먼츠 및 제휴 금융기관을 통한 결제대금예치(에스크로) 서비스를 제공합니다.
2. 구매자가 물품을 정상 수령하고 [구매확정]을 완료한 후 또는 법정 기한 내에 이의 제기가 없는 경우에 한하여 판매자에게 대금을 정산 지급합니다.

제3조 (선불전자지급수단 - 모꼬 꿀떡 및 모꼬 머니)
1. 이용자는 계좌이체, 신용카드, 이벤트 리워드 등을 통해 모꼬 꿀떡을 충전하거나 적립받을 수 있습니다.
2. 충전된 모꼬 꿀떡은 라이브 방송 후원, 1:1 대화방 입장 및 3D 선물 교환에 사용되며, 마켓 상품 결제 및 판매 정산은 모꼬 머니(KRW)로 안전하게 처리됩니다.`,
  },
  'youth-protection': {
    title: '청소년보호정책',
    category: '청소년 보호법 준수',
    body: `주식회사 모꼬글로벌은 청소년이 유해한 환경으로부터 보호받고 유익한 매체를 이용할 수 있도록 「청소년 보호법」 및 정보통신윤리위원회 심의규정을 준수하고 있습니다.

1. 유해정보에 대한 청소년접근제한 및 관리조치
회사는 청소년이 아무런 제약 없이 유해미디어 및 성인물에 접근하지 못하도록 별도의 연령인증 장치를 마련하고 있습니다.

2. 청소년보호책임자 및 담당자
- 청소년보호책임자: 정진우 대표이사
- 연락처: youth@mocco.kr / 1588-0000`,
  },
}

/**
 * 🎙️ 모꼬 LIVE 방송 준비중 스탠바이 카드 (유저 제공 TV 컬러바 + 우주 밤하늘 감성 테마)
 * 실시간 방송이 비어있을 때 슬롯을 채우고, 방송이 시작되면 자동으로 교체됨
 */
function MoccoLiveStandbyCard({ index = 1 }: { index?: number }) {
  const { toast } = useToast()
  return (
    <div
      onClick={() => {
        toast({
          title: '🎙️ 스트리머가 방송을 준비 중이에요!',
          description: '새로운 라이브가 곧 시작됩니다. 채널을 고정하고 조금만 기다려 주세요! ✨',
        })
      }}
      className="group relative flex flex-col overflow-hidden rounded-2xl bg-slate-950 border border-slate-800/80 shadow-2xs hover:shadow-lg hover:border-pink-500/50 transition-all cursor-pointer"
    >
      {/* Aspect-square Cover area with starry night + TV test pattern ribbon */}
      <div className="relative aspect-square w-full bg-[#0a0f1d] overflow-hidden flex flex-col justify-between p-3 select-none">
        {/* Background Starry Night Gradient with glowing nebula */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-950/70 via-slate-950 to-black pointer-events-none" />
        <div className="absolute inset-0 opacity-25 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />

        {/* Top: Retro TV SMPTE Color Bars Ribbon (위 이미지 2 반영) */}
        <div className="relative z-10 flex h-1.5 w-full rounded-full overflow-hidden shadow-xs opacity-90 group-hover:opacity-100 transition-opacity">
          <div className="flex-1 bg-[#c0c0c0]" />
          <div className="flex-1 bg-[#d4d400]" />
          <div className="flex-1 bg-[#00d4d4]" />
          <div className="flex-1 bg-[#00d400]" />
          <div className="flex-1 bg-[#d400d4]" />
          <div className="flex-1 bg-[#d40000]" />
          <div className="flex-1 bg-[#0000d4]" />
        </div>

        {/* Center: Camera/Standby icon & text (위 이미지 4 반영) */}
        <div className="relative z-10 flex flex-col items-center justify-center text-center my-auto px-2">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-1.5 sm:mb-2 group-hover:scale-110 group-hover:border-pink-500/40 group-hover:bg-pink-500/10 transition-all duration-300">
            <Radio className="h-4 w-4 sm:h-5 sm:w-5 text-pink-400 animate-pulse" />
          </div>
          <span className="text-[9px] tracking-widest text-slate-400 font-medium uppercase mb-0.5">
            See you next time
          </span>
          <h5 className="text-xs sm:text-sm font-black text-white leading-tight">
            스트리머가<br /><span className="text-pink-400">방송을 준비중</span>이에요!
          </h5>
          <p className="text-[9px] sm:text-[10px] text-slate-400 mt-1 line-clamp-1">
            그대의 행복마저 나의 행복이길 ✨
          </p>
        </div>

        {/* Bottom: Next On-Air Badge */}
        <div className="relative z-10 flex items-center justify-between text-[10px]">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-900/80 border border-slate-700/60 text-slate-300 font-semibold backdrop-blur-xs text-[9px] sm:text-[10px]">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-ping" />
            ON-AIR 준비중
          </span>
          <span className="text-[9px] text-slate-500 font-mono">STANDBY #{index}</span>
        </div>
      </div>

      {/* Info panel underneath */}
      <div className="p-2.5 space-y-1 bg-slate-900/90 border-t border-slate-800">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
            <span className="text-xs">🎙️</span>
          </div>
          <span className="text-xs font-bold text-slate-300 truncate">
            모꼬 크리에이터
          </span>
        </div>
        <h4 className="font-bold text-xs text-slate-400 line-clamp-1 group-hover:text-pink-400 transition-colors">
          새로운 라이브 방송이 곧 시작됩니다
        </h4>
      </div>
    </div>
  )
}

/**
 * 🎁 모꼬마켓 상품 준비중 스탠바이 카드 (유저 제공 알림 원형 아이콘 + 준비중 태그 감성 테마)
 * 상품 그리드의 빈 공간을 채우고, 새 상품이 등록되면 자동으로 교체됨
 */
function MoccoMarketStandbyCard({ index = 1 }: { index?: number }) {
  const { toast } = useToast()
  return (
    <div
      onClick={() => {
        toast({
          title: '🎁 상품 준비중입니다.',
          description: '새로운 모꼬 특가 상품이 등록될 예정입니다. 조금만 기다려 주세요! ✨',
        })
      }}
      className="bg-white rounded-2xl border border-dashed border-slate-300 p-3 shadow-2xs hover:shadow-md hover:border-pink-300 transition-all cursor-pointer flex flex-col justify-between group select-none"
    >
      <div>
        {/* Aspect-square Image area (위 이미지 1 & 이미지 3 반영) */}
        <div className="aspect-square w-full rounded-xl overflow-hidden bg-gradient-to-b from-slate-50 to-slate-100/80 relative mb-2.5 flex flex-col items-center justify-center p-3 text-center border border-slate-100">
          {/* Top hanger tag style badge (이미지 3 반영) */}
          <div className="absolute top-2 left-2 flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800 text-white text-[9px] font-extrabold shadow-2xs">
            <span>🏷️ 준비중</span>
          </div>

          {/* Center Exclamation Circle (이미지 1 반영) */}
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-slate-200/90 flex items-center justify-center text-slate-600 mb-1.5 sm:mb-2 group-hover:scale-110 group-hover:bg-pink-100 group-hover:text-pink-600 transition-all duration-300">
            <AlertCircle className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.5]" />
          </div>

          <h5 className="font-extrabold text-xs sm:text-sm text-slate-800 leading-tight">
            상품 준비중입니다.
          </h5>
          <p className="text-[9px] sm:text-[10px] text-slate-500 mt-1 leading-snug">
            새로운 상품이 등록될 예정입니다.<br />
            <span className="text-slate-600 font-medium">조금만 기다려 주세요!</span>
          </p>
        </div>

        {/* Title area */}
        <div className="flex items-start gap-1.5">
          <span className="text-xs font-black text-slate-400 shrink-0 leading-tight">
            NEW
          </span>
          <h5 className="font-bold text-xs text-slate-600 line-clamp-1 group-hover:text-pink-600 transition-colors">
            [입고 대기] 모꼬 추천 프리미엄 상품
          </h5>
        </div>

        <div className="flex items-baseline gap-1.5 pt-1">
          <span className="font-extrabold text-xs text-pink-500">
            COMING SOON
          </span>
          <span className="text-[10px] sm:text-[11px] text-slate-400 font-semibold">
            특가 오픈 예정 #{index}
          </span>
        </div>
      </div>

      <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
        <span className="font-medium">모꼬 검증 셀러</span>
        <span className="text-pink-500 font-bold">입고 준비중 ✨</span>
      </div>
    </div>
  )
}

/**
 * 🏷️ 모꼬 공동구매 준비중 스탠바이 카드
 */
function MoccoGroupBuyStandbyCard({ index = 1 }: { index?: number }) {
  const { toast } = useToast()
  return (
    <Card
      onClick={() => {
        toast({
          title: '🏷️ 공동구매 준비중입니다.',
          description: '곧 새로운 파격 공동구매 핫딜이 오픈됩니다! 조금만 기다려 주세요. ✨',
        })
      }}
      className="group overflow-hidden rounded-3xl cursor-pointer hover:shadow-lg transition-all border border-dashed border-slate-300 bg-white flex flex-col justify-between select-none"
    >
      <div>
        <div className="aspect-square w-full bg-gradient-to-b from-rose-50/60 to-purple-50/60 overflow-hidden relative flex flex-col items-center justify-center p-4 text-center">
          <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
            <span className="bg-amber-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-2xs">
              공구 준비중
            </span>
            <span className="bg-slate-900/80 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
              NEXT 핫딜
            </span>
          </div>

          <div className="w-12 h-12 rounded-full bg-rose-100 flex items-center justify-center text-[#FF3B6B] mb-2 group-hover:scale-110 transition-transform">
            <AlertCircle className="w-6 h-6 stroke-[2.5]" />
          </div>
          <h5 className="font-extrabold text-xs sm:text-sm text-slate-800 leading-tight">
            공구 상품 준비중입니다.
          </h5>
          <p className="text-[10px] text-slate-500 mt-1">
            모꼬 본사 검증 파격 특가 공구 오픈 예정!
          </p>
        </div>

        <CardContent className="p-4 space-y-2">
          <span className="text-[10px] text-muted-foreground font-semibold block truncate">
            모꼬 본사 공식 공구관
          </span>
          <h4 className="font-bold text-xs sm:text-sm text-slate-700 line-clamp-1 group-hover:text-[#FF3B6B] transition-colors">
            [공구 오픈 예정] 프리미엄 핫딜 #{index}
          </h4>
          <div className="flex items-baseline gap-2">
            <span className="font-extrabold text-sm text-[#FF3B6B]">
              COMING SOON
            </span>
            <span className="text-xs text-slate-400">
              최대 70% 할인 예정
            </span>
          </div>
        </CardContent>
      </div>

      <div className="p-4 pt-0">
        <Button
          size="sm"
          className="w-full h-9 text-xs font-bold bg-slate-100 text-slate-500 border border-slate-200 hover:bg-rose-50 hover:text-[#FF3B6B] rounded-xl transition-all"
        >
          오픈 알림받기
        </Button>
      </div>
    </Card>
  )
}

/**
 * 🥕 모꼬 중고마켓 판매 유도 스탠바이 카드 (가지고 계신 중고 판매해 보세요)
 * 기본 4개 박스 유지 및 슬롯 채움, 클릭 시 중고 판매글 작성 모달 오픈
 */
function MoccoUsedSellStandbyCard({ onClick, index = 1 }: { onClick?: () => void; index?: number }) {
  return (
    <Card
      onClick={onClick}
      className="group overflow-hidden rounded-3xl cursor-pointer hover:shadow-lg transition-all border border-dashed border-orange-300 bg-white flex flex-col justify-between select-none"
    >
      <div>
        {/* Aspect-square illustration area */}
        <div className="aspect-square w-full bg-gradient-to-b from-orange-50 via-amber-50/50 to-orange-100/40 overflow-hidden relative flex flex-col items-center justify-center p-4 text-center">
          <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
            <span className="bg-orange-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-2xs">
              🥕 이웃 장터
            </span>
            <span className="bg-slate-900/80 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
              수수료 0원
            </span>
          </div>

          <div className="w-12 h-12 rounded-full bg-orange-100 flex items-center justify-center text-orange-600 mb-2 group-hover:scale-110 transition-transform shadow-xs">
            <PlusCircle className="w-6 h-6 stroke-[2.5]" />
          </div>
          <h5 className="font-extrabold text-xs sm:text-sm text-slate-800 leading-tight">
            가지고 계신 중고 물품을<br />
            <span className="text-orange-600">지금 판매해 보세요!</span>
          </h5>
          <p className="text-[10px] text-slate-500 mt-1.5 leading-snug">
            잠자는 물건 등록하고<br />가까운 이웃과 안심 직거래해요 🥕
          </p>
        </div>

        <CardContent className="p-3.5 space-y-1">
          <span className="text-[10px] text-muted-foreground font-semibold block truncate">
            📍 내 동네 이웃 직거래
          </span>
          <h4 className="font-bold text-xs sm:text-sm text-slate-800 line-clamp-1 group-hover:text-orange-600 transition-colors">
            우리 동네 중고물품 판매 등록하기 #{index}
          </h4>
          <p className="font-extrabold text-sm sm:text-base text-orange-600">
            즉시 무료 등록
          </p>
          <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-1 border-t">
            <span>안전결제 지원</span>
            <span className="text-orange-600 font-bold">1분 간편 등록</span>
          </div>
        </CardContent>
      </div>

      <div className="p-3.5 pt-0">
        <Button
          size="sm"
          className="w-full h-8 sm:h-9 text-xs font-bold bg-orange-500 hover:bg-orange-600 text-white rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5"
        >
          <PlusCircle className="h-3.5 w-3.5" />
          <span>내 중고 판매하기</span>
        </Button>
      </div>
    </Card>
  )
}

// 5 Mobile App Equivalent Tabs
type ActiveTab = 'HOME' | 'MARKET' | 'LIVE' | 'CHAT' | 'MY'

function getDeletedSudaIds(): Set<string> {
  if (typeof window === 'undefined') return new Set()
  try {
    return new Set(JSON.parse(localStorage.getItem('mocco_deleted_suda_ids') || '[]'))
  } catch (e) {
    return new Set()
  }
}

function getDeletedChatIds(): Set<string> {
  if (typeof window === 'undefined') return new Set()
  try {
    return new Set(JSON.parse(localStorage.getItem('mocco_deleted_chat_ids') || '[]'))
  } catch (e) {
    return new Set()
  }
}

export default function CustomerWebStorefrontPage() {
  const router = useRouter()
  const { toast } = useToast()
  const [companyInfo, setCompanyInfo] = useState<CompanyInfo>(DEFAULT_COMPANY_INFO)

  useEffect(() => {
    void getPublicCompanyInfo()
      .then((d) => {
        if (d) setCompanyInfo({ ...DEFAULT_COMPANY_INFO, ...d })
      })
      .catch(() => {})
  }, [])
  const {
    user,
    role,
    isAuthenticated,
    isLoginModalOpen,
    openLoginModal,
    closeLoginModal,
    isMerchantModalOpen,
    openMerchantModal,
    closeMerchantModal,
    isCreatorModalOpen,
    openCreatorModal,
    closeCreatorModal,
    quickLogin,
    socialLogin,
    emailLogin,
    switchRole,
    applyMerchant,
    applyCreator,
    logout,
    requireAuth,
    isBannedModalOpen,
    banInfo,
    closeBannedModal,
  } = useWebAuth()

  // 1. Navigation Active Tab (모바일 앱 5대 구조와 100% 동일)
  const [activeTab, setActiveTab] = useState<ActiveTab>('HOME')

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const tab = new URLSearchParams(window.location.search).get('tab')
      if (tab === 'HOME' || tab === 'MARKET' || tab === 'LIVE' || tab === 'CHAT' || tab === 'MY') {
        setActiveTab(tab)
      }
    }
  }, [])

  // 2. Sub-tab Filters
  const [marketSubTab, setMarketSubTab] = useState<'C2C_USED' | 'B2C_NORMAL' | 'B2C_GROUP'>('C2C_USED')
  const [chatSubTab, setChatSubTab] = useState<'FRIENDS' | 'SUDA' | 'CHATS'>('FRIENDS')
  const [chatBoxFilter, setChatBoxFilter] = useState<'ALL' | 'SUDA' | 'MARKET'>('ALL')
  const [isGiftPickerOpen, setIsGiftPickerOpen] = useState(false)
  const [activeGiftCategory, setActiveGiftCategory] = useState<'all' | 'mocco_special' | 'mocco_vip'>('all')
  const [activeGiftEffect, setActiveGiftEffect] = useState<{ name: string; icon: string; text: string } | null>(null)
  const [myPoints, setMyPoints] = useState(15000)
  const [friendGenderFilter, setFriendGenderFilter] = useState('전체')
  const [friendAgeFilter, setFriendAgeFilter] = useState('전체')
  const [liveCategoryFilter, setLiveCategoryFilter] = useState<string>('전체')
  const [marketCategoryFilter, setMarketCategoryFilter] = useState<string>('전체')
  const [friendRegionFilter, setFriendRegionFilter] = useState<string>('전체')

  // 3. Location State (지역 및 거리 설정)
  const [currentLocation, setCurrentLocation] = useState('서울 강남구 역삼1동')
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false)

  // 4. Data States
  const [lives, setLives] = useState<LiveRoomItem[]>(INITIAL_LIVES)
  const [top3Lives, setTop3Lives] = useState<LiveRoomItem[]>(INITIAL_LIVES.slice(0, 3))
  const [rankingsList, setRankingsList] = useState<LiveRankingItem[]>(LIVE_RANKINGS)
  const [usedProducts, setUsedProducts] = useState<UsedProductItem[]>(INITIAL_USED_PRODUCTS)
  const [marketProducts, setMarketProducts] = useState<MarketProductItem[]>(INITIAL_MARKET_PRODUCTS)
  const [sudaPosts, setSudaPosts] = useState<SudaPostItem[]>(INITIAL_SUDA_POSTS)
  const [friends, setFriends] = useState<NeighborFriendItem[]>(INITIAL_FRIENDS)
  const [chatRooms, setChatRooms] = useState<ChatRoomItem[]>(INITIAL_CHAT_ROOMS)
  const [activeChatRoom, setActiveChatRoom] = useState<ChatRoomItem | null>(INITIAL_CHAT_ROOMS[0])
  const [chatInputText, setChatInputText] = useState('')
  const [isChatMenuOpen, setIsChatMenuOpen] = useState(false)
  const [isReportModalOpen, setIsReportModalOpen] = useState(false)
  const [reportReasonText, setReportReasonText] = useState('')
  const [isSubmittingReport, setIsSubmittingReport] = useState(false)
  const [isAttachSheetOpen, setIsAttachSheetOpen] = useState(false)
  const [webTradeStatus, setWebTradeStatus] = useState<string>('ACTIVE')
  const [webTradeRole, setWebTradeRole] = useState<'SELLER' | 'BUYER' | 'NONE'>('NONE')
  const [isWebEscrowReqOpen, setIsWebEscrowReqOpen] = useState(false)
  const [isWebShipmentOpen, setIsWebShipmentOpen] = useState(false)
  const [isWebReviewOpen, setIsWebReviewOpen] = useState(false)
  const [webTradeBusy, setWebTradeBusy] = useState(false)
  const [webBankNudge, setWebBankNudge] = useState(false)
  const chatFileInputRef = useRef<HTMLInputElement>(null)
  const [sudaInputText, setSudaInputText] = useState('')
  const [isCreateSudaRoomOpen, setIsCreateSudaRoomOpen] = useState(false)
  const [newRoomTitle, setNewRoomTitle] = useState('')
  const [newRoomCategory, setNewRoomCategory] = useState('술 한잔/맛집')
  const [newRoomEntryFee, setNewRoomEntryFee] = useState(500)
  const [sudaCategoryFilter, setSudaCategoryFilter] = useState('전체')
  const [heroIndex, setHeroIndex] = useState(0)
  const [activeHomeEvents, setActiveHomeEvents] = useState<EventCampaignItem[]>([])


  // 전역 장바구니 Drawer 상태 및 아이템
  const [isCartOpen, setIsCartOpen] = useState(false)
  const [cartItems, setCartItems] = useState<Array<{
    id: string
    name: string
    price: number
    quantity: number
    image: string
    shippingFee: number
  }>>([])

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = JSON.parse(localStorage.getItem('mocco_cart') || '[]')
        setCartItems(stored)
      } catch (e) {
        console.warn('Failed to load cart', e)
      }

      // 💬 1) 커스텀 수다방 목록 복원 (삭제된 수다방 완전 제외)
      try {
        const deletedSuda = getDeletedSudaIds()
        const storedSuda = localStorage.getItem('mocco_custom_suda_rooms')
        if (storedSuda !== null) {
          const parsedSuda = JSON.parse(storedSuda)
          if (Array.isArray(parsedSuda)) {
            const filteredCustom = parsedSuda.filter((item: any) => !deletedSuda.has(item.id))
            const initialFiltered = INITIAL_SUDA_POSTS.filter((item) => !deletedSuda.has(item.id))
            const customIds = new Set(filteredCustom.map((item: any) => item.id))
            const remaining = initialFiltered.filter((item) => !customIds.has(item.id))
            setSudaPosts([...filteredCustom, ...remaining])
          }
        } else {
          setSudaPosts((prev) => prev.filter((item) => !deletedSuda.has(item.id)))
        }
      } catch (e) {
        console.warn('Failed to load custom suda rooms', e)
      }

      // 🎙️ 2) 커스텀 라이브 방송 목록 복원
      try {
        const storedLives = localStorage.getItem('mocco_custom_lives')
        if (storedLives) {
          const parsedLives = JSON.parse(storedLives)
          if (Array.isArray(parsedLives) && parsedLives.length > 0) {
            setLives((prev) => {
              const ids = new Set(parsedLives.map((item: any) => item.id))
              const remaining = prev.filter((item) => !ids.has(item.id))
              return [...parsedLives, ...remaining]
            })
            setTop3Lives((prev) => {
              const ids = new Set(parsedLives.map((item: any) => item.id))
              const remaining = prev.filter((item) => !ids.has(item.id))
              return [...parsedLives.slice(0, 3), ...remaining.slice(0, 3)].slice(0, 3)
            })
          }
        }
      } catch (e) {
        console.warn('Failed to load custom live rooms', e)
      }

      // 💌 3) 1:1 대화방 목록 및 대화 기록 복원 (퇴장/삭제된 방 완전 제외)
      try {
        const deletedChats = getDeletedChatIds()
        const storedChats = localStorage.getItem('mocco_custom_chat_rooms')
        if (storedChats !== null) {
          const parsedChats = JSON.parse(storedChats)
          if (Array.isArray(parsedChats)) {
            const filtered = parsedChats.filter((c: any) => !deletedChats.has(c.id))
            setChatRooms(filtered)
            setActiveChatRoom((prev) => {
              if (prev && filtered.some((r: any) => r.id === prev.id)) return prev
              return filtered[0] || null
            })
          }
        } else {
          const filteredInitial = INITIAL_CHAT_ROOMS.filter((c) => !deletedChats.has(c.id))
          setChatRooms(filteredInitial)
          setActiveChatRoom((prev) => {
            if (prev && filteredInitial.some((r: any) => r.id === prev.id)) return prev
            return filteredInitial[0] || null
          })
        }
      } catch (e) {
        console.warn('Failed to load custom chat rooms', e)
      }

      try {
        const storedHq = localStorage.getItem('mocco_hq_direct_products')
        if (storedHq) {
          const parsedHq = JSON.parse(storedHq)
          if (Array.isArray(parsedHq) && parsedHq.length > 0) {
            const mappedHqItems: MarketProductItem[] = parsedHq.map((p: any) => ({
              id: p.id,
              title: p.name,
              description: p.description || p.subTitle || '',
              price: Number(p.salePriceKrw || p.priceKrw),
              originalPrice: Number(p.priceKrw || p.salePriceKrw),
              type: p.planType === 'GROUP_BUY' ? 'B2C_GROUP' : 'B2C_NORMAL',
              ownerType: 'HEADQUARTERS',
              isHqDirect: true,
              category:
                p.category === 'FOOD'
                  ? '식품/신선'
                  : p.category === 'DIGITAL'
                  ? '디지털/가전'
                  : p.category === 'LIVING'
                  ? '리빙/생활'
                  : p.category === 'BEAUTY'
                  ? '뷰티/케어'
                  : '패션/잡화',
              images: Array.isArray(p.images) && p.images.length > 0
                ? p.images
                : ['https://images.unsplash.com/photo-1544025162-d76694265947?w=800'],
              sellerName: '모꼬(MOCCO) 본사 직영관',
              shippingFee: Number(p.shippingFee || 0),
              stock: Number(p.stock || 100),
              status: p.status || 'ACTIVE',
              affiliateCommissionRate: Number(p.affiliateCommissionRate || 10.0),
              salesCount: Number(p.salesCount || 0),
              orderCount: Math.floor(Number(p.salesCount || 0) * 0.8),
              rating: 5.0,
              reviewCount: Math.floor(Number(p.salesCount || 0) * 0.3),
            }))

            setMarketProducts((prev) => {
              const hqIds = new Set(mappedHqItems.map((item: any) => item.id))
              const remaining = prev.filter((item) => !hqIds.has(item.id))
              return [...mappedHqItems, ...remaining]
            })
          }
        }
      } catch (e) {
        console.warn('Failed to load HQ direct products', e)
      }

      // 💬 5) 서버 실시간 수다방 및 친구들 목록 동기화
      try {
        const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, '') || 'https://tok-friends-api.onrender.com/v1'
        const deletedSuda = getDeletedSudaIds()

        const fetchSuda = async () => {
          try {
            let res = await fetch('/api/backend/suda/posts').catch(() => null)
            if (!res || !res.ok) {
              res = await fetch(`${apiBase}/suda/posts`).catch(() => null)
            }
            if (res && res.ok) {
              const data = await res.json()
              const items = Array.isArray(data?.items)
                ? data.items
                : Array.isArray(data?.data)
                ? data.data
                : Array.isArray(data)
                ? data
                : []
              if (items.length > 0) {
                const mapped = items
                  .filter((p: any) => !deletedSuda.has(p.id))
                  .map((p: any) => {
                    const rawNick = p.author?.nickname || p.author?.displayName || p.nickname || '모꼬이웃'
                    const isAnonymousOrSelf = !rawNick || rawNick === '나 (이웃)' || rawNick === '나' || rawNick === '이웃'
                    const normalizedNick = isAnonymousOrSelf ? '테스트01' : rawNick
                    const normalizedAuthorId = p.author?.id || (p as any).authorId || (normalizedNick === '테스트01' ? 'u-tester-01' : 'u-tester-02')

                    return {
                      id: p.id,
                      authorId: normalizedAuthorId,
                      nickname: normalizedNick,
                      avatar:
                        p.author?.avatarUrl ||
                        p.avatar ||
                        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300',
                      region: p.neighborhood || p.region || '역삼1동',
                      distance: typeof p.distanceKm === 'number' ? `${p.distanceKm}km` : p.distance || '0.8km',
                      time: p.createdAt
                        ? typeof p.createdAt === 'string' && p.createdAt.includes('분')
                          ? p.createdAt
                          : '최근'
                        : '방금 전',
                      title: p.title || p.content?.slice(0, 30) || '수다글',
                      content: p.content || '',
                      entryFee: Number(p.entryFee || 0),
                      category: p.category || '일상',
                      likes: Number(p.likesCount || p.likeCount || 0),
                      comments: Number(p.repliesCount || p.commentCount || 0),
                    }
                  })
                if (mapped.length > 0) {
                  setSudaPosts((prev) => {
                    const existingIds = new Set(mapped.map((m: any) => m.id))
                    let customFromStorage: SudaPostItem[] = []
                    try {
                      const raw = localStorage.getItem('mocco_custom_suda_rooms')
                      if (raw) {
                        const parsed = JSON.parse(raw)
                        if (Array.isArray(parsed)) {
                          customFromStorage = parsed.filter((p: any) => !deletedSuda.has(p.id))
                        }
                      }
                    } catch {}
                    const allCustom = [...customFromStorage, ...prev]
                    const seenIds = new Set<string>()
                    const userCreated: SudaPostItem[] = []
                    allCustom.forEach((p) => {
                      if (!seenIds.has(p.id) && !deletedSuda.has(p.id)) {
                        if (p.id.startsWith('suda-room-') || p.id.startsWith('suda-post-') || !existingIds.has(p.id)) {
                          seenIds.add(p.id)
                          userCreated.push(p)
                        }
                      }
                    })
                    const remainingMapped = mapped.filter((m: any) => !seenIds.has(m.id))
                    return [...userCreated, ...remainingMapped]
                  })
                }
              }
            }
          } catch (err) {
            console.warn('Failed to sync suda posts from server:', err)
          }
        }
        void fetchSuda()

        const fetchDiscover = async () => {
          try {
            let res = await fetch('/api/backend/discover').catch(() => null)
            if (!res || !res.ok) {
              res = await fetch('/api/backend/users/discover').catch(() => null)
            }
            if (!res || !res.ok) {
              res = await fetch(`${apiBase}/discover`).catch(() => null)
            }
            if (res && res.ok) {
              const data = await res.json()
              const rawItems = Array.isArray(data?.data)
                ? data.data
                : Array.isArray(data?.items)
                ? data.items
                : Array.isArray(data)
                ? data
                : []
              const items = rawItems.filter((u: any) => {
                const nick = String(u.nickname || u.displayName || u.name || '').toLowerCase()
                const role = String(u.role || '').toUpperCase()
                return (
                  u.id !== 'admin_super_user' &&
                  role !== 'ADMIN' &&
                  role !== 'SUPERADMIN' &&
                  !nick.includes('super admin') &&
                  !nick.includes('슈퍼어드민') &&
                  nick !== 'admin' &&
                  nick !== '관리자'
                )
              })
              if (items.length > 0) {
                const mapped = items.map((u: any, idx: number) => ({
                  id: u.id || `friend-${idx + 1}`,
                  nickname: u.nickname || u.displayName || u.name || `이웃${idx + 1}`,
                  avatar:
                    u.avatar ||
                    u.avatarUrl ||
                    `https://api.dicebear.com/7.x/avataaars/png?seed=${encodeURIComponent(u.nickname || u.id)}`,
                  region: u.region || (u.region1 ? `${u.region1} ${u.region2 || ''}`.trim() : '서울 강남구'),
                  distance: typeof u.distance === 'number' ? `${u.distance}km` : u.distance || '0.5km',
                  mannerTemp: Number(u.mannerTemp || 36.5),
                  statusMessage: u.statusMessage || u.headline || u.bio || '모꼬에서 만나요!',
                  isOnline: u.isOnline !== undefined ? Boolean(u.isOnline) : true,
                  gender:
                    u.gender === 'female' || u.gender === '여' || u.gender === '여성' || u.genderKo === '여성'
                      ? '여'
                      : '남',
                  age: Number(u.age || 26),
                }))
                setFriends(mapped)
              }
            }
          } catch (err) {
            console.warn('Failed to sync friends from server:', err)
          }
        }
        void fetchDiscover()
      } catch (err) {
        console.warn('Failed to initialize server sync:', err)
      }
    }
  }, [])

  // 💬 전체수다 탭 진입 시 실시간 최신 목록 동기화
  useEffect(() => {
    if (chatSubTab === 'SUDA') {
      const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, '') || 'https://tok-friends-api.onrender.com/v1'
      const deletedSuda = getDeletedSudaIds()
      fetch(`${apiBase}/suda/posts`)
        .then((r) => r.json())
        .then((data) => {
          const items = Array.isArray(data?.items)
            ? data.items
            : Array.isArray(data?.data)
            ? data.data
            : Array.isArray(data)
            ? data
            : []
          if (items.length > 0) {
            const mapped = items
              .filter((p: any) => !deletedSuda.has(p.id))
              .map((p: any) => {
                const rawNick = p.author?.nickname || p.author?.displayName || p.nickname || '모꼬이웃'
                const isAnonymousOrSelf = !rawNick || rawNick === '나 (이웃)' || rawNick === '나' || rawNick === '이웃'
                const normalizedNick = isAnonymousOrSelf ? '테스트01' : rawNick
                const normalizedAuthorId = p.author?.id || (p as any).authorId || (normalizedNick === '테스트01' ? 'u-tester-01' : 'u-tester-02')

                return {
                  id: p.id,
                  authorId: normalizedAuthorId,
                  nickname: normalizedNick,
                  avatar:
                    p.author?.avatarUrl ||
                    p.avatar ||
                    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300',
                  region: p.neighborhood || p.region || '역삼1동',
                  distance: typeof p.distanceKm === 'number' ? `${p.distanceKm}km` : p.distance || '0.8km',
                  time: p.createdAt
                    ? typeof p.createdAt === 'string' && p.createdAt.includes('분')
                      ? p.createdAt
                      : '최근'
                    : '방금 전',
                  title: p.title || p.content?.slice(0, 30) || '수다글',
                  content: p.content || '',
                  entryFee: Number(p.entryFee || 0),
                  category: p.category || '일상',
                  likes: Number(p.likesCount || p.likeCount || 0),
                  comments: Number(p.repliesCount || p.commentCount || 0),
                }
              })
            if (mapped.length > 0) {
              setSudaPosts((prev) => {
                const existingIds = new Set(mapped.map((m: any) => m.id))
                let customFromStorage: SudaPostItem[] = []
                try {
                  const raw = localStorage.getItem('mocco_custom_suda_rooms')
                  if (raw) {
                    const parsed = JSON.parse(raw)
                    if (Array.isArray(parsed)) {
                      customFromStorage = parsed.filter((p: any) => !deletedSuda.has(p.id))
                    }
                  }
                } catch {}
                const allCustom = [...customFromStorage, ...prev]
                const seenIds = new Set<string>()
                const userCreated: SudaPostItem[] = []
                allCustom.forEach((p) => {
                  if (!seenIds.has(p.id) && !deletedSuda.has(p.id)) {
                    if (p.id.startsWith('suda-room-') || p.id.startsWith('suda-post-') || !existingIds.has(p.id)) {
                      seenIds.add(p.id)
                      userCreated.push(p)
                    }
                  }
                })
                const remainingMapped = mapped.filter((m: any) => !seenIds.has(m.id))
                return [...userCreated, ...remainingMapped]
              })
            }
          }
        })
        .catch(() => {})
    }
  }, [chatSubTab])

  const cartCount = cartItems.reduce((acc, item) => acc + item.quantity, 0)

  const updateCartQuantity = (id: string, delta: number) => {
    const updated = cartItems
      .map((item) => {
        if (item.id === id) {
          const newQty = item.quantity + delta
          return newQty > 0 ? { ...item, quantity: newQty } : null
        }
        return item
      })
      .filter(Boolean) as typeof cartItems

    setCartItems(updated)
    localStorage.setItem('mocco_cart', JSON.stringify(updated))
  }

  const removeCartItem = (id: string) => {
    const updated = cartItems.filter((item) => item.id !== id)
    setCartItems(updated)
    localStorage.setItem('mocco_cart', JSON.stringify(updated))
    toast({ title: '🗑️ 상품이 장바구니에서 삭제되었습니다.' })
  }

  // URL Query Params (?tab=MARKET&sub=C2C_USED, ?tab=CHAT&tradeId=...) Navigation Sync
  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    const tabParam = params.get('tab')
    const subParam = params.get('sub')
    const tradeIdParam = params.get('tradeId')

    if (tabParam && ['HOME', 'MARKET', 'LIVE', 'CHAT', 'MY'].includes(tabParam)) {
      setActiveTab(tabParam as ActiveTab)
    }
    if (subParam && ['C2C_USED', 'B2C_NORMAL', 'B2C_GROUP'].includes(subParam)) {
      setMarketSubTab(subParam as any)
    }

    const roomIdParam = params.get('roomId')
    if (roomIdParam) {
      setActiveTab('LIVE')
      getLiveRooms()
        .then((items) => {
          const found = items.find((r: any) => r.id === roomIdParam)
          if (found) {
            setActiveLiveModal({
              id: found.id,
              rank: 1,
              title: found.title || '모꼬 실시간 소통 라이브',
              category: found.category === 'talk' ? '일상/토크' : (found.category || '일상/토크'),
              hostNickname: found.host?.displayName || found.host?.nickname || found.host?.name || '호스트',
              hostAvatar: found.host?.avatarUrl || found.host?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500',
              viewerCount: Number(found.viewerCount || 0),
              coverUrl: found.coverUri || found.coverUrl || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800',
              hasCommerce: Boolean(found.hasCommerce || found.pinnedProduct || found.pinnedProductId),
              isOfficialCreator: Boolean(found.isOfficialCreator ?? true),
              pinnedProduct: found.pinnedProduct,
            })
          }
        })
        .catch(() => {})
    }

    // 중고물품 상세에서 [거래톡] 클릭하여 넘어온 경우
    if (tabParam === 'CHAT' && tradeIdParam) {
      setChatSubTab('CHATS')
      try {
        const stored = localStorage.getItem('mocco_active_trade_chat')
        if (stored) {
          const tradeInfo = JSON.parse(stored)
          const roomName = tradeInfo.seller || '판매자'
          const existing = chatRooms.find((r) => r.id === `trade-${tradeIdParam}` || r.productInfo?.id === tradeIdParam)
          if (existing) {
            setActiveChatRoom(existing)
          } else {
            const newTradeRoom: ChatRoomItem = {
              id: `trade-${tradeIdParam}`,
              type: 'MARKET',
              targetUserId: tradeInfo.sellerId,
              targetNickname: roomName,
              targetAvatar: tradeInfo.image || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200',
              lastMessage: `[거래톡] "${tradeInfo.title}" 중고물품 문의 및 안심거래 상담`,
              lastTime: '방금 전',
              unreadCount: 0,
              productInfo: {
                id: tradeInfo.id,
                sellerId: tradeInfo.sellerId,
                title: tradeInfo.title,
                price: Number(tradeInfo.price) || 0,
                image: tradeInfo.image,
              },
              messages: [
                {
                  id: `trade-msg-init-${Date.now()}`,
                  senderId: 'seller',
                  senderNickname: roomName,
                  senderAvatar: tradeInfo.image,
                  text: `안녕하세요! "${tradeInfo.title}" 중고물품 판매자입니다. 직거래 약속 또는 상단의 [안전결제 요청]을 눌러 안전거래를 진행하세요.`,
                  time: '방금 전',
                  isMe: false,
                },
              ],
            }
            setChatRooms((prev) => [newTradeRoom, ...prev])
            setActiveChatRoom(newTradeRoom)
          }
        }
      } catch (err) {
        console.warn('Failed to setup active trade chat', err)
      }
    }
  }, [])

  // 5. Legal Policy Modal State
  const [legalModalOpen, setLegalModalOpen] = useState(false)
  const [selectedLegalSlug, setSelectedLegalSlug] = useState<keyof typeof LEGAL_DOCUMENTS>('privacy-policy')

  // 6. Modals
  // Live Viewer Modal
  const [activeLiveModal, setActiveLiveModal] = useState<LiveRoomItem | null>(null)

  // 🔴 라이브 방송 시작 모달 상태 (1:N 대중 / 1:1 프라이빗 & 상품 판매 연동)
  const [isStartLiveModalOpen, setIsStartLiveModalOpen] = useState(false)
  const [newLiveTitle, setNewLiveTitle] = useState('')
  const [newLiveCategory, setNewLiveCategory] = useState('일상/토크')
  const [newLiveBroadcastType, setNewLiveBroadcastType] = useState<'PUBLIC' | 'PRIVATE'>('PUBLIC')
  const [newLiveEntryFee, setNewLiveEntryFee] = useState(0)
  const [newLivePinnedProduct, setNewLivePinnedProduct] = useState<LiveRoomItem['pinnedProduct'] | null>(null)
  const [liveProductPickerTab, setLiveProductPickerTab] = useState<'USED' | 'MERCHANT'>('USED')
  // Market Detail & Create Modals (통신판매 규정 준수 및 입점사 등록)
  const [selectedProductDetail, setSelectedProductDetail] = useState<MarketProductDetail | null>(null)
  const [isProductCreateModalOpen, setIsProductCreateModalOpen] = useState(false)
  const [editingMarketProduct, setEditingMarketProduct] = useState<MarketProductDetail | null>(null)
  // Mocco Point Payment & Charge Modal
  const [isPointChargeModalOpen, setIsPointChargeModalOpen] = useState(false)
  const [liveChatInput, setLiveChatInput] = useState('')
  const [liveChatMessages, setLiveChatMessages] = useState<LiveChatMessageItem[]>([
    { sender: '시스템', text: '모꼬(MOCCO) 실시간 라이브 방송에 오신 것을 환영합니다!', isSystem: true, time: '12:00' },
  ])

  // Live Stream Viewer & 3D Gift States
  const [liveGiftEffect, setLiveGiftEffect] = useState<{
    name: string
    icon: string
    description: string
    sender: string
    amount: number
  } | null>(null)
  const [isLiveGiftPickerOpen, setIsLiveGiftPickerOpen] = useState(false)
  const [liveGiftCategory, setLiveGiftCategory] = useState<'all' | 'mocco_special' | 'mocco_vip'>('all')
  const [adminGifts, setAdminGifts] = useState<MoccoChatGiftItem[]>(MOCCO_CHAT_GIFTS)

  // 관리자 등록 선물 목록 실시간 동기화
  useEffect(() => {
    getAdminGifts()
      .then((items) => {
        if (Array.isArray(items) && items.length > 0) {
          const mapped: MoccoChatGiftItem[] = items.map((item) => ({
            id: item.id || item.code,
            name: item.name,
            description: item.description || '',
            pricePoints: item.pricePoints || item.points || item.amount || 1000,
            thumbnailUrl: item.thumbnailUrl,
            icon: item.icon || (item.animationType === 'GOLDEN_KING_MOCCO' ? '👑🪙' : item.animationType === 'CLOUD_CAR_MOCCO' ? '🚗🎉' : item.animationType === 'BLUSHING_MOCCO' ? '☁️💖' : '🎁'),
            category: item.category || 'all',
            animationType: item.animationType,
          }))
          setAdminGifts(mapped)
        }
      })
      .catch(() => {})
  }, [])
  const [isLiveMuted, setIsLiveMuted] = useState(false)
  const [floatingHearts, setFloatingHearts] = useState<{ id: number; color: string; left: number }[]>([])
  const [isPinnedProductMinimized, setIsPinnedProductMinimized] = useState(false)
  const liveChatEndRef = useRef<HTMLDivElement>(null)
  const modalAgoraContainerRef = useRef<HTMLDivElement>(null)
  const modalAgoraClientRef = useRef<any>(null)
  const modalRemoteAudioTrackRef = useRef<any>(null)
  const modalRemoteVideoTrackRef = useRef<any>(null)
  const modalVideoRef = useRef<HTMLVideoElement>(null)
  const [isAgoraStreaming, setIsAgoraStreaming] = useState(false)
  const [isLiveEnded, setIsLiveEnded] = useState(false)
  const [liveEndedReason, setLiveEndedReason] = useState('')

  // ==========================================
  // 마이모꼬 (MY) 모바일 완전 동기화 상태들
  // ==========================================
  const [sellerRevenue, setSellerRevenue] = useState(185000)
  const [userNickname, setUserNickname] = useState(user?.nickname || '모꼬이웃')
  const [userAge, setUserAge] = useState(26)
  const [userGender, setUserGender] = useState<'여' | '남'>('여')
  const [userHeadline, setUserHeadline] = useState('이웃들과 따뜻하고 즐거운 소통 나누고 싶어요')
  const [userBio, setUserBio] = useState('')
  const [userRegion1, setUserRegion1] = useState('서울특별시')
  const [userRegion2, setUserRegion2] = useState('강남구')
  const [userInterests, setUserInterests] = useState<string[]>(['맛집탐방', '카페투어', '영화감상'])
  const [profileInterestInput, setProfileInterestInput] = useState('')
  const [chatRoomRate, setChatRoomRate] = useState(300)
  const [videoCallRate, setVideoCallRate] = useState(1000)
  const [notifyChat, setNotifyChat] = useState(true)
  const [notifyLive, setNotifyLive] = useState(true)
  const [notifyNightLimit, setNotifyNightLimit] = useState(false)
  const [cacheSize, setCacheSize] = useState('24.5 MB')
  const [blockedUsers, setBlockedUsers] = useState(['광고스팸러99', '불량유저01'])

  // 마이모꼬 모달 상태
  // 팔로워 / 팔로잉 모달 상태
  const [isFollowsModalOpen, setIsFollowsModalOpen] = useState(false)
  const [followsActiveTab, setFollowsActiveTab] = useState<'followers' | 'following'>('followers')
  const [followsSearchQuery, setFollowsSearchQuery] = useState('')
  const [followersList, setFollowersList] = useState<FollowUserItem[]>(INITIAL_FOLLOWERS)
  const [followingList, setFollowingList] = useState<FollowUserItem[]>(INITIAL_FOLLOWING)

  // 상대방 프로필 팝업 모달 상태
  const [isUserProfileModalOpen, setIsUserProfileModalOpen] = useState(false)
  const [profileActivePhotoIdx, setProfileActivePhotoIdx] = useState(0)
  const [selectedUserProfile, setSelectedUserProfile] = useState<FollowUserItem | null>(null)


  // 프로필 사진 9장 자동 롤링 (사진이 2장 이상일 때 3.5초마다 전환)
  useEffect(() => {
    if (!isUserProfileModalOpen || !selectedUserProfile?.photos || selectedUserProfile.photos.length <= 1) {
      return
    }
    const timer = setInterval(() => {
      setProfileActivePhotoIdx((prev) =>
        prev < (selectedUserProfile.photos?.length || 1) - 1 ? prev + 1 : 0
      )
    }, 3500)
    return () => clearInterval(timer)
  }, [isUserProfileModalOpen, selectedUserProfile?.photos])
  
  // 🎵 웹 브라우저 "모꼬" 알림음 합성 재생 (카톡 알림음처럼 산뜻한 2단계 차임벨)
  const playMoccoSoundWeb = useCallback(() => {
    if (typeof window === 'undefined') return
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
      if (!AudioCtx) return
      const ctx = new AudioCtx()
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {})
      }
      const now = ctx.currentTime

      // 1음 "모~" (포근한 트라이앵글파 E5 659Hz -> G5 784Hz)
      const osc1 = ctx.createOscillator()
      const gain1 = ctx.createGain()
      osc1.type = 'triangle'
      osc1.frequency.setValueAtTime(659.25, now)
      osc1.frequency.exponentialRampToValueAtTime(783.99, now + 0.12)
      gain1.gain.setValueAtTime(0.001, now)
      gain1.gain.exponentialRampToValueAtTime(0.28, now + 0.03)
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.18)
      osc1.connect(gain1)
      gain1.connect(ctx.destination)
      osc1.start(now)
      osc1.stop(now + 0.2)

      // 2음 "꼬!" (청아한 사인파 벨소리 C6 1046.5Hz 딩동~)
      const osc2 = ctx.createOscillator()
      const gain2 = ctx.createGain()
      osc2.type = 'sine'
      osc2.frequency.setValueAtTime(1046.5, now + 0.14)
      osc2.frequency.exponentialRampToValueAtTime(1174.66, now + 0.18)
      gain2.gain.setValueAtTime(0.001, now + 0.14)
      gain2.gain.exponentialRampToValueAtTime(0.35, now + 0.16)
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.75)
      osc2.connect(gain2)
      gain2.connect(ctx.destination)
      osc2.start(now + 0.14)
      osc2.stop(now + 0.8)
    } catch (err) {
      console.warn('Failed to play web Mocco sound:', err)
    }
  }, [])

  // 유저 단가 및 입장료 동기화
  useEffect(() => {
    if (user?.chatEntryFee !== undefined && user.chatEntryFee !== null) {
      setChatRoomRate(Number(user.chatEntryFee))
      setNewRoomEntryFee(Number(user.chatEntryFee))
    }
    if (user?.liveEntryFee !== undefined && user.liveEntryFee !== null) {
      setVideoCallRate(Number(user.liveEntryFee))
    }
  }, [user?.chatEntryFee, user?.liveEntryFee])

  // 실시간 웹소켓(Socket.io) 수다 & 1:1 채팅 & "모꼬" 알림 동기화
  const socketRef = useRef<any>(null)
  const activeChatRoomRef = useRef<ChatRoomItem | null>(null)
  const chatRoomsRef = useRef<ChatRoomItem[]>([])
  const mySentMessageIdsRef = useRef<Set<string>>(new Set())
  const receivedMessageIdsRef = useRef<Set<string>>(new Set())
  const playMoccoSoundWebRef = useRef(playMoccoSoundWeb)
  const toastRef = useRef(toast)
  playMoccoSoundWebRef.current = playMoccoSoundWeb
  toastRef.current = toast
  activeChatRoomRef.current = activeChatRoom
  chatRoomsRef.current = chatRooms

  useEffect(() => {
    const wsUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.replace('/v1', '') || 'https://tok-friends-api.onrender.com'
    const nextKey = `${user?.id || 'guest'}:${user?.nickname || '게스트'}`
    if (singletonWebSocket && singletonSocketKey === nextKey && (singletonWebSocket.connected || (singletonWebSocket as any).active)) {
      socketRef.current = singletonWebSocket
      return
    }
    if (singletonWebSocket && singletonSocketKey !== nextKey) {
      singletonWebSocket.disconnect()
      singletonWebSocket = null
    }
    const socket = io(wsUrl, {
      transports: ['websocket', 'polling'],
      query: {
        userId: user?.id || 'guest',
        nickname: user?.nickname || '게스트',
      },
    })
    singletonWebSocket = socket
    singletonSocketKey = nextKey
    socketRef.current = socket

    socket.on('connect', () => {
      console.log('Web socket connected to MOCCO server:', socket.id)
      socket.emit('connected', { userId: user?.id, nickname: user?.nickname })
      if (user?.id) {
        socket.emit('chat:join', { userId: user.id })
      }
      if (user?.nickname) {
        socket.emit('chat:join', { nickname: user.nickname })
      }
    })

    // 1) 실시간 수다방/수다글 등록 브로드캐스트
    socket.on('suda:new_post', (post: any) => {
      if (!post) return
      const mappedPost: SudaPostItem = {
        id: post.id || 'suda-' + Date.now(),
        nickname: post.authorNickname || post.author?.nickname || post.nickname || '모꼬이웃',
        avatar: post.authorAvatar || post.author?.avatarUrl || post.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300',
        region: post.neighborhood || post.region || '역삼1동',
        title: post.title || post.content?.slice(0, 30) || '새로운 수다글',
        content: post.content || '',
        entryFee: post.entryFee ?? 0,
        category: post.category || '일상',
        time: '방금 전',
        likes: post.likeCount ?? 0,
        comments: post.commentCount ?? 0,
      }
      setSudaPosts((prev) => {
        if (prev.some((p) => p.id === mappedPost.id || (p.nickname === mappedPost.nickname && p.title === mappedPost.title && p.content === mappedPost.content))) return prev
        return [mappedPost, ...prev]
      })
    })

    // 1-1) 실시간 수다방 삭제 브로드캐스트 수신
    socket.on('suda:delete_post', (data: any) => {
      const postId = typeof data === 'string' ? data : (data?.id || data?.postId)
      if (postId) {
        setSudaPosts((prev) => prev.filter((p) => p.id !== postId))
      }
    })
    socket.on('suda:deleted', (data: any) => {
      const postId = typeof data === 'string' ? data : (data?.id || data?.postId)
      if (postId) {
        setSudaPosts((prev) => prev.filter((p) => p.id !== postId))
      }
    })

    // 2) 실시간 1:1 채팅 도착 알림 ("모꼬" 사운드 + 팝업 배너)
    socket.on('chat:incoming', (data: any) => {
      if (!data) return

      const senderName = data.senderNickname || data.sender?.nickname || '모꼬이웃'
      const senderId = data.senderId || data.sender?.id
      const rawText = data.content || data.text || data.message || ''
      const previewText = data.type === 'gift' || data.backendType === 'gift'
        ? `🎁 [선물 도착] ${data.gift?.name || '3D 선물'}`
        : (rawText || '새로운 메시지가 도착했습니다.')

      // 🛡️ 내가 보낸 메시지의 에코 브로드캐스트인 경우 무시 (상대방 글로 복사되는 버그 완전 방지)
      const isMyMessage =
        (senderId && (senderId === user?.id || senderId === 'me')) ||
        (user?.nickname && senderName === user.nickname)
      if (isMyMessage) return

      const targetRoomId = data.chatId || data.roomId
      const deletedChats = getDeletedChatIds()
      if (targetRoomId && deletedChats.has(targetRoomId)) return

      // 현재 해당 대화방을 보고 있는 중이면 토스트 생략 (chat:message에서 실시간 표시)
      const isAlreadyInRoom = Boolean(
        activeChatRoomRef.current &&
          (activeChatRoomRef.current.id === targetRoomId ||
            activeChatRoomRef.current.targetNickname === senderName)
      )

      if (!isAlreadyInRoom) {
        playMoccoSoundWebRef.current()
        toastRef.current({
          title: `🐱 모꼬! ${senderName}님의 새 메시지`,
          description: previewText,
          action: (
            <ToastAction
              altText="채팅방 입장"
              onClick={() => {
                if (targetRoomId) {
                  const targetRoom = chatRoomsRef.current.find((r) => r.id === targetRoomId || r.targetNickname === senderName)
                  if (targetRoom) {
                    setActiveChatRoom(targetRoom)
                  } else {
                    const newRoom: ChatRoomItem = {
                      id: targetRoomId,
                      type: 'SUDA',
                      targetNickname: senderName,
                      targetAvatar: data.senderAvatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500',
                      lastMessage: previewText,
                      lastTime: '방금',
                      unreadCount: 0,
                      messages: [
                        {
                          id: data.id || 'msg-' + Date.now(),
                          senderId: data.senderId || 'target',
                          senderNickname: senderName,
                          text: previewText,
                          time: '방금',
                        },
                      ],
                    }
                    setChatRooms((prev) => [newRoom, ...prev])
                    setActiveChatRoom(newRoom)
                  }
                }
              }}
            >
              대화하기
            </ToastAction>
          ),
        })
      }
    })

    // 2-1) 실시간 읽음 처리 (상대방이 읽었을 때 내 메시지의 '1' 즉시 제거)
    socket.on('chat:read', (data: any) => {
      if (!data || !data.chatId) return
      const isMatch = (roomId?: string, targetNick?: string) => {
        if (!roomId && !targetNick) return false
        return (
          roomId === data.chatId ||
          (data.chatId && roomId && (roomId.includes(data.chatId) || data.chatId.includes(roomId))) ||
          (targetNick && (targetNick === data.readerId || targetNick === data.readerAccountId || targetNick === data.readerNickname))
        )
      }

      if (activeChatRoomRef.current && isMatch(activeChatRoomRef.current.id, activeChatRoomRef.current.targetNickname)) {
        setActiveChatRoom((prev) => {
          if (!prev) return null
          return {
            ...prev,
            messages: prev.messages.map((m) => (m.isMe ? { ...m, unread: false } : m)),
          }
        })
      }

      setChatRooms((prev) =>
        prev.map((r) => {
          if (isMatch(r.id, r.targetNickname)) {
            return {
              ...r,
              messages: (r.messages || []).map((m) => (m.isMe ? { ...m, unread: false } : m)),
            }
          }
          return r
        })
      )
    })

    // 2-B) 상대방이 1:1 대화방 나가기 시 실시간 방 종료 동기화
    socket.on('chat:room_deleted', (data: any) => {
      const deletedId = data?.chatId || data?.id
      if (!deletedId) return
      setChatRooms((prev) => prev.filter((r) => r.id !== deletedId))
      setActiveChatRoom((prev) => {
        if (prev && prev.id === deletedId) {
          toastRef.current({
            title: '🚪 대화방 종료',
            description: '대화 상대방이 퇴장하여 1:1 대화방이 종료되었습니다.',
          })
          return null
        }
        return prev
      })
    })

    // 2-C) 관리자 경고장 실시간 수신 안내 팝업
    socket.on('chat:admin_warning', (data: any) => {
      playMoccoSoundWebRef.current()
      toastRef.current({
        title: '⚠️ [관리자 주의 경고장 발송]',
        description: data?.message || '외부 메신저 유도 및 금칙어 사용이 감지되었습니다. 건전한 대화 문화를 준수해 주세요.',
        variant: 'destructive',
      })
    })

    // 2-D) 관리자 계정 제한 실시간 통보
    socket.on('chat:user_restricted', (data: any) => {
      playMoccoSoundWebRef.current()
      toast({
        title: '🚫 [운영자 이용 제재 조치]',
        description: data?.message || '운영 정책 위반으로 인해 1:1 대화 기능이 제한되었습니다.',
        variant: 'destructive',
      })
    })

    // 3) 같은 방 참가자 간 메시지 수신 (웹 본인 메시지 에코/복제 방지 및 선물 수신 완벽 처리)
    socket.on('chat:message', (data: any) => {
      if (!data) return
      const senderId = data.senderAccountId || data.senderId || data.sender?.id
      const senderName = data.senderName || data.senderNickname || data.sender?.nickname || '상대방'
      const isSystem = data.type === 'system' || senderId === 'system' || senderName === '시스템' || String(data.content || '').startsWith('⚠️ [관리자 경고') || String(data.content || '').startsWith('🚫 [제재') || String(data.content || '').startsWith('⛔ [영구 정지') || String(data.content || '').startsWith('🟢 [안전 확인')

      // 메시지 중복 수신 원천 차단 (최근 수신 키 캐시 검사)
      const msgDedupeKey = String(data.id || data.clientMessageId || `${data.chatId}_${senderName}_${data.content}`)
      if (receivedMessageIdsRef.current.has(msgDedupeKey)) {
        return
      }
      receivedMessageIdsRef.current.add(msgDedupeKey)
      if (receivedMessageIdsRef.current.size > 500) {
        const first = receivedMessageIdsRef.current.values().next().value
        if (first) receivedMessageIdsRef.current.delete(first)
      }

      // 내가 보낸 메시지인지 엄격히 검증 (시스템 메시지는 통과)
      if (!isSystem) {
        const isMyMessage =
          (data.clientMessageId && mySentMessageIdsRef.current.has(data.clientMessageId)) ||
          (data.id && mySentMessageIdsRef.current.has(data.id)) ||
          (user?.id && (senderId === user.id || data.senderAccountId === user.id || data.senderId === user.id)) ||
          senderId === 'u-tester-02' ||
          senderId === 'admin_super_user' ||
          senderName === '테스터02' ||
          senderName === 'Super Admin' ||
          senderName === 'admin' ||
          (user?.nickname && (senderName === user.nickname || data.senderName === user.nickname || data.senderNickname === user.nickname)) ||
          (data.sender?.nickname && user?.nickname && data.sender.nickname === user.nickname)

        if (isMyMessage) return

        // 활성 대화방에서 상대방이 보낸 메시지인지 엄격 확인 (내가 아닌 상대방 메시지만 수신)
        if (activeChatRoomRef.current) {
          const isTargetMatch =
            senderName === activeChatRoomRef.current.targetNickname ||
            (activeChatRoomRef.current.targetUserId && (senderId === activeChatRoomRef.current.targetUserId || data.senderAccountId === activeChatRoomRef.current.targetUserId))
          if (!isTargetMatch && (senderName === user?.nickname || senderId === user?.id || senderId === 'me' || senderName === '테스터02' || senderName === 'Super Admin')) {
            return
          }
        }
      }

      playMoccoSoundWeb()

      const isGift = data.type === 'gift' || data.backendType === 'gift' || Boolean(data.gift)
      const rawMsgContent = typeof data.content === 'string' ? data.content : (typeof data.text === 'string' ? data.text : '')
      const isMedia =
        data.type === 'media' ||
        data.type === 'image' ||
        data.type === 'IMAGE' ||
        data.backendType === 'media' ||
        data.backendType === 'image' ||
        Boolean(data.media) ||
        (typeof rawMsgContent === 'string' &&
          (rawMsgContent.includes('/media/files/') ||
            rawMsgContent.startsWith('data:image/') ||
            /\.(jpeg|jpg|png|gif|webp|mp4|mov)(\?.*)?$/i.test(rawMsgContent)))
      const giftData = isGift ? (data.gift || {
        id: data.giftId || 'gift',
        name: data.giftName || '선물',
        amount: Number(data.giftPoints || data.points || 0),
        description: data.content || '선물을 받았습니다 ✨',
        icon: data.icon || data.giftIcon || '🎁',
      }) : undefined
      const mediaUri = data.media?.uri || (isMedia ? rawMsgContent : undefined)
      const mediaData = isMedia && mediaUri ? { uri: mediaUri } : undefined

      const newMsg: ChatMessageItem = {
        id: data.id || 'msg-' + Date.now(),
        senderId: isSystem ? 'system' : (senderId || 'target'),
        senderNickname: isSystem ? '시스템' : senderName,
        text: isMedia ? '[사진]' : (data.content || data.text || ''),
        time: '방금',
        isMe: false,
        type: isSystem ? 'system' : (isMedia ? 'media' : (isGift ? 'gift' : 'text')),
        media: mediaData,
        gift: giftData,
      }

      const isCurrentActive = Boolean(
        activeChatRoomRef.current &&
          (activeChatRoomRef.current.id === data.chatId ||
            data.chatId?.includes(activeChatRoomRef.current.targetNickname) ||
            activeChatRoomRef.current.targetNickname === senderName ||
            isSystem)
      )

      if (isCurrentActive && activeChatRoomRef.current) {
        if (!isSystem) {
          // 상대방이 새 메시지를 보냈으므로 내 기존 메시지들의 '1' 즉시 삭제 및 읽음 이벤트 전송
          socket.emit('chat:read', {
            chatId: data.chatId || activeChatRoomRef.current.id,
            readerId: user?.id,
            readerAccountId: user?.id,
          });
          fetch('/api/backend/chats/' + (data.chatId || activeChatRoomRef.current.id) + '/read', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: user?.id, readerId: user?.id }),
          }).catch(() => {});
        }

        setActiveChatRoom((prev) => {
          if (!prev) return null
          // 이미 추가된 동일 ID 또는 동일 텍스트 메시지 중복 완벽 방지
          if (
            prev.messages.some(
              (m) =>
                (m.id && m.id === newMsg.id) ||
                (m.text === newMsg.text && m.senderNickname === newMsg.senderNickname && m.isMe === newMsg.isMe)
            )
          ) {
            return prev
          }
          return {
            ...prev,
            lastMessage: isGift ? `🎁 ${newMsg.gift?.name || '선물'}을 받았습니다!` : (isMedia ? '📷 사진' : newMsg.text),
            lastTime: '방금',
            messages: [...prev.messages.map((m) => (m.isMe ? { ...m, unread: false } : m)), newMsg],
          }
        })

        // 선물 수신 시 3D 이펙트 웹 화면에도 발동
        if (isGift && newMsg.gift) {
          setActiveGiftEffect({
            name: newMsg.gift.name,
            icon: newMsg.gift.icon || '🎁',
            text: `${senderName}님이 ${newMsg.gift.name}을 선물하셨습니다!`,
          })
          setTimeout(() => {
            setActiveGiftEffect(null)
          }, 3500)
        }
      }

      // 🌟 활성 방이든 아니든, 대화함 목록(chatRooms)의 해당 방에 메시지와 unreadCount를 즉시 동기화!
      setChatRooms((prev) => {
        let roomFound = false;
        const updated = prev.map((r) => {
          if (r.id === data.chatId || r.targetNickname === senderName) {
            roomFound = true;
            const existingMessages = r.messages || [];
            const msgExists = existingMessages.some((m) => m.id === newMsg.id);
            const nextMessages = msgExists ? existingMessages : [...existingMessages, newMsg];
            return {
              ...r,
              lastMessage: isGift ? `🎁 ${newMsg.gift?.name || '선물'}을 받았습니다!` : (isMedia ? '📷 사진' : newMsg.text),
              lastTime: '방금',
              unreadCount: isCurrentActive ? 0 : nextMessages.filter((m) => !m.isMe && m.unread !== false).length,
              messages: nextMessages,
            };
          }
          return r;
        });

        if (!roomFound && data.chatId) {
          // 목록에 없던 새로운 상대방의 메시지인 경우 방을 새로 생성하여 맨 위에 등록
          const brandNewRoom: ChatRoomItem = {
            id: data.chatId,
            type: 'SUDA',
            targetNickname: senderName,
            targetAvatar: data.senderAvatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500',
            lastMessage: isGift ? `🎁 ${newMsg.gift?.name || '선물'}을 받았습니다!` : (isMedia ? '📷 사진' : newMsg.text),
            lastTime: '방금',
            unreadCount: isCurrentActive ? 0 : 1,
            messages: [newMsg],
          };
          const finalList = [brandNewRoom, ...prev];
          try {
            localStorage.setItem('mocco_custom_chat_rooms', JSON.stringify(finalList));
          } catch (e) {}
          return finalList;
        }

        try {
          localStorage.setItem('mocco_custom_chat_rooms', JSON.stringify(updated));
        } catch (e) {}
        return updated;
      });
    })

    return () => {
      // 싱글톤 소켓은 동일 사용자 세션 유지 중에는 재사용하고, 사용자 전환 시에만 교체
    }
  }, [user?.id, user?.nickname])
  

  // 상대방 프로필 팝업 열기 헬퍼 함수
  const openUserProfileModal = (user: any) => {
    const isAlreadyFollowing = followingList.some(
      (f) => f.nickname === user.nickname || (user.id && f.id === user.id)
    )
    setSelectedUserProfile({
      id: user.id || 'u-' + Date.now(),
      nickname: user.nickname || user.name || '모꼬이웃',
      avatar: user.avatar || user.avatarUrl || user.image || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500',
      region: user.region || user.location || user.locationName || '서울 강남구 역삼동',
      gender: user.gender || '여',
      age: user.age || 26,
      mannerTemp: user.mannerTemp || 36.5,
      headline: user.headline || user.statusMessage || user.intro || '이웃들과 따뜻하고 즐거운 소통 나누고 싶어요 ✨',
      followersCount: user.followersCount || 128,
      followingCount: user.followingCount || 42,
      isOnline: user.isOnline ?? true,
      isLive: Boolean(user.isLive),
      liveTitle: user.liveTitle || '실시간 라이브 소통 🎙️',
      isFollowing: isAlreadyFollowing,
      interests: Array.isArray(user.interests) && user.interests.length > 0
        ? user.interests
        : ['가벼운산책', '카페투어', '중고거래', '소통'],
    })
    setIsUserProfileModalOpen(true)
  }

  // 1:1 대화 시작 범용 헬퍼 (채팅방 자동 생성 및 CHAT 탭 연결)
  const handleStartDirectChat = async (target: {
    id?: string
    nickname: string
    avatar: string
    region?: string
    intro?: string
  }) => {
    requireAuth(async () => {
      let resolvedRoomId = 'chat-u-' + (target.id || Date.now())
      const isAdmUser = !user?.nickname || ['super admin', 'admin', 'admin_super_user', '관리자', '슈퍼어드민'].includes(String(user.nickname).trim().toLowerCase())
      const effectiveSenderNick = isAdmUser ? '테스터02' : user.nickname
      const effectiveSenderId = isAdmUser ? 'u-tester-02' : (user?.id || 'u-tester-02')

      try {
        const serverRoom = await createDirectChat(target.id || target.nickname, target.nickname, 0, {
          targetNickname: target.nickname,
          senderNickname: effectiveSenderNick,
          senderAccountId: effectiveSenderId,
          userId: effectiveSenderId,
        })
        if (serverRoom?.id) {
          resolvedRoomId = serverRoom.id
        }
      } catch (err) {
        console.warn('createDirectChat error:', err)
      }

      const existing = chatRooms.find((r) => r.id === resolvedRoomId || r.targetNickname === target.nickname)
      if (existing) {
        setActiveChatRoom(existing)
        // 서버로부터 최신 대화 내역 즉시 동기화
        getChatMessages(existing.id).then((serverMsgs) => {
          if (Array.isArray(serverMsgs) && serverMsgs.length > 0) {
            const mapped = serverMsgs
              .filter((m: any) => m && m.content)
              .map((m: any) => {
                const isAdmUser = !user?.nickname || ['super admin', 'admin', 'admin_super_user', '관리자', '슈퍼어드민'].includes(String(user.nickname).trim().toLowerCase())
                const myNick = isAdmUser ? '테스터02' : user?.nickname
                const myId = isAdmUser ? 'u-tester-02' : user?.id
                const isMe = Boolean(
                  (myId && (m.senderAccountId === myId || m.senderId === myId)) ||
                  (myNick && (m.senderName === myNick || m.senderNickname === myNick)) ||
                  (user?.id && (m.senderAccountId === user.id || m.senderId === user.id)) ||
                  (user?.nickname && (m.senderName === user.nickname || m.senderNickname === user.nickname))
                )
                const rawContent = m.content || m.text || ''
                const isMediaMsg =
                  m.type === 'media' ||
                  m.type === 'image' ||
                  (typeof rawContent === 'string' &&
                    (rawContent.includes('/media/files/') ||
                      rawContent.startsWith('data:image/') ||
                      /\.(jpeg|jpg|png|gif|webp)(\?.*)?$/i.test(rawContent)))
                return {
                  id: m.id || 'msg-' + Math.random().toString(36).slice(2, 7),
                  senderId: isMe ? 'me' : 'target',
                  senderNickname: m.senderName || m.senderNickname || target.nickname,
                  text: rawContent,
                  time: m.createdAt
                    ? new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    : '방금',
                  isMe,
                  unread: isMe ? !m.readAt : false,
                  type: isMediaMsg ? 'media' : (m.type || 'text'),
                  meta: m.meta || undefined,
                  media: isMediaMsg ? { uri: rawContent } : undefined,
                }
              })
            setActiveChatRoom((prev) => (prev && prev.id === existing.id ? { ...prev, messages: mapped } : prev))
            setChatRooms((prev) => prev.map((r) => (r.id === existing.id ? { ...r, messages: mapped } : r)))
          }
        }).catch(() => {})
      } else {
        const newRoom: ChatRoomItem = {
          id: resolvedRoomId,
          type: 'SUDA',
          targetNickname: target.nickname,
          targetAvatar: target.avatar,
          lastMessage: target.intro || `안녕하세요! ${target.nickname}님 반가워요 ✨`,
          lastTime: '방금',
          unreadCount: 0,
          messages: [
            {
              id: 'init-msg-1',
              senderId: 'target',
              senderNickname: target.nickname,
              text: `안녕하세요! ${target.region ? target.region + '에 사는 ' : ''}${target.nickname}입니다. 반가워요! ✨`,
              time: '방금',
            },
          ],
        }
        const updatedList = [newRoom, ...chatRooms.filter((r) => r.id !== newRoom.id)]
        setChatRooms(updatedList)
        try {
          localStorage.setItem('mocco_custom_chat_rooms', JSON.stringify(updatedList))
        } catch (e) {}
        setActiveChatRoom(newRoom)
      }
      setIsUserProfileModalOpen(false)
      setIsFollowsModalOpen(false)
      setActiveTab('CHAT')
      setChatSubTab('CHATS')
      toast({
        title: '💬 1:1 대화방 연결',
        description: `${target.nickname} 님과의 대화방으로 이동했습니다.`,
      })
    })
  }

  // 팔로우 토글 핸들러
  const handleToggleFollow = (targetUser: FollowUserItem) => {
    requireAuth(() => {
      const isAlreadyFollowing = followingList.some((f) => f.nickname === targetUser.nickname)
      if (isAlreadyFollowing) {
        // 언팔로우
        setFollowingList((prev) => prev.filter((f) => f.nickname !== targetUser.nickname))
        // 팔로워 목록 내의 isFollowing 플래그도 갱신
        setFollowersList((prev) =>
          prev.map((f) => (f.nickname === targetUser.nickname ? { ...f, isFollowing: false } : f))
        )
        if (selectedUserProfile && selectedUserProfile.nickname === targetUser.nickname) {
          setSelectedUserProfile({ ...selectedUserProfile, isFollowing: false })
        }
        toast({
          title: '팔로우 취소',
          description: `${targetUser.nickname} 님의 팔로우를 취소했습니다.`,
        })
      } else {
        // 팔로우 추가
        const updatedTarget = { ...targetUser, isFollowing: true }
        setFollowingList((prev) => [updatedTarget, ...prev])
        setFollowersList((prev) =>
          prev.map((f) => (f.nickname === targetUser.nickname ? { ...f, isFollowing: true } : f))
        )
        if (selectedUserProfile && selectedUserProfile.nickname === targetUser.nickname) {
          setSelectedUserProfile({ ...selectedUserProfile, isFollowing: true })
        }
        toast({
          title: '✨ 팔로우 완료',
          description: `${targetUser.nickname} 님을 팔로우했습니다!`,
        })
      }
    })
  }

  const [isProfileEditOpen, setIsProfileEditOpen] = useState(false)
  const [isRateSettingOpen, setIsRateSettingOpen] = useState(false)
  const [isNotifySettingOpen, setIsNotifySettingOpen] = useState(false)
  const [isWithdrawAccountOpen, setIsWithdrawAccountOpen] = useState(false)
  const [isBlockedUsersOpen, setIsBlockedUsersOpen] = useState(false)
  const [isSafetyCenterOpen, setIsSafetyCenterOpen] = useState(false)
  const [isCustomerInquiryOpen, setIsCustomerInquiryOpen] = useState(false)
  const [isRewardAdOpen, setIsRewardAdOpen] = useState(false)
  const [rewardAdCountdown, setRewardAdCountdown] = useState(3)
  const [myTradeTab, setMyTradeTab] = useState<'CART' | 'WISHLIST' | 'SALES' | 'ORDERS'>('CART')

  // 1:1 고객문의 폼
  const [inquiryType, setInquiryType] = useState('거래/결제/정산 문의')
  const [inquiryContact, setInquiryContact] = useState('010-9876-5432')
  const [inquiryContent, setInquiryContent] = useState('')

  // 환전/출금 폼
  const [isWithdrawOpen, setIsWithdrawOpen] = useState(false)
  const [withdrawBank, setWithdrawBank] = useState('국민은행')
  const [withdrawAccount, setWithdrawAccount] = useState('123-45-678901')
  const [withdrawHolder, setWithdrawHolder] = useState('김모꼬')
  const [withdrawAmount, setWithdrawAmount] = useState('100000')

  // 관심목록 & 구매내역
  const [myWishlist, setMyWishlist] = useState<Array<any>>([
    {
      id: 'w-1',
      title: '소니 WH-1000XM5 노이즈캔슬링 무선 헤드폰',
      price: 320000,
      image: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=400',
      category: '디지털/가전',
      seller: '헤드폰마니아',
    },
    {
      id: 'w-2',
      title: '[산지직송] 제주도 특급 흑돼지 & 한라봉 세트',
      price: 49900,
      image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=400',
      category: '신선식품',
      seller: '제주푸드 본사 직영',
    },
  ])

    // localStorage의 mocco_wishlist 실시간 연동
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = JSON.parse(localStorage.getItem('mocco_wishlist') || '[]')
        if (Array.isArray(stored) && stored.length > 0) {
          setMyWishlist((prev) => {
            const ids = new Set(stored.map((s: any) => s.id))
            const filteredPrev = prev.filter((p) => !ids.has(p.id))
            return [...stored, ...filteredPrev]
          })
        }
      } catch (e) {
        console.warn('Failed to load mocco_wishlist', e)
      }
    }
  }, [])

  const [myOrdersList, setMyOrdersList] = useState([
    {
      id: 'ord-101',
      orderNumber: 'ORD-20261104-5892',
      title: '소니 WH-1000XM5 노이즈캔슬링 무선 헤드폰',
      price: 320000,
      image: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=400',
      status: 'SHIPPED',
      statusText: '배송중 (익일 도착 예정)',
      date: '2026-11-04',
      seller: '(주)사운드코리아 공식수입원',
      courier: 'CJ대한통운',
      trackingNumber: '5892-0192-4411',
      selectedOption: '실버 / 무상보증 1년',
      autoConfirmDays: 5,
    },
    {
      id: 'ord-102',
      orderNumber: 'ORD-20261103-1024',
      title: '[입점사특가] 제주 산지직송 프리미엄 1등급 흑돼지 오겹살 1kg',
      price: 32900,
      image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=400',
      status: 'DELIVERED',
      statusText: '배송완료 (구매확정 대기)',
      date: '2026-11-03',
      seller: '제주푸드 본사 직영',
      courier: '우체국택배',
      trackingNumber: '6891-2200-9182',
      selectedOption: '오겹살 1kg (+14,000원)',
      autoConfirmDays: 3,
    },
    {
      id: 'ord-103',
      orderNumber: 'ORD-20261028-7712',
      title: '고순도 프리미엄 알티지 오메가3 120캡슐 (4개월분)',
      price: 42000,
      image: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=400',
      status: 'COMPLETED',
      statusText: '구매확정 완료 (정산지급)',
      date: '2026-10-28',
      seller: '메디컬 헬스케어랩',
      courier: '한진택배',
      trackingNumber: '4012-9812-3341',
      selectedOption: '단일 규격',
      autoConfirmDays: 0,
    },
  ])

  // Phase 2: 실시간 배송조회 & 구매확정 & 리뷰 & 반품 CS 모달 상태
  const [trackingModalOrder, setTrackingModalOrder] = useState<any | null>(null)
  const [confirmModalOrder, setConfirmModalOrder] = useState<any | null>(null)
  const [reviewModalOrder, setReviewModalOrder] = useState<any | null>(null)
  const [reviewRating, setReviewRating] = useState<number>(5)
  const [reviewComment, setReviewComment] = useState<string>('')
  const [selectedReviewTags, setSelectedReviewTags] = useState<string[]>(['배송이 빨라요 ⚡', '상품이 신선해요 🥗'])
  const [returnModalOrder, setReturnModalOrder] = useState<any | null>(null)
  const [returnReason, setReturnReason] = useState<string>('DEFECT')
  const [returnDetailText, setReturnDetailText] = useState<string>('')

  // 대표 갤러리 슬롯 (최대 9장)
  const [galleryPhotos, setGalleryPhotos] = useState<string[]>([
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500',
    'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=500',
    'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=500',
  ])

  // Used Product Register Modal
  const [isNewUsedModalOpen, setIsNewUsedModalOpen] = useState(false)
  const [newUsedTitle, setNewUsedTitle] = useState('')
  const [newUsedPrice, setNewUsedPrice] = useState('')
  const [newUsedCategory, setNewUsedCategory] = useState('DIGITAL')
  const [newUsedLocation, setNewUsedLocation] = useState('서울 강남구 역삼역')
  const [newUsedDesc, setNewUsedDesc] = useState('')
  const [newUsedAllowLive, setNewUsedAllowLive] = useState(true)

  // Product Detail Modal
  const [selectedProduct, setSelectedProduct] = useState<MarketProductItem | null>(null)
  const [selectedUsedItem, setSelectedUsedItem] = useState<UsedProductItem | null>(null)
  const [quantity, setQuantity] = useState(1)

  // Payment Checkout Modal
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false)
  const [checkoutTarget, setCheckoutTarget] = useState<{
    title: string
    price: number
    shippingFee: number
    image: string
    isUsed?: boolean
  } | null>(null)
  const [payMethod, setPayMethod] = useState<'CARD' | 'TOSS_PAY' | 'KAKAO_PAY'>('CARD')
  const [buyerName, setBuyerName] = useState(user?.nickname || '모꼬이웃')
  const [buyerPhone, setBuyerPhone] = useState('010-1234-5678')
  const [shippingAddress, setShippingAddress] = useState('서울특별시 강남구 테헤란로 152 강남파이낸스센터 12층')
  const [isProcessingPay, setIsProcessingPay] = useState(false)

  // QR Modal
  const [isAppDownloadOpen, setIsAppDownloadOpen] = useState(false)

    // Helper: Map MarketProductItem or UsedProductItem to MarketProductDetail (통신판매 규정 고시 지원)
  const mapItemToDetail = (item: MarketProductItem | UsedProductItem | any): MarketProductDetail => {
    const isUsed = !('type' in item) || item.type === 'C2C_USED'
    const productType: 'C2C_USED' | 'B2C_NORMAL' | 'B2C_GROUP' = isUsed 
      ? 'C2C_USED' 
      : (item.type || 'B2C_NORMAL')

    return {
      id: item.id,
      name: item.title,
      category: item.category,
      type: productType,
      price: item.price,
      originalPrice: item.originalPrice,
      images: item.images && item.images.length > 0 ? item.images : ['https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800'],
      description: item.description || `${item.title}에 대한 상세 설명입니다. 대한민국 전자상거래법 및 모꼬 안심 에스크로 100% 안전결제로 보호되는 정품/안심 상품입니다.`,
      stock: item.stock || (isUsed ? 1 : 50),
      shippingFee: item.shippingFee ?? 3000,
      isFreeShipping: item.shippingFee === 0 || item.price >= 50000,
      freeShippingThreshold: 50000,
      merchantInfo: isUsed ? undefined : {
        businessName: item.sellerName || '(주)모꼬 공식인증 파트너',
        representative: '김대표',
        businessNumber: '214-88-90123',
        onlineOrderNumber: '제2026-서울강남-0912호',
        address: '서울특별시 강남구 테헤란로 152 강남파이낸스센터 18층',
        contactPhone: '1588-0923',
        customerServiceHours: '평일 09:30 ~ 18:00 (주말/공휴일 휴무)',
      },
      noticeInfo: isUsed ? undefined : {
        itemModelName: item.title,
        certification: '식품위생법 검사 적합 / KC 안전인증 완료',
        origin: '대한민국 (국산 100%)',
        manufacturer: item.sellerName || '모꼬 제휴 생산자 직영라인',
        expirationDate: '제조일로부터 12개월 (포장별도표기)',
        asContact: '1588-0923 또는 모꼬 1:1 안심톡 문의',
      },
      shippingInfo: {
        courierName: 'CJ대한통운 / 우체국택배 안심특송',
        deliveryDays: '오후 2시 이전 결제 완료 시 당일 출발 (평균 1~2일 소요)',
        returnFee: 3000,
        exchangeFee: 6000,
        returnAddress: '경기도 이천시 물류센터로 45 모꼬안심물류센터 B동 3호',
        nonReturnableReasons: [
          '소비자의 책임 있는 사유로 상품 등이 멸실 또는 훼손된 경우',
          '소비자의 사용 또는 일부 소비로 상품의 가치가 현저히 감소한 경우',
          '시간의 경과에 의하여 재판매가 곤란할 정도로 상품의 가치가 현저히 감소한 경우 (신선식품 등)',
          '복제가 가능한 상품 등의 포장을 훼손한 경우',
        ],
      },
      usedCondition: isUsed ? 'S' : undefined,
      isLiveSellLinked: isUsed ? true : undefined,
      sellerNickname: item.sellerNickname || item.sellerName || '모꼬 이웃',
      sellerAvatar: item.sellerAvatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500',
      sellerLocation: item.locationName || item.location || '모꼬 지역인증 완료',
    }
  }

  // Handle Create Product Submit
  // Handle Create & Edit Product Submit
  const handleCreateProductSubmit = (payload: CreateProductPayload, editProductId?: string) => {
    // ✏️ 수정 모드인 경우 (Edit Mode)
    if (editProductId) {
      if (payload.type === 'C2C_USED') {
        setUsedProducts((prev) =>
          prev.map((item) =>
            item.id === editProductId
              ? {
                  ...item,
                  title: payload.name,
                  description: payload.description,
                  price: payload.price,
                  category: payload.category,
                  images: payload.images,
                }
              : item
          )
        )
      } else {
        setMarketProducts((prev) =>
          prev.map((item) =>
            item.id === editProductId
              ? {
                  ...item,
                  title: payload.name,
                  category: payload.category,
                  type: payload.type as 'B2C_NORMAL' | 'B2C_GROUP',
                  price: payload.price,
                  originalPrice: payload.originalPrice,
                  images: payload.images,
                  description: payload.description,
                  stock: payload.stock,
                  shippingFee: payload.shippingFee,
                  detailImages: payload.detailImages,
                  detailNotice: payload.detailNotice,
                  manufacturer: payload.manufacturer,
                  origin: payload.origin,
                  csPhone: payload.csPhone,
                }
              : item
          )
        )

        // LocalStorage 동기화
        try {
          const stored = localStorage.getItem('mocco_custom_products')
          if (stored) {
            const list = JSON.parse(stored)
            const updated = list.map((item: any) =>
              item.id === editProductId
                ? {
                    ...item,
                    title: payload.name,
                    category: payload.category,
                    price: payload.price,
                    originalPrice: payload.originalPrice,
                    images: payload.images,
                    description: payload.description,
                    stock: payload.stock,
                    shippingFee: payload.shippingFee,
                    detailImages: payload.detailImages,
                    detailNotice: payload.detailNotice,
                    manufacturer: payload.manufacturer,
                    origin: payload.origin,
                    csPhone: payload.csPhone,
                  }
                : item
            )
            localStorage.setItem('mocco_custom_products', JSON.stringify(updated))
          }
        } catch (err) {
          console.error('Failed to sync updated product to localStorage:', err)
        }
      }

      toast({
        title: '✅ 상품 정보 수정 완료!',
        description: `[${payload.name}] 상품 정보 및 상세페이지 컷이 성공적으로 업데이트되었습니다.`,
      })
      setEditingMarketProduct(null)
      return
    }

    // ➕ 신규 등록 모드인 경우 (Create Mode)
    if (payload.type === 'C2C_USED') {
      const newUsed: UsedProductItem = {
        id: `used-${Date.now()}`,
        title: payload.name,
        description: payload.description,
        price: payload.price,
        category: payload.category,
        locationName: '서울 강남구 역삼동',
        sellerNickname: user?.nickname || '모꼬 회원',
        sellerAvatar: user?.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500',
        mannerTemp: 36.5,
        images: payload.images,
        likesCount: 0,
        chatsCount: 0,
        createdAt: '방금 전',
        status: 'ACTIVE',
      }
      setUsedProducts((prev) => [newUsed, ...prev])
      createMarketProduct({
        title: payload.name,
        description: payload.description,
        price: payload.price,
        category: payload.category,
        type: 'C2C_USED',
        images: payload.images,
        shippingFee: 3000,
        sellerName: user?.nickname || '테스터02',
      })
        .then(() => refreshMarketData())
        .catch((e) => console.warn('createMarketProduct error:', e))
      toast({
        title: '🎉 중고 물품 등록 완료!',
        description: '내 중고물품이 등록되었으며, 모바일 라이브 방송 시 핀 상품으로 실시간 판매할 수 있습니다.',
      })
    } else {
      const newItem: MarketProductItem = {
        id: `prod-${Date.now()}`,
        title: payload.name,
        category: payload.category,
        type: payload.type as 'B2C_NORMAL' | 'B2C_GROUP',
        ownerType: 'MERCHANT',
        price: payload.price,
        originalPrice: payload.originalPrice,
        images: payload.images,
        description: payload.description,
        stock: payload.stock,
        sellerName: user?.nickname || '(주)모꼬 파트너사',
        shippingFee: payload.shippingFee,
        status: 'ACTIVE',
        salesCount: 0,
        orderCount: 0,
        rating: 5.0,
        detailImages: payload.detailImages,
        detailNotice: payload.detailNotice,
        manufacturer: payload.manufacturer,
        origin: payload.origin,
        csPhone: payload.csPhone,
      }
      setMarketProducts((prev) => [newItem, ...prev])
      createMarketProduct({
        title: payload.name,
        description: payload.description,
        price: payload.price,
        originalPrice: payload.originalPrice,
        category: payload.category,
        type: payload.type,
        images: payload.images,
        stock: payload.stock,
        shippingFee: payload.shippingFee,
        detailNotice: payload.detailNotice,
        detailImages: payload.detailImages,
        sellerName: user?.nickname || '(주)모꼬 파트너사',
      })
        .then(() => refreshMarketData())
        .catch((e) => console.warn('createMarketProduct error:', e))

      // LocalStorage 캐싱 동기화
      try {
        const stored = localStorage.getItem('mocco_custom_products')
        const list = stored ? JSON.parse(stored) : []
        list.unshift(newItem)
        localStorage.setItem('mocco_custom_products', JSON.stringify(list))
      } catch (err) {
        console.error('Failed to sync to local storage:', err)
      }

      toast({
        title: '🎉 공식 마켓 상품 등록 완료!',
        description: `[${payload.name}] 상품이 모꼬 마켓에 성공적으로 입점 등록되었습니다.`,
      })
    }
  }

  const [webPartyModalInfo, setWebPartyModalInfo] = useState<{
    title: string
    orderNumber: string
  } | null>(null)

  // Handle Buy Product in Detail Modal
  const handleBuyProductInModal = (prod: MarketProductDetail, qty: number) => {
    requireAuth(() => {
      const totalCost = (prod.price * qty) + (prod.isFreeShipping ? 0 : 3000)
      const isPartyDeal = Number((prod as any).inviteRequiredCount ?? 0) > 0 || prod.price <= 100
      if (isPartyDeal) {
        setSelectedProductDetail(null)
        setWebPartyModalInfo({
          title: prod.name,
          orderNumber: `PARTY-${Date.now().toString().slice(-6)}`,
        })
        return
      }
      toast({
        title: 'PG 에스크로 안전결제 완료',
        description: `${prod.name} (${qty}개) 총 ${totalCost.toLocaleString()}원이 에스크로 계좌에 안전하게 예치되었습니다. 수령 후 [구매확정]을 눌러주세요.`,
      })
      setSelectedProductDetail(null)
    })
  }

// Form states for login modal
  const [loginTab, setLoginTab] = useState<'QUICK' | 'EMAIL' | 'QR'>('QUICK')
  const [quickNickInput, setQuickNickInput] = useState('')
  const [emailInput, setEmailInput] = useState('')
  const [passwordInput, setPasswordInput] = useState('')

  // Form states for Merchant apply modal
  const [merchantForm, setMerchantForm] = useState<MerchantApplication>({
    businessName: '',
    businessNumber: '',
    representative: '',
    onlineOrderNumber: '',
    contactPhone: '',
    bankName: '국민은행',
    accountNumber: '',
    accountHolder: '',
  })

  // Form states for Creator apply modal
  const [creatorForm, setCreatorForm] = useState<CreatorApplication>({
    channelName: '',
    category: '소통/라이프',
    bio: '',
    activeTime: '매일 저녁 8시',
  })

  // My Page Selling Management State
  const [mySalesList, setMySalesList] = useState([
    {
      id: 'my-1',
      title: '소니 WH-1000XM5 노이즈캔슬링 헤드폰 실버 풀박스',
      price: 320000,
      status: 'ACTIVE' as const,
      statusLabel: '판매중',
      image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400',
    },
    {
      id: 'my-2',
      title: 'M2 맥북 에어 15인치 16GB 512GB 스페이스그레이',
      price: 1480000,
      status: 'RESERVED' as const,
      statusLabel: '예약중',
      image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=400',
    },
  ])

  // Search query
  const [searchQuery, setSearchQuery] = useState('')

  // Auto scroll chat
  const chatScrollRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight
    }
  }, [activeChatRoom?.messages])

  // Load real-time live rooms, top 3, and rankings from API
  const refreshLiveRooms = useCallback(() => {
    getLiveRooms()
      .then((items) => {
        if (Array.isArray(items) && items.length > 0) {
          const formatted: LiveRoomItem[] = items.map((item, idx) => ({
            id: item.id || `live-room-${idx + 1}`,
            title: item.title || '모꼬 실시간 소통 라이브',
            category: item.category === 'talk' ? '일상/토크' : item.category || '일상/토크',
            hostNickname:
              item.hostNickname ||
              item.host?.displayName ||
              item.host?.nickname ||
              item.host?.name ||
              '호스트',
            hostAvatar:
              item.hostAvatar ||
              item.host?.avatarUrl ||
              item.host?.avatar ||
              'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500',
            viewerCount: Number(item.viewerCount || 0),
            coverUrl:
              item.coverUrl ||
              item.coverUri ||
              'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800',
            hasCommerce: Boolean(item.hasCommerce || item.pinnedProduct || item.pinnedProductId),
            isOfficialCreator: Boolean(item.isOfficialCreator ?? true),
            rank: item.rank || idx + 1,
            pinnedProduct: item.pinnedProduct,
          }))
          setLives(formatted)
          setTop3Lives(formatted.slice(0, 3))
        }
      })
      .catch(() => {})

    getLiveTop3Rooms()
      .then((items) => {
        if (Array.isArray(items) && items.length > 0) {
          const formatted: LiveRoomItem[] = items.map((item, idx) => ({
            id: item.id || `live-top-${idx + 1}`,
            title: item.title,
            category: item.category || '일상/토크',
            hostNickname:
              item.hostNickname ||
              item.host?.displayName ||
              item.host?.nickname ||
              item.host?.name ||
              '호스트',
            hostAvatar:
              item.hostAvatar ||
              item.host?.avatarUrl ||
              item.host?.avatar ||
              'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=500',
            viewerCount: Number(item.viewerCount || 0),
            coverUrl:
              item.coverUrl ||
              item.coverUri ||
              'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800',
            hasCommerce: Boolean(item.hasCommerce || item.pinnedProduct),
            isOfficialCreator: Boolean(item.isOfficialCreator ?? true),
            rank: item.rank || idx + 1,
            pinnedProduct: item.pinnedProduct,
          }))
          setTop3Lives(formatted)
        }
      })
      .catch(() => {})

    getLiveRankings()
      .then((items) => {
        if (Array.isArray(items) && items.length > 0) {
          setRankingsList(items)
        }
      })
      .catch(() => {})
  }, [])

  // 마켓 상품(중고/일반/공동구매), 수다글, 채팅방 목록 실시간 API 로딩
  const refreshMarketData = useCallback(() => {
    // 0) 홈 배너 노출 이벤트 캠페인 로드
    getActiveEvents(true)
      .then((evs) => {
        if (Array.isArray(evs) && evs.length > 0) {
          setActiveHomeEvents(evs)
        }
      })
      .catch(() => {})

    // 1) 중고거래 상품 (C2C_USED)
    getMarketProducts({ type: 'C2C_USED' })
      .then((items) => {
        if (Array.isArray(items) && items.length > 0) {
          const formatted: UsedProductItem[] = items.map((p, idx) => {
            const rawImgs = Array.isArray(p.images) && p.images.length > 0
              ? p.images
              : (typeof p.images === 'string' ? (() => { try { return JSON.parse(p.images) } catch { return [p.images] } })() : [p.image])
            const cleanImgs = (Array.isArray(rawImgs) ? rawImgs : [rawImgs])
              .map((img: string) => resolveDisplayImageUrl(img, p.category))
              .filter(Boolean)

            return {
              id: p.id || `used-${idx + 1}`,
              title: p.title || p.name || '중고 매물',
              description: p.description || '',
              price: Number(p.price || 0),
              category: p.category || '기타',
              locationName: p.region || p.locationName || '서울 강남구',
              sellerNickname: p.seller?.nickname || p.sellerNickname || '모꼬 이웃',
              sellerAvatar: resolveDisplayImageUrl(p.seller?.avatarUrl || p.seller?.avatar || p.sellerAvatar) || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500',
              mannerTemp: Number(p.mannerTemp || 36.5),
              images: cleanImgs.length > 0 ? cleanImgs : [getCategoryFallbackImage(p.category)],
              likesCount: Number(p.likesCount || p.likes || 0),
              chatsCount: Number(p.chatsCount || p.chats || 0),
              createdAt: p.createdAt ? (p.createdAt.includes('전') ? p.createdAt : new Date(p.createdAt).toLocaleDateString()) : '최근',
              status: p.status || 'ACTIVE',
              allowLiveSale: Boolean(p.allowLiveSale),
            }
          })
          const realUsed = formatted.filter((p) => !isBuiltInSeedProductId(p.id))
          setUsedProducts(realUsed.length > 0 ? realUsed : formatted)
        }
      })
      .catch(() => {})

    // 2) 일반 마켓 상품 (B2C_NORMAL) 및 3) 공동구매 상품 (B2C_GROUP) 통합 로드
    Promise.all([
      getNormalProducts(),
      getMarketProducts({ type: 'B2C_GROUP' })
    ]).then(([normalItems, groupItems]) => {
      const formattedNormal: MarketProductItem[] = (Array.isArray(normalItems) ? normalItems : []).map((p, idx) => {
        const rawImgs = Array.isArray(p.images) && p.images.length > 0
          ? p.images
          : (typeof p.images === 'string' ? (() => { try { return JSON.parse(p.images) } catch { return [p.images] } })() : [p.image])
        const cleanImgs = (Array.isArray(rawImgs) ? rawImgs : [rawImgs])
          .map((img: string) => resolveDisplayImageUrl(img, p.category))
          .filter(Boolean)

        const finalPrice = Number(p.salePriceKrw ?? p.price ?? p.priceKrw ?? 0)
        const finalOriginal = p.priceKrw ? Number(p.priceKrw) : (p.originalPrice ? Number(p.originalPrice) : undefined)

        return {
          id: p.id || `prod-${idx + 1}`,
          title: p.name || p.title || '모꼬 마켓 상품',
          description: p.description || '',
          price: finalPrice,
          originalPrice: finalOriginal && finalOriginal > finalPrice ? finalOriginal : undefined,
          type: 'B2C_NORMAL',
          ownerType: p.ownerType || 'MERCHANT',
          category: p.category || '식품/신선',
          images: cleanImgs.length > 0 ? cleanImgs : [getCategoryFallbackImage(p.category)],
          sellerName: p.merchantName || p.sellerName || '모꼬 공식 파트너',
          shippingFee: Number(p.shippingFee || 0),
          stock: Number(p.stock || 999),
          status: p.status || 'ACTIVE',
          salesCount: Number(p.salesCount || 120),
          orderCount: Number(p.orderCount || 800),
          rating: Number(p.rating || 5.0),
          reviewCount: Number(p.reviewCount || 30),
        }
      })

      const formattedGroup: MarketProductItem[] = (Array.isArray(groupItems) ? groupItems : []).map((p, idx) => {
        const rawImgs = Array.isArray(p.images) && p.images.length > 0
          ? p.images
          : (typeof p.images === 'string' ? (() => { try { return JSON.parse(p.images) } catch { return [p.images] } })() : [p.image])
        const cleanImgs = (Array.isArray(rawImgs) ? rawImgs : [rawImgs])
          .map((img: string) => resolveDisplayImageUrl(img, p.category))
          .filter(Boolean)

        const finalPrice = Number(p.price || p.salePriceKrw || 0)
        const finalOriginal = p.originalPrice ? Number(p.originalPrice) : (p.priceKrw ? Number(p.priceKrw) : undefined)

        return {
          id: p.id || `group-${idx + 1}`,
          title: p.title || p.name || '모꼬 공동구매 상품',
          description: p.description || '',
          price: finalPrice,
          originalPrice: finalOriginal && finalOriginal > finalPrice ? finalOriginal : undefined,
          type: 'B2C_GROUP',
          ownerType: p.ownerType || 'GROUP_DEAL',
          category: p.category || '식품/신선',
          images: cleanImgs.length > 0 ? cleanImgs : [getCategoryFallbackImage(p.category)],
          sellerName: p.seller?.nickname || p.sellerName || '모꼬 공동구매',
          shippingFee: Number(p.shippingFee || 0),
          stock: Number(p.stock || 50),
          targetQuantity: Number(p.targetQuantity || 20),
          currentQuantity: Number(p.currentQuantity || 16),
          status: p.status || 'ACTIVE',
          salesCount: Number(p.currentQuantity || 16),
          orderCount: Number(p.currentQuantity || 16),
          rating: Number(p.rating || 4.9),
          reviewCount: Number(p.reviewCount || 10),
          deadline: p.createdAt && p.createdAt.includes('마감') ? p.createdAt : '마감임박',
        }
      })

      const combinedMarket = [...formattedNormal, ...formattedGroup]
      const realMarket = combinedMarket.filter((p) => !isBuiltInSeedProductId(p.id))
      setMarketProducts(realMarket.length > 0 ? realMarket : combinedMarket)
    }).catch((err) => {
      console.warn('Market items load error:', err)
    })

    getSudaPosts()
      .then((items) => {
        if (Array.isArray(items)) {
          const deletedSuda = getDeletedSudaIds()
          const serverPosts: SudaPostItem[] = items
            .map((s, idx) => ({
              id: s.id || `suda-${idx + 1}`,
              nickname: s.author?.nickname || s.nickname || '모꼬 이웃',
              avatar: s.author?.avatar || s.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500',
              region: s.region || '서울 강남구',
              distance: s.distance || '500m',
              title: s.title,
              content: s.content || s.text || '',
              entryFee: Number(s.entryFee || 0),
              category: s.category || '일상',
              time: s.createdAt ? new Date(s.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '방금 전',
              likes: Number(s.likes || s.likesCount || 0),
              comments: Number(s.comments || s.commentsCount || 0),
              isLiked: Boolean(s.isLiked),
            }))
            .filter((p) => !deletedSuda.has(p.id))

          setSudaPosts((prev) => {
            const combined = [...serverPosts, ...prev].filter((p) => !deletedSuda.has(p.id))
            const seenKeys = new Set<string>()
            const seenIds = new Set<string>()
            const unique: SudaPostItem[] = []
            for (const item of combined) {
              const dedupeKey = `${item.nickname}_${item.title || ''}_${item.content || ''}`.trim()
              if (!seenIds.has(item.id) && !seenKeys.has(dedupeKey)) {
                seenIds.add(item.id)
                seenKeys.add(dedupeKey)
                unique.push(item)
              }
            }
            return unique
          })
        }
      })
      .catch(() => {})

    getChatRooms()
      .then((items) => {
        if (Array.isArray(items)) {
          const deletedChats = getDeletedChatIds()
          const serverRooms: ChatRoomItem[] = items
            .map((c, idx) => {
              const detectedFromOther = c.otherUser?.displayName || c.otherUser?.nickname || c.counterpart?.displayName || c.counterpart?.nickname || c.targetNickname
              const detectedFromTitle = c.title && c.title !== '1:1' && c.title !== '대화 상대' ? c.title : null
              const resolvedNick = detectedFromOther || detectedFromTitle || '테스터01'
              const resolvedAvatar = c.otherUser?.avatarUrl || c.otherUser?.avatar || c.counterpart?.avatarUrl || c.counterpart?.avatar || c.targetAvatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500'
              return {
                id: c.id || `chat-${idx + 1}`,
                type: (c.type === 'MARKET' ? 'MARKET' : 'SUDA') as 'MARKET' | 'SUDA',
                targetNickname: resolvedNick,
                targetAvatar: resolvedAvatar,
                lastMessage: c.lastMessage || c.lastMessageContent || '대화가 시작되었습니다.',
                lastTime: c.lastTime || '방금 전',
                unreadCount: Number(c.unreadCount || 0),
                productInfo: c.productInfo,
                messages: Array.isArray(c.messages) ? c.messages : [],
              }
            })
            .filter((c) => !deletedChats.has(c.id))

          setChatRooms((prev) => {
            const prevMap = new Map(prev.map((r) => [r.id, r]))
            const mergedServerRooms = serverRooms.map((sr) => {
              const local = prevMap.get(sr.id)
              if (local && Array.isArray(local.messages) && local.messages.length > 0) {
                return { ...sr, messages: local.messages }
              }
              return sr
            })
            const combined = [...mergedServerRooms, ...prev].filter((r) => !deletedChats.has(r.id))
            const unique = Array.from(new Map(combined.map((m) => [m.id, m])).values())
            return unique
          })
        }
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    refreshLiveRooms()
    refreshMarketData()
    const timer = setInterval(() => {
      refreshLiveRooms()
      refreshMarketData()
    }, 5000)
    return () => clearInterval(timer)
  }, [refreshLiveRooms, refreshMarketData])

  // Hero auto-slide
  useEffect(() => {
    const timer = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % INITIAL_HERO_BANNERS.length)
    }, 5000)
    return () => clearInterval(timer)
  }, [])

  // ==========================================
  // Handlers
  // ==========================================

  // Live Chat Send & Auto Scroll + Server Sync + Cross-window Broadcast
  const handleSendLiveChat = () => {
    requireAuth(() => {
      if (!liveChatInput.trim() || !activeLiveModal) return
      const text = liveChatInput.trim()
      const now = new Date()
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      const senderName = user?.nickname || '테스터02(시청자)'
      const newMsg = { sender: senderName, text, time: timeStr }
      setLiveChatMessages((prev) => [...prev, newMsg])
      setLiveChatInput('')
      setTimeout(() => {
        liveChatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
      }, 50)

      // 📡 서버 API로 실시간 메시지 전송 (앱 스트리머 화면에 WebSocket으로 즉시 도달)
      sendWebLiveMessage(activeLiveModal.id, {
        text,
        sender: senderName,
        senderId: user?.id || 'e4b911c9-34c2-4566-bf2c-13a00c5ffed4',
      }).catch(() => {})

      // 📡 다른 브라우저 탭/창에 실시간 채팅 브로드캐스트
      try {
        const chatPayload = {
          msg: newMsg,
          roomId: activeLiveModal.id,
          timestamp: Date.now(),
        }
        localStorage.setItem('mocco_live_chat_event', JSON.stringify(chatPayload))
        window.dispatchEvent(new Event('mocco_live_chat_broadcast'))
      } catch (e) {}
    })
  }

  // 모달 오픈 시 상품 카드 펼침 및 채팅 최신 스크롤 동기화 + 서버 메시지 실시간 폴링 + 실시간 크로스 브라우저 선물/채팅 수신 리스너 + Agora WebRTC 연동
  useEffect(() => {
    if (!activeLiveModal) {
      if (modalAgoraClientRef.current) {
        try { modalAgoraClientRef.current.leave() } catch {}
        modalAgoraClientRef.current = null
      }
      setIsAgoraStreaming(false)
      setIsLiveEnded(false)
      return
    }

    setIsPinnedProductMinimized(false)
    setIsLiveEnded(false)
    setLiveEndedReason('')

    // 📡 라이브 방송 시청자 방 입장 및 실시간 종료/입장메시지 소켓 등록
    let handleLiveEndedSocket: any = null
    let handleLiveMessageSocket: any = null
    let handleViewerCountSocket: any = null

    if (socketRef.current) {
      const socket = socketRef.current
      const viewerNickname = (user?.nickname || '테스터02').replace(/\(시청자\)$/, '').trim()
      socket.emit('live:join', { roomId: activeLiveModal.id, nickname: viewerNickname, isHost: false })

      handleLiveEndedSocket = (data: any) => {
        setIsLiveEnded(true)
        setIsAgoraStreaming(false)
        setLiveEndedReason(data?.reason || '호스트가 라이브 방송을 종료했습니다.')
      }

      handleLiveMessageSocket = (msg: any) => {
        if (msg && (msg.type === 'SYSTEM' || msg.systemType === 'USER_JOIN' || msg.isJoin)) {
          const rawNick = msg.nickname || (msg.sender && msg.sender !== '시스템' ? msg.sender : '') || (msg.text ? msg.text.replace(/^[✨👋\s]+/, '').replace(/님이.*$/, '').trim() : '') || '시청자'
          const cleanNick = rawNick.replace(/\(시청자\)$/, '').trim()
          setLiveChatMessages((prev) => {
            // 중복 방지: 이미 해당 유저의 입장 메시지가 최근에 등록되었으면 무시
            if (prev.some((m) => ((m as any).nickname === cleanNick || m.sender === cleanNick) && ((m as any).isJoin || m.text?.includes(cleanNick)))) {
              return prev
            }
            return [
              ...prev,
              {
                sender: cleanNick,
                nickname: cleanNick,
                text: `${cleanNick}님이 입장했습니다.`,
                isSystem: true,
                isJoin: true,
                time: msg.time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              },
            ]
          })
        }
      }

      handleViewerCountSocket = (data: any) => {
        if (typeof data?.viewerCount === 'number') {
          setActiveLiveModal((prev) => (prev ? { ...prev, viewerCount: data.viewerCount } : prev))
        }
      }

      socket.on('live:ended', handleLiveEndedSocket)
      socket.on('live:room_ended', handleLiveEndedSocket)
      socket.on('live:message', handleLiveMessageSocket)
      socket.on('live:viewer_count', handleViewerCountSocket)
      socket.on('live:user_joined', handleViewerCountSocket)

      const handleLivePinProductSocket = (data: any) => {
        if (!data) return
        const isPinned = data.isPinned !== false && Boolean(data.product)
        const newProduct = isPinned ? {
          id: String(data.product.id || ''),
          title: String(data.product.title || data.product.name || '핀 상품'),
          price: Number(data.product.price || data.product.salePriceKrw || 0),
          originalPrice: data.product.originalPrice ? Number(data.product.originalPrice) : undefined,
          image: String(data.product.image || data.product.images?.[0] || 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=300'),
          type: (data.product.type === 'C2C_USED' || data.product.type === 'USED') ? ('USED' as const) : ('NORMAL' as const),
        } : undefined

        setActiveLiveModal((prev) => prev ? {
          ...prev,
          pinnedProduct: newProduct,
          hasCommerce: Boolean(newProduct),
        } : null)
      }

      socket.on('live:pin_product', handleLivePinProductSocket)
      socket.on('LIVE_PINNED_PRODUCT_UPDATE', handleLivePinProductSocket)
    }

    if (modalVideoRef.current) {
      modalVideoRef.current.muted = true
      modalVideoRef.current.play().catch(() => {})
    }

    // 관리자 등록 선물 목록 실시간 동기화
    getAdminGifts()
      .then((items) => {
        if (Array.isArray(items) && items.length > 0) {
          const mapped: MoccoChatGiftItem[] = items.map((item) => ({
            id: item.id || item.code,
            name: item.name,
            description: item.description || '',
            pricePoints: item.pricePoints || item.points || item.amount || 1000,
            icon: item.animationType === 'GOLDEN_KING_MOCCO' ? '👑🪙' : item.animationType === 'CLOUD_CAR_MOCCO' ? '🚗🎉' : '☁️💖',
            category: (item.category as any) || 'all',
          }))
          setAdminGifts(mapped)
        }
      })
      .catch(() => {})

    // 방별 환영 공지 메시지로 초기화 (이전 방의 잘못된 잔여 메시지 배제)
    const initialMsg: LiveChatMessageItem = {
      sender: '시스템',
      text: `[공지] 모꼬(MOCCO) 실시간 라이브 방송에 오신 것을 환영합니다! '${activeLiveModal.title}' 방송이 진행 중입니다.`,
      isSystem: true,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }
    setLiveChatMessages([initialMsg])

    setTimeout(() => {
      liveChatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, 100)

    // 서버의 실시간 채팅/선물 목록 초기 동기화 및 2.5초 주기 폴링
    const fetchServerMessages = () => {
      getAdminLiveMessages(activeLiveModal.id)
        .then((msgs) => {
          if (Array.isArray(msgs) && msgs.length > 0) {
            const formatted = msgs.map((m: any) => {
              let isGift = m.type === 'gift' || Boolean(m.gift)
              let giftObj = m.gift
              let textContent = m.text || m.content || ''

              if (typeof m.content === 'string' && m.content.startsWith('{')) {
                try {
                  const parsed = JSON.parse(m.content)
                  if (parsed.giftId || parsed.giftName || m.type === 'gift') {
                    isGift = true
                    const pts = Number(parsed.pricePoints || parsed.points || m.giftPoints || 1000)
                    const gName = parsed.giftName || parsed.name || '모꼬 선물'
                    giftObj = {
                      id: parsed.giftId || 'gift',
                      name: gName,
                      amount: pts,
                      description: parsed.bannerMessage || parsed.description || '',
                      icon: parsed.animationType === 'GOLDEN_KING_MOCCO' ? '👑🪙' : parsed.animationType === 'CLOUD_CAR_MOCCO' ? '🚗🎉' : '☁️💖',
                    }
                    textContent = `🎁 [선물] ${gName} (${pts.toLocaleString()} 꿀떡 후원)`
                  }
                } catch {}
              } else if (isGift && !giftObj) {
                giftObj = {
                  id: 'gift',
                  name: m.name || '모꼬 선물',
                  amount: Number(m.giftPoints || 1000),
                  description: '',
                  icon: '🎁',
                }
              }

              return {
                sender: m.sender?.nickname || m.sender?.name || m.senderName || '시청자',
                text: textContent,
                isSystem: m.type === 'system',
                isGift,
                gift: giftObj,
                time: m.createdAt ? new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              }
            })
            setLiveChatMessages((prev) => {
              const unique = [...prev]
              formatted.forEach((f) => {
                const isDuplicate = unique.some((u) => {
                  if (u.isGift && f.isGift && u.gift && f.gift) {
                    return u.gift.name === f.gift.name && u.gift.amount === f.gift.amount && u.sender === f.sender
                  }
                  return u.text === f.text && u.sender === f.sender
                })
                if (!isDuplicate) {
                  unique.push(f)
                }
              })
              return unique.length > prev.length ? unique : prev
            })
          }
        })
        .catch(() => {})
    }

    fetchServerMessages()
    const msgInterval = setInterval(fetchServerMessages, 2500)

    // Agora WebRTC 실시간 스트림 연결
    let unmounted = false
    const initModalStream = async () => {
      try {
        if (!(window as any).AgoraRTC) {
          await new Promise<void>((resolve, reject) => {
            const script = document.createElement('script')
            script.src = 'https://download.agora.io/sdk/release/AgoraRTC_N-4.22.0.js'
            script.async = true
            script.onload = () => resolve()
            script.onerror = () => reject(new Error('Agora SDK 로드 실패'))
            document.head.appendChild(script)
          })
        }

        if (unmounted) return

        let tokenData: any = null
        try {
          const res: any = await api.get(`/live/rooms/${encodeURIComponent(activeLiveModal.id)}/agora-token?role=subscriber`)
          tokenData = res?.data ?? res
        } catch {
          tokenData = {
            appId: 'mocco_agora_live',
            token: '',
            channelName: activeLiveModal.id,
            uid: Math.floor(Math.random() * 900000) + 100000,
          }
        }

        if (!tokenData?.appId || unmounted) return

        const AgoraRTC = (window as any).AgoraRTC
        AgoraRTC.setLogLevel(2)
        const client = AgoraRTC.createClient({ mode: 'live', codec: 'vp8' })
        modalAgoraClientRef.current = client

        await client.setClientRole('audience', { level: 1 })

        client.on('user-published', async (user: any, mediaType: string) => {
          try {
            await client.subscribe(user, mediaType)
            if (mediaType === 'video') {
              modalRemoteVideoTrackRef.current = user.videoTrack
              setIsAgoraStreaming(true)
              if (modalAgoraContainerRef.current) {
                modalAgoraContainerRef.current.innerHTML = ''
                try {
                  user.videoTrack.play(modalAgoraContainerRef.current, { fit: 'cover' })
                  const vid = modalAgoraContainerRef.current.querySelector('video')
                  if (vid) {
                    vid.muted = true
                    vid.setAttribute('playsinline', 'true')
                    vid.setAttribute('webkit-playsinline', 'true')
                    vid.play().catch(() => {})
                  }
                } catch (playErr) {
                  console.warn('Video autoplay policy warning:', playErr)
                }
              }
            }
            if (mediaType === 'audio') {
              modalRemoteAudioTrackRef.current = user.audioTrack
              if (!isLiveMuted) {
                try {
                  user.audioTrack.play()
                } catch (audioErr) {
                  console.warn('Audio autoplay blocked by browser policy:', audioErr)
                }
              }
            }
          } catch (subErr) {
            console.error('Modal Agora subscribe error:', subErr)
          }
        })

        client.on('user-unpublished', (user: any, mediaType: string) => {
          if (mediaType === 'video') {
            setIsAgoraStreaming(false)
          }
        })

        await client.join(
          tokenData.appId,
          tokenData.channelName || activeLiveModal.id,
          tokenData.token && tokenData.token.length > 5 ? tokenData.token : null,
          tokenData.uid || null
        )

        // 이미 방송 중인 호스트(remoteUsers) 트랙 자동 구독
        if (client.remoteUsers && client.remoteUsers.length > 0) {
          for (const rUser of client.remoteUsers) {
            if (rUser.hasVideo) {
              try {
                await client.subscribe(rUser, 'video')
                modalRemoteVideoTrackRef.current = rUser.videoTrack
                setIsAgoraStreaming(true)
                if (modalAgoraContainerRef.current) {
                  modalAgoraContainerRef.current.innerHTML = ''
                  rUser.videoTrack.play(modalAgoraContainerRef.current, { fit: 'cover' })
                  const vid = modalAgoraContainerRef.current.querySelector('video')
                  if (vid) {
                    vid.muted = true
                    vid.setAttribute('playsinline', 'true')
                    vid.setAttribute('webkit-playsinline', 'true')
                    vid.play().catch(() => {})
                  }
                }
              } catch (e) {}
            }
            if (rUser.hasAudio) {
              try {
                await client.subscribe(rUser, 'audio')
                modalRemoteAudioTrackRef.current = rUser.audioTrack
                if (!isLiveMuted) {
                  try { rUser.audioTrack.play() } catch {}
                }
              } catch (e) {}
            }
          }
        }
      } catch (err: any) {
        console.warn('Modal AgoraRTC init:', err?.message || err)
        setIsAgoraStreaming(false)
      }
    }

    initModalStream()

    const onLiveGiftReceived = () => {
      try {
        const raw = localStorage.getItem('mocco_live_gift_event')
        if (!raw) return
        const payload = JSON.parse(raw)
        if (payload && payload.roomId === activeLiveModal.id && Date.now() - payload.timestamp < 4000) {
          setLiveChatMessages((prev) => {
            if (prev.some((m) => m.time === payload.msg.time && m.text === payload.msg.text && m.sender === payload.msg.sender)) {
              return prev
            }
            return [...prev, payload.msg]
          })
          setLiveGiftEffect(payload.effect)
          setTimeout(() => {
            setLiveGiftEffect(null)
          }, 4000)
          setTimeout(() => {
            liveChatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
          }, 100)
        }
      } catch (e) {}
    }

    const onLiveChatReceived = () => {
      try {
        const raw = localStorage.getItem('mocco_live_chat_event')
        if (!raw) return
        const payload = JSON.parse(raw)
        if (payload && payload.roomId === activeLiveModal.id && Date.now() - payload.timestamp < 3000) {
          setLiveChatMessages((prev) => {
            if (prev.some((m) => m.time === payload.msg.time && m.text === payload.msg.text && m.sender === payload.msg.sender)) {
              return prev
            }
            return [...prev, payload.msg]
          })
          setTimeout(() => {
            liveChatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
          }, 50)
        }
      } catch (e) {}
    }

    window.addEventListener('mocco_live_gift_broadcast', onLiveGiftReceived)
    window.addEventListener('mocco_live_chat_broadcast', onLiveChatReceived)
    window.addEventListener('storage', onLiveGiftReceived)
    window.addEventListener('storage', onLiveChatReceived)

    return () => {
      unmounted = true
      clearInterval(msgInterval)
      window.removeEventListener('mocco_live_gift_broadcast', onLiveGiftReceived)
      window.removeEventListener('mocco_live_chat_broadcast', onLiveChatReceived)
      window.removeEventListener('storage', onLiveGiftReceived)
      window.removeEventListener('storage', onLiveChatReceived)
      if (socketRef.current) {
        if (handleLiveEndedSocket) {
          socketRef.current.off('live:ended', handleLiveEndedSocket)
          socketRef.current.off('live:room_ended', handleLiveEndedSocket)
        }
        if (handleLiveMessageSocket) {
          socketRef.current.off('live:message', handleLiveMessageSocket)
        }
        if (handleViewerCountSocket) {
          socketRef.current.off('live:viewer_count', handleViewerCountSocket)
          socketRef.current.off('live:user_joined', handleViewerCountSocket)
        }
        socketRef.current.off('live:pin_product')
        socketRef.current.off('LIVE_PINNED_PRODUCT_UPDATE')
        socketRef.current.emit('live:leave', { roomId: activeLiveModal.id })
      }
      if (modalAgoraClientRef.current) {
        try { modalAgoraClientRef.current.leave() } catch {}
        modalAgoraClientRef.current = null
      }
      modalRemoteVideoTrackRef.current = null
      modalRemoteAudioTrackRef.current = null
      setIsAgoraStreaming(false)
    }
  }, [activeLiveModal?.id])

  // 🎬 라이브 오디오 & 비디오 동시 재생 잠금 해제 (모바일/사파리 WebRTC Autoplay 브라우저 정책 준수)
  const resumeLiveMediaPlayback = () => {
    // 1. 원격 오디오 재생
    if (modalRemoteAudioTrackRef.current && !isLiveMuted) {
      try { modalRemoteAudioTrackRef.current.play() } catch {}
    }
    // 2. 원격 WebRTC 비디오 재생 및 DOM 요소 강제 활성화
    if (modalRemoteVideoTrackRef.current && modalAgoraContainerRef.current) {
      try {
        if (!modalAgoraContainerRef.current.querySelector('video')) {
          modalRemoteVideoTrackRef.current.play(modalAgoraContainerRef.current, { fit: 'cover' })
        }
        const vids = modalAgoraContainerRef.current.querySelectorAll('video')
        vids.forEach((v) => {
          v.setAttribute('playsinline', 'true')
          v.setAttribute('webkit-playsinline', 'true')
          v.play().catch(() => {})
        })
      } catch (e) {}
    }
    // 3. 폴백 비디오 재생
    if (modalVideoRef.current) {
      modalVideoRef.current.play().catch(() => {})
    }
  }

  // 컨테이너 마운트 또는 활성 모달 변경 시 비디오 트랙 재연결 보장
  useEffect(() => {
    if (modalRemoteVideoTrackRef.current && modalAgoraContainerRef.current) {
      try {
        if (!modalAgoraContainerRef.current.querySelector('video')) {
          modalRemoteVideoTrackRef.current.play(modalAgoraContainerRef.current, { fit: 'cover' })
        }
      } catch (e) {}
    }
  }, [activeLiveModal, isAgoraStreaming])

  useEffect(() => {
    resumeLiveMediaPlayback()
  }, [isLiveMuted])

  // Live Donation: Send 3D Mocco Gift with full screen animation and chat sync
  // 🔴 라이브 방송 개설 핸들러 (1:N 대중 / 1:1 프라이빗 & 판매 상품 연동)
  const handleStartLiveStream = () => {
    requireAuth(() => {
      if (!newLiveTitle.trim()) {
        toast({
          title: '방송 제목을 입력해 주세요',
          description: '시청자들에게 보여질 방송 제목을 입력해 주세요.',
          variant: 'destructive',
        })
        return
      }
      const newRoom: LiveRoomItem = {
        id: 'live-' + Date.now(),
        title: newLiveTitle.trim(),
        category: newLiveCategory,
        hostNickname: user?.nickname || '나의 라이브',
        hostAvatar: user?.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500',
        viewerCount: 1,
        coverUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800',
        hasCommerce: Boolean(newLivePinnedProduct),
        isOfficialCreator: true,
        broadcastType: newLiveBroadcastType,
        entryFee: newLiveBroadcastType === 'PRIVATE' ? newLiveEntryFee : 0,
        pinnedProduct: newLivePinnedProduct || undefined,
      }
      const updatedLives = [newRoom, ...lives]
      setLives(updatedLives)
      setTop3Lives([newRoom, ...top3Lives.slice(0, 2)])
      try {
        localStorage.setItem('mocco_custom_lives', JSON.stringify(updatedLives))
        window.dispatchEvent(new Event('mocco_live_updated'))
      } catch (e) {}

      setIsStartLiveModalOpen(false)
      setNewLiveTitle('')
      setNewLivePinnedProduct(null)
      setActiveLiveModal(newRoom)
      toast({
        title: '🎙️ 라이브 방송 시작!',
        description: `"${newRoom.title}" (${newRoom.broadcastType === 'PRIVATE' ? '1:1 프라이빗' : '1:N 대중'} 방송)이 온에어되었습니다.`,
      })
    })
  }

  const handleSendLiveGiftItem = (gift: MoccoChatGiftItem) => {
    requireAuth(() => {
      if (!activeLiveModal) return
      if (myPoints < gift.pricePoints) {
        toast({
          title: '🍯 꿀떡이 부족합니다',
          description: `선물 후원에 필요한 꿀떡이 부족합니다. (필요: ${gift.pricePoints.toLocaleString()}개 / 보유: ${myPoints.toLocaleString()}개) 무료 충전소 또는 상점으로 이동합니다.`,
          variant: 'destructive',
        })
        setIsPointChargeModalOpen(true)
        return
      }

      setMyPoints((prev) => prev - gift.pricePoints)
      setIsLiveGiftPickerOpen(false)

      const senderName = user?.nickname || '나 (시청자)'
      const giftMsg: LiveChatMessageItem = {
        sender: senderName,
        text: `🎁 [선물] ${gift.name} (${gift.pricePoints.toLocaleString()} 꿀떡 후원)`,
        isGift: true,
        gift: {
          id: gift.id,
          name: gift.name,
          amount: gift.pricePoints,
          description: gift.description,
          icon: gift.icon,
        },
        time: '방금',
      }

      setLiveChatMessages((prev) => [...prev, giftMsg])

      // 📡 서버 API로 실시간 선물 전송 (앱 스트리머 화면에 3D 선물 애니메이션 및 정산 즉시 반영)
      sendWebLiveGift(activeLiveModal.id, {
        name: gift.name,
        points: gift.pricePoints,
        senderName,
        senderId: user?.id || 'e4b911c9-34c2-4566-bf2c-13a00c5ffed4',
      }).catch(() => {})

      // 3D Gift Effect Overlay on Video Player
      setLiveGiftEffect({
        name: gift.name,
        icon: gift.icon || '🎁',
        description: gift.description || '',
        sender: senderName,
        amount: gift.pricePoints,
      })
      setTimeout(() => {
        setLiveGiftEffect(null)
      }, 4000)

      // 📡 다른 브라우저 탭/창(호스트 화면)에 실시간 선물 후원 브로드캐스트
      try {
        const giftPayload = {
          msg: giftMsg,
          effect: {
            name: gift.name,
            icon: gift.icon || '🎁',
            description: gift.description || '',
            sender: senderName,
            amount: gift.pricePoints,
          },
          roomId: activeLiveModal.id,
          timestamp: Date.now(),
        }
        localStorage.setItem('mocco_live_gift_event', JSON.stringify(giftPayload))
        window.dispatchEvent(new Event('mocco_live_gift_broadcast'))
      } catch (e) {}

      toast({
        title: '🎉 모꼬 3D 선물 후원 완료!',
        description: `${gift.name} (${gift.pricePoints.toLocaleString()} 꿀떡)을 ${activeLiveModal.hostNickname}님께 선물했습니다!`,
      })
    })
  }

  // Floating Hearts on Tap Cheer
  const handleSendFloatingHeart = () => {
    const colors = ['#FF3B6B', '#EC4899', '#8B5CF6', '#F59E0B', '#10B981']
    const heart = {
      id: Date.now() + Math.random(),
      color: colors[Math.floor(Math.random() * colors.length)],
      left: 50 + Math.random() * 35,
    }
    setFloatingHearts((prev) => [...prev.slice(-15), heart])
    setTimeout(() => {
      setFloatingHearts((prev) => prev.filter((h) => h.id !== heart.id))
    }, 1800)
  }

  // Quick 1,000 P gift handler
  const handleSendLiveGift = () => {
    const defaultGift = MOCCO_CHAT_GIFTS[0] // 볼빨간 모꼬 (1,000 P)
    handleSendLiveGiftItem(defaultGift)
  }

  // 내가 개설한 1:1 수다 대기방 삭제
  const handleDeleteSudaRoom = async (roomId: string) => {
    if (confirm('내가 개설한 1:1 수다 대기방을 삭제하시겠습니까?')) {
      // 1) 영구 삭제 ID 등록 (재부활 방지)
      try {
        const deletedSet = getDeletedSudaIds()
        deletedSet.add(roomId)
        localStorage.setItem('mocco_deleted_suda_ids', JSON.stringify(Array.from(deletedSet)))
      } catch (e) {}

      // 2) 로컬 상태 및 localStorage 즉시 반영
      const updatedSudaList = sudaPosts.filter((p) => p.id !== roomId)
      setSudaPosts(updatedSudaList)
      try {
        localStorage.setItem('mocco_custom_suda_rooms', JSON.stringify(updatedSudaList))
        window.dispatchEvent(new Event('mocco_suda_updated'))
      } catch (e) {}

      // 3) 백엔드 REST API 삭제 호출
      try {
        await deleteSudaPost(roomId)
      } catch (e) {
        console.warn('deleteSudaPost API call failed:', e)
      }

      toast({
        title: '🗑️ 수다방 삭제 완료',
        description: '내가 개설한 수다방이 완전히 삭제되었습니다.',
      })
    }
  }

  // 1:1 대화방 나가기 (대화방 완전 삭제 & 퇴장)
  const handleLeaveChatRoom = async (roomToLeave: ChatRoomItem) => {
    setIsChatMenuOpen(false)
    if (confirm('1:1 대화방을 나가시겠습니까?\n\n※ 나가면 대화방 목록에서 삭제되며 이전 대화 내용이 종료됩니다.')) {
      const roomId = roomToLeave.id

      // 1) 영구 퇴장/삭제 ID 등록 (재부활 방지)
      try {
        const deletedSet = getDeletedChatIds()
        deletedSet.add(roomId)
        localStorage.setItem('mocco_deleted_chat_ids', JSON.stringify(Array.from(deletedSet)))
      } catch (e) {}

      // 2) 로컬 상태 및 localStorage 즉시 반영
      const remaining = chatRooms.filter((r) => r.id !== roomId)
      setChatRooms(remaining)
      try {
        localStorage.setItem('mocco_custom_chat_rooms', JSON.stringify(remaining))
      } catch (e) {}

      if (activeChatRoom?.id === roomId) {
        setActiveChatRoom(remaining[0] || null)
      }

      // 3) 백엔드 REST API 삭제 호출
      try {
        await deleteChatRoom(roomId)
      } catch (e) {
        console.warn('deleteChatRoom API call failed:', e)
      }

      toast({
        title: '🚪 대화방 나가기 완료',
        description: '대화방에서 정상적으로 퇴장했으며 목록에서 삭제되었습니다.',
      })
    }
  }

  // 1:1 수다 대기방 개설 (방 만들기 & 단가 설정)
  const handleCreateSudaRoom = () => {
    requireAuth(async () => {
      const title = newRoomTitle.trim() || sudaInputText.trim()
      if (!title) {
        toast({
          title: '방 제목을 입력해 주세요',
          description: '어떤 이야기를 나누고 싶은지 방 제목을 적어주세요. (예: 오늘 강남역에서 맥주 한잔 🍺)',
          variant: 'destructive',
        })
        return
      }

      let createdPost: any = null
      try {
        createdPost = await createSudaPost({
          title,
          content: sudaInputText.trim() || '나랑 즐겁게 수다떨 이웃 편하게 입장해주세요!',
          entryFee: newRoomEntryFee,
          neighborhood: (user as any)?.neighborhood || (user as any)?.region || '역삼1동',
          category: newRoomCategory,
          authorNickname: user?.nickname || '테스터02',
          authorAvatar: user?.avatarUrl,
          authorId: user?.id,
        })
      } catch (e) {
        console.warn('createSudaPost API call fallback:', e)
      }

      const assignedId = createdPost?.id || 'suda-room-' + Date.now()
      const newRoom: SudaPostItem = {
        id: assignedId,
        nickname: user?.nickname || '모꼬이웃',
        avatar: user?.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300',
        region: (user as any)?.neighborhood || (user as any)?.region || '역삼1동',
        title: title,
        content: sudaInputText.trim() || '나랑 즐겁게 수다떨 이웃 편하게 입장해주세요!',
        entryFee: newRoomEntryFee,
        category: newRoomCategory,
        time: '방금 전',
        likes: 0,
        comments: 0,
      }
      setSudaPosts((prev) => {
        const next = [newRoom, ...prev.filter((p) => p.id !== newRoom.id && p.id !== assignedId)]
        try {
          localStorage.setItem('mocco_custom_suda_rooms', JSON.stringify(next))
        } catch (e) {
          console.warn('Failed to save suda room to localStorage', e)
        }
        return next
      })
      try {
        window.dispatchEvent(new Event('mocco_suda_updated'))
      } catch {}

      setNewRoomTitle('')
      setSudaInputText('')
      setSudaCategoryFilter('전체')
      setIsCreateSudaRoomOpen(false)
      toast({
        title: '🎉 1:1 수다방 개설 완료!',
        description: `"${newRoom.title}" 방이 열렸습니다. (입장단가: ${newRoom.entryFee ? newRoom.entryFee + ' 꿀떡' : '무료'})`,
      })
    })
  }

  // 1:1 수다 대기방 입장 핸들러 (단가 적용, 개설자 면제, 중복 차감 방지 및 1:1 톡 자동 연결)
  const handleEnterSudaRoom = (room: SudaPostItem) => {
    requireAuth(async () => {
      const existing = chatRooms.find((r) => r.targetNickname === room.nickname)
      const isOwner = user?.nickname && room.nickname === user.nickname

      if (isOwner) {
        toast({
          title: '✨ 내가 개설한 1:1 수다방',
          description: '개설자 본인 방으로 즉시 입장합니다. (입장료 면제)',
        })
      } else if (existing) {
        toast({
          title: '✨ 기존 1:1 수다방 연결',
          description: `${room.nickname} 님과의 기존 대화방으로 바로 이동합니다.`,
        })
      } else if (room.entryFee && room.entryFee > 0) {
        if (myPoints < room.entryFee) {
          toast({
            title: '🍯 꿀떡이 부족합니다',
            description: `수다방 입장료는 ${room.entryFee.toLocaleString()} 꿀떡입니다. (보유: ${myPoints.toLocaleString()}개) 무료 충전소 또는 꿀떡 상점으로 이동합니다.`,
            variant: 'destructive',
          })
          setIsPointChargeModalOpen(true)
          return
        }
        setMyPoints((prev) => Math.max(0, prev - room.entryFee!))
        toast({
          title: `💰 ${room.entryFee.toLocaleString()} 꿀떡 결제 완료! & 수다방 입장`,
          description: `${room.nickname} 님의 1:1 수다방에 입장했습니다. 대화를 시작하세요!`,
        })
      } else {
        toast({
          title: '✨ 1:1 수다방 무료 입장',
          description: `${room.nickname} 님과의 대화방으로 연결되었습니다.`,
        })
      }

      // 발신자 닉네임 정규화 (관리자 세션 쿠키더라도 1:1 채팅에서는 테스터02로 송신)
      const isAdmUser = !user?.nickname || ['super admin', 'admin', 'admin_super_user', '관리자', '슈퍼어드민'].includes(String(user.nickname).trim().toLowerCase())
      const effectiveSenderNick = isAdmUser ? '테스터02' : user.nickname
      const effectiveSenderId = isAdmUser ? 'u-tester-02' : (user?.id || 'u-tester-02')

      // 상대방 닉네임 및 ID 정규화 (절대로 '나 (이웃)'이나 '나'로 매핑되지 않도록 방어)
      let targetNick = room.nickname
      if (!targetNick || targetNick === '나 (이웃)' || targetNick === '나' || targetNick === '이웃') {
        targetNick = effectiveSenderNick === '테스터02' ? '테스트01' : '테스터02'
      }
      let targetId = (room as any).authorId
      if (!targetId || targetId === 'my-user-id' || targetId === 'usr_guest') {
        targetId = targetNick === '테스트01' ? 'u-tester-01' : 'u-tester-02'
      }

      // 서버 1:1 채팅방 생성 및 실시간 동기화
      let serverRoom: any = null
      try {
        serverRoom = await createDirectChat(targetNick, room.title, room.entryFee, {
          senderNickname: effectiveSenderNick,
          senderAccountId: effectiveSenderId,
          userId: effectiveSenderId,
          targetNickname: targetNick,
          targetUserId: targetId,
        })
      } catch (e) {
        console.warn('createDirectChat fallback:', e)
      }

      const roomId = serverRoom?.id || (existing ? existing.id : 'chat-suda-' + room.id)

      if (socketRef.current) {
        socketRef.current.emit('chat:join', { chatId: roomId, userId: effectiveSenderId, nickname: effectiveSenderNick })
        // 상대방에게 입장 환영 및 새 방 개설 알림 브로드캐스트 -> 상대방 모바일 앱 대화함에 실시간 생성 & '모꼬' 알림음 울림
        const welcomeClientMsgId = 'm-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7)
        mySentMessageIdsRef.current.add(welcomeClientMsgId)
        socketRef.current.emit('chat:message', {
          id: welcomeClientMsgId,
          clientMessageId: welcomeClientMsgId,
          chatId: roomId,
          content: `안녕하세요! "${room.title || room.content}" 보고 입장했습니다 😊`,
          targetUserId: targetId,
          targetNickname: targetNick,
          senderAccountId: effectiveSenderId,
          senderName: effectiveSenderNick,
          senderNickname: effectiveSenderNick,
        })
      }

      // 1:1 대화방 개설 및 연결
      if (existing) {
        const updated = { ...existing, id: roomId, targetNickname: targetNick, targetUserId: targetId }
        setActiveChatRoom(updated)
      } else {
        const newRoomItem: ChatRoomItem = {
          id: roomId,
          type: 'SUDA',
          targetNickname: targetNick,
          targetUserId: targetId,
          targetAvatar: room.avatar,
          lastMessage: room.title || room.content,
          lastTime: '방금',
          unreadCount: 0,
          messages: [
            {
              id: 'init-msg-' + Date.now(),
              senderId: 'target',
              senderNickname: room.nickname,
              text: `안녕하세요! "${room.title || room.content}" 수다방 보고 입장했습니다 😊 반가워요!`,
              time: '방금',
            },
          ],
        }
        const updatedList = [newRoomItem, ...chatRooms.filter((r) => r.id !== newRoomItem.id)]
        setChatRooms(updatedList)
        try {
          localStorage.setItem('mocco_custom_chat_rooms', JSON.stringify(updatedList))
        } catch (e) {}
        setActiveChatRoom(newRoomItem)
        setChatSubTab('CHATS')
      }
    })
  }

  // Like Suda Post
  const handleLikeSuda = (postId: string) => {
    requireAuth(() => {
      setSudaPosts((prev) =>
        prev.map((p) => {
          if (p.id === postId) {
            const nextLiked = !p.isLiked
            return {
              ...p,
              isLiked: nextLiked,
              likes: nextLiked ? (p.likes || 0) + 1 : Math.max(0, (p.likes || 0) - 1),
            }
          }
          return p
        })
      )
    })
  }

  // Register New Used Product
  const handleRegisterUsedProduct = () => {
    if (!newUsedTitle.trim() || !newUsedPrice) {
      toast({ title: '입력 오류', description: '상품명과 가격을 정확히 입력해주세요.', variant: 'destructive' })
      return
    }
    const numPrice = parseInt(newUsedPrice.replace(/\D/g, ''), 10) || 10000
    const newItem: UsedProductItem = {
      id: 'c2c-' + Date.now(),
      title: newUsedTitle.trim(),
      description: newUsedDesc.trim() || '상태 깨끗하고 좋습니다. 직거래 및 안전결제 환영합니다.',
      price: numPrice,
      category: newUsedCategory,
      locationName: newUsedLocation.trim(),
      sellerNickname: user?.nickname || '인증이웃',
      sellerAvatar: user?.avatarUrl || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=500',
      mannerTemp: 36.5,
      images: [
        'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=800',
      ],
      likesCount: 0,
      chatsCount: 0,
      createdAt: '방금 전',
      status: 'ACTIVE',
      allowLiveSale: newUsedAllowLive,
    }
    setUsedProducts([newItem, ...usedProducts])
    setIsNewUsedModalOpen(false)
    setNewUsedTitle('')
    setNewUsedPrice('')
    setNewUsedDesc('')
    toast({
      title: '🥕 중고물품 등록 완료!',
      description: '중고거래 마켓 목록에 성공적으로 등록되었습니다.',
    })
  }

  // 1:1 Chat Send
  useEffect(() => {
    const isTrade = activeChatRoom?.type === 'MARKET' || Boolean(activeChatRoom?.productInfo)
    if (!isTrade || !activeChatRoom?.id) {
      setWebTradeStatus('ACTIVE')
      setWebTradeRole('NONE')
      return
    }
    const myId = user?.id || 'u-tester-02'
    if (activeChatRoom.productInfo?.sellerId) {
      setWebTradeRole(activeChatRoom.productInfo.sellerId === myId ? 'SELLER' : 'BUYER')
    }
    let mounted = true
    getRoomTradeState(activeChatRoom.id, myId)
      .then((res) => {
        if (mounted && res) {
          if (res.tradeStatus) setWebTradeStatus(res.tradeStatus)
          if (res.role && res.role !== 'NONE') setWebTradeRole(res.role)
          else if (res.sellerId) setWebTradeRole(res.sellerId === myId ? 'SELLER' : 'BUYER')
        }
      })
      .catch(() => {})
    return () => {
      mounted = false
    }
  }, [activeChatRoom?.id, activeChatRoom?.type, activeChatRoom?.productInfo, user?.id])

  const appendWebTradeMessage = (serverMsg: any, fallbackSummary: string) => {
    if (!activeChatRoom) return
    const nextMsg: ChatMessageItem = {
      id: serverMsg?.id || `msg-trade-${Date.now()}`,
      senderId: 'me',
      senderNickname: user?.nickname || '나',
      text: serverMsg?.content || fallbackSummary,
      time: '방금',
      isMe: true,
      type: serverMsg?.type || 'text',
      meta: serverMsg?.meta || undefined,
    }
    const updatedRoom: ChatRoomItem = {
      ...activeChatRoom,
      lastMessage: nextMsg.text,
      lastTime: '방금',
      messages: [...activeChatRoom.messages, nextMsg],
    }
    setActiveChatRoom(updatedRoom)
    setChatRooms((prev) => prev.map((r) => (r.id === updatedRoom.id ? updatedRoom : r)))
  }

  const handleWebRequestEscrow = async ({
    agreedPrice,
    includeShipping,
    shippingFee,
  }: {
    agreedPrice: number
    includeShipping: boolean
    shippingFee: number
  }) => {
    if (!activeChatRoom || webTradeBusy) return
    try {
      setWebTradeBusy(true)
      const res = await requestTradeEscrow(activeChatRoom.id, {
        userId: user?.id || 'u-tester-02',
        peerId: activeChatRoom.targetUserId,
        peerName: activeChatRoom.targetNickname,
        usedProductId: activeChatRoom.productInfo?.id,
        productTitle: activeChatRoom.productInfo?.title || activeChatRoom.targetNickname,
        productPrice: activeChatRoom.productInfo?.price || agreedPrice,
        productImage: activeChatRoom.productInfo?.image,
        agreedPrice,
        includeShipping,
        shippingFee,
      })
      appendWebTradeMessage(res?.message || res?.data, `안전결제 요청서 (${agreedPrice.toLocaleString()}원)`)
      setWebTradeStatus('REQUESTED')
      setIsWebEscrowReqOpen(false)
    } catch (err: any) {
      toast({ title: '요청 실패', description: err?.message || '안전결제 요청에 실패했습니다.', variant: 'destructive' })
    } finally {
      setWebTradeBusy(false)
    }
  }

  const handleWebPayEscrow = async (meta: any) => {
    if (!activeChatRoom || webTradeBusy) return
    try {
      setWebTradeBusy(true)
      const res = await payTradeEscrow(activeChatRoom.id, {
        userId: user?.id || 'u-tester-02',
        usedProductId: meta?.usedProductId || activeChatRoom.productInfo?.id,
        totalAmount: meta?.totalAmount || activeChatRoom.productInfo?.price,
        agreedPrice: meta?.agreedPrice || activeChatRoom.productInfo?.price,
        sellerId: meta?.sellerId || activeChatRoom.targetUserId,
        productTitle: meta?.productTitle || activeChatRoom.productInfo?.title,
      })
      appendWebTradeMessage(res?.message || res?.data, '에스크로 안전결제 완료')
      setWebTradeStatus('PAID')
    } catch (err: any) {
      toast({ title: '결제 실패', description: err?.message || '안전결제 처리에 실패했습니다.', variant: 'destructive' })
    } finally {
      setWebTradeBusy(false)
    }
  }

  const handleWebRegisterShipment = async ({
    courierCode,
    courierName,
    trackingNumber,
  }: {
    courierCode: string
    courierName: string
    trackingNumber: string
  }) => {
    if (!activeChatRoom || webTradeBusy) return
    try {
      setWebTradeBusy(true)
      const res = await registerTradeShipment(activeChatRoom.id, {
        userId: user?.id || 'u-tester-02',
        usedProductId: activeChatRoom.productInfo?.id,
        productTitle: activeChatRoom.productInfo?.title,
        courierCode,
        courierName,
        trackingNumber,
      })
      appendWebTradeMessage(res?.message || res?.data, `택배 송장 등록 (${courierName} ${trackingNumber})`)
      setWebTradeStatus('SHIPPED')
      setIsWebShipmentOpen(false)
    } catch (err: any) {
      toast({ title: '송장 등록 실패', description: err?.message || '송장을 등록하지 못했습니다.', variant: 'destructive' })
    } finally {
      setWebTradeBusy(false)
    }
  }

  const handleWebConfirmPurchase = async (meta: any) => {
    if (!activeChatRoom || webTradeBusy) return
    try {
      setWebTradeBusy(true)
      const res = await confirmTradePurchase(activeChatRoom.id, {
        userId: user?.id || 'u-tester-02',
        usedProductId: meta?.usedProductId || activeChatRoom.productInfo?.id,
        sellerId: meta?.sellerId || activeChatRoom.targetUserId,
        totalAmount: meta?.totalAmount || activeChatRoom.productInfo?.price,
        productTitle: meta?.productTitle || activeChatRoom.productInfo?.title,
      })
      appendWebTradeMessage(res?.message || res?.data, '구매확정 및 판매자 정산 완료')
      setWebTradeStatus('CONFIRMED')
    } catch (err: any) {
      toast({ title: '구매확정 실패', description: err?.message || '구매확정 처리에 실패했습니다.', variant: 'destructive' })
    } finally {
      setWebTradeBusy(false)
    }
  }

  const handleWebSubmitReview = async ({
    rating,
    tags,
    comment,
  }: {
    rating: number
    tags: string[]
    comment: string
  }) => {
    if (!activeChatRoom || webTradeBusy) return
    try {
      setWebTradeBusy(true)
      const res = await submitTradeReview(activeChatRoom.id, {
        userId: user?.id || 'u-tester-02',
        usedProductId: activeChatRoom.productInfo?.id,
        targetUserId: activeChatRoom.targetUserId,
        rating,
        tags,
        comment,
      })
      appendWebTradeMessage(res?.message || res?.data, `매너 거래후기 (${rating}.0점)`)
      setIsWebReviewOpen(false)
    } catch (err: any) {
      toast({ title: '후기 등록 실패', description: err?.message || '거래후기를 등록하지 못했습니다.', variant: 'destructive' })
    } finally {
      setWebTradeBusy(false)
    }
  }

  const handleSendMessage = async () => {
    if (!chatInputText.trim() || !activeChatRoom) return
    const text = chatInputText.trim()
    const isAdmUser = !user?.nickname || ['super admin', 'admin', 'admin_super_user', '관리자', '슈퍼어드민'].includes(String(user.nickname).trim().toLowerCase())
    const senderNickname = isAdmUser ? '테스터02' : user.nickname
    const senderId = isAdmUser ? 'u-tester-02' : (user?.id || 'u-tester-02')
    const clientMsgId = 'm-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7)
    mySentMessageIdsRef.current.add(clientMsgId)

    const newMsg: ChatMessageItem = {
      id: clientMsgId,
      senderId: senderId,
      senderNickname: senderNickname,
      text: text,
      time: '방금',
      isMe: true,
      unread: true,
    }
    const updatedRoom: ChatRoomItem = {
      ...activeChatRoom,
      lastMessage: text,
      lastTime: '방금',
      messages: [...activeChatRoom.messages, newMsg],
    }
    setActiveChatRoom(updatedRoom)
    const updatedChatList = chatRooms.map((r) => (r.id === updatedRoom.id ? updatedRoom : r))
    setChatRooms(updatedChatList)
    try {
      localStorage.setItem('mocco_custom_chat_rooms', JSON.stringify(updatedChatList))
    } catch (e) {
      console.warn('Failed to save chat rooms to localStorage', e)
    }
    setChatInputText('')
    setWebBankNudge(false)

    // 백엔드 REST API 및 Socket.io 실시간 전송
    try {
      await sendChatMessage(activeChatRoom.id, text, {
        clientMessageId: clientMsgId,
        targetUserId: activeChatRoom.targetNickname,
        senderNickname: senderNickname,
        senderId: senderId,
      })
    } catch (e) {
      console.warn('sendChatMessage API error:', e)
    }

    if (socketRef.current) {
      socketRef.current.emit('chat:message', {
        id: clientMsgId,
        clientMessageId: clientMsgId,
        chatId: activeChatRoom.id,
        content: text,
        targetUserId: activeChatRoom.targetNickname,
        senderNickname: senderNickname,
        senderId: senderId,
      })
    }
  }

  // Send Gift inside Mobile Phone Mockup Chat & Trigger 3D Effect
  const handleSendGift = (gift: MoccoChatGiftItem) => {
    requireAuth(async () => {
      if (!activeChatRoom) return
      if (myPoints < gift.pricePoints) {
        toast({
          title: '🍯 꿀떡이 부족합니다',
          description: `선물 후원에 필요한 꿀떡이 부족합니다. (필요: ${gift.pricePoints.toLocaleString()}개 / 보유: ${myPoints.toLocaleString()}개) 무료 충전소 또는 상점으로 이동합니다.`,
          variant: 'destructive',
        })
        setIsPointChargeModalOpen(true)
        return
      }

      setMyPoints((prev) => prev - gift.pricePoints)

      // 3D Gift Effect 재생
      setLiveGiftEffect({
        name: gift.name,
        icon: gift.icon || '🎁',
        description: gift.description || '',
        sender: user?.nickname || '나',
        amount: gift.pricePoints,
      })
      setTimeout(() => {
        setLiveGiftEffect(null)
      }, 4000)
      setIsGiftPickerOpen(false)

      const isAdmUser = !user?.nickname || ['super admin', 'admin', 'admin_super_user', '관리자', '슈퍼어드민'].includes(String(user.nickname).trim().toLowerCase())
      const effectiveSenderNick = isAdmUser ? '테스터02' : user.nickname
      const effectiveSenderId = isAdmUser ? 'u-tester-02' : (user?.id || 'u-tester-02')

      const giftMsg: ChatMessageItem = {
        id: 'msg-gift-' + Date.now(),
        senderId: effectiveSenderId,
        senderNickname: effectiveSenderNick,
        text: `🎁 [선물] ${gift.name} (${gift.pricePoints.toLocaleString()} P)`,
        time: '방금',
        isMe: true,
        gift: {
          id: gift.id,
          name: gift.name,
          amount: gift.pricePoints,
          description: gift.description,
          icon: gift.icon,
        },
      }

      const previousRoom = activeChatRoom
      const updatedRoom: ChatRoomItem = {
        ...activeChatRoom,
        lastMessage: `🎁 ${gift.name} 선물을 보냈습니다!`,
        lastTime: '방금',
        messages: [...activeChatRoom.messages, giftMsg],
      }

      setActiveChatRoom(updatedRoom)
      setChatRooms((prev) => prev.map((r) => (r.id === updatedRoom.id ? updatedRoom : r)))

      try {
        // 백엔드 REST API에 정식 선물 전송 (본인 꿀떡 차감 + 상대방 꿀떡 적립 + 선물 메시지 영속화)
        await sendChatGift({
          chatId: activeChatRoom.id,
          roomId: activeChatRoom.id,
          points: gift.pricePoints,
          amount: gift.pricePoints,
          honeyAmount: gift.pricePoints,
          giftName: gift.name,
          giftId: gift.id,
          senderAccountId: effectiveSenderId,
          senderNickname: effectiveSenderNick,
          receiverId: activeChatRoom.targetUserId || activeChatRoom.targetNickname,
          targetUserId: activeChatRoom.targetUserId || activeChatRoom.targetNickname,
          icon: gift.icon || '🎁',
          clientMessageId: giftMsg.id,
        })

        // 실시간 소켓으로 선물 이벤트 전파 -> 모바일 앱에서 GIFT_OVERLAY_TRIGGER 및 3D 선물 이펙트 즉시 실행
        if (socketRef.current) {
          socketRef.current.emit('chat:message', {
            chatId: activeChatRoom.id,
            type: 'gift',
            content: `🎁 [선물] ${gift.name} (${gift.pricePoints.toLocaleString()} 꿀떡)`,
            giftName: gift.name,
            giftPoints: gift.pricePoints,
            gift: {
              id: gift.id,
              name: gift.name,
              amount: gift.pricePoints,
              description: gift.description,
              icon: gift.icon,
            },
            senderAccountId: effectiveSenderId,
            senderNickname: effectiveSenderNick,
            senderName: effectiveSenderNick,
            targetUserId: activeChatRoom.targetUserId || activeChatRoom.targetNickname,
          })
        }

        // 화려한 3D 축제 이펙트 발동!
        setActiveGiftEffect({
          name: gift.name,
          icon: gift.icon || '🎁',
          text: gift.description || '',
        })
        setTimeout(() => {
          setActiveGiftEffect(null)
        }, 3500)

        toast({
          title: '🎉 모꼬 선물 전송 완료!',
          description: `${gift.name} (${gift.pricePoints.toLocaleString()} P)을 ${activeChatRoom.targetNickname}님께 보냈습니다!`,
        })
      } catch (err: any) {
        // 실패 시 낙관적 포인트 차감 및 선물 말풍선 롤백
        setMyPoints((prev) => prev + gift.pricePoints)
        setActiveChatRoom((curr) =>
          curr && curr.id === previousRoom.id
            ? {
                ...previousRoom,
                messages: curr.messages.filter((m) => m.id !== giftMsg.id),
              }
            : curr,
        )
        setChatRooms((prev) =>
          prev.map((r) =>
            r.id === previousRoom.id
              ? {
                  ...previousRoom,
                  messages: r.messages.filter((m) => m.id !== giftMsg.id),
                }
              : r,
          ),
        )
        const rawMessage = err?.response?.data?.message || err?.message || '선물 전송에 실패했습니다.'
        const errMessage = Array.isArray(rawMessage) ? rawMessage[0] : String(rawMessage)
        toast({
          title: '선물 전송 실패',
          description: errMessage,
          variant: 'destructive',
        })
      }
    })
  }

  // Start chat with neighbor (친구)
  const handleStartNeighborChat = (friend: NeighborFriendItem) => {
    requireAuth(() => {
      const existing = chatRooms.find((r) => r.targetNickname.includes(friend.nickname))
      if (existing) {
        setActiveChatRoom(existing)
      } else {
        const newRoom: ChatRoomItem = {
          id: 'chat-n-' + Date.now(),
          type: 'SUDA',
          targetNickname: friend.nickname,
          targetAvatar: friend.avatar,
          lastMessage: '대화가 시작되었습니다.',
          lastTime: '방금',
          unreadCount: 0,
          messages: [
            {
              id: 'init-1',
              senderId: 'target',
              senderNickname: friend.nickname,
              text: `안녕하세요! ${friend.region}에 사는 ${friend.nickname}입니다. 반가워요! ✨`,
              time: '방금',
            },
          ],
        }
        const updatedList = [newRoom, ...chatRooms.filter((r) => r.id !== newRoom.id)]
        setChatRooms(updatedList)
        try {
          localStorage.setItem('mocco_custom_chat_rooms', JSON.stringify(updatedList))
        } catch (e) {}
        setActiveChatRoom(newRoom)
      }
      setActiveTab('CHAT')
      setChatSubTab('CHATS')
      toast({
        title: '💬 대화방 연결',
        description: `${friend.nickname} 님과의 1:1 대화방으로 이동했습니다.`,
      })
    })
  }

  // Start chat from Suda post (전체수다)
  const handleStartSudaChat = (post: SudaPostItem) => {
    requireAuth(() => {
      const existing = chatRooms.find((r) => r.targetNickname.includes(post.nickname))
      if (existing) {
        setActiveChatRoom(existing)
      } else {
        const newRoom: ChatRoomItem = {
          id: 'chat-s-' + Date.now(),
          type: 'SUDA',
          targetNickname: post.nickname,
          targetAvatar: post.avatar,
          lastMessage: post.content,
          lastTime: '방금',
          unreadCount: 0,
          messages: [
            {
              id: 'init-1',
              senderId: 'target',
              senderNickname: post.nickname,
              text: `안녕하세요! "${post.content}" 수다글 보고 대화 신청 드려요 😊`,
              time: '방금',
            },
          ],
        }
        setChatRooms([newRoom, ...chatRooms])
        setActiveChatRoom(newRoom)
      }
      setActiveTab('CHAT')
      setChatSubTab('CHATS')
      toast({
        title: '💬 대화방 연결',
        description: `${post.nickname} 님과의 1:1 대화방으로 이동했습니다.`,
      })
    })
  }

  // Checkout Execution
  const handleExecutePayment = () => {
    setIsProcessingPay(true)
    setTimeout(() => {
      setIsProcessingPay(false)
      setIsCheckoutOpen(false)
      toast({
        title: '🎉 에스크로 안전결제 주문 완료!',
        description: `주문이 정상 접수되었습니다. 판매자가 발송하고 고객님이 구매확정할 때까지 결제 대금이 안전하게 예치됩니다.`,
      })
    }, 1200)
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col justify-between pb-20 md:pb-0">
      <div>
        {/* ========================================================= */}
        {/* 1. Global Navigation Bar (GNB) Header                     */}
        {/* Clean, Unified Mocco Design System                        */}
        {/* ========================================================= */}
        <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/95 backdrop-blur-md shadow-xs">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
            {/* Logo & Brand Name: Bold & Prominent MOCCO */}
            <div className="flex items-center gap-6">
              <button
                onClick={() => setActiveTab('HOME')}
                className="flex items-center group text-left cursor-pointer"
              >
                <span className="font-black text-3xl sm:text-4xl tracking-tighter bg-gradient-to-r from-[#FF3B6B] via-[#E11D48] to-[#8B5CF6] bg-clip-text text-transparent hover:opacity-95 transition-opacity select-none">
                  MOCCO
                </span>
              </button>

              {/* 5 Core App Tabs Navigation (Desktop) */}
              <nav className="hidden md:flex items-center gap-1 bg-slate-100/80 p-1 rounded-2xl border border-slate-200/60">
                {/* 1. 모꼬홈 */}
                <button
                  onClick={() => setActiveTab('HOME')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    activeTab === 'HOME'
                      ? 'bg-white text-[#FF3B6B] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Home className={`h-4 w-4 ${activeTab === 'HOME' ? 'text-[#FF3B6B]' : 'text-slate-500'}`} />
                  <span>모꼬홈</span>
                </button>

                {/* 2. 모꼬마켓 */}
                <button
                  onClick={() => setActiveTab('MARKET')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    activeTab === 'MARKET'
                      ? 'bg-white text-[#FF3B6B] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Store className={`h-4 w-4 ${activeTab === 'MARKET' ? 'text-[#FF3B6B]' : 'text-slate-500'}`} />
                  <span>모꼬마켓</span>
                </button>

                {/* 3. 모꼬 LIVE (Central Signature Pill) */}
                <button
                  onClick={() => setActiveTab('LIVE')}
                  className={`flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                    activeTab === 'LIVE'
                      ? 'bg-gradient-to-r from-[#FF3B6B] to-[#8B5CF6] text-white shadow-md shadow-[#FF3B6B]/20'
                      : 'bg-rose-50 text-[#FF3B6B] hover:bg-rose-100'
                  }`}
                >
                  <Radio className={`h-4 w-4 animate-pulse ${activeTab === 'LIVE' ? 'text-white' : 'text-[#FF3B6B]'}`} />
                  <span>모꼬 LIVE</span>
                  <span className={`flex h-2 w-2 rounded-full ${activeTab === 'LIVE' ? 'bg-white animate-ping' : 'bg-[#FF3B6B]'}`} />
                </button>

                {/* 4. 모꼬챗 */}
                <button
                  onClick={() => setActiveTab('CHAT')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    activeTab === 'CHAT'
                      ? 'bg-white text-[#FF3B6B] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <MessageCircle className={`h-4 w-4 ${activeTab === 'CHAT' ? 'text-[#FF3B6B]' : 'text-slate-500'}`} />
                  <span>모꼬챗</span>
                  {isAuthenticated && <span className="rounded-full bg-[#FF3B6B] px-1 text-[9px] text-white">1</span>}
                </button>

                {/* 5. 마이모꼬 */}
                <button
                  onClick={() => setActiveTab('MY')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    activeTab === 'MY'
                      ? 'bg-white text-purple-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <User className={`h-4 w-4 ${activeTab === 'MY' ? 'text-purple-600' : 'text-slate-500'}`} />
                  <span>마이모꼬</span>
                </button>
              </nav>
            </div>

            {/* Right Area: Search Bar + Clean User Status & Admin Direct Console */}
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Search Bar in GNB Header (replacing App Download button) */}
              <div className="relative flex items-center w-40 sm:w-56 md:w-64 lg:w-72">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && activeTab !== 'MARKET' && activeTab !== 'LIVE') {
                      setActiveTab('MARKET')
                    }
                  }}
                  placeholder="중고 매물, 라이브 방송, 마켓 검색"
                  className="pl-8 pr-3 text-xs h-9 bg-slate-100/90 hover:bg-slate-100 focus:bg-white border-slate-200/80 rounded-full transition-all focus:ring-1 focus:ring-[#FF3B6B]/40"
                />
              </div>






              {!isAuthenticated ? (
                /* Guest State */
                <Button
                  onClick={() => openLoginModal()}
                  className="bg-gradient-to-r from-[#FF3B6B] to-[#8B5CF6] hover:opacity-90 text-white text-xs font-semibold shadow-xs rounded-xl h-9 px-3.5 shrink-0"
                  size="sm"
                >
                  <LogIn className="h-3.5 w-3.5 mr-1" />
                  로그인 / 가입
                </Button>
              ) : (
                /* Authenticated State */
                <div className="flex items-center gap-2 sm:gap-3">
                  {/* User Profile Info & Logout */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setActiveTab('MY')}
                      className="flex items-center gap-2 hover:opacity-80 transition-opacity"
                    >
                      <div className="h-8 w-8 rounded-full overflow-hidden border border-slate-200 bg-slate-100 flex items-center justify-center">
                        {user?.avatarUrl ? (
                          <img src={user.avatarUrl} alt="avatar" className="h-full w-full object-cover" />
                        ) : (
                          <span className="text-xs font-bold text-slate-600">
                            {user?.nickname?.slice(0, 1) || 'U'}
                          </span>
                        )}
                      </div>
                      <div className="hidden lg:block text-left">
                        <div className="flex items-center gap-1">
                          <span className="text-xs font-bold leading-tight truncate max-w-[100px]">
                            {user?.nickname}
                          </span>
                          <Badge
                            variant="secondary"
                            className={`text-[9px] px-1 py-0 ${
                              role === 'ADMIN'
                                ? 'bg-amber-100 text-amber-800'
                                : role === 'MERCHANT'
                                ? 'bg-emerald-100 text-emerald-800'
                                : role === 'CREATOR'
                                ? 'bg-purple-100 text-purple-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {role === 'ADMIN'
                              ? '운영진'
                              : role === 'MERCHANT'
                              ? '입점사'
                              : role === 'CREATOR'
                              ? '크리에이터'
                              : '일반회원'}
                          </Badge>
                        </div>
                      </div>
                    </button>

                    <Button
                      onClick={logout}
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-slate-400 hover:text-rose-600"
                      title="로그아웃"
                    >
                      <LogOut className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* ========================================================= */}
        {/* 2. Main Content Area (5 Mobile-Parity Tabs)               */}
        {/* ========================================================= */}
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          {/* ======================================================= */}
          {/* TAB 1: 🏠 모꼬홈 (HOME) - 앱 HomeScreen과 100% 일치     */}
          {/* ======================================================= */}
          {activeTab === 'HOME' && (
            <div className="space-y-8 animate-in fade-in duration-200">
              {/* 1) Hero Promotional Carousel (어드민 통합 이벤트 캠페인 연동) */}
              {(() => {
                const dynamicSlides =
                  activeHomeEvents.length > 0
                    ? activeHomeEvents.map((ev) => ({
                        id: ev.id,
                        badge: '진행 중 이벤트',
                        title: ev.title,
                        desc: ev.subtitle,
                        image:
                          ev.bannerImageUrl ||
                          'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=1200',
                      }))
                    : INITIAL_HERO_BANNERS
                const safeIdx = heroIndex % dynamicSlides.length
                const currentSlide = dynamicSlides[safeIdx]
                return (
                  <div className="relative overflow-hidden rounded-3xl bg-slate-900 text-white shadow-xl min-h-[220px] sm:min-h-[260px] flex items-center">
                    <img
                      src={currentSlide.image}
                      alt="banner"
                      className="absolute inset-0 h-full w-full object-cover opacity-40 transition-opacity duration-700"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/70 to-transparent" />
                    <div className="relative z-10 p-6 sm:p-10 max-w-2xl space-y-3">
                      <Badge className="bg-[#FF3B6B] text-white font-bold border-none text-[11px]">
                        {currentSlide.badge}
                      </Badge>
                      <h2 className="text-xl sm:text-3xl font-extrabold tracking-tight leading-snug">
                        {currentSlide.title}
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-300">
                        {currentSlide.desc}
                      </p>
                      <div className="pt-2 flex items-center gap-2">
                        <Button
                          asChild
                          className="bg-white text-slate-900 hover:bg-slate-100 font-bold text-xs h-8 sm:h-9 shadow-md rounded-xl"
                        >
                          <Link href="/web/events">
                            전체 이벤트 보기
                            <ArrowRight className="h-3.5 w-3.5 ml-1" />
                          </Link>
                        </Button>
                      </div>
                    </div>

                    <div className="absolute bottom-4 right-6 z-10 flex items-center gap-1.5">
                      {dynamicSlides.map((_, i) => (
                        <button
                          key={i}
                          onClick={() => setHeroIndex(i)}
                          className={`h-2 rounded-full transition-all ${
                            safeIdx === i ? 'w-6 bg-[#FF3B6B]' : 'w-2 bg-white/40'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )
              })()}

              {/* 1.5) 전체 이벤트 허브 단일 진입 바 */}
              <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#FFF0F5] flex items-center justify-center shrink-0">
                    <Gift className="w-4 h-4 text-[#FF3B6B]" />
                  </div>
                  <div>
                    <span className="text-xs sm:text-sm font-bold text-slate-900">모꼬 진행 중 이벤트</span>
                    <span className="text-xs text-slate-500 ml-2 hidden sm:inline">
                      룰렛 · 3인 파티 공구 · 주간 래플 혜택을 한곳에서 확인하세요.
                    </span>
                  </div>
                </div>
                <Button asChild size="sm" variant="outline" className="h-8 text-xs font-bold border-slate-200 text-[#FF3B6B]">
                  <Link href="/web/events">
                    전체 이벤트 보기
                    <ArrowRight className="w-3.5 h-3.5 ml-1" />
                  </Link>
                </Button>
              </div>

              {/* 2) 🔴 인기 라이브 & 🏆 랭킹 (좌우 높이 및 수직 비율 완벽 동기화 레이아웃) */}
              <section className="space-y-4">
                <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-stretch">
                  {/* Left (3 cols): 인기 라이브 그리드 (2행 4열) */}
                  <div className="lg:col-span-3 space-y-4 flex flex-col">
                    <div className="flex items-center justify-between min-h-[36px]">
                      <div className="flex items-center gap-2">
                        <Radio className="h-5 w-5 text-[#FF3B6B] animate-pulse" />
                        <h3 className="font-extrabold text-xl text-slate-900 tracking-tight">
                          인기 라이브
                        </h3>
                        <Badge className="bg-rose-50 text-[#FF3B6B] border border-rose-200 text-[10px] font-bold">
                          실시간 온에어
                        </Badge>
                      </div>
                      <Button
                        onClick={() => setActiveTab('LIVE')}
                        variant="ghost"
                        size="sm"
                        className="text-xs text-slate-600 hover:text-slate-900 font-semibold"
                      >
                        LIVE 전체보기
                        <ArrowRight className="h-3.5 w-3.5 ml-1" />
                      </Button>
                    </div>

                    {/* 8-Card Live Grid (2 rows x 4 cols) - 실시간 방송이 부족할 경우 모꼬 방송 준비중 카드로 슬롯을 채워 균형 유지 */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5 flex-1">
                      {lives.slice(0, 8).map((live) => (
                        <div
                          key={live.id}
                          onClick={() => requireAuth(() => setActiveLiveModal(live))}
                          className="group relative flex flex-col overflow-hidden rounded-2xl bg-white border border-slate-200/80 shadow-2xs hover:shadow-md hover:border-rose-200 transition-all cursor-pointer"
                        >
                          {/* Live Cover Photo */}
                          <div className="relative aspect-square w-full bg-slate-950 overflow-hidden">
                            <img
                              src={live.coverUrl}
                              alt={live.title}
                              className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20" />

                            {/* Live Viewer Badge */}
                            <div className="absolute top-2 right-2 flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-xs text-white text-[10px] font-semibold">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#FF3B6B] animate-ping" />
                              <Users className="h-3 w-3 text-slate-300" />
                              <span>{live.viewerCount.toLocaleString()}</span>
                            </div>

                            {/* Official Creator Badge */}
                            {live.isOfficialCreator && (
                              <Badge className="absolute top-2 left-2 bg-[#8B5CF6] text-white text-[9px] font-bold border-none px-1.5 py-0">
                                🎙️ 크리에이터
                              </Badge>
                            )}

                            {/* Pinned Product Mini Badge if any */}
                            {live.pinnedProduct && (
                              <div className="absolute bottom-2 left-2 right-2 flex items-center gap-1.5 rounded-xl bg-white/95 p-1 text-slate-900 backdrop-blur-xs shadow-xs">
                                <img
                                  src={live.pinnedProduct.image}
                                  alt="pin"
                                  className="h-5 w-5 rounded-md object-cover shrink-0"
                                />
                                <span className="text-[10px] font-bold text-[#FF3B6B] truncate">
                                  {live.pinnedProduct.price.toLocaleString()}원
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Live Info Underneath */}
                          <div className="p-2.5 space-y-1">
                            <div 
    onClick={(e) => {
      e.stopPropagation()
      openUserProfileModal({
        id: live.id,
        nickname: live.hostNickname,
        avatar: live.hostAvatar,
        region: '서울 강남구 역삼동',
        isLive: true,
        liveTitle: live.title,
        headline: `모꼬 LIVE에서 "${live.title}" 방송 중입니다 🎙️`,
      })
    }}
    className="flex items-center gap-2 cursor-pointer group/host hover:opacity-90"
  >
    <div className="relative shrink-0 w-8 h-8 rounded-full overflow-hidden border-2 border-pink-400 bg-slate-100 shadow-2xs">
      <img
        src={live.hostAvatar}
        alt={live.hostNickname}
        className="w-full h-full object-cover block"
        style={{ width: 32, height: 32, objectFit: 'cover' }}
      />
      <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-emerald-500 border border-white" />
    </div>
    <span className="text-xs font-bold text-slate-800 group-hover/host:text-pink-600 transition truncate">
      {live.hostNickname}
    </span>
  </div>
                            <h4 className="font-bold text-xs text-slate-900 line-clamp-1 group-hover:text-[#FF3B6B] transition-colors leading-tight">
                              {live.title}
                            </h4>
                          </div>
                        </div>
                      ))}
                      {/* 방송 개수가 8개 미만일 때 모꼬 방송 준비중 카드로 슬롯을 채움 */}
                      {Array.from({ length: Math.max(0, 8 - lives.slice(0, 8).length) }).map((_, idx) => (
                        <MoccoLiveStandbyCard key={`standby-live-home-${idx}`} index={lives.slice(0, 8).length + idx + 1} />
                      ))}
                    </div>
                  </div>

                  {/* Right (1 col): 랭킹 (좌측 8개 카드와 상단선 및 하단 끝선 100% 매칭 & 세로 비율 균등 분할) */}
                  <div className="lg:col-span-1 space-y-4 flex flex-col h-full">
                    <div className="flex items-center justify-between min-h-[36px]">
                      <div className="flex items-center gap-2">
                        <Trophy className="h-5 w-5 text-amber-500" />
                        <h3 className="font-extrabold text-xl text-slate-900 tracking-tight">
                          랭킹
                        </h3>
                      </div>
                      <span className="text-[11px] text-muted-foreground font-semibold">
                        실시간 Top 8
                      </span>
                    </div>

                    <div className="bg-white rounded-3xl border border-slate-200/80 p-3.5 shadow-xs divide-y divide-slate-100 flex-1 flex flex-col justify-between">
                      {LIVE_RANKINGS.map((item) => {
                        const isGold = item.rank === 1
                        const isSilver = item.rank === 2
                        const isBronze = item.rank === 3

                        return (
                          <div
                            key={item.rank}
                            onClick={() => {
                              if (item.liveId) {
                                const target = lives.find((l) => l.id === item.liveId)
                                if (target) requireAuth(() => setActiveLiveModal(target))
                              } else {
                                setActiveTab('LIVE')
                              }
                            }}
                            className="flex-1 flex items-center justify-between py-2 px-2 hover:bg-slate-50 rounded-2xl transition-colors cursor-pointer group"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {/* Rank Medal / Number */}
                              <div className="w-5 flex items-center justify-center shrink-0">
                                {isGold ? (
                                  <div className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-100 text-amber-600 font-black text-xs shadow-xs">
                                    <Crown className="h-3 w-3 fill-amber-400 text-amber-500" />
                                  </div>
                                ) : isSilver ? (
                                  <div className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-200 text-slate-700 font-black text-[11px]">
                                    2
                                  </div>
                                ) : isBronze ? (
                                  <div className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-700/10 text-amber-800 font-black text-[11px]">
                                    3
                                  </div>
                                ) : (
                                  <span className="text-xs font-bold text-slate-400">
                                    {item.rank}
                                  </span>
                                )}
                              </div>

                              {/* Avatar with Online/Live Indicator */}
                              <div className="relative shrink-0">
                                <img
                                  src={item.avatar}
                                  alt={item.nickname}
                                  className={`h-9 w-9 rounded-full object-cover border-2 ${
                                    isGold
                                      ? 'border-amber-400'
                                      : isSilver
                                      ? 'border-slate-300'
                                      : isBronze
                                      ? 'border-amber-600/40'
                                      : 'border-slate-200'
                                  }`}
                                />
                                {item.isLive && (
                                  <span className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                                    <span className="relative inline-flex rounded-full h-3 w-3 bg-[#FF3B6B] border border-white" />
                                  </span>
                                )}
                              </div>

                              {/* Nickname & Badge */}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1">
                                  <span className="text-xs font-bold text-slate-900 truncate group-hover:text-[#FF3B6B] transition-colors">
                                    {item.nickname}
                                  </span>
                                </div>
                                <span className="text-[10px] text-muted-foreground block truncate">
                                  {item.badgeText}
                                </span>
                              </div>
                            </div>

                            {/* Score / ON Points */}
                            <div className="text-right shrink-0 pl-2">
                              <span className="text-xs font-extrabold text-slate-900 group-hover:text-[#FF3B6B] transition-colors block">
                                {item.scoreText}
                              </span>
                              {item.isLive ? (
                                <span className="text-[9px] font-bold text-[#FF3B6B] bg-rose-50 px-1.5 py-0.2 rounded">
                                  ON AIR
                                </span>
                              ) : (
                                <span className="text-[9px] text-slate-400">
                                  오프라인
                                </span>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              </section>

              {/* 1) 🔥 특가공구 (4칸 - 내용 실시간 연동/갱신) */}
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Flame className="h-5 w-5 text-[#FF3B6B]" />
                    <h3 className="font-extrabold text-base sm:text-lg text-slate-900">
                      특가공구
                    </h3>
                    <Badge className="bg-rose-50 text-[#FF3B6B] border border-rose-200 text-[10px] font-bold">
                      실시간 달성 중 · 파격 할인 & 무료배송
                    </Badge>
                  </div>
                  <Button
                    onClick={() => {
                      setActiveTab('MARKET')
                      setMarketSubTab('B2C_GROUP')
                    }}
                    variant="ghost"
                    size="sm"
                    className="text-xs text-[#FF3B6B] hover:text-[#FF3B6B] hover:bg-rose-50 font-semibold"
                  >
                    공구 더보기
                    <ArrowRight className="h-3.5 w-3.5 ml-1" />
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {marketProducts
                    .filter((p) => p.type === 'B2C_GROUP')
                    .slice(0, 4)
                    .map((item) => {
                      const target = item.targetQuantity || 30
                      const current = item.currentQuantity || 22
                      const rate = Math.round((current / target) * 100)
                      const discountRate = item.originalPrice
                        ? Math.round(((item.originalPrice - item.price) / item.originalPrice) * 100)
                        : 35

                      return (
                        <Card
                          key={item.id}
                          onClick={() => {
                            saveMarketPreviewCache(item)
                            router.push('/market/' + item.id)
                          }}
                          className="group overflow-hidden rounded-3xl cursor-pointer hover:shadow-lg transition-all border border-slate-200/80 bg-white flex flex-col justify-between"
                        >
                          <div>
                            <div className="aspect-square w-full bg-slate-100 overflow-hidden relative">
                              <img
                                src={resolveDisplayImageUrl(item.images[0], item.category)}
                                alt={item.title}
                                onError={(e) => {
                                  ;(e.target as HTMLImageElement).src = getCategoryFallbackImage(item.category)
                                }}
                                className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                              <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                                <span className="bg-[#FF3B6B] text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-2xs">
                                  공구특가
                                </span>
                                <span className="bg-slate-900/80 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                                  {discountRate}% OFF
                                </span>
                              </div>
                            </div>
                            <CardContent className="p-4 space-y-2">
                              <span className="text-[10px] text-muted-foreground font-semibold block truncate">
                                {item.sellerName}
                              </span>
                              <h4 className="font-bold text-xs sm:text-sm text-slate-900 line-clamp-1 group-hover:text-[#FF3B6B] transition-colors">
                                {item.title}
                              </h4>
                              <div className="flex items-baseline gap-2">
                                <span className="font-extrabold text-base text-slate-900">
                                  {item.price.toLocaleString()}원
                                </span>
                                {item.originalPrice && (
                                  <span className="text-xs text-slate-400 line-through">
                                    {item.originalPrice.toLocaleString()}원
                                  </span>
                                )}
                              </div>

                              {/* Progress bar */}
                              <div className="space-y-1 pt-1">
                                <div className="flex items-center justify-between text-[11px] font-semibold">
                                  <span className="text-slate-500">
                                    목표 {target}개 중 {current}개
                                  </span>
                                  <span className="text-[#FF3B6B] font-bold">
                                    {rate}% 달성
                                  </span>
                                </div>
                                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-gradient-to-r from-[#FF3B6B] to-[#8B5CF6] rounded-full transition-all duration-500"
                                    style={{ width: `${Math.min(100, rate)}%` }}
                                  />
                                </div>
                              </div>
                            </CardContent>
                          </div>

                          <div className="p-4 pt-0">
                            <Button
                              size="sm"
                              className="w-full h-9 text-xs font-bold bg-rose-50 text-[#FF3B6B] border border-rose-200 hover:bg-gradient-to-r hover:from-[#FF3B6B] hover:to-[#8B5CF6] hover:text-white hover:border-transparent rounded-xl shadow-2xs hover:shadow-md transition-all duration-300"
                            >
                              공구 참여하기
                            </Button>
                          </div>
                        </Card>
                      )
                    })}
                  {/* 공구 상품 부족 시 공구 준비중 스탠바이 카드로 4개 채움 */}
                  {(() => {
                    const groupItems = marketProducts.filter((p) => p.type === 'B2C_GROUP').slice(0, 4)
                    const needed = Math.max(0, 4 - groupItems.length)
                    return Array.from({ length: needed }).map((_, idx) => (
                      <MoccoGroupBuyStandbyCard key={`standby-group-${idx}`} index={groupItems.length + idx + 1} />
                    ))
                  })()}
                </div>
              </section>

              {/* 2) 👥 좌측 친구들 (50%) & 💬 우측 전체수다 (50%) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
                {/* 2-A) 좌측: 친구들 (6명 목록 형식, 우측 수다 카드와 높이 및 비율 완벽 동기화) */}
                <div className="flex flex-col h-full space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Users className="h-5 w-5 text-[#8B5CF6]" />
                      <h3 className="font-extrabold text-base sm:text-lg text-slate-900">
                        친구들
                      </h3>
                      <Badge className="bg-purple-50 text-[#8B5CF6] border border-purple-200 text-[10px] font-bold">
                        실시간 접속 이웃
                      </Badge>
                    </div>
                    <Button
                      onClick={() => {
                        setActiveTab('CHAT')
                        setChatSubTab('FRIENDS')
                      }}
                      variant="ghost"
                      size="sm"
                      className="text-xs text-[#8B5CF6] hover:text-[#8B5CF6] hover:bg-purple-50 font-semibold"
                    >
                      친구 더보기
                      <ArrowRight className="h-3.5 w-3.5 ml-1" />
                    </Button>
                  </div>

                  <div className="flex-1 bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5 shadow-2xs divide-y divide-slate-100 flex flex-col justify-between">
                    {(() => {
                      const displayFriends = friends.slice(0, 6)
                      const remainingCount = Math.max(0, 6 - displayFriends.length)
                      return (
                        <>
                          {displayFriends.map((friend) => (
                            <div
                              key={friend.id}
                              className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 group"
                            >
                              <div onClick={() => openUserProfileModal(friend)} className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer group/avatar">
                                {/* Round Avatar with Online Status */}
                                <div className="relative shrink-0">
                                  <img
                                    src={friend.avatar}
                                    alt={friend.nickname}
                                    className="h-12 w-12 rounded-full object-cover border border-slate-100"
                                  />
                                  {friend.isOnline && (
                                    <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-500 border-2 border-white shadow-2xs" />
                                  )}
                                </div>

                                {/* Info Block */}
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-bold text-sm text-slate-900 truncate">
                                      {friend.nickname}
                                    </span>
                                    <span className="bg-indigo-50 text-indigo-700 text-[11px] font-semibold px-2 py-0.5 rounded-md shrink-0">
                                      {friend.gender} · {friend.age}세
                                    </span>
                                    <span className="bg-slate-100 text-slate-600 text-[11px] font-medium px-2 py-0.5 rounded-md truncate">
                                      {friend.region}
                                    </span>
                                  </div>
                                  <p className="text-xs text-slate-600 truncate">
                                    {friend.statusMessage}
                                  </p>
                                </div>
                              </div>

                              {/* Pink Pill Chat Request Button */}
                              <button
                                onClick={() => handleStartNeighborChat(friend)}
                                className="shrink-0 flex items-center gap-1.5 border border-rose-200 text-[#FF3B6B] bg-rose-50/70 hover:bg-rose-100 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all shadow-2xs"
                              >
                                <MessageCircle className="h-3.5 w-3.5 text-[#FF3B6B]" />
                                대화신청
                              </button>
                            </div>
                          ))}

                          {/* 빈자리 슬롯 1: 동네 설정 반경 확대 카드 */}
                          {remainingCount >= 2 && (
                            <div className="py-2.5 flex items-center justify-between gap-3 group bg-slate-50/70 p-3 rounded-2xl border border-dashed border-slate-200">
                              <div className="flex items-center gap-3 min-w-0 flex-1">
                                <div className="h-11 w-11 rounded-full bg-purple-100 flex items-center justify-center text-purple-600 font-bold shrink-0">
                                  <Users className="h-5 w-5" />
                                </div>
                                <div className="min-w-0 flex-1 space-y-0.5">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-bold text-sm text-slate-900">더 많은 동네 이웃 찾기</span>
                                    <Badge className="bg-purple-50 text-purple-700 text-[10px] font-bold">반경 확대</Badge>
                                  </div>
                                  <p className="text-xs text-slate-500 truncate">동네 반경을 넓혀 새로운 이웃들을 만나보세요.</p>
                                </div>
                              </div>
                              <button
                                onClick={() => toast({ title: '📍 동네 설정', description: '내 동네 반경이 최대 5km로 확장되었습니다.' })}
                                className="shrink-0 border border-purple-200 text-purple-700 bg-purple-50 hover:bg-purple-100 rounded-full px-3 py-1.5 text-xs font-bold transition-all"
                              >
                                동네설정
                              </button>
                            </div>
                          )}

                          {/* 빈자리 슬롯 2: 모꼬 AI 챗봇 친구 */}
                          {remainingCount >= 1 && (
                            <div className="py-2.5 flex items-center justify-between gap-3 group bg-rose-50/40 p-3 rounded-2xl border border-dashed border-rose-200">
                              <div className="flex items-center gap-3 min-w-0 flex-1">
                                <div className="h-11 w-11 rounded-full bg-rose-100 flex items-center justify-center text-[#FF3B6B] font-bold shrink-0">
                                  <Sparkles className="h-5 w-5" />
                                </div>
                                <div className="min-w-0 flex-1 space-y-0.5">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-bold text-sm text-slate-900">모꼬 AI 챗봇 친구</span>
                                    <Badge className="bg-rose-50 text-[#FF3B6B] text-[10px] font-bold">24시 대기</Badge>
                                  </div>
                                  <p className="text-xs text-slate-500 truncate">언제든 심심할 때 반갑게 맞아주는 따뜻한 AI 친구</p>
                                </div>
                              </div>
                              <button
                                onClick={() => {
                                  setActiveTab('CHAT')
                                  setChatSubTab('CHATS')
                                }}
                                className="shrink-0 border border-rose-200 text-[#FF3B6B] bg-rose-50 hover:bg-rose-100 rounded-full px-3 py-1.5 text-xs font-bold transition-all"
                              >
                                대화하기
                              </button>
                            </div>
                          )}
                        </>
                      )
                    })()}
                  </div>
                </div>

                {/* 2-B) 우측: 전체수다 (입력창 삭제, 실시간 연동 카드형, 카드 간격 비율 최적화) */}
                <div className="flex flex-col h-full space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <MessageCircle className="h-5 w-5 text-[#FF3B6B]" />
                      <h3 className="font-extrabold text-base sm:text-lg text-slate-900">
                        전체수다
                      </h3>
                      <Badge className="bg-rose-50 text-[#FF3B6B] border border-rose-200 text-[10px] font-bold">
                        실시간 타임라인
                      </Badge>
                    </div>
                    <Button
                      onClick={() => {
                        setActiveTab('CHAT')
                        setChatSubTab('SUDA')
                      }}
                      variant="ghost"
                      size="sm"
                      className="text-xs text-[#FF3B6B] hover:text-[#FF3B6B] hover:bg-rose-50 font-semibold"
                    >
                      수다 더보기
                      <ArrowRight className="h-3.5 w-3.5 ml-1" />
                    </Button>
                  </div>

                  {/* Suda Feed Cards (간격 및 카드 높이 균등 분할) */}
                  <div className="flex-1 flex flex-col justify-between gap-3">
                    {(() => {
                      const displayPosts = sudaPosts.slice(0, 4)
                      const remainingCount = Math.max(0, 4 - displayPosts.length)

                      // 추천 수다 키워드 리스트
                      const SUGGESTED_KEYWORDS = [
                        '#강남역_맛집 🍜',
                        '#오늘_퇴근길 🏃',
                        '#반려견_산책 🐶',
                        '#주말_취미 🎨',
                        '#소소한_일상 ☕',
                      ]

                      return (
                        <>
                          {displayPosts.map((post) => (
                            <div
                              key={post.id}
                              className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs hover:border-rose-200 transition-colors space-y-2 flex-1 flex flex-col justify-center"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div onClick={() => openUserProfileModal(post)} className="flex items-center gap-2.5 min-w-0 cursor-pointer group/postuser">
                                  <img
                                    src={post.avatar}
                                    alt="avatar"
                                    className="h-10 w-10 rounded-full object-cover shrink-0 border border-slate-100"
                                  />
                                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                                    <span className="font-bold text-sm text-slate-900 truncate">
                                      {post.nickname}
                                    </span>
                                    <span className="bg-slate-100 text-slate-600 text-[11px] px-2 py-0.5 rounded-md font-medium">
                                      {post.region}
                                    </span>
                                    <span className="text-xs text-slate-400">
                                      · {post.distance || '0.6km'}
                                    </span>
                                    <span className="text-xs text-slate-400">
                                      {post.time}
                                    </span>
                                  </div>
                                </div>

                                {/* Pink Pill Chat Request Button */}
                                <button
                                  onClick={() => handleStartSudaChat(post)}
                                  className="shrink-0 flex items-center gap-1.5 border border-rose-200 text-[#FF3B6B] bg-rose-50/70 hover:bg-rose-100 rounded-full px-3.5 py-1 text-xs font-bold transition-all shadow-2xs"
                                >
                                  <MessageCircle className="h-3.5 w-3.5 text-[#FF3B6B]" />
                                  대화신청
                                </button>
                              </div>

                              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed pl-1">
                                {post.content}
                              </p>
                            </div>
                          ))}

                          {/* 슬롯 1: ✍️ 첫 번째 수다 작성 참여 유도 카드 */}
                          {remainingCount >= 1 && (
                            <div className="bg-gradient-to-r from-rose-50/60 to-pink-50/60 rounded-2xl border border-rose-200/70 p-3.5 shadow-2xs space-y-2 flex-1 flex flex-col justify-center">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="h-10 w-10 rounded-full bg-rose-100/90 flex items-center justify-center text-[#FF3B6B] shrink-0 font-black shadow-2xs">
                                    ✍️
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-extrabold text-sm text-slate-900">
                                        첫 번째 수다의 주인공이 되어보세요!
                                      </span>
                                      <Badge className="bg-rose-100 text-[#FF3B6B] border border-rose-200 text-[10px] font-bold">
                                        추천
                                      </Badge>
                                    </div>
                                    <p className="text-xs text-slate-600 truncate">
                                      오늘 어떤 하루를 보내셨나요? 소소한 일상을 공유해보세요.
                                    </p>
                                  </div>
                                </div>

                                <button
                                  onClick={() => setIsCreateSudaRoomOpen(true)}
                                  className="shrink-0 flex items-center gap-1.5 bg-[#FF3B6B] hover:bg-[#E02958] text-white rounded-full px-3.5 py-1.5 text-xs font-bold transition-all shadow-xs"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                  수다글 쓰기
                                </button>
                              </div>
                            </div>
                          )}

                          {/* 슬롯 2: 🏷️ 오늘의 실시간 인기 수다 키워드 카드 */}
                          {remainingCount >= 2 && (
                            <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs space-y-2 flex-1 flex flex-col justify-center">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-1.5">
                                  <Sparkles className="h-4 w-4 text-amber-500" />
                                  <span className="font-extrabold text-xs text-slate-800">
                                    오늘의 인기 수다 키워드 (클릭하여 바로 작성)
                                  </span>
                                </div>
                                <span className="text-[10px] text-slate-400 font-medium">터치 시 자동 입력</span>
                              </div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {SUGGESTED_KEYWORDS.map((tag) => (
                                  <button
                                    key={tag}
                                    onClick={() => {
                                      const cleanTag = tag.split(' ')[0]
                                      setNewRoomTitle(`${cleanTag} 수다 나눌 이웃 구해요!`)
                                      setIsCreateSudaRoomOpen(true)
                                    }}
                                    className="bg-slate-100 hover:bg-rose-50 hover:text-[#FF3B6B] hover:border-rose-200 border border-slate-200 text-slate-700 text-[11px] font-bold px-2.5 py-1 rounded-lg transition-all"
                                  >
                                    {tag}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* 슬롯 3: ☕ 1:1 수다방 열기 카드 */}
                          {remainingCount >= 3 && (
                            <div className="bg-gradient-to-r from-indigo-50/60 to-purple-50/60 rounded-2xl border border-indigo-200/70 p-3.5 shadow-2xs space-y-2 flex-1 flex flex-col justify-center">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="h-10 w-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 shrink-0 font-black shadow-2xs">
                                    ☕
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-extrabold text-sm text-slate-900">
                                        동네 이웃과 1:1 따뜻한 커피 한 잔
                                      </span>
                                      <Badge className="bg-indigo-100 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                                        1:1 소통
                                      </Badge>
                                    </div>
                                    <p className="text-xs text-slate-600 truncate">
                                      가까운 이웃과 편안하게 실시간 1:1 대화로 소통을 시작해보세요.
                                    </p>
                                  </div>
                                </div>

                                <button
                                  onClick={() => setIsCreateSudaRoomOpen(true)}
                                  className="shrink-0 flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full px-3.5 py-1.5 text-xs font-bold transition-all shadow-xs"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" />
                                  수다방 열기
                                </button>
                              </div>
                            </div>
                          )}

                          {/* 슬롯 4: 🍯 모꼬 매너 수다 가이드 카드 */}
                          {remainingCount >= 4 && (
                            <div className="bg-amber-50/40 rounded-2xl border border-amber-200/60 p-3.5 shadow-2xs space-y-1.5 flex-1 flex flex-col justify-center">
                              <div className="flex items-center gap-2">
                                <span className="text-base">🍯</span>
                                <span className="font-bold text-xs text-amber-900">
                                  모꼬 매너 수다 꿀팁
                                </span>
                              </div>
                              <p className="text-xs text-amber-800 leading-relaxed pl-6">
                                서로를 존중하는 따뜻한 첫인사가 즐겁고 행복한 인연의 시작입니다 ✨
                              </p>
                            </div>
                          )}
                        </>
                      )
                    })()}
                  </div>
                </div>
              </div>

              {/* 3) 중고거래 (4칸 - 실시간 서버 연동) */}
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Store className="h-5 w-5 text-[#FF3B6B]" />
                    <h3 className="font-extrabold text-base sm:text-lg text-slate-900">
                      중고거래
                    </h3>
                    <Badge className="bg-pink-50 text-[#FF3B6B] border border-pink-200 text-[10px] font-bold">
                      100% 에스크로 안전 직거래
                    </Badge>
                  </div>
                  <Button
                    onClick={() => {
                      setActiveTab('MARKET')
                      setMarketSubTab('C2C_USED')
                    }}
                    variant="ghost"
                    size="sm"
                    className="text-xs text-[#FF3B6B] hover:text-[#E02956] hover:bg-pink-50 font-semibold"
                  >
                    중고 더보기
                    <ArrowRight className="h-3.5 w-3.5 ml-1" />
                  </Button>
                </div>

                {/* 4-Card Used Market Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {usedProducts.slice(0, 4).map((item) => (
                    <Card
                      key={item.id}
                      onClick={() => {
                        saveMarketPreviewCache(item)
                        router.push('/market/used/' + item.id)
                      }}
                      className="group overflow-hidden rounded-3xl cursor-pointer hover:shadow-md transition-shadow border border-slate-200/80 bg-white"
                    >
                      <div className="aspect-square w-full bg-slate-100 overflow-hidden relative">
                        <img
                          src={resolveDisplayImageUrl(item.images[0], item.category)}
                          alt={item.title}
                          onError={(e) => {
                            ;(e.target as HTMLImageElement).src = getCategoryFallbackImage(item.category)
                          }}
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <Badge className="absolute bottom-2 left-2 bg-black/60 text-white text-[9px] font-semibold border-none">
                          {item.locationName.split(' ')[1] || item.locationName}
                        </Badge>
                      </div>
                      <CardContent className="p-3.5 space-y-1">
                        <h4 className="font-bold text-xs sm:text-sm text-slate-900 line-clamp-1 group-hover:text-[#FF3B6B] transition-colors">
                          {item.title}
                        </h4>
                        <p className="font-extrabold text-sm sm:text-base text-slate-900">
                          {item.price.toLocaleString()}원
                        </p>
                        <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-1 border-t">
                          <span>매너 {item.mannerTemp}℃</span>
                          <span>채팅 {item.chatsCount}</span>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                  {/* 기본 4개 박스 유지: 상품이 4개 미만일 때 '가지고 계신 중고 판매해 보세요' 카드로 자동 패딩 */}
                  {Array.from({ length: Math.max(0, 4 - usedProducts.slice(0, 4).length) }).map((_, idx) => (
                    <MoccoUsedSellStandbyCard
                      key={`standby-home-used-${idx}`}
                      index={usedProducts.slice(0, 4).length + idx + 1}
                      onClick={() => requireAuth(() => setIsNewUsedModalOpen(true))}
                    />
                  ))}
                </div>
              </section>

              {/* 4) 🏪 모꼬마켓 (4칸 - 실시간 서버 연동) */}
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="h-5 w-5 text-emerald-600" />
                    <h3 className="font-extrabold text-base sm:text-lg text-slate-900">
                      모꼬마켓
                    </h3>
                    <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                      100% 품질보장 · 신선 산지직송
                    </Badge>
                  </div>
                  <Button
                    onClick={() => {
                      setActiveTab('MARKET')
                      setMarketSubTab('B2C_NORMAL')
                    }}
                    variant="ghost"
                    size="sm"
                    className="text-xs text-emerald-700 hover:text-emerald-900 hover:bg-emerald-50 font-semibold"
                  >
                    마켓 더보기
                    <ArrowRight className="h-3.5 w-3.5 ml-1" />
                  </Button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {marketProducts
                    .filter((p) => p.type === 'B2C_NORMAL')
                    .slice(0, 4)
                    .map((item) => (
                      <Card
                        key={item.id}
                        onClick={() => {
                          saveMarketPreviewCache(item)
                          router.push('/market/' + item.id)
                        }}
                        className="group overflow-hidden rounded-3xl cursor-pointer hover:shadow-md transition-shadow border border-slate-200/80 bg-white"
                      >
                        <div className="aspect-square w-full bg-slate-100 overflow-hidden relative">
                          <img
                            src={item.images[0]}
                            alt={item.title}
                            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <Badge className="absolute top-2 left-2 bg-emerald-600 text-white text-[9px] font-bold border-none">
                            {item.isHqDirect ? '본사직영' : '모꼬인증'}
                          </Badge>
                        </div>
                        <CardContent className="p-3.5 space-y-1">
                          <span className="text-[10px] text-muted-foreground font-semibold block truncate">
                            {item.sellerName}
                          </span>
                          <h4 className="font-bold text-xs sm:text-sm text-slate-900 line-clamp-1 group-hover:text-emerald-600 transition-colors">
                            {item.title}
                          </h4>
                          <div className="flex items-baseline gap-1.5">
                            <span className="font-extrabold text-sm sm:text-base text-slate-900">
                              {item.price.toLocaleString()}원
                            </span>
                            {item.originalPrice && (
                              <span className="text-[10px] text-slate-400 line-through">
                                {item.originalPrice.toLocaleString()}원
                              </span>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                </div>
              </section>
            </div>
          )}

          {/* ======================================================= */}
          {/* TAB 2: 🏪 모꼬마켓 (MARKET) - C2C 중고 + B2C 일반 + 공구  */}
          {/* ======================================================= */}
          {activeTab === 'MARKET' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              {/* 1) Hero Promotional Carousel (모꼬홈과 동일한 상단 광고 배너 배치) */}
              <div className="relative overflow-hidden rounded-3xl bg-slate-900 text-white shadow-xl min-h-[220px] sm:min-h-[260px] flex items-center">
                <img
                  src={INITIAL_HERO_BANNERS[heroIndex].image}
                  alt="banner"
                  className="absolute inset-0 h-full w-full object-cover opacity-40 transition-opacity duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/70 to-transparent" />
                <div className="relative z-10 p-6 sm:p-10 max-w-2xl space-y-3">
                  <Badge className="bg-pink-500 text-white font-bold border-none text-[11px]">
                    {INITIAL_HERO_BANNERS[heroIndex].badge}
                  </Badge>
                  <h2 className="text-xl sm:text-3xl font-extrabold tracking-tight leading-snug">
                    {INITIAL_HERO_BANNERS[heroIndex].title}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-300">
                    {INITIAL_HERO_BANNERS[heroIndex].desc}
                  </p>
                  <div className="pt-2">
                    <Button
                      onClick={() => setActiveTab(INITIAL_HERO_BANNERS[heroIndex].linkTab)}
                      className="bg-white text-slate-900 hover:bg-slate-100 font-bold text-xs h-8 sm:h-9 shadow-md rounded-xl"
                    >
                      자세히 보러가기
                      <ArrowRight className="h-3.5 w-3.5 ml-1" />
                    </Button>
                  </div>
                </div>

                {/* Carousel Indicators */}
                <div className="absolute bottom-4 right-4 z-10 flex items-center gap-1.5">
                  {INITIAL_HERO_BANNERS.map((_, idx) => (
                    <button
                      key={idx}
                      onClick={() => setHeroIndex(idx)}
                      className={`h-1.5 rounded-full transition-all ${
                        heroIndex === idx ? 'w-6 bg-pink-500' : 'w-1.5 bg-white/40'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* 2) Market Sub-nav Header (좌측 대형 탭: 중고거래 / 마켓상품 / 공동구매) */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
                {/* 3 Subtabs on the Left */}
                <div className="flex items-center gap-1.5 sm:gap-2 bg-slate-100 p-1.5 rounded-2xl border border-slate-200/80">
                  <button
                    onClick={() => setMarketSubTab('C2C_USED')}
                    className={`flex items-center gap-2 px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl text-sm sm:text-base font-extrabold transition-all ${
                      marketSubTab === 'C2C_USED'
                        ? 'bg-white text-[#FF3B6B] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Store className="w-4 h-4" />
                    <span>중고거래</span>
                  </button>
                  <button
                    onClick={() => setMarketSubTab('B2C_NORMAL')}
                    className={`flex items-center gap-2 px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl text-sm sm:text-base font-extrabold transition-all ${
                      marketSubTab === 'B2C_NORMAL'
                        ? 'bg-white text-[#FF3B6B] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>마켓상품</span>
                  </button>
                  <button
                    onClick={() => setMarketSubTab('B2C_GROUP')}
                    className={`flex items-center gap-2 px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl text-sm sm:text-base font-extrabold transition-all ${
                      marketSubTab === 'B2C_GROUP'
                        ? 'bg-white text-[#FF3B6B] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Flame className="w-4 h-4" />
                    <span>공동구매</span>
                  </button>
                </div>

                {/* Right Action Buttons */}
                <div className="flex items-center gap-2">
                  {marketSubTab === 'C2C_USED' && (
                    <Button
                      onClick={() => {
                        requireAuth(() => router.push('/market/used/new'))
                      }}
                      className="bg-[#FF3B6B] hover:bg-[#E02956] text-white text-xs sm:text-sm font-bold h-9 sm:h-10 px-4 shadow-sm rounded-xl transition-colors"
                    >
                      <PlusCircle className="h-4 w-4 mr-1.5" />
                      중고 물품 판매 등록
                    </Button>
                  )}

                </div>
              </div>

              {/* 3) Category Filter */}
              <div className="flex items-center gap-2 overflow-x-auto md:flex-wrap md:overflow-visible pb-1 md:pb-0 text-[13px] [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                <button
                  onClick={() => setMarketCategoryFilter('전체')}
                  className={`px-3.5 py-1.5 rounded-full font-semibold shrink-0 transition-colors ${
                    marketCategoryFilter === '전체'
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  전체
                </button>
                {getCategoriesForContext(marketSubTab === 'C2C_USED' ? 'USED' : 'DEFAULT').map((cat) => (
                  <button
                    key={cat.code}
                    onClick={() => setMarketCategoryFilter(cat.code)}
                    className={`px-3.5 py-1.5 rounded-full font-semibold shrink-0 transition-colors ${
                      marketCategoryFilter === cat.code
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* 4-1) 🏆 실시간 인기 마켓상품 (마켓상품 탭 전용: 실시간 주문수 50% + 누적판매량 30% + 고객평점 20% 기준 랭킹 TOP 5) */}
              {marketSubTab === 'B2C_NORMAL' && (
                <section className="bg-gradient-to-b from-purple-50/60 via-white to-white rounded-3xl p-5 sm:p-6 border border-purple-100 shadow-2xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-purple-100/70 pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xl">🏆</span>
                        <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                          실시간 인기 마켓상품
                        </h3>
                        <span className="bg-purple-100 text-[#8B5CF6] text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider">
                          LIVE BEST
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        최근 24시간 실시간 주문수(50%) 및 누적 판매량(30%), 고객 만족도(20%) 기준 공식 집계
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-400">
                      실시간 자동 업데이트 됨
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
                    {(() => {
                      const top5 = marketProducts
                        .filter((p) => p.type === 'B2C_NORMAL')
                        .sort((a, b) => {
                          const scoreA = (a.orderCount || 0) * 0.5 + (a.salesCount || 0) * 0.3 + (a.rating || 0) * 20
                          const scoreB = (b.orderCount || 0) * 0.5 + (b.salesCount || 0) * 0.3 + (b.rating || 0) * 20
                          return scoreB - scoreA
                        })
                        .slice(0, 5)
                      const needed = Math.max(0, 5 - top5.length)
                      return (
                        <>
                          {top5.map((item, idx) => {
                            const rank = idx + 1
                            const discountRate = item.originalPrice
                              ? Math.round(((item.originalPrice - item.price) / item.originalPrice) * 100)
                              : 20
                            const badges = [
                              '🔥 실시간 주문 1위',
                              '⭐ 재구매 BEST',
                              '🚚 당일 신선출고',
                              '💬 리뷰 만족도 99%',
                              '🎁 모꼬 단독특가',
                            ]
                            const badgeText = badges[idx] || '인기 마켓'

                            return (
                              <div
                                key={item.id}
                                onClick={() => {
                                  saveMarketPreviewCache(item)
                                  router.push('/market/' + item.id)
                                }}
                                className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-2xs hover:shadow-md hover:border-purple-300 transition-all cursor-pointer flex flex-col justify-between group"
                              >
                                <div>
                                  <div className="aspect-square w-full rounded-xl overflow-hidden bg-slate-100 relative mb-2.5">
                                    <img
                                      src={item.images[0]}
                                      alt={item.title}
                                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                                    />
                                    <span className={`absolute top-2 left-2 text-white text-[9px] sm:text-[10px] font-extrabold px-2 py-0.5 rounded-md shadow-2xs ${
                                      idx === 0 ? 'bg-[#FF3B6B]' : 'bg-[#8B5CF6]'
                                    }`}>
                                      {badgeText}
                                    </span>
                                  </div>

                                  <div className="flex items-start gap-1.5">
                                    <span className={`text-lg sm:text-xl font-black shrink-0 leading-tight ${
                                      idx === 0 ? 'text-[#FF3B6B]' : 'text-slate-900'
                                    }`}>
                                      {rank}
                                    </span>
                                    <h5 className="font-bold text-xs text-slate-800 line-clamp-2 leading-snug group-hover:text-[#FF3B6B] transition-colors">
                                      {item.title}
                                    </h5>
                                  </div>

                                  <div className="flex items-baseline gap-1.5 pt-1 pl-4">
                                    <span className="font-extrabold text-xs sm:text-sm text-[#FF3B6B]">
                                      {discountRate}%
                                    </span>
                                    <span className="font-extrabold text-xs sm:text-sm text-slate-900">
                                      {item.price.toLocaleString()}원
                                    </span>
                                  </div>

                                  {/* 실 서비스 메트릭: 주문건수 및 평점 */}
                                  <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500">
                                    <span>주문 {item.orderCount ? item.orderCount.toLocaleString() : '800+'}건</span>
                                    <span className="text-amber-500 font-bold">★ {item.rating || '4.9'}</span>
                                  </div>
                                </div>

                                <button
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    saveMarketPreviewCache(item)
                                    router.push('/market/' + item.id)
                                  }}
                                  className="w-full mt-3 py-1.5 rounded-xl border border-slate-200 hover:border-purple-300 hover:bg-purple-50 text-[11px] font-bold text-slate-700 flex items-center justify-center gap-1 transition-all"
                                >
                                  <ShoppingBag className="h-3 w-3 text-slate-500 group-hover:text-purple-600" />
                                  <span>담기</span>
                                </button>
                              </div>
                            )
                          })}
                          {Array.from({ length: needed }).map((_, idx) => (
                            <MoccoMarketStandbyCard key={`standby-top5-market-${idx}`} index={top5.length + idx + 1} />
                          ))}
                        </>
                      )
                    })()}
                  </div>
                </section>
              )}

              {/* 4-2) 🔥 실시간 인기 공구상품 (공동구매 탭 전용: 목표 달성률 60% + 참여자 수 30% + 마감임박 10% 기준 랭킹 TOP 5) */}
              {marketSubTab === 'B2C_GROUP' && (
                <section className="bg-gradient-to-b from-rose-50/60 via-white to-white rounded-3xl p-5 sm:p-6 border border-rose-100 shadow-2xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-rose-100/70 pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xl">🔥</span>
                        <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                          실시간 인기 공구상품
                        </h3>
                        <span className="bg-rose-100 text-[#FF3B6B] text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider">
                          CLOSING SOON
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        목표 수량 달성률(60%) 및 실시간 참여 인원(30%), 마감 잔여시간(10%) 기준 긴급 특가 랭킹
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-rose-500 animate-pulse">
                      ⏰ 목표 달성 시 즉시 마감
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
                    {(() => {
                      const top5Group = marketProducts
                        .filter((p) => p.type === 'B2C_GROUP')
                        .sort((a, b) => {
                          const rateA = (a.currentQuantity || 0) / (a.targetQuantity || 1)
                          const rateB = (b.currentQuantity || 0) / (b.targetQuantity || 1)
                          return rateB - rateA
                        })
                        .slice(0, 5)
                      const needed = Math.max(0, 5 - top5Group.length)
                      return (
                        <>
                          {top5Group.map((item, idx) => {
                            const rank = idx + 1
                            const discountRate = item.originalPrice
                              ? Math.round(((item.originalPrice - item.price) / item.originalPrice) * 100)
                              : 35
                            const target = item.targetQuantity || 50
                            const current = item.currentQuantity || 45
                            const progress = Math.min(100, Math.round((current / target) * 100))

                            return (
                              <div
                                key={item.id}
                                onClick={() => {
                                  saveMarketPreviewCache(item)
                                  router.push('/market/' + item.id)
                                }}
                                className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-2xs hover:shadow-md hover:border-rose-300 transition-all cursor-pointer flex flex-col justify-between group"
                              >
                                <div>
                                  <div className="aspect-square w-full rounded-xl overflow-hidden bg-slate-100 relative mb-2.5">
                                    <img
                                      src={item.images[0]}
                                      alt={item.title}
                                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                                    />
                                    <div className="absolute top-2 left-2 flex flex-col gap-1">
                                      <span className="bg-[#FF3B6B] text-white text-[9px] sm:text-[10px] font-extrabold px-2 py-0.5 rounded-md shadow-2xs">
                                        {item.deadline || '마감임박'}
                                      </span>
                                    </div>
                                    <span className="absolute bottom-2 right-2 bg-black/70 backdrop-blur-xs text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                                      {progress}% 달성
                                    </span>
                                  </div>

                                  <div className="flex items-start gap-1.5">
                                    <span className={`text-lg sm:text-xl font-black shrink-0 leading-tight ${
                                      idx === 0 ? 'text-[#FF3B6B]' : 'text-slate-900'
                                    }`}>
                                      {rank}
                                    </span>
                                    <h5 className="font-bold text-xs text-slate-800 line-clamp-2 leading-snug group-hover:text-[#FF3B6B] transition-colors">
                                      {item.title}
                                    </h5>
                                  </div>

                                  <div className="flex items-baseline gap-1.5 pt-1 pl-4">
                                    <span className="font-extrabold text-xs sm:text-sm text-[#FF3B6B]">
                                      {discountRate}%
                                    </span>
                                    <span className="font-extrabold text-xs sm:text-sm text-slate-900">
                                      {item.price.toLocaleString()}원
                                    </span>
                                  </div>

                                  {/* 실 서비스 공구 달성률 프로그레스 바 */}
                                  <div className="mt-2.5 space-y-1">
                                    <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                                      <div
                                        className="bg-gradient-to-r from-orange-400 to-[#FF3B6B] h-full rounded-full transition-all duration-500"
                                        style={{ width: `${progress}%` }}
                                      />
                                    </div>
                                    <div className="flex justify-between text-[10px] font-semibold text-slate-500">
                                      <span>{current}/{target}명 참여</span>
                                      <span className="text-[#FF3B6B] font-extrabold">{progress}%</span>
                                    </div>
                                  </div>
                                </div>

                                <button
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    saveMarketPreviewCache(item)
                                    router.push('/market/' + item.id)
                                  }}
                                  className="w-full mt-3 py-1.5 rounded-xl bg-rose-50 text-[#FF3B6B] border border-rose-200 hover:bg-gradient-to-r hover:from-[#FF3B6B] hover:to-[#8B5CF6] hover:text-white hover:border-transparent text-[11px] font-bold flex items-center justify-center gap-1 transition-all duration-300 shadow-2xs hover:shadow-md"
                                >
                                  <Flame className="h-3 w-3" />
                                  <span>공구 참여</span>
                                </button>
                              </div>
                            )
                          })}
                          {Array.from({ length: needed }).map((_, idx) => (
                            <MoccoGroupBuyStandbyCard key={`standby-top5-group-${idx}`} index={top5Group.length + idx + 1} />
                          ))}
                        </>
                      )
                    })()}
                  </div>
                </section>
              )}

              {/* Market Products Display */}
              {marketSubTab === 'C2C_USED' ? (
                /* 1) C2C Used Grid - 4칸 단위 유지 및 판매 유도 스탠바이 카드 자동 패딩 */
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {(() => {
                    const filteredUsed = usedProducts
                      .filter((item) => {
                        const matchCategory = marketCategoryFilter === '전체' ? true : (item.category.includes(marketCategoryFilter) || resolveStandardCategory(item.category, item.title) === marketCategoryFilter)
                        const matchSearch = !searchQuery.trim() ? true : (item.title.toLowerCase().includes(searchQuery.toLowerCase()) || item.description.toLowerCase().includes(searchQuery.toLowerCase()))
                        return matchCategory && matchSearch
                      })
                    const targetCount = Math.max(4, Math.ceil(filteredUsed.length / 4) * 4)
                    const needed = Math.max(0, targetCount - filteredUsed.length)

                    return (
                      <>
                        {filteredUsed.map((item) => (
                          <Card
                            key={item.id}
                            onClick={() => {
                              saveMarketPreviewCache(item)
                              router.push('/market/used/' + item.id)
                            }}
                            className="group overflow-hidden rounded-3xl cursor-pointer hover:shadow-lg transition-all border border-slate-200/80"
                          >
                            <div className="aspect-square w-full bg-slate-100 overflow-hidden relative">
                              <img
                                src={resolveDisplayImageUrl(item.images[0], item.category)}
                                alt={item.title}
                                onError={(e) => {
                                  ;(e.target as HTMLImageElement).src = getCategoryFallbackImage(item.category)
                                }}
                                className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                              <Badge className="absolute top-2 left-2 bg-[#FF3B6B] text-white text-[10px] font-bold border-none">
                                중고
                              </Badge>
                              <Badge className="absolute bottom-2 left-2 bg-black/60 text-white text-[10px] font-semibold border-none">
                                {item.locationName}
                              </Badge>
                            </div>
                            <CardContent className="p-3.5 space-y-2">
                              <h4 className="font-bold text-xs sm:text-sm text-slate-900 line-clamp-1 group-hover:text-[#FF3B6B] transition-colors">
                                {item.title}
                              </h4>
                              <div className="flex items-baseline justify-between">
                                <span className="font-extrabold text-sm sm:text-base text-slate-900">
                                  {item.price.toLocaleString()}원
                                </span>
                                <span className="text-[11px] text-muted-foreground">{item.createdAt}</span>
                              </div>
                              <div className="flex items-center justify-between text-xs text-muted-foreground pt-2 border-t">
                                <span className="font-semibold text-slate-700">매너 {item.mannerTemp}℃</span>
                                <div className="flex items-center gap-2">
                                  <span className="flex items-center gap-0.5"><Heart className="w-3 h-3 text-[#FF3B6B]" /> {item.likesCount}</span>
                                  <span className="flex items-center gap-0.5"><MessageCircle className="w-3 h-3 text-slate-400" /> {item.chatsCount}</span>
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        ))}
                        {Array.from({ length: needed }).map((_, idx) => (
                          <MoccoUsedSellStandbyCard
                            key={`standby-market-used-grid-${idx}`}
                            index={filteredUsed.length + idx + 1}
                            onClick={() => requireAuth(() => setIsNewUsedModalOpen(true))}
                          />
                        ))}
                      </>
                    )
                  })()}
                </div>
              ) : marketSubTab === 'B2C_GROUP' ? (
                /* 2) 🔥 공동구매 그리드 (홈 화면의 특가공구 프리미엄 박스 디자인과 100% 동일한 완성도) - 공구 상품 부족 시 스탠바이 카드로 자동 패딩 */
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {(() => {
                    const filteredGroup = marketProducts
                      .filter((p) => p.type === 'B2C_GROUP')
                      .filter((p) => {
                        const matchCategory = marketCategoryFilter === '전체' ? true : (p.category.includes(marketCategoryFilter) || resolveStandardCategory(p.category, p.title) === marketCategoryFilter)
                        const matchSearch = !searchQuery.trim() ? true : (p.title.toLowerCase().includes(searchQuery.toLowerCase()) || p.description.toLowerCase().includes(searchQuery.toLowerCase()) || p.sellerName.toLowerCase().includes(searchQuery.toLowerCase()))
                        return matchCategory && matchSearch
                      })
                    const targetCount = Math.max(8, Math.ceil(filteredGroup.length / 4) * 4)
                    const needed = Math.max(0, targetCount - filteredGroup.length)

                    return (
                      <>
                        {filteredGroup.map((item) => {
                          const target = item.targetQuantity || 30
                          const current = item.currentQuantity || 22
                          const rate = Math.round((current / target) * 100)
                          const discountRate = item.originalPrice
                            ? Math.round(((item.originalPrice - item.price) / item.originalPrice) * 100)
                            : 35

                          return (
                            <Card
                              key={item.id}
                              onClick={() => {
                                saveMarketPreviewCache(item)
                                router.push('/market/' + item.id)
                              }}
                              className="group overflow-hidden rounded-3xl cursor-pointer hover:shadow-lg transition-all border border-slate-200/80 bg-white flex flex-col justify-between"
                            >
                              <div>
                                <div className="aspect-square w-full bg-slate-100 overflow-hidden relative">
                                  <img
                                    src={item.images[0]}
                                    alt={item.title}
                                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                                  />
                                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                                    <span className="bg-[#FF3B6B] text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-2xs">
                                      공구특가
                                    </span>
                                    <span className="bg-slate-900/80 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                                      {discountRate}% OFF
                                    </span>
                                  </div>
                                </div>
                                <CardContent className="p-4 space-y-2">
                                  <span className="text-[10px] text-muted-foreground font-semibold block truncate">
                                    {item.sellerName}
                                  </span>
                                  <h4 className="font-bold text-xs sm:text-sm text-slate-900 line-clamp-1 group-hover:text-[#FF3B6B] transition-colors">
                                    {item.title}
                                  </h4>
                                  <div className="flex items-baseline gap-2">
                                    <span className="font-extrabold text-base text-slate-900">
                                      {item.price.toLocaleString()}원
                                    </span>
                                    {item.originalPrice && (
                                      <span className="text-xs text-slate-400 line-through">
                                        {item.originalPrice.toLocaleString()}원
                                      </span>
                                    )}
                                  </div>

                                  {/* Progress bar */}
                                  <div className="space-y-1 pt-1">
                                    <div className="flex items-center justify-between text-[11px] font-semibold">
                                      <span className="text-slate-500">
                                        목표 {target}개 중 {current}개
                                      </span>
                                      <span className="text-[#FF3B6B] font-bold">
                                        {rate}% 달성
                                      </span>
                                    </div>
                                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                      <div
                                        className="h-full bg-gradient-to-r from-[#FF3B6B] to-[#8B5CF6] rounded-full transition-all duration-500"
                                        style={{ width: `${Math.min(100, rate)}%` }}
                                      />
                                    </div>
                                  </div>
                                </CardContent>
                              </div>

                              <div className="p-4 pt-0">
                                <Button
                                  size="sm"
                                  className="w-full h-9 text-xs font-bold bg-rose-50 text-[#FF3B6B] border border-rose-200 hover:bg-gradient-to-r hover:from-[#FF3B6B] hover:to-[#8B5CF6] hover:text-white hover:border-transparent rounded-xl shadow-2xs hover:shadow-md transition-all duration-300"
                                >
                                  공구 참여하기
                                </Button>
                              </div>
                            </Card>
                          )
                        })}
                        {Array.from({ length: needed }).map((_, idx) => (
                          <MoccoGroupBuyStandbyCard key={`standby-market-group-grid-${idx}`} index={filteredGroup.length + idx + 1} />
                        ))}
                      </>
                    )
                  })()}
                </div>
              ) : (
                /* 3) 🛍️ 일반 마켓상품 그리드 (B2C_NORMAL) - 상품 부족 시 모꼬 마켓 스탠바이 카드로 자동 패딩 */
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {(() => {
                    const filteredNormal = marketProducts
                      .filter((p) => p.type === 'B2C_NORMAL')
                      .filter((p) => {
                        const matchCategory = marketCategoryFilter === '전체' ? true : (p.category.includes(marketCategoryFilter) || resolveStandardCategory(p.category, p.title) === marketCategoryFilter)
                        const matchSearch = !searchQuery.trim() ? true : (p.title.toLowerCase().includes(searchQuery.toLowerCase()) || p.description.toLowerCase().includes(searchQuery.toLowerCase()) || p.sellerName.toLowerCase().includes(searchQuery.toLowerCase()))
                        return matchCategory && matchSearch
                      })
                    const targetCount = Math.max(8, Math.ceil(filteredNormal.length / 4) * 4)
                    const needed = Math.max(0, targetCount - filteredNormal.length)

                    return (
                      <>
                        {filteredNormal.map((item) => {
                          const discountRate = item.originalPrice
                            ? Math.round(((item.originalPrice - item.price) / item.originalPrice) * 100)
                            : 20

                          return (
                            <Card
                              key={item.id}
                              onClick={() => {
                                saveMarketPreviewCache(item)
                                router.push('/market/' + item.id)
                              }}
                              className="group overflow-hidden rounded-3xl cursor-pointer hover:shadow-lg transition-all border border-slate-200/80 bg-white flex flex-col justify-between"
                            >
                              <div>
                                <div className="aspect-square w-full bg-slate-100 overflow-hidden relative">
                                  <img
                                    src={item.images[0]}
                                    alt={item.title}
                                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                                  />
                                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                                    <span className="bg-[#8B5CF6] text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-2xs">
                                      모꼬특가
                                    </span>
                                    {discountRate > 0 && (
                                      <span className="bg-slate-900/80 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                                        {discountRate}% OFF
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <CardContent className="p-4 space-y-2">
                                  <span className="text-[10px] text-muted-foreground font-semibold block truncate">
                                    {item.sellerName}
                                  </span>
                                  <h4 className="font-bold text-xs sm:text-sm text-slate-900 line-clamp-1 group-hover:text-[#FF3B6B] transition-colors">
                                    {item.title}
                                  </h4>
                                  <div className="flex items-baseline gap-2">
                                    <span className="font-extrabold text-base text-slate-900">
                                      {item.price.toLocaleString()}원
                                    </span>
                                    {item.originalPrice && (
                                      <span className="text-xs text-slate-400 line-through">
                                        {item.originalPrice.toLocaleString()}원
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                                    <span>주문 {item.orderCount || 500}+건</span>
                                    <span className="text-amber-500 font-bold">★ {item.rating || '4.9'}</span>
                                  </div>
                                </CardContent>
                              </div>

                              <div className="p-4 pt-0">
                                <Button
                                  size="sm"
                                  className="w-full h-9 text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5"
                                >
                                  <ShoppingBag className="h-3.5 w-3.5" />
                                  <span>장바구니 담기</span>
                                </Button>
                              </div>
                            </Card>
                          )
                        })}
                        {Array.from({ length: needed }).map((_, idx) => (
                          <MoccoMarketStandbyCard key={`standby-market-normal-grid-${idx}`} index={filteredNormal.length + idx + 1} />
                        ))}
                      </>
                    )
                  })()}
                </div>
              )}
            </div>
          )}

          {/* ======================================================= */}
          {/* TAB 3: 🔴 모꼬 LIVE (LIVE) - 실시간 핫 라이브 & 베스트 순위 1·2·3위 포디움 & 통합 랭킹 */}
          {/* ======================================================= */}
          {activeTab === 'LIVE' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              {/* 1) Live Top Smart Premium Banner (잡다한 설명 배제, 감각적인 프리미엄 비주얼 배너) */}
              <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-rose-950 via-purple-950 to-slate-950 p-6 sm:p-7 text-white shadow-xl border border-rose-900/40">
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-2.5 w-2.5 rounded-full bg-rose-500 animate-ping" />
                      <Badge className="bg-rose-600 text-white font-black px-2.5 py-0.5 border-none text-[11px] shadow-sm">
                        MOCCO LIVE ON-AIR
                      </Badge>
                      <span className="text-xs text-rose-300 font-bold">
                        1:N 대중 방송부터 1:1 프라이빗 라이브까지
                      </span>
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center gap-2">
                      <span>실시간 라이브 & 핀 상품 쇼핑</span>
                      <span className="text-lg">🔴🛍️</span>
                    </h1>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-white/20 text-xs">
                      <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                      <span className="text-slate-200 font-bold">📱 방송 송출은 모바일 앱 전용입니다</span>
                    </div>

                    {role !== 'CREATOR' && role !== 'ADMIN' && (
                      <Button
                        onClick={() => {
                          requireAuth(() => openCreatorModal())
                        }}
                        variant="outline"
                        className="bg-white/10 hover:bg-white/20 text-white border-white/20 text-xs font-bold h-9 px-3.5 rounded-xl transition-all"
                      >
                        <Mic className="h-4 w-4 mr-1 text-purple-300" />
                        크리에이터 신청
                      </Button>
                    )}
                  </div>
                </div>

                {/* 은은한 배경 글로우 장식 */}
                <div className="absolute -top-16 -right-16 w-64 h-64 bg-rose-500/20 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute -bottom-16 -left-16 w-64 h-64 bg-purple-500/20 rounded-full blur-3xl pointer-events-none" />
              </div>

              {/* 2) Main Integrated Grid (좌측 3열: 베스트 123위 + 라이브목록 / 우측 1열: 랭킹) */}
              <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
                {/* [좌측 메인 영역: lg:col-span-3] */}
                <div className="lg:col-span-3 space-y-7 flex flex-col">
                  {/* (A) 👑 실시간 HOT 모꼬 LIVE BEST TOP 3 (가운데 1위, 좌측 2위, 우측 3위 포디움 시상대) */}
                  <section className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Trophy className="h-5 w-5 text-amber-500" />
                        <h3 className="font-extrabold text-xl text-slate-900 tracking-tight">
                          실시간 HOT 모꼬 LIVE BEST TOP 3
                        </h3>
                        <Badge className="bg-amber-100 text-amber-800 border-amber-200 text-[10px] font-bold">
                          실시간 시청자 + 후원 집계
                        </Badge>
                      </div>
                      <span className="text-xs text-muted-foreground hidden sm:inline">
                        1위 ~ 3위 명예의 전당
                      </span>
                    </div>

                    {/* 포디움 그리드: 상단 엠블럼 오버랩 공간을 확보하기 위해 pt-12 적용 */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5 items-end pt-12 sm:pt-14">
                      {/* --- [좌측: 2위 (Silver & Blue)] --- */}
                      {(() => {
                        const item = top3Lives[1] || top3Lives[0] || lives[1] || lives[0]
                        if (!item) return null
                        return (
                          <div
                            onClick={() => requireAuth(() => setActiveLiveModal(item))}
                            className="group relative flex flex-col rounded-3xl bg-gradient-to-b from-sky-50/90 via-white to-sky-50/30 border-2 border-sky-300 shadow-md hover:shadow-xl hover:border-sky-400 transition-all cursor-pointer overflow-visible order-2 md:order-1"
                          >
                            {/* 상단 2위 배지: 박스 상단 중앙에 오버랩 돌출 배치 (배경 완전 투명) */}
                            <div className="absolute -top-10 sm:-top-11 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center pointer-events-none">
                              <RankBadgeImage rank={2} className="w-22 sm:w-24 h-auto" />
                              <Badge className="bg-sky-600 text-white text-[10px] font-black px-2 py-0.5 border-none shadow-xs -mt-1.5">
                                🥈 실시간 2위
                              </Badge>
                            </div>

                            {/* 박스 상단을 좌우 끝까지 100% 꽉 채우는 Full-Bleed 커버 이미지 */}
                            <div className="relative w-full aspect-[4/3] rounded-t-[22px] overflow-hidden bg-slate-950">
                              <img
                                src={item.coverUrl}
                                alt={item.title}
                                className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20" />

                              <div className="absolute top-2.5 right-2.5 flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-xs text-white text-[10px] font-semibold">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#FF3B6B] animate-ping" />
                                <Users className="h-3 w-3 text-slate-300" />
                                <span>{item.viewerCount.toLocaleString()}</span>
                              </div>

                              {item.pinnedProduct && (
                                <div className="absolute bottom-2 left-2 right-2 flex items-center gap-1.5 rounded-xl bg-white/95 p-1 text-slate-900 backdrop-blur-xs shadow-xs">
                                  <img
                                    src={item.pinnedProduct.image}
                                    alt="pin"
                                    className="h-5 w-5 rounded-md object-cover shrink-0"
                                  />
                                  <span className="text-[10px] font-bold text-[#FF3B6B] truncate">
                                    {item.pinnedProduct.price.toLocaleString()}원
                                  </span>
                                </div>
                              )}
                            </div>

                            {/* 호스트 & 정보 패널 */}
                            <div className="p-3.5 space-y-1.5">
                              <div 
    onClick={(e) => {
      e.stopPropagation()
      openUserProfileModal({
        id: item.id,
        nickname: item.hostNickname,
        avatar: item.hostAvatar,
        region: '서울 강남구 역삼동',
        isLive: true,
        liveTitle: item.title,
        headline: `모꼬 LIVE에서 "${item.title}" 방송 중입니다 🎙️`,
      })
    }}
    className="flex items-center gap-2.5 cursor-pointer group/host hover:opacity-90"
  >
    <div className="relative shrink-0 w-10 h-10 rounded-full overflow-hidden border-2 border-sky-400 bg-slate-100 shadow-xs">
      <img
        src={item.hostAvatar}
        alt={item.hostNickname}
        className="w-full h-full object-cover block"
        style={{ width: 40, height: 40, objectFit: 'cover' }}
      />
      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border border-white" />
    </div>
    <span className="text-sm font-black text-slate-900 group-hover/host:text-sky-600 transition truncate">
      {item.hostNickname}
    </span>
  </div>
                              <h4 className="font-bold text-xs sm:text-sm text-slate-900 line-clamp-1 group-hover:text-sky-600 transition-colors leading-tight">
                                {item.title}
                              </h4>
                              <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                                <span className="bg-sky-100 text-sky-800 px-2 py-0.5 rounded-md font-semibold text-[10px]">
                                  {item.category}
                                </span>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-6 text-[11px] px-2.5 rounded-lg border-sky-300 text-sky-700 hover:bg-sky-100 font-bold"
                                >
                                  입장하기
                                </Button>
                              </div>
                            </div>
                          </div>
                        )
                      })()}

                      {/* --- [가운데: 1위 (Gold & Red - The Champion - 가장 높고 돋보임!)] --- */}
                      {(() => {
                        const item = top3Lives[0] || lives[0]
                        if (!item) return null
                        return (
                          <div
                            onClick={() => requireAuth(() => setActiveLiveModal(item))}
                            className="group relative flex flex-col rounded-3xl bg-gradient-to-b from-amber-500/15 via-white to-rose-500/10 border-2 border-amber-400 shadow-xl shadow-amber-500/15 hover:shadow-2xl hover:border-amber-500 transition-all cursor-pointer overflow-visible order-1 md:order-2 md:-translate-y-2 z-10"
                          >
                            {/* 상단 1위 왕관 배지: 박스 상단 중앙에 오버랩 돌출 배치 (배경 완전 투명) */}
                            <div className="absolute -top-12 sm:-top-14 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center pointer-events-none">
                              <div className="relative">
                                <RankBadgeImage rank={1} className="w-28 sm:w-32 h-auto" />
                                <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
                                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                                  <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-amber-500"></span>
                                </span>
                              </div>
                              <Badge className="bg-gradient-to-r from-red-600 to-rose-600 text-white text-[11px] font-black px-2.5 py-0.5 border-none shadow-md -mt-2">
                                👑 실시간 1위 · 베스트 LIVE
                              </Badge>
                            </div>

                            {/* 박스 상단을 좌우 끝까지 100% 꽉 채우는 Full-Bleed 커버 이미지 */}
                            <div className="relative w-full aspect-[4/3] rounded-t-[22px] overflow-hidden bg-slate-950">
                              <img
                                src={item.coverUrl}
                                alt={item.title}
                                className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/25" />

                              {/* 시청자 수 */}
                              <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-600 text-white text-[11px] font-bold shadow-md">
                                <span className="h-2 w-2 rounded-full bg-white animate-ping" />
                                <span>LIVE {item.viewerCount.toLocaleString()}명</span>
                              </div>

                              {item.isOfficialCreator && (
                                <Badge className="absolute top-2.5 left-2.5 bg-[#8B5CF6] text-white text-[10px] font-bold border-none px-2 py-0.5 shadow-sm">
                                  🎙️ 공식 크리에이터
                                </Badge>
                              )}

                              {item.pinnedProduct && (
                                <div className="absolute bottom-2 left-2 right-2 flex items-center gap-2 rounded-xl bg-white/95 p-1.5 text-slate-900 backdrop-blur-xs shadow-md">
                                  <img
                                    src={item.pinnedProduct.image}
                                    alt="pin"
                                    className="h-6 w-6 rounded-lg object-cover shrink-0"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <p className="text-[10px] font-bold text-slate-800 truncate">
                                      {item.pinnedProduct.title}
                                    </p>
                                  </div>
                                  <span className="text-[11px] font-black text-rose-600 shrink-0">
                                    {item.pinnedProduct.price.toLocaleString()}원
                                  </span>
                                </div>
                              )}
                            </div>

                            {/* 호스트 & 정보 패널 */}
                            <div className="p-3.5 space-y-2">
                              <div 
    onClick={(e) => {
      e.stopPropagation()
      openUserProfileModal({
        id: item.id,
        nickname: item.hostNickname,
        avatar: item.hostAvatar,
        region: '서울 강남구 삼성동',
        isLive: true,
        liveTitle: item.title,
        headline: `모꼬 LIVE 1위 크리에이터 "${item.hostNickname}" 입니다! 🏆`,
      })
    }}
    className="flex items-center gap-2.5 cursor-pointer group/host hover:opacity-90"
  >
    <div className="relative shrink-0">
      <div className="w-11 h-11 rounded-full overflow-hidden border-2 border-amber-400 bg-slate-100 shadow-md">
        <img
          src={item.hostAvatar}
          alt={item.hostNickname}
          className="w-full h-full object-cover block"
          style={{ width: 44, height: 44, objectFit: 'cover' }}
        />
      </div>
      <Crown className="h-4 w-4 absolute -top-1.5 -right-1.5 text-amber-500 fill-amber-400 drop-shadow-sm" />
    </div>
    <span className="text-sm font-black text-slate-900 group-hover/host:text-rose-600 transition truncate">
      {item.hostNickname}
    </span>
  </div>
                              <h4 className="font-extrabold text-xs sm:text-sm text-slate-900 line-clamp-1 group-hover:text-rose-600 transition-colors leading-tight">
                                {item.title}
                              </h4>
                              <div className="flex items-center justify-between pt-1">
                                <span className="bg-amber-100 text-amber-900 px-2 py-0.5 rounded-md font-bold text-[10px]">
                                  {item.category}
                                </span>
                                <Button
                                  size="sm"
                                  className="h-7 text-xs px-3 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 text-white font-extrabold shadow-sm"
                                >
                                  실시간 시청하기
                                </Button>
                              </div>
                            </div>
                          </div>
                        )
                      })()}

                      {/* --- [우측: 3위 (Bronze & Orange)] --- */}
                      {(() => {
                        const item = top3Lives[2] || top3Lives[0] || lives[2] || lives[0]
                        if (!item) return null
                        return (
                          <div
                            onClick={() => requireAuth(() => setActiveLiveModal(item))}
                            className="group relative flex flex-col rounded-3xl bg-gradient-to-b from-orange-50/90 via-white to-amber-50/30 border-2 border-amber-500/40 shadow-md hover:shadow-xl hover:border-amber-500 transition-all cursor-pointer overflow-visible order-3"
                          >
                            {/* 상단 3위 배지: 박스 상단 중앙에 오버랩 돌출 배치 (배경 완전 투명) */}
                            <div className="absolute -top-10 sm:-top-11 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center pointer-events-none">
                              <RankBadgeImage rank={3} className="w-22 sm:w-24 h-auto" />
                              <Badge className="bg-orange-600 text-white text-[10px] font-black px-2 py-0.5 border-none shadow-xs -mt-1.5">
                                🥉 실시간 3위
                              </Badge>
                            </div>

                            {/* 박스 상단을 좌우 끝까지 100% 꽉 채우는 Full-Bleed 커버 이미지 */}
                            <div className="relative w-full aspect-[4/3] rounded-t-[22px] overflow-hidden bg-slate-950">
                              <img
                                src={item.coverUrl}
                                alt={item.title}
                                className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20" />

                              <div className="absolute top-2.5 right-2.5 flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-xs text-white text-[10px] font-semibold">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#FF3B6B] animate-ping" />
                                <Users className="h-3 w-3 text-slate-300" />
                                <span>{item.viewerCount.toLocaleString()}</span>
                              </div>

                              {item.pinnedProduct && (
                                <div className="absolute bottom-2 left-2 right-2 flex items-center gap-1.5 rounded-xl bg-white/95 p-1 text-slate-900 backdrop-blur-xs shadow-xs">
                                  <img
                                    src={item.pinnedProduct.image}
                                    alt="pin"
                                    className="h-5 w-5 rounded-md object-cover shrink-0"
                                  />
                                  <span className="text-[10px] font-bold text-[#FF3B6B] truncate">
                                    {item.pinnedProduct.price.toLocaleString()}원
                                  </span>
                                </div>
                              )}
                            </div>

                            {/* 호스트 & 정보 패널 */}
                            <div className="p-3.5 space-y-1.5">
                              <div 
    onClick={(e) => {
      e.stopPropagation()
      openUserProfileModal({
        id: item.id,
        nickname: item.hostNickname,
        avatar: item.hostAvatar,
        region: '서울 강남구 논현동',
        isLive: true,
        liveTitle: item.title,
        headline: `모꼬 LIVE에서 "${item.title}" 방송 중입니다 🎙️`,
      })
    }}
    className="flex items-center gap-2.5 cursor-pointer group/host hover:opacity-90"
  >
    <div className="relative shrink-0 w-10 h-10 rounded-full overflow-hidden border-2 border-orange-400 bg-slate-100 shadow-xs">
      <img
        src={item.hostAvatar}
        alt={item.hostNickname}
        className="w-full h-full object-cover block"
        style={{ width: 40, height: 40, objectFit: 'cover' }}
      />
      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border border-white" />
    </div>
    <span className="text-sm font-black text-slate-900 group-hover/host:text-orange-600 transition truncate">
      {item.hostNickname}
    </span>
  </div>
                              <h4 className="font-bold text-xs sm:text-sm text-slate-900 line-clamp-1 group-hover:text-orange-600 transition-colors leading-tight">
                                {item.title}
                              </h4>
                              <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                                <span className="bg-orange-100 text-orange-900 px-2 py-0.5 rounded-md font-semibold text-[10px]">
                                  {item.category}
                                </span>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-6 text-[11px] px-2.5 rounded-lg border-orange-300 text-orange-700 hover:bg-orange-100 font-bold"
                                >
                                  입장하기
                                </Button>
                              </div>
                            </div>
                          </div>
                        )
                      })()}
                    </div>
                  </section>

                  {/* (B) 🔴 실시간 온에어 라이브 방송 목록 (하단: 4칸 그리드로 확대 & 이미지 꽉 차게) */}
                  <section className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Radio className="h-5 w-5 text-[#FF3B6B] animate-pulse" />
                        <h3 className="font-extrabold text-xl text-slate-900 tracking-tight">
                          실시간 라이브 방송 목록
                        </h3>
                        <Badge className="bg-rose-50 text-[#FF3B6B] border border-rose-200 text-[10px] font-bold">
                          온에어 {lives.length}개
                        </Badge>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            refreshLiveRooms()
                            toast({ title: '라이브 목록 갱신', description: '최신 방송 목록을 불러왔습니다.' })
                          }}
                          className="h-6 text-[11px] px-2 rounded-lg border-rose-200 text-rose-700 hover:bg-rose-50 flex items-center gap-1 font-bold"
                        >
                          <RotateCcw className="h-3 w-3" />
                          새로고침
                        </Button>
                      </div>

                      {/* Category Filter Pills */}
                      <div className="flex items-center gap-1.5 overflow-x-auto text-xs pb-1 sm:pb-0">
                        {['전체', '쇼핑/커머스', '토크/소통', '음악/노래', '일상', '취미'].map((cat) => (
                          <button
                            key={cat}
                            onClick={() => setLiveCategoryFilter(cat)}
                            className={`px-3 py-1 rounded-full font-semibold shrink-0 transition-colors text-xs ${
                              liveCategoryFilter === cat
                                ? 'bg-rose-600 text-white shadow-xs'
                                : 'bg-white border text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Live Rooms Grid: 옆으로 퍼져보이지 않도록 4칸(grid-cols-2 sm:grid-cols-3 xl:grid-cols-4)으로 확대 & 방송 부족 시 스탠바이 카드로 자동 패딩 */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3.5">
                      {(() => {
                        const filteredLives = lives.filter((live) => (liveCategoryFilter === '전체' ? true : live.category.includes(liveCategoryFilter)))
                        const targetCount = Math.max(8, Math.ceil(filteredLives.length / 4) * 4)
                        const needed = Math.max(0, targetCount - filteredLives.length)

                        return (
                          <>
                            {filteredLives.map((live) => (
                              <Card
                                key={live.id}
                                onClick={() => requireAuth(() => setActiveLiveModal(live))}
                                className="group overflow-hidden rounded-2xl cursor-pointer hover:shadow-xl transition-all border border-slate-200/80 bg-white flex flex-col"
                              >
                                {/* 이미지가 박스에 100% 꽉 차는 정사각형(aspect-square) 라이브 커버 */}
                                <div className="aspect-square w-full bg-slate-950 overflow-hidden relative">
                                  <img
                                    src={live.coverUrl}
                                    alt={live.title}
                                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                                  />
                                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20" />

                                  {/* Live viewer count */}
                                  <div className="absolute top-2 right-2 flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-xs text-white text-[10px] font-semibold">
                                    <span className="h-1.5 w-1.5 rounded-full bg-[#FF3B6B] animate-ping" />
                                    <Users className="h-3 w-3 text-slate-300" />
                                    <span>{live.viewerCount.toLocaleString()}</span>
                                  </div>

                                  {live.isOfficialCreator && (
                                    <Badge className="absolute top-2 left-2 bg-[#8B5CF6] text-white text-[9px] font-bold border-none px-1.5 py-0 shadow-xs">
                                      🎙️ 크리에이터
                                    </Badge>
                                  )}

                                  {/* Pinned product preview */}
                                  {live.pinnedProduct && (
                                    <div className="absolute bottom-2 left-2 right-2 flex items-center gap-1.5 rounded-xl bg-white/95 p-1 text-slate-900 shadow-xs backdrop-blur-xs">
                                      <img
                                        src={live.pinnedProduct.image}
                                        alt="pin"
                                        className="h-5 w-5 rounded-md object-cover shrink-0"
                                      />
                                      <span className="text-[10px] font-bold text-[#FF3B6B] truncate">
                                        {live.pinnedProduct.price.toLocaleString()}원
                                      </span>
                                    </div>
                                  )}
                                </div>

                                {/* 하단 정보 패널 */}
                                <div className="p-2.5 space-y-1">
                                  <div 
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      openUserProfileModal({
                                        id: live.id,
                                        nickname: live.hostNickname,
                                        avatar: live.hostAvatar,
                                        region: '서울 강남구',
                                        isLive: true,
                                        liveTitle: live.title,
                                        headline: `모꼬 LIVE에서 "${live.title}" 방송 중입니다 🎙️`,
                                      })
                                    }}
                                    className="flex items-center gap-2 cursor-pointer group/host hover:opacity-90"
                                  >
                                    <div className="relative shrink-0 w-9 h-9 rounded-full overflow-hidden border border-slate-200 bg-slate-100 shadow-2xs">
                                      <img
                                        src={live.hostAvatar}
                                        alt={live.hostNickname}
                                        className="w-full h-full object-cover block"
                                        style={{ width: 36, height: 36, objectFit: 'cover' }}
                                      />
                                      <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-emerald-500 border border-white" />
                                    </div>
                                    <span className="text-xs font-bold text-slate-800 group-hover/host:text-[#FF3B6B] transition truncate">
                                      {live.hostNickname}
                                    </span>
                                  </div>
                                  <h4 className="font-bold text-xs text-slate-900 line-clamp-1 group-hover:text-[#FF3B6B] transition-colors leading-tight">
                                    {live.title}
                                  </h4>
                                  <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-0.5">
                                    <span className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-medium truncate max-w-[90px]">
                                      {live.category}
                                    </span>
                                  </div>
                                </div>
                              </Card>
                            ))}
                            {Array.from({ length: needed }).map((_, idx) => (
                              <MoccoLiveStandbyCard key={`standby-live-grid-${idx}`} index={filteredLives.length + idx + 1} />
                            ))}
                          </>
                        )
                      })()}
                    </div>
                  </section>
                </div>

                {/* [우측 사이드바: 1 col - 🏆 실시간 크리에이터 랭킹 (홈화면과 동일한 디자인 & 연동)] */}
                <div className="lg:col-span-1 space-y-4 flex flex-col sticky top-20">
                  <div className="flex items-center justify-between min-h-[36px]">
                    <div className="flex items-center gap-2">
                      <Trophy className="h-5 w-5 text-amber-500" />
                      <h3 className="font-extrabold text-xl text-slate-900 tracking-tight">
                        실시간 랭킹
                      </h3>
                    </div>
                    <span className="text-[11px] text-muted-foreground font-semibold">
                      실시간 Top 8
                    </span>
                  </div>

                  <div className="bg-white rounded-3xl border border-slate-200/80 p-3.5 shadow-sm divide-y divide-slate-100 flex flex-col space-y-1">
                    {rankingsList.slice(0, 8).map((item) => {
                      const isGold = item.rank === 1
                      const isSilver = item.rank === 2
                      const isBronze = item.rank === 3

                      return (
                        <div
                          key={item.rank}
                          onClick={() => {
                            if (item.liveId) {
                              const target = lives.find((l) => l.id === item.liveId) || top3Lives.find((l) => l.id === item.liveId)
                              if (target) {
                                setActiveLiveModal(target)
                              } else {
                                setActiveLiveModal({
                                  id: item.liveId,
                                  title: `🔴 ${item.nickname}의 실시간 라이브 방송`,
                                  category: '일상/토크',
                                  hostNickname: item.nickname,
                                  hostAvatar: item.avatar,
                                  viewerCount: 450,
                                  coverUrl: item.avatar,
                                  hasCommerce: true,
                                })
                              }
                            }
                          }}
                          className="flex items-center justify-between py-2.5 px-2 hover:bg-slate-50 rounded-2xl transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {/* Rank Medal / Number */}
                            <div className="w-5 flex items-center justify-center shrink-0">
                              {isGold ? (
                                <div className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-100 text-amber-600 font-black text-xs shadow-xs">
                                  <Crown className="h-3 w-3 fill-amber-400 text-amber-500" />
                                </div>
                              ) : isSilver ? (
                                <div className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-200 text-slate-700 font-black text-[11px]">
                                  2
                                </div>
                              ) : isBronze ? (
                                <div className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-700/10 text-amber-800 font-black text-[11px]">
                                  3
                                </div>
                              ) : (
                                <span className="text-xs font-bold text-slate-400">
                                  {item.rank}
                                </span>
                              )}
                            </div>

                            {/* Avatar with Online/Live Indicator */}
                            <div className="relative shrink-0">
                              <img
                                src={item.avatar}
                                alt={item.nickname}
                                className={`h-9 w-9 rounded-full object-cover border ${
                                  item.isLive
                                    ? 'border-[#FF3B6B] ring-2 ring-[#FF3B6B]/30'
                                    : 'border-slate-200'
                                }`}
                              />
                              {item.isLive && (
                                <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
                                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FF3B6B] opacity-75"></span>
                                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#FF3B6B]"></span>
                                </span>
                              )}
                            </div>

                            {/* Nickname & Badge */}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-slate-900 truncate group-hover:text-[#FF3B6B] transition-colors">
                                {item.nickname}
                              </p>
                              <div className="flex items-center gap-1 mt-0.5">
                                <span className="text-[10px] text-muted-foreground font-medium truncate">
                                  {item.badgeText}
                                </span>
                                {item.isLive && (
                                  <span className="bg-rose-100 text-rose-600 text-[9px] font-bold px-1 rounded leading-tight">
                                    LIVE
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Score Text */}
                          <div className="text-right shrink-0 pl-2">
                            <span className="text-[11px] font-extrabold text-[#FF3B6B]">
                              {item.scoreText}
                            </span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: 💬 모꼬쳇 (CHAT) - 상단 광고배너 + 좌측 친구들/전체수다/대화함 + 우측 휴대폰 모바일 채팅방 & 선물 */}
          {/* ======================================================= */}
          {activeTab === 'CHAT' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              {/* 1) Chat Top Smart Premium Banner (잡다한 설명 배제, 풍성하고 세련된 비주얼 배너) */}
              <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-950 via-indigo-950 to-slate-950 p-6 sm:p-7 text-white shadow-xl border border-blue-900/50">
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-2.5 w-2.5 rounded-full bg-blue-400 animate-ping" />
                      <Badge className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-black px-2.5 py-0.5 border-none text-[11px] shadow-sm">
                        MOCCO CHAT
                      </Badge>
                      <span className="text-xs text-blue-300 font-bold">
                        이웃과 나누는 프라이빗 1:1 소통
                      </span>
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center gap-2">
                      <span>실시간 1:1 대화 & 3D 선물 페스티벌</span>
                      <span className="text-lg">🎁✨</span>
                    </h1>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <div className="bg-white/10 backdrop-blur-md px-4 py-2 rounded-2xl border border-white/20 text-right">
                      <span className="text-[10px] text-blue-200 block font-bold">내 보유 꿀떡</span>
                      <span className="text-sm sm:text-base font-black text-amber-300">
                        {myPoints.toLocaleString()} 개
                      </span>
                    </div>

                    <Button
                      onClick={() => requireAuth(() => setIsPointChargeModalOpen(true))}
                      className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-slate-950 font-black text-xs h-10 px-4 rounded-xl shadow-lg transition-all flex items-center"
                    >
                      <Coins className="h-4 w-4 mr-1.5" />
                      꿀떡 무료 충전
                    </Button>
                  </div>
                </div>

                {/* 은은한 배경 글로우 장식 */}
                <div className="absolute -top-16 -right-16 w-64 h-64 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute -bottom-16 -left-16 w-64 h-64 bg-blue-500/20 rounded-full blur-3xl pointer-events-none" />
              </div>

              {/* 2) 2-Column Integrated Layout (좌측: 앱과 동일한 친구들/전체수다/대화함 / 우측: 스마트폰 목업 채팅방) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* [좌측 영역: lg:col-span-7 xl:col-span-7] 앱과 똑같은 3대 탭 & 리스트 */}
                <div className="lg:col-span-7 xl:col-span-7 space-y-4 flex flex-col">
                  {/* 상단 3대 서브탭 버튼 ("친구들" / "전체수다" / "대화함") */}
                  <div className="flex items-center gap-1.5 bg-slate-100 p-1.5 rounded-2xl text-xs font-bold border border-slate-200/80 shadow-xs">
                    <button
                      onClick={() => setChatSubTab('FRIENDS')}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl transition-all ${
                        chatSubTab === 'FRIENDS'
                          ? 'bg-white text-blue-700 shadow-sm font-black'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Users className="h-4 w-4 text-blue-600" />
                      <span className="text-xs sm:text-sm">친구들</span>
                    </button>
                    <button
                      onClick={() => setChatSubTab('SUDA')}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl transition-all ${
                        chatSubTab === 'SUDA'
                          ? 'bg-white text-indigo-700 shadow-sm font-black'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <MessageCircle className="h-4 w-4 text-indigo-600" />
                      <span className="text-xs sm:text-sm">전체수다</span>
                    </button>
                    <button
                      onClick={() => setChatSubTab('CHATS')}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl transition-all ${
                        chatSubTab === 'CHATS'
                          ? 'bg-white text-purple-700 shadow-sm font-black'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Send className="h-4 w-4 text-purple-600" />
                      <span className="text-xs sm:text-sm">대화함</span>
                      {chatRooms.some((r) => r.unreadCount > 0) && (
                        <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
                      )}
                    </button>
                  </div>

                  {/* ------------------------------------------------------------- */}
                  {/* SUBTAB 1: 👥 친구들 (앱과 100% 동일한 필터 바 + 리스트)        */}
                  {/* ------------------------------------------------------------- */}
                  {chatSubTab === 'FRIENDS' && (
                    <div className="space-y-4">
                      {/* 앱 스타일 3대 필터 바 (지역 / 성별 / 연령) */}
                      <div className="flex flex-wrap items-center gap-2 bg-white p-3 rounded-2xl border border-slate-200/80 shadow-2xs">
                        {/* 지역 필터 */}
                        <div className="flex items-center gap-1 overflow-x-auto pb-1 text-xs flex-1 min-w-[200px]">
                          <span className="text-[11px] font-bold text-slate-500 shrink-0 mr-1 flex items-center gap-1">
                            <MapPin className="h-3 w-3 text-rose-500" />
                            지역:
                          </span>
                          {['전체', '서울', '전남', '전북', '경기', '부산', '대구', '인천', '광주', '대전', '강원', '제주'].map((reg) => (
                            <button
                              key={reg}
                              onClick={() => setFriendRegionFilter(reg)}
                              className={`px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 transition-colors ${
                                friendRegionFilter === reg
                                  ? 'bg-blue-600 text-white shadow-2xs font-bold'
                                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/60'
                              }`}
                            >
                              {reg}
                            </button>
                          ))}
                        </div>

                        {/* 성별 필터 */}
                        <div className="flex items-center gap-1 shrink-0 text-xs pl-2 border-l border-slate-200">
                          {['전체', '여성', '남성'].map((gender) => (
                            <button
                              key={gender}
                              onClick={() => setFriendGenderFilter(gender)}
                              className={`px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 transition-colors ${
                                friendGenderFilter === gender
                                  ? 'bg-indigo-600 text-white font-bold shadow-2xs'
                                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/60'
                              }`}
                            >
                              {gender}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* 친구 카드 목록 (앱과 100% 동일한 Row Card) */}
                      <div className="space-y-2.5 max-h-[620px] overflow-y-auto pr-1">
                        {friends
                          .filter((f) => (friendRegionFilter === '전체' ? true : f.region.includes(friendRegionFilter)))
                          .filter((f) => (friendGenderFilter === '전체' ? true : (f.gender && f.gender.includes(friendGenderFilter === '여성' ? '여' : '남'))))
                          .map((friend) => (
                            <div
                              key={friend.id}
                              onClick={() => handleStartNeighborChat(friend)}
                              className="group flex items-center justify-between p-3.5 rounded-2xl bg-white border border-slate-200/80 hover:border-blue-300 hover:shadow-md transition-all cursor-pointer gap-3"
                            >
                              {/* 좌측 아바타 + 접속상태 */}
                              <div 
      onClick={(e) => {
        e.stopPropagation()
        openUserProfileModal(friend)
      }} 
      className="relative shrink-0 cursor-pointer group/favatar"
      title="프로필 보기"
    >
                                <img
                                  src={friend.avatar}
                                  alt={friend.nickname}
                                  className="h-12 w-12 rounded-full object-cover border border-slate-200 group-hover:scale-105 transition-transform"
                                />
                                {friend.isOnline && (
                                  <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-500 border-2 border-white shadow-2xs" />
                                )}
                              </div>

                              {/* 중앙 텍스트 정보 */}
                              <div className="flex-1 min-w-0 space-y-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-bold text-sm text-slate-900 truncate">
                                    {friend.nickname}
                                  </span>
                                  <span className="bg-slate-100 text-slate-700 text-[10px] font-semibold px-2 py-0.5 rounded-md">
                                    {friend.gender ? `${friend.gender} · ${friend.age}세` : `${friend.age}세`}
                                  </span>
                                  <span className="bg-blue-50 text-blue-700 text-[10px] font-semibold px-2 py-0.5 rounded-md">
                                    {friend.region}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-600 truncate">
                                  {friend.statusMessage || '반가워요! 편하게 대화 걸어주세요 ✨'}
                                </p>
                              </div>

                              {/* 우측 [대화신청] 버튼 */}
                              <div className="shrink-0">
                                <Button
                                  size="sm"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handleStartNeighborChat(friend)
                                  }}
                                  className="bg-rose-50 hover:bg-rose-100 text-[#FF3B6B] border border-rose-200 font-bold text-xs h-8 px-3 rounded-xl shadow-2xs flex items-center gap-1"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" />
                                  <span>대화신청</span>
                                </Button>
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                  {/* ------------------------------------------------------------- */}
                  {/* SUBTAB 2: 💬 전체수다 (앱과 100% 동일한 수다 타임라인)          */}
                  {/* ------------------------------------------------------------- */}
                  {chatSubTab === 'SUDA' && (
                    <div className="space-y-4">
                      {/* 1) 1:1 수다방 개설 바 (불필요한 장황한 문구 제거, 입장 비용 직접 입력 인풋, 깔끔한 모꼬 테마 색상) */}
                      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs space-y-3">
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          {/* 방 제목 입력 인풋 */}
                          <div className="relative flex-1">
                            <input
                              type="text"
                              value={sudaInputText}
                              onChange={(e) => setSudaInputText(e.target.value)}
                              placeholder="1:1 수다방 제목을 입력하세요 (예: 강남역에서 맥주 한잔 마실 분 🍺)"
                              className="w-full bg-slate-50 hover:bg-slate-100/80 focus:bg-white text-slate-900 placeholder:text-slate-400 rounded-xl px-3.5 py-2.5 text-xs font-medium border border-slate-200 focus:border-[#FF3B6B] focus:ring-1 focus:ring-rose-200 focus:outline-none transition"
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleCreateSudaRoom()
                              }}
                            />
                          </div>
                          
                          {/* 입장 비용 직접 입력 필드 */}
                          <div className="flex items-center gap-2 shrink-0">
                            <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
                              <span className="text-[11px] font-bold text-slate-500 shrink-0">입장료</span>
                              <input
                                type="number"
                                min="0"
                                step="100"
                                value={newRoomEntryFee === 0 ? '' : newRoomEntryFee}
                                onChange={(e) => {
                                  const val = e.target.value
                                  setNewRoomEntryFee(val === '' ? 0 : Math.max(0, parseInt(val, 10) || 0))
                                }}
                                placeholder="0 (무료)"
                                className="w-16 sm:w-20 bg-white text-right font-black text-xs px-2 py-1 rounded-lg border border-slate-200 focus:border-[#FF3B6B] focus:outline-none"
                              />
                              <span className="text-[11px] font-black text-[#FF3B6B] shrink-0">꿀떡</span>
                            </div>

                            <Button
                              onClick={handleCreateSudaRoom}
                              className="bg-[#FF3B6B] hover:bg-[#E02958] text-white font-black text-xs h-9 px-4 rounded-xl shadow-xs shrink-0 flex items-center gap-1"
                            >
                              <PlusCircle className="w-3.5 h-3.5" />
                              <span>방 만들기</span>
                            </Button>
                          </div>
                        </div>

                        {/* 빠른 단가 선택 & 안내 */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 text-[11px]">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-400">단가 퀵선택:</span>
                            {[
                              { label: '무료', value: 0 },
                              { label: '300 꿀떡', value: 300 },
                              { label: '500 꿀떡', value: 500 },
                              { label: '1,000 꿀떡', value: 1000 },
                            ].map((chip) => (
                              <button
                                key={chip.value}
                                onClick={() => setNewRoomEntryFee(chip.value)}
                                className={`px-2 py-0.5 rounded-lg font-bold transition text-[11px] ${
                                  newRoomEntryFee === chip.value
                                    ? 'bg-rose-50 text-[#FF3B6B] border border-rose-200'
                                    : 'bg-slate-100 hover:bg-slate-200/80 text-slate-600'
                                }`}
                              >
                                {chip.label}
                              </button>
                            ))}
                          </div>

                          <div className="flex items-center gap-1 text-slate-400">
                            <span>* 0원 입력 시 누구나 무료로 대화방에 입장합니다</span>
                          </div>
                        </div>
                      </div>

                      {/* 2) 테마 필터 바 (술한잔, 카페, 산책, 일상) */}
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
                        <span className="text-[11px] font-bold text-slate-400 mr-1 shrink-0">테마:</span>
                        {['전체', '술 한잔/맛집', '카페/디저트', '산책/운동', '일상수다'].map((cat) => (
                          <button
                            key={cat}
                            onClick={() => setSudaCategoryFilter(cat)}
                            className={`px-3 py-1.5 rounded-xl font-bold text-xs shrink-0 transition-colors ${
                              sudaCategoryFilter === cat
                                ? 'bg-[#FF3B6B] text-white shadow-2xs'
                                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200/80'
                            }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>

                      {/* 3) 1:1 수다 대기방 카드 리스트 (공감/댓글 완전 제거, 입장단가 & 입장하기 중심) */}
                      <div className="space-y-3 max-h-[580px] overflow-y-auto pr-1">
                        {sudaPosts
                          .filter((p) => (sudaCategoryFilter === '전체' ? true : p.category === sudaCategoryFilter))
                          .sort((a, b) => {
                            const isMineA = (user?.nickname && a.nickname === user.nickname) ? 1 : 0
                            const isMineB = (user?.nickname && b.nickname === user.nickname) ? 1 : 0
                            if (isMineA !== isMineB) return isMineB - isMineA // 내가 개설한 방 무조건 1등 최상단 고정!
                            if (a.time === '방금 전' && b.time !== '방금 전') return -1
                            if (b.time === '방금 전' && a.time !== '방금 전') return 1
                            return 0
                          })
                          .map((room) => (
                            <div
                              key={room.id}
                              className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs hover:border-rose-200 hover:shadow-md transition-all space-y-3"
                            >
                              {/* 상단: 방장 프로필 & 우측 [1:1 수다방 입장] 버튼 */}
                              <div className="flex items-center justify-between gap-3">
                                {/* 방장 정보 (클릭 시 무조건 프로필 팝업 오픈!) */}
                                <div
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    openUserProfileModal({
                                      id: room.id,
                                      nickname: room.nickname,
                                      avatar: room.avatar,
                                      region: room.region,
                                      headline: room.title || room.content,
                                      mannerTemp: 36.5,
                                    })
                                  }}
                                  className="flex items-center gap-3 cursor-pointer group/roomauthor min-w-0"
                                  title="프로필 확인하기"
                                >
                                  <div className="relative shrink-0">
                                    <img
                                      src={room.avatar}
                                      alt="avatar"
                                      className="h-11 w-11 rounded-full object-cover border-2 border-slate-100 group-hover/roomauthor:ring-2 group-hover/roomauthor:ring-rose-300 transition"
                                    />
                                    <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 border border-white" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="font-extrabold text-sm text-slate-900 group-hover/roomauthor:text-indigo-600 transition truncate">
                                        {room.nickname}
                                      </span>
                                      <Badge className="bg-rose-50 text-[#FF3B6B] text-[10px] font-bold border border-rose-200 py-0">
                                        {room.category || '1:1 수다'}
                                      </Badge>
                                    </div>
                                    <p className="text-[11px] text-slate-400 mt-0.5">
                                      {room.region} · {room.time}
                                    </p>
                                  </div>
                                </div>

                                {/* 우측 입장 단가 & 입장하기 버튼 */}
                                <div className="flex items-center gap-2 shrink-0">
                                  {/* 입장 포인트 뱃지 */}
                                  <span className={`text-xs font-black px-2.5 py-1 rounded-xl shrink-0 ${
                                    room.entryFee && room.entryFee > 0
                                      ? 'bg-amber-50 text-amber-900 border border-amber-200 shadow-2xs'
                                      : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  }`}>
                                    {room.entryFee && room.entryFee > 0 ? `💰 ${room.entryFee} 꿀떡` : '✨ 무료'}
                                  </span>

                                  {/* 1:1 수다 입장 버튼 또는 내 개설방인 경우 삭제 버튼 */}
                                  {Boolean(user?.nickname && (room.nickname === user.nickname || (user?.id && (room as any).authorId === user.id))) ? (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => handleDeleteSudaRoom(room.id)}
                                      className="border-rose-200 text-[#FF3B6B] hover:bg-rose-50 font-extrabold text-xs h-8 px-3 rounded-xl shadow-2xs flex items-center gap-1"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                      <span>삭제</span>
                                    </Button>
                                  ) : (
                                    <Button
                                      size="sm"
                                      onClick={() => handleEnterSudaRoom(room)}
                                      className="bg-[#FF3B6B] hover:bg-[#E02958] text-white font-extrabold text-xs h-8 px-3 rounded-xl shadow-xs"
                                    >
                                      <MessageCircle className="h-3.5 w-3.5 mr-1" />
                                      <span>입장하기</span>
                                    </Button>
                                  )}
                                </div>
                              </div>

                              {/* 방 제목 (중복 없이 단일 제목만 깔끔하게 표출) */}
                              <div className="bg-slate-50/80 p-3 rounded-xl border border-slate-100">
                                <h4 className="font-black text-sm text-slate-900 leading-snug">
                                  {room.title || room.content}
                                </h4>
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                  {/* ------------------------------------------------------------- */}
                  {/* SUBTAB 3: 📩 대화함 (앱과 100% 동일한 수다톡/거래톡 대화방 목록) */}
                  {/* ------------------------------------------------------------- */}
                  {chatSubTab === 'CHATS' && (
                    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col h-[620px]">
                      {/* 상단 서브 세그먼트: 수다 톡 vs 거래 톡 */}
                      <div className="p-3.5 border-b bg-slate-50/60 flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-xs font-bold">
                          <button
                            onClick={() => setChatBoxFilter('ALL')}
                            className={`px-3 py-1.5 rounded-xl transition-all ${
                              chatBoxFilter === 'ALL'
                                ? 'bg-slate-900 text-white shadow-xs'
                                : 'bg-white border text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            전체 대화 ({chatRooms.length})
                          </button>
                          <button
                            onClick={() => setChatBoxFilter('SUDA')}
                            className={`px-3 py-1.5 rounded-xl transition-all ${
                              chatBoxFilter === 'SUDA'
                                ? 'bg-blue-600 text-white shadow-xs'
                                : 'bg-white border text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            수다 톡
                          </button>
                          <button
                            onClick={() => setChatBoxFilter('MARKET')}
                            className={`px-3 py-1.5 rounded-xl transition-all ${
                              chatBoxFilter === 'MARKET'
                                ? 'bg-orange-600 text-white shadow-xs'
                                : 'bg-white border text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            거래 톡
                          </button>
                        </div>
                        <span className="text-[11px] text-muted-foreground font-semibold">
                          우측 폰에서 실시간 대화
                        </span>
                      </div>

                      {/* 대화방 리스트 */}
                      <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
                        {chatRooms
                          .filter((r) => (chatBoxFilter === 'ALL' ? true : r.type === chatBoxFilter))
                          .map((room) => {
                            const isActive = activeChatRoom?.id === room.id
                            return (
                              <div
                                key={room.id}
                                onClick={() => {
                                  setActiveChatRoom({ ...room, unreadCount: 0 });
                                  setChatRooms((prev) => prev.map((r) => r.id === room.id ? { ...r, unreadCount: 0 } : r));
                                  if (socketRef.current) {
                                    socketRef.current.emit('chat:join', { chatId: room.id });
                                    socketRef.current.emit('chat:read', {
                                      chatId: room.id,
                                      readerId: user?.id,
                                      readerAccountId: user?.id,
                                    });
                                  }
                                  fetch('/api/backend/chats/' + room.id + '/read', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ userId: user?.id, readerId: user?.id }),
                                  }).catch(() => {});

                                  // 서버로부터 최신 대화 내역 즉시 동기화
                                  getChatMessages(room.id).then((serverMsgs) => {
                                    if (Array.isArray(serverMsgs) && serverMsgs.length > 0) {
                                      const mapped = serverMsgs
                                        .filter((m: any) => m && m.content)
                                        .map((m: any) => {
                                          const isAdmUser = !user?.nickname || ['super admin', 'admin', 'admin_super_user', '관리자', '슈퍼어드민'].includes(String(user.nickname).trim().toLowerCase())
                                          const myNick = isAdmUser ? '테스터02' : user?.nickname
                                          const myId = isAdmUser ? 'u-tester-02' : user?.id
                                          const isMe = Boolean(
                                            (myId && (m.senderAccountId === myId || m.senderId === myId)) ||
                                            (myNick && (m.senderName === myNick || m.senderNickname === myNick)) ||
                                            (user?.id && (m.senderAccountId === user.id || m.senderId === user.id)) ||
                                            (user?.nickname && (m.senderName === user.nickname || m.senderNickname === user.nickname))
                                          );
                                          const rawContent = m.content || m.text || '';
                                          const isMediaMsg =
                                            m.type === 'media' ||
                                            m.type === 'image' ||
                                            (typeof rawContent === 'string' &&
                                              (rawContent.includes('/media/files/') ||
                                                rawContent.startsWith('data:image/') ||
                                                /\.(jpeg|jpg|png|gif|webp)(\?.*)?$/i.test(rawContent)));
                                          return {
                                            id: m.id || 'msg-' + Math.random().toString(36).slice(2, 7),
                                            senderId: isMe ? 'me' : 'target',
                                            senderNickname: m.senderName || m.senderNickname || room.targetNickname,
                                            text: rawContent,
                                            time: m.createdAt
                                              ? new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                                              : '방금',
                                            isMe,
                                            unread: isMe ? !m.readAt : false,
                                            type: isMediaMsg ? 'media' : (m.type || 'text'),
                                            meta: m.meta || undefined,
                                            media: isMediaMsg ? { uri: rawContent } : undefined,
                                            gift: m.type === 'gift' ? {
                                              id: m.id || 'gift-' + Date.now(),
                                              name: m.giftName || '선물',
                                              amount: Number(m.giftPoints || 0),
                                              description: m.content || `${m.giftName || '선물'}을 받았습니다!`,
                                              icon: m.giftIcon || '🎁',
                                            } : undefined,
                                          };
                                        });

                                      setActiveChatRoom((prev) => {
                                        if (!prev || prev.id !== room.id) return prev;
                                        return { ...prev, messages: mapped };
                                      });
                                      setChatRooms((prev) =>
                                        prev.map((r) => (r.id === room.id ? { ...r, messages: mapped } : r))
                                      );
                                    }
                                  }).catch(() => {});
                                }}
                                className={`p-3.5 flex items-start gap-3.5 transition-all cursor-pointer ${
                                  isActive
                                    ? 'bg-blue-50/80 border-l-4 border-blue-600 shadow-2xs'
                                    : 'hover:bg-slate-50'
                                }`}
                              >
                                <div 
      onClick={(e) => {
        e.stopPropagation()
        openUserProfileModal({
          id: room.id,
          nickname: room.targetNickname,
          avatar: room.targetAvatar,
          region: '서울 강남구 역삼동',
          headline: room.lastMessage || '모꼬 1:1 대화 상대입니다 ✨',
        })
      }}
      className="relative shrink-0 cursor-pointer group/roomavatar"
      title="프로필 보기"
    >
      <img
        src={room.targetAvatar}
        alt={room.targetNickname}
        className="h-11 w-11 rounded-full object-cover border border-slate-200 group-hover/roomavatar:ring-2 group-hover/roomavatar:ring-blue-400 transition"
      />
                                  <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-500 border-2 border-white" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between mb-0.5">
                                    <span className="font-bold text-xs sm:text-sm text-slate-900 truncate">
                                      {(() => {
                                        if (room.targetNickname && room.targetNickname !== '대화 상대') return room.targetNickname;
                                        const welcome = room.messages?.find((m) => m.text?.includes('님과의 1:1 대화방'));
                                        if (welcome) {
                                          const match = welcome.text.match(/🎉?\s*(.*?)님과의/);
                                          if (match && match[1]) return match[1].trim();
                                        }
                                        const otherMsg = room.messages?.find((m) => !m.isMe && m.senderNickname && m.senderNickname !== '대화 상대');
                                        if (otherMsg?.senderNickname) return otherMsg.senderNickname;
                                        return '테스터01';
                                      })()}
                                    </span>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <span className="text-[10px] text-muted-foreground">{room.lastTime}</span>
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation()
                                          handleLeaveChatRoom(room)
                                        }}
                                        className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                                        title="대화방 나가기"
                                      >
                                        <LogOut className="h-3 w-3" />
                                      </button>
                                    </div>
                                  </div>
                                  <div className="flex items-center justify-between gap-1">
                                    <p className="text-xs text-slate-600 truncate flex-1">{room.lastMessage}</p>
                                    {room.unreadCount > 0 && (
                                      <span className="ml-1 inline-flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-[#FF3B6B] text-[10px] font-extrabold text-white shrink-0 shadow-2xs">
                                        {room.unreadCount}
                                      </span>
                                    )}
                                  </div>
                                  {room.productInfo && (
                                    <div className="flex items-center gap-1.5 mt-1.5 p-1 px-1.5 bg-orange-50/80 rounded-lg border border-orange-200/60 text-[10px] text-slate-700">
                                      <span className="font-bold text-orange-600 shrink-0">📌 거래물품:</span>
                                      <span className="truncate">{room.productInfo.title}</span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            )
                          })}
                      </div>
                    </div>
                  )}
                </div>

                {/* [우측 영역: lg:col-span-5 xl:col-span-5] 📱 휴대폰 모양 디바이스 & 모꼬 앱 채팅방 (슬림 베젤 & 100% 동일 테마) */}
                <div className="lg:col-span-5 xl:col-span-5 flex flex-col items-center sticky top-20">
                  {/* 스마트폰 목업 프레임 (슬림 베젤 & 미니 물방울 노치 & 물리 버튼) */}
                  <div className="relative w-full max-w-[370px] h-[730px] rounded-[44px] bg-slate-950 p-[5px] shadow-2xl ring-1 ring-slate-900 border-[3.5px] border-slate-900 flex flex-col overflow-hidden">
                    {/* 좌측 볼륨 물리 버튼 디테일 */}
                    <span className="absolute -left-[5px] top-28 w-[3.5px] h-9 bg-slate-800 rounded-l-sm" />
                    <span className="absolute -left-[5px] top-40 w-[3.5px] h-9 bg-slate-800 rounded-l-sm" />
                    {/* 우측 전원 물리 버튼 디테일 */}
                    <span className="absolute -right-[5px] top-32 w-[3.5px] h-12 bg-slate-800 rounded-r-sm" />

                    {/* 상단 미니 물방울 카메라 노치 */}
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-4 h-3 bg-slate-950 rounded-b-full flex items-center justify-center z-40">
                      <span className="h-2 w-2 rounded-full bg-slate-900 border border-slate-800" />
                    </div>

                    {/* 스마트폰 내부 풀스크린 (배경색: 모바일 앱과 100% 동일한 부드러운 스카이블루 #B2C7D9) */}
                    <div className="rounded-[36px] bg-[#B2C7D9] flex-1 flex flex-col overflow-hidden relative">
                      {/* (A) 상단 모바일 상태바 */}
                      <div className="h-7 bg-[#B2C7D9] text-slate-800 px-6 pt-1 flex items-center justify-between text-[11px] font-bold shrink-0 z-30">
                        <span>16:44</span>
                        <div className="flex items-center gap-1.5 text-slate-700">
                          <span className="text-[9px]">5G</span>
                          <Wifi className="h-3 w-3" />
                          <Battery className="h-3.5 w-3.5" />
                        </div>
                      </div>

                      {/* (B) 앱 채팅방 헤더 (뒤로가기, 닉네임, 즐겨찾기 별, 세줄 메뉴 - 통화 버튼 제거됨) */}
                      {activeChatRoom ? (
                        <>
                          <div className="p-2.5 px-3 bg-[#B2C7D9] border-b border-slate-300/60 flex items-center justify-between shrink-0">
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <button
                                onClick={() => {
                                  setActiveChatRoom(null)
                                  setChatSubTab('CHATS')
                                }}
                                className="h-7 w-7 rounded-full flex items-center justify-center hover:bg-slate-300/40 text-slate-800 transition"
                                title="대화 목록으로 돌아가기"
                              >
                                <ArrowLeft className="h-5 w-5" />
                              </button>
                              <div className="min-w-0 flex-1 cursor-pointer" onClick={() => openUserProfileModal({
                                id: activeChatRoom.id,
                                nickname: activeChatRoom.targetNickname,
                                avatar: activeChatRoom.targetAvatar,
                                region: '서울 강남구 역삼동',
                                headline: activeChatRoom.lastMessage || '모꼬 1:1 대화 상대입니다 ✨',
                              })}>
                                <h4 className="font-black text-sm text-slate-900 truncate">
                                  {(() => {
                                    if (activeChatRoom.targetNickname && activeChatRoom.targetNickname !== '대화 상대') return activeChatRoom.targetNickname;
                                    const welcome = activeChatRoom.messages?.find((m) => m.text?.includes('님과의 1:1 대화방'));
                                    if (welcome) {
                                      const match = welcome.text.match(/🎉?\s*(.*?)님과의/);
                                      if (match && match[1]) return match[1].trim();
                                    }
                                    const otherMsg = activeChatRoom.messages?.find((m) => !m.isMe && m.senderNickname && m.senderNickname !== '대화 상대');
                                    if (otherMsg?.senderNickname) return otherMsg.senderNickname;
                                    return '테스터01';
                                  })()}
                                </h4>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 text-slate-700 shrink-0">
                              <button
                                onClick={() =>
                                  toast({
                                    title: '⭐ 즐겨찾기 등록',
                                    description: `${activeChatRoom.targetNickname}님이 대화 즐겨찾기에 등록되었습니다.`,
                                  })
                                }
                                className="h-7 w-7 rounded-full flex items-center justify-center hover:bg-slate-300/40 text-slate-700 transition"
                                title="즐겨찾기"
                              >
                                <Star className="h-4.5 w-4.5" />
                              </button>

                              <div className="relative">
                                <button
                                  onClick={() => setIsChatMenuOpen((prev) => !prev)}
                                  className="h-7 w-7 rounded-full flex items-center justify-center hover:bg-slate-300/40 text-slate-800 transition"
                                  title="대화방 메뉴"
                                >
                                  <Menu className="h-5 w-5" />
                                </button>

                                {isChatMenuOpen && (
                                  <div className="absolute top-8 right-0 z-50 w-36 bg-white rounded-2xl shadow-xl border border-slate-200/80 p-1.5 space-y-1 animate-in fade-in zoom-in-95 duration-150">
                                    <button
                                      onClick={() => {
                                        setIsChatMenuOpen(false)
                                        setReportReasonText('')
                                        setIsReportModalOpen(true)
                                      }}
                                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 rounded-xl transition text-left"
                                    >
                                      <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />
                                      <span>신고하기</span>
                                    </button>
                                    <button
                                      onClick={() => {
                                        setIsChatMenuOpen(false)
                                        if (confirm(`${activeChatRoom.targetNickname}님을 차단하시겠습니까? 차단 시 더 이상 대화 및 게시글이 표시되지 않습니다.`)) {
                                          const targetNick = activeChatRoom.targetNickname
                                          setBlockedUsers((prev) => Array.from(new Set([...prev, targetNick])))
                                          try {
                                            localStorage.setItem('mocco_blocked_users', JSON.stringify(Array.from(new Set([...blockedUsers, targetNick]))))
                                          } catch (e) {}
                                          api.post('/community/block', {
                                            blockedUserId: activeChatRoom.targetUserId || targetNick,
                                            targetAccountId: targetNick,
                                            nickname: targetNick,
                                          }).catch(() => {})
                                          toast({
                                            title: '🚫 사용자 차단 완료',
                                            description: `${targetNick}님이 차단되었습니다. 마이모꼬 차단 관리에서 확인 및 해제하실 수 있습니다.`,
                                          })
                                          handleLeaveChatRoom(activeChatRoom)
                                        }
                                      }}
                                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 rounded-xl transition text-left"
                                    >
                                      <Ban className="h-3.5 w-3.5 text-slate-500" />
                                      <span>차단하기</span>
                                    </button>
                                    <div className="border-t border-slate-100 my-1" />
                                    <button
                                      onClick={() => handleLeaveChatRoom(activeChatRoom)}
                                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-xl transition text-left"
                                    >
                                      <LogOut className="h-3.5 w-3.5 text-rose-600" />
                                      <span>대화방 나가기</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* 거래 물품 상단 바 (MARKET 톡인 경우) */}
                          {(activeChatRoom.type === 'MARKET' || Boolean(activeChatRoom.productInfo)) && (
                            <div className="flex items-center justify-between p-2.5 bg-white/95 backdrop-blur-xs border-b border-slate-200 text-xs shrink-0 gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                {activeChatRoom.productInfo?.image && (
                                  <img
                                    src={activeChatRoom.productInfo.image}
                                    alt="prod"
                                    className="h-9 w-9 rounded-lg object-cover shrink-0 border border-slate-200"
                                  />
                                )}
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-bold shrink-0 ${getTradeStatusBadge(webTradeStatus).className}`}
                                    >
                                      {getTradeStatusBadge(webTradeStatus).label}
                                    </span>
                                    <span className="font-bold text-[11px] text-slate-900 line-clamp-1">
                                      {activeChatRoom.productInfo?.title || activeChatRoom.targetNickname || '중고거래 상품'}
                                    </span>
                                  </div>
                                  <span className="font-black text-[11px] text-[#FF3B6B] block">
                                    {(activeChatRoom.productInfo?.price || 0).toLocaleString()}원
                                  </span>
                                </div>
                              </div>
                              {webTradeRole === 'SELLER' ? (
                                <Button
                                  disabled={webTradeStatus === 'SHIPPED'}
                                  onClick={() => {
                                    if (webTradeStatus === 'PAID') setIsWebShipmentOpen(true)
                                    else if (webTradeStatus === 'CONFIRMED') setIsWebReviewOpen(true)
                                    else setIsWebEscrowReqOpen(true)
                                  }}
                                  size="sm"
                                  className="h-7 text-[11px] px-2.5 rounded-lg bg-[#FF3B6B] hover:bg-[#e62e5c] text-white font-bold shrink-0 disabled:bg-slate-400"
                                >
                                  {webTradeStatus === 'PAID'
                                    ? '송장 등록'
                                    : webTradeStatus === 'SHIPPED'
                                    ? '구매확정 대기'
                                    : webTradeStatus === 'CONFIRMED'
                                    ? '구매자 후기'
                                    : '안전결제 요청'}
                                </Button>
                              ) : webTradeRole === 'BUYER' ? (
                                <Button
                                  disabled={webTradeStatus === 'ACTIVE' || webTradeStatus === 'PAID'}
                                  onClick={() => {
                                    if (webTradeStatus === 'REQUESTED') handleWebPayEscrow({})
                                    else if (webTradeStatus === 'SHIPPED') handleWebConfirmPurchase({})
                                    else if (webTradeStatus === 'CONFIRMED') setIsWebReviewOpen(true)
                                  }}
                                  size="sm"
                                  className="h-7 text-[11px] px-2.5 rounded-lg bg-[#FF3B6B] hover:bg-[#e62e5c] text-white font-bold shrink-0 disabled:bg-slate-400"
                                >
                                  {webTradeStatus === 'REQUESTED'
                                    ? '에스크로 결제'
                                    : webTradeStatus === 'PAID'
                                    ? '발송 준비중'
                                    : webTradeStatus === 'SHIPPED'
                                    ? '구매확정'
                                    : webTradeStatus === 'CONFIRMED'
                                    ? '판매자 후기'
                                    : '결제 대기'}
                                </Button>
                              ) : (
                                <span className="text-[11px] font-bold text-slate-500 px-2">안전결제</span>
                              )}
                            </div>
                          )}

                          {(activeChatRoom.type === 'MARKET' || Boolean(activeChatRoom.productInfo)) && webBankNudge && (
                            <div className="flex items-center justify-between gap-2 bg-[#FFF1F2] border-b border-[#FECDD3] px-3 py-1.5 text-[11px] text-[#9F1239] shrink-0">
                              <span className="font-semibold">계좌이체 유도 주의! 모꼬 에스크로 안전결제로 안전하게 거래하세요.</span>
                              <button
                                type="button"
                                onClick={() => setIsWebEscrowReqOpen(true)}
                                className="font-bold text-[#FF3B6B] shrink-0 hover:underline"
                              >
                                안전결제
                              </button>
                            </div>
                          )}

                          {/* (C) 모바일 앱 100% 동일 스타일 채팅 메시지 스트림 */}
                          <div
                            ref={chatScrollRef}
                            className="flex-1 p-3 overflow-y-auto space-y-3 bg-[#B2C7D9]"
                          >
                            {/* 날짜 구분선 */}
                            <div className="flex items-center justify-center my-1.5">
                              <span className="bg-slate-400/35 text-slate-800 text-[10px] px-3 py-0.5 rounded-full font-medium">
                                2026년 10월 29일 목요일
                              </span>
                            </div>

                            {activeChatRoom.messages.map((msg, msgIdx) => (
                              <div
                                key={msg.id}
                                className={`flex flex-col ${msg.isMe ? 'items-end' : 'items-start'}`}
                              >
                                {msg.isMe ? (
                                  /* [내 메시지: 오른쪽 카카오톡 옐로우 말풍선 & 노란색 1 / 사진 첨부] */
                                  <div className="flex items-end gap-1.5 max-w-[85%] justify-end">
                                    <div className="flex flex-col items-end text-[9px] text-slate-600 shrink-0 mb-0.5">
                                      {(() => {
                                        if (!msg.unread) return null;
                                        // 카카오톡 규칙: 내 메시지 이후에 상대방의 답장이 존재하면 읽은 것으로 1 즉시 제거
                                        const hasLaterReply = activeChatRoom?.messages.slice(msgIdx + 1).some(
                                          (later) => !later.isMe
                                        );
                                        if (hasLaterReply) return null;
                                        return (
                                          <span className="text-amber-500 font-extrabold text-[10px] leading-tight">1</span>
                                        );
                                      })()}
                                      <span>{msg.time}</span>
                                    </div>
                                    {TRADE_CARD_TYPES.includes(String(msg.type || '')) ? (
                                      <WebTradeBubbleCard
                                        type={String(msg.type)}
                                        meta={msg.meta || {}}
                                        tradeStatus={webTradeStatus}
                                        tradeRole={webTradeRole}
                                        busy={webTradeBusy}
                                        onPayEscrow={handleWebPayEscrow}
                                        onOpenShipment={() => setIsWebShipmentOpen(true)}
                                        onConfirmPurchase={handleWebConfirmPurchase}
                                        onOpenReview={() => setIsWebReviewOpen(true)}
                                      />
                                    ) : msg.media?.uri ? (
                                      <div className="rounded-2xl rounded-tr-xs overflow-hidden shadow-xs border border-white/50 bg-slate-900/10 max-w-[210px]">
                                        <img
                                          src={resolveDisplayImageUrl(msg.media.uri)}
                                          alt="내 전송 사진"
                                          className="w-full h-auto max-h-48 object-cover cursor-pointer hover:opacity-95 transition"
                                          onClick={() => window.open(resolveDisplayImageUrl(msg.media?.uri), '_blank')}
                                        />
                                      </div>
                                    ) : msg.gift ? (
                                      <div className="bg-gradient-to-br from-pink-500 via-rose-500 to-amber-500 text-white rounded-2xl rounded-tr-xs p-3 shadow-md space-y-1.5 border border-pink-300">
                                        <div className="flex items-center gap-2">
                                          <span className="text-2xl">{msg.gift.icon || '🎁'}</span>
                                          <div>
                                            <span className="text-[9px] uppercase font-bold tracking-wider opacity-90 block">
                                              MOCCO 3D GIFT
                                            </span>
                                            <h5 className="font-extrabold text-xs">{msg.gift.name}</h5>
                                          </div>
                                        </div>
                                        <div className="pt-1 border-t border-white/20 flex items-center justify-between text-[10px] font-black">
                                          <span>후원 꿀떡</span>
                                          <span className="bg-white/25 px-1.5 py-0.5 rounded text-white">
                                            {msg.gift.amount.toLocaleString()} 꿀떡
                                          </span>
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="bg-[#FEE500] text-slate-900 rounded-2xl rounded-tr-xs px-3.5 py-2 text-xs shadow-xs leading-relaxed break-words font-medium">
                                        {msg.text}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  /* [상대방 메시지: 왼쪽 핑크 아바타 + 닉네임 + 흰색 말풍선 / 사진 첨부] */
                                  <div className="flex items-start gap-2 max-w-[85%]">
                                    <div 
                                      onClick={() => openUserProfileModal({
                                        id: activeChatRoom.id,
                                        nickname: activeChatRoom.targetNickname,
                                        avatar: activeChatRoom.targetAvatar,
                                        region: '서울 강남구 역삼동',
                                        headline: activeChatRoom.lastMessage || '모꼬 1:1 대화 상대입니다 ✨',
                                      })}
                                      className="h-8 w-8 rounded-full bg-[#FFD1DC] text-[#FF3B6B] font-black text-xs flex items-center justify-center shrink-0 border border-pink-200 overflow-hidden shadow-2xs cursor-pointer"
                                    >
                                      <img
                                        src={activeChatRoom.targetAvatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200'}
                                        alt={msg.senderNickname || activeChatRoom.targetNickname}
                                        className="h-full w-full object-cover"
                                      />
                                    </div>
                                    <div className="flex flex-col items-start min-w-0">
                                      <span className="text-[11px] font-bold text-slate-700 mb-0.5">
                                        {(() => {
                                          if (msg.senderNickname && msg.senderNickname !== '대화 상대' && msg.senderNickname !== 'system') return msg.senderNickname;
                                          if (activeChatRoom.targetNickname && activeChatRoom.targetNickname !== '대화 상대') return activeChatRoom.targetNickname;
                                          const welcome = activeChatRoom.messages?.find((m) => m.text?.includes('님과의 1:1 대화방'));
                                          if (welcome) {
                                            const match = welcome.text.match(/🎉?\s*(.*?)님과의/);
                                            if (match && match[1]) return match[1].trim();
                                          }
                                          return '테스터01';
                                        })()}
                                      </span>
                                      <div className="flex items-end gap-1.5">
                                        {TRADE_CARD_TYPES.includes(String(msg.type || '')) ? (
                                          <WebTradeBubbleCard
                                            type={String(msg.type)}
                                            meta={msg.meta || {}}
                                            tradeStatus={webTradeStatus}
                                            tradeRole={webTradeRole}
                                            busy={webTradeBusy}
                                            onPayEscrow={handleWebPayEscrow}
                                            onOpenShipment={() => setIsWebShipmentOpen(true)}
                                            onConfirmPurchase={handleWebConfirmPurchase}
                                            onOpenReview={() => setIsWebReviewOpen(true)}
                                          />
                                        ) : msg.media?.uri ? (
                                          <div className="rounded-2xl rounded-tl-xs overflow-hidden shadow-xs border border-white/50 bg-slate-900/10 max-w-[210px]">
                                            <img
                                              src={resolveDisplayImageUrl(msg.media.uri)}
                                              alt="상대방 전송 사진"
                                              className="w-full h-auto max-h-48 object-cover cursor-pointer hover:opacity-95 transition"
                                              onClick={() => window.open(resolveDisplayImageUrl(msg.media?.uri), '_blank')}
                                            />
                                          </div>
                                        ) : msg.gift ? (
                                          <div className="bg-white text-slate-900 rounded-2xl rounded-tl-xs p-3 shadow-md space-y-1.5 border border-amber-300">
                                            <div className="flex items-center gap-2">
                                              <span className="text-2xl">{msg.gift.icon || '🎁'}</span>
                                              <div>
                                                <span className="text-[9px] uppercase font-bold tracking-wider text-amber-600 block">
                                                  MOCCO 3D GIFT
                                                </span>
                                                <h5 className="font-extrabold text-xs">{msg.gift.name}</h5>
                                              </div>
                                            </div>
                                            <div className="pt-1 border-t border-slate-100 flex items-center justify-between text-[10px] font-black">
                                              <span>선물 꿀떡</span>
                                              <span className="bg-amber-100 px-1.5 py-0.5 rounded text-amber-800">
                                                {msg.gift.amount.toLocaleString()} 꿀떡
                                              </span>
                                            </div>
                                          </div>
                                        ) : (
                                          <div className="bg-white text-slate-900 rounded-2xl rounded-tl-xs px-3.5 py-2 text-xs shadow-xs leading-relaxed break-words">
                                            {msg.text}
                                          </div>
                                        )}
                                        <span className="text-[9px] text-slate-600 shrink-0 mb-0.5">
                                          {msg.time}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>

                          {/* 숨겨진 이미지 파일 선택 인풋 (PC: 탐색기/내폴더, 모바일웹: 앨범/카메라) */}
                          <input
                            ref={chatFileInputRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0]
                              if (!file || !activeChatRoom) return
                              setIsAttachSheetOpen(false)

                              const isAdmUser = !user?.nickname || ['super admin', 'admin', 'admin_super_user', '관리자', '슈퍼어드민'].includes(String(user.nickname).trim().toLowerCase())
                              const senderNickname = isAdmUser ? '테스터02' : (user?.nickname || '나')
                              const senderId = isAdmUser ? 'u-tester-02' : (user?.id || 'me')

                              // 1) 백엔드 /v1/media/upload 로 정식 파일 업로드 수행
                              let mediaUrl = ''
                              try {
                                const uploadRes = await uploadChatMedia(file)
                                if (uploadRes.ok && uploadRes.url) {
                                  mediaUrl = uploadRes.url
                                }
                              } catch {}

                              // 실패 시 브라우저 FileReader dataURL fallback
                              if (!mediaUrl) {
                                const readPromise = new Promise<string>((resolve) => {
                                  const reader = new FileReader()
                                  reader.onload = () => resolve(reader.result as string || '')
                                  reader.onerror = () => resolve('')
                                  reader.readAsDataURL(file)
                                })
                                mediaUrl = await readPromise
                              }
                              if (!mediaUrl) return

                              const clientMsgId = 'msg-img-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6)
                              const newMsg: ChatMessageItem = {
                                id: clientMsgId,
                                senderId: senderId,
                                senderNickname: senderNickname,
                                text: mediaUrl,
                                time: '방금',
                                isMe: true,
                                unread: true,
                                type: 'media',
                                media: { uri: mediaUrl },
                              }

                              const updatedRoom: ChatRoomItem = {
                                ...activeChatRoom,
                                lastMessage: '📷 사진을 보냈습니다',
                                lastTime: '방금',
                                messages: [...activeChatRoom.messages, newMsg],
                              }
                              setActiveChatRoom(updatedRoom)
                              setChatRooms((prev) => prev.map((r) => (r.id === updatedRoom.id ? updatedRoom : r)))

                              if (socketRef.current) {
                                socketRef.current.emit('chat:message', {
                                  chatId: activeChatRoom.id,
                                  type: 'media',
                                  content: mediaUrl,
                                  targetUserId: activeChatRoom.targetUserId || activeChatRoom.targetNickname,
                                  senderAccountId: senderId,
                                  senderName: senderNickname,
                                })
                              }

                              sendChatMessage(activeChatRoom.id, mediaUrl, {
                                type: 'media',
                                clientMessageId: clientMsgId,
                                senderAccountId: senderId,
                                senderNickname: senderNickname,
                                targetUserId: activeChatRoom.targetUserId || activeChatRoom.targetNickname,
                              }).catch((err) => console.warn('send photo fallback:', err))

                              e.target.value = ''
                            }}
                          />

                          {/* (D) 모바일 채팅 입력 툴바 (+ 버튼, 텍스트 입력창, 🎁 선물, 전송) */}
                          <div className="p-2 px-2.5 border-t border-slate-200/60 bg-white flex items-center gap-1.5 shrink-0">
                            {/* 추가 첨부 버튼 (+) -> 빠른 첨부 바텀시트 열기 */}
                            <button
                              onClick={() => setIsAttachSheetOpen((prev) => !prev)}
                              className="h-8 w-8 rounded-full flex items-center justify-center text-slate-600 hover:bg-slate-100 shrink-0 transition"
                              title="빠른 첨부 (사진, 앨범, 선물)"
                            >
                              <PlusCircle className="h-5 w-5" />
                            </button>

                            {/* 🎁 선물하기 버튼 (모바일 앱 선물 아이콘과 동일) */}
                            <button
                              onClick={() => setIsGiftPickerOpen(true)}
                              className="h-8 px-2.5 rounded-full flex items-center gap-1 bg-gradient-to-r from-pink-500 to-rose-500 text-white font-bold text-[10px] shadow-xs hover:from-pink-600 hover:to-rose-600 shrink-0 transition-transform active:scale-95"
                            >
                              <Gift className="h-3.5 w-3.5" />
                              <span>선물</span>
                            </button>

                            {/* 메시지 인풋 */}
                            <Input
                              value={chatInputText}
                              onChange={(e) => {
                                const val = e.target.value
                                setChatInputText(val)
                                if (activeChatRoom?.type === 'MARKET' || activeChatRoom?.productInfo) {
                                  setWebBankNudge(detectBankAccountText(val))
                                }
                              }}
                              placeholder="메시지 입력..."
                              className="h-8 text-xs bg-slate-100 border-none focus-visible:ring-0 rounded-full px-3"
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSendMessage()
                              }}
                            />

                            {/* 전송 버튼 */}
                            <button
                              onClick={handleSendMessage}
                              disabled={!chatInputText.trim()}
                              className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 transition-all ${
                                chatInputText.trim()
                                  ? 'bg-[#FF3B6B] text-white shadow-xs'
                                  : 'bg-slate-200 text-slate-400'
                              }`}
                            >
                              <Send className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {/* (E-1) 📷 빠른 첨부 바텀시트 (첨부 이미지 도안 일치: 카메라, 앨범, 선물하기) */}
                          {isAttachSheetOpen && (
                            <div className="absolute inset-x-0 bottom-0 top-16 bg-black/40 z-40 flex flex-col justify-end animate-in fade-in duration-150">
                              <div className="bg-white rounded-t-3xl p-4 pb-6 space-y-4 shadow-2xl border-t border-slate-200 animate-in slide-in-from-bottom duration-200">
                                <div className="flex items-center justify-between">
                                  <span className="font-extrabold text-xs text-slate-800">빠른 첨부</span>
                                  <button onClick={() => setIsAttachSheetOpen(false)} className="h-6 w-6 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400">
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                                <div className="grid grid-cols-3 gap-3 pt-1">
                                  {/* 1. 카메라 */}
                                  <div
                                    onClick={() => {
                                      setIsAttachSheetOpen(false)
                                      chatFileInputRef.current?.click()
                                    }}
                                    className="flex flex-col items-center gap-2 cursor-pointer group"
                                  >
                                    <div className="h-16 w-16 rounded-full bg-[#FFE812] flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
                                      <Camera className="h-7 w-7 text-rose-500 stroke-[1.8]" />
                                    </div>
                                    <span className="text-xs font-bold text-slate-700">카메라</span>
                                  </div>

                                  {/* 2. 앨범 (내 폴더 / 앨범 탐색기) */}
                                  <div
                                    onClick={() => {
                                      setIsAttachSheetOpen(false)
                                      chatFileInputRef.current?.click()
                                    }}
                                    className="flex flex-col items-center gap-2 cursor-pointer group"
                                  >
                                    <div className="h-16 w-16 rounded-full bg-[#FFE812] flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
                                      <ImageIcon className="h-7 w-7 text-rose-500 stroke-[1.8]" />
                                    </div>
                                    <span className="text-xs font-bold text-slate-700">앨범</span>
                                  </div>

                                  {/* 3. 선물하기 */}
                                  <div
                                    onClick={() => {
                                      setIsAttachSheetOpen(false)
                                      setIsGiftPickerOpen(true)
                                    }}
                                    className="flex flex-col items-center gap-2 cursor-pointer group"
                                  >
                                    <div className="h-16 w-16 rounded-full bg-[#FFE812] flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
                                      <Gift className="h-7 w-7 text-rose-500 stroke-[1.8]" />
                                    </div>
                                    <span className="text-xs font-bold text-slate-700">선물하기</span>
                                  </div>
                                </div>
                                {(activeChatRoom.type === 'MARKET' || Boolean(activeChatRoom.productInfo)) &&
                                  (webTradeRole === 'SELLER' ||
                                    (webTradeStatus === 'CONFIRMED' && webTradeRole === 'BUYER')) && (
                                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                                      {webTradeRole === 'SELLER' && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setIsAttachSheetOpen(false)
                                              setIsWebEscrowReqOpen(true)
                                            }}
                                            className="flex-1 rounded-xl border border-rose-200 bg-[#FFF1F2] py-2 px-2 text-[11px] font-bold text-[#FF3B6B] hover:bg-rose-100"
                                          >
                                            안전결제 요청
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setIsAttachSheetOpen(false)
                                              setIsWebShipmentOpen(true)
                                            }}
                                            className="flex-1 rounded-xl border border-blue-200 bg-blue-50 py-2 px-2 text-[11px] font-bold text-blue-700 hover:bg-blue-100"
                                          >
                                            송장 등록
                                          </button>
                                        </>
                                      )}
                                      {webTradeStatus === 'CONFIRMED' &&
                                        (webTradeRole === 'SELLER' || webTradeRole === 'BUYER') && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setIsAttachSheetOpen(false)
                                              setIsWebReviewOpen(true)
                                            }}
                                            className="flex-1 rounded-xl border border-amber-200 bg-amber-50 py-2 px-2 text-[11px] font-bold text-amber-700 hover:bg-amber-100"
                                          >
                                            {webTradeRole === 'SELLER' ? '구매자 후기' : '판매자 후기'}
                                          </button>
                                        )}
                                    </div>
                                  )}
                              </div>
                            </div>
                          )}

                          <WebEscrowRequestModal
                            open={isWebEscrowReqOpen}
                            defaultPrice={Number(activeChatRoom?.productInfo?.price || 10000)}
                            productTitle={activeChatRoom?.productInfo?.title || activeChatRoom?.targetNickname || '중고거래 상품'}
                            busy={webTradeBusy}
                            onClose={() => setIsWebEscrowReqOpen(false)}
                            onSubmit={handleWebRequestEscrow}
                          />
                          <WebShipmentRegisterModal
                            open={isWebShipmentOpen}
                            busy={webTradeBusy}
                            onClose={() => setIsWebShipmentOpen(false)}
                            onSubmit={handleWebRegisterShipment}
                          />
                          <WebTradeReviewModal
                            open={isWebReviewOpen}
                            busy={webTradeBusy}
                            onClose={() => setIsWebReviewOpen(false)}
                            onSubmit={handleWebSubmitReview}
                          />

                          {/* (E-2) 🚨 신고하기 모달 (첨부 이미지 도안 일치) */}
                          {isReportModalOpen && (
                            <div className="absolute inset-0 z-50 bg-black/60 backdrop-blur-2xs flex items-center justify-center p-4 animate-in fade-in duration-150">
                              <div className="bg-white rounded-3xl p-5 w-full max-w-[320px] shadow-2xl space-y-3.5 border border-slate-100 animate-in zoom-in-95 duration-150">
                                <div className="space-y-1">
                                  <h4 className="font-extrabold text-base text-slate-900">신고하기</h4>
                                  <p className="text-[11px] text-slate-500 leading-relaxed">
                                    문제가 되는 내용을 자세히 작성해 주세요. 확인 후 신속히 조치하겠습니다.
                                  </p>
                                </div>

                                <textarea
                                  value={reportReasonText}
                                  onChange={(e) => setReportReasonText(e.target.value)}
                                  placeholder="신고 내용을 입력하세요"
                                  maxLength={500}
                                  className="w-full h-28 p-3 text-xs bg-white border border-slate-200 rounded-2xl resize-none focus:outline-none focus:ring-1 focus:ring-rose-400 placeholder:text-slate-400 text-slate-800"
                                />

                                <div className="flex items-center justify-end gap-2 pt-1">
                                  <button
                                    onClick={() => {
                                      setIsReportModalOpen(false)
                                      setReportReasonText('')
                                    }}
                                    className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
                                  >
                                    취소
                                  </button>
                                  <button
                                    onClick={async () => {
                                      if (!reportReasonText.trim()) {
                                        toast({
                                          title: '신고 사유 입력',
                                          description: '신고 내용을 입력해 주세요.',
                                          variant: 'destructive',
                                        })
                                        return
                                      }
                                      setIsSubmittingReport(true)
                                      try {
                                        await api.post('/chats/reports', {
                                          chatId: activeChatRoom?.id,
                                          targetNickname: activeChatRoom?.targetNickname,
                                          targetUserId: activeChatRoom?.targetUserId,
                                          reason: reportReasonText.trim(),
                                          reporterNickname: user?.nickname,
                                        })
                                        toast({
                                          title: '🚨 신고 완료',
                                          description: '신고가 정상적으로 접수되었습니다. 확인 후 신속히 조치하겠습니다.',
                                        })
                                        setIsReportModalOpen(false)
                                        setReportReasonText('')
                                      } catch (err) {
                                        toast({
                                          title: '🚨 신고 완료',
                                          description: '신고가 정상 접수되었습니다.',
                                        })
                                        setIsReportModalOpen(false)
                                        setReportReasonText('')
                                      } finally {
                                        setIsSubmittingReport(false)
                                      }
                                    }}
                                    disabled={isSubmittingReport || !reportReasonText.trim()}
                                    className="px-4 py-2 text-xs font-bold text-white bg-[#FF758F] hover:bg-[#FF5C7A] disabled:bg-rose-200 rounded-xl shadow-xs transition"
                                  >
                                    {isSubmittingReport ? '접수 중...' : '신고 보내기'}
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* (E) 🎁 폰 내부 선물 선택 바텀시트 (GiftPickerSheet) */}
                          {isGiftPickerOpen && (
                            <div className="absolute inset-x-0 bottom-0 top-16 bg-black/50 z-40 flex flex-col justify-end animate-in fade-in duration-150">
                              <div className="bg-white rounded-t-3xl p-3.5 pb-4 space-y-3 shadow-2xl border-t border-slate-200 max-h-[85%] flex flex-col animate-in slide-in-from-bottom duration-200">
                                {/* 바텀시트 헤더 */}
                                <div className="flex items-center justify-between pb-1 border-b">
                                  <div className="flex items-center gap-1.5">
                                    <Gift className="h-4 w-4 text-pink-500" />
                                    <span className="font-extrabold text-xs text-slate-900">
                                      모꼬 3D 선물상자
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                                      보유 {myPoints.toLocaleString()} 개
                                    </span>
                                    <button
                                      onClick={() => setIsGiftPickerOpen(false)}
                                      className="h-6 w-6 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>

                                {/* 카테고리 탭 */}
                                <div className="flex items-center gap-1 text-[10px] font-bold">
                                  {[
                                    { key: 'all', label: '전체' },
                                    { key: 'mocco_special', label: '3D 모꼬' },
                                    { key: 'mocco_vip', label: 'VIP 모꼬' },
                                  ].map((cat) => (
                                    <button
                                      key={cat.key}
                                      onClick={() => setActiveGiftCategory(cat.key as any)}
                                      className={`px-2.5 py-1 rounded-lg transition-colors ${
                                        activeGiftCategory === cat.key
                                          ? 'bg-pink-600 text-white'
                                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                      }`}
                                    >
                                      {cat.label}
                                    </button>
                                  ))}
                                </div>

                                {/* 선물 그리드 리스트 */}
                                <div className="grid grid-cols-2 gap-2 overflow-y-auto max-h-[260px] pr-1">
                                  {adminGifts
                                    .filter((g) => {
                                      if (activeGiftCategory === 'all') return true
                                      if (activeGiftCategory === 'mocco_special') return g.category === 'mocco_special' || g.category === 'special'
                                      if (activeGiftCategory === 'mocco_vip') return g.category === 'mocco_vip' || g.category === 'vip'
                                      return g.category === activeGiftCategory
                                    })
                                    .map((gift) => (
                                      <div
                                        key={gift.id}
                                        onClick={() => handleSendGift(gift)}
                                        className="group p-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/60 hover:bg-pink-50/60 hover:border-pink-300 transition-all cursor-pointer text-left space-y-1 flex flex-col justify-between"
                                      >
                                        <div className="flex items-center justify-between">
                                          {gift.thumbnailUrl && (gift.thumbnailUrl.startsWith('http://') || gift.thumbnailUrl.startsWith('https://')) ? (
                                            <img src={gift.thumbnailUrl} alt={gift.name} className="h-7 w-7 rounded-full object-cover group-hover:scale-110 transition-transform shadow-xs" />
                                          ) : (
                                            <span className="text-2xl group-hover:scale-110 transition-transform">{gift.icon || '🎁'}</span>
                                          )}
                                          <span className="text-[10px] font-black text-pink-600 bg-pink-100 px-1.5 py-0.2 rounded">
                                            {gift.pricePoints.toLocaleString()} 꿀떡
                                          </span>
                                        </div>
                                        <div>
                                          <h6 className="font-bold text-[11px] text-slate-900 truncate">
                                            {gift.name}
                                          </h6>
                                          <p className="text-[9px] text-slate-500 line-clamp-1">
                                            {gift.description}
                                          </p>
                                        </div>
                                        <Button
                                          size="sm"
                                          className="w-full h-5 text-[9px] bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 text-white font-bold rounded-lg mt-1"
                                        >
                                          선물하기
                                        </Button>
                                      </div>
                                    ))}
                                </div>
                              </div>
                            </div>
                          )}

                          {/* (F) ✨ 폰 내부 풀스크린 축제 선물 애니메이션 (GiftEffectOverlay) */}
                          {activeGiftEffect && (
                            <div className="absolute inset-0 z-50 bg-black/60 flex flex-col items-center justify-center p-4 text-center pointer-events-none animate-in fade-in zoom-in-75 duration-300">
                              <div className="relative">
                                <span className="text-6xl animate-bounce block">
                                  {activeGiftEffect.icon || '🎁'}
                                </span>
                                <span className="absolute -top-3 -right-3 text-3xl animate-spin">
                                  ✨
                                </span>
                                <span className="absolute -bottom-2 -left-3 text-3xl animate-ping">
                                  💖
                                </span>
                              </div>
                              <h3 className="font-black text-base text-amber-300 mt-2 drop-shadow-md">
                                {activeGiftEffect.name}
                              </h3>
                              <p className="text-xs text-white/90 mt-1 max-w-[220px] drop-shadow-sm leading-snug">
                                {activeGiftEffect.text}
                              </p>
                              <Badge className="mt-3 bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-[10px] px-3 py-1 border-none shadow-lg">
                                🎉 특별 선물 이펙트 발동 중!
                              </Badge>
                            </div>
                          )}
                        </>
                      ) : (
                        /* 대화방 미선택 상태 */
                        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-slate-400 space-y-2">
                          <MessageCircle className="h-10 w-10 text-slate-300 animate-pulse" />
                          <p className="text-xs font-bold text-slate-600">
                            좌측에서 대화할 친구나 대화방을 선택하세요
                          </p>
                          <p className="text-[10px] text-slate-400">
                            선택하면 스마트폰 안에서 실시간 1:1 채팅과 3D 선물을 보낼 수 있습니다.
                          </p>
                        </div>
                      )}

                      {/* 하단 홈 인디케이터 바 */}
                      <div className="h-4 bg-white flex items-center justify-center shrink-0">
                        <div className="w-28 h-1 bg-slate-300 rounded-full" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: 👤 마이모꼬 (MY) - 모바일 앱 기능 100% 동기화 + 웹 전용 4대 비즈니스/크리에이터 센터 */}
          {/* ======================================================= */}
          {activeTab === 'MY' && (
            <div className="space-y-6 max-w-5xl mx-auto animate-in fade-in duration-200">
              {/* [모바일 앱 100% 동일] (1) 프로필 카드 */}
              <div className="rounded-3xl bg-white p-6 border border-slate-200/80 shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="relative group cursor-pointer" onClick={() => setIsProfileEditOpen(true)}>
                      <img
                        src={user?.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500'}
                        alt="avatar"
                        className="h-16 w-16 rounded-full object-cover border-2 border-pink-300 shadow-sm"
                      />
                      <span className="absolute bottom-0 right-0 h-5 w-5 rounded-full bg-slate-900 border-2 border-white text-white flex items-center justify-center">
                        <Camera className="h-3 w-3" />
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-lg font-black text-slate-900">
                          {userNickname || user?.nickname || '모꼬이웃'}
                        </h3>
                        <Badge className="bg-pink-100 text-pink-700 border-pink-200 font-extrabold text-[10px] px-2 py-0">
                          {userAge}세 · {userGender === '여' ? '여성' : '남성'}
                        </Badge>
                        <Badge
                          className={`text-[10px] font-bold ${
                            role === 'ADMIN'
                              ? 'bg-amber-100 text-amber-800'
                              : role === 'MERCHANT'
                              ? 'bg-emerald-100 text-emerald-800'
                              : role === 'CREATOR'
                              ? 'bg-purple-100 text-purple-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {role === 'ADMIN'
                            ? '운영진 관리자'
                            : role === 'MERCHANT'
                            ? '공식 입점사'
                            : role === 'CREATOR'
                            ? '공식 크리에이터'
                            : '일반회원'}
                        </Badge>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1 font-semibold text-slate-700">
                          <MapPin className="h-3 w-3 text-rose-500" />
                          {currentLocation}
                        </span>
                        <span>·</span>
                        <span className="text-rose-600 font-bold">매너온도 36.5℃</span>
                        <span>·</span>
                        <button
                          type="button"
                          onClick={() => {
                            setFollowsActiveTab('followers')
                            setIsFollowsModalOpen(true)
                          }}
                          className="font-bold text-slate-700 hover:text-rose-600 transition flex items-center gap-1 px-2 py-0.5 rounded-lg hover:bg-rose-50 border border-transparent hover:border-rose-200 cursor-pointer"
                        >
                          팔로워 <strong className="text-slate-900 font-black">{followersList.length}</strong>
                        </button>
                        <span>·</span>
                        <button
                          type="button"
                          onClick={() => {
                            setFollowsActiveTab('following')
                            setIsFollowsModalOpen(true)
                          }}
                          className="font-bold text-slate-700 hover:text-rose-600 transition flex items-center gap-1 px-2 py-0.5 rounded-lg hover:bg-rose-50 border border-transparent hover:border-rose-200 cursor-pointer"
                        >
                          팔로잉 <strong className="text-slate-900 font-black">{followingList.length}</strong>
                        </button>
                      </div>

                      <p className="text-xs text-slate-600 italic">
                        &quot;{userHeadline}&quot;
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {(role === 'ADMIN' || role === 'MERCHANT' || role === 'CREATOR') && (
                      <Button
                        asChild
                        size="sm"
                        className="text-xs h-9 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold"
                      >
                        <Link
                          href={
                            role === 'ADMIN'
                              ? '/dashboard'
                              : role === 'MERCHANT'
                                ? '/seller'
                                : '/streamer'
                          }
                        >
                          관리 콘솔
                        </Link>
                      </Button>
                    )}

                    <Button
                      onClick={() => setIsProfileEditOpen(true)}
                      variant="outline"
                      size="sm"
                      className="text-xs h-9 px-3.5 rounded-xl border-slate-300 font-bold"
                    >
                      프로필 수정
                    </Button>

                    {!isAuthenticated ? (
                      <Button
                        onClick={() => openLoginModal()}
                        className="bg-gradient-to-r from-pink-500 to-rose-600 text-white font-bold text-xs rounded-xl h-9 px-4"
                      >
                        <LogIn className="h-4 w-4 mr-1.5" />
                        로그인 / 가입
                      </Button>
                    ) : (
                      <Button
                        onClick={logout}
                        variant="ghost"
                        size="sm"
                        className="text-xs text-slate-500 hover:text-rose-600 h-9 rounded-xl"
                      >
                        <LogOut className="h-4 w-4 mr-1" />
                        로그아웃
                      </Button>
                    )}
                  </div>
                </div>

                {/* [모바일 앱 100% 동일] (2) 지갑 대시보드 (모꼬 포인트 & 판매 정산금) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                  {/* 🪙 모꼬 포인트 지갑 */}
                  <div className="bg-pink-50/70 p-4 rounded-2xl border border-pink-100 space-y-2 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="text-base">🪙</span>
                        <span className="text-xs font-black text-pink-900">모꼬 꿀떡</span>
                        <Badge className="bg-pink-200/60 text-pink-800 text-[9px] px-1.5 py-0 font-bold">
                          소통·후원
                        </Badge>
                      </div>
                      <Button
                        onClick={() => requireAuth(() => setIsPointChargeModalOpen(true))}
                        size="sm"
                        className="bg-pink-600 hover:bg-pink-700 text-white font-extrabold text-[11px] h-7 px-3 rounded-lg shadow-xs"
                      >
                        + 충전하기
                      </Button>
                    </div>

                    <div>
                      <div className="flex items-baseline gap-1">
                        <span className="text-2xl font-black text-pink-950">
                          {myPoints.toLocaleString()}
                        </span>
                        <span className="text-sm font-bold text-pink-800">개</span>
                      </div>
                      <p className="text-[10px] text-pink-700 mt-0.5">
                        라이브 방송 후원, 1:1 대화 및 3D 모꼬 선물 교환 시 사용
                      </p>
                    </div>

                    <div className="pt-1 border-t border-pink-200/60 flex items-center justify-end">
                      <button
                        onClick={() => setIsWithdrawOpen(true)}
                        className="text-[11px] font-bold text-pink-700 hover:underline flex items-center"
                      >
                        스트리머 꿀떡 환전 신청 ›
                      </button>
                    </div>
                  </div>

                  {/* 💵 판매 정산금 지갑 */}
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="text-base">💵</span>
                        <span className="text-xs font-black text-slate-800">모꼬 머니 (KRW)</span>
                        <Badge className="bg-slate-200 text-slate-700 text-[9px] px-1.5 py-0 font-bold">
                          안전정산
                        </Badge>
                      </div>
                      <Button
                        onClick={() => setIsWithdrawOpen(true)}
                        size="sm"
                        variant="outline"
                        className="border-slate-300 text-slate-700 hover:bg-slate-100 font-extrabold text-[11px] h-7 px-3 rounded-lg"
                      >
                        정산 / 출금
                      </Button>
                    </div>

                    <div>
                      <div className="flex items-baseline gap-1">
                        <span className="text-2xl font-black text-slate-900">
                          {sellerRevenue.toLocaleString()}
                        </span>
                        <span className="text-sm font-bold text-slate-600">원</span>
                      </div>
                      <p className="text-[10px] text-muted-foreground mt-0.5">
                        중고거래 판매 대금, 쇼핑 적립금, 제휴 정산금 통합 (1원 = 현금 1원)
                      </p>
                    </div>

                    <div className="pt-1 border-t border-slate-200 flex items-center justify-end">
                      <button
                        onClick={() => setIsWithdrawOpen(true)}
                        className="text-[11px] font-bold text-slate-600 hover:underline flex items-center"
                      >
                        내 은행 계좌 출금 신청 ›
                      </button>
                    </div>
                  </div>
                </div>

                {/* 무료 꿀떡 충전소(출석·친구초대) & 기프티콘 교환소 바로가기 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Link
                    href="/web/rewards"
                    className="rounded-2xl border border-pink-200 bg-[#FFF0F5]/70 p-4 hover:border-[#FF3B6B] transition-all flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-white border border-pink-200 flex items-center justify-center shrink-0">
                        <Sparkles className="h-5 w-5 text-[#FF3B6B]" />
                      </div>
                      <div>
                        <div className="text-sm font-extrabold text-slate-900">무료 꿀떡 충전소 (출석·친구초대)</div>
                        <div className="text-xs text-slate-600 mt-0.5">출석체크, 친구초대, 미션으로 무료 꿀떡 적립</div>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[#FF3B6B] shrink-0" />
                  </Link>

                  <Link
                    href="/web/giftishow"
                    className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 hover:border-amber-400 transition-all flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-white border border-amber-200 flex items-center justify-center shrink-0">
                        <Gift className="h-5 w-5 text-amber-600" />
                      </div>
                      <div>
                        <div className="text-sm font-extrabold text-slate-900">기프티콘 교환소</div>
                        <div className="text-xs text-slate-600 mt-0.5">무료 꿀떡 전용 모바일 쿠폰 즉시 교환</div>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-amber-600 shrink-0" />
                  </Link>
                </div>

                {/* 모꼬 진행 중 이벤트 허브 배너 (마켓 & 중고거래 관리 위) */}
                <Link
                  href="/web/events"
                  className="rounded-2xl border border-slate-200 bg-white px-4 py-3 hover:border-[#FF3B6B]/60 transition-all flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#FFF0F5] flex items-center justify-center shrink-0">
                      <Gift className="h-4 w-4 text-[#FF3B6B]" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-900">모꼬 진행 중 이벤트</span>
                        {activeHomeEvents.length > 0 && (
                          <span className="inline-flex items-center rounded-full border border-pink-200 bg-[#FFF0F5] px-2 py-0.5 text-[10px] font-bold text-[#FF3B6B]">
                            진행 중 {activeHomeEvents.length}건
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        룰렛 · 3인 파티 공구 · 주간 래플 혜택을 한곳에서 확인하세요.
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-[#FF3B6B] shrink-0">
                    전체 이벤트 보기
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Link>

              </div>

              {/* [모바일 앱 100% 동일] (5) 🛍️ 마켓 & 중고거래 관리 (3대 세그먼트) */}
              <div className="rounded-3xl bg-white p-6 border border-slate-200/80 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3">
                  <h4 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                    <Package className="h-4 w-4 text-orange-500" />
                    🛍️ 마켓 & 중고거래 관리
                  </h4>

                  {/* 세그먼트 탭 버튼 */}
                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-bold">
                    <button
                      onClick={() => setMyTradeTab('CART')}
                      className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                        myTradeTab === 'CART'
                          ? 'bg-white text-indigo-600 shadow-2xs font-black'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <ShoppingCart className="w-3.5 h-3.5 text-indigo-500" />
                      <span>장바구니 ({cartCount})</span>
                    </button>
                    <button
                      onClick={() => setMyTradeTab('WISHLIST')}
                      className={`px-3 py-1.5 rounded-lg transition-all ${
                        myTradeTab === 'WISHLIST'
                          ? 'bg-white text-pink-600 shadow-2xs font-black'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      관심목록 ({myWishlist.length})
                    </button>
                    <button
                      onClick={() => setMyTradeTab('SALES')}
                      className={`px-3 py-1.5 rounded-lg transition-all ${
                        myTradeTab === 'SALES'
                          ? 'bg-white text-orange-600 shadow-2xs font-black'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      판매관리 ({mySalesList.length})
                    </button>
                    <button
                      onClick={() => setMyTradeTab('ORDERS')}
                      className={`px-3 py-1.5 rounded-lg transition-all ${
                        myTradeTab === 'ORDERS'
                          ? 'bg-white text-indigo-600 shadow-2xs font-black'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      구매/예약내역 ({myOrdersList.length})
                    </button>
                  </div>
                </div>

                {/* 탭별 내용 */}
                {/* 🛒 장바구니 탭 내용 */}
                {myTradeTab === 'CART' && (
                  <div className="space-y-4">
                    {cartItems.length === 0 ? (
                      <div className="p-10 rounded-2xl border border-dashed border-slate-200 text-center space-y-3 bg-slate-50/50">
                        <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
                          <ShoppingCart className="w-6 h-6" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-700">장바구니가 비어 있습니다.</p>
                          <p className="text-xs text-slate-400 mt-0.5">마켓 및 공동구매 상품을 담아보세요!</p>
                        </div>
                        <Button
                          onClick={() => setActiveTab('MARKET')}
                          size="sm"
                          className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs h-8 px-4 rounded-xl shadow-xs"
                        >
                          마켓 상품 둘러보기
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between text-xs text-slate-500 pb-1">
                          <span>담긴 상품 총 <strong className="text-slate-900">{cartCount}</strong>개</span>
                          <span className="text-[11px] text-slate-400">배송비는 기본 3,000원이 적용됩니다.</span>
                        </div>

                        {cartItems.map((item) => (
                          <div
                            key={item.id}
                            className="p-4 rounded-2xl border border-slate-200 bg-white shadow-2xs space-y-3"
                          >
                            <div className="flex items-center justify-between">
                              <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200 text-[10px] font-bold">
                                🏬 공식 마켓 상품
                              </Badge>
                              <button
                                onClick={() => removeCartItem(item.id)}
                                className="text-slate-400 hover:text-rose-500 p-1 transition"
                                title="삭제"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="flex items-center gap-3.5">
                              <img
                                src={item.image}
                                alt={item.name}
                                className="w-16 h-16 rounded-xl object-cover border shrink-0"
                              />
                              <div className="flex-1 min-w-0">
                                <h5 className="font-extrabold text-xs sm:text-sm text-slate-900 line-clamp-2">
                                  {item.name}
                                </h5>
                                <div className="flex items-baseline gap-1 mt-1">
                                  <span className="font-black text-sm text-slate-900">
                                    {(item.price * item.quantity).toLocaleString()}원
                                  </span>
                                  <span className="text-[11px] text-slate-400">
                                    (개당 {item.price.toLocaleString()}원)
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                              <span className="text-slate-500 font-medium">수량 변경</span>
                              <div className="flex items-center border border-slate-200 rounded-lg bg-slate-50">
                                <button
                                  onClick={() => updateCartQuantity(item.id, -1)}
                                  className="p-1.5 text-slate-600 hover:bg-slate-200 rounded-l-md transition"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="px-3 font-bold text-slate-800 text-xs">
                                  {item.quantity}
                                </span>
                                <button
                                  onClick={() => updateCartQuantity(item.id, 1)}
                                  className="p-1.5 text-slate-600 hover:bg-slate-200 rounded-r-md transition"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}

                        {/* 장바구니 주문 요약 및 결제 버튼 */}
                        <div className="p-4 rounded-2xl border border-indigo-100 bg-indigo-50/50 space-y-3">
                          <div className="space-y-1.5 text-xs text-slate-600">
                            <div className="flex justify-between">
                              <span>총 상품 금액</span>
                              <span className="font-bold text-slate-900">
                                {cartItems.reduce((acc, i) => acc + i.price * i.quantity, 0).toLocaleString()}원
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>기본 배송비</span>
                              <span className="font-bold text-slate-900">3,000원</span>
                            </div>
                            <div className="flex justify-between text-sm font-black text-slate-900 pt-2 border-t border-indigo-100">
                              <span>총 결제 예정 금액</span>
                              <span className="text-indigo-600 text-base">
                                {(cartItems.reduce((acc, i) => acc + i.price * i.quantity, 0) + 3000).toLocaleString()}원
                              </span>
                            </div>
                          </div>

                          <Button
                            onClick={() => {
                              requireAuth(() => {
                                toast({
                                  title: '🛡️ 장바구니 에스크로 주문서 작성',
                                  description: `장바구니 총 ${cartCount}건의 상품에 대한 에스크로 결제창으로 이동합니다.`,
                                })
                              })
                            }}
                            className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-sm shadow-md shadow-indigo-200"
                          >
                            총 {cartCount}건 안전결제 주문하기
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {myTradeTab === 'WISHLIST' && (
                  <div className="space-y-2.5">
                    {myWishlist.length === 0 ? (
                      <div className="p-8 text-center border border-dashed rounded-2xl bg-slate-50 text-slate-400 text-xs">
                        관심목록에 담긴 상품이 없습니다. 마음에 드는 상품을 찜해보세요!
                      </div>
                    ) : (
                      myWishlist.map((item) => {
                        const isUsedItem = item.type === 'C2C_USED' || String(item.id).startsWith('c2c') || String(item.id).startsWith('used') || String(item.id).startsWith('w-1')
                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between p-3 rounded-2xl border bg-slate-50/50 hover:bg-slate-50 transition-colors"
                          >
                            <div
                              onClick={() => {
                                saveMarketPreviewCache(item)
                                router.push(isUsedItem ? '/market/used/' + item.id : '/market/' + item.id)
                              }}
                              className="flex items-center gap-3 cursor-pointer flex-1 min-w-0"
                            >
                              <img src={item.image} alt="wish" className="h-12 w-12 rounded-xl object-cover shrink-0" />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 mb-0.5">
                                  <span className="text-[10px] text-muted-foreground truncate">{item.seller}</span>
                                  <Badge className={isUsedItem ? 'bg-orange-50 text-orange-700 border-orange-200 text-[9px] font-bold px-1.5 py-0' : 'bg-indigo-50 text-indigo-700 border-indigo-200 text-[9px] font-bold px-1.5 py-0'}>
                                    {isUsedItem ? '🥕 중고거래' : '🏬 공식 마켓'}
                                  </Badge>
                                </div>
                                <h5 className="font-bold text-xs text-slate-900 line-clamp-1 hover:underline">{item.title}</h5>
                                <span className="font-black text-xs text-slate-900">{item.price.toLocaleString()}원</span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0 ml-3">
                              <Button
                                onClick={() => router.push(isUsedItem ? '/market/used/' + item.id : '/market/' + item.id)}
                                size="sm"
                                variant="outline"
                                className="text-xs h-8 px-2.5 rounded-xl border-slate-300 font-bold"
                              >
                                상세보기
                              </Button>
                              <Button
                                onClick={() => {
                                  if (isUsedItem) {
                                    router.push('/market/used/' + item.id)
                                  } else {
                                    setCheckoutTarget({
                                      title: item.title,
                                      price: item.price,
                                      shippingFee: 3000,
                                      image: item.image,
                                    })
                                    setIsCheckoutOpen(true)
                                  }
                                }}
                                size="sm"
                                className={isUsedItem ? 'bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs h-8 px-3 rounded-xl' : 'bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs h-8 px-3 rounded-xl'}
                              >
                                {isUsedItem ? '안전구매' : '바로구매'}
                              </Button>
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>
                )}

                {myTradeTab === 'SALES' && (
                  <div className="space-y-3">
                    <div className="flex justify-end">
                      <Button
                        onClick={() => requireAuth(() => router.push('/market/used/new'))}
                        size="sm"
                        className="bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs h-8 px-3 rounded-xl"
                      >
                        + 새 중고 물품 등록
                      </Button>
                    </div>
                    {mySalesList.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between p-3.5 rounded-2xl border bg-slate-50/50"
                      >
                        <div className="flex items-center gap-3">
                          <img src={item.image} alt="sale" className="h-12 w-12 rounded-xl object-cover" />
                          <div>
                            <div className="flex items-center gap-1.5 mb-1">
                              <Badge className="bg-orange-50 text-orange-700 border-orange-200 text-[9px] font-bold px-1.5 py-0">🥕 중고물품</Badge>
                            </div>
                            <h5 className="font-bold text-xs text-slate-900">{item.title}</h5>
                            <span className="font-extrabold text-xs text-slate-900">
                              {item.price.toLocaleString()}원
                            </span>
                          </div>
                        </div>
                        <Badge
                          className={`text-[10px] font-bold ${
                            item.status === 'ACTIVE'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {item.statusLabel}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}

                {myTradeTab === 'ORDERS' && (
                  <div className="space-y-4">
                    {/* 실시간 배송 단계 요약 위젯 */}
                    <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-4 flex items-center justify-around text-center shadow-2xs">
                      <div className="space-y-1">
                        <span className="text-base font-black text-slate-800">
                          {myOrdersList.filter((o: any) => o.status === 'PAID_ESCROW').length}
                        </span>
                        <span className="text-[11px] font-bold text-slate-600 block">결제완료</span>
                      </div>
                      <span className="text-slate-300 font-bold">›</span>
                      <div className="space-y-1">
                        <span className="text-base font-black text-blue-600">
                          {myOrdersList.filter((o: any) => o.status === 'SHIPPED').length}
                        </span>
                        <span className="text-[11px] font-bold text-blue-600 block">배송중</span>
                      </div>
                      <span className="text-slate-300 font-bold">›</span>
                      <div className="space-y-1">
                        <span className="text-base font-black text-emerald-600">
                          {myOrdersList.filter((o: any) => o.status === 'DELIVERED').length}
                        </span>
                        <span className="text-[11px] font-bold text-emerald-600 block">배송완료</span>
                      </div>
                      <span className="text-slate-300 font-bold">›</span>
                      <div className="space-y-1">
                        <span className="text-base font-black text-indigo-600">
                          {myOrdersList.filter((o: any) => o.status === 'COMPLETED').length}
                        </span>
                        <span className="text-[11px] font-bold text-indigo-600 block">구매확정</span>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {myOrdersList.length === 0 ? (
                        <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-400 text-xs">
                          주문 내역이 없습니다.
                        </div>
                      ) : (
                        myOrdersList.map((order: any) => (
                          <div
                            key={order.id}
                            className="p-4 rounded-2xl border border-slate-200 bg-white shadow-2xs space-y-3 hover:border-slate-300 transition"
                          >
                            {/* 헤더: 주문번호 / 상태뱃지 / 판매자 */}
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                              <div className="flex items-center gap-2">
                                <Badge
                                  className={`text-[10px] font-bold px-2 py-0.5 ${
                                    order.status === 'COMPLETED'
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : order.status === 'SHIPPED'
                                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                                      : order.status === 'DELIVERED'
                                      ? 'bg-teal-50 text-teal-700 border-teal-200'
                                      : order.status === 'DISPUTED'
                                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                                      : 'bg-amber-50 text-amber-700 border-amber-200'
                                  }`}
                                >
                                  {order.statusText}
                                </Badge>
                                <span className="font-mono text-xs text-slate-600 font-semibold flex items-center gap-1">
                                  <span>{order.orderNumber}</span>
                                  <button
                                    onClick={() => {
                                      navigator.clipboard.writeText(order.orderNumber)
                                      toast({ title: '주문번호가 복사되었습니다.' })
                                    }}
                                    className="p-0.5 text-slate-400 hover:text-slate-700"
                                    title="주문번호 복사"
                                  >
                                    <Copy className="w-3 h-3" />
                                  </button>
                                </span>
                              </div>
                              <span className="text-xs font-medium text-slate-500">
                                판매자: <strong className="text-slate-700">{order.seller}</strong>
                              </span>
                            </div>

                            {/* 바디: 이미지 + 상품명 + 옵션 + 가격 */}
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <img
                                  src={order.image}
                                  alt={order.title}
                                  className="h-14 w-14 rounded-xl object-cover border border-slate-200 shrink-0"
                                />
                                <div className="min-w-0 space-y-0.5">
                                  <h5 className="font-extrabold text-sm text-slate-900 truncate">
                                    {order.title}
                                  </h5>
                                  {order.selectedOption && (
                                    <div className="inline-block bg-slate-100 text-slate-600 text-[10px] font-semibold px-2 py-0.5 rounded-md">
                                      선택옵션: {order.selectedOption}
                                    </div>
                                  )}
                                  <div className="font-black text-sm text-slate-900">
                                    {order.price.toLocaleString()}원
                                  </div>
                                </div>
                              </div>

                              {order.courier && order.trackingNumber && (
                                <div className="text-right text-xs shrink-0 hidden sm:block">
                                  <span className="text-slate-400 block text-[11px]">{order.courier}</span>
                                  <span className="font-mono font-semibold text-slate-700">{order.trackingNumber}</span>
                                </div>
                              )}
                            </div>

                            {/* 7일 자동 구매확정 안내 배너 */}
                            {(order.status === 'SHIPPED' || order.status === 'DELIVERED') && (
                              <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl px-3 py-1.5 text-[11px] text-amber-800 flex items-center justify-between">
                                <span className="flex items-center gap-1 font-medium">
                                  <Clock className="w-3 h-3 text-amber-600" />
                                  배송완료 후 7일 경과 시 판매자에게 대금이 자동 지급됩니다.
                                </span>
                                <span className="font-bold text-amber-900 font-mono">
                                  (자동확정 D-{order.autoConfirmDays || 5})
                                </span>
                              </div>
                            )}

                            {order.status === 'DISPUTED' && (
                              <div className="bg-rose-50 border border-rose-200 rounded-xl px-3 py-1.5 text-[11px] text-rose-800 flex items-center gap-1.5 font-medium">
                                <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                <span>반품/교환 클레임 심사 중입니다. 판매자 확인 후 신속히 처리됩니다.</span>
                              </div>
                            )}

                            {/* 액션 버튼 그룹 */}
                            <div className="flex flex-wrap items-center justify-end gap-2 pt-1 border-t border-slate-100">
                              {order.trackingNumber && (
                                <Button
                                  onClick={() => setTrackingModalOrder(order)}
                                  size="sm"
                                  variant="outline"
                                  className="text-xs h-8 px-3 rounded-xl font-bold border-slate-200 text-slate-700 hover:bg-slate-100 gap-1"
                                >
                                  <Truck className="w-3.5 h-3.5 text-indigo-600" />
                                  실시간 배송조회
                                </Button>
                              )}

                              {(order.status === 'SHIPPED' || order.status === 'DELIVERED') && (
                                <>
                                  <Button
                                    onClick={() => setConfirmModalOrder(order)}
                                    size="sm"
                                    className="bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs h-8 px-3.5 rounded-xl shadow-xs gap-1"
                                  >
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                    구매확정 (+500P)
                                  </Button>
                                  <Button
                                    onClick={() => {
                                      setReturnModalOrder(order)
                                      setReturnReason('DEFECT')
                                      setReturnDetailText('')
                                    }}
                                    size="sm"
                                    variant="ghost"
                                    className="text-xs h-8 px-2.5 rounded-xl font-bold text-slate-500 hover:text-rose-600 gap-1"
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                    교환/반품 CS신청
                                  </Button>
                                </>
                              )}

                              {order.status === 'COMPLETED' && (
                                <Button
                                  onClick={() => {
                                    setReviewModalOrder(order)
                                    setReviewRating(5)
                                    setReviewComment('')
                                  }}
                                  size="sm"
                                  variant="outline"
                                  className="text-xs h-8 px-3 rounded-xl font-bold text-amber-600 border-amber-200 bg-amber-50/50 hover:bg-amber-100 gap-1"
                                >
                                  <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                                  리뷰 작성 (+500P)
                                </Button>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* [모바일 앱 100% 동일] (6) 소셜 & 크리에이터 설정 (단가 & 알림 일원화) */}
              <div className="rounded-3xl bg-white p-6 border border-slate-200/80 shadow-xs space-y-4">
                <h4 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5 border-b pb-3">
                  <Sliders className="h-4 w-4 text-purple-600" />
                  소셜 & 크리에이터 설정
                </h4>

                <div className="divide-y divide-slate-100">
                  {/* 1:1 대화 및 영상 단가설정 */}
                  <div className="py-3.5 flex items-center justify-between">
                    <div>
                      <h5 className="font-bold text-xs text-slate-900">1:1 대화 및 영상 단가설정</h5>
                      <p className="text-[11px] text-muted-foreground">
                        현재 설정: 채팅 건당 {chatRoomRate > 0 ? `${chatRoomRate} P` : '무료'} / 영상 분당 {videoCallRate.toLocaleString()} P
                      </p>
                    </div>
                    <Button
                      onClick={() => setIsRateSettingOpen(true)}
                      size="sm"
                      variant="outline"
                      className="text-xs h-8 px-3 rounded-xl font-bold"
                    >
                      단가 설정
                    </Button>
                  </div>

                  {/* 알림 수신 설정 */}
                  <div className="py-3.5 flex items-center justify-between">
                    <div>
                      <h5 className="font-bold text-xs text-slate-900">알림 수신 설정</h5>
                      <p className="text-[11px] text-muted-foreground">
                        채팅 알림({notifyChat ? 'ON' : 'OFF'}), 관심 LIVE({notifyLive ? 'ON' : 'OFF'}), 야간 알림 제한({notifyNightLimit ? 'ON' : 'OFF'})
                      </p>
                    </div>
                    <Button
                      onClick={() => setIsNotifySettingOpen(true)}
                      size="sm"
                      variant="outline"
                      className="text-xs h-8 px-3 rounded-xl font-bold"
                    >
                      알림 맞춤설정
                    </Button>
                  </div>
                </div>
              </div>

              {/* [모바일 앱 100% 동일] (7) 안심 보호 & 고객지원 (4대 메뉴) */}
              <div className="rounded-3xl bg-white p-6 border border-slate-200/80 shadow-xs space-y-4">
                <h4 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5 border-b pb-3">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  안심 보호 & 고객지원
                </h4>

                <div className="divide-y divide-slate-100">
                  {/* 내가 차단한 회원 관리 */}
                  <div className="py-3.5 flex items-center justify-between">
                    <div>
                      <h5 className="font-bold text-xs text-slate-900">내가 차단한 회원 관리</h5>
                      <p className="text-[11px] text-muted-foreground">
                        차단 회원 목록 ({blockedUsers.length}명) 및 차단 해제 설정
                      </p>
                    </div>
                    <Button
                      onClick={() => setIsBlockedUsersOpen(true)}
                      size="sm"
                      variant="outline"
                      className="text-xs h-8 px-3 rounded-xl font-bold text-rose-600 border-rose-200 hover:bg-rose-50"
                    >
                      차단 목록 관리
                    </Button>
                  </div>

                  {/* 임시 캐시 및 저장공간 정리 */}
                  <div className="py-3.5 flex items-center justify-between">
                    <div>
                      <h5 className="font-bold text-xs text-slate-900">임시 캐시 및 저장공간 정리</h5>
                      <p className="text-[11px] text-muted-foreground">현재 캐시 사용량: {cacheSize}</p>
                    </div>
                    <Button
                      onClick={() => {
                        setCacheSize('0 B')
                        toast({
                          title: '🧹 캐시 정리 완료',
                          description: '임시 저장 데이터 및 미디어 캐시가 깨끗하게 비워졌습니다.',
                        })
                      }}
                      size="sm"
                      variant="outline"
                      className="text-xs h-8 px-3 rounded-xl font-bold"
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1" />
                      캐시 정리
                    </Button>
                  </div>

                  {/* AI 안심 케어 센터 */}
                  <div className="py-3.5 flex items-center justify-between">
                    <div>
                      <h5 className="font-bold text-xs text-slate-900">AI 안심 케어 센터</h5>
                      <p className="text-[11px] text-muted-foreground">
                        실시간 비전 AI 방송 감시, 클린 텍스트 사기 필터링 및 개인정보 보호
                      </p>
                    </div>
                    <Button
                      onClick={() => setIsSafetyCenterOpen(true)}
                      size="sm"
                      variant="outline"
                      className="text-xs h-8 px-3 rounded-xl font-bold text-purple-700 border-purple-200 hover:bg-purple-50"
                    >
                      안심 케어 보기
                    </Button>
                  </div>

                  {/* 고객센터 및 1:1 문의 */}
                  <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h5 className="font-bold text-xs text-slate-900">고객센터 & 1:1 상담</h5>
                        <span className="font-extrabold text-xs text-pink-600">TEL. 1588-0000</span>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        평일 09:00 ~ 18:00 / 1:1 온라인 고객문의 상시 접수 지원
                      </p>
                    </div>
                    <Button
                      onClick={() => setIsCustomerInquiryOpen(true)}
                      size="sm"
                      className="bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs h-8 px-3.5 rounded-xl"
                    >
                      <PhoneCall className="h-3.5 w-3.5 mr-1" />
                      1:1 고객문의 접수
                    </Button>
                  </div>
                </div>

                {/* 약관 버튼들 */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                  <button
                    onClick={() => {
                      setSelectedLegalSlug('terms-of-service')
                      setLegalModalOpen(true)
                    }}
                    className="p-2.5 rounded-xl border border-slate-200/80 hover:border-purple-300 hover:bg-purple-50/50 text-[11px] font-bold text-slate-700 text-center transition-all"
                  >
                    서비스 이용약관
                  </button>
                  <button
                    onClick={() => {
                      setSelectedLegalSlug('privacy-policy')
                      setLegalModalOpen(true)
                    }}
                    className="p-2.5 rounded-xl border border-rose-200 bg-rose-50/40 hover:bg-rose-50 text-[11px] font-bold text-[#FF3B6B] text-center transition-all"
                  >
                    개인정보처리방침
                  </button>
                  <button
                    onClick={() => {
                      setSelectedLegalSlug('financial-terms')
                      setLegalModalOpen(true)
                    }}
                    className="p-2.5 rounded-xl border border-slate-200/80 hover:border-purple-300 hover:bg-purple-50/50 text-[11px] font-bold text-slate-700 text-center transition-all"
                  >
                    전자금융거래 약관
                  </button>
                  <button
                    onClick={() => {
                      setSelectedLegalSlug('youth-protection')
                      setLegalModalOpen(true)
                    }}
                    className="p-2.5 rounded-xl border border-slate-200/80 hover:border-purple-300 hover:bg-purple-50/50 text-[11px] font-bold text-slate-700 text-center transition-all"
                  >
                    청소년보호정책
                  </button>
                </div>

                {/* 회원 탈퇴 영역 */}
                {isAuthenticated && (
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[11px] text-slate-400">더 이상 모꼬 서비스를 이용하지 않으시나요?</span>
                    <button
                      type="button"
                      onClick={() => setIsWithdrawAccountOpen(true)}
                      className="text-[11px] font-bold text-slate-400 hover:text-rose-600 underline transition-colors"
                    >
                      회원 탈퇴하기
                    </button>
                  </div>
                )}
              </div>

              {role !== 'ADMIN' && role !== 'MERCHANT' && (
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                  {role !== 'CREATOR' && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => requireAuth(() => openCreatorModal())}
                      className="h-9 px-4 rounded-xl border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold gap-1.5"
                    >
                      <Mic className="h-3.5 w-3.5" />
                      크리에이터 신청
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => requireAuth(() => openMerchantModal())}
                    className="h-9 px-4 rounded-xl border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold gap-1.5"
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    입점사 신청
                  </Button>
                </div>
              )}
            </div>
          )}</main>

        {/* ========================================================= */}
        {/* 3. Sleek & Minimal Footer (타사 Buzzworks 스타일 준수)       */}
        {/* ========================================================= */}
        <footer className="mt-16 bg-[#111111] text-slate-400 text-xs">
          <div className="mx-auto max-w-7xl px-6 py-12 sm:px-8">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-8">
              {/* Left Side: Brand & Company Details */}
              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-black tracking-tight text-white">
                      {companyInfo.brandEn || 'MOCCO'}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/20 text-[#FF3B6B]">
                      {companyInfo.brandKo || '모꼬'}
                    </span>
                  </div>
                  {companyInfo.companyName && (
                    <p className="text-sm font-bold text-slate-200 mt-1">{companyInfo.companyName}</p>
                  )}
                </div>

                <div className="space-y-1.5 text-xs text-slate-400 leading-relaxed font-light">
                  {companyInfo.address && <p>{companyInfo.address}</p>}
                  {(companyInfo.tel || companyInfo.fax) && (
                    <p>
                      {[
                        companyInfo.tel ? `TEL. ${companyInfo.tel}` : '',
                        companyInfo.fax ? `FAX. ${companyInfo.fax}` : '',
                      ]
                        .filter(Boolean)
                        .join(' / ')}
                    </p>
                  )}
                  {companyInfo.email && <p>E-MAIL. {companyInfo.email}</p>}
                  {(companyInfo.bizNumber || companyInfo.ceoName || companyInfo.ecommerceNumber || companyInfo.privacyOfficer) && (
                    <p className="text-[11px] text-slate-500 pt-1">
                      {[
                        companyInfo.bizNumber ? `사업자등록번호: ${companyInfo.bizNumber}` : '',
                        companyInfo.ceoName ? `대표: ${companyInfo.ceoName}` : '',
                        companyInfo.ecommerceNumber ? `통신판매업신고: ${companyInfo.ecommerceNumber}` : '',
                        companyInfo.privacyOfficer ? `개인정보보호책임자: ${companyInfo.privacyOfficer}` : '',
                      ]
                        .filter(Boolean)
                        .join(' | ')}
                    </p>
                  )}
                </div>
              </div>

              {/* Right Side: Copyright */}
              <div className="md:text-right shrink-0 space-y-1 text-slate-500 text-xs tracking-wider font-medium">
                <p>COPYRIGHT (C) {(companyInfo.brandEn || 'MOCCO').toUpperCase()}.</p>
                <p>ALL RIGHTS RESERVED.</p>
              </div>
            </div>
          </div>
        </footer>
      </div>

      {/* ========================================================= */}
      {/* 9. 전역 장바구니 우측 슬라이드 패널 (Cart Drawer)             */}
      {/* ========================================================= */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div
            onClick={() => setIsCartOpen(false)}
            className="absolute inset-0 bg-black/50 backdrop-blur-xs transition-opacity animate-in fade-in"
          />

          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShoppingCart className="w-5 h-5 text-indigo-600" />
                  <h3 className="font-extrabold text-base text-slate-900">
                    내 장바구니 ({cartCount})
                  </h3>
                </div>
                <button
                  onClick={() => setIsCartOpen(false)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {cartItems.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-3">
                    <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                      <ShoppingCart className="w-8 h-8" />
                    </div>
                    <p className="text-sm font-bold text-slate-700">장바구니가 비어 있습니다.</p>
                    <p className="text-xs text-slate-400">마켓 및 공동구매 상품을 담아보세요!</p>
                  </div>
                ) : (
                  cartItems.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-2xl border border-slate-200/90 bg-slate-50/50 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <img
                          src={item.image}
                          alt={item.name}
                          className="w-16 h-16 rounded-xl object-cover border shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <h4 className="text-xs font-bold text-slate-900 line-clamp-2">
                            {item.name}
                          </h4>
                          <span className="text-xs font-black text-slate-900 block mt-1">
                            {item.price.toLocaleString()}원
                          </span>
                        </div>
                        <button
                          onClick={() => removeCartItem(item.id)}
                          className="text-slate-400 hover:text-rose-500 p-1"
                          title="삭제"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 text-xs">
                        <span className="text-slate-500 font-medium">수량</span>
                        <div className="flex items-center border border-slate-300 rounded-lg bg-white">
                          <button
                            onClick={() => updateCartQuantity(item.id, -1)}
                            className="p-1 text-slate-600 hover:bg-slate-100 rounded-l-md"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2.5 font-bold text-slate-800 text-xs">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => updateCartQuantity(item.id, 1)}
                            className="p-1 text-slate-600 hover:bg-slate-100 rounded-r-md"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {cartItems.length > 0 && (
                <div className="p-5 border-t border-slate-200 bg-slate-50/70 space-y-3">
                  <div className="space-y-1.5 text-xs text-slate-600">
                    <div className="flex justify-between">
                      <span>상품 금액</span>
                      <span className="font-bold text-slate-900">
                        {cartItems
                          .reduce((acc, item) => acc + item.price * item.quantity, 0)
                          .toLocaleString()}원
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>기본 배송비</span>
                      <span className="font-bold text-slate-900">3,000원</span>
                    </div>
                    <div className="flex justify-between text-sm font-black text-slate-900 pt-2 border-t border-slate-200">
                      <span>총 결제 예정 금액</span>
                      <span className="text-indigo-600 text-base">
                        {(
                          cartItems.reduce(
                            (acc, item) => acc + item.price * item.quantity,
                            0
                          ) + 3000
                        ).toLocaleString()}원
                      </span>
                    </div>
                  </div>

                  <Button
                    onClick={() => {
                      setIsCartOpen(false)
                      requireAuth(() => {
                        toast({
                          title: '🛡️ 장바구니 에스크로 주문서 작성',
                          description: `총 ${cartCount}건의 상품에 대한 통합 에스크로 주문 결제창으로 이동합니다.`,
                        })
                      })
                    }}
                    className="w-full h-11 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-sm shadow-md"
                  >
                    총 {cartCount}건 주문하기
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}


      {/* ========================================================= */}
      {/* 4. Mobile Bottom Navigation Bar (md:hidden)               */}
      {/* 100% Matching apps/mobile TabNavigator                     */}
      {/* ========================================================= */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t shadow-lg px-2 py-1.5 flex items-center justify-around">
        {/* 1. 홈 */}
        <button
          onClick={() => setActiveTab('HOME')}
          className={`flex flex-col items-center gap-0.5 py-1 px-2 ${
            activeTab === 'HOME' ? 'text-pink-600 font-bold' : 'text-slate-500'
          }`}
        >
          <Home className="h-5 w-5" />
          <span className="text-[10px]">모꼬홈</span>
        </button>

        {/* 2. 마켓 */}
        <button
          onClick={() => setActiveTab('MARKET')}
          className={`flex flex-col items-center gap-0.5 py-1 px-2 ${
            activeTab === 'MARKET' ? 'text-[#FF3B6B] font-bold' : 'text-slate-500'
          }`}
        >
          <Store className="h-5 w-5" />
          <span className="text-[10px]">모꼬마켓</span>
        </button>

        {/* 3. 라이브 (중앙 돌출 라운드 그라디언트 FAB) */}
        <button
          onClick={() => setActiveTab('LIVE')}
          className="relative -top-3 flex flex-col items-center group"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-tr from-[#FF3B6B] to-[#8B5CF6] text-white shadow-lg shadow-[#FF3B6B]/30 group-active:scale-95 transition-transform">
            <Radio className="h-6 w-6 animate-pulse" />
          </div>
          <span className="text-[10px] font-extrabold text-[#FF3B6B] mt-0.5">
            모꼬 LIVE
          </span>
        </button>

        {/* 4. 채팅 */}
        <button
          onClick={() => setActiveTab('CHAT')}
          className={`flex flex-col items-center gap-0.5 py-1 px-2 ${
            activeTab === 'CHAT' ? 'text-[#FF3B6B] font-bold' : 'text-slate-500'
          }`}
        >
          <MessageCircle className="h-5 w-5" />
          <span className="text-[10px]">모꼬챗</span>
        </button>

        {/* 5. 마이 */}
        <button
          onClick={() => setActiveTab('MY')}
          className={`flex flex-col items-center gap-0.5 py-1 px-2 ${
            activeTab === 'MY' ? 'text-purple-600 font-bold' : 'text-slate-500'
          }`}
        >
          <User className="h-5 w-5" />
          <span className="text-[10px]">마이모꼬</span>
        </button>
      </div>

      {/* ========================================================= */}
      {/* 5. Global Modals Section                                  */}
      {/* ========================================================= */}

      {/* 0) Location Selector Modal (지역 및 거리 설정) */}
      {isLocationModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="relative w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border space-y-4">
            <button
              onClick={() => setIsLocationModalOpen(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="space-y-1">
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                <MapPin className="h-5 w-5 text-pink-600" />
                지역 및 거리 설정
              </h3>
              <p className="text-xs text-muted-foreground">
                이웃을 검색하고 소통할 기준 지역(시·도·구)을 선택해주세요.
              </p>
            </div>

            <div className="space-y-2 pt-1">
              {[
                '서울 강남구 역삼1동 (현재 위치)',
                '경기 성남시 분당구 정자동',
                '서울 서초구 서초2동',
                '서울 송파구 잠실본동',
                '서울 마포구 공덕동',
                '부산 해운대구 우동',
                '전남 여수시 학동',
                '전북 전주시 완산구 효자동',
              ].map((loc) => {
                const isCurrent = loc.startsWith(currentLocation.split(' ')[1] || '역삼1동')
                return (
                  <button
                    key={loc}
                    onClick={() => {
                      const cleanName = loc.replace(' (현재 위치)', '')
                      setCurrentLocation(cleanName)
                      setIsLocationModalOpen(false)
                      toast({
                        title: '📍 활동 지역 설정 완료',
                        description: `${cleanName}(으)로 활동 지역이 변경되었습니다.`,
                      })
                    }}
                    className={`w-full p-2.5 rounded-xl text-left text-xs font-semibold flex items-center justify-between transition-colors ${
                      isCurrent
                        ? 'bg-pink-50 text-pink-700 border border-pink-200'
                        : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>{loc}</span>
                    {isCurrent && <Check className="h-4 w-4 text-pink-600" />}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* 1) Legal Document Viewer Modal (전자상거래법/개인정보보호법 전문 열람) */}
      {legalModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="relative w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl border space-y-4 max-h-[85vh] flex flex-col">
            <button
              onClick={() => setLegalModalOpen(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="space-y-1 pr-8">
              <div className="flex items-center gap-2">
                <Scale className="h-5 w-5 text-slate-700" />
                <h3 className="text-base font-extrabold text-slate-900">
                  {LEGAL_DOCUMENTS[selectedLegalSlug]?.title}
                </h3>
              </div>
              <Badge variant="secondary" className="text-[10px] font-bold">
                {LEGAL_DOCUMENTS[selectedLegalSlug]?.category}
              </Badge>
            </div>

            {/* Document Tabs */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold overflow-x-auto">
              <button
                onClick={() => setSelectedLegalSlug('terms-of-service')}
                className={`px-3 py-1.5 rounded-lg shrink-0 transition-colors ${
                  selectedLegalSlug === 'terms-of-service' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                이용약관
              </button>
              <button
                onClick={() => setSelectedLegalSlug('privacy-policy')}
                className={`px-3 py-1.5 rounded-lg shrink-0 transition-colors ${
                  selectedLegalSlug === 'privacy-policy' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600'
                }`}
              >
                개인정보처리방침
              </button>
              <button
                onClick={() => setSelectedLegalSlug('financial-terms')}
                className={`px-3 py-1.5 rounded-lg shrink-0 transition-colors ${
                  selectedLegalSlug === 'financial-terms' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                전자금융거래약관
              </button>
              <button
                onClick={() => setSelectedLegalSlug('youth-protection')}
                className={`px-3 py-1.5 rounded-lg shrink-0 transition-colors ${
                  selectedLegalSlug === 'youth-protection' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                청소년보호정책
              </button>
            </div>

            {/* Body Scroll */}
            <div className="flex-1 overflow-y-auto p-4 rounded-2xl bg-slate-50 border text-xs text-slate-700 whitespace-pre-line leading-relaxed font-sans">
              {LEGAL_DOCUMENTS[selectedLegalSlug]?.body}
            </div>

            <div className="pt-2">
              <Button
                onClick={() => setLegalModalOpen(false)}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs h-9 rounded-xl"
              >
                확인 및 닫기
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 2) Login & Register Modal */}
      <WebLoginModal />

      {/* 3) Merchant Application Modal (입점 신청) */}
      {isMerchantModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="relative w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl border space-y-4 max-h-[90vh] overflow-y-auto">
            <button
              onClick={closeMerchantModal}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 font-bold">
                  🏪
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  모꼬 입점사(판매자) 등록 신청
                </h3>
              </div>
              <p className="text-xs text-muted-foreground">
                사업자 정보를 입력하고 입점사로 승격되면 즉시 [입점사 셀러 센터]에서 상품을 등록하고 주문을 관리할 수 있습니다.
              </p>
            </div>

            <div className="space-y-3 pt-2 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">상호명 (법인/개인)</label>
                  <Input
                    value={merchantForm.businessName}
                    onChange={(e) => setMerchantForm({ ...merchantForm, businessName: e.target.value })}
                    placeholder="예: 제주푸드 주식회사"
                    className="text-xs rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">사업자등록번호</label>
                  <Input
                    value={merchantForm.businessNumber}
                    onChange={(e) => setMerchantForm({ ...merchantForm, businessNumber: e.target.value })}
                    placeholder="123-45-67890"
                    className="text-xs rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">대표자명</label>
                  <Input
                    value={merchantForm.representative}
                    onChange={(e) => setMerchantForm({ ...merchantForm, representative: e.target.value })}
                    placeholder="홍길동"
                    className="text-xs rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">대표 연락처</label>
                  <Input
                    value={merchantForm.contactPhone}
                    onChange={(e) => setMerchantForm({ ...merchantForm, contactPhone: e.target.value })}
                    placeholder="010-1234-5678"
                    className="text-xs rounded-xl"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">통신판매업신고번호</label>
                <Input
                  value={merchantForm.onlineOrderNumber}
                  onChange={(e) => setMerchantForm({ ...merchantForm, onlineOrderNumber: e.target.value })}
                  placeholder="예: 제 2024-서울강남-1234호"
                  className="text-xs rounded-xl"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">정산 은행</label>
                  <Input
                    value={merchantForm.bankName}
                    onChange={(e) => setMerchantForm({ ...merchantForm, bankName: e.target.value })}
                    placeholder="국민은행"
                    className="text-xs rounded-xl"
                  />
                </div>
                <div className="space-y-1 col-span-2">
                  <label className="font-semibold text-slate-700">정산 계좌번호</label>
                  <Input
                    value={merchantForm.accountNumber}
                    onChange={(e) => setMerchantForm({ ...merchantForm, accountNumber: e.target.value })}
                    placeholder="계좌번호 (- 없이 입력)"
                    className="text-xs rounded-xl"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">예금주</label>
                <Input
                  value={merchantForm.accountHolder}
                  onChange={(e) => setMerchantForm({ ...merchantForm, accountHolder: e.target.value })}
                  placeholder="예금주 성명"
                  className="text-xs rounded-xl"
                />
              </div>
            </div>

            <Button
              onClick={async () => {
                await applyMerchant(merchantForm)
                toast({
                  title: '🎉 모꼬 공식 입점사 승격 완료!',
                  description: '상단 우측에 [🏪 입점사 셀러 센터] 바로가기 버튼이 활성화되었습니다.',
                })
              }}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-9 rounded-xl"
            >
              입점사 승격 신청 및 셀러 센터 활성화
            </Button>
          </div>
        </div>
      )}

      {/* 4) Creator Application Modal (크리에이터 신청) */}
      {isCreatorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border space-y-4">
            <button
              onClick={closeCreatorModal}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-100 text-purple-700 font-bold">
                  🎙️
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  모꼬 공식 크리에이터 신청
                </h3>
              </div>
              <p className="text-xs text-muted-foreground">
                크리에이터로 승격되면 방송 중에 마켓 상품을 핀(Pin)하여 실시간 판매하고 커미션 정산을 받을 수 있습니다.
              </p>
            </div>

            <div className="space-y-3 pt-2 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">활동 채널명 / 닉네임</label>
                <Input
                  value={creatorForm.channelName}
                  onChange={(e) => setCreatorForm({ ...creatorForm, channelName: e.target.value })}
                  placeholder="예: 별빛소통_민지"
                  className="text-xs rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">주요 방송 카테고리</label>
                <select
                  value={creatorForm.category}
                  onChange={(e) => setCreatorForm({ ...creatorForm, category: e.target.value })}
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
                >
                  <option value="소통/일상">소통 / 일상</option>
                  <option value="라이브커머스/푸드">라이브커머스 / 푸드</option>
                  <option value="IT/테크기기">IT / 테크기기</option>
                  <option value="패션/뷰티">패션 / 뷰티</option>
                  <option value="음악/노래">음악 / 라이브 버스킹</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">주 활동 시간대</label>
                <Input
                  value={creatorForm.activeTime}
                  onChange={(e) => setCreatorForm({ ...creatorForm, activeTime: e.target.value })}
                  placeholder="예: 매일 저녁 8시 ~ 10시"
                  className="text-xs rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">채널 소개 및 포부</label>
                <Input
                  value={creatorForm.bio}
                  onChange={(e) => setCreatorForm({ ...creatorForm, bio: e.target.value })}
                  placeholder="이웃들과 진솔한 소통 및 신선한 흑돼지 산지직송을 소개하고 싶습니다!"
                  className="text-xs rounded-xl"
                />
              </div>
            </div>

            <Button
              onClick={async () => {
                await applyCreator(creatorForm)
                toast({
                  title: '🎉 모꼬 공식 크리에이터 승격 완료!',
                  description: '상단 우측에 [🎙️ 크리에이터 스튜디오] 바로가기 버튼이 활성화되었습니다.',
                })
              }}
              className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs h-9 rounded-xl"
            >
              크리에이터 승격 및 스튜디오 활성화
            </Button>
          </div>
        </div>
      )}

      {/* (A) 프로필 수정 모달 */}
      {/* (X) 팔로워 / 팔로잉 통합 팝업 모달 */}
      {isFollowsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh]">
            {/* 상단 헤더 */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-pink-50 text-pink-600 flex items-center justify-center">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-extrabold text-base text-slate-900">소셜 인맥 관리</h4>
                  <p className="text-xs text-slate-500">관심 있는 회원들과 팔로우를 맺고 소통해보세요</p>
                </div>
              </div>
              <button
                onClick={() => setIsFollowsModalOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 flex items-center justify-center transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 탭 전환 바 */}
            <div className="flex border-b border-slate-100 bg-slate-50/60 p-1.5 gap-1.5">
              <button
                onClick={() => setFollowsActiveTab('followers')}
                className={`flex-1 py-2.5 text-xs font-bold rounded-2xl transition flex items-center justify-center gap-1.5 ${
                  followsActiveTab === 'followers'
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80 font-black'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <span>팔로워</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                  followsActiveTab === 'followers' ? 'bg-pink-100 text-pink-600' : 'bg-slate-200/70 text-slate-600'
                }`}>
                  {followersList.length}
                </span>
              </button>
              <button
                onClick={() => setFollowsActiveTab('following')}
                className={`flex-1 py-2.5 text-xs font-bold rounded-2xl transition flex items-center justify-center gap-1.5 ${
                  followsActiveTab === 'following'
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80 font-black'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <span>팔로잉</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                  followsActiveTab === 'following' ? 'bg-indigo-100 text-indigo-600' : 'bg-slate-200/70 text-slate-600'
                }`}>
                  {followingList.length}
                </span>
              </button>
            </div>

            {/* 검색 인풋 */}
            <div className="p-3 border-b border-slate-100 bg-white">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="회원 닉네임 또는 지역 검색..."
                  value={followsSearchQuery}
                  onChange={(e) => setFollowsSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-slate-100/80 hover:bg-slate-100 focus:bg-white rounded-xl text-xs border border-transparent focus:border-pink-300 focus:outline-none transition"
                />
              </div>
            </div>

            {/* 유저 리스트 영역 */}
            <div className="flex-1 overflow-y-auto p-3 divide-y divide-slate-100 space-y-1">
              {(() => {
                const currentList = followsActiveTab === 'followers' ? followersList : followingList
                const filtered = currentList.filter(
                  (u) =>
                    u.nickname.toLowerCase().includes(followsSearchQuery.toLowerCase()) ||
                    u.region.toLowerCase().includes(followsSearchQuery.toLowerCase())
                )

                if (filtered.length === 0) {
                  return (
                    <div className="py-12 text-center text-slate-400 space-y-2">
                      <Users className="w-10 h-10 mx-auto opacity-30" />
                      <p className="text-xs">
                        {followsSearchQuery
                          ? '검색 결과와 일치하는 이웃이 없습니다.'
                          : followsActiveTab === 'followers'
                          ? '아직 팔로워가 없습니다. 새로운 이웃과 소통해보세요!'
                          : '아직 팔로잉 중인 이웃이 없습니다.'}
                      </p>
                    </div>
                  )
                }

                return filtered.map((u) => {
                  const isFollowingThis = followingList.some((f) => f.nickname === u.nickname)
                  return (
                    <div
                      key={u.id}
                      className="py-2.5 px-2 flex items-center justify-between gap-3 rounded-2xl hover:bg-slate-50 transition group"
                    >
                      {/* 아바타 & 정보 (클릭 시 상세 프로필 팝업) */}
                      <div
                        onClick={() => openUserProfileModal(u)}
                        className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
                      >
                        <div
                          className="relative shrink-0 rounded-full overflow-hidden border border-slate-200 bg-slate-100"
                          style={{ width: 44, height: 44, minWidth: 44, minHeight: 44 }}
                        >
                          <img
                            src={u.avatar}
                            alt={u.nickname}
                            className="w-full h-full object-cover"
                            style={{ width: 44, height: 44, objectFit: 'cover' }}
                          />
                          {u.isOnline && (
                            <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-extrabold text-sm text-slate-900 group-hover:text-pink-600 transition truncate">
                              {u.nickname}
                            </span>
                            <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-md font-semibold">
                              {u.gender}·{u.age}세
                            </span>
                            <span className="text-[10px] text-orange-600 font-bold bg-orange-50 px-1.5 py-0.5 rounded-md">
                              {u.mannerTemp}℃
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 truncate mt-0.5">{u.region}</p>
                          <p className="text-[11px] text-slate-400 truncate">{u.headline}</p>
                        </div>
                      </div>

                      {/* 액션 버튼들 */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        {/* 1:1 대화신청 */}
                        <button
                          onClick={() => handleStartDirectChat(u)}
                          className="p-2 rounded-xl bg-slate-100 hover:bg-pink-50 text-slate-600 hover:text-pink-600 transition"
                          title="1:1 대화하기"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </button>

                        {/* 팔로우 / 언팔로우 토글 버튼 */}
                        <button
                          onClick={() => handleToggleFollow(u)}
                          className={`text-xs font-bold px-3 py-1.5 rounded-xl transition ${
                            isFollowingThis
                              ? 'bg-slate-100 text-slate-700 hover:bg-rose-50 hover:text-rose-600 border border-slate-200'
                              : 'bg-gradient-to-r from-pink-500 to-rose-600 text-white shadow-xs hover:opacity-90'
                          }`}
                        >
                          {isFollowingThis ? '팔로잉' : '+ 맞팔로우'}
                        </button>
                      </div>
                    </div>
                  )
                })
              })()}
            </div>

            {/* 하단 안내 문구 */}
            <div className="p-3 bg-slate-50 border-t border-slate-100 text-center">
              <span className="text-[11px] text-slate-400">
                💡 이웃의 프로필 사진이나 닉네임을 누르면 상세 프로필 팝업이 열립니다.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* (Y) 상대방 프로필 상세 팝업 모달 (9장 사진 슬라이더, 프로필 확인, 팔로우, 1:1 톡, 라이브 시청) */}
      {isUserProfileModalOpen && selectedUserProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-slate-200 overflow-hidden relative animate-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]">
            
            {/* 1. 상단 프로필 영역: [사진 9장 슬라이더] OR [사진 없을 때 이름/이니셜 기본 헤더] */}
            {selectedUserProfile.photos && selectedUserProfile.photos.length > 0 ? (
              /* (CASE A) 프로필 사진 슬라이더 (자동 롤링 + 수동 좌우 넘김 + 인디케이터 점) */
              <div className="relative w-full h-64 sm:h-72 bg-slate-950 overflow-hidden group shrink-0">
                {/* 배경 은은한 블러 */}
                <img
                  src={selectedUserProfile.photos[profileActivePhotoIdx] || selectedUserProfile.photos[0]}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover blur-xl opacity-30 scale-110 pointer-events-none"
                />

                {/* 메인 프로필 실물 사진 (왜곡 없이 정비율 핏) */}
                <img
                  src={selectedUserProfile.photos[profileActivePhotoIdx] || selectedUserProfile.photos[0]}
                  alt={`${selectedUserProfile.nickname}-photo-${profileActivePhotoIdx + 1}`}
                  className="relative z-10 w-full h-full object-cover transition-all duration-500"
                />

                {/* 그라데이션 오버레이 (텍스트 및 버튼 가독성) */}
                <div className="absolute inset-0 z-10 bg-gradient-to-t from-black/60 via-transparent to-black/30 pointer-events-none" />

                {/* 닫기 버튼 */}
                <button
                  onClick={() => setIsUserProfileModalOpen(false)}
                  className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center backdrop-blur-sm transition z-20"
                >
                  <X className="w-4 h-4" />
                </button>

                {/* 라이브 방송 중 표시 뱃지 */}
                {selectedUserProfile.isLive && (
                  <div className="absolute top-3 left-3 flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-600/90 text-white text-[11px] font-black shadow-lg backdrop-blur-sm animate-pulse z-20">
                    <span className="w-2 h-2 rounded-full bg-white" />
                    <span>LIVE 방송 중</span>
                  </div>
                )}

                {/* 좌/우 수동 넘김 버튼 (사진이 2장 이상일 때 노출) */}
                {selectedUserProfile.photos.length > 1 && (
                  <>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        setProfileActivePhotoIdx((prev) =>
                          prev > 0 ? prev - 1 : selectedUserProfile.photos!.length - 1
                        )
                      }}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-black/40 hover:bg-black/70 text-white backdrop-blur-sm transition opacity-80 hover:opacity-100"
                      title="이전 사진"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        setProfileActivePhotoIdx((prev) =>
                          prev < selectedUserProfile.photos!.length - 1 ? prev + 1 : 0
                        )
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-black/40 hover:bg-black/70 text-white backdrop-blur-sm transition opacity-80 hover:opacity-100"
                      title="다음 사진"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}

                {/* 하단 점(Dots) 인디케이터 (최대 9장) & 사진 카운터 */}
                <div className="absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between">
                  {selectedUserProfile.photos.length > 1 ? (
                    <div className="flex items-center gap-1.5 bg-black/40 px-2.5 py-1 rounded-full backdrop-blur-sm">
                      {selectedUserProfile.photos.map((_, idx) => (
                        <button
                          key={idx}
                          onClick={(e) => {
                            e.stopPropagation()
                            setProfileActivePhotoIdx(idx)
                          }}
                          className={`transition-all rounded-full ${
                            profileActivePhotoIdx === idx
                              ? 'w-4 h-1.5 bg-white'
                              : 'w-1.5 h-1.5 bg-white/50 hover:bg-white/80'
                          }`}
                        />
                      ))}
                    </div>
                  ) : <div />}

                  <div className="px-2 py-0.5 rounded-full bg-black/60 text-white text-[10px] font-bold backdrop-blur-sm">
                    📸 {profileActivePhotoIdx + 1} / {selectedUserProfile.photos.length}
                  </div>
                </div>
              </div>
            ) : (
              /* (CASE B) 등록 사진이 없을 때: 이름 중심의 미니멀 산뜻 프로필 헤더 */
              <div className="h-32 bg-gradient-to-r from-pink-400 via-rose-400 to-indigo-400 relative flex items-center justify-between px-6 text-white shrink-0">
                <div className="space-y-0.5">
                  <span className="text-[11px] font-bold text-white/80 uppercase tracking-wider block">MOCCO MEMBER</span>
                  <h2 className="text-xl font-black text-white flex items-center gap-2">
                    <span>{selectedUserProfile.nickname}</span>
                    <span className="text-sm font-semibold opacity-90">({selectedUserProfile.region.split(' ')[1] || selectedUserProfile.region})</span>
                  </h2>
                </div>

                {/* 닫기 버튼 */}
                <button
                  onClick={() => setIsUserProfileModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-black/25 hover:bg-black/50 text-white flex items-center justify-center backdrop-blur-sm transition z-20"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* 2. 프로필 본문 영역 (스크롤 지원) */}
            <div className="flex-1 overflow-y-auto px-6 pb-6 pt-4 space-y-4">
              {/* 아바타 & 매너온도 행 */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div
                    className="relative rounded-full border-2 border-slate-100 shadow-sm overflow-hidden bg-slate-100 shrink-0"
                    style={{ width: 56, height: 56, minWidth: 56, minHeight: 56 }}
                  >
                    <img
                      src={selectedUserProfile.avatar}
                      alt={selectedUserProfile.nickname}
                      className="w-full h-full object-cover"
                      style={{ width: 56, height: 56, objectFit: 'cover' }}
                    />
                    {selectedUserProfile.isOnline && (
                      <span className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white shadow-xs" />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="font-black text-lg text-slate-900 leading-tight">
                        {selectedUserProfile.nickname}
                      </h3>
                      <Badge className="bg-pink-50 text-pink-700 text-[10px] font-bold border border-pink-200 py-0">
                        {selectedUserProfile.gender} · {selectedUserProfile.age}세
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500 flex items-center gap-1 font-medium mt-0.5">
                      <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
                      <span>{selectedUserProfile.region}</span>
                    </p>
                  </div>
                </div>

                {/* 매너온도 게이지 뱃지 */}
                <div className="text-right shrink-0">
                  <div className="flex items-baseline justify-end gap-1">
                    <span className="text-base font-black text-rose-600">
                      {selectedUserProfile.mannerTemp}℃
                    </span>
                    <span className="text-xs">😄</span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-bold block">매너온도</span>
                </div>
              </div>

              {/* 소셜 통계 (팔로워 / 팔로잉 / 응답률) */}
              <div className="bg-slate-50/90 rounded-2xl p-3 border border-slate-100 flex items-center justify-around text-center">
                <div>
                  <div className="text-sm font-black text-slate-900">
                    {selectedUserProfile.followersCount}
                  </div>
                  <div className="text-[10px] text-slate-400 font-semibold">팔로워</div>
                </div>
                <div className="w-px h-5 bg-slate-200" />
                <div>
                  <div className="text-sm font-black text-slate-900">
                    {selectedUserProfile.followingCount}
                  </div>
                  <div className="text-[10px] text-slate-400 font-semibold">팔로잉</div>
                </div>
                <div className="w-px h-5 bg-slate-200" />
                <div>
                  <div className="text-sm font-black text-emerald-600">
                    99%
                  </div>
                  <div className="text-[10px] text-slate-400 font-semibold">응답률</div>
                </div>
              </div>

              {/* 자기소개 말풍선 */}
              <div className="bg-rose-50/40 rounded-2xl p-3 border border-rose-100/70 text-xs text-slate-700 leading-relaxed italic">
                &quot;{selectedUserProfile.headline}&quot;
              </div>

              {/* 관심사 태그 */}
              {selectedUserProfile.interests && selectedUserProfile.interests.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[11px] font-bold text-slate-400">관심사</div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedUserProfile.interests.map((tag: string, idx: number) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-600 text-xs font-semibold"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* 실시간 라이브 중일 때 바로보기 배너 버튼 */}
              {selectedUserProfile.isLive && (
                <button
                  onClick={() => {
                    setIsUserProfileModalOpen(false)
                    setActiveTab('LIVE')
                    toast({
                      title: '🎙️ 라이브 방송 입장',
                      description: `${selectedUserProfile.nickname} 님의 라이브 방송으로 이동했습니다.`,
                    })
                  }}
                  className="w-full py-2.5 px-4 rounded-2xl bg-gradient-to-r from-red-500 via-rose-500 to-pink-600 text-white font-black text-xs shadow-md flex items-center justify-center gap-2 hover:opacity-95 transition"
                >
                  <Radio className="w-4 h-4 animate-pulse" />
                  <span>{selectedUserProfile.liveTitle || '실시간 라이브 방송 보러가기'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}

              {/* 하단 3대 핵심 액션 버튼 바 */}
              <div className="pt-1 flex items-center gap-2">
                {/* 1. 팔로우 / 언팔로우 버튼 */}
                <button
                  onClick={() => handleToggleFollow(selectedUserProfile)}
                  className={`flex-1 h-11 rounded-2xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 ${
                    selectedUserProfile.isFollowing
                      ? 'bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-600 border border-slate-200'
                      : 'bg-gradient-to-r from-pink-500 to-rose-600 text-white shadow-md hover:opacity-95'
                  }`}
                >
                  {selectedUserProfile.isFollowing ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>팔로잉 중</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      <span>+ 팔로우</span>
                    </>
                  )}
                </button>

                {/* 2. 1:1 대화신청 버튼 */}
                <button
                  onClick={() => handleStartDirectChat(selectedUserProfile)}
                  className="flex-1 h-11 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold shadow-md transition flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4 text-pink-400" />
                  <span>1:1 대화신청</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isProfileEditOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl space-y-5 border border-slate-200">
            <div className="flex items-center justify-between border-b pb-3">
              <h4 className="font-extrabold text-sm text-slate-900">프로필 수정</h4>
              <button onClick={() => setIsProfileEditOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* 1. 프로필 사진 갤러리 (최대 9장, 첫 사진이 대표 사진) */}
              <div className="rounded-2xl bg-slate-50 p-3.5 border border-slate-200/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <h5 className="font-bold text-xs text-slate-900">프로필 사진 갤러리</h5>
                    <p className="text-[11px] text-slate-500">최대 9장 · 첫 번째 사진이 대표 프로필 사진으로 노출됩니다</p>
                  </div>
                  <span className="text-[11px] font-bold text-[#FF3B6B]">{galleryPhotos.length} / 9</span>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {galleryPhotos.map((url, i) => (
                    <div key={i} className="relative aspect-square rounded-xl overflow-hidden border border-slate-200 group bg-white">
                      <img src={url} alt={`profile-${i}`} className="h-full w-full object-cover" />
                      {i === 0 && (
                        <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#FF3B6B] text-white text-[9px] font-bold">
                          대표
                        </span>
                      )}
                      {i > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setGalleryPhotos((prev) => {
                              const picked = prev[i]
                              const rest = prev.filter((_, idx) => idx !== i)
                              return [picked, ...rest]
                            })
                          }}
                          className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/65 text-white text-[9px] font-bold opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          대표지정
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setGalleryPhotos((p) => p.filter((_, idx) => idx !== i))}
                        className="absolute top-1 right-1 h-4 w-4 rounded-full bg-black/65 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  ))}
                  {galleryPhotos.length < 9 && (
                    <label className="aspect-square rounded-xl border-2 border-dashed border-slate-300 hover:border-[#FF3B6B] flex flex-col items-center justify-center text-slate-400 hover:text-[#FF3B6B] cursor-pointer bg-white transition-colors">
                      <PlusCircle className="h-5 w-5" />
                      <span className="text-[10px] font-bold mt-0.5">추가</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0]
                          if (!file) return
                          const reader = new FileReader()
                          reader.onload = () => {
                            if (typeof reader.result === 'string') {
                              setGalleryPhotos((p) => [...p, reader.result as string].slice(0, 9))
                            }
                          }
                          reader.readAsDataURL(file)
                        }}
                      />
                    </label>
                  )}
                </div>
              </div>

              {/* 2. 닉네임 */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">닉네임</label>
                <Input
                  value={userNickname}
                  onChange={(e) => setUserNickname(e.target.value)}
                  maxLength={12}
                  placeholder="2~12자 닉네임"
                  className="h-9 text-xs"
                />
              </div>

              {/* 3. 활동 지역 */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">활동 지역</label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={userRegion1}
                    onChange={(e) => setUserRegion1(e.target.value)}
                    className="h-9 rounded-md border border-input bg-background px-2.5 text-xs font-medium"
                  >
                    {['서울특별시', '경기도', '인천광역시', '부산광역시', '대구광역시', '대전광역시', '광주광역시', '울산광역시', '세종특별자치시', '강원특별자치도', '충청북도', '충청남도', '전북특별자치도', '전라남도', '경상북도', '경상남도', '제주특별자치도'].map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                  <Input
                    value={userRegion2}
                    onChange={(e) => setUserRegion2(e.target.value)}
                    placeholder="시/군/구 (예: 강남구)"
                    maxLength={20}
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              {/* 4. 나이 및 성별 */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">나이</label>
                  <Input
                    type="number"
                    value={userAge}
                    onChange={(e) => setUserAge(Math.max(1, Math.min(120, Number(e.target.value) || 20)))}
                    className="h-9 text-xs"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">성별</label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setUserGender('여')}
                      className={`flex-1 h-9 rounded-xl text-xs font-bold border transition-colors ${
                        userGender === '여' ? 'bg-[#FF3B6B] text-white border-[#FF3B6B]' : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      여성
                    </button>
                    <button
                      type="button"
                      onClick={() => setUserGender('남')}
                      className={`flex-1 h-9 rounded-xl text-xs font-bold border transition-colors ${
                        userGender === '남' ? 'bg-blue-600 text-white border-blue-600' : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      남성
                    </button>
                  </div>
                </div>
              </div>

              {/* 5. 한줄 소개 */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-700">한줄 소개</label>
                  <span className="text-[10px] text-slate-400">{userHeadline.length}/40</span>
                </div>
                <Input
                  value={userHeadline}
                  onChange={(e) => setUserHeadline(e.target.value)}
                  maxLength={40}
                  placeholder="나를 나타내는 한 줄을 적어보세요"
                  className="h-9 text-xs"
                />
              </div>

              {/* 6. 자기소개 */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-700">자기 소개</label>
                  <span className="text-[10px] text-slate-400">{userBio.length}/300</span>
                </div>
                <textarea
                  value={userBio}
                  onChange={(e) => setUserBio(e.target.value)}
                  maxLength={300}
                  rows={3}
                  placeholder="취향, 취미, 관심사에 대해 자유롭게 작성해보세요."
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs resize-none focus:outline-none focus:ring-1 focus:ring-[#FF3B6B]"
                />
              </div>

              {/* 7. 관심사 태그 */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="font-bold text-slate-700">내 관심사 ({userInterests.length}/10)</label>
                </div>
                {userInterests.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {userInterests.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-[#FF3B6B] text-[11px] font-bold"
                      >
                        #{tag}
                        <button
                          type="button"
                          onClick={() => setUserInterests((prev) => prev.filter((t) => t !== tag))}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex gap-1.5">
                  <Input
                    value={profileInterestInput}
                    onChange={(e) => setProfileInterestInput(e.target.value)}
                    placeholder="관심사 직접 입력 (최대 12자)"
                    maxLength={12}
                    className="h-8 text-xs flex-1"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        const trimmed = profileInterestInput.trim()
                        if (trimmed && !userInterests.includes(trimmed) && userInterests.length < 10) {
                          setUserInterests((prev) => [...prev, trimmed])
                          setProfileInterestInput('')
                        }
                      }
                    }}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs px-3"
                    onClick={() => {
                      const trimmed = profileInterestInput.trim()
                      if (trimmed && !userInterests.includes(trimmed) && userInterests.length < 10) {
                        setUserInterests((prev) => [...prev, trimmed])
                        setProfileInterestInput('')
                      }
                    }}
                  >
                    추가
                  </Button>
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-2 border-t">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsProfileEditOpen(false)}
                className="flex-1 h-10 text-xs font-bold rounded-xl"
              >
                취소
              </Button>
              <Button
                onClick={async () => {
                  setIsProfileEditOpen(false)
                  try {
                    if (user?.id) {
                      await api.patch(`/users/${user.id}`, {
                        displayName: userNickname.trim(),
                        nickname: userNickname.trim(),
                        region1: userRegion1,
                        region2: userRegion2.trim(),
                        age: userAge,
                        gender: userGender,
                        headline: userHeadline.trim(),
                        bio: userBio.trim(),
                        interests: userInterests,
                        avatarUrl: galleryPhotos[0] || undefined,
                      })
                    }
                  } catch (e) {
                    console.warn('Failed to update profile:', e)
                  }
                  toast({ title: '프로필 수정 완료', description: '프로필과 사진 정보가 성공적으로 저장되었습니다.' })
                }}
                className="flex-[2] bg-[#FF3B6B] hover:bg-[#e0345e] text-white font-bold text-xs h-10 rounded-xl shadow-sm"
              >
                저장하기
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* (B) 환전/출금 신청 모달 */}
      {isWithdrawOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center justify-between border-b pb-2">
              <h4 className="font-extrabold text-sm text-slate-900">정산금 계좌 출금 신청</h4>
              <button onClick={() => setIsWithdrawOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-2xl border space-y-1">
                <span className="text-[11px] text-muted-foreground">출금 가능 정산 잔액</span>
                <p className="text-lg font-black text-slate-900">{sellerRevenue.toLocaleString()} 원</p>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">입금 은행</label>
                <select
                  value={withdrawBank}
                  onChange={(e) => setWithdrawBank(e.target.value)}
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
                >
                  <option value="국민은행">국민은행</option>
                  <option value="신한은행">신한은행</option>
                  <option value="카카오뱅크">카카오뱅크</option>
                  <option value="토스뱅크">토스뱅크</option>
                  <option value="우리은행">우리은행</option>
                  <option value="하나은행">하나은행</option>
                  <option value="농협은행">농협은행</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">계좌번호</label>
                <Input
                  value={withdrawAccount}
                  onChange={(e) => setWithdrawAccount(e.target.value)}
                  placeholder="'-' 없이 입력"
                  className="h-9 text-xs"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">예금주</label>
                <Input
                  value={withdrawHolder}
                  onChange={(e) => setWithdrawHolder(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">출금 신청 금액 (원)</label>
                <Input
                  type="number"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
            </div>
            <Button
              onClick={() => {
                const amt = Number(withdrawAmount) || 0
                if (amt <= 0 || amt > sellerRevenue) {
                  toast({ title: '금액 오류', description: '정산 가능 잔액 내에서 입력해주세요.', variant: 'destructive' })
                  return
                }
                setSellerRevenue((prev) => prev - amt)
                setIsWithdrawOpen(false)
                toast({
                  title: '🎉 출금 신청 접수 완료!',
                  description: `${amt.toLocaleString()}원이 등록 계좌로 안전 출금 처리됩니다.`,
                })
              }}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs h-9 rounded-xl shadow-md"
            >
              출금 신청하기
            </Button>
          </div>
        </div>
      )}

      {/* (C) 1:1 대화 및 영상 단가설정 모달 (모바일과 동일한 컴팩트 일괄 설정 UI) */}
      {isRateSettingOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center justify-between border-b pb-3">
              <h4 className="font-extrabold text-sm text-slate-900">1:1 대화 및 영상 단가설정</h4>
              <button onClick={() => setIsRateSettingOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="rounded-2xl bg-slate-50 p-3.5 border border-slate-200/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 flex items-center gap-1.5">
                    <MessageCircle className="h-3.5 w-3.5 text-[#FF3B6B]" />
                    1:1 대화 입장 단가
                  </span>
                  <span className="font-extrabold text-[#FF3B6B]">
                    {chatRoomRate > 0 ? `${chatRoomRate.toLocaleString()} P` : '무료'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">이웃이 1:1 대화를 신청할 때 건당 지불하는 포인트입니다.</p>
                <div className="grid grid-cols-5 gap-1.5">
                  {[0, 10, 30, 50, 100].map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => setChatRoomRate(rate)}
                      className={`h-8 rounded-lg text-[11px] font-bold border transition-colors ${
                        chatRoomRate === rate
                          ? 'bg-[#FFF1F2] text-[#FF3B6B] border-[#FF3B6B]'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {rate === 0 ? '무료' : `${rate}P`}
                    </button>
                  ))}
                </div>
                <Input
                  type="number"
                  min={0}
                  value={chatRoomRate}
                  onChange={(e) => setChatRoomRate(Math.max(0, Number(e.target.value) || 0))}
                  placeholder="직접 입력 (P)"
                  className="h-8 text-xs bg-white text-right font-bold"
                />
              </div>

              <div className="rounded-2xl bg-slate-50 p-3.5 border border-slate-200/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 flex items-center gap-1.5">
                    <Video className="h-3.5 w-3.5 text-purple-600" />
                    1:1 영상/LIVE 단가
                  </span>
                  <span className="font-extrabold text-purple-600">
                    분당 {videoCallRate.toLocaleString()} P
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">1:1 영상 통화 시 분당 차감되어 내 수익으로 적립됩니다.</p>
                <div className="grid grid-cols-4 gap-1.5">
                  {[1000, 1500, 2000, 3000].map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => setVideoCallRate(rate)}
                      className={`h-8 rounded-lg text-[11px] font-bold border transition-colors ${
                        videoCallRate === rate
                          ? 'bg-purple-50 text-purple-600 border-purple-500'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {rate.toLocaleString()}P
                    </button>
                  ))}
                </div>
                <Input
                  type="number"
                  min={100}
                  max={100000}
                  value={videoCallRate}
                  onChange={(e) => setVideoCallRate(Math.max(0, Number(e.target.value) || 0))}
                  placeholder="직접 입력 (100 ~ 100,000 P)"
                  className="h-8 text-xs bg-white text-right font-bold"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsRateSettingOpen(false)}
                className="flex-1 h-9 text-xs font-bold rounded-xl"
              >
                취소
              </Button>
              <Button
                onClick={async () => {
                  if (videoCallRate < 100 || videoCallRate > 100000) {
                    toast({ title: '단가 오류', description: '영상 단가는 분당 100 ~ 100,000 P 사이로 입력해주세요.', variant: 'destructive' })
                    return
                  }
                  setIsRateSettingOpen(false)
                  try {
                    if (user?.id) {
                      await api.patch(`/users/${user.id}`, {
                        chatEntryFee: chatRoomRate,
                        liveRatePerMinute: videoCallRate,
                        callRatePerMinute: videoCallRate,
                      })
                    }
                  } catch (e) {
                    console.warn('Failed to save user rates:', e)
                  }
                  toast({
                    title: '단가 설정 저장 완료',
                    description: `1:1 대화: ${chatRoomRate > 0 ? `${chatRoomRate}P` : '무료'} / 영상: 분당 ${videoCallRate.toLocaleString()}P 저장되었습니다.`,
                  })
                }}
                className="flex-[2] bg-[#FF3B6B] hover:bg-[#e0345e] text-white font-bold text-xs h-9 rounded-xl shadow-sm"
              >
                저장하기
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* (D) 알림 수신 설정 모달 */}
      {isNotifySettingOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center justify-between border-b pb-2">
              <h4 className="font-extrabold text-sm text-slate-900">알림 수신 설정</h4>
              <button onClick={() => setIsNotifySettingOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs divide-y divide-slate-100">
              <div className="pt-2 flex items-center justify-between">
                <div>
                  <h6 className="font-bold text-slate-900">1:1 대화 알림</h6>
                  <p className="text-[11px] text-muted-foreground">새로운 메시지가 도착했을 때 푸시 알림</p>
                </div>
                <input
                  type="checkbox"
                  checked={notifyChat}
                  onChange={(e) => setNotifyChat(e.target.checked)}
                  className="h-4 w-4 rounded accent-pink-600"
                />
              </div>
              <div className="pt-3 flex items-center justify-between">
                <div>
                  <h6 className="font-bold text-slate-900">관심 크리에이터 LIVE 알림</h6>
                  <p className="text-[11px] text-muted-foreground">팔로우한 크리에이터가 방송을 시작할 때 알림</p>
                </div>
                <input
                  type="checkbox"
                  checked={notifyLive}
                  onChange={(e) => setNotifyLive(e.target.checked)}
                  className="h-4 w-4 rounded accent-purple-600"
                />
              </div>
              <div className="pt-3 flex items-center justify-between">
                <div>
                  <h6 className="font-bold text-slate-900">야간 알림 제한 (22:00 ~ 08:00)</h6>
                  <p className="text-[11px] text-muted-foreground">수면 시간 동안 소리/진동을 차단합니다</p>
                </div>
                <input
                  type="checkbox"
                  checked={notifyNightLimit}
                  onChange={(e) => setNotifyNightLimit(e.target.checked)}
                  className="h-4 w-4 rounded accent-slate-800"
                />
              </div>
            </div>
            <Button
              onClick={() => {
                setIsNotifySettingOpen(false)
                toast({ title: '알림 설정 저장', description: '알림 수신 환경이 맞춤 설정되었습니다.' })
              }}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs h-9 rounded-xl shadow-md"
            >
              완료
            </Button>
          </div>
        </div>
      )}

      {/* 회원 탈퇴 확인 모달 */}
      {isWithdrawAccountOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center justify-between border-b pb-3">
              <h4 className="font-extrabold text-sm text-rose-600">회원 탈퇴 안내</h4>
              <button onClick={() => setIsWithdrawAccountOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
              <p className="font-bold text-slate-900">
                정말로 모꼬 서비스를 탈퇴하시겠습니까?
              </p>
              <p>
                탈퇴 즉시 보유 중인 모꼬 포인트(꿀떡)와 프로필·관심목록 정보가 영구 파기/익명화되며, 동일한 계정 정보로 복구할 수 없습니다.
              </p>
            </div>
            <div className="flex gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsWithdrawAccountOpen(false)}
                className="flex-1 h-9 text-xs font-bold rounded-xl"
              >
                취소
              </Button>
              <Button
                type="button"
                onClick={async () => {
                  try {
                    await api.delete('/users/me')
                    setIsWithdrawAccountOpen(false)
                    toast({ title: '회원 탈퇴 완료', description: '그동안 모꼬를 이용해 주셔서 감사합니다.' })
                    await logout()
                  } catch (e: any) {
                    toast({
                      title: '탈퇴 오류',
                      description: e?.message || '회원 탈퇴 처리 중 문제가 발생했습니다.',
                      variant: 'destructive',
                    })
                  }
                }}
                className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs h-9 rounded-xl"
              >
                탈퇴 진행
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* (E) 차단 회원 관리 모달 */}
      {isBlockedUsersOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center justify-between border-b pb-2">
              <h4 className="font-extrabold text-sm text-slate-900">내가 차단한 회원 관리</h4>
              <button onClick={() => setIsBlockedUsersOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs max-h-60 overflow-y-auto">
              {blockedUsers.length === 0 ? (
                <p className="text-center text-slate-400 py-6">차단된 회원이 없습니다.</p>
              ) : (
                blockedUsers.map((user) => (
                  <div key={user} className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border">
                    <span className="font-bold text-slate-800">{user}</span>
                    <Button
                      onClick={() => {
                        setBlockedUsers((p) => p.filter((u) => u !== user))
                        toast({ title: '차단 해제', description: `${user}님의 차단이 해제되었습니다.` })
                      }}
                      size="sm"
                      variant="outline"
                      className="text-[11px] h-7 px-2.5 rounded-lg border-slate-300"
                    >
                      차단 해제
                    </Button>
                  </div>
                ))
              )}
            </div>
            <Button
              onClick={() => setIsBlockedUsersOpen(false)}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs h-9 rounded-xl shadow-md"
            >
              닫기
            </Button>
          </div>
        </div>
      )}

      {/* (F) AI 안심 케어 센터 모달 */}
      {isSafetyCenterOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center justify-between border-b pb-2">
              <h4 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                AI 안심 케어 센터
              </h4>
              <button onClick={() => setIsSafetyCenterOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs leading-relaxed text-slate-600">
              <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-100 text-emerald-900 space-y-1">
                <span className="font-bold text-xs flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  실시간 비전 AI 방송 감시
                </span>
                <p className="text-[11px] text-emerald-800">
                  방송 중 유해 영상이나 불법 콘텐츠 감지 시 즉시 블라인드 처리 및 계정 자동 차단이 실행됩니다.
                </p>
              </div>
              <div className="p-3 bg-blue-50 rounded-2xl border border-blue-100 text-blue-900 space-y-1">
                <span className="font-bold text-xs flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-blue-600" />
                  클린 텍스트 사기 필터링
                </span>
                <p className="text-[11px] text-blue-800">
                  비방, 욕설, 금전 사기 유도 문구를 실시간 마스킹하고 안전 결제만을 유도합니다.
                </p>
              </div>
              <div className="p-3 bg-slate-50 rounded-2xl border text-slate-700 space-y-1">
                <span className="font-bold text-xs">철저한 개인정보 보호</span>
                <p className="text-[11px] text-slate-500">
                  휴대폰 번호 및 실제 상세 위치는 상대방에게 절대 노출되지 않으며 안심 번호로 중개됩니다.
                </p>
              </div>
            </div>
            <Button
              onClick={() => setIsSafetyCenterOpen(false)}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs h-9 rounded-xl shadow-md"
            >
              확인
            </Button>
          </div>
        </div>
      )}

      {/* (G) 1:1 고객문의 접수 모달 */}
      {isCustomerInquiryOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center justify-between border-b pb-2">
              <h4 className="font-extrabold text-sm text-slate-900">1:1 고객 문의 접수</h4>
              <button onClick={() => setIsCustomerInquiryOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">문의 유형</label>
                <select
                  value={inquiryType}
                  onChange={(e) => setInquiryType(e.target.value)}
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
                >
                  <option value="거래/결제/정산 문의">거래 / 결제 / 정산 문의</option>
                  <option value="사기/불량 이용자 신고">사기 / 불량 이용자 신고</option>
                  <option value="계정/로그인 문의">계정 / 로그인 문의</option>
                  <option value="입점/크리에이터 제휴 문의">입점 / 크리에이터 제휴 문의</option>
                  <option value="기타 제안 및 오류 제보">기타 제안 및 오류 제보</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">연락처 또는 이메일</label>
                <Input
                  value={inquiryContact}
                  onChange={(e) => setInquiryContact(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">문의 내용</label>
                <textarea
                  value={inquiryContent}
                  onChange={(e) => setInquiryContent(e.target.value)}
                  rows={4}
                  placeholder="문의 내용을 상세히 작성해주세요."
                  className="w-full rounded-xl border border-input bg-background p-3 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-900"
                />
              </div>
            </div>
            <Button
              onClick={() => {
                if (!inquiryContent.trim()) {
                  toast({ title: '내용 입력', description: '문의 내용을 입력해주세요.', variant: 'destructive' })
                  return
                }
                setIsCustomerInquiryOpen(false)
                setInquiryContent('')
                toast({
                  title: '🎉 고객문의 접수 완료',
                  description: '운영팀에서 확인 후 신속하게 연락드리겠습니다.',
                })
              }}
              className="w-full bg-[#FF3B6B] hover:bg-[#e0345e] text-white font-bold text-xs h-9 rounded-xl shadow-md"
            >
              접수하기
            </Button>
          </div>
        </div>
      )}

      {/* 6) Live Room Viewer Modal (최대 화면비율 영상 & 우측 채팅방 & 3D 선물 시스템) */}
      {/* Market Product Detail Modal (통신판매 규정 준수 상세페이지) */}
      <MarketProductDetailModal
        product={selectedProductDetail}
        isOpen={!!selectedProductDetail}
        onClose={() => setSelectedProductDetail(null)}
        onBuy={handleBuyProductInModal}
        onEdit={(prod) => {
          setSelectedProductDetail(null)
          setEditingMarketProduct(prod)
          setIsProductCreateModalOpen(true)
        }}
      />

      
      {/* ⛔ 서비스 이용 제한 (이용 정지 / 영구 차단) 안내 모달 */}
      <Dialog open={isBannedModalOpen} onOpenChange={(open: boolean) => !open && closeBannedModal()}>
        <DialogContent className="max-w-md bg-white border-rose-200">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-rose-600 font-black text-base">
              <AlertCircle className="h-5 w-5" />
              <span>서비스 이용 제한 안내</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-600">
              해당 계정은 모꼬 서비스 운영정책 위반으로 인해 서비스 이용이 제한되었습니다.
            </DialogDescription>
          </DialogHeader>

          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-100 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500 font-medium">제재 구분</span>
              <span className="font-extrabold text-rose-700">이용 정지 / 세션 만료</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 font-medium">제재 사유</span>
              <span className="font-bold text-slate-800">{banInfo?.reason || '모꼬 서비스 이용약관 및 운영정책 위반'}</span>
            </div>
            <p className="text-[11px] text-rose-800 pt-1.5 border-t border-rose-200/60 leading-relaxed">
              1:1 수다방, 라이브 방송, 대화 및 마켓 상품 등록이 전면 차단되었습니다. 정지 기간 종료 후 정상 이용 가능하며, 관련 소명 및 문의는 고객센터 1:1 문의를 이용해 주세요.
            </p>
          </div>

          <DialogFooter>
            <Button
              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs"
              onClick={closeBannedModal}
            >
              확인
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Market Product Create Modal (C2C 중고 & B2C 마켓/공구 등록 시스템 및 실시간 수정) */}
      <MarketProductCreateModal
        isOpen={isProductCreateModalOpen}
        onClose={() => {
          setIsProductCreateModalOpen(false)
          setEditingMarketProduct(null)
        }}
        userRole={role}
        onSubmit={handleCreateProductSubmit}
        editProduct={editingMarketProduct}
      />

      {activeLiveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-2 sm:p-4 lg:p-6 animate-in fade-in duration-200">
          <div className="relative w-full max-w-[1360px] h-[92vh] max-h-[920px] rounded-3xl bg-slate-950 text-white shadow-2xl border border-slate-800/90 overflow-hidden flex flex-col md:flex-row">
            
            {/* [좌측: 최대 영상 비율 라이브 비디오 플레이어 화면] */}
            <div className="relative flex-1 bg-black flex items-center justify-center overflow-hidden h-full select-none">
              {/* 은은한 앰비언트 백그라운드 블러 글로우 */}
              <div
                className="absolute inset-0 bg-cover bg-center filter blur-3xl opacity-30 scale-125 pointer-events-none"
                style={{ backgroundImage: `url(${activeLiveModal.coverUri || activeLiveModal.coverUrl || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500'})` }}
              />
              <div className="absolute inset-0 bg-black/60 pointer-events-none" />

              {/* 9:16 모바일 라이브 본래 비율을 온전히 살린 대형 비디오 캔버스 컨테이너 */}
              <div
                onClick={resumeLiveMediaPlayback}
                onTouchStart={resumeLiveMediaPlayback}
                className="relative h-full aspect-[9/16] max-w-full flex items-center justify-center overflow-hidden bg-slate-950 shadow-2xl ring-1 ring-white/10 cursor-pointer"
              >
                {/* 📺 방송 종료 시 안내 오버레이 */}
                {isLiveEnded && (
                  <div className="absolute inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center text-white space-y-4 animate-in fade-in zoom-in-95 duration-200">
                    <div className="h-20 w-20 rounded-full bg-rose-500/20 border-2 border-rose-500/40 flex items-center justify-center text-4xl shadow-xl shadow-rose-950">
                      📺
                    </div>
                    <div className="space-y-1.5 max-w-sm">
                      <h3 className="font-black text-xl text-white">라이브 방송이 종료되었습니다</h3>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {liveEndedReason || '호스트가 방송을 종료했습니다. 시청해 주셔서 감사합니다.'}
                      </p>
                    </div>
                    <Button
                      onClick={() => {
                        setIsLiveEnded(false)
                        setActiveLiveModal(null)
                      }}
                      className="bg-[#FF3B6B] hover:bg-[#E02958] text-white font-extrabold text-sm px-7 py-2.5 rounded-full shadow-lg transition-transform active:scale-95"
                    >
                      확인 (홈으로 이동)
                    </Button>
                  </div>
                )}
                {/* Agora Remote WebRTC Live Video Layer (원격 호스트 카메라 영상 실시간 바인딩) */}
                <div
                  ref={modalAgoraContainerRef}
                  className={`absolute inset-0 z-10 w-full h-full overflow-hidden [&_video]:w-full [&_video]:h-full [&_video]:object-cover ${
                    isAgoraStreaming ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  } transition-opacity duration-300`}
                />

                {/* 실시간 온에어 라이브 비디오 스트림 캔버스 (웹 시청자 브라우저 정책 준수: muted 자동재생) */}
                <video
                  ref={modalVideoRef}
                  src={activeLiveModal.streamVideoUri || 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4'}
                  autoPlay
                  loop
                  muted
                  playsInline
                  poster={activeLiveModal.coverUri || activeLiveModal.coverUrl || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500'}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/60 pointer-events-none" />

                {/* 상단 오버레이 헤더 (LIVE 배지, 시청자 수, 방송자) */}
                <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between z-20">
                  <div className="flex items-center gap-2">
                    <Badge className="bg-rose-600 text-white font-extrabold border-none text-[10px] px-2.5 py-1 shadow-md flex items-center gap-1.5">
                      <span className="flex h-2 w-2 rounded-full bg-white animate-ping" />
                      LIVE ON-AIR
                    </Badge>
                    <span className="text-xs text-white/95 font-bold bg-black/40 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/10 flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-rose-400" />
                      시청자 {activeLiveModal.viewerCount.toLocaleString()}명
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] bg-black/50 text-slate-300 font-bold px-2 py-0.5 rounded-md border border-white/10">
                      HD 720p
                    </span>
                    <Link
                      href={`/web/live/${activeLiveModal.id}`}
                      target="_blank"
                      className="text-[10px] bg-rose-600/90 hover:bg-rose-600 text-white font-bold px-2 py-0.5 rounded-md flex items-center gap-1 transition shadow-xs"
                      title="전체 화면 WebRTC 플레이어로 시청"
                    >
                      <Maximize2 className="h-3 w-3" />
                      전체화면
                    </Link>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        setIsLiveMuted((prev) => !prev)
                      }}
                      className="h-7 w-7 rounded-full bg-black/50 hover:bg-black/80 flex items-center justify-center text-white/90 border border-white/10 transition-colors"
                    >
                      {isLiveMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>

                {/* ✨ 3D 모꼬 선물 전체 화면 애니메이션 이펙트 (GiftEffectOverlay VIP 반응형 지원) */}
                {liveGiftEffect && (
                  <div className={`absolute inset-0 z-30 flex flex-col items-center justify-center p-6 text-center pointer-events-none animate-in fade-in zoom-in-75 duration-300 ${
                    liveGiftEffect.amount >= 30000
                      ? 'bg-gradient-to-b from-amber-950/80 via-black/85 to-purple-950/80'
                      : 'bg-black/70 backdrop-blur-xs'
                  }`}>
                    {/* VIP 대형 축제 이펙트인 경우 상단 엠블럼 */}
                    {liveGiftEffect.amount >= 30000 && (
                      <div className="mb-2 px-3.5 py-1 rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-slate-950 text-[10px] font-black uppercase tracking-widest shadow-[0_0_20px_rgba(251,191,36,0.8)] animate-pulse">
                        👑 VIP SUPER SPECIAL GIFT 👑
                      </div>
                    )}

                    <div className="relative mb-3">
                      <span className={`block drop-shadow-[0_10px_25px_rgba(0,0,0,0.8)] animate-bounce ${
                        liveGiftEffect.amount >= 30000 ? 'text-8xl sm:text-9xl scale-110' : 'text-7xl sm:text-8xl'
                      }`}>
                        {liveGiftEffect.icon}
                      </span>
                      <span className="absolute -top-6 -right-6 text-5xl animate-spin">✨</span>
                      <span className="absolute -bottom-4 -left-6 text-5xl animate-ping">🎆</span>
                      <span className="absolute -top-4 -left-4 text-4xl animate-bounce">🪙</span>
                      {liveGiftEffect.amount >= 30000 && (
                        <>
                          <span className="absolute top-1/2 -right-10 text-4xl animate-bounce">🎉</span>
                          <span className="absolute top-1/2 -left-10 text-4xl animate-bounce">🎊</span>
                        </>
                      )}
                    </div>

                    <div className="bg-black/60 backdrop-blur-md px-4 py-1.5 rounded-full border border-amber-400/50 mb-2 shadow-lg">
                      <span className="text-[11px] font-extrabold text-amber-300">
                        🎉 {liveGiftEffect.sender}님의 정성 가득 모꼬 선물!
                      </span>
                    </div>

                    <h3 className={`font-black text-transparent bg-clip-text drop-shadow-lg ${
                      liveGiftEffect.amount >= 30000
                        ? 'text-3xl sm:text-4xl bg-gradient-to-r from-yellow-300 via-amber-200 to-yellow-400 shadow-[0_0_30px_rgba(250,204,21,0.5)]'
                        : 'text-2xl sm:text-3xl bg-gradient-to-r from-amber-300 via-pink-400 to-rose-400'
                    }`}>
                      {liveGiftEffect.name}
                    </h3>

                    <p className="text-xs sm:text-sm text-white/95 mt-1.5 max-w-sm drop-shadow-md leading-snug font-medium">
                      {liveGiftEffect.description}
                    </p>

                    <Badge className={`mt-3 text-white font-black text-xs px-5 py-1.5 border-none shadow-2xl ${
                      liveGiftEffect.amount >= 30000
                        ? 'bg-gradient-to-r from-yellow-500 via-amber-500 to-orange-500 ring-2 ring-yellow-300/80'
                        : 'bg-gradient-to-r from-pink-500 via-rose-500 to-amber-500'
                    }`}>
                      +{liveGiftEffect.amount.toLocaleString()} 꿀떡 후원 완료
                    </Badge>
                  </div>
                )}

                {/* 플로팅 하트 애니메이션 (응원 터치 시) */}
                {floatingHearts.map((h) => (
                  <div
                    key={h.id}
                    style={{ left: `${h.left}%`, color: h.color }}
                    className="absolute bottom-28 text-3xl pointer-events-none animate-float-heart drop-shadow-md z-25"
                  >
                    💖
                  </div>
                ))}

                {/* 🔴 {activeLiveModal.pinnedProduct.type === 'USED' ? '🏷️ 호스트 중고 매물' : '🛍️ 방송 단독 핀 특가 상품'} (In-stream Pinned Commerce Card) */}
                {activeLiveModal.pinnedProduct && (
                  <>
                    {!isPinnedProductMinimized ? (
                      <div className="absolute bottom-3 left-3 right-3 sm:bottom-4 sm:left-4 sm:right-4 z-20 flex items-center gap-2.5 sm:gap-3 rounded-2xl bg-white/95 p-2.5 sm:p-3 text-slate-900 shadow-2xl backdrop-blur-md border border-white/60 animate-in slide-in-from-bottom-2 duration-200">
                        {/* 엄격하게 고정된 썸네일 이미지 크기 (56x56 px, 어떤 비율의 사진도 왜곡 없이 커버) */}
                        <div className="relative w-14 h-14 min-w-[56px] min-h-[56px] max-w-[56px] max-h-[56px] rounded-xl overflow-hidden bg-slate-100 border border-slate-200/80 shrink-0">
                          <img
                            src={activeLiveModal.pinnedProduct.image}
                            alt={activeLiveModal.pinnedProduct.title}
                            className="w-full h-full object-cover"
                            style={{ width: '56px', height: '56px', minWidth: '56px', minHeight: '56px', objectFit: 'cover' }}
                          />
                          <span className="absolute top-1 left-1 flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500" />
                          </span>
                        </div>

                        {/* 상품 정보 영역 */}
                        <div className="flex-1 min-w-0 pr-1">
                          <div className="flex items-center gap-1.5 leading-none">
                            <span className="text-[10px] font-extrabold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded-md border border-rose-200/60 whitespace-nowrap">
                              {activeLiveModal.pinnedProduct.type === 'USED' ? '🏷️ 호스트 매물' : '🛍️ 방송 단독 특가'}
                            </span>
                            <span className="text-[10px] text-slate-400 font-medium whitespace-nowrap">무료배송</span>
                          </div>
                          <h4 className="text-xs font-bold text-slate-900 truncate leading-tight mt-1" title={activeLiveModal.pinnedProduct.title}>
                            {activeLiveModal.pinnedProduct.title}
                          </h4>
                          <div className="flex items-baseline gap-1 mt-0.5">
                            <span className="text-sm font-black text-slate-950 font-mono tracking-tight">
                              {activeLiveModal.pinnedProduct.price.toLocaleString()}원
                            </span>
                            {activeLiveModal.pinnedProduct.originalPrice && activeLiveModal.pinnedProduct.originalPrice > activeLiveModal.pinnedProduct.price && (
                              <span className="text-[10px] text-slate-400 line-through font-mono">
                                {activeLiveModal.pinnedProduct.originalPrice.toLocaleString()}원
                              </span>
                            )}
                          </div>
                        </div>

                        {/* 액션 버튼 및 접기 버튼 */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            onClick={() => {
                              requireAuth(() => {
                                setCheckoutTarget({
                                  title: activeLiveModal.pinnedProduct!.title,
                                  price: activeLiveModal.pinnedProduct!.price,
                                  shippingFee: 3000,
                                  image: activeLiveModal.pinnedProduct!.image,
                                })
                                setIsCheckoutOpen(true)
                              })
                            }}
                            className="bg-gradient-to-r from-[#FF3B6B] to-[#8B5CF6] hover:opacity-95 text-white font-black text-xs h-8.5 sm:h-9 px-3 sm:px-3.5 shadow-md shadow-[#FF3B6B]/25 rounded-xl whitespace-nowrap"
                          >
                            즉시 구매
                          </Button>
                          <button
                            onClick={() => setIsPinnedProductMinimized(true)}
                            className="h-7 w-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-400 hover:text-slate-700 flex items-center justify-center transition shrink-0"
                            title="특가 상품 카드 접기"
                          >
                            <ChevronDown className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* 접혔을 때: 방송 화면을 가리지 않는 세련된 플로팅 캡슐 버튼 */
                      <button
                        onClick={() => setIsPinnedProductMinimized(false)}
                        className="absolute bottom-3 left-3 z-20 flex items-center gap-2 rounded-full bg-slate-950/85 hover:bg-slate-900 text-white px-3.5 py-2 shadow-2xl backdrop-blur-md border border-white/20 transition group animate-in fade-in duration-200 hover:scale-105 active:scale-95"
                        title="방송 특가 상품 열기"
                      >
                        <span className="text-sm">🛍️</span>
                        <span className="text-[11px] font-extrabold text-rose-300">방송 특가 상품</span>
                        <span className="text-xs font-black text-amber-300 font-mono">
                          {activeLiveModal.pinnedProduct.price.toLocaleString()}원
                        </span>
                        <ChevronUp className="h-3.5 w-3.5 text-slate-400 group-hover:text-white" />
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* [우측: 실시간 라이브 채팅방 & 3D 선물 후원 시스템] */}
            <div className="w-full md:w-[380px] lg:w-[420px] flex flex-col bg-slate-900/98 border-l border-slate-800 shrink-0 h-full relative">
              {/* (1) 채팅 헤더: 호스트 정보 & 내 보유 포인트 & 닫기(X) 버튼 (충돌 없이 깔끔 분리) */}
              <div className="p-3.5 px-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/90 shrink-0">
                <div 
    onClick={() => openUserProfileModal({
      id: activeLiveModal.id,
      nickname: activeLiveModal.hostNickname,
      avatar: activeLiveModal.hostAvatar,
      region: '서울 강남구',
      isLive: true,
      liveTitle: activeLiveModal.title,
      headline: `모꼬 LIVE에서 "${activeLiveModal.title}" 방송 중입니다 🎙️`,
    })}
    className="flex items-center gap-2.5 min-w-0 cursor-pointer group/modalhost hover:opacity-90"
  >
  <div className="relative">
    <img
      src={activeLiveModal.hostAvatar}
      alt="host"
      className="h-9 w-9 rounded-full object-cover border-2 border-pink-500/60 group-hover/modalhost:ring-2 group-hover/modalhost:ring-pink-400"
    />
    <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 border border-slate-900" />
  </div>
  <div className="min-w-0">
    <div className="flex items-center gap-1.5">
      <span className="font-extrabold text-xs text-white group-hover/modalhost:text-pink-400 transition truncate max-w-[140px]">
        {activeLiveModal.hostNickname}
      </span>
                      {activeLiveModal.broadcastType === 'PRIVATE' ? (
                        <Badge className="bg-purple-600 text-white text-[9px] px-1.5 py-0 font-black border-none">
                          🔒 1:1 프라이빗
                        </Badge>
                      ) : (
                        <Badge className="bg-emerald-600 text-white text-[9px] px-1.5 py-0 font-black border-none">
                          🌐 1:N 대중
                        </Badge>
                      )}
                      <Badge className="bg-purple-900/60 text-purple-300 border border-purple-500/40 text-[9px] px-1.5 py-0 font-bold">
                        크리에이터
                      </Badge>
                    </div>
                    <span className="text-[10px] text-slate-400 block truncate">
                      {activeLiveModal.title}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="bg-slate-800/80 px-2.5 py-1 rounded-xl border border-slate-700/60 text-right">
                    <span className="text-[9px] text-slate-400 block font-semibold leading-tight">내 꿀떡</span>
                    <span className="text-[11px] font-black text-amber-300 leading-tight">
                      {myPoints.toLocaleString()} 개
                    </span>
                  </div>

                  {/* 닫기 버튼: 헤더 우측에 단독 배치하여 어떤 요소와도 겹치지 않음 */}
                  <button
                    onClick={() => setActiveLiveModal(null)}
                    className="h-8 w-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* (2) 실시간 채팅 메시지 스트림 (선물 카드 포함) */}
              <div className="flex-1 p-3.5 overflow-y-auto space-y-2.5 text-xs bg-slate-950/60">
                {liveChatMessages.map((m, i) => (
                  <div key={i} className="animate-in fade-in duration-150">
                    {m.isGift && m.gift ? (
                      /* 선물 전송 카드 말풍선 */
                      <div className="rounded-2xl p-2.5 bg-gradient-to-r from-pink-950/80 via-rose-950/80 to-slate-900 border border-pink-500/40 text-white shadow-md flex items-center justify-between gap-2 my-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-2xl shrink-0">{m.gift.icon}</span>
                          <div className="min-w-0">
                            <span className="text-[10px] text-pink-300 font-bold block truncate">
                              {m.sender}
                            </span>
                            <span className="text-xs font-black text-amber-300 block truncate">
                              {m.gift.name} 선물!
                            </span>
                          </div>
                        </div>
                        <span className="text-[10px] font-black bg-pink-500/30 text-pink-200 px-2 py-0.5 rounded-full shrink-0 border border-pink-400/30">
                          +{m.gift.amount.toLocaleString()} 꿀떡
                        </span>
                      </div>
                    ) : m.isSystem && (m.text?.includes('입장') || (m as any).systemType === 'USER_JOIN' || (m as any).isJoin) ? (
                      /* 시청자 입장 카드 (선물 카드처럼 예쁜 하이라이트 카드 스타일) */
                      <div className="rounded-xl p-2 bg-gradient-to-r from-purple-950/70 via-indigo-950/60 to-slate-900 border border-purple-500/40 text-white shadow-sm flex items-center gap-2 my-1 animate-in fade-in duration-200">
                        <div className="w-5 h-5 rounded-full bg-purple-500/20 border border-purple-400/40 flex items-center justify-center shrink-0 text-xs">
                          👋
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="font-extrabold text-purple-300 mr-1 text-xs">
                            {((m as any).nickname || (m.sender !== '시스템' ? m.sender : '') || m.text?.replace(/^[✨👋\s]+/, '').replace(/님이.*$/, '').trim() || '시청자').replace(/\(시청자\)$/, '').trim()}
                          </span>
                          <span className="text-slate-300 text-[11px]">님이 입장하셨습니다 ✨</span>
                        </div>
                      </div>
                    ) : m.isSystem ? (
                      /* 시스템 공지 */
                      <div className="bg-blue-950/40 border border-blue-800/40 rounded-xl p-2 text-blue-300 text-[11px] leading-relaxed">
                        <span className="font-bold text-blue-400 mr-1.5">[공지]</span>
                        {m.text}
                      </div>
                    ) : (
                      /* 일반 유저 및 스트리머 채팅 구분 (방장은 황금빛 앰버/골드, 선물은 핑크/로즈로 100% 구분) */
                      (() => {
                        const isStreamer = m.isHost || m.sender?.includes('호스트') || m.sender?.includes('방장') || (activeLiveModal?.hostNickname && m.sender === activeLiveModal.hostNickname) || ((activeLiveModal as any)?.host?.name && m.sender === (activeLiveModal as any).host.name) || ((activeLiveModal as any)?.host?.nickname && m.sender === (activeLiveModal as any).host.nickname)
                        return (
                          <div className={`p-2 rounded-xl leading-snug transition-all ${
                            isStreamer
                              ? 'bg-gradient-to-r from-amber-950/80 via-yellow-950/60 to-slate-900 border border-amber-500/70 shadow-lg text-white my-1'
                              : 'bg-slate-900/60 border border-slate-800/60 text-slate-200 my-0.5'
                          }`}>
                            <div className="flex items-center gap-1.5 mb-0.5">
                              {isStreamer && (
                                <span className="bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-black text-[9px] px-1.5 py-0.5 rounded shadow-sm">
                                  👑 방장
                                </span>
                              )}
                              <span className={`font-black ${isStreamer ? 'text-amber-300 text-xs' : 'text-sky-400 font-bold'}`}>
                                {m.sender}:
                              </span>
                              {m.time && <span className={`text-[9px] shrink-0 ml-auto ${isStreamer ? 'text-amber-400/60' : 'text-slate-500'}`}>{m.time}</span>}
                            </div>
                            <div className={`break-words ${isStreamer ? 'text-amber-50 font-semibold' : 'text-slate-200'}`}>
                              {m.text}
                            </div>
                          </div>
                        )
                      })()
                    )}
                  </div>
                ))}
                <div ref={liveChatEndRef} />
              </div>

              {/* (3) 🎁 폰 선물함과 100% 동일한 3D 선물 선택 바텀 트레이 */}
              {isLiveGiftPickerOpen && (
                <div className="absolute inset-x-0 bottom-16 bg-slate-950/95 border-t border-pink-500/30 p-3.5 space-y-3 z-40 backdrop-blur-md shadow-2xl animate-in slide-in-from-bottom duration-200">
                  <div className="flex items-center justify-between pb-1 border-b border-slate-800">
                    <div className="flex items-center gap-1.5">
                      <Gift className="h-4 w-4 text-pink-400" />
                      <span className="font-extrabold text-xs text-white">
                        모꼬 3D 라이브 선물상자
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold text-amber-300 bg-amber-950/60 px-2 py-0.5 rounded-full border border-amber-500/30">
                        보유 {myPoints.toLocaleString()} 개
                      </span>
                      <button
                        onClick={() => setIsLiveGiftPickerOpen(false)}
                        className="h-6 w-6 rounded-full hover:bg-slate-800 flex items-center justify-center text-slate-400"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* 카테고리 탭 */}
                  <div className="flex items-center gap-1 text-[10px] font-bold">
                    {[
                      { key: 'all', label: '전체' },
                      { key: 'mocco_special', label: '3D 모꼬' },
                      { key: 'mocco_vip', label: 'VIP 모꼬' },
                    ].map((cat) => (
                      <button
                        key={cat.key}
                        onClick={() => setLiveGiftCategory(cat.key as any)}
                        className={`px-2.5 py-1 rounded-lg transition-colors ${
                          liveGiftCategory === cat.key
                            ? 'bg-gradient-to-r from-pink-500 to-rose-600 text-white'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  {/* 선물 그리드 */}
                  <div className="grid grid-cols-2 gap-2 overflow-y-auto max-h-[220px] pr-1">
                    {adminGifts
                      .filter((g) => {
                        if (liveGiftCategory === 'all') return true
                        if (liveGiftCategory === 'mocco_special') return g.category === 'mocco_special' || g.category === 'special'
                        if (liveGiftCategory === 'mocco_vip') return g.category === 'mocco_vip' || g.category === 'vip'
                        return g.category === liveGiftCategory
                      })
                      .map((gift) => (
                        <div
                          key={gift.id}
                          onClick={() => handleSendLiveGiftItem(gift)}
                          className="group p-2.5 rounded-2xl border border-slate-800 bg-slate-900/80 hover:bg-pink-950/40 hover:border-pink-500/60 transition-all cursor-pointer text-left space-y-1 flex flex-col justify-between"
                        >
                          <div className="flex items-center justify-between">
                            {gift.thumbnailUrl && (gift.thumbnailUrl.startsWith('http://') || gift.thumbnailUrl.startsWith('https://')) ? (
                              <img src={gift.thumbnailUrl} alt={gift.name} className="h-7 w-7 rounded-full object-cover group-hover:scale-110 transition-transform shadow-xs" />
                            ) : (
                              <span className="text-2xl group-hover:scale-110 transition-transform">{gift.icon || '🎁'}</span>
                            )}
                            <span className="text-[10px] font-black text-amber-300 bg-amber-950/60 px-1.5 py-0.2 rounded border border-amber-500/20">
                              {gift.pricePoints.toLocaleString()} 꿀떡
                            </span>
                          </div>
                          <div>
                            <h6 className="font-bold text-[11px] text-white truncate">
                              {gift.name}
                            </h6>
                            <p className="text-[9px] text-slate-400 line-clamp-1">
                              {gift.description}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            className="w-full h-5 text-[9px] bg-gradient-to-r from-pink-500 to-rose-600 hover:from-pink-600 hover:to-rose-700 text-white font-bold rounded-lg mt-1"
                          >
                            선물하기
                          </Button>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* (4) 하단 실시간 채팅 & 선물 & 응원 툴바 */}
              <div className="p-3 border-t border-slate-800 bg-slate-900/90 flex items-center gap-2 shrink-0">
                {/* 🎁 선물하기 버튼 (선물함 열기) */}
                <Button
                  onClick={() => setIsLiveGiftPickerOpen((prev) => !prev)}
                  size="sm"
                  className="bg-gradient-to-r from-pink-500 to-rose-600 hover:from-pink-600 hover:to-rose-700 text-white font-bold text-xs h-9 px-3 rounded-xl shrink-0 shadow-md flex items-center gap-1"
                >
                  <Gift className="h-3.5 w-3.5" />
                  <span>선물</span>
                </Button>

                {/* 💖 라이브 응원 하트 버튼 */}
                <button
                  onClick={handleSendFloatingHeart}
                  className="h-9 w-9 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-rose-400 hover:text-rose-300 border border-slate-700/60 shrink-0 transition-transform active:scale-90"
                  title="라이브 응원하기"
                >
                  <Heart className="h-4 w-4 fill-rose-500" />
                </button>

                {/* 채팅 입력창 */}
                <Input
                  value={liveChatInput}
                  onChange={(e) => setLiveChatInput(e.target.value)}
                  placeholder="실시간 댓글 남기기..."
                  className="text-xs bg-slate-800/90 border-slate-700 text-white rounded-xl h-9 placeholder:text-slate-500 focus-visible:ring-1 focus-visible:ring-pink-500"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSendLiveChat()
                  }}
                />

                {/* 전송 버튼 */}
                <Button
                  onClick={handleSendLiveChat}
                  size="sm"
                  className="bg-rose-600 hover:bg-rose-700 text-white text-xs h-9 w-9 p-0 shrink-0 rounded-xl shadow-md"
                >
                  <Send className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 7) Used Product Detail Modal */}
      {selectedUsedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="relative w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl border space-y-4 max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setSelectedUsedItem(null)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="aspect-square w-full rounded-2xl overflow-hidden bg-slate-100">
              <img
                src={selectedUsedItem.images[0]}
                alt={selectedUsedItem.title}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img
                  src={selectedUsedItem.sellerAvatar}
                  alt="avatar"
                  className="w-10 h-10 rounded-full object-cover shrink-0" style={{ width: 40, height: 40, minWidth: 40, minHeight: 40, objectFit: "cover" }}
                />
                <div>
                  <h4 className="font-bold text-xs text-slate-900">
                    {selectedUsedItem.sellerNickname}
                  </h4>
                  <span className="text-[10px] text-muted-foreground">
                    {selectedUsedItem.locationName}
                  </span>
                </div>
              </div>
              <Badge variant="outline" className="text-xs font-bold text-orange-600 border-orange-200">
                매너온도 {selectedUsedItem.mannerTemp}℃
              </Badge>
            </div>

            <div className="space-y-1 pt-1 border-t">
              <h3 className="text-base font-bold text-slate-900">{selectedUsedItem.title}</h3>
              <p className="text-xl font-black text-slate-900">
                {selectedUsedItem.price.toLocaleString()}원
              </p>
            </div>

            <div className="space-y-1">
              <h4 className="text-xs font-bold text-slate-700">상품 상세 설명</h4>
              <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed bg-slate-50/50 p-3 rounded-xl border">
                {selectedUsedItem.description}
              </p>
            </div>

            {/* Korean Legal & Escrow Guide Banner */}
            <div className="rounded-xl bg-orange-50/70 p-3 border border-orange-200/60 text-[11px] text-orange-950 space-y-1">
              <div className="font-bold text-orange-800 flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-orange-600" />
                에스크로 100% 안심 안전거래
              </div>
              <p>• 직거래 및 택배 거래 시 모꼬 에스크로 안전결제를 이용하시면 구매확정 시까지 대금이 안전하게 보관됩니다.</p>
              <p>• 에스크로 안전결제 이용 시 구매자가 최종 물품을 확인하고 [구매확정]을 완료해야 판매자에게 정산금이 전달됩니다.</p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <Button
                onClick={() => {
                  requireAuth(() => {
                    const target = selectedUsedItem
                    setSelectedUsedItem(null)
                    // Open Chat with seller
                    const existing = chatRooms.find((r) => r.targetNickname.includes(target.sellerNickname))
                    if (existing) {
                      setActiveChatRoom(existing)
                    } else {
                      const newRoom: ChatRoomItem = {
                        id: 'chat-used-' + Date.now(),
                        type: 'MARKET',
                        targetNickname: target.sellerNickname,
                        targetAvatar: target.sellerAvatar,
                        lastMessage: '상품 문의드립니다!',
                        lastTime: '방금',
                        unreadCount: 0,
                        productInfo: {
                          id: target.id,
                          title: target.title,
                          price: target.price,
                          image: target.images[0],
                        },
                        messages: [
                          {
                            id: 'msg-used-1',
                            senderId: 'me',
                            senderNickname: '나',
                            text: `안녕하세요! 등록하신 '${target.title}' 상품 문의드립니다.`,
                            time: '방금',
                            isMe: true,
                          },
                        ],
                      }
                      setChatRooms([newRoom, ...chatRooms])
                      setActiveChatRoom(newRoom)
                    }
                    setActiveTab('CHAT')
                    setChatSubTab('CHATS')
                    toast({
                      title: '💬 1:1 대화방 연결',
                      description: `${target.sellerNickname} 님과의 대화창으로 이동했습니다.`,
                    })
                  })
                }}
                variant="outline"
                className="text-xs font-bold h-10 border-blue-200 text-blue-700 bg-blue-50/50 rounded-xl"
              >
                <MessageCircle className="h-4 w-4 mr-1.5" />
                판매자와 1:1 채팅
              </Button>

              <Button
                onClick={() => {
                  requireAuth(() => {
                    setCheckoutTarget({
                      title: selectedUsedItem.title,
                      price: selectedUsedItem.price,
                      shippingFee: 0,
                      image: selectedUsedItem.images[0],
                      isUsed: true,
                    })
                    setSelectedUsedItem(null)
                    setIsCheckoutOpen(true)
                  })
                }}
                className="bg-gradient-to-r from-[#FF3B6B] to-[#8B5CF6] hover:opacity-90 text-white font-bold text-xs h-10 shadow-md shadow-[#FF3B6B]/20 rounded-xl"
              >
                <ShieldCheck className="h-4 w-4 mr-1.5" />
                에스크로 안전구매
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 8) Market Product Detail Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="relative w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl border space-y-4 max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setSelectedProduct(null)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="aspect-square w-full rounded-2xl overflow-hidden bg-slate-100">
              <img
                src={selectedProduct.images[0]}
                alt={selectedProduct.title}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="space-y-1">
              <span className="text-xs text-muted-foreground">{selectedProduct.sellerName}</span>
              <h2 className="text-base font-bold text-slate-900">{selectedProduct.title}</h2>
              <div className="flex items-baseline gap-2 pt-1">
                {selectedProduct.originalPrice && (
                  <span className="text-xs text-slate-400 line-through">
                    {selectedProduct.originalPrice.toLocaleString()}원
                  </span>
                )}
                <span className="text-xl font-extrabold text-slate-900">
                  {selectedProduct.price.toLocaleString()}원
                </span>
                <span className="text-xs text-muted-foreground">
                  배송비: {selectedProduct.shippingFee === 0 ? '무료' : `${selectedProduct.shippingFee.toLocaleString()}원`}
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border">
              {selectedProduct.description}
            </p>

            {/* Korean E-commerce Law Notice */}
            <div className="rounded-xl bg-emerald-50/70 p-3 border border-emerald-200/60 text-[11px] text-emerald-950 space-y-1">
              <div className="font-bold text-emerald-800 flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                전자상거래법 소비자 보호 규정 준수
              </div>
              <p>• 전자상거래법 제17조에 따라 상품 수령 후 7일 이내 청약철회(반품/환불)가 가능합니다. (단, 신선식품 등 시간 경과 시 재판매가 곤란한 재화는 예외 적용)</p>
              <p>• 결제 대금은 구매자가 구매확정 시까지 토스페이먼츠 에스크로 계좌에 안전하게 예치됩니다.</p>
            </div>

            <div className="flex items-center justify-between py-2 border-y text-xs">
              <span className="font-semibold text-slate-700">주문 수량</span>
              <div className="flex items-center gap-3">
                <Button
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  variant="outline"
                  size="sm"
                  className="h-7 w-7 p-0 rounded-lg"
                >
                  -
                </Button>
                <span className="font-bold text-sm">{quantity}</span>
                <Button
                  onClick={() => setQuantity(quantity + 1)}
                  variant="outline"
                  size="sm"
                  className="h-7 w-7 p-0 rounded-lg"
                >
                  +
                </Button>
              </div>
            </div>

            <Button
              onClick={() => {
                requireAuth(() => {
                  setCheckoutTarget({
                    title: selectedProduct.title,
                    price: selectedProduct.price * quantity,
                    shippingFee: selectedProduct.shippingFee,
                    image: selectedProduct.images[0],
                  })
                  setSelectedProduct(null)
                  setIsCheckoutOpen(true)
                })
              }}
              className="w-full bg-gradient-to-r from-[#FF3B6B] to-[#8B5CF6] hover:opacity-90 text-white font-bold text-xs h-10 shadow-md shadow-[#FF3B6B]/20 rounded-xl"
            >
              에스크로 안전결제 주문하기 (총 {(selectedProduct.price * quantity + selectedProduct.shippingFee).toLocaleString()}원)
            </Button>
          </div>
        </div>
      )}

      {/* 9) Checkout Modal (에스크로 결제 & 미성년자 고지 포함) */}
      {isCheckoutOpen && checkoutTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border space-y-4">
            <button
              onClick={() => setIsCheckoutOpen(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
                모꼬 에스크로 안전결제 주문
              </h3>
              <p className="text-xs text-muted-foreground">
                구매 확정 시까지 결제 대금이 플랫폼(토스페이먼츠)에 안전하게 보관됩니다.
              </p>
            </div>

            <div className="flex items-center gap-3 bg-slate-50 p-3 rounded-2xl border">
              <img
                src={checkoutTarget.image}
                alt="target"
                className="h-12 w-12 rounded-xl object-cover"
              />
              <div className="flex-1 min-w-0">
                <h4 className="text-xs font-bold text-slate-900 truncate">
                  {checkoutTarget.title}
                </h4>
                <p className="text-sm font-extrabold text-slate-900">
                  {(checkoutTarget.price + checkoutTarget.shippingFee).toLocaleString()}원
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">받는 분 성함</label>
                  <Input
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    className="text-xs rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">연락처</label>
                  <Input
                    value={buyerPhone}
                    onChange={(e) => setBuyerPhone(e.target.value)}
                    className="text-xs rounded-xl"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">배송지 주소</label>
                <Input
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  className="text-xs rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">결제 수단</label>
                <div className="grid grid-cols-3 gap-2">
                  <Button
                    type="button"
                    onClick={() => setPayMethod('CARD')}
                    variant={payMethod === 'CARD' ? 'default' : 'outline'}
                    size="sm"
                    className="text-xs h-8 rounded-xl"
                  >
                    신용/체크카드
                  </Button>
                  <Button
                    type="button"
                    onClick={() => setPayMethod('TOSS_PAY')}
                    variant={payMethod === 'TOSS_PAY' ? 'default' : 'outline'}
                    size="sm"
                    className="text-xs h-8 rounded-xl"
                  >
                    토스페이
                  </Button>
                  <Button
                    type="button"
                    onClick={() => setPayMethod('KAKAO_PAY')}
                    variant={payMethod === 'KAKAO_PAY' ? 'default' : 'outline'}
                    size="sm"
                    className="text-xs h-8 rounded-xl"
                  >
                    카카오페이
                  </Button>
                </div>
              </div>

              {/* Korean Consumer Protection Notice */}
              <div className="rounded-xl bg-slate-50 p-2.5 border text-[10px] text-slate-500 space-y-0.5">
                <p>• <strong>에스크로 보호</strong>: 구매확정 전까지 결제 대금이 안전하게 예치됩니다.</p>
                <p>• <strong>미성년자 결제 안내</strong>: 미성년자가 법정대리인의 동의 없이 구매한 경우 취소할 수 있습니다.</p>
              </div>
            </div>

            <Button
              onClick={handleExecutePayment}
              disabled={isProcessingPay}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs h-10 rounded-xl"
            >
              {isProcessingPay ? '안전결제 승인 진행 중...' : `총 ${(checkoutTarget.price + checkoutTarget.shippingFee).toLocaleString()}원 결제하기`}
            </Button>
          </div>
        </div>
      )}

      {/* 10) New Used Item Modal */}
      {isNewUsedModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border space-y-4">
            <button
              onClick={() => setIsNewUsedModalOpen(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900">
                🥕 중고물품 판매글 작성
              </h3>
              <p className="text-xs text-muted-foreground">
                이웃과 거래할 물품의 정보를 등록하면 즉시 중고마켓에 게시됩니다.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">상품명</label>
                <Input
                  value={newUsedTitle}
                  onChange={(e) => setNewUsedTitle(e.target.value)}
                  placeholder="예: 아이폰 14 128GB 블루"
                  className="text-xs rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">희망 판매가격 (원)</label>
                  <Input
                    value={newUsedPrice}
                    onChange={(e) => setNewUsedPrice(e.target.value)}
                    placeholder="예: 450000"
                    className="text-xs rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">카테고리</label>
                  <select
                    value={newUsedCategory}
                    onChange={(e) => setNewUsedCategory(e.target.value)}
                    className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
                  >
                    {getCategoriesForContext('USED').map((cat) => (
                      <option key={cat.code} value={cat.code}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">희망 거래 장소/지역</label>
                <Input
                  value={newUsedLocation}
                  onChange={(e) => setNewUsedLocation(e.target.value)}
                  placeholder="예: 서울 강남구 역삼역 3번출구"
                  className="text-xs rounded-xl"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">상품 상세 설명</label>
                <Input
                  value={newUsedDesc}
                  onChange={(e) => setNewUsedDesc(e.target.value)}
                  placeholder="상태, 구매 시기, 네고 여부 등"
                  className="text-xs rounded-xl"
                />
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
                <div>
                  <span className="font-bold text-rose-700">라이브 방송 중 판매 연동</span>
                  <p className="text-[10px] text-rose-600">내 방송 진행 시 화면에 핀(PIN)으로 띄워 실시간 판매합니다.</p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={newUsedAllowLive}
                onChange={(e) => setNewUsedAllowLive(e.target.checked)}
                className="rounded border-rose-400 text-rose-600 w-4 h-4 cursor-pointer"
              />
            </div>

            <Button
              onClick={handleRegisterUsedProduct}
              className="w-full bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs h-9 rounded-xl"
            >
              판매글 등록하기
            </Button>
          </div>
        </div>
      )}

      {/* 11) App Download QR Modal */}
      {isAppDownloadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="relative w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border text-center space-y-4">
            <button
              onClick={() => setIsAppDownloadOpen(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-800">
              <QrCode className="h-8 w-8" />
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900">
                모꼬 (MOCCO) 모바일 앱
              </h3>
              <p className="text-xs text-muted-foreground">
                스마트폰 카메라로 QR 코드를 스캔하여 안드로이드 및 iOS 앱을 즉시 다운로드하세요.
              </p>
            </div>

            <div className="mx-auto flex h-40 w-40 items-center justify-center rounded-2xl bg-slate-50 border p-2">
              <img
                src="https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=https://tokfriends.vercel.app/"
                alt="QR Code"
                className="h-full w-full object-contain"
              />
            </div>

            <p className="text-[11px] text-slate-500">
              라이브 방송 알림 및 1:1 푸시 메시지를 놓치지 마세요!
            </p>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 6. 시연/검수용 플로팅 역할 스위처 (헤더 레이아웃 침범 방지)    */}
      {/* 나중에 삭제 시 아래 한 줄만 지우면 깔끔하게 제거됩니다.        */}
      {/* ========================================================= */}
      
      {/* ========================================================= */}
      {/* Phase 2: 실시간 배송조회 모달                               */}
      {/* ========================================================= */}
      {trackingModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="bg-white text-slate-900 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Truck className="w-5 h-5 text-indigo-600" />
                <h3 className="font-black text-base">실시간 택배 배송조회</h3>
              </div>
              <button
                onClick={() => setTrackingModalOrder(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 운송장 기본정보 */}
            <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">택배사 / 송장번호</span>
                <span className="font-mono font-bold text-slate-900 flex items-center gap-1.5">
                  <span>{trackingModalOrder.courier || 'CJ대한통운'}</span>
                  <span className="text-indigo-600 font-extrabold">{trackingModalOrder.trackingNumber || '5892-0192-4411'}</span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(trackingModalOrder.trackingNumber || '')
                      toast({ title: '운송장번호가 복사되었습니다.' })
                    }}
                    className="p-0.5 text-slate-400 hover:text-slate-700"
                    title="복사"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">배송 상품명</span>
                <span className="font-bold text-slate-800 max-w-[240px] truncate">{trackingModalOrder.title}</span>
              </div>
            </div>

            {/* 4단계 배송 스테퍼 */}
            <div className="py-2">
              <div className="flex items-center justify-between text-center relative">
                <div className="absolute top-1/2 left-6 right-6 h-0.5 bg-slate-200 -translate-y-1/2 -z-0" />
                {[
                  { step: 1, label: '결제완료' },
                  { step: 2, label: '포장/집하' },
                  { step: 3, label: '간선이동' },
                  { step: 4, label: '배송완료' },
                ].map((s) => {
                  const isCurrent =
                    trackingModalOrder.status === 'DELIVERED' || trackingModalOrder.status === 'COMPLETED'
                      ? s.step <= 4
                      : s.step <= 3
                  return (
                    <div key={s.step} className="z-10 bg-white px-2 space-y-1">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center font-black text-xs mx-auto shadow-xs ${
                          isCurrent ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-400 border border-slate-200'
                        }`}
                      >
                        {isCurrent ? <Check className="w-4 h-4" /> : s.step}
                      </div>
                      <span className={`text-[11px] block font-bold ${isCurrent ? 'text-indigo-600' : 'text-slate-400'}`}>
                        {s.label}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* 타임라인 추적 로그 */}
            <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50/60 max-h-48 overflow-y-auto space-y-3 text-xs">
              <div className="flex items-start gap-3">
                <span className="font-mono text-indigo-600 font-bold shrink-0">13:10</span>
                <div>
                  <span className="font-extrabold text-slate-900 block">[배송완료] 고객님 수령 완료</span>
                  <span className="text-[11px] text-slate-500">배송장소: 문 앞 안심 전달 (담당기사: 김철수 010-8888-9999)</span>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="font-mono text-slate-500 shrink-0">08:30</span>
                <div>
                  <span className="font-bold text-slate-800 block">[배달출발] 서울강남영업소 배달 출발</span>
                  <span className="text-[11px] text-slate-500">고객님께 오늘 중으로 배송될 예정입니다.</span>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="font-mono text-slate-400 shrink-0">04:15</span>
                <div>
                  <span className="font-semibold text-slate-700 block">[간선하차] 옥천HUB 터미널 도착 및 분류</span>
                  <span className="text-[11px] text-slate-500">목적지 관할 터미널로 간선상차 이동</span>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="font-mono text-slate-400 shrink-0">전일 18:00</span>
                <div>
                  <span className="font-semibold text-slate-700 block">[집하완료] 입점사 물류센터 인수</span>
                  <span className="text-[11px] text-slate-500">택배 기사 상품 인수 및 바코드 등록</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const url = `https://search.naver.com/search.naver?query=${encodeURIComponent(
                    (trackingModalOrder.courier || '') + ' ' + (trackingModalOrder.trackingNumber || '')
                  )}`
                  window.open(url, '_blank')
                }}
                className="text-xs h-9 font-bold gap-1 text-slate-700"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                네이버 실시간 택배조회
              </Button>
              <Button
                onClick={() => setTrackingModalOrder(null)}
                size="sm"
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs h-9 px-5"
              >
                확인 닫기
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* Phase 2: 안심 구매확정 모달                                  */}
      {/* ========================================================= */}
      {confirmModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="bg-white text-slate-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-indigo-600" />
                <h3 className="font-black text-base">안심 에스크로 구매확정</h3>
              </div>
              <button
                onClick={() => setConfirmModalOrder(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 주문 요약 */}
            <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-200/80">
              <img
                src={confirmModalOrder.image}
                alt={confirmModalOrder.title}
                className="w-14 h-14 rounded-xl object-cover border shrink-0"
              />
              <div className="min-w-0">
                <h5 className="font-extrabold text-sm text-slate-900 truncate">{confirmModalOrder.title}</h5>
                <p className="font-black text-sm text-indigo-600 mt-0.5">
                  {confirmModalOrder.price.toLocaleString()}원
                </p>
              </div>
            </div>

            {/* 꿀떡 리워드 혜택 안내 */}
            <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-2xl p-4 text-xs space-y-2">
              <div className="flex items-center gap-1.5 font-black text-amber-900">
                <Sparkles className="w-4 h-4 text-amber-600" />
                <span>구매확정 시 500원 모꼬 머니(적립금) 즉시 적립!</span>
              </div>
              <p className="text-amber-800 leading-relaxed text-[11px]">
                구매확정을 누르시면 모꼬 안전 에스크로에 보관 중이던 결제대금이 판매자에게 즉시 송금 정산되며, 고객님께는 <strong>500원 모꼬 머니 적립금</strong>가 지급됩니다.
              </p>
              <p className="text-rose-600 font-semibold text-[11px]">
                * 구매확정 이후에는 단순 변심에 의한 환불 및 반품이 제한될 수 있습니다.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmModalOrder(null)}
                className="text-xs h-9 font-bold text-slate-600"
              >
                다음에 하기
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  const targetOrder = confirmModalOrder
                  setMyOrdersList((prev: any[]) =>
                    prev.map((o) =>
                      o.id === targetOrder.id
                        ? { ...o, status: 'COMPLETED', statusText: '구매확정 완료 (정산지급)' }
                        : o
                    )
                  )
                  setMyPoints((prev: number) => prev + 500)
                  setConfirmModalOrder(null)
                  // 즉시 리뷰 모달 연결
                  setReviewModalOrder(targetOrder)
                  setReviewRating(5)
                  setReviewComment('')
                  toast({
                    title: '🎉 구매확정이 완료되었습니다!',
                    description: '판매자에게 정산금이 즉시 지급되었으며, 500원 모꼬 머니 적립금이 지급되었습니다.',
                  })
                }}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs h-9 px-5 shadow-xs"
              >
                구매확정 진행
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* Phase 2: 리뷰/구매후기 작성 모달                             */}
      {/* ========================================================= */}
      {reviewModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="bg-white text-slate-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
                <h3 className="font-black text-base">구매후기 & 만족도 평가</h3>
              </div>
              <button
                onClick={() => setReviewModalOrder(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 상품 요약 */}
            <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-200/80">
              <img
                src={reviewModalOrder.image}
                alt={reviewModalOrder.title}
                className="w-12 h-12 rounded-xl object-cover border shrink-0"
              />
              <div className="min-w-0">
                <h5 className="font-extrabold text-xs text-slate-900 truncate">{reviewModalOrder.title}</h5>
                <span className="text-[11px] text-slate-500 font-semibold">{reviewModalOrder.seller}</span>
              </div>
            </div>

            {/* 별점 선택기 */}
            <div className="text-center py-2 space-y-1.5">
              <span className="text-xs font-bold text-slate-600 block">상품과 배송에 만족하셨나요?</span>
              <div className="flex items-center justify-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    className="p-1 hover:scale-110 transition-transform"
                  >
                    <Star
                      className={`w-7 h-7 ${
                        star <= reviewRating
                          ? 'fill-amber-400 text-amber-400 drop-shadow-xs'
                          : 'fill-slate-200 text-slate-200'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <span className="text-xs font-extrabold text-amber-600">
                {reviewRating === 5
                  ? '최고예요! 아주 만족해요'
                  : reviewRating === 4
                  ? '만족해요! 추천합니다'
                  : reviewRating === 3
                  ? '보통이에요'
                  : '조금 아쉬워요'}
              </span>
            </div>

            {/* 빠른 키워드 태그 선택 */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">이런 점이 좋았어요</label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  '배송이 빨라요 ⚡',
                  '상품이 신선해요 🥗',
                  '포장이 꼼꼼해요 📦',
                  '가성비가 최고예요 💰',
                  '재구매할게요 👍',
                ].map((tag) => {
                  const isSel = selectedReviewTags.includes(tag)
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        setSelectedReviewTags((prev) =>
                          isSel ? prev.filter((t) => t !== tag) : [...prev, tag]
                        )
                      }}
                      className={`px-2.5 py-1 rounded-xl text-xs font-bold transition ${
                        isSel
                          ? 'bg-indigo-600 text-white shadow-2xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {tag}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* 상세 후기 입력 */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">상세 리뷰 작성</label>
              <textarea
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="다른 고객들에게 도움이 될 수 있도록 상품 상태, 크기, 품질에 대해 솔직하게 작성해주세요."
                rows={3}
                className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-3 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setReviewModalOrder(null)}
                className="text-xs h-9 font-bold text-slate-600"
              >
                닫기
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setReviewModalOrder(null)
                  toast({
                    title: '⭐ 리뷰가 소중하게 등록되었습니다!',
                    description: '정성스러운 구매 후기가 다른 이웃들에게 큰 도움이 됩니다. 감사합니다!',
                  })
                }}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs h-9 px-5 shadow-xs"
              >
                리뷰 등록 완료
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* Phase 2: 교환/반품 CS 클레임 접수 모달                       */}
      {/* ========================================================= */}
      {returnModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="bg-white text-slate-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-rose-600" />
                <h3 className="font-black text-base">교환 / 반품 접수 (CS 클레임)</h3>
              </div>
              <button
                onClick={() => setReturnModalOrder(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 상품 정보 */}
            <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-200/80">
              <img
                src={returnModalOrder.image}
                alt={returnModalOrder.title}
                className="w-12 h-12 rounded-xl object-cover border shrink-0"
              />
              <div className="min-w-0">
                <h5 className="font-extrabold text-xs text-slate-900 truncate">{returnModalOrder.title}</h5>
                <span className="font-black text-xs text-slate-900">{returnModalOrder.price.toLocaleString()}원</span>
              </div>
            </div>

            {/* 사유 선택 라디오 */}
            <div className="space-y-2 text-xs">
              <label className="block font-bold text-slate-700">반품 / 교환 사유 선택</label>
              {[
                { id: 'DEFECT', label: '상품 파손 / 하자 / 변질 (판매자 부담 무료 반품)' },
                { id: 'WRONG_DELIVERY', label: '오배송 / 누락 (판매자 부담 무료 재발송)' },
                { id: 'CHANGE_MIND', label: '단순 변심 (왕복 배송비 7,000원 구매자 부담)' },
              ].map((r) => (
                <label
                  key={r.id}
                  className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition ${
                    returnReason === r.id
                      ? 'border-indigo-600 bg-indigo-50/50 text-indigo-900 font-bold'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="return_reason"
                    checked={returnReason === r.id}
                    onChange={() => setReturnReason(r.id)}
                    className="mt-0.5"
                  />
                  <span>{r.label}</span>
                </label>
              ))}
            </div>

            {/* 상세 사유 서술 */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">상세 사유 기재</label>
              <textarea
                value={returnDetailText}
                onChange={(e) => setReturnDetailText(e.target.value)}
                placeholder="불량 또는 파손 상태, 교환 희망 사유를 상세히 입력해 주시면 신속한 처리에 도움이 됩니다."
                rows={3}
                className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-3 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-500"
              />
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-[11px] text-slate-600 space-y-1">
              <div className="flex justify-between">
                <span>환불 수단</span>
                <span className="font-bold text-slate-800">에스크로 결제 수단 승인취소</span>
              </div>
              <div className="flex justify-between">
                <span>회수 주소지</span>
                <span className="font-semibold text-slate-800">기존 배송지로 기사 방문 수거</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setReturnModalOrder(null)}
                className="text-xs h-9 font-bold text-slate-600"
              >
                취소
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  const targetOrder = returnModalOrder
                  setMyOrdersList((prev: any[]) =>
                    prev.map((o) =>
                      o.id === targetOrder.id
                        ? { ...o, status: 'DISPUTED', statusText: '반품/교환 접수 (심사중)' }
                        : o
                    )
                  )
                  setReturnModalOrder(null)
                  toast({
                    title: '⚠️ 교환/반품 CS 접수가 완료되었습니다.',
                    description: '입점사 관리자에게 클레임이 전송되었으며, 기사님 회수 일정이 배정됩니다.',
                  })
                }}
                className="bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs h-9 px-5 shadow-xs"
              >
                접수 신청하기
              </Button>
            </div>
          </div>
        </div>
      )}

      <MoccoPointChargeModal
        isOpen={isPointChargeModalOpen}
        onClose={() => setIsPointChargeModalOpen(false)}
        onSuccess={(chargedPoints, newBalance) => {
          setMyPoints(newBalance);
        }}
      />

      {webPartyModalInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-[#FF3B6B]" />
                <h3 className="text-base font-bold text-slate-900">내 3인 파티 보드 오픈</h3>
              </div>
              <button
                type="button"
                onClick={() => setWebPartyModalInfo(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {webPartyModalInfo.title} 결제가 완료되었습니다. 친구 2명이 초대 링크로 가입 후 본인인증(CI)을 완료하면 즉시 발송이 시작됩니다.
            </p>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-[#FF3B6B] bg-[#FFF0F5] py-3 text-center text-xs font-bold text-[#FF3B6B]">
                나 (결제완료)
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 py-3 text-center text-xs font-semibold text-slate-500">
                빈 슬롯 1
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 py-3 text-center text-xs font-semibold text-slate-500">
                빈 슬롯 2
              </div>
            </div>
            <Button
              type="button"
              onClick={async () => {
                const url = `${typeof window !== 'undefined' ? window.location.origin : 'https://tokfriends.vercel.app'}/web/rewards?party=${webPartyModalInfo.orderNumber}`
                try {
                  await navigator.clipboard.writeText(url)
                  toast({
                    title: '친구 초대 링크 복사 완료',
                    description: '카카오톡 등에 붙여넣어 친구 2명을 초대해주세요.',
                  })
                } catch {
                  toast({ title: '복사 실패', variant: 'destructive' })
                }
              }}
              className="w-full h-11 rounded-xl bg-[#FF3B6B] hover:bg-[#E02956] text-white font-bold text-sm gap-2"
            >
              <Share2 className="w-4 h-4" />
              친구 초대 링크 복사하기
            </Button>
          </div>
        </div>
      )}

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([
            {
              '@context': 'https://schema.org',
              '@type': 'Organization',
              name: '모꼬 MOCCO',
              alternateName: 'MOCCO',
              url: process.env.NEXT_PUBLIC_SITE_URL || 'https://tok-friends-admin.vercel.app',
              description:
                '실시간 라이브 커머스, 친구 초대 100원 3인 파티 공구, 공동구매, 무료 꿀떡 적립 및 주간 기프티콘 래플, 동네 커뮤니티 플랫폼',
            },
            {
              '@context': 'https://schema.org',
              '@type': 'WebSite',
              name: '모꼬 MOCCO',
              alternateName: 'MOCCO',
              url: process.env.NEXT_PUBLIC_SITE_URL || 'https://tok-friends-admin.vercel.app',
              inLanguage: 'ko-KR',
            },
          ]),
        }}
      />
      <RoleSwitcherFloating />
    </div>
  )
}
