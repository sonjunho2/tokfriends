export type WholesaleVendorCode = 'DOMAEMAE' | 'ONCHANNEL';
export type WholesaleModeType = 'MOCK' | 'LIVE';
export type WholesaleSalesTypeValue = 'GENERAL' | 'GROUP_BUY' | 'EVENT_ONLY';

export interface WholesaleRuntimeConfig {
  vendorCode: WholesaleVendorCode;
  mode: WholesaleModeType;
  apiKey?: string | null;
  apiSecret?: string | null;
  vendorUserId?: string | null;
}

export interface WholesaleProductOption {
  optionId: string;
  optionName: string;
  extraPrice: number;
  stock: number;
}

export interface WholesaleSearchItem {
  vendorCode: WholesaleVendorCode;
  vendorProductId: string;
  vendorOptionId: string;
  name: string;
  category: string;
  supplyPrice: number;
  recommendedPrice: number;
  shippingFee: number;
  stock: number;
  imageUrl: string;
  images?: string[];
  description: string;
  detailHtml?: string;
  popularityScore: number;
  registeredAt: string;
  options: WholesaleProductOption[];
  isRegistered?: boolean;
  registeredProductId?: string | null;
}

export interface WholesaleSearchParams {
  query?: string;
  page?: number;
  category?: string;
  sort?: 'popular' | 'latest' | 'price_asc';
}

export interface WholesaleSearchResponse {
  items: WholesaleSearchItem[];
  total: number;
  page: number;
  mode: WholesaleModeType;
}

export interface WholesaleOrderPayload {
  orderId: string;
  orderNumber: string;
  vendorProductId: string;
  vendorOptionId?: string | null;
  productName: string;
  quantity: number;
  supplyPrice: number;
  recipientName: string;
  recipientPhone: string;
  shippingAddress: string;
}

export interface WholesaleOrderResult {
  orderId: string;
  success: boolean;
  vendorOrderId?: string;
  errorMessage?: string;
}

export interface WholesaleTrackingResult {
  vendorOrderId: string;
  courierCode: string;
  trackingNumber: string;
  shippedAt: string;
}

export interface WholesaleConnectionTestResult {
  ok: boolean;
  mode: WholesaleModeType;
  depositBalance: number;
  message: string;
}

export interface WholesaleAdapter {
  readonly vendorCode: WholesaleVendorCode;
  testConnection(config: WholesaleRuntimeConfig): Promise<WholesaleConnectionTestResult>;
  searchProducts(
    config: WholesaleRuntimeConfig,
    params: WholesaleSearchParams,
  ): Promise<WholesaleSearchResponse>;
  createOrder(
    config: WholesaleRuntimeConfig,
    orders: WholesaleOrderPayload[],
  ): Promise<WholesaleOrderResult[]>;
  fetchTrackingNumbers(
    config: WholesaleRuntimeConfig,
    vendorOrderIds: string[],
  ): Promise<WholesaleTrackingResult[]>;
}
