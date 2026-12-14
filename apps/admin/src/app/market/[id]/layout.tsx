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
      title: '상품 상세',
      description: '모꼬(MOCCO) 마켓에서 엄선된 특가 상품과 공동구매 혜택을 확인해 보세요.',
      alternates: {
        canonical: `/market/${resolved.id}`,
      },
    }
  }

  const pageUrl = `${SITE_URL}/market/${encodeURIComponent(product.id)}`
  const priceText = product.price > 0 ? `${product.price.toLocaleString('ko-KR')}원` : '특가'
  const title = `${product.title} (${priceText})`

  return {
    title,
    description: product.description,
    alternates: {
      canonical: `/market/${encodeURIComponent(product.id)}`,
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

export default async function MarketProductLayout({ params, children }: Props) {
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
          url: `${SITE_URL}/market/${encodeURIComponent(product.id)}`,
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
