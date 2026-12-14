import type { MetadataRoute } from 'next'

export const revalidate = 3600

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://tok-friends-admin.vercel.app').replace(/\/$/, '')
const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'https://tok-friends-api.onrender.com').replace(/\/$/, '')

type RawProductItem = {
  id?: string
  updatedAt?: string
  createdAt?: string
  salesType?: string
}

async function fetchPublicProducts(): Promise<RawProductItem[]> {
  const endpoints = [
    `${API_BASE}/v1/market/products?limit=100`,
    `${API_BASE}/v1/market/normal-products?limit=100`,
  ]
  const map = new Map<string, RawProductItem>()

  await Promise.all(
    endpoints.map(async (url) => {
      try {
        const res = await fetch(url, {
          next: { revalidate: 3600 },
          signal: AbortSignal.timeout(4000),
          headers: { Accept: 'application/json' },
        })
        if (!res.ok) return
        const data = await res.json()
        const list: RawProductItem[] = Array.isArray(data)
          ? data
          : Array.isArray(data?.items)
          ? data.items
          : Array.isArray(data?.data)
          ? data.data
          : Array.isArray(data?.products)
          ? data.products
          : []
        for (const item of list) {
          if (item?.id && item.salesType !== 'EVENT_ONLY') {
            map.set(String(item.id), item)
          }
        }
      } catch {
        // Ignore network/timeout errors during build or runtime fallback
      }
    })
  )

  return Array.from(map.values())
}

function toValidDate(val: unknown, fallback: Date): Date {
  if (!val || (typeof val !== 'string' && typeof val !== 'number')) return fallback
  const parsed = new Date(val)
  return Number.isNaN(parsed.getTime()) ? fallback : parsed
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date()

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/web/market`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/web/events`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/web/giftishow`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
  ]

  try {
    const products = await fetchPublicProducts()
    const productRoutes: MetadataRoute.Sitemap = []

    for (const p of products) {
      if (!p.id) continue
      const lastModified = toValidDate(p.updatedAt ?? p.createdAt, now)
      productRoutes.push(
        {
          url: `${SITE_URL}/market/${encodeURIComponent(p.id)}`,
          lastModified,
          changeFrequency: 'daily',
          priority: 0.8,
        },
        {
          url: `${SITE_URL}/share/market/${encodeURIComponent(p.id)}`,
          lastModified,
          changeFrequency: 'weekly',
          priority: 0.7,
        }
      )
    }

    return [...staticRoutes, ...productRoutes]
  } catch {
    return staticRoutes
  }
}
