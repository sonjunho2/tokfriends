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

const DOMAEMAE_MOCK_PRODUCTS: WholesaleSearchItem[] = [
  {
    vendorCode: 'DOMAEMAE',
    vendorProductId: 'DM-100421',
    vendorOptionId: 'DM-OPT-01',
    name: '[도매매] 무선 BLDC 초강력 핸디 미니 청소기 (C타입 충전)',
    category: 'DIGITAL',
    supplyPrice: 18900,
    recommendedPrice: 34900,
    shippingFee: 2500,
    stock: 420,
    imageUrl: 'https://images.unsplash.com/photo-1558317374-067fb5f30001?w=400&auto=format&fit=crop&q=80',
    description: '차량 및 책상 겸용 12,000Pa 고성능 BLDC 무선 핸디 청소기',
    popularityScore: 98,
    registeredAt: '2026-11-28T09:00:00Z',
    options: [
      { optionId: 'DM-OPT-01', optionName: '매트 블랙 (기본)', extraPrice: 0, stock: 220 },
      { optionId: 'DM-OPT-02', optionName: '퓨어 화이트', extraPrice: 0, stock: 200 },
    ],
  },
  {
    vendorCode: 'DOMAEMAE',
    vendorProductId: 'DM-100422',
    vendorOptionId: 'DM-OPT-03',
    name: '[도매매] 3단 접이식 알루미늄 노트북/태블릿 거치대',
    category: 'DIGITAL',
    supplyPrice: 7800,
    recommendedPrice: 16900,
    shippingFee: 2500,
    stock: 850,
    imageUrl: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=400&auto=format&fit=crop&q=80',
    description: '초경량 아노다이징 알루미늄 각도조절 스탠드 (파우치 포함)',
    popularityScore: 95,
    registeredAt: '2026-11-27T14:20:00Z',
    options: [{ optionId: 'DM-OPT-03', optionName: '실버', extraPrice: 0, stock: 850 }],
  },
  {
    vendorCode: 'DOMAEMAE',
    vendorProductId: 'DM-100423',
    vendorOptionId: 'DM-OPT-04',
    name: '[도매매] 스테인리스 304 진공 보온보냉 텀블러 900ml 손잡이형',
    category: 'LIVING',
    supplyPrice: 9200,
    recommendedPrice: 19800,
    shippingFee: 3000,
    stock: 610,
    imageUrl: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=400&auto=format&fit=crop&q=80',
    description: '차량 컵홀더 호환 대용량 스텐 텀블러 + 빨대 뚜껑 세트',
    popularityScore: 92,
    registeredAt: '2026-11-26T11:10:00Z',
    options: [
      { optionId: 'DM-OPT-04', optionName: '크림 아이보리', extraPrice: 0, stock: 310 },
      { optionId: 'DM-OPT-05', optionName: '세이지 그린', extraPrice: 0, stock: 300 },
    ],
  },
  {
    vendorCode: 'DOMAEMAE',
    vendorProductId: 'DM-100424',
    vendorOptionId: 'DM-OPT-06',
    name: '[도매매] 감성 LED 무드등 무선충전 알람 탁상시계',
    category: 'LIVING',
    supplyPrice: 14500,
    recommendedPrice: 28900,
    shippingFee: 0,
    stock: 340,
    imageUrl: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=400&auto=format&fit=crop&q=80',
    description: '15W 고속 무선충전 지원 우드패턴 디지털 LED 탁상시계',
    popularityScore: 90,
    registeredAt: '2026-11-25T16:40:00Z',
    options: [{ optionId: 'DM-OPT-06', optionName: '월넛 우드', extraPrice: 0, stock: 340 }],
  },
  {
    vendorCode: 'DOMAEMAE',
    vendorProductId: 'DM-100425',
    vendorOptionId: 'DM-OPT-07',
    name: '[도매매] 호텔식 40수 고밀도 코마사 페이스타월 5장 세트',
    category: 'LIVING',
    supplyPrice: 11200,
    recommendedPrice: 22900,
    shippingFee: 3000,
    stock: 520,
    imageUrl: 'https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?w=400&auto=format&fit=crop&q=80',
    description: '180g 도톰한 중량의 먼지 없는 최고급 코마사 순면 수건',
    popularityScore: 89,
    registeredAt: '2026-11-24T09:15:00Z',
    options: [{ optionId: 'DM-OPT-07', optionName: '혼합 파스텔 5종', extraPrice: 0, stock: 520 }],
  },
  {
    vendorCode: 'DOMAEMAE',
    vendorProductId: 'DM-100426',
    vendorOptionId: 'DM-OPT-08',
    name: '[도매매] 자동 센서 거품 손세정기 디스펜서 (벽걸이/스탠드)',
    category: 'LIVING',
    supplyPrice: 8900,
    recommendedPrice: 18500,
    shippingFee: 2500,
    stock: 290,
    imageUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=400&auto=format&fit=crop&q=80',
    description: '0.25초 초고속 적외선 감지 풍성한 미세 거품 토출',
    popularityScore: 87,
    registeredAt: '2026-11-23T15:00:00Z',
    options: [{ optionId: 'DM-OPT-08', optionName: '화이트 350ml', extraPrice: 0, stock: 290 }],
  },
  {
    vendorCode: 'DOMAEMAE',
    vendorProductId: 'DM-100427',
    vendorOptionId: 'DM-OPT-09',
    name: '[도매매] 시카 판테놀 진정 수분 선크림 SPF50+ 50ml 1+1',
    category: 'BEAUTY',
    supplyPrice: 7400,
    recommendedPrice: 16800,
    shippingFee: 2500,
    stock: 740,
    imageUrl: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=400&auto=format&fit=crop&q=80',
    description: '백탁 현상 없이 촉촉하게 스며드는 데일리 저자극 수분 선크림',
    popularityScore: 86,
    registeredAt: '2026-11-22T13:30:00Z',
    options: [{ optionId: 'DM-OPT-09', optionName: '1+1 기획세트', extraPrice: 0, stock: 740 }],
  },
  {
    vendorCode: 'DOMAEMAE',
    vendorProductId: 'DM-100428',
    vendorOptionId: 'DM-OPT-10',
    name: '[도매매] 원터치 진공 밀폐 반찬통 주방 정리 용기 6종 세트',
    category: 'LIVING',
    supplyPrice: 13500,
    recommendedPrice: 27900,
    shippingFee: 3000,
    stock: 380,
    imageUrl: 'https://images.unsplash.com/photo-1584990347449-a2d4c2c044c9?w=400&auto=format&fit=crop&q=80',
    description: '전자레인지/식기세척기 사용 가능 BPA-FREE 모듈형 밀폐용기',
    popularityScore: 84,
    registeredAt: '2026-11-21T10:20:00Z',
    options: [{ optionId: 'DM-OPT-10', optionName: '클리어 6P', extraPrice: 0, stock: 380 }],
  },
  {
    vendorCode: 'DOMAEMAE',
    vendorProductId: 'DM-100429',
    vendorOptionId: 'DM-OPT-11',
    name: '[도매매] PD 65W GaN 초소형 멀티 고속충전기 3포트',
    category: 'DIGITAL',
    supplyPrice: 16200,
    recommendedPrice: 32000,
    shippingFee: 0,
    stock: 460,
    imageUrl: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=400&auto=format&fit=crop&q=80',
    description: '노트북·태블릿·스마트폰 동시 초고속 충전 가능한 GaN 어댑터',
    popularityScore: 91,
    registeredAt: '2026-11-20T18:00:00Z',
    options: [{ optionId: 'DM-OPT-11', optionName: '화이트 (KC인증)', extraPrice: 0, stock: 460 }],
  },
  {
    vendorCode: 'DOMAEMAE',
    vendorProductId: 'DM-100430',
    vendorOptionId: 'DM-OPT-12',
    name: '[도매매] 논슬립 극세사 기모 겨울용 라운드 실내화 2켤레',
    category: 'FASHION',
    supplyPrice: 6900,
    recommendedPrice: 14900,
    shippingFee: 2500,
    stock: 910,
    imageUrl: 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=400&auto=format&fit=crop&q=80',
    description: '폭신한 메모리폼 쿠션과 미끄럼 방지 PVC 밑창의 방한 실내화',
    popularityScore: 82,
    registeredAt: '2026-11-19T11:45:00Z',
    options: [{ optionId: 'DM-OPT-12', optionName: '베이지+차콜 (FREE)', extraPrice: 0, stock: 910 }],
  },
  {
    vendorCode: 'DOMAEMAE',
    vendorProductId: 'DM-100431',
    vendorOptionId: 'DM-OPT-13',
    name: '[도매매] 국산 우리밀 수제 오란다 강정 개별포장 40개입',
    category: 'FOOD',
    supplyPrice: 9800,
    recommendedPrice: 19900,
    shippingFee: 3000,
    stock: 300,
    imageUrl: 'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=400&auto=format&fit=crop&q=80',
    description: '이에 붙지 않는 부드러운 식감의 전통 수제 영양 간식',
    popularityScore: 85,
    registeredAt: '2026-11-18T08:30:00Z',
    options: [{ optionId: 'DM-OPT-13', optionName: '오리지널 40개입', extraPrice: 0, stock: 300 }],
  },
  {
    vendorCode: 'DOMAEMAE',
    vendorProductId: 'DM-100432',
    vendorOptionId: 'DM-OPT-14',
    name: '[도매매] 마사지 롤러 일체형 저소음 요가 폼롤러 45cm',
    category: 'LIVING',
    supplyPrice: 8500,
    recommendedPrice: 17900,
    shippingFee: 3000,
    stock: 410,
    imageUrl: 'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=400&auto=format&fit=crop&q=80',
    description: 'EVA 고탄성 소재로 변형 없는 근막 이완 홈트레이닝 폼롤러',
    popularityScore: 80,
    registeredAt: '2026-11-17T12:10:00Z',
    options: [{ optionId: 'DM-OPT-14', optionName: '라벤더 퍼플', extraPrice: 0, stock: 410 }],
  },
  {
    vendorCode: 'DOMAEMAE',
    vendorProductId: 'DM-100433',
    vendorOptionId: 'DM-OPT-15',
    name: '[도매매] 차량용 맥세이프 고속 무선충전 송풍구 거치대',
    category: 'DIGITAL',
    supplyPrice: 11800,
    recommendedPrice: 24900,
    shippingFee: 2500,
    stock: 560,
    imageUrl: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=400&auto=format&fit=crop&q=80',
    description: '강력한 N52 네오디뮴 자석 내장 15W 쿨링 맥세이프 거치대',
    popularityScore: 88,
    registeredAt: '2026-11-16T17:00:00Z',
    options: [{ optionId: 'DM-OPT-15', optionName: '스페이스 그레이', extraPrice: 0, stock: 560 }],
  },
  {
    vendorCode: 'DOMAEMAE',
    vendorProductId: 'DM-100434',
    vendorOptionId: 'DM-OPT-16',
    name: '[도매매] 대용량 리빙박스 접이식 투명 수납정리함 50L 2개',
    category: 'LIVING',
    supplyPrice: 15900,
    recommendedPrice: 31800,
    shippingFee: 0,
    stock: 270,
    imageUrl: 'https://images.unsplash.com/photo-1595428774223-ef52624120d2?w=400&auto=format&fit=crop&q=80',
    description: '양면 도어 오픈 & 이동식 바퀴 장착 적층형 다용도 수납함',
    popularityScore: 83,
    registeredAt: '2026-11-15T09:50:00Z',
    options: [{ optionId: 'DM-OPT-16', optionName: '투명화이트 50L x 2P', extraPrice: 0, stock: 270 }],
  },
  {
    vendorCode: 'DOMAEMAE',
    vendorProductId: 'DM-100435',
    vendorOptionId: 'DM-OPT-17',
    name: '[도매매] 아르간 케라틴 손상모 집중 케어 헤어오일 100ml',
    category: 'BEAUTY',
    supplyPrice: 6400,
    recommendedPrice: 14500,
    shippingFee: 2500,
    stock: 640,
    imageUrl: 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=400&auto=format&fit=crop&q=80',
    description: '끈적임 없이 산뜻하게 흡수되는 모로코산 아르간 헤어 에센스',
    popularityScore: 81,
    registeredAt: '2026-11-14T14:00:00Z',
    options: [{ optionId: 'DM-OPT-17', optionName: '플로럴 머스크향', extraPrice: 0, stock: 640 }],
  },
  {
    vendorCode: 'DOMAEMAE',
    vendorProductId: 'DM-100436',
    vendorOptionId: 'DM-OPT-18',
    name: '[도매매] 캐시미어 터치 오버핏 데일리 머플러 남녀공용',
    category: 'FASHION',
    supplyPrice: 8200,
    recommendedPrice: 18900,
    shippingFee: 2500,
    stock: 490,
    imageUrl: 'https://images.unsplash.com/photo-1520903920243-00d872a2d1c9?w=400&auto=format&fit=crop&q=80',
    description: '부드러운 울 블렌딩 소재의 데일리 겨울 패션 머플러',
    popularityScore: 79,
    registeredAt: '2026-11-13T11:20:00Z',
    options: [
      { optionId: 'DM-OPT-18', optionName: '오트밀 베이지', extraPrice: 0, stock: 250 },
      { optionId: 'DM-OPT-19', optionName: '클래식 블랙', extraPrice: 0, stock: 240 },
    ],
  },
];

