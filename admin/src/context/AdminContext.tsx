import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  getIdTokenResult,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  User as FirebaseAuthUser,
} from 'firebase/auth';
import {
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  DocumentData,
  getCountFromServer,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  QueryDocumentSnapshot,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref as storageRef, uploadBytes } from 'firebase/storage';
import {
  adminAuth,
  adminDb,
  adminStorage,
  callAdminFunction,
} from '../config/firebase';
import {
  CATEGORIES_META,
  DEFAULT_STORE_BRANDS,
  DEFAULT_WATER_VOLUME_CATEGORIES,
  INITIAL_BANNERS,
  INITIAL_CUSTOMERS,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  normalizeVolumeToken,
  REVENUE_TREND_SEED,
  sanitizeAdminStoreBrandList,
} from '../data/seed';
import { ADMIN_STRINGS, AdminStringKey } from '../i18n/strings';
import {
  AccountRecoveryRequest,
  AdminBanner,
  AdminLanguage,
  AdminSection,
  AdminThemeMode,
  AdminUserState,
  CategoryMeta,
  CustomerRecord,
  DeliveryPartner,
  DeliveryVehicleType,
  Order,
  OrderStatus,
  Product,
  ProductCategory,
  ProductVariation,
  RecoveryRequestStatus,
  RevenueDayPoint,
  StoreBrandMeta,
  StoreContactInfo,
  WaterVolumeCategory,
} from '../types';

const PREFS_STORAGE_KEY = '@anosh/admin_prefs_v1';

export interface LowStockAlertItem {
  productId: string;
  productName: string;
  productNameAr?: string;
  category: ProductCategory;
  imageKey: string;
  variation: ProductVariation;
}

export interface CategoryStatItem {
  category: ProductCategory;
  nameEn: string;
  nameAr: string;
  productCount: number;
  skuCount: number;
  totalStock: number;
  revenueBhd: number;
  accentHex: string;
}

export interface AdminToast {
  id: string;
  text: string;
  tone: 'crimson' | 'blue';
}

export interface AnalyticsSummary {
  totalOrders: number;
  nonCancelledOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  totalRevenue: number;
  freeDeliveryOrders: number;
  totalCustomers: number;
  revenueByCategory: Record<string, number>;
}

const ORDERS_PAGE_SIZE = 150;
const USERS_PAGE_SIZE = 150;

interface AdminContextValue {
  // Auth
  adminUser: AdminUserState | null;
  authLoading: boolean;
  authError: string | null;
  isAdminDenied: boolean;
  signedInEmail: string | null;
  signInAdmin: (email: string, password: string) => Promise<string | null>;
  sendAdminResetEmail: (email: string) => Promise<string | null>;
  signOutAdmin: () => Promise<void>;

  // Navigation & Preferences
  section: AdminSection;
  setSection: (section: AdminSection) => void;
  globalQuery: string;
  setGlobalQuery: (q: string) => void;
  productCategoryFilter: 'all' | ProductCategory;
  setProductCategoryFilter: (cat: 'all' | ProductCategory) => void;
  openCategoryProducts: (cat: ProductCategory) => void;
  language: AdminLanguage;
  toggleLanguage: () => void;
  theme: AdminThemeMode;
  toggleTheme: () => void;
  t: (key: AdminStringKey) => string;

  // Store Data
  categories: CategoryMeta[];
  brands: StoreBrandMeta[];
  waterVolumeCategories: WaterVolumeCategory[];
  products: Product[];
  orders: Order[];
  banners: AdminBanner[];
  customers: CustomerRecord[];
  deliveryPartners: DeliveryPartner[];
  recoveryRequests: AccountRecoveryRequest[];
  revenueSeries: RevenueDayPoint[];
  toast: AdminToast | null;

  // Derived metrics
  totalRevenue: number;
  totalOrdersCount: number;
  totalCustomersCount: number;
  serverStatusCounts: Partial<Record<OrderStatus, number>> | null;
  loadOrdersForStatus: (status: OrderStatus) => Promise<void>;
  hasMoreOrders: boolean;
  loadingMoreOrders: boolean;
  searchingOrders: boolean;
  loadMoreOrders: () => Promise<void>;
  searchOrdersByQuery: (term: string) => Promise<void>;
  clearOrderSearch: () => void;
  hasMoreCustomers: boolean;
  loadingMoreCustomers: boolean;
  searchingCustomers: boolean;
  loadMoreCustomers: () => Promise<void>;
  searchCustomersByQuery: (term: string) => Promise<void>;
  clearCustomerSearch: () => void;
  activePipelineCount: number;
  pendingRecoveryCount: number;
  deliveredOrdersCount: number;
  freeDeliveryRate: number;
  averageOrderValue: number;
  lowStockAlerts: LowStockAlertItem[];
  categoryStats: CategoryStatItem[];

  // Actions
  updatingOrderIds: Record<string, boolean>;
  updateOrderStatus: (
    orderId: string,
    status: OrderStatus,
    options?: { dismissCancellationRequest?: boolean },
  ) => void;
  markOrdersDeliveredBulk: (
    orderIds: string[],
  ) => Promise<{ ok: boolean; updatedCount: number; error?: string }>;
  assignDeliveryPartner: (input: {
    orderId: string;
    partnerId: string | null;
    dispatchNow?: boolean;
    notifyCustomer?: boolean;
  }) => Promise<boolean>;
  upsertDeliveryPartner: (partner: DeliveryPartner) => Promise<boolean>;
  toggleDeliveryPartnerActive: (partnerId: string) => void;
  deleteDeliveryPartner: (partnerId: string) => void;
  updateVariationStock: (
    productId: string,
    variationId: string,
    nextStock: number,
  ) => void;
  restockVariation: (
    productId: string,
    variationId: string,
    delta?: number,
  ) => void;
  upsertCategory: (category: CategoryMeta) => void;
  moveCategoryOrder: (categoryId: string, direction: 'up' | 'down') => void;
  toggleCategoryActive: (categoryId: string) => void;
  deleteCategory: (categoryId: string) => void;
  upsertBrand: (brand: StoreBrandMeta) => void;
  moveBrandOrder: (brandId: string, direction: 'up' | 'down') => void;
  toggleBrandActive: (brandId: string) => void;
  deleteBrand: (brandId: string) => void;
  upsertWaterVolumeCategory: (vol: WaterVolumeCategory) => void;
  moveWaterVolumeOrder: (id: string, direction: 'up' | 'down') => void;
  toggleWaterVolumeActive: (id: string) => void;
  deleteWaterVolumeCategory: (id: string) => void;
  upsertProduct: (product: Product) => void;
  deleteProduct: (productId: string) => void;
  translateProductName: (
    text: string,
    category?: string,
  ) => Promise<{ textAr: string; provider: string } | null>;
  bulkTranslateMissingProducts: () => Promise<number>;
  upsertBanner: (banner: AdminBanner) => void;
  toggleBannerActive: (bannerId: string) => void;
  deleteBanner: (bannerId: string) => void;
  uploadImageAsset: (
    folder: 'catalog' | 'banners',
    id: string,
    file: File,
  ) => Promise<string>;
  exportSnapshot: () => void;
  mockDataRemoved: boolean;
  storeContact: StoreContactInfo;
  storeContactModalOpen: boolean;
  setStoreContactModalOpen: (open: boolean) => void;
  updateStoreContact: (input: StoreContactInfo) => Promise<boolean>;
  recoverCustomerAccount: (input: {
    targetUid: string;
    newEmail?: string;
    temporaryPassword?: string;
    requestId?: string;
    resolutionNote?: string;
  }) => Promise<{ ok: boolean; error?: string; email?: string; passwordReset?: boolean }>;
  updateCustomer: (input: {
    targetUid: string;
    fullName: string;
    email: string;
    phone: string;
    city: string;
    addressSummary: string;
  }) => Promise<{ ok: boolean; error?: string; email?: string }>;
  setCustomerSuspended: (input: {
    targetUid: string;
    suspended: boolean;
    reason?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  deleteCustomer: (
    targetUid: string,
  ) => Promise<{ ok: boolean; error?: string; scrubbedOrders?: number }>;
  dismissRecoveryRequest: (
    requestId: string,
    resolutionNote?: string,
  ) => Promise<string | null>;
  browserAlertPermission: NotificationPermission | 'unsupported';
  requestBrowserAlerts: () => Promise<NotificationPermission | 'unsupported'>;
  sendCustomerNotification: (input: {
    target: 'all' | 'user';
    targetUid?: string;
    title: string;
    message: string;
    type?: 'announcement' | 'support';
    categoryId?: string;
  }) => Promise<{ ok: boolean; recipientCount?: number; pushedCount?: number; error?: string }>;
}

const AdminContext = createContext<AdminContextValue | null>(null);

async function fireWebAlertNotification(title: string, body: string): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg?.showNotification) {
        await reg.showNotification(title, {
          body,
          icon: '/icons/icon-192.png',
          badge: '/icons/icon-192.png',
          tag: `anosh-admin-${Date.now()}`,
        });
        return;
      }
    }
    new Notification(title, { body, icon: '/icons/icon-192.png' });
  } catch {
    // Ignore browser notification restrictions
  }
}

function playAdminAlertTone(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.09);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 350);
  } catch {
    // Ignore autoplay audio restrictions prior to gesture
  }
}

function normalizeCategories(items?: CategoryMeta[]): CategoryMeta[] {
  const source = items?.length ? items : CATEGORIES_META;
  return [...source]
    .map((c, idx) => ({
      ...c,
      active: c.active ?? true,
      sortOrder: typeof c.sortOrder === 'number' ? c.sortOrder : idx + 1,
    }))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

function normalizeOrderStatus(raw: string): OrderStatus {
  switch (raw) {
    case 'placed':
    case 'pending':
    case 'confirmed':
    case 'accepted':
      return 'accepted';
    case 'rejected':
      return 'rejected';
    case 'processing':
      return 'processing';
    case 'out_for_delivery':
    case 'on_the_way':
      return 'on_the_way';
    case 'delivered':
      return 'delivered';
    case 'cancelled':
      return 'cancelled';
    default:
      return 'accepted';
  }
}

function cleanFirestoreData<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

type BatchWriteOp = {
  ref: ReturnType<typeof doc>;
  data: Record<string, unknown>;
};

/** Commits Firestore merge writes in small batches so rule read limits are never exceeded. */
async function commitMergeBatches(
  ops: BatchWriteOp[],
  chunkSize = 8,
): Promise<void> {
  for (let i = 0; i < ops.length; i += chunkSize) {
    const batch = writeBatch(adminDb);
    for (const op of ops.slice(i, i + chunkSize)) {
      batch.set(op.ref, op.data, { merge: true });
    }
    await batch.commit();
  }
}

/** Ensures owner account claims are minted and refreshed in the active Auth ID token. */
async function ensureOwnerAdminToken(user: FirebaseAuthUser): Promise<boolean> {
  let tokenResult = await getIdTokenResult(user);
  let hasClaim =
    tokenResult.claims.admin === true || tokenResult.claims.role === 'admin';

  if (
    !hasClaim &&
    (user.email ?? '').trim().toLowerCase() === 'anoshtrading@gmail.com'
  ) {
    try {
      await callAdminFunction('claimOwnerAdminRole')({});
      tokenResult = await getIdTokenResult(user, true);
      hasClaim =
        tokenResult.claims.admin === true ||
        tokenResult.claims.role === 'admin';
    } catch {
      // Fall through to Firestore user role fallback
    }
  }
  return hasClaim;
}

const BASELINE_CATEGORY_REVENUE: Record<string, number> = {
  water: 4680,
  sparkling_water: 1640,
  still_water: 2390,
  soft_drinks: 3120,
  juices: 1980,
  cakes_bakes: 2210,
  tissue: 1490,
  baby_care: 0,
  offers: 3890,
};

const MOCK_PRODUCT_IDS = new Set(INITIAL_PRODUCTS.map((p) => p.id));
const MOCK_BANNER_IDS = new Set(INITIAL_BANNERS.map((b) => b.id));

function buildLiveRevenueSeries(ordersList: Order[]): RevenueDayPoint[] {
  const days: RevenueDayPoint[] = [];
  const monthNames = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const bucketMap = new Map<string, { revenue: number; count: number }>();

  for (const o of ordersList) {
    const dt = new Date(o.createdAt);
    if (Number.isNaN(dt.getTime())) continue;
    const key = dt.toISOString().slice(0, 10);
    const prev = bucketMap.get(key) ?? { revenue: 0, count: 0 };
    bucketMap.set(key, {
      revenue: prev.revenue + (Number(o.total) || 0),
      count: prev.count + 1,
    });
  }

  const now = new Date();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = `${monthNames[d.getMonth()]} ${d.getDate()}`;
    const shortLabel = String(d.getDate()).padStart(2, '0');
    const bucket = bucketMap.get(key);
    days.push({
      dateLabel: label,
      shortLabel,
      revenueBhd: Number((bucket?.revenue ?? 0).toFixed(3)),
      ordersCount: bucket?.count ?? 0,
    });
  }
  return days;
}

