import { NavigatorScreenParams } from '@react-navigation/native';

export type ProductCategory =
  | 'water'
  | 'sparkling_water'
  | 'still_water'
  | 'soft_drinks'
  | 'juices'
  | 'cakes_bakes'
  | 'tissue'
  | 'baby_care'
  | 'offers';

export type WaterSubCategory =
  | 'all'
  | 'dispenser_jars'
  | 'bulk_packs';

export type SparklingWaterSubCategory =
  | 'all'
  | 'sparkling'
  | 'sparkling_flavored';

export type StillWaterSubCategory =
  | 'all'
  | 'mineral_bottles'
  | 'alkaline';

export type SoftDrinkSubCategory =
  | 'all'
  | 'cola'
  | 'citrus'
  | 'berry_fruit'
  | 'zero_sugar'
  | 'mixers';

export type JuiceSubCategory =
  | 'all'
  | 'citrus_juices'
  | 'tropical_nectars';

export type BakerySubCategory =
  | 'all'
  | 'pastry_cakes'
  | 'cookies_rusks';

export type TissueSubCategory =
  | 'all'
  | 'facial_tissue'
  | 'kitchen_rolls';

export type BabyCareSubCategory =
  | 'all'
  | 'baby_diapers'
  | 'baby_pants';

export type OfferSubCategory =
  | 'all'
  | 'bundle_deals'
  | 'flash_offers';

export type ProductSubCategory =
  | WaterSubCategory
  | SparklingWaterSubCategory
  | StillWaterSubCategory
  | SoftDrinkSubCategory
  | JuiceSubCategory
  | BakerySubCategory
  | TissueSubCategory
  | BabyCareSubCategory
  | OfferSubCategory;

export type ImageKey =
  | 'banner-water-deal'
  | 'banner-soda-fizz'
  | 'login-splash'
  | 'login-water-poster'
  | 'welcome-hydration'
  | 'welcome-savings'
  | 'anosh-logo'
  | 'product-water-20l'
  | 'product-water-1l'
  | 'product-water-spring'
  | 'product-water-alkaline'
  | 'product-water-sparkling'
  | 'product-soda-cola'
  | 'product-soda-citrus'
  | 'product-soda-berry'
  | 'product-soda-orange'
  | 'product-soda-mixer'
  | 'product-cakes-bakes'
  | 'product-tissue'
  | 'product-anosh-offer'
  | 'courier-avatar'
  | 'profile-avatar';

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
  nameAr?: string;
  tagline: string;
  category: ProductCategory;
  subCategory: Exclude<ProductSubCategory, 'all'>;
  description: string;
  highlights: string[];
  imageKey: ImageKey;
  imageUrl?: string;
  rating: number;
  isFeatured?: boolean;
  isNewArrival?: boolean;
  isBestSeller?: boolean;
  badgeText?: string;
  defaultVariationId: string;
  variations: ProductVariation[];
}

export interface PromoBanner {
  id: string;
  kind?: 'promo' | 'launch';
  title: string;
  subtitle: string;
  badge: string;
  ctaLabel: string;
  targetCategory: ProductCategory | 'all';
  targetProductId?: string;
  tone: 'blue' | 'red';
  imageKey: ImageKey;
  imageUrl?: string;
  active?: boolean;
  sortOrder?: number;
}

export interface StoreCategoryMeta {
  id: ProductCategory;
  nameEn: string;
  nameAr: string;
  imageKey: ImageKey;
  imageUrl?: string;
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
  active?: boolean;
  sortOrder?: number;
}

export interface StoreContactInfo {
  callNumber: string;
  whatsappNumber: string;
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

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  passwordHash?: string;
  role?: 'customer' | 'admin';
  mustChangePassword?: boolean;
  notificationsEnabled: boolean;
  createdAt: string;
}

export type AddressLabel = 'Home' | 'Office' | 'Other';

