import type { Metadata } from 'next'
import './globals.css'
import { RootClientShell } from '@/components/layout/RootClientShell'

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://tok-friends-admin.vercel.app').replace(/\/$/, '')

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: '모꼬 MOCCO | 라이브 커머스 · 100원 공구 · 동네 친구 리워드 플랫폼',
    template: '%s | 모꼬 MOCCO',
  },
  description:
    '모꼬(MOCCO)에서 실시간 라이브 커머스, 친구 초대 100원 3인 파티 공구, 공동구매, 무료 꿀떡 적립 및 주간 기프티콘 래플, 동네 수다 커뮤니티를 한곳에서 즐겨보세요.',
  keywords: [
    '모꼬',
    'MOCCO',
    '100원 공구',
    '3인 파티 공구',
    '공동구매',
    '라이브 커머스',
    '무료 꿀떡',
    '기프티콘 래플',
    '동네 커뮤니티',
    '소셜 커머스',
  ],
  openGraph: {
    type: 'website',
    locale: 'ko_KR',
    url: SITE_URL,
    siteName: '모꼬 MOCCO',
    title: '모꼬 MOCCO | 라이브 커머스 · 100원 공구 · 동네 친구 리워드 플랫폼',
    description:
      '친구 2명 초대하면 생필품이 100원! 실시간 라이브 커머스, 무료 꿀떡 충전소, 주간 치킨·커피 기프티콘 래플까지 모꼬에서 만나보세요.',
  },
  twitter: {
    card: 'summary_large_image',
    title: '모꼬 MOCCO | 라이브 커머스 · 100원 공구 · 동네 친구 리워드 플랫폼',
    description:
      '친구 2명 초대 100원 3인 파티 공구, 무료 꿀떡 적립, 기프티콘 래플을 모꼬에서 경험하세요.',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  alternates: {
    canonical: '/',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <body className="font-sans">
        <RootClientShell>{children}</RootClientShell>
      </body>
    </html>
  )
}
