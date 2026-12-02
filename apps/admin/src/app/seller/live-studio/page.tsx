'use client'

import { SellerNav } from '../SellerNav'
import { LiveCommerceStudio } from '@/components/creator/LiveCommerceStudio'

export default function SellerLiveStudioPage() {
  return (
    <div className="container max-w-7xl mx-auto py-6 space-y-6">
      <SellerNav />
      <LiveCommerceStudio embedded />
    </div>
  )
}
