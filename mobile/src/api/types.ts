/**
 * Mirrors backend/src/common/enums and web/src/api/types.ts — kept in sync
 * by hand. The backend enum files are the source of truth (they carry the
 * spec references).
 */
export type OrderStatus =
  | 'CREATED'
  | 'CANCELLED'
  | 'PREPARING'
  | 'SHIPPED'
  | 'IN_TRANSIT'
  | 'DELIVERED'
  | 'DELIVERY_FAILED'
  | 'RETURNED';

export type PaymentProtectionStatus =
  | 'AWAITING_PAYMENT'
  | 'PAYMENT_DECLINED'
  | 'PROTECTED'
  | 'DISPUTED'
  | 'RELEASABLE'
  | 'RELEASED'
  | 'REFUND_APPROVED'
  | 'REFUNDED'
  | 'PARTIALLY_RESOLVED';

export interface Product {
  id: string;
  sellerId: string;
  title: string;
  description?: string;
  priceMinor: string;
  currency: string;
  stockQuantity: number;
  slug: string;
  isActive: boolean;
  brand?: string;
  options?: { name: string; values: string[] }[];
  skus?: { id: string; attributes: Record<string, string>; stockQuantity: number }[];
  images?: { id: string; position: number }[];
}

export interface OrderItem {
  id: string;
  productId: string;
  quantity: number;
  unitPriceMinor: string;
}

export interface Order {
  id: string;
  buyerId: string;
  sellerId: string;
  items: OrderItem[];
  status: OrderStatus;
  totalMinor: string;
  /** PayTight protection fee included in the total (buyer side). */
  buyerFeeMinor?: string;
  /** PayTight fee taken from the seller's payout. */
  sellerFeeMinor?: string;
  currency: string;
  deliveryConfirmedBy?: 'BUYER' | 'COURIER' | 'AUTO_TIMEOUT';
  deliveredAt?: string;
  createdAt: string;
}

export interface Payment {
  id: string;
  orderId: string;
  protectionStatus: PaymentProtectionStatus;
  amountMinor: string;
  currency: string;
  providerName: string;
  providerTransactionRef?: string;
  paymentMethod?: string | null;
}

export type OrderWithPayment = Order & { payment: Payment };

export interface CreateOrderResponse {
  order: Order;
  payment: Payment;
  paymentInstruction: Record<string, unknown>;
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  roles: string[];
  hasPassword?: boolean;
  sellerStatus?: 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';
  sellerReviewNote?: string | null;
}

export interface RefundAccountInfo extends PayoutAccountInfo {
  nameVerified: boolean;
}

export type DeliveryZone = 'SAME_CITY' | 'WITHIN_STATE' | 'OUTSIDE_STATE';
export type DeliverySpeed = 'STANDARD' | 'EXPRESS';

export interface DeliveryOption {
  id: string;
  sellerId: string;
  zone: DeliveryZone;
  speed: DeliverySpeed;
  feeMinor: string;
  minHours: number;
  maxHours: number;
  isActive: boolean;
}

export interface SellerDelivery {
  storeState: string | null;
  storeCity: string | null;
  options: DeliveryOption[];
}

export interface FundsSummary {
  currency: string;
  pendingSettlementMinor: string;
  onHoldMinor: string;
  eligibleMinor: string;
  payoutRequestedMinor: string;
  paidOutMinor: string;
  refundedMinor: string;
  items: Array<{ paymentId: string; orderId: string; amountMinor: string; bucket: string; at: string }>;
}

export interface PayoutAccountInfo {
  bankName: string;
  accountName: string;
  accountNumberMasked: string;
}

export interface PayoutRequestRow {
  id: string;
  amountMinor: string;
  currency: string;
  status: 'REQUESTED' | 'APPROVED' | 'REJECTED';
  reviewNote?: string | null;
  skippedPaymentIds?: string[] | null;
  createdAt: string;
}

export interface MySession {
  id: string;
  method: string;
  device: string | null;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  current: boolean;
}