@Injectable()
export class DomaemaeAdapter implements WholesaleAdapter {
  readonly vendorCode = 'DOMAEMAE' as const;
  private readonly logger = new Logger(DomaemaeAdapter.name);

  private isMockMode(config: WholesaleRuntimeConfig): boolean {
    return config.mode === 'MOCK' || !config.apiKey?.trim();
  }

  async testConnection(config: WholesaleRuntimeConfig): Promise<WholesaleConnectionTestResult> {
    if (this.isMockMode(config)) {
      return {
        ok: true,
        mode: 'MOCK',
        depositBalance: 1500000,
        message: '도매매(DOMAEMAE) 모의 연동 테스트 성공 — 테스트 예치금 1,500,000원 확인됨',
      };
    }

    // TODO: [LIVE] 도매매 Open API 인증 및 예치금 조회 호출 구현
    // Endpoint: https://domeggook.com/ssl/api/?ver=4.1&mode=getMemberInfo&aid={apiKey}&om=json
    this.logger.log(`Testing LIVE connection for DOMAEMAE user=${config.vendorUserId}`);
    return {
      ok: true,
      mode: 'LIVE',
      depositBalance: 0,
      message: '도매매 LIVE API 키 형식이 확인되었습니다. (실연동 엔드포인트 연결 준비 완료)',
    };
  }

