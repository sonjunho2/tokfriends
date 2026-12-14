import type { Metadata } from 'next'
import { SITE_URL } from '@/lib/seo-product'

export const metadata: Metadata = {
  title: '진행 중 이벤트 · 100원 공구 · 웰컴 룰렛 · 주간 래플',
  description:
    '모꼬(MOCCO) 통합 이벤트 허브에서 친구 2명 초대 100원 3인 파티 공구, 첫 가입 웰컴 스핀 룰렛, 주간 치킨·커피 기프티콘 래플에 참여하세요.',
  keywords: [
    '모꼬 이벤트',
    '100원 공구',
    '3인 파티 공구',
    '웰컴 룰렛',
    '주간 기프티콘 래플',
    '무료 꿀떡',
  ],
  alternates: {
    canonical: '/web/events',
  },
  openGraph: {
    type: 'website',
    url: `${SITE_URL}/web/events`,
    title: '모꼬 이벤트 허브 · 100원 공구 · 웰컴 룰렛 · 주간 래플 | 모꼬 MOCCO',
    description:
      '친구 2명 초대하면 생필품이 100원! 웰컴 룰렛과 주간 기프티콘 래플 혜택을 모꼬 이벤트 허브에서 바로 확인하세요.',
  },
}

const EVENTS_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  name: '모꼬 MOCCO 진행 중 이벤트',
  description:
    '친구 초대 100원 3인 파티 공구, 첫 가입 웰컴 스핀 룰렛, 주간 기프티콘 래플 이벤트 목록',
  url: `${SITE_URL}/web/events`,
  itemListElement: [
    {
      '@type': 'ListItem',
      position: 1,
      item: {
        '@type': 'Event',
        name: '친구 2명 초대 100원 3인 파티 공구',
        description: '원하는 특가 상품을 고르고 신규 친구 2명을 초대하면 100원에 구매할 수 있는 3인 파티 공동구매 이벤트',
        eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode',
        eventStatus: 'https://schema.org/EventScheduled',
        location: {
          '@type': 'VirtualLocation',
          url: `${SITE_URL}/web/events`,
        },
        organizer: {
          '@type': 'Organization',
          name: '모꼬 MOCCO',
          url: SITE_URL,
        },
      },
    },
    {
      '@type': 'ListItem',
      position: 2,
      item: {
        '@type': 'Event',
        name: '웰컴 스핀 룰렛 & 미션 게이지 이벤트',
        description: '룰렛 스핀과 미션을 완료해 무료 꿀떡 및 기프티콘 보상을 획득하는 이벤트',
        eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode',
        eventStatus: 'https://schema.org/EventScheduled',
        location: {
          '@type': 'VirtualLocation',
          url: `${SITE_URL}/web/events`,
        },
        organizer: {
          '@type': 'Organization',
          name: '모꼬 MOCCO',
          url: SITE_URL,
        },
      },
    },
    {
      '@type': 'ListItem',
      position: 3,
      item: {
        '@type': 'Event',
        name: '주간 꿀떡 기프티콘 캡슐 래플',
        description: '모꼬 캡슐을 열어 응모 티켓과 보너스 꿀떡을 받고 주간 치킨·커피 경품 추첨에 참여하는 이벤트',
        eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode',
        eventStatus: 'https://schema.org/EventScheduled',
        location: {
          '@type': 'VirtualLocation',
          url: `${SITE_URL}/web/events`,
        },
        organizer: {
          '@type': 'Organization',
          name: '모꼬 MOCCO',
          url: SITE_URL,
        },
      },
    },
  ],
}

export default function WebEventsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(EVENTS_JSON_LD) }}
      />
      {children}
    </>
  )
}
