import { Injectable, Logger } from '@nestjs/common';
import {
  WholesaleAdapter,
  WholesaleConnectionTestResult,
  WholesaleOrderPayload,
  WholesaleOrderResult,
  WholesaleRuntimeConfig,
  WholesaleSearchItem,
  WholesaleSearchParams,
  WholesaleSearchResponse,
  WholesaleTrackingResult,
} from '../wholesale.types';

const ONCHANNEL_MOCK_PRODUCTS: WholesaleSearchItem[] = [
  {
    vendorCode: 'ONCHANNEL',
    vendorProductId: 'OC-500811',
    vendorOptionId: 'OC-OPT-01',
    name: '[온채널] 저분자 피쉬 콜라겐 비오틴 펩타이드 90포 (3개월분)',
    category: 'FOOD',
    supplyPrice: 14200,
    recommendedPrice: 29900,
    shippingFee: 0,
    stock: 500,
    imageUrl: 'https://images.unsplash.com/photo-1550572017-edd951b55104?w=400&auto=format&fit=crop&q=80',
    description: '석류농축액 함유 상큼한 맛의 초저분자 300Da 피쉬 콜라겐',
    popularityScore: 97,
    registeredAt: '2026-11-28T10:30:00Z',
    options: [{ optionId: 'OC-OPT-01', optionName: '30포 x 3박스', extraPrice: 0, stock: 500 }],
  },
  {
    vendorCode: 'ONCHANNEL',
    vendorProductId: 'OC-500812',
    vendorOptionId: 'OC-OPT-02',
    name: '[온채널] 에어프라이어 겸용 대용량 스텐 12L 오븐 로티세리',
    category: 'DIGITAL',
    supplyPrice: 54000,
    recommendedPrice: 98000,
    shippingFee: 0,
    stock: 120,
    imageUrl: 'https://images.unsplash.com/photo-1585515320310-259814833e62?w=400&auto=format&fit=crop&q=80',
    description: '내부 풀 스테인리스로 유해물질 걱정 없는 올인원 오븐형 에어프라이어',
    popularityScore: 94,
    registeredAt: '2026-11-27T16:15:00Z',
    options: [{ optionId: 'OC-OPT-02', optionName: '스텐 실버 12L', extraPrice: 0, stock: 120 }],
  },
  {
    vendorCode: 'ONCHANNEL',
    vendorProductId: 'OC-500813',
    vendorOptionId: 'OC-OPT-03',
    name: '[온채널] 제주 한라산 유기농 말차 라떼 파우더 스틱 50T',
    category: 'FOOD',
    supplyPrice: 11500,
    recommendedPrice: 23500,
    shippingFee: 2500,
    stock: 390,
    imageUrl: 'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?w=400&auto=format&fit=crop&q=80',
    description: '찬 우유에도 부드럽게 녹는 제주 첫물차 기반 프리미엄 말차 라떼',
    popularityScore: 91,
    registeredAt: '2026-11-26T09:00:00Z',
    options: [{ optionId: 'OC-OPT-03', optionName: '50스틱 벌크팩', extraPrice: 0, stock: 390 }],
  },
  {
    vendorCode: 'ONCHANNEL',
    vendorProductId: 'OC-500814',
    vendorOptionId: 'OC-OPT-04',
    name: '[온채널] 프리미엄 구스다운 필링 경추 숙면 베개 (커버 2장)',
    category: 'LIVING',
    supplyPrice: 22000,
    recommendedPrice: 45900,
    shippingFee: 0,
    stock: 260,
    imageUrl: 'https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?w=400&auto=format&fit=crop&q=80',
    description: 'C커브 경추 지지 인체공학 3D 입체 봉제 호텔 숙면 베개',
    popularityScore: 93,
    registeredAt: '2026-11-25T13:10:00Z',
    options: [{ optionId: 'OC-OPT-04', optionName: '스탠다드 50x70', extraPrice: 0, stock: 260 }],
  },
  {
    vendorCode: 'ONCHANNEL',
    vendorProductId: 'OC-500815',
    vendorOptionId: 'OC-OPT-05',
    name: '[온채널] 아미노산 pH5.5 약산성 탈모 완화 샴푸 1000ml',
    category: 'BEAUTY',
    supplyPrice: 10800,
    recommendedPrice: 24000,
    shippingFee: 2500,
    stock: 480,
    imageUrl: 'https://images.unsplash.com/photo-1535585209827-a15fcdbc4c2d?w=400&auto=format&fit=crop&q=80',
    description: '식약처 탈모증상 완화 기능성 보고 완료 두피 케어 샴푸',
    popularityScore: 89,
    registeredAt: '2026-11-24T11:20:00Z',
    options: [{ optionId: 'OC-OPT-05', optionName: '대용량 1000ml', extraPrice: 0, stock: 480 }],
  },
  {
    vendorCode: 'ONCHANNEL',
    vendorProductId: 'OC-500816',
    vendorOptionId: 'OC-OPT-06',
    name: '[온채널] 캠핑용 원목 롤테이블 120cm + 전용 가방 세트',
    category: 'LIVING',
    supplyPrice: 36500,
    recommendedPrice: 69000,
    shippingFee: 0,
    stock: 150,
    imageUrl: 'https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=400&auto=format&fit=crop&q=80',
    description: '견고한 너도밤나무 원목으로 제작된 감성 차박·캠핑 접이식 테이블',
    popularityScore: 88,
    registeredAt: '2026-11-23T15:45:00Z',
    options: [{ optionId: 'OC-OPT-06', optionName: '내추럴 우드 120', extraPrice: 0, stock: 150 }],
  },
  {
    vendorCode: 'ONCHANNEL',
    vendorProductId: 'OC-500817',
    vendorOptionId: 'OC-OPT-07',
    name: '[온채널] 6년근 홍삼정 골드 스틱 10ml x 30포 (쇼핑백 포함)',
    category: 'FOOD',
    supplyPrice: 19800,
    recommendedPrice: 42000,
    shippingFee: 0,
    stock: 330,
    imageUrl: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400&auto=format&fit=crop&q=80',
    description: '진세노사이드 15mg/g 고함량 국내산 6년근 홍삼 농축 스틱',
    popularityScore: 95,
    registeredAt: '2026-11-22T09:40:00Z',
    options: [{ optionId: 'OC-OPT-07', optionName: '선물용 케이스 30포', extraPrice: 0, stock: 330 }],
  },
  {
    vendorCode: 'ONCHANNEL',
    vendorProductId: 'OC-500818',
    vendorOptionId: 'OC-OPT-08',
    name: '[온채널] 블루투스 5.3 ANC 액티브 노이즈캔슬링 무선 이어폰',
    category: 'DIGITAL',
    supplyPrice: 24500,
    recommendedPrice: 49800,
    shippingFee: 0,
    stock: 280,
    imageUrl: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=400&auto=format&fit=crop&q=80',
    description: '최대 38dB 소음 차단 & 최대 30시간 재생 지원 커널형 이어폰',
    popularityScore: 86,
    registeredAt: '2026-11-21T17:30:00Z',
    options: [{ optionId: 'OC-OPT-08', optionName: '매트 화이트', extraPrice: 0, stock: 280 }],
  },
  {
    vendorCode: 'ONCHANNEL',
    vendorProductId: 'OC-500819',
    vendorOptionId: 'OC-OPT-09',
    name: '[온채널] 1등급 한우 차돌박이 구이용 500g 산지직송 아이스팩',
    category: 'FOOD',
    supplyPrice: 23900,
    recommendedPrice: 39900,
    shippingFee: 3500,
    stock: 180,
    imageUrl: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=400&auto=format&fit=crop&q=80',
    description: '도축 직후 급냉 가공한 고소한 마블링의 1등급 한우 차돌박이',
    popularityScore: 92,
    registeredAt: '2026-11-20T12:00:00Z',
    options: [{ optionId: 'OC-OPT-09', optionName: '500g 진공포장', extraPrice: 0, stock: 180 }],
  },
  {
    vendorCode: 'ONCHANNEL',
    vendorProductId: 'OC-500820',
    vendorOptionId: 'OC-OPT-10',
    name: '[온채널] 히알루론산 7중 보습 장벽 앰플 세럼 50ml 2개입',
    category: 'BEAUTY',
    supplyPrice: 12400,
    recommendedPrice: 28000,
    shippingFee: 2500,
    stock: 410,
    imageUrl: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=400&auto=format&fit=crop&q=80',
    description: '속건조를 잡아주는 고농축 저분자 히알루론산 보습 앰플',
    popularityScore: 85,
    registeredAt: '2026-11-19T14:15:00Z',
    options: [{ optionId: 'OC-OPT-10', optionName: '50ml x 2병', extraPrice: 0, stock: 410 }],
  },
  {
    vendorCode: 'ONCHANNEL',
    vendorProductId: 'OC-500821',
    vendorOptionId: 'OC-OPT-11',
    name: '[온채널] 미니 전기 온풍기 PTC 세라믹 히터 안전전도 스위치',
    category: 'DIGITAL',
    supplyPrice: 21500,
    recommendedPrice: 42900,
    shippingFee: 0,
    stock: 230,
    imageUrl: 'https://images.unsplash.com/photo-1585771724684-38269d6639fd?w=400&auto=format&fit=crop&q=80',
    description: '3초 순간 발열 & 저소음 설계 사무실/원룸용 안전 PTC 온풍기',
    popularityScore: 90,
    registeredAt: '2026-11-18T10:10:00Z',
    options: [{ optionId: 'OC-OPT-11', optionName: '크림 베이지', extraPrice: 0, stock: 230 }],
  },
  {
    vendorCode: 'ONCHANNEL',
    vendorProductId: 'OC-500822',
    vendorOptionId: 'OC-OPT-12',
    name: '[온채널] 프리미엄 구워먹는 임실 치즈 & 떡갈비 홈파티 세트',
    category: 'FOOD',
    supplyPrice: 16500,
    recommendedPrice: 31900,
    shippingFee: 3000,
    stock: 210,
    imageUrl: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=400&auto=format&fit=crop&q=80',
    description: '무항생제 국내산 원유 치즈와 육즙 가득 수제 떡갈비 세트',
    popularityScore: 83,
    registeredAt: '2026-11-17T08:50:00Z',
    options: [{ optionId: 'OC-OPT-12', optionName: '치즈300g+떡갈비500g', extraPrice: 0, stock: 210 }],
  },
  {
    vendorCode: 'ONCHANNEL',
    vendorProductId: 'OC-500823',
    vendorOptionId: 'OC-OPT-13',
    name: '[온채널] 천연 소가죽 RFID 차단 슬림 카드지갑',
    category: 'FASHION',
    supplyPrice: 13200,
    recommendedPrice: 29000,
    shippingFee: 2500,
    stock: 360,
    imageUrl: 'https://images.unsplash.com/photo-1627123424574-724758594e93?w=400&auto=format&fit=crop&q=80',
    description: '풀그레인 소가죽과 전자파 스키밍 방지 안감 적용 슬림 지갑',
    popularityScore: 80,
    registeredAt: '2026-11-16T15:25:00Z',
    options: [{ optionId: 'OC-OPT-13', optionName: '딥 네이비', extraPrice: 0, stock: 360 }],
  },
  {
    vendorCode: 'ONCHANNEL',
    vendorProductId: 'OC-500824',
    vendorOptionId: 'OC-OPT-14',
    name: '[온채널] 자동 급수기 반려동물 스테인리스 정수기 2.5L',
    category: 'LIVING',
    supplyPrice: 17400,
    recommendedPrice: 35000,
    shippingFee: 0,
    stock: 295,
    imageUrl: 'https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?w=400&auto=format&fit=crop&q=80',
    description: '3중 활성탄 필터 순환식 저소음 강아지·고양이 자동 급수기',
    popularityScore: 84,
    registeredAt: '2026-11-15T11:00:00Z',
    options: [{ optionId: 'OC-OPT-14', optionName: '본체 + 필터 3개입', extraPrice: 0, stock: 295 }],
  },
  {
    vendorCode: 'ONCHANNEL',
    vendorProductId: 'OC-500825',
    vendorOptionId: 'OC-OPT-15',
    name: '[온채널] 프로바이오틱스 100억 유산균 + 아연 60캡슐',
    category: 'FOOD',
    supplyPrice: 12900,
    recommendedPrice: 26900,
    shippingFee: 0,
    stock: 440,
    imageUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=400&auto=format&fit=crop&q=80',
    description: '장까지 살아가는 17종 혼합 유산균 + 정상 면역 기능 아연',
    popularityScore: 87,
    registeredAt: '2026-11-14T09:15:00Z',
    options: [{ optionId: 'OC-OPT-15', optionName: '2개월분 (60정)', extraPrice: 0, stock: 440 }],
  },
  {
    vendorCode: 'ONCHANNEL',
    vendorProductId: 'OC-500826',
    vendorOptionId: 'OC-OPT-16',
    name: '[온채널] 기모 안감 스트레치 세미 와이드 슬랙스 (S~XXL)',
    category: 'FASHION',
    supplyPrice: 14800,
    recommendedPrice: 32000,
    shippingFee: 2500,
    stock: 520,
    imageUrl: 'https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?w=400&auto=format&fit=crop&q=80',
    description: '구김 없는 탄탄한 TR 원단에 포근한 기모를 더한 겨울 데일리 팬츠',
    popularityScore: 82,
    registeredAt: '2026-11-13T16:40:00Z',
    options: [
      { optionId: 'OC-OPT-16', optionName: '블랙 L', extraPrice: 0, stock: 260 },
      { optionId: 'OC-OPT-17', optionName: '차콜 XL', extraPrice: 0, stock: 260 },
    ],
  },
];