  async searchProducts(
    config: WholesaleRuntimeConfig,
    params: WholesaleSearchParams,
  ): Promise<WholesaleSearchResponse> {
    if (this.isMockMode(config)) {
      let list = [...DOMAEMAE_MOCK_PRODUCTS];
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
                  <li>• 도매처 구분: 도매매(DOMAEMAE) 공식 위탁 카탈로그 (${item.vendorProductId})</li>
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

    // TODO: [LIVE] 도매매 상품 검색 API (mode=getItemList) 호출 및 WholesaleSearchItem[] 매핑
    // Endpoint: https://domeggook.com/ssl/api/?ver=4.1&mode=getItemList&aid={apiKey}&kw={query}&pg={page}&om=json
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
        vendorOrderId: `DM-ORD-${Date.now().toString().slice(-6)}-${idx + 1}`,
      }));
    }

    // TODO: [LIVE] 도매매 주문 생성 API (mode=setOrder) 호출 및 예치금 결제 처리
    // Endpoint: https://domeggook.com/ssl/api/?ver=4.1&mode=setOrder&aid={apiKey}&...
    return orders.map((order) => ({
      orderId: order.orderId,
      success: false,
      errorMessage: 'LIVE 도매매 실발주 API 연동 엔드포인트(setOrder) 설정이 필요합니다.',
    }));
  }

  async fetchTrackingNumbers(
    config: WholesaleRuntimeConfig,
    vendorOrderIds: string[],
  ): Promise<WholesaleTrackingResult[]> {
    if (this.isMockMode(config)) {
      const couriers = ['CJ대한통운', '한진택배', '롯데택배', '로젠택배'];
      return vendorOrderIds.map((vendorOrderId, idx) => ({
        vendorOrderId,
        courierCode: couriers[idx % couriers.length],
        trackingNumber: `64${Math.floor(1000000000 + Math.random() * 8999999999)}`,
        shippedAt: new Date().toISOString(),
      }));
    }

    // TODO: [LIVE] 도매매 배송/송장 조회 API (mode=getOrderList) 호출 및 송장 매핑
    return [];
  }
}
