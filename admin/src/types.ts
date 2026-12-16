export type ProductCategory = string;

export type AdminSection =
  | 'dashboard'
  | 'orders'
  | 'categories'
  | 'products'
  | 'banners'
  | 'customers'
  | 'notifications';

export type AdminLanguage = 'en' | 'ar';
export type AdminThemeMode = 'light' | 'dark';

export type OrderStatus =
  | 'pending'
  | 'accepted'
  | 'rejected'
  | 'processing'
  | 'on_the_way'
  | 'delivered'
  | 'cancelled';

export interface ProductVariation {
  id: string;
  brand: string;
  volume: string;
  sizeLabel: string;
  price: number;
  originalPrice?: number;
  stock: number;
  sku: string;
}

export interface Product {
  id: string;
  name: string;
  tagline: string;
  category: ProductCategory;
  subCategory: string;
  description: string;
  imageKey: string;
  imageUrl?: string;
  rating: number;
  isFeatured?: boolean;
  isNewArrival?: boolean;
  isBestSeller?: boolean;
  badgeText?: string;
  variations: ProductVariation[];
}

export interface OrderItem {
  productId: string;
  productName: string;
  imageKey: string;
  brand: string;
  volume: string;
  sizeLabel: string;
  unitPrice: number;
  quantity: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  city: string;
  addressLine: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  firstOrderDiscount?: number;
  total: number;
  paymentMethod: 'cash_on_delivery';
  deliverySpeed?: 'standard' | 'fast';
  status: OrderStatus;
  cancellationRequested?: boolean;
  cancellationRequestedAt?: string;
  cancellationStatus?: 'none' | 'in_review' | 'approved' | 'declined';
  courierName: string;
  createdAt: string;
  deliveryWindow: string;
}

export interface AdminBanner {
  id: string;
  group: 'curated_offer' | 'whats_new';
  title: string;
  subtitle: string;
  badge: string;
  ctaLabel: string;
  targetCategory: ProductCategory | 'all';
  tone: 'red' | 'blue';
  imageKey: string;
  imageUrl?: string;
  active: boolean;
}

export interface AdminUserState {
  uid: string;
  email: string;
  displayName: string;
}

export interface CustomerRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  addressSummary: string;
  joinedAt: string;
  notificationsEnabled?: boolean;
  pushTokensCount?: number;
}

export type RecoveryRequestStatus = 'pending' | 'resolved' | 'dismissed';

export interface AccountRecoveryRequest {
  id: string;
  status: RecoveryRequestStatus;
  fullName: string;
  phone: string;
  oldEmail?: string;
  requestedNewEmail?: string;
  notes?: string;
  matchedUserId?: string;
  matchedFullName?: string;
  matchedEmail?: string;
  matchedPhone?: string;
  matchedLastOrderNumber?: string;
  resolutionNote?: string;
  resolvedAt?: string;
  createdAt: string;
}

export interface RevenueDayPoint {
  dateLabel: string;
  shortLabel: string;
  revenueBhd: number;
  ordersCount: number;
}

export interface CategoryMeta {
  id: ProductCategory;
  nameEn: string;
  nameAr: string;
  imageKey: string;
  accentHex: string;
  active: boolean;
  sortOrder: number;
}

export interface StoreBrandMeta {
  id: string;
  category: ProductCategory;
  enName: string;
  arName: string;
  subtitleEn: string;
  subtitleAr: string;
  accentColor: string;
  imageUrl?: string;
  active: boolean;
  sortOrder: number;
}

export interface WaterVolumeCategory {
  id: string;
  labelEn: string;
  labelAr: string;
  volumeMatch: string;
  brandId?: string;
  active: boolean;
  sortOrder: number;
}

export interface StoreContactInfo {
  callNumber: string;
  whatsappNumber: string;
}