function mapOrderDocSnapshot(
  d: QueryDocumentSnapshot<DocumentData>,
): Order {
  const raw = d.data() as Record<string, unknown>;
  const addr = (raw.address as Record<string, unknown>) ?? {};
  const status = normalizeOrderStatus(String(raw.status ?? 'accepted'));
  const cancellationRequested =
    raw.cancellationRequested === true &&
    status !== 'cancelled' &&
    status !== 'rejected' &&
    status !== 'delivered';

  const areaText = String(addr.area ?? raw.city ?? addr.city ?? 'Kingdom of Bahrain').trim();
  const flatRaw = String(addr.flatNo ?? '').trim();
  const houseRaw = String(addr.houseBuilding ?? addr.houseNumber ?? '').trim();
  const roadRaw = String(addr.roadStreet ?? addr.buildingStreet ?? '').trim();
  const countryRaw = String(addr.country ?? '').trim() || 'Kingdom of Bahrain';

  const flatLine = flatRaw
    ? /^(flat|apt|apartment|suite|unit|office|room|شقة)\b/i.test(flatRaw)
      ? flatRaw
      : `Flat no: ${flatRaw}`
    : '';
  const houseLine = houseRaw
    ? /^(house|bldg|building|villa|tower|block|house\s*\/\s*building|منزل|بيت|مبنى|فيلا)\b/i.test(houseRaw)
      ? houseRaw
      : /^\d+[a-zA-Z]?$/.test(houseRaw)
        ? `House / Building: ${houseRaw}`
        : houseRaw
    : '';
  const roadLine = roadRaw
    ? /^(road|rd|street|st|ave|avenue|highway|way|lane|road\s*\/\s*street|طريق|شارع)\b/i.test(roadRaw)
      ? roadRaw
      : /^\d+[a-zA-Z]?$/.test(roadRaw)
        ? `Road / Street: ${roadRaw}`
        : roadRaw
    : '';

  const hasStructured = Boolean(flatLine || houseLine || roadLine || String(addr.area ?? '').trim());
  const streetFallback = String(raw.addressLine ?? addr.street ?? '').trim();
  const addressLines = hasStructured
    ? [flatLine, houseLine, roadLine, areaText, countryRaw].filter(Boolean)
    : [
        streetFallback,
        areaText && !streetFallback.toLowerCase().includes(areaText.toLowerCase())
          ? areaText
          : '',
        !streetFallback.toLowerCase().includes('bahrain') &&
        areaText.toLowerCase() !== 'kingdom of bahrain'
          ? countryRaw
          : '',
      ].filter(Boolean);

  return {
    id: d.id,
    orderNumber: String(raw.orderNumber ?? d.id),
    customerId: String(raw.userId ?? raw.customerId ?? ''),
    customerName: String(raw.customerName ?? 'Customer'),
    customerPhone: String(raw.customerPhone ?? ''),
    city: areaText,
    addressLine: addressLines.join(', ') || streetFallback,
    addressLines,
    items: (Array.isArray(raw.items) ? raw.items : []) as Order['items'],
    subtotal: Number(raw.subtotal ?? 0),
    deliveryFee: Number(raw.deliveryFee ?? 0),
    firstOrderDiscount: Number(raw.firstOrderDiscount ?? 0),
    total: Number(raw.total ?? 0),
    paymentMethod: 'cash_on_delivery',
    deliverySpeed: raw.deliverySpeed === 'fast' ? 'fast' : 'standard',
    status,
    cancellationRequested,
    cancellationRequestedAt:
      typeof raw.cancellationRequestedAt === 'string' &&
      raw.cancellationRequestedAt
        ? raw.cancellationRequestedAt
        : undefined,
    cancellationStatus:
      raw.cancellationStatus === 'in_review' ||
      raw.cancellationStatus === 'approved' ||
      raw.cancellationStatus === 'declined'
        ? raw.cancellationStatus
        : 'none',
    assignedPartnerId:
      typeof raw.assignedPartnerId === 'string' &&
      raw.assignedPartnerId.trim()
        ? raw.assignedPartnerId.trim()
        : undefined,
    courierName: String(raw.courierName ?? 'Anosh Dispatch'),
    courierPhone:
      typeof raw.courierPhone === 'string' && raw.courierPhone.trim()
        ? raw.courierPhone.trim()
        : undefined,
    courierVehicle:
      typeof raw.courierVehicle === 'string' && raw.courierVehicle.trim()
        ? raw.courierVehicle.trim()
        : undefined,
    assignedAt:
      typeof raw.assignedAt === 'string' && raw.assignedAt.trim()
        ? raw.assignedAt.trim()
        : undefined,
    createdAt: String(raw.createdAt ?? new Date().toISOString()),
    deliveryWindow: String(
      raw.deliveryWindow ?? raw.estimatedDelivery ?? 'Within 12 hours',
    ),
  };
}

function mapUserDocToCustomer(
  d: QueryDocumentSnapshot<DocumentData>,
): CustomerRecord | null {
  const raw = d.data() as Record<string, unknown>;
  if (raw.role === 'admin' || d.id.startsWith('cust-') || d.id.startsWith('demo-')) {
    return null;
  }
  const fcmCount = Array.isArray(raw.fcmTokens) ? raw.fcmTokens.length : 0;
  const expoCount = Array.isArray(raw.expoPushTokens) ? raw.expoPushTokens.length : 0;
  return {
    id: d.id,
    fullName: String(raw.fullName ?? 'Customer'),
    email: String(raw.email ?? ''),
    phone: String(raw.phone ?? ''),
    city: String(raw.city ?? 'Bahrain'),
    addressSummary: String(
      raw.addressSummary ?? 'Registered Firebase customer',
    ),
    joinedAt: String(raw.createdAt ?? new Date().toISOString()),
    notificationsEnabled: raw.notificationsEnabled !== false,
    pushTokensCount: fcmCount + expoCount,
    ordersCount:
      typeof raw.ordersCount === 'number' && Number.isFinite(raw.ordersCount)
        ? raw.ordersCount
        : undefined,
    totalSpend:
      typeof raw.totalSpend === 'number' && Number.isFinite(raw.totalSpend)
        ? raw.totalSpend
        : undefined,
    lastOrderNumber:
      typeof raw.lastOrderNumber === 'string' && raw.lastOrderNumber
        ? raw.lastOrderNumber
        : undefined,
    emailLower:
      typeof raw.emailLower === 'string' ? raw.emailLower : undefined,
    fullNameLower:
      typeof raw.fullNameLower === 'string' ? raw.fullNameLower : undefined,
    suspended: raw.suspended === true,
    suspendedAt:
      typeof raw.suspendedAt === 'string' && raw.suspendedAt
        ? raw.suspendedAt
        : undefined,
    suspendedReason:
      typeof raw.suspendedReason === 'string' && raw.suspendedReason
        ? raw.suspendedReason
        : undefined,
  };
}

const MOCK_REMOVED_PREF_KEY = 'anosh_admin_mock_removed_v1';

function loadSavedMockRemoved(): boolean {
  try {
    return window.localStorage.getItem(MOCK_REMOVED_PREF_KEY) === 'true';
  } catch {
    return false;
  }
}

function loadSavedPrefs(): { language: AdminLanguage; theme: AdminThemeMode } {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { language: 'en', theme: 'light' };
    const parsed = JSON.parse(raw) as { language?: string; theme?: string };
    return {
      language: parsed.language === 'ar' ? 'ar' : 'en',
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
    };
  } catch {
    return { language: 'en', theme: 'light' };
  }
}

