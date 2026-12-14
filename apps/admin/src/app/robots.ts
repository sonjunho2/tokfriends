import type { MetadataRoute } from 'next'

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://tok-friends-admin.vercel.app').replace(/\/$/, '')

const DISALLOW_PATHS = [
  '/dashboard',
  '/seller',
  '/users',
  '/settlement',
  '/market-escrow',
  '/wholesale',
  '/events',
  '/settings',
  '/api-manager',
  '/admin-permissions',
  '/ai-staff',
  '/login',
  '/api',
]

const ALLOW_PATHS = ['/', '/web/', '/market/', '/share/']

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: 'Googlebot',
        allow: ALLOW_PATHS,
        disallow: DISALLOW_PATHS,
      },
      {
        userAgent: 'Yeti',
        allow: ALLOW_PATHS,
        disallow: DISALLOW_PATHS,
      },
      {
        userAgent: 'Bingbot',
        allow: ALLOW_PATHS,
        disallow: DISALLOW_PATHS,
      },
      {
        userAgent: 'GPTBot',
        allow: ALLOW_PATHS,
        disallow: DISALLOW_PATHS,
      },
      {
        userAgent: 'Google-Extended',
        allow: ALLOW_PATHS,
        disallow: DISALLOW_PATHS,
      },
      {
        userAgent: 'PerplexityBot',
        allow: ALLOW_PATHS,
        disallow: DISALLOW_PATHS,
      },
      {
        userAgent: 'ClaudeBot',
        allow: ALLOW_PATHS,
        disallow: DISALLOW_PATHS,
      },
      {
        userAgent: '*',
        allow: ALLOW_PATHS,
        disallow: DISALLOW_PATHS,
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  }
}