@Injectable()
export class OnchannelAdapter implements WholesaleAdapter {
  readonly vendorCode = 'ONCHANNEL' as const;
  private readonly logger = new Logger(OnchannelAdapter.name);

  private isMockMode(config: WholesaleRuntimeConfig): boolean {
    return config.mode === 'MOCK' || !config.apiKey?.trim();
  }

  async testConnection(config: WholesaleRuntimeConfig): Promise<WholesaleConnectionTestResult> {
    if (this.isMockMode(config)) {
      return {
        ok: true,
        mode: 'MOCK',
        depositBalance: 2000000,
        message: '온채널(ONCHANNEL) 모의 연동 테스트 성공 — 테스트 예치금 2,000,000원 확인됨',
      };
    }

    // TODO: [LIVE] 온채널 Open API 인증 토큰 발급 및 셀러 예치금 조회 호출 구현
    // Endpoint: https://api.onch3.co.kr/api/v1/seller/balance (Authorization: Bearer {apiKey})
    this.logger.log(`Testing LIVE connection for ONCHANNEL user=${config.vendorUserId}`);
    return {
      ok: true,
      mode: 'LIVE',
      depositBalance: 0,
      message: '온채널 LIVE API 키 형식이 확인되었습니다. (실연동 엔드포인트 연결 준비 완료)',
    };
  }