export const AdminProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const initialPrefs = useMemo(() => loadSavedPrefs(), []);

  const [adminUser, setAdminUser] = useState<AdminUserState | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAdminDenied, setIsAdminDenied] = useState(false);
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);

  const [section, setSection] = useState<AdminSection>('dashboard');
  const [globalQuery, setGlobalQuery] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState<
    'all' | ProductCategory
  >('all');
  const [categories, setCategories] = useState<CategoryMeta[]>(CATEGORIES_META);
  const [brands, setBrands] = useState<StoreBrandMeta[]>(DEFAULT_STORE_BRANDS);
  const [waterVolumeCategories, setWaterVolumeCategories] = useState<
    WaterVolumeCategory[]
  >(DEFAULT_WATER_VOLUME_CATEGORIES);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [updatingOrderIds, setUpdatingOrderIds] = useState<Record<string, boolean>>({});
  const [banners, setBanners] = useState<AdminBanner[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [deliveryPartners, setDeliveryPartners] = useState<DeliveryPartner[]>([]);
  const [recoveryRequests, setRecoveryRequests] = useState<AccountRecoveryRequest[]>([]);
  const [analyticsSummary, setAnalyticsSummary] = useState<AnalyticsSummary | null>(null);
  const [serverOrderCount, setServerOrderCount] = useState<number | null>(null);
  const [serverUserCount, setServerUserCount] = useState<number | null>(null);
  const [serverStatusCounts, setServerStatusCounts] = useState<Partial<Record<OrderStatus, number>> | null>(null);
  const [hasMoreOrders, setHasMoreOrders] = useState(false);
  const [loadingMoreOrders, setLoadingMoreOrders] = useState(false);
  const [searchingOrders, setSearchingOrders] = useState(false);
  const [hasMoreCustomers, setHasMoreCustomers] = useState(false);
  const [loadingMoreCustomers, setLoadingMoreCustomers] = useState(false);
  const [searchingCustomers, setSearchingCustomers] = useState(false);
  const [mockDataRemoved, setMockDataRemoved] = useState<boolean>(() =>
    loadSavedMockRemoved(),
  );
  const [storeContact, setStoreContact] = useState<StoreContactInfo>({
    callNumber: '39255091',
    whatsappNumber: '39255091',
  });
  const [storeContactModalOpen, setStoreContactModalOpen] = useState(false);
  const [language, setLanguage] = useState<AdminLanguage>(initialPrefs.language);
  const [theme, setTheme] = useState<AdminThemeMode>(initialPrefs.theme);
  const [toast, setToast] = useState<AdminToast | null>(null);
  const [browserAlertPermission, setBrowserAlertPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported',
  );

  const ordersInitRef = useRef(false);
  const seenOrderIdsRef = useRef<Set<string>>(new Set());
  const seenCancelReqIdsRef = useRef<Set<string>>(new Set());
  const recoveryInitRef = useRef(false);
  const seenRecoveryIdsRef = useRef<Set<string>>(new Set());
  const mockDataRemovedRef = useRef(loadSavedMockRemoved());
  const productsLoadedRef = useRef(false);
  const latestProductsRef = useRef<Product[]>([]);
  const bannersLoadedRef = useRef(false);
  const latestBannersRef = useRef<AdminBanner[]>([]);
  const usersLoadedRef = useRef(false);
  const latestCustomersRef = useRef<CustomerRecord[]>([]);
  const activeOrdersRef = useRef<Order[]>([]);
  const recentOrdersRef = useRef<Order[]>([]);
  const extraOrdersRef = useRef<Order[]>([]);
  const searchedOrdersRef = useRef<Order[]>([]);
  const lastRecentOrderDocRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const latestUsersPageRef = useRef<CustomerRecord[]>([]);
  const extraCustomersRef = useRef<CustomerRecord[]>([]);
  const searchedCustomersRef = useRef<CustomerRecord[]>([]);
  const lastUserDocRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({ language, theme }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [language, theme]);

  const pushToast = useCallback(
    (text: string, tone: 'crimson' | 'blue' = 'blue') => {
      const id = `toast-${Date.now()}-${Math.random()}`;
      setToast({ id, text, tone });
      window.setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 3000);
    },
    [],
  );

  const reportMutationError = useCallback(
    (err: unknown, fallback: string) => {
      pushToast(err instanceof Error ? err.message : fallback, 'crimson');
    },
    [pushToast],
  );

  const seedFirestoreCatalog = useCallback(async (force = false) => {
    if (adminAuth.currentUser) {
      await ensureOwnerAdminToken(adminAuth.currentUser);
    }

    const [prodSnap, catSnap, settingsSnap, waterVolSnap, brandsSnap] = await Promise.all([
      getDocs(collection(adminDb, 'products')),
      getDocs(collection(adminDb, 'categories')),
      getDoc(doc(adminDb, 'settings', 'store')).catch(() => null),
      getDoc(doc(adminDb, 'settings', 'waterVolumes')).catch(() => null),
      getDoc(doc(adminDb, 'settings', 'brands')).catch(() => null),
    ]);

    const storeMeta = settingsSnap?.exists()
      ? (settingsSnap.data() as Record<string, unknown>)
      : null;

    if (!waterVolSnap?.exists()) {
      await setDoc(
        doc(adminDb, 'settings', 'waterVolumes'),
        {
          items: cleanFirestoreData(DEFAULT_WATER_VOLUME_CATEGORIES),
          updatedAt: new Date().toISOString(),
        },
        { merge: true },
      ).catch(() => {});
    }

    if (!brandsSnap?.exists() || force) {
      await setDoc(
        doc(adminDb, 'settings', 'brands'),
        {
          items: cleanFirestoreData(DEFAULT_STORE_BRANDS),
          updatedAt: new Date().toISOString(),
        },
        { merge: true },
      ).catch(() => {});
      if (force) {
        setBrands(DEFAULT_STORE_BRANDS);
      }
    }

    if (!force && (storeMeta?.mockDataRemoved === true || storeMeta?.initialized === true)) {
      return;
    }

    if (!force && !prodSnap.empty && !catSnap.empty) {
      return;
    }

    const iso = new Date().toISOString();
    const ops: BatchWriteOp[] = [
      ...CATEGORIES_META.map((cat) => ({
        ref: doc(adminDb, 'categories', cat.id),
        data: cleanFirestoreData(cat) as unknown as Record<string, unknown>,
      })),
      ...INITIAL_PRODUCTS.map((p) => ({
        ref: doc(adminDb, 'products', p.id),
        data: cleanFirestoreData({
          ...p,
          highlights: [p.tagline],
          defaultVariationId: p.variations[0]?.id ?? '',
          updatedAt: iso,
        }) as unknown as Record<string, unknown>,
      })),
      ...INITIAL_BANNERS.map((b, idx) => ({
        ref: doc(adminDb, 'banners', b.id),
        data: cleanFirestoreData({
          ...b,
          kind: b.group === 'whats_new' ? 'launch' : 'promo',
          sortOrder: idx + 1,
        }) as unknown as Record<string, unknown>,
      })),
      {
        ref: doc(adminDb, 'settings', 'store'),
        data: {
          mockDataRemoved: false,
          initialized: true,
          updatedAt: iso,
        },
      },
    ];

    const ordersSnap = await getDocs(collection(adminDb, 'orders'));
    if (ordersSnap.empty) {
      INITIAL_ORDERS.forEach((o) => {
        ops.push({
          ref: doc(adminDb, 'orders', o.id),
          data: cleanFirestoreData({
            ...o,
            userId: o.customerId,
          }) as unknown as Record<string, unknown>,
        });
      });
    }

    await commitMergeBatches(ops);
    mockDataRemovedRef.current = false;
    setMockDataRemoved(false);
    try {
      window.localStorage.setItem(MOCK_REMOVED_PREF_KEY, 'false');
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Auth listener with custom-claim + owner-bootstrap verification
  useEffect(() => {
    const unsub = onAuthStateChanged(adminAuth, async (user) => {
      setAuthError(null);
      if (!user) {
        setAdminUser(null);
        setSignedInEmail(null);
        setIsAdminDenied(false);
        setAuthLoading(false);
        return;
      }

      setSignedInEmail(user.email ?? null);
      try {
        let hasAdminClaim = await ensureOwnerAdminToken(user);

        if (!hasAdminClaim) {
          const userSnap = await getDoc(doc(adminDb, 'users', user.uid));
          if (userSnap.exists() && userSnap.data().role === 'admin') {
            hasAdminClaim = true;
          }
        }

        if (!hasAdminClaim) {
          setAdminUser(null);
          setIsAdminDenied(true);
          setAuthLoading(false);
          return;
        }

        setIsAdminDenied(false);
        setAdminUser({
          uid: user.uid,
          email: user.email ?? '',
          displayName: user.displayName ?? 'Anosh Admin',
        });
        setAuthLoading(false);
        seedFirestoreCatalog(false).catch((err) => {
          reportMutationError(err, 'Initial catalog sync failed');
        });
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Auth check failed.');
        setAdminUser(null);
        setAuthLoading(false);
      }
    });

    return unsub;
  }, [reportMutationError, seedFirestoreCatalog]);

  // Live Firestore subscriptions once signed in as Admin
  useEffect(() => {
    if (!adminUser) return;

    const unsubStoreSettings = onSnapshot(
      doc(adminDb, 'settings', 'store'),
      (snap) => {
        const data = snap.exists() ? snap.data() : undefined;
        const removed = Boolean(data?.mockDataRemoved === true);
        mockDataRemovedRef.current = removed;
        setMockDataRemoved(removed);
        if (data) {
          setStoreContact({
            callNumber:
              typeof data.callNumber === 'string' && data.callNumber.trim()
                ? data.callNumber.trim()
                : '39255091',
            whatsappNumber:
              typeof data.whatsappNumber === 'string' &&
              data.whatsappNumber.trim()
                ? data.whatsappNumber.trim()
                : '39255091',
          });
        }
        try {
          window.localStorage.setItem(
            MOCK_REMOVED_PREF_KEY,
            removed ? 'true' : 'false',
          );
        } catch {
          // Ignore storage errors
        }
        if (removed) {
          if (productsLoadedRef.current) {
            setProducts(latestProductsRef.current);
          } else {
            setProducts((prev) => prev.filter((p) => !MOCK_PRODUCT_IDS.has(p.id)));
          }
          if (bannersLoadedRef.current) {
            setBanners(latestBannersRef.current);
          } else {
            setBanners((prev) => prev.filter((b) => !MOCK_BANNER_IDS.has(b.id)));
          }
          if (usersLoadedRef.current) {
            setCustomers(latestCustomersRef.current);
          } else {
            setCustomers([]);
          }
        } else {
          if (productsLoadedRef.current && latestProductsRef.current.length === 0) {
            setProducts(INITIAL_PRODUCTS);
          }
          if (bannersLoadedRef.current && latestBannersRef.current.length === 0) {
            setBanners(INITIAL_BANNERS);
          }
          if (usersLoadedRef.current && latestCustomersRef.current.length === 0) {
            setCustomers(INITIAL_CUSTOMERS);
          }
        }
      },
      () => {},
    );

    const unsubWaterVolumes = onSnapshot(
      doc(adminDb, 'settings', 'waterVolumes'),
      (snap) => {
        if (!snap.exists()) return;
        const rawItems = snap.data()?.items;
        if (!Array.isArray(rawItems)) return;
        const parsed: WaterVolumeCategory[] = rawItems
          .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
          .map((raw, idx) => {
            const labelEn = String(raw.labelEn ?? '').trim();
            const labelAr = String(raw.labelAr ?? labelEn).trim();
            return {
              id: String(raw.id ?? `vol-${idx + 1}`),
              labelEn,
              labelAr: labelAr || labelEn,
              volumeMatch:
                normalizeVolumeToken(String(raw.volumeMatch ?? labelEn)) ||
                normalizeVolumeToken(labelEn),
              brandId:
                typeof raw.brandId === 'string' && raw.brandId.trim()
                  ? raw.brandId.trim()
                  : undefined,
              active: raw.active !== false,
              sortOrder: typeof raw.sortOrder === 'number' ? raw.sortOrder : idx + 1,
            };
          })
          .filter((v) => v.labelEn.length > 0)
          .sort((a, b) => a.sortOrder - b.sortOrder);
        setWaterVolumeCategories(parsed);
      },
      () => {},
    );

    const unsubBrands = onSnapshot(
      doc(adminDb, 'settings', 'brands'),
      (snap) => {
        if (!snap.exists()) return;
        const rawItems = snap.data()?.items;
        if (!Array.isArray(rawItems)) return;
        setBrands(sanitizeAdminStoreBrandList(rawItems));
      },
      () => {},
    );

    const unsubCategories = onSnapshot(
      query(collection(adminDb, 'categories'), orderBy('sortOrder', 'asc')),
      (snap) => {
        if (snap.empty) return;
        setCategories(
          normalizeCategories(
            snap.docs.map((d) => ({ ...(d.data() as CategoryMeta), id: d.id })),
          ),
        );
      },
      () => {},
    );

    const unsubProducts = onSnapshot(
      collection(adminDb, 'products'),
      (snap) => {
        const mapped = snap.docs.map((d) => ({ ...(d.data() as Product), id: d.id }));
        productsLoadedRef.current = true;
        latestProductsRef.current = mapped;
        if (snap.empty && !mockDataRemovedRef.current) {
          setProducts(INITIAL_PRODUCTS);
          return;
        }
        setProducts(mapped);
      },
      () => {},
    );

    ordersInitRef.current = false;
    seenOrderIdsRef.current = new Set();
    seenCancelReqIdsRef.current = new Set();
    recoveryInitRef.current = false;
    seenRecoveryIdsRef.current = new Set();

    const unsubOrdersActive = (() => {
      const mergeAndSetOrders = (notifyNew: boolean) => {
        const byId = new Map<string, Order>();
        for (const list of [
          activeOrdersRef.current,
          recentOrdersRef.current,
          extraOrdersRef.current,
          searchedOrdersRef.current,
        ]) {
          for (const ord of list) {
            byId.set(ord.id, ord);
          }
        }
        const merged = Array.from(byId.values()).sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt),
        );
        setOrders(merged);

        if (!notifyNew) return;
        if (!ordersInitRef.current) {
          ordersInitRef.current = true;
          seenOrderIdsRef.current = new Set(merged.map((o) => o.id));
          seenCancelReqIdsRef.current = new Set(
            merged.filter((o) => o.cancellationRequested).map((o) => o.id),
          );
          return;
        }

        for (const ord of merged) {
          if (!seenOrderIdsRef.current.has(ord.id)) {
            seenOrderIdsRef.current.add(ord.id);
            if (ord.status === 'accepted' || ord.status === 'pending') {
              const title = `New COD Order #${ord.orderNumber}`;
              const body = `${ord.customerName} • BD ${ord.total.toFixed(3)} (${ord.city})`;
              pushToast(`${title} • ${body}`, 'crimson');
              playAdminAlertTone();
              void fireWebAlertNotification(title, body);
            }
          }

          if (ord.cancellationRequested) {
            if (!seenCancelReqIdsRef.current.has(ord.id)) {
              seenCancelReqIdsRef.current.add(ord.id);
              const title = `Cancellation Request #${ord.orderNumber}`;
              const body = `${ord.customerName} requested order cancellation (BD ${ord.total.toFixed(3)})`;
              pushToast(`${title} • ${body}`, 'crimson');
              playAdminAlertTone();
              void fireWebAlertNotification(title, body);
            }
          } else {
            seenCancelReqIdsRef.current.delete(ord.id);
          }
        }
      };

      const unsubRecent = onSnapshot(
        query(
          collection(adminDb, 'orders'),
          orderBy('createdAt', 'desc'),
          limit(ORDERS_PAGE_SIZE),
        ),
        (snap) => {
          const mapped = snap.docs.map(mapOrderDocSnapshot);
          recentOrdersRef.current = mapped;
          if (extraOrdersRef.current.length === 0) {
            lastRecentOrderDocRef.current =
              snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
            setHasMoreOrders(snap.docs.length >= ORDERS_PAGE_SIZE);
          }
          mergeAndSetOrders(true);
        },
        () => {},
      );

      const unsubOpen = onSnapshot(
        query(
          collection(adminDb, 'orders'),
          where('status', 'in', ['pending', 'accepted', 'processing', 'on_the_way']),
        ),
        (snap) => {
          activeOrdersRef.current = snap.docs.map(mapOrderDocSnapshot);
          mergeAndSetOrders(true);
        },
        () => {},
      );

      return () => {
        unsubRecent();
        unsubOpen();
      };
    })();

    const unsubOrders = unsubOrdersActive;

    const unsubAnalytics = onSnapshot(
      doc(adminDb, 'analytics', 'summary'),
      (snap) => {
        if (!snap.exists()) {
          setAnalyticsSummary(null);
          return;
        }
        const data = snap.data() as Record<string, unknown>;
        const rawCat =
          data.revenueByCategory && typeof data.revenueByCategory === 'object'
            ? (data.revenueByCategory as Record<string, unknown>)
            : {};
        const revenueByCategory: Record<string, number> = {};
        for (const [k, v] of Object.entries(rawCat)) {
          revenueByCategory[k] = Number(v ?? 0) || 0;
        }
        setAnalyticsSummary({
          totalOrders: Number(data.totalOrders ?? 0) || 0,
          nonCancelledOrders: Number(data.nonCancelledOrders ?? 0) || 0,
          deliveredOrders: Number(data.deliveredOrders ?? 0) || 0,
          cancelledOrders: Number(data.cancelledOrders ?? 0) || 0,
          totalRevenue: Number(data.totalRevenue ?? 0) || 0,
          freeDeliveryOrders: Number(data.freeDeliveryOrders ?? 0) || 0,
          totalCustomers: Number(data.totalCustomers ?? 0) || 0,
          revenueByCategory,
        });
      },
      () => {},
    );

    const refreshCountsInitial = async () => {
      try {
        const statuses: OrderStatus[] = [
          'pending',
          'accepted',
          'processing',
          'on_the_way',
          'delivered',
          'rejected',
          'cancelled',
        ];
        const [totalSnap, userSnap, ...statusSnaps] = await Promise.all([
          getCountFromServer(collection(adminDb, 'orders')),
          getCountFromServer(collection(adminDb, 'users')),
          ...statuses.map((st) =>
            getCountFromServer(
              query(collection(adminDb, 'orders'), where('status', '==', st)),
            ),
          ),
        ]);
        setServerOrderCount(totalSnap.data().count);
        setServerUserCount(userSnap.data().count);
        const nextCounts: Partial<Record<OrderStatus, number>> = {};
        statuses.forEach((st, i) => {
          nextCounts[st] = statusSnaps[i].data().count;
        });
        setServerStatusCounts(nextCounts);
      } catch {
        // Fallback to loaded orders counts
      }
    };
    void refreshCountsInitial();

    const unsubBanners = onSnapshot(
      collection(adminDb, 'banners'),
      (snap) => {
        const mapped: AdminBanner[] = snap.docs.map((d) => {
          const raw = d.data() as Record<string, unknown>;
          const group =
            raw.group === 'curated_offer' || raw.group === 'whats_new'
              ? raw.group
              : raw.kind === 'launch'
                ? 'whats_new'
                : 'curated_offer';
          return {
            id: d.id,
            group,
            title: String(raw.title ?? ''),
            subtitle: String(raw.subtitle ?? ''),
            badge: String(raw.badge ?? ''),
            ctaLabel: String(raw.ctaLabel ?? 'Explore'),
            targetCategory: (raw.targetCategory as ProductCategory | 'all') ?? 'all',
            tone: raw.tone === 'blue' ? 'blue' : 'red',
            imageKey: String(raw.imageKey ?? 'banner-water-deal'),
            imageUrl:
              typeof raw.imageUrl === 'string' ? raw.imageUrl : undefined,
            active: raw.active !== false,
          };
        });
        bannersLoadedRef.current = true;
        latestBannersRef.current = mapped;
        if (snap.empty && !mockDataRemovedRef.current) {
          setBanners(INITIAL_BANNERS);
          return;
        }
        setBanners(mapped);
      },
      () => {},
    );

    const unsubUsers = onSnapshot(
      query(
        collection(adminDb, 'users'),
        orderBy('createdAt', 'desc'),
        limit(USERS_PAGE_SIZE),
      ),
      (snap) => {
        const remoteCustomers = snap.docs
          .map(mapUserDocToCustomer)
          .filter((c): c is CustomerRecord => c !== null);
        latestUsersPageRef.current = remoteCustomers;
        if (extraCustomersRef.current.length === 0) {
          lastUserDocRef.current =
            snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
          setHasMoreCustomers(snap.docs.length >= USERS_PAGE_SIZE);
        }
        const byId = new Map<string, CustomerRecord>();
        for (const list of [
          remoteCustomers,
          extraCustomersRef.current,
          searchedCustomersRef.current,
        ]) {
          for (const cust of list) {
            byId.set(cust.id, cust);
          }
        }
        const merged = Array.from(byId.values()).sort((a, b) =>
          b.joinedAt.localeCompare(a.joinedAt),
        );
        usersLoadedRef.current = true;
        latestCustomersRef.current = merged;
        setCustomers(
          merged.length > 0 || mockDataRemovedRef.current
            ? merged
            : INITIAL_CUSTOMERS,
        );
      },
      () => {},
    );

    const unsubDeliveryPartners = onSnapshot(
      query(collection(adminDb, 'deliveryPartners'), orderBy('createdAt', 'desc')),
      (snap) => {
        const mapped: DeliveryPartner[] = snap.docs
          .map((d) => {
            const raw = d.data() as Record<string, unknown>;
            const rawVehicle = String(raw.vehicleType ?? 'van');
            const vehicleType: DeliveryVehicleType =
              rawVehicle === 'pickup' ||
              rawVehicle === 'car' ||
              rawVehicle === 'bike'
                ? rawVehicle
                : 'van';
            return {
              id: d.id,
              name: String(raw.name ?? '').trim(),
              phone: String(raw.phone ?? '').trim(),
              vehicleType,
              vehiclePlate:
                typeof raw.vehiclePlate === 'string' && raw.vehiclePlate.trim()
                  ? raw.vehiclePlate.trim()
                  : undefined,
              zone:
                typeof raw.zone === 'string' && raw.zone.trim()
                  ? raw.zone.trim()
                  : undefined,
              notes:
                typeof raw.notes === 'string' && raw.notes.trim()
                  ? raw.notes.trim()
                  : undefined,
              active: raw.active !== false,
              createdAt: String(raw.createdAt ?? new Date().toISOString()),
              updatedAt:
                typeof raw.updatedAt === 'string' && raw.updatedAt.trim()
                  ? raw.updatedAt.trim()
                  : undefined,
            };
          })
          .filter((p) => p.name.length > 0);
        setDeliveryPartners(mapped);
      },
      () => {},
    );

    const unsubRecovery = onSnapshot(
      query(
        collection(adminDb, 'recoveryRequests'),
        orderBy('createdAt', 'desc'),
      ),
      (snap) => {
        const mapped: AccountRecoveryRequest[] = snap.docs.map((d) => {
          const raw = d.data() as Record<string, unknown>;
          const rawStatus = String(raw.status ?? 'pending');
          const status: RecoveryRequestStatus =
            rawStatus === 'resolved' || rawStatus === 'dismissed'
              ? rawStatus
              : 'pending';
          return {
            id: d.id,
            status,
            fullName: String(raw.fullName ?? 'Customer'),
            phone: String(raw.phone ?? ''),
            oldEmail:
              typeof raw.oldEmail === 'string' && raw.oldEmail
                ? raw.oldEmail
                : undefined,
            requestedNewEmail:
              typeof raw.requestedNewEmail === 'string' && raw.requestedNewEmail
                ? raw.requestedNewEmail
                : undefined,
            notes:
              typeof raw.notes === 'string' && raw.notes
                ? raw.notes
                : undefined,
            matchedUserId:
              typeof raw.matchedUserId === 'string' && raw.matchedUserId
                ? raw.matchedUserId
                : undefined,
            matchedFullName:
              typeof raw.matchedFullName === 'string' && raw.matchedFullName
                ? raw.matchedFullName
                : undefined,
            matchedEmail:
              typeof raw.matchedEmail === 'string' && raw.matchedEmail
                ? raw.matchedEmail
                : undefined,
            matchedPhone:
              typeof raw.matchedPhone === 'string' && raw.matchedPhone
                ? raw.matchedPhone
                : undefined,
            matchedLastOrderNumber:
              typeof raw.matchedLastOrderNumber === 'string' &&
              raw.matchedLastOrderNumber
                ? raw.matchedLastOrderNumber
                : undefined,
            resolutionNote:
              typeof raw.resolutionNote === 'string' && raw.resolutionNote
                ? raw.resolutionNote
                : undefined,
            resolvedAt:
              typeof raw.resolvedAt === 'string' && raw.resolvedAt
                ? raw.resolvedAt
                : undefined,
            createdAt: String(raw.createdAt ?? new Date().toISOString()),
          };
        });
        setRecoveryRequests(mapped);

        if (!recoveryInitRef.current) {
          recoveryInitRef.current = true;
          seenRecoveryIdsRef.current = new Set(mapped.map((r) => r.id));
          return;
        }
        for (const r of mapped) {
          if (seenRecoveryIdsRef.current.has(r.id)) continue;
          seenRecoveryIdsRef.current.add(r.id);
          if (r.status === 'pending') {
            const title = `Account Recovery Request`;
            const body = `${r.fullName} (${r.phone})`;
            pushToast(`${title}: ${body}`, 'crimson');
            playAdminAlertTone();
            void fireWebAlertNotification(title, body);
          }
        }
      },
      () => {},
    );

    return () => {
      unsubStoreSettings();
      unsubWaterVolumes();
      unsubBrands();
      unsubCategories();
      unsubProducts();
      unsubOrders();
      unsubAnalytics();
      unsubBanners();
      unsubUsers();
      unsubDeliveryPartners();
      unsubRecovery();
    };
  }, [adminUser]);

  const signInAdmin = useCallback(
    async (email: string, password: string): Promise<string | null> => {
      try {
        await signInWithEmailAndPassword(
          adminAuth,
          email.trim().toLowerCase(),
          password,
        );
        return null;
      } catch (err) {
        return err instanceof Error
          ? err.message.replace(/^FirebaseError:\s*/i, '')
          : 'Sign in failed.';
      }
    },
    [],
  );

  const sendAdminResetEmail = useCallback(
    async (email: string): Promise<string | null> => {
      try {
        await sendPasswordResetEmail(adminAuth, email.trim().toLowerCase());
        return null;
      } catch (err) {
        return err instanceof Error
          ? err.message.replace(/^FirebaseError:\s*/i, '')
          : 'Could not send reset email.';
      }
    },
    [],
  );

  const signOutAdmin = useCallback(async () => {
    await signOut(adminAuth);
    setAdminUser(null);
    setIsAdminDenied(false);
    setOrders([]);
    setDeliveryPartners([]);
    setRecoveryRequests([]);
  }, []);

  const t = useCallback(
    (key: AdminStringKey) => ADMIN_STRINGS[language][key],
    [language],
  );

  const toggleLanguage = useCallback(() => {
    setLanguage((prev) => (prev === 'en' ? 'ar' : 'en'));
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const updateOrderStatus = useCallback(
    (
      orderId: string,
      status: OrderStatus,
      options?: { dismissCancellationRequest?: boolean },
    ) => {
      const target = orders.find((o) => o.id === orderId);
      const dismissCancel = Boolean(options?.dismissCancellationRequest);
      if (target && target.status === status && !dismissCancel) return;
      setUpdatingOrderIds((prev) => ({ ...prev, [orderId]: true }));
      const fn = callAdminFunction<
        {
          orderId: string;
          status: OrderStatus;
          dismissCancellationRequest?: boolean;
        },
        { ok: boolean }
      >('adminUpdateOrderStatus');
      fn({
        orderId,
        status,
        ...(dismissCancel ? { dismissCancellationRequest: true } : {}),
      })
        .then(() => {
          void refreshServerOrderCounts();
          pushToast(
            dismissCancel
              ? 'Cancellation request declined'
              : `Order updated to ${status.replace(/_/g, ' ')}`,
          );
        })
        .catch((err) => {
          pushToast(
            err instanceof Error ? err.message : 'Status update failed',
            'crimson',
          );
        })
        .finally(() => {
          setUpdatingOrderIds((prev) => {
            if (!prev[orderId]) return prev;
            const next = { ...prev };
            delete next[orderId];
            return next;
          });
        });
    },
    [orders, pushToast],
  );

  const markOrdersDeliveredBulk = useCallback(
    async (
      orderIds: string[],
    ): Promise<{ ok: boolean; updatedCount: number; error?: string }> => {
      const targetSet = new Set(orderIds.filter(Boolean));
      if (targetSet.size === 0) {
        return { ok: true, updatedCount: 0 };
      }
      try {
        if (adminAuth.currentUser) {
          await ensureOwnerAdminToken(adminAuth.currentUser);
        }
        const openSnap = await getDocs(
          query(
            collection(adminDb, 'orders'),
            where('status', 'in', ['pending', 'accepted', 'processing', 'on_the_way']),
          ),
        );
        const docsToUpdate = openSnap.docs.filter((d) => targetSet.has(d.id));
        if (docsToUpdate.length === 0) {
          pushToast('No matching open orders remained to update', 'blue');
          return { ok: true, updatedCount: 0 };
        }

        const iso = new Date().toISOString();
        for (let i = 0; i < docsToUpdate.length; i += 350) {
          const batch = writeBatch(adminDb);
          for (const d of docsToUpdate.slice(i, i + 350)) {
            const raw = d.data() as Record<string, unknown>;
            const hadCancel = Boolean(raw.cancellationRequested);
            batch.update(d.ref, {
              status: 'delivered',
              estimatedDelivery: 'Delivered',
              deliveryWindow: 'Delivered',
              cancellationRequested: false,
              cancellationStatus: hadCancel
                ? 'declined'
                : (raw.cancellationStatus ?? 'none'),
              updatedAt: iso,
              timeline: arrayUnion({
                status: 'delivered',
                title: 'Delivered',
                description: 'Marked delivered via Admin bulk update.',
                timestamp: iso,
              }),
            });
          }
          await batch.commit();
        }

        await setDoc(
          doc(adminDb, 'analytics', 'summary'),
          {
            deliveredOrders: increment(docsToUpdate.length),
            updatedAt: iso,
          },
          { merge: true },
        );

        pushToast(`Marked ${docsToUpdate.length} orders as Delivered`, 'blue');
        void refreshServerOrderCounts();
        return { ok: true, updatedCount: docsToUpdate.length };
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Bulk update failed.';
        pushToast(msg, 'crimson');
        return { ok: false, updatedCount: 0, error: msg };
      }
    },
    [pushToast],
  );

  const assignDeliveryPartner = useCallback(
    async (input: {
      orderId: string;
      partnerId: string | null;
      dispatchNow?: boolean;
      notifyCustomer?: boolean;
    }): Promise<boolean> => {
      const { orderId, partnerId, dispatchNow = false, notifyCustomer = false } = input;
      setUpdatingOrderIds((prev) => ({ ...prev, [orderId]: true }));
      try {
        const fn = callAdminFunction<
          {
            orderId: string;
            partnerId: string | null;
            dispatchNow?: boolean;
            notifyCustomer?: boolean;
          },
          { ok: boolean; courierName?: string; status?: OrderStatus }
        >('adminAssignDeliveryPartner');
        const res = await fn({
          orderId,
          partnerId,
          ...(dispatchNow ? { dispatchNow: true } : {}),
          ...(notifyCustomer ? { notifyCustomer: true } : {}),
        });
        const assignedLabel = res.data.courierName || 'Anosh Dispatch';
        if (!partnerId) {
          pushToast('Removed delivery partner assignment', 'blue');
        } else if (dispatchNow) {
          pushToast(`Dispatched with ${assignedLabel} (On the Way)`);
        } else {
          pushToast(`Assigned ${assignedLabel} to order`, 'blue');
        }
        return true;
      } catch (err) {
        pushToast(
          err instanceof Error ? err.message : 'Could not assign delivery partner',
          'crimson',
        );
        return false;
      } finally {
        setUpdatingOrderIds((prev) => {
          if (!prev[orderId]) return prev;
          const next = { ...prev };
          delete next[orderId];
          return next;
        });
      }
    },
    [pushToast],
  );

  const upsertDeliveryPartner = useCallback(
    async (partner: DeliveryPartner): Promise<boolean> => {
      const cleanName = partner.name.trim();
      const cleanPhone = partner.phone.trim();
      if (!cleanName || !cleanPhone) {
        pushToast('Partner name and phone number are required', 'crimson');
        return false;
      }
      const iso = new Date().toISOString();
      const payload = cleanFirestoreData({
        ...partner,
        name: cleanName,
        phone: cleanPhone,
        vehiclePlate: partner.vehiclePlate?.trim() || undefined,
        zone: partner.zone?.trim() || undefined,
        notes: partner.notes?.trim() || undefined,
        createdAt: partner.createdAt || iso,
        updatedAt: iso,
      });
      try {
        await setDoc(doc(adminDb, 'deliveryPartners', partner.id), payload, {
          merge: true,
        });
        pushToast(`Saved delivery partner: ${cleanName}`, 'blue');
        return true;
      } catch (err) {
        reportMutationError(err, 'Failed to save delivery partner');
        return false;
      }
    },
    [pushToast, reportMutationError],
  );

  const toggleDeliveryPartnerActive = useCallback(
    (partnerId: string) => {
      const target = deliveryPartners.find((p) => p.id === partnerId);
      if (!target) return;
      const nextActive = !target.active;
      updateDoc(doc(adminDb, 'deliveryPartners', partnerId), {
        active: nextActive,
        updatedAt: new Date().toISOString(),
      })
        .then(() =>
          pushToast(
            `${target.name} marked ${nextActive ? 'active' : 'paused'}`,
            nextActive ? 'blue' : 'crimson',
          ),
        )
        .catch((err) =>
          reportMutationError(err, 'Failed to toggle delivery partner status'),
        );
    },
    [deliveryPartners, pushToast, reportMutationError],
  );

  const deleteDeliveryPartner = useCallback(
    (partnerId: string) => {
      const target = deliveryPartners.find((p) => p.id === partnerId);
      deleteDoc(doc(adminDb, 'deliveryPartners', partnerId))
        .then(() =>
          pushToast(
            `Deleted delivery partner${target ? `: ${target.name}` : ''}`,
            'crimson',
          ),
        )
        .catch((err) =>
          reportMutationError(err, 'Failed to delete delivery partner'),
        );
    },
    [deliveryPartners, pushToast, reportMutationError],
  );

  const updateVariationStock = useCallback(
    (productId: string, variationId: string, nextStock: number) => {
      const product = products.find((p) => p.id === productId);
      if (!product) return;
      const safeStock = Math.max(0, Math.round(nextStock));
      const updatedVariations = product.variations.map((v) =>
        v.id === variationId ? { ...v, stock: safeStock } : v,
      );
      updateDoc(doc(adminDb, 'products', productId), {
        variations: cleanFirestoreData(updatedVariations),
        updatedAt: new Date().toISOString(),
      })
        .then(() => pushToast('Inventory stock updated', 'crimson'))
        .catch((err) => reportMutationError(err, 'Failed to update stock'));
    },
    [products, pushToast, reportMutationError],
  );

  const restockVariation = useCallback(
    (productId: string, variationId: string, delta = 20) => {
      const product = products.find((p) => p.id === productId);
      if (!product) return;
      const updatedVariations = product.variations.map((v) =>
        v.id === variationId
          ? { ...v, stock: Math.max(0, v.stock + delta) }
          : v,
      );
      updateDoc(doc(adminDb, 'products', productId), {
        variations: cleanFirestoreData(updatedVariations),
        updatedAt: new Date().toISOString(),
      })
        .then(() => pushToast(`Added +${delta} units to inventory`, 'blue'))
        .catch((err) => reportMutationError(err, 'Failed to restock item'));
    },
    [products, pushToast, reportMutationError],
  );

  const upsertProduct = useCallback(
    (product: Product) => {
      const trimmedNameAr = product.nameAr?.trim();
      const cleaned = cleanFirestoreData({
        ...product,
        name: product.name.trim(),
        tagline: product.tagline.trim(),
        description: product.description.trim(),
        highlights: [product.tagline],
        defaultVariationId: product.variations[0]?.id ?? '',
        updatedAt: new Date().toISOString(),
      });
      const payload = {
        ...cleaned,
        nameAr: trimmedNameAr ? trimmedNameAr : deleteField(),
        nameArAuto: trimmedNameAr ? Boolean(product.nameArAuto) : true,
      };
      setDoc(doc(adminDb, 'products', product.id), payload, { merge: true })
        .then(() => pushToast(`Saved "${product.name}"`, 'crimson'))
        .catch((err) => reportMutationError(err, 'Failed to save product'));
    },
    [pushToast, reportMutationError],
  );

  const translateProductName = useCallback(
    async (
      text: string,
      category?: string,
    ): Promise<{ textAr: string; provider: string } | null> => {
      const clean = text.trim();
      if (!clean) return null;
      try {
        const fn = callAdminFunction<
          { text: string; category?: string },
          { ok: boolean; textAr: string; provider: string }
        >('adminTranslateText');
        const res = await fn({ text: clean, category });
        return {
          textAr: String(res.data.textAr ?? '').trim(),
          provider: String(res.data.provider ?? 'glossary'),
        };
      } catch {
        return null;
      }
    },
    [],
  );

  const bulkTranslateMissingProducts = useCallback(async (): Promise<number> => {
    try {
      const fn = callAdminFunction<
        Record<string, never>,
        { ok: boolean; translatedCount: number }
      >('adminBulkTranslateProducts');
      const res = await fn({});
      const count = Number(res.data.translatedCount ?? 0);
      pushToast(
        count > 0
          ? `Auto-translated ${count} product${count === 1 ? '' : 's'} into Arabic`
          : 'All products already have Arabic names',
        'blue',
      );
      return count;
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Bulk translation failed',
        'crimson',
      );
      return 0;
    }
  }, [pushToast]);

  const deleteProduct = useCallback(
    (productId: string) => {
      deleteDoc(doc(adminDb, 'products', productId))
        .then(() => pushToast('Removed product from catalog', 'crimson'))
        .catch((err) => reportMutationError(err, 'Failed to delete product'));
    },
    [pushToast, reportMutationError],
  );

  const openCategoryProducts = useCallback((cat: ProductCategory) => {
    setProductCategoryFilter(cat);
    setSection('products');
  }, []);

  const upsertCategory = useCallback(
    (category: CategoryMeta) => {
      const payload = cleanFirestoreData({
        ...category,
        sortOrder:
          typeof category.sortOrder === 'number'
            ? category.sortOrder
            : categories.length + 1,
      });
      setDoc(doc(adminDb, 'categories', category.id), payload, { merge: true })
        .then(() => pushToast(`Saved category "${category.nameEn}"`, 'crimson'))
        .catch((err) => reportMutationError(err, 'Failed to save category'));
    },
    [categories.length, pushToast, reportMutationError],
  );

  const moveCategoryOrder = useCallback(
    (categoryId: string, direction: 'up' | 'down') => {
      const ordered = normalizeCategories(categories);
      const idx = ordered.findIndex((c) => c.id === categoryId);
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (idx === -1 || swapIdx < 0 || swapIdx >= ordered.length) return;
      const copy = [...ordered];
      const tmp = copy[idx];
      copy[idx] = copy[swapIdx];
      copy[swapIdx] = tmp;

      const batch = writeBatch(adminDb);
      copy.forEach((c, i) => {
        batch.update(doc(adminDb, 'categories', c.id), { sortOrder: i + 1 });
      });
      batch
        .commit()
        .then(() => pushToast('Updated storefront category order'))
        .catch((err) => reportMutationError(err, 'Failed to reorder categories'));
    },
    [categories, pushToast, reportMutationError],
  );

  const toggleCategoryActive = useCallback(
    (categoryId: string) => {
      const target = categories.find((c) => c.id === categoryId);
      if (!target) return;
      updateDoc(doc(adminDb, 'categories', categoryId), {
        active: !target.active,
      })
        .then(() => pushToast('Updated category storefront visibility'))
        .catch((err) => reportMutationError(err, 'Failed to update category'));
    },
    [categories, pushToast, reportMutationError],
  );

  const deleteCategory = useCallback(
    (categoryId: string) => {
      const linkedCount = products.filter(
        (p) => p.category === categoryId,
      ).length;
      if (linkedCount > 0) {
        pushToast(
          `Cannot delete: ${linkedCount} product(s) still belong to this category`,
          'crimson',
        );
        return;
      }
      deleteDoc(doc(adminDb, 'categories', categoryId))
        .then(() => pushToast('Deleted empty category', 'crimson'))
        .catch((err) => reportMutationError(err, 'Failed to delete category'));
    },
    [products, pushToast, reportMutationError],
  );

  const persistBrands = useCallback(
    (nextList: StoreBrandMeta[], toastText: string, tone: 'crimson' | 'blue' = 'blue') => {
      const normalized = [...nextList]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((item, idx) => ({ ...item, sortOrder: idx + 1 }));
      setBrands(normalized);
      setDoc(
        doc(adminDb, 'settings', 'brands'),
        {
          items: cleanFirestoreData(normalized),
          updatedAt: new Date().toISOString(),
        },
        { merge: true },
      )
        .then(() => pushToast(toastText, tone))
        .catch((err) => reportMutationError(err, 'Failed to save store brands'));
    },
    [pushToast, reportMutationError],
  );

  const upsertBrand = useCallback(
    (brand: StoreBrandMeta) => {
      const cleanName = brand.enName.trim();
      if (!cleanName) return;
      const item: StoreBrandMeta = {
        ...brand,
        id: brand.id.trim() || cleanName,
        enName: cleanName,
        arName: brand.arName.trim() || cleanName,
        subtitleEn:
          brand.subtitleEn.trim() ||
          (brand.category === 'water'
            ? 'Pure Bottled Water'
            : brand.category === 'soft_drinks'
              ? 'Cold Beverages'
              : 'Featured Brand'),
        subtitleAr:
          brand.subtitleAr.trim() ||
          (brand.category === 'water'
            ? 'مياه شرب نقية'
            : brand.category === 'soft_drinks'
              ? 'مشروبات باردة'
              : 'علامة مميزة'),
        accentColor: brand.accentColor.trim() || '#0284C7',
        imageUrl: brand.imageUrl?.trim() || undefined,
      };
      const existsIdx = brands.findIndex(
        (b) => b.id.toLowerCase() === item.id.toLowerCase(),
      );
      const next =
        existsIdx >= 0
          ? brands.map((b, i) => (i === existsIdx ? item : b))
          : [...brands, { ...item, sortOrder: brands.length + 1 }];
      persistBrands(next, `Saved brand "${item.enName}"`, 'crimson');
    },
    [brands, persistBrands],
  );

  const moveBrandOrder = useCallback(
    (brandId: string, direction: 'up' | 'down') => {
      const ordered = [...brands].sort((a, b) => a.sortOrder - b.sortOrder);
      const target = ordered.find((b) => b.id === brandId);
      if (!target) return;
      const sameCategoryIndices = ordered
        .map((b, i) => (b.category === target.category ? i : -1))
        .filter((i) => i !== -1);
      const posInCat = sameCategoryIndices.indexOf(
        ordered.findIndex((b) => b.id === brandId),
      );
      const swapPos = direction === 'up' ? posInCat - 1 : posInCat + 1;
      if (posInCat === -1 || swapPos < 0 || swapPos >= sameCategoryIndices.length) {
        return;
      }
      const idxA = sameCategoryIndices[posInCat];
      const idxB = sameCategoryIndices[swapPos];
      const copy = [...ordered];
      const tmp = copy[idxA];
      copy[idxA] = copy[idxB];
      copy[idxB] = tmp;
      persistBrands(copy, 'Updated brand display order');
    },
    [brands, persistBrands],
  );

  const toggleBrandActive = useCallback(
    (brandId: string) => {
      const next = brands.map((b) =>
        b.id === brandId ? { ...b, active: !b.active } : b,
      );
      persistBrands(next, 'Updated brand visibility');
    },
    [brands, persistBrands],
  );

  const deleteBrand = useCallback(
    (brandId: string) => {
      const target = brands.find((b) => b.id === brandId);
      const next = brands.filter((b) => b.id !== brandId);
      persistBrands(next, `Removed brand "${target?.enName ?? brandId}"`, 'crimson');
    },
    [brands, persistBrands],
  );

  const persistWaterVolumes = useCallback(
    (nextList: WaterVolumeCategory[], toastText: string, tone: 'crimson' | 'blue' = 'blue') => {
      const normalized = [...nextList]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((item, idx) => ({ ...item, sortOrder: idx + 1 }));
      setWaterVolumeCategories(normalized);
      setDoc(
        doc(adminDb, 'settings', 'waterVolumes'),
        {
          items: cleanFirestoreData(normalized),
          updatedAt: new Date().toISOString(),
        },
        { merge: true },
      )
        .then(() => pushToast(toastText, tone))
        .catch((err) =>
          reportMutationError(err, 'Failed to save water volume categories'),
        );
    },
    [pushToast, reportMutationError],
  );

  const upsertWaterVolumeCategory = useCallback(
    (vol: WaterVolumeCategory) => {
      const cleanLabel = vol.labelEn.trim();
      if (!cleanLabel) return;
      const item: WaterVolumeCategory = {
        ...vol,
        labelEn: cleanLabel,
        labelAr: vol.labelAr.trim() || cleanLabel,
        volumeMatch:
          normalizeVolumeToken(vol.volumeMatch || cleanLabel) ||
          normalizeVolumeToken(cleanLabel),
        brandId: vol.brandId?.trim() || undefined,
      };
      const exists = waterVolumeCategories.some((v) => v.id === item.id);
      const next = exists
        ? waterVolumeCategories.map((v) => (v.id === item.id ? item : v))
        : [...waterVolumeCategories, { ...item, sortOrder: waterVolumeCategories.length + 1 }];
      persistWaterVolumes(next, `Saved water size "${item.labelEn}"`, 'crimson');
    },
    [persistWaterVolumes, waterVolumeCategories],
  );

  const moveWaterVolumeOrder = useCallback(
    (id: string, direction: 'up' | 'down') => {
      const ordered = [...waterVolumeCategories].sort((a, b) => a.sortOrder - b.sortOrder);
      const idx = ordered.findIndex((v) => v.id === id);
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (idx === -1 || swapIdx < 0 || swapIdx >= ordered.length) return;
      const copy = [...ordered];
      const tmp = copy[idx];
      copy[idx] = copy[swapIdx];
      copy[swapIdx] = tmp;
      persistWaterVolumes(copy, 'Updated water bottle size order');
    },
    [persistWaterVolumes, waterVolumeCategories],
  );

  const toggleWaterVolumeActive = useCallback(
    (id: string) => {
      const next = waterVolumeCategories.map((v) =>
        v.id === id ? { ...v, active: !v.active } : v,
      );
      persistWaterVolumes(next, 'Updated water size visibility');
    },
    [persistWaterVolumes, waterVolumeCategories],
  );

  const deleteWaterVolumeCategory = useCallback(
    (id: string) => {
      const target = waterVolumeCategories.find((v) => v.id === id);
      const next = waterVolumeCategories.filter((v) => v.id !== id);
      persistWaterVolumes(
        next,
        `Removed water size "${target?.labelEn ?? id}"`,
        'crimson',
      );
    },
    [persistWaterVolumes, waterVolumeCategories],
  );

  const upsertBanner = useCallback(
    (banner: AdminBanner) => {
      const payload = cleanFirestoreData({
        ...banner,
        kind: banner.group === 'whats_new' ? 'launch' : 'promo',
      });
      setDoc(doc(adminDb, 'banners', banner.id), payload, { merge: true })
        .then(() => pushToast(`Saved banner "${banner.title}"`, 'crimson'))
        .catch((err) => reportMutationError(err, 'Failed to save banner'));
    },
    [pushToast, reportMutationError],
  );

  const toggleBannerActive = useCallback(
    (bannerId: string) => {
      const target = banners.find((b) => b.id === bannerId);
      if (!target) return;
      updateDoc(doc(adminDb, 'banners', bannerId), {
        active: !target.active,
      })
        .then(() => pushToast('Updated banner visibility'))
        .catch((err) => reportMutationError(err, 'Failed to update banner'));
    },
    [banners, pushToast, reportMutationError],
  );

  const deleteBanner = useCallback(
    (bannerId: string) => {
      deleteDoc(doc(adminDb, 'banners', bannerId))
        .then(() => pushToast('Deleted banner', 'crimson'))
        .catch((err) => reportMutationError(err, 'Failed to delete banner'));
    },
    [pushToast, reportMutationError],
  );

  const uploadImageAsset = useCallback(
    async (
      folder: 'catalog' | 'banners',
      id: string,
      file: File,
    ): Promise<string> => {
      if (!file.type.startsWith('image/')) {
        throw new Error('Please choose a valid image file (PNG, JPG, WebP).');
      }
      if (file.size > 5 * 1024 * 1024) {
        throw new Error('Image must be smaller than 5 MB.');
      }
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const ref = storageRef(adminStorage, `${folder}/${id}-${Date.now()}-${safeName}`);
      await uploadBytes(ref, file);
      return await getDownloadURL(ref);
    },
    [],
  );

  const exportSnapshot = useCallback(() => {
    const snapshot = {
      exportedAt: new Date().toISOString(),
      projectId: 'anosh-trading-bh',
      currency: 'BD',
      freeDeliveryThresholdBhd: 7,
      categories,
      brands,
      products,
      orders,
      banners,
      customers,
      deliveryPartners,
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `anosh-firebase-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    pushToast('Exported Anosh catalog & orders JSON', 'blue');
  }, [banners, brands, categories, customers, deliveryPartners, orders, products, pushToast]);

  const updateStoreContact = useCallback(
    async (input: StoreContactInfo): Promise<boolean> => {
      const cleanCall = input.callNumber.trim() || '39255091';
      const cleanWa = input.whatsappNumber.trim() || cleanCall;
      try {
        await setDoc(
          doc(adminDb, 'settings', 'store'),
          {
            callNumber: cleanCall,
            whatsappNumber: cleanWa,
            updatedAt: new Date().toISOString(),
          },
          { merge: true },
        );
        setStoreContact({ callNumber: cleanCall, whatsappNumber: cleanWa });
        pushToast(
          `Updated Call (${cleanCall}) & WhatsApp (${cleanWa})`,
          'blue',
        );
        return true;
      } catch (err) {
        reportMutationError(err, 'Could not update store contact numbers');
        return false;
      }
    },
    [pushToast, reportMutationError],
  );

  const liveNonCancelledOrders = useMemo(
    () =>
      orders.filter(
        (o) => o.status !== 'cancelled' && o.status !== 'rejected',
      ),
    [orders],
  );

  const liveOrdersRevenue = useMemo(
    () => liveNonCancelledOrders.reduce((sum, o) => sum + o.total, 0),
    [liveNonCancelledOrders],
  );

  const baselineHistoricalTotal = useMemo(
    () =>
      mockDataRemoved
        ? 0
        : REVENUE_TREND_SEED.reduce((sum, d) => sum + d.revenueBhd, 0),
    [mockDataRemoved],
  );

  const revenueSeries = useMemo(
    () =>
      mockDataRemoved
        ? buildLiveRevenueSeries(liveNonCancelledOrders)
        : REVENUE_TREND_SEED,
    [liveNonCancelledOrders, mockDataRemoved],
  );

  const applyMergedOrders = useCallback(() => {
    const byId = new Map<string, Order>();
    for (const list of [
      activeOrdersRef.current,
      recentOrdersRef.current,
      extraOrdersRef.current,
      searchedOrdersRef.current,
    ]) {
      for (const ord of list) {
        byId.set(ord.id, ord);
      }
    }
    const merged = Array.from(byId.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );
    setOrders(merged);
  }, []);

  const applyMergedCustomers = useCallback(() => {
    const byId = new Map<string, CustomerRecord>();
    for (const list of [
      latestUsersPageRef.current,
      extraCustomersRef.current,
      searchedCustomersRef.current,
    ]) {
      for (const cust of list) {
        byId.set(cust.id, cust);
      }
    }
    const merged = Array.from(byId.values()).sort((a, b) =>
      b.joinedAt.localeCompare(a.joinedAt),
    );
    latestCustomersRef.current = merged;
    setCustomers(
      merged.length > 0 || mockDataRemovedRef.current
        ? merged
        : INITIAL_CUSTOMERS,
    );
  }, []);

  const refreshServerOrderCounts = useCallback(async () => {
    try {
      const statuses: OrderStatus[] = [
        'pending',
        'accepted',
        'processing',
        'on_the_way',
        'delivered',
        'rejected',
        'cancelled',
      ];
      const [totalSnap, ...statusSnaps] = await Promise.all([
        getCountFromServer(collection(adminDb, 'orders')),
        ...statuses.map((st) =>
          getCountFromServer(
            query(collection(adminDb, 'orders'), where('status', '==', st)),
          ),
        ),
      ]);
      setServerOrderCount(totalSnap.data().count);
      const nextCounts: Partial<Record<OrderStatus, number>> = {};
      statuses.forEach((st, i) => {
        nextCounts[st] = statusSnaps[i].data().count;
      });
      setServerStatusCounts(nextCounts);
    } catch {
      // Ignore transient aggregation failures
    }
  }, []);

  const loadOrdersForStatus = useCallback(
    async (status: OrderStatus) => {
      try {
        const snap = await getDocs(
          query(
            collection(adminDb, 'orders'),
            where('status', '==', status),
            orderBy('createdAt', 'desc'),
            limit(ORDERS_PAGE_SIZE),
          ),
        );
        if (snap.docs.length === 0) return;
        const mapped = snap.docs.map(mapOrderDocSnapshot);
        const byId = new Map<string, Order>();
        for (const o of extraOrdersRef.current) byId.set(o.id, o);
        for (const o of mapped) byId.set(o.id, o);
        extraOrdersRef.current = Array.from(byId.values());
        applyMergedOrders();
      } catch {
        // Fallback to already loaded orders
      }
    },
    [applyMergedOrders],
  );

  const loadMoreOrders = useCallback(async () => {
    if (!lastRecentOrderDocRef.current || loadingMoreOrders) return;
    setLoadingMoreOrders(true);
    try {
      const snap = await getDocs(
        query(
          collection(adminDb, 'orders'),
          orderBy('createdAt', 'desc'),
          startAfter(lastRecentOrderDocRef.current),
          limit(ORDERS_PAGE_SIZE),
        ),
      );
      if (snap.docs.length > 0) {
        lastRecentOrderDocRef.current = snap.docs[snap.docs.length - 1];
        const nextItems = snap.docs.map(mapOrderDocSnapshot);
        extraOrdersRef.current = [...extraOrdersRef.current, ...nextItems];
        applyMergedOrders();
      }
      setHasMoreOrders(snap.docs.length >= ORDERS_PAGE_SIZE);
    } catch (err) {
      reportMutationError(err, 'Could not load older orders');
    } finally {
      setLoadingMoreOrders(false);
    }
  }, [applyMergedOrders, loadingMoreOrders, reportMutationError]);

  const searchOrdersByQuery = useCallback(
    async (term: string) => {
      const clean = term.trim();
      if (clean.length < 3) {
        if (searchedOrdersRef.current.length > 0) {
          searchedOrdersRef.current = [];
          applyMergedOrders();
        }
        return;
      }
      setSearchingOrders(true);
      try {
        const upper = clean.toUpperCase();
        const digits = clean.replace(/[^\d+]/g, '');
        const tasks = [
          getDocs(
            query(
              collection(adminDb, 'orders'),
              where('orderNumber', '==', upper),
              limit(20),
            ),
          ),
        ];
        if (digits.length >= 6) {
          tasks.push(
            getDocs(
              query(
                collection(adminDb, 'orders'),
                where('customerPhone', '==', digits),
                limit(25),
              ),
            ),
          );
          if (!digits.startsWith('+973') && digits.length === 8) {
            tasks.push(
              getDocs(
                query(
                  collection(adminDb, 'orders'),
                  where('customerPhone', '==', `+973 ${digits.slice(0, 4)} ${digits.slice(4)}`),
                  limit(25),
                ),
              ),
            );
          }
        }
        const snaps = await Promise.all(tasks);
        const found: Order[] = [];
        for (const s of snaps) {
          for (const d of s.docs) {
            found.push(mapOrderDocSnapshot(d));
          }
        }
        searchedOrdersRef.current = found;
        applyMergedOrders();
      } catch {
        // Fallback to client-side filtering on already loaded orders
      } finally {
        setSearchingOrders(false);
      }
    },
    [applyMergedOrders],
  );

  const clearOrderSearch = useCallback(() => {
    if (searchedOrdersRef.current.length === 0) return;
    searchedOrdersRef.current = [];
    applyMergedOrders();
  }, [applyMergedOrders]);

  const loadMoreCustomers = useCallback(async () => {
    if (!lastUserDocRef.current || loadingMoreCustomers) return;
    setLoadingMoreCustomers(true);
    try {
      const snap = await getDocs(
        query(
          collection(adminDb, 'users'),
          orderBy('createdAt', 'desc'),
          startAfter(lastUserDocRef.current),
          limit(USERS_PAGE_SIZE),
        ),
      );
      if (snap.docs.length > 0) {
        lastUserDocRef.current = snap.docs[snap.docs.length - 1];
        const nextUsers = snap.docs
          .map(mapUserDocToCustomer)
          .filter((c): c is CustomerRecord => c !== null);
        extraCustomersRef.current = [...extraCustomersRef.current, ...nextUsers];
        applyMergedCustomers();
      }
      setHasMoreCustomers(snap.docs.length >= USERS_PAGE_SIZE);
    } catch (err) {
      reportMutationError(err, 'Could not load more customers');
    } finally {
      setLoadingMoreCustomers(false);
    }
  }, [applyMergedCustomers, loadingMoreCustomers, reportMutationError]);

  const searchCustomersByQuery = useCallback(
    async (term: string) => {
      const clean = term.trim().toLowerCase();
      if (clean.length < 2) {
        if (searchedCustomersRef.current.length > 0) {
          searchedCustomersRef.current = [];
          applyMergedCustomers();
        }
        return;
      }
      setSearchingCustomers(true);
      try {
        const end = `${clean}\uf8ff`;
        const digits = term.replace(/[^\d]/g, '');
        const tasks = [
          getDocs(
            query(
              collection(adminDb, 'users'),
              where('fullNameLower', '>=', clean),
              where('fullNameLower', '<=', end),
              limit(40),
            ),
          ),
          getDocs(
            query(
              collection(adminDb, 'users'),
              where('emailLower', '>=', clean),
              where('emailLower', '<=', end),
              limit(40),
            ),
          ),
        ];
        if (digits.length >= 6) {
          tasks.push(
            getDocs(
              query(
                collection(adminDb, 'users'),
                where('phone', '>=', digits),
                where('phone', '<=', `${digits}\uf8ff`),
                limit(30),
              ),
            ),
          );
          tasks.push(
            getDocs(
              query(
                collection(adminDb, 'users'),
                where('phone', '>=', `+973${digits}`),
                where('phone', '<=', `+973${digits}\uf8ff`),
                limit(30),
              ),
            ),
          );
        }
        const snaps = await Promise.all(tasks);
        const found: CustomerRecord[] = [];
        for (const s of snaps) {
          for (const d of s.docs) {
            const mapped = mapUserDocToCustomer(d);
            if (mapped) found.push(mapped);
          }
        }
        searchedCustomersRef.current = found;
        applyMergedCustomers();
      } catch {
        // Fallback to filtering loaded customers
      } finally {
        setSearchingCustomers(false);
      }
    },
    [applyMergedCustomers],
  );

  const clearCustomerSearch = useCallback(() => {
    if (searchedCustomersRef.current.length === 0) return;
    searchedCustomersRef.current = [];
    applyMergedCustomers();
  }, [applyMergedCustomers]);

  const totalOrdersCount = useMemo(
    () =>
      analyticsSummary?.totalOrders
        ? Math.max(analyticsSummary.totalOrders, orders.length)
        : (serverOrderCount ?? orders.length),
    [analyticsSummary, orders.length, serverOrderCount],
  );

  const totalCustomersCount = useMemo(
    () =>
      analyticsSummary?.totalCustomers
        ? Math.max(analyticsSummary.totalCustomers, customers.length)
        : Math.max(serverUserCount ?? 0, customers.length),
    [analyticsSummary, customers.length, serverUserCount],
  );

  const totalRevenue = useMemo(() => {
    if (mockDataRemoved && analyticsSummary) {
      return Number(analyticsSummary.totalRevenue.toFixed(3));
    }
    return Number((baselineHistoricalTotal + liveOrdersRevenue).toFixed(3));
  }, [analyticsSummary, baselineHistoricalTotal, liveOrdersRevenue, mockDataRemoved]);

  const activePipelineCount = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === 'pending' ||
          o.status === 'accepted' ||
          o.status === 'processing' ||
          o.status === 'on_the_way',
      ).length,
    [orders],
  );

  const pendingRecoveryCount = useMemo(
    () => recoveryRequests.filter((r) => r.status === 'pending').length,
    [recoveryRequests],
  );

  const deliveredOrdersCount = useMemo(() => {
    if (mockDataRemoved && analyticsSummary) {
      return analyticsSummary.deliveredOrders;
    }
    return orders.filter((o) => o.status === 'delivered').length;
  }, [analyticsSummary, mockDataRemoved, orders]);

  const freeDeliveryRate = useMemo(() => {
    if (mockDataRemoved && analyticsSummary && analyticsSummary.nonCancelledOrders > 0) {
      return Math.round(
        (analyticsSummary.freeDeliveryOrders /
          analyticsSummary.nonCancelledOrders) *
          100,
      );
    }
    if (liveNonCancelledOrders.length === 0) return 0;
    const freeCount = liveNonCancelledOrders.filter(
      (o) => o.subtotal >= 7 || o.deliveryFee === 0,
    ).length;
    return Math.round((freeCount / liveNonCancelledOrders.length) * 100);
  }, [analyticsSummary, liveNonCancelledOrders, mockDataRemoved]);

  const averageOrderValue = useMemo(() => {
    if (mockDataRemoved && analyticsSummary && analyticsSummary.nonCancelledOrders > 0) {
      return Number(
        (
          analyticsSummary.totalRevenue / analyticsSummary.nonCancelledOrders
        ).toFixed(3),
      );
    }
    if (liveNonCancelledOrders.length === 0) return 0;
    return Number((liveOrdersRevenue / liveNonCancelledOrders.length).toFixed(3));
  }, [analyticsSummary, liveNonCancelledOrders, liveOrdersRevenue, mockDataRemoved]);

  const lowStockAlerts = useMemo<LowStockAlertItem[]>(() => {
    const items: LowStockAlertItem[] = [];
    for (const p of products) {
      for (const v of p.variations) {
        if (v.stock <= 5) {
          items.push({
            productId: p.id,
            productName: p.name,
            productNameAr: p.nameAr,
            category: p.category,
            imageKey: p.imageKey,
            variation: v,
          });
        }
      }
    }
    return items.sort((a, b) => a.variation.stock - b.variation.stock);
  }, [products]);

  const categoryStats = useMemo<CategoryStatItem[]>(() => {
    const productCategoryById = new Map<string, ProductCategory>();
    for (const p of products) {
      productCategoryById.set(p.id, p.category);
    }

    const orderRevByCat: Partial<Record<ProductCategory, number>> = {};
    for (const order of liveNonCancelledOrders) {
      for (const item of order.items) {
        const cat = productCategoryById.get(item.productId) ?? 'offers';
        orderRevByCat[cat] =
          (orderRevByCat[cat] ?? 0) + item.unitPrice * item.quantity;
      }
    }

    return categories.map((meta) => {
      const catProducts = products.filter((p) => p.category === meta.id);
      const skuCount = catProducts.reduce(
        (acc, p) => acc + p.variations.length,
        0,
      );
      const totalStock = catProducts.reduce(
        (acc, p) => acc + p.variations.reduce((s, v) => s + v.stock, 0),
        0,
      );
      const baseRevenue = mockDataRemoved
        ? 0
        : (BASELINE_CATEGORY_REVENUE[meta.id] ?? 0);
      const revenueBhd =
        mockDataRemoved && analyticsSummary && Object.keys(analyticsSummary.revenueByCategory).length > 0
          ? Number((analyticsSummary.revenueByCategory[meta.id] ?? 0).toFixed(3))
          : Number((baseRevenue + (orderRevByCat[meta.id] ?? 0)).toFixed(3));
      return {
        category: meta.id,
        nameEn: meta.nameEn,
        nameAr: meta.nameAr,
        productCount: catProducts.length,
        skuCount,
        totalStock,
        revenueBhd,
        accentHex: meta.accentHex,
      };
    });
  }, [analyticsSummary, categories, liveNonCancelledOrders, mockDataRemoved, products]);

  const updateCustomer = useCallback(
    async (input: {
      targetUid: string;
      fullName: string;
      email: string;
      phone: string;
      city: string;
      addressSummary: string;
    }): Promise<{ ok: boolean; error?: string; email?: string }> => {
      try {
        const fn = callAdminFunction<
          typeof input,
          { ok: boolean; email: string }
        >('adminUpdateCustomer');
        const res = await fn(input);
        const nextEmail = res.data.email || input.email;
        const patchCustomer = (c: CustomerRecord): CustomerRecord =>
          c.id === input.targetUid
            ? {
                ...c,
                fullName: input.fullName.trim(),
                fullNameLower: input.fullName.trim().toLowerCase(),
                email: nextEmail,
                emailLower: nextEmail.toLowerCase(),
                phone: input.phone.trim(),
                city: input.city.trim() || c.city,
                addressSummary: input.addressSummary.trim(),
              }
            : c;
        latestUsersPageRef.current = latestUsersPageRef.current.map(patchCustomer);
        extraCustomersRef.current = extraCustomersRef.current.map(patchCustomer);
        searchedCustomersRef.current = searchedCustomersRef.current.map(patchCustomer);
        applyMergedCustomers();
        pushToast(`Updated customer: ${input.fullName.trim()}`, 'blue');
        return { ok: true, email: nextEmail };
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Could not update customer.';
        pushToast(msg, 'crimson');
        return { ok: false, error: msg };
      }
    },
    [applyMergedCustomers, pushToast],
  );

  const setCustomerSuspended = useCallback(
    async (input: {
      targetUid: string;
      suspended: boolean;
      reason?: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      try {
        const fn = callAdminFunction<
          typeof input,
          { ok: boolean; suspended: boolean }
        >('adminSetCustomerSuspended');
        await fn(input);
        const iso = new Date().toISOString();
        const patchCustomer = (c: CustomerRecord): CustomerRecord =>
          c.id === input.targetUid
            ? {
                ...c,
                suspended: input.suspended,
                suspendedAt: input.suspended ? iso : undefined,
                suspendedReason:
                  input.suspended && input.reason?.trim()
                    ? input.reason.trim()
                    : undefined,
              }
            : c;
        latestUsersPageRef.current = latestUsersPageRef.current.map(patchCustomer);
        extraCustomersRef.current = extraCustomersRef.current.map(patchCustomer);
        searchedCustomersRef.current = searchedCustomersRef.current.map(patchCustomer);
        applyMergedCustomers();
        pushToast(
          input.suspended ? 'Customer account suspended' : 'Customer account restored',
          input.suspended ? 'crimson' : 'blue',
        );
        return { ok: true };
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Could not update suspension status.';
        pushToast(msg, 'crimson');
        return { ok: false, error: msg };
      }
    },
    [applyMergedCustomers, pushToast],
  );

  const deleteCustomer = useCallback(
    async (
      targetUid: string,
    ): Promise<{ ok: boolean; error?: string; scrubbedOrders?: number }> => {
      try {
        const fn = callAdminFunction<
          { targetUid: string },
          { ok: boolean; scrubbedOrders: number }
        >('adminDeleteCustomer');
        const res = await fn({ targetUid });
        latestUsersPageRef.current = latestUsersPageRef.current.filter(
          (c) => c.id !== targetUid,
        );
        extraCustomersRef.current = extraCustomersRef.current.filter(
          (c) => c.id !== targetUid,
        );
        searchedCustomersRef.current = searchedCustomersRef.current.filter(
          (c) => c.id !== targetUid,
        );
        setServerUserCount((prev) =>
          typeof prev === 'number' ? Math.max(0, prev - 1) : prev,
        );
        applyMergedCustomers();
        pushToast('Customer account deleted (order totals preserved)', 'crimson');
        return { ok: true, scrubbedOrders: res.data.scrubbedOrders };
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Could not delete customer.';
        pushToast(msg, 'crimson');
        return { ok: false, error: msg };
      }
    },
    [applyMergedCustomers, pushToast],
  );

  const recoverCustomerAccount = useCallback(
    async (input: {
      targetUid: string;
      newEmail?: string;
      temporaryPassword?: string;
      requestId?: string;
      resolutionNote?: string;
    }) => {
      try {
        const fn = callAdminFunction<
          {
            action: 'recover';
            targetUid: string;
            newEmail?: string;
            temporaryPassword?: string;
            requestId?: string;
            resolutionNote?: string;
          },
          { ok: boolean; email?: string; passwordReset?: boolean }
        >('adminRecoverUserAccount');
        const res = await fn({
          action: 'recover',
          targetUid: input.targetUid,
          newEmail: input.newEmail?.trim() || undefined,
          temporaryPassword: input.temporaryPassword?.trim() || undefined,
          requestId: input.requestId,
          resolutionNote: input.resolutionNote?.trim() || undefined,
        });
        pushToast('Customer account access restored');
        return {
          ok: true,
          email: res.data.email,
          passwordReset: res.data.passwordReset,
        };
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Account recovery failed';
        pushToast(msg, 'crimson');
        return { ok: false, error: msg };
      }
    },
    [pushToast],
  );

  const dismissRecoveryRequest = useCallback(
    async (requestId: string, resolutionNote?: string): Promise<string | null> => {
      try {
        const fn = callAdminFunction<
          { action: 'dismiss'; requestId: string; resolutionNote?: string },
          { ok: boolean }
        >('adminRecoverUserAccount');
        await fn({ action: 'dismiss', requestId, resolutionNote });
        pushToast('Recovery request dismissed', 'crimson');
        return null;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Could not dismiss request';
        pushToast(msg, 'crimson');
        return msg;
      }
    },
    [pushToast],
  );

  const requestBrowserAlerts = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setBrowserAlertPermission('unsupported');
      return 'unsupported' as const;
    }
    try {
      const perm = await Notification.requestPermission();
      setBrowserAlertPermission(perm);
      if (perm === 'granted') {
        pushToast('Live device order alerts enabled');
        void fireWebAlertNotification(
          'Anosh Admin Alerts Enabled',
          'You will receive live notifications when new COD orders or recovery requests arrive.',
        );
      } else if (perm === 'denied') {
        pushToast(
          'Browser notifications blocked — enable in site permissions',
          'crimson',
        );
      }
      return perm;
    } catch {
      return browserAlertPermission;
    }
  }, [browserAlertPermission, pushToast]);

  const sendCustomerNotification = useCallback(
    async (input: {
      target: 'all' | 'user';
      targetUid?: string;
      title: string;
      message: string;
      type?: 'announcement' | 'support';
      categoryId?: string;
    }) => {
      try {
        const fn = callAdminFunction<
          typeof input,
          { ok: boolean; recipientCount: number; pushedCount: number }
        >('adminSendNotification');
        const res = await fn(input);
        pushToast(
          `Sent to ${res.data.recipientCount} customer${res.data.recipientCount === 1 ? '' : 's'} (${res.data.pushedCount} push delivered)`,
        );
        return {
          ok: true,
          recipientCount: res.data.recipientCount,
          pushedCount: res.data.pushedCount,
        };
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Could not send notification';
        pushToast(msg, 'crimson');
        return { ok: false, error: msg };
      }
    },
    [pushToast],
  );

  const value = useMemo<AdminContextValue>(
    () => ({
      adminUser,
      authLoading,
      authError,
      isAdminDenied,
      signedInEmail,
      signInAdmin,
      sendAdminResetEmail,
      signOutAdmin,
      section,
      setSection,
      globalQuery,
      setGlobalQuery,
      productCategoryFilter,
      setProductCategoryFilter,
      openCategoryProducts,
      language,
      toggleLanguage,
      theme,
      toggleTheme,
      t,
      categories,
      brands,
      waterVolumeCategories,
      products,
      orders,
      banners,
      customers,
      deliveryPartners,
      recoveryRequests,
      revenueSeries,
      toast,
      totalRevenue,
      totalOrdersCount,
      totalCustomersCount,
      serverStatusCounts,
      loadOrdersForStatus,
      hasMoreOrders,
      loadingMoreOrders,
      searchingOrders,
      loadMoreOrders,
      searchOrdersByQuery,
      clearOrderSearch,
      hasMoreCustomers,
      loadingMoreCustomers,
      searchingCustomers,
      loadMoreCustomers,
      searchCustomersByQuery,
      clearCustomerSearch,
      activePipelineCount,
      pendingRecoveryCount,
      deliveredOrdersCount,
      freeDeliveryRate,
      averageOrderValue,
      lowStockAlerts,
      categoryStats,
      updatingOrderIds,
      updateOrderStatus,
      markOrdersDeliveredBulk,
      assignDeliveryPartner,
      upsertDeliveryPartner,
      toggleDeliveryPartnerActive,
      deleteDeliveryPartner,
      updateVariationStock,
      restockVariation,
      upsertCategory,
      moveCategoryOrder,
      toggleCategoryActive,
      deleteCategory,
      upsertBrand,
      moveBrandOrder,
      toggleBrandActive,
      deleteBrand,
      upsertWaterVolumeCategory,
      moveWaterVolumeOrder,
      toggleWaterVolumeActive,
      deleteWaterVolumeCategory,
      upsertProduct,
      deleteProduct,
      translateProductName,
      bulkTranslateMissingProducts,
      upsertBanner,
      toggleBannerActive,
      deleteBanner,
      uploadImageAsset,
      exportSnapshot,
      mockDataRemoved,
      storeContact,
      storeContactModalOpen,
      setStoreContactModalOpen,
      updateStoreContact,
      recoverCustomerAccount,
      updateCustomer,
      setCustomerSuspended,
      deleteCustomer,
      dismissRecoveryRequest,
      browserAlertPermission,
      requestBrowserAlerts,
      sendCustomerNotification,
    }),
    [
      adminUser,
      authLoading,
      authError,
      isAdminDenied,
      signedInEmail,
      signInAdmin,
      sendAdminResetEmail,
      signOutAdmin,
      section,
      globalQuery,
      productCategoryFilter,
      openCategoryProducts,
      language,
      toggleLanguage,
      theme,
      toggleTheme,
      t,
      categories,
      brands,
      waterVolumeCategories,
      products,
      orders,
      banners,
      customers,
      deliveryPartners,
      recoveryRequests,
      revenueSeries,
      toast,
      totalRevenue,
      totalOrdersCount,
      totalCustomersCount,
      serverStatusCounts,
      loadOrdersForStatus,
      hasMoreOrders,
      loadingMoreOrders,
      searchingOrders,
      loadMoreOrders,
      searchOrdersByQuery,
      clearOrderSearch,
      hasMoreCustomers,
      loadingMoreCustomers,
      searchingCustomers,
      loadMoreCustomers,
      searchCustomersByQuery,
      clearCustomerSearch,
      activePipelineCount,
      pendingRecoveryCount,
      deliveredOrdersCount,
      freeDeliveryRate,
      averageOrderValue,
      lowStockAlerts,
      categoryStats,
      updatingOrderIds,
      updateOrderStatus,
      markOrdersDeliveredBulk,
      assignDeliveryPartner,
      upsertDeliveryPartner,
      toggleDeliveryPartnerActive,
      deleteDeliveryPartner,
      updateVariationStock,
      restockVariation,
      upsertCategory,
      moveCategoryOrder,
      toggleCategoryActive,
      deleteCategory,
      upsertBrand,
      moveBrandOrder,
      toggleBrandActive,
      deleteBrand,
      upsertWaterVolumeCategory,
      moveWaterVolumeOrder,
      toggleWaterVolumeActive,
      deleteWaterVolumeCategory,
      upsertProduct,
      deleteProduct,
      translateProductName,
      bulkTranslateMissingProducts,
      upsertBanner,
      toggleBannerActive,
      deleteBanner,
      uploadImageAsset,
      exportSnapshot,
      mockDataRemoved,
      storeContact,
      storeContactModalOpen,
      setStoreContactModalOpen,
      updateStoreContact,
      recoverCustomerAccount,
      updateCustomer,
      setCustomerSuspended,
      deleteCustomer,
      dismissRecoveryRequest,
      browserAlertPermission,
      requestBrowserAlerts,
      sendCustomerNotification,
    ],
  );

  return (
    <AdminContext.Provider value={value}>{children}</AdminContext.Provider>
  );
};

export function useAdmin(): AdminContextValue {
  const ctx = useContext(AdminContext);
  if (!ctx) {
    throw new Error('useAdmin must be used inside AdminProvider');
  }
  return ctx;
}
