export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://tok-friends-admin.vercel.app'
).replace(/\/$/, '')

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || 'https://tok-friends-api.onrender.com'
).replace(/\/$/, '')

export interface SeoProductInfo {
  id: string
  title: string
  description: string
  price: number
  thumbnailUrl?: string
  availability: 'InStock' | 'OutOfStock'
  category?: string
}

export async function fetchSeoProduct(id: string): Promise<SeoProductInfo | null> {
  if (!id) return null
  const encodedId = encodeURIComponent(id)
  const urls = [
    `${API_BASE}/v1/market/products/${encodedId}`,
    `${API_BASE}/v1/market/normal-products/${encodedId}`,
  ]

  for (const url of urls) {
    try {
      const res = await fetch(url, {
        next: { revalidate: 300 },
        signal: AbortSignal.timeout(3500),
        headers: { Accept: 'application/json' },
      })
      if (!res.ok) continue
      const json = await res.json()
      const raw = json?.data ?? json?.product ?? json
      if (!raw || typeof raw !== 'object') continue

      const title = String(raw.name || raw.title || '').trim()
      if (!title) continue

      const rawPrice = raw.isParty100Event
        ? Number(raw.party100Price ?? 100)
        : Number(raw.groupBuyPrice ?? raw.salePrice ?? raw.price ?? 0)
      const price = Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice : 0

      const description =
        String(raw.description || raw.summary || '').trim() ||
        `${title} — 모꼬(MOCCO)에서 합리적인 특가와 공동구매 혜택을 만나보세요.`

      const thumbnailUrl =
        raw.thumbnailUrl ||
        raw.imageUrl ||
        (Array.isArray(raw.images) && raw.images.length > 0 ? raw.images[0] : undefined)

      const stock = typeof raw.stock === 'number' ? raw.stock : 1
      const availability: 'InStock' | 'OutOfStock' = stock > 0 ? 'InStock' : 'OutOfStock'

      return {
        id: String(raw.id || id),
        title,
        description: description.slice(0, 160),
        price,
        thumbnailUrl: typeof thumbnailUrl === 'string' && thumbnailUrl.startsWith('http') ? thumbnailUrl : undefined,
        availability,
        category: typeof raw.category === 'string' ? raw.category : undefined,
      }
    } catch {
      // Try next endpoint or fall back
    }
  }

  return null
}