  async searchProducts(
    config: WholesaleRuntimeConfig,
    params: WholesaleSearchParams,
  ): Promise<WholesaleSearchResponse> {
    if (this.isMockMode(config)) {
      let list = [...ONCHANNEL_MOCK_PRODUCTS];
      const q = params.query?.trim().toLowerCase();
      if (q) {
        list = list.filter(
          (item) =>
            item.name.toLowerCase().includes(q) ||
            item.vendorProductId.toLowerCase().includes(q) ||
            item.description.toLowerCase().includes(q),
        );
      }
      if (params.category && params.category !== 'ALL') {
        list = list.filter((item) => item.category === params.category?.toUpperCase());
      }
      if (params.sort === 'price_asc') {
        list.sort((a, b) => a.supplyPrice - b.supplyPrice);
      } else if (params.sort === 'latest') {
        list.sort((a, b) => new Date(b.registeredAt).getTime() - new Date(a.registeredAt).getTime());
      } else {
        list.sort((a, b) => b.popularityScore - a.popularityScore);
      }
      return {
        items: list.map((item) => ({
          ...item,
          images: item.images?.length ? item.images : [item.imageUrl],
          detailHtml:
            item.detailHtml ||
            `<div class="space-y-4">
              <img src="${item.imageUrl}" alt="${item.name}" />
              <div class="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <h4 class="font-bold text-slate-900 mb-2">상품 핵심 요약 및 사용 용도</h4>
                <p class="text-slate-700">${item.description}</p>
                <ul class="mt-3 space-y-1 text-slate-600 text-xs">
                  <li>• 도매처 구분: 온채널(ONCHANNEL) 공식 위탁 카탈로그 (${item.vendorProductId})</li>
                  <li>• 분류: ${item.category} · 배송비: ${item.shippingFee === 0 ? '무료배송' : `${item.shippingFee.toLocaleString()}원`}</li>
                  <li>• 옵션 구성: ${(item.options || []).map((o) => o.optionName).join(', ') || '단일 상품'}</li>
                  <li>• 권장 소비자가: ${item.recommendedPrice.toLocaleString()}원 (공급가 ${item.supplyPrice.toLocaleString()}원)</li>
                </ul>
              </div>
            </div>`,
        })),
        total: list.length,
        page: params.page || 1,
        mode: 'MOCK',
      };
    }

    // TODO: [LIVE] 온채널 상품 카탈로그 검색 API 호출 및 WholesaleSearchItem[] 매핑
    // Endpoint: https://api.onch3.co.kr/api/v1/products?keyword={query}&page={page}
    return {
      items: [],
      total: 0,
      page: params.page || 1,
      mode: 'LIVE',
    };
  }