export interface DeliveryAddress {
  id: string;
  userId: string;
  label: AddressLabel;
  customLabel?: string;
  flatNo?: string;
  houseBuilding?: string;
  roadStreet?: string;
  area?: string;
  country?: string;
  /** @deprecated Legacy field kept optional for existing saved addresses */
  houseNumber?: string;
  /** @deprecated Legacy field kept optional for existing saved addresses */
  floorNumber?: string;
  /** @deprecated Legacy field kept optional for existing saved addresses */
  buildingStreet?: string;
  recipientName: string;
  phone: string;
  street: string;
  landmark?: string;
  photoUri?: string;
  city: string;
  postalCode?: string;
  isDefault: boolean;
}

export interface CartItem {
  id: string;
  productId: string;
  variationId: string;
  quantity: number;
}

export type OrderStatus =
  | 'pending'
  | 'accepted'
  | 'rejected'
  | 'processing'
  | 'on_the_way'
  | 'delivered'
  | 'cancelled';

export type CancellationReviewStatus =
  | 'none'
  | 'in_review'
  | 'approved'
  | 'declined';

export type DeliverySpeed = 'standard' | 'fast';

export interface OrderTimelineEvent {
  status: OrderStatus;
  title: string;
  description: string;
  timestamp: string;
}

export interface OrderItemSnapshot {
  productId: string;
  productName: string;
  imageKey: ImageKey;
  variationId: string;
  brand: string;
  volume: string;
  sizeLabel: string;
  unitPrice: number;
  quantity: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryNotes?: string;
  address: DeliveryAddress;
  items: OrderItemSnapshot[];
  paymentMethod: 'cash_on_delivery';
  deliverySpeed?: DeliverySpeed;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  firstOrderDiscount?: number;
  total: number;
  status: OrderStatus;
  cancellationRequested?: boolean;
  cancellationRequestedAt?: string;
  cancellationStatus?: CancellationReviewStatus;
  estimatedDelivery: string;
  assignedPartnerId?: string;
  courierName: string;
  courierPhone: string;
  courierVehicle?: string;
  assignedAt?: string;
  createdAt: string;
  timeline: OrderTimelineEvent[];
}

export type NotificationType = 'order' | 'support' | 'announcement';

export interface OrderNotification {
  id: string;
  userId: string;
  orderId: string;
  orderNumber: string;
  type?: NotificationType;
  categoryId?: ProductCategory;
  title: string;
  message: string;
  status: OrderStatus;
  createdAt: string;
  read: boolean;
}

export type AuthStackParamList = {
  Login: { prefillEmail?: string } | undefined;
  Register: undefined;
  ForgotPassword: { initialEmail?: string } | undefined;
};

export type MainTabParamList = {
  HomeTab: undefined;
  CategoriesTab:
    | {
        initialCategory?: ProductCategory;
        initialSubCategory?: ProductSubCategory;
        initialQuery?: string;
        focusToken?: number;
        navToken?: number;
      }
    | undefined;
  CartTab: undefined;
  OrdersTab: undefined;
  ProfileTab: undefined;
};

export type AuthRedirectTarget =
  | { screen: 'Checkout' }
  | { screen: 'Wishlist' }
  | { screen: 'Notifications' }
  | { screen: 'EditProfile'; params?: { focusPassword?: boolean } }
  | { screen: 'ManageAddresses'; params?: { selectForCheckout?: boolean } }
  | { screen: 'AddressForm'; params?: { addressId?: string } };

export type RootStackParamList = {
  Auth:
    | {
        initialMode?: 'login' | 'signup' | 'reset';
        prefillEmail?: string;
        redirectTo?: AuthRedirectTarget;
        promptReason?: string;
      }
    | undefined;
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  ProductDetail: { productId: string; variationId?: string };
  Wishlist: undefined;
  Checkout: undefined;
  OrderConfirmation: { orderId: string };
  OrderTracking: { orderId: string };
  Notifications: undefined;
  EditProfile: { focusPassword?: boolean } | undefined;
  ManageAddresses: { selectForCheckout?: boolean } | undefined;
  AddressForm: { addressId?: string } | undefined;
};
