import type { Metadata } from 'next'
import { fetchSeoProduct, SITE_URL } from '@/lib/seo-product'

type Props = {
  params: Promise<{ id: string }> | { id: string }
  children: React.ReactNode
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const resolved = await Promise.resolve(params)
  const product = await fetchSeoProduct(resolved.id)

  if (!product) {
    return {
      title: '친구 추천 특가 상품',
      description: '모꼬(MOCCO) 앱에서 친구가 공유한 특가 상품과 100원 공구 혜택을 확인해 보세요.',
      alternates: {
        canonical: `/share/market/${resolved.id}`,
      },
    }
  }

  const pageUrl = `${SITE_URL}/share/market/${encodeURIComponent(product.id)}`
  const priceText = product.price > 0 ? `${product.price.toLocaleString('ko-KR')}원` : '특가'
  const title = `${product.title} (${priceText}) · 친구 추천 특가`

  return {
    title,
    description: product.description,
    alternates: {
      canonical: `/share/market/${encodeURIComponent(product.id)}`,
    },
    openGraph: {
      type: 'website',
      url: pageUrl,
      title: `${title} | 모꼬 MOCCO`,
      description: product.description,
      images: product.thumbnailUrl ? [{ url: product.thumbnailUrl, alt: product.title }] : undefined,
    },
    twitter: {
      card: product.thumbnailUrl ? 'summary_large_image' : 'summary',
      title: `${title} | 모꼬 MOCCO`,
      description: product.description,
      images: product.thumbnailUrl ? [product.thumbnailUrl] : undefined,
    },
  }
}

export default async function ShareMarketProductLayout({ params, children }: Props) {
  const resolved = await Promise.resolve(params)
  const product = await fetchSeoProduct(resolved.id)

  const jsonLd = product
    ? {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: product.title,
        description: product.description,
        image: product.thumbnailUrl ? [product.thumbnailUrl] : undefined,
        category: product.category,
        brand: {
          '@type': 'Brand',
          name: '모꼬 MOCCO',
        },
        offers: {
          '@type': 'Offer',
          url: `${SITE_URL}/share/market/${encodeURIComponent(product.id)}`,
          priceCurrency: 'KRW',
          price: product.price,
          availability: `https://schema.org/${product.availability}`,
          seller: {
            '@type': 'Organization',
            name: '모꼬 MOCCO',
          },
        },
      }
    : null

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      {children}
    </>
  )
}