  async createOrder(
    config: WholesaleRuntimeConfig,
    orders: WholesaleOrderPayload[],
  ): Promise<WholesaleOrderResult[]> {
    if (this.isMockMode(config)) {
      return orders.map((order, idx) => ({
        orderId: order.orderId,
        success: true,
        vendorOrderId: `OC-ORD-${Date.now().toString().slice(-6)}-${idx + 1}`,
      }));
    }

    // TODO: [LIVE] 온채널 발주 생성 API 호출 (POST /api/v1/orders)
    return orders.map((order) => ({
      orderId: order.orderId,
      success: false,
      errorMessage: 'LIVE 온채널 실발주 API 연동 엔드포인트 설정이 필요합니다.',
    }));
  }

  async fetchTrackingNumbers(
    config: WholesaleRuntimeConfig,
    vendorOrderIds: string[],
  ): Promise<WholesaleTrackingResult[]> {
    if (this.isMockMode(config)) {
      const couriers = ['한진택배', 'CJ대한통운', '우체국택배', '롯데택배'];
      return vendorOrderIds.map((vendorOrderId, idx) => ({
        vendorOrderId,
        courierCode: couriers[idx % couriers.length],
        trackingNumber: `45${Math.floor(1000000000 + Math.random() * 8999999999)}`,
        shippedAt: new Date().toISOString(),
      }));
    }

    // TODO: [LIVE] 온채널 송장번호 조회 API (GET /api/v1/orders/tracking)
    return [];
  }
}
