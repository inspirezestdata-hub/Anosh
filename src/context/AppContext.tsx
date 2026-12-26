import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Linking } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateEmail,
  updatePassword,
  updateProfile as firebaseUpdateProfile,
  User as FirebaseAuthUser,
} from 'firebase/auth';
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query as fsQuery,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref as storageRef, uploadBytes } from 'firebase/storage';
import { CATEGORY_CARDS } from '../components/CategoryCard';
import {
  callFunction,
  firebaseAuth,
  firebaseStorage,
  firestoreDb,
} from '../config/firebase';
import {
  DEFAULT_STORE_BRANDS,
  DEFAULT_WATER_VOLUME_CATEGORIES,
  DEMO_ADDRESSES,
  DEMO_USER,
  INITIAL_PRODUCTS,
  LAUNCH_BANNERS,
  PROMO_BANNERS,
} from '../data/catalog';
import { CATEGORY_LABELS_AR } from '../i18n/catalogTranslations';
import {
  CartItem,
  DeliveryAddress,
  DeliverySpeed,
  Order,
  OrderNotification,
  OrderStatus,
  Product,
  ProductCategory,
  PromoBanner,
  StoreBrandMeta,
  StoreCategoryMeta,
  StoreContactInfo,
  User,
  WaterVolumeCategory,
} from '../types';
import {
  presentLocalOrderNotification,
  registerForPushNotificationsAsync,
  syncAppNotificationBadge,
} from '../utils/notificationService';
import {
  calculateCartTotals,
  CartTotals,
  findVariation,
  isFirstOrderDiscountEligible,
  normalizeOrderStatus,
  normalizeVolumeToken,
  sanitizeStoreBrandList,
  validateMinimumOrder,
} from '../utils/orderLogic';
import { optimizeImageUrl } from '../utils/imageRegistry';
import {
  DEFAULT_STORE_CALL_NUMBER,
  DEFAULT_STORE_WHATSAPP_NUMBER,
  omitUndefined,
  PRIVACY_POLICY_URL,
} from '../utils/validation';

const RECENT_SEARCHES_KEY = '@anosh/recent_searches_v1';
const GUEST_CART_KEY = '@anosh/guest_cart_v1';
const MOCK_REMOVED_CACHE_KEY = '@anosh/store_mock_removed_v1';
const STORE_CONTACT_CACHE_KEY = '@anosh/store_contact_v1';
const STORE_BRANDS_CACHE_KEY = '@anosh/store_brands_v1';
const STORE_CATALOG_CACHE_KEY = '@anosh/store_catalog_v1';

interface CachedStoreCatalog {
  mockRemoved: boolean;
  products: Product[];
  promoBanners: PromoBanner[];
  launchBanners: PromoBanner[];
  categories?: StoreCategoryMeta[];
  waterVolumeCategories?: WaterVolumeCategory[];
}

const parseGuestCartItems = (raw: string | null): CartItem[] => {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as CartItem).id === 'string' &&
        typeof (item as CartItem).productId === 'string' &&
        typeof (item as CartItem).variationId === 'string' &&
        typeof (item as CartItem).quantity === 'number' &&
        Number.isFinite((item as CartItem).quantity) &&
        (item as CartItem).quantity > 0,
    );
  } catch {
    return [];
  }
};

const persistGuestCart = (items: CartItem[]): void => {
  if (items.length === 0) {
    AsyncStorage.removeItem(GUEST_CART_KEY).catch(() => {});
  } else {
    AsyncStorage.setItem(GUEST_CART_KEY, JSON.stringify(items)).catch(() => {});
  }
};

const DEFAULT_CATEGORIES: StoreCategoryMeta[] = CATEGORY_CARDS.map((c, idx) => ({
  id: c.id,
  nameEn: c.title,
  nameAr: CATEGORY_LABELS_AR[c.id] ?? c.title,
  imageKey: c.imageKey,
  accentHex: '#9E1B2A',
  active: true,
  sortOrder: idx + 1,
}));

export interface ToastMessage {
  id: string;
  title: string;
  body?: string;
  tone: 'blue' | 'red';
}

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

interface AppContextValue {
  isHydrated: boolean;
  currentUser: User | null;
  categories: StoreCategoryMeta[];
  brands: StoreBrandMeta[];
  storeContact: StoreContactInfo;
  waterVolumeCategories: WaterVolumeCategory[];
  products: Product[];
  promoBanners: PromoBanner[];
  launchBanners: PromoBanner[];
  addresses: DeliveryAddress[];
  defaultAddress: DeliveryAddress | null;
  cart: CartItem[];
  cartTotals: CartTotals;
  isFirstOrderEligible: boolean;
  wishlist: string[];
  orders: Order[];
  notifications: OrderNotification[];
  unreadNotificationCount: number;
  recentSearches: string[];
  dismissToast: () => void;
  showToast: (title: string, body?: string, tone?: 'blue' | 'red') => void;
  addRecentSearch: (query: string) => void;
  clearRecentSearches: () => void;

  // Auth
  login: (email: string, password: string) => Promise<ActionResult<User>>;
  loginDemoUser: () => Promise<void>;
  register: (input: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<ActionResult<User>>;
  requestPasswordReset: (
    email: string,
  ) => Promise<ActionResult<{ emailSent: boolean }>>;
  requestPasswordResetOtp: (
    email: string,
  ) => Promise<
    ActionResult<{
      maskedEmail: string;
      expiresInSeconds: number;
      resendCooldownSeconds: number;
    }>
  >;
  verifyPasswordResetOtp: (
    email: string,
    otp: string,
  ) => Promise<ActionResult<{ resetToken: string }>>;
  confirmPasswordResetWithOtp: (
    email: string,
    resetToken: string,
    newPassword: string,
  ) => Promise<ActionResult>;
  submitAccountRecoveryRequest: (input: {
    fullName: string;
    phone: string;
    oldEmail?: string;
    requestedNewEmail?: string;
    notes?: string;
  }) => Promise<ActionResult>;
  logout: () => Promise<void>;
  updateProfile: (input: {
    fullName: string;
    email: string;
    phone: string;
    notificationsEnabled: boolean;
  }) => Promise<ActionResult>;
  changePassword: (input: {
    currentPassword: string;
    newPassword: string;
  }) => Promise<ActionResult>;
  deleteAccount: (password: string) => Promise<ActionResult>;
  openPrivacyPolicy: () => Promise<void>;

  // Addresses
  addAddress: (
    input: Omit<DeliveryAddress, 'id' | 'userId' | 'isDefault'> & {
      isDefault?: boolean;
    },
  ) => Promise<ActionResult<DeliveryAddress>>;
  updateAddress: (
    addressId: string,
    input: Partial<Omit<DeliveryAddress, 'id' | 'userId'>>,
  ) => Promise<ActionResult>;
  deleteAddress: (addressId: string) => Promise<void>;
  setDefaultAddress: (addressId: string) => Promise<void>;

  // Cart & Wishlist
  addToCart: (
    productId: string,
    variationId: string,
    quantity?: number,
  ) => ActionResult;
  updateCartQuantity: (cartItemId: string, quantity: number) => void;
  removeFromCart: (cartItemId: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => void;
  isWishlisted: (productId: string) => boolean;
  moveWishlistToCart: (productId: string) => void;

  // Orders & Notifications
  placeOrder: (input: {
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    deliveryNotes?: string;
    deliverySpeed?: DeliverySpeed;
    addressId: string;
  }) => Promise<ActionResult<Order>>;
  cancelOrder: (orderId: string) => Promise<ActionResult>;
  reorder: (orderId: string) => ActionResult;
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;
  deleteNotification: (notificationId: string) => void;
  clearReadNotifications: () => void;
  refreshData: () => Promise<void>;
}

interface ToastContextValue {
  toast: ToastMessage | null;
  dismissToast: () => void;
}

export interface CartWishlistContextValue {
  cartByKeyMap: Map<string, CartItem>;
  wishlistSet: Set<string>;
  addToCart: (
    productId: string,
    variationId: string,
    quantity?: number,
  ) => ActionResult;
  updateCartQuantity: (cartItemId: string, quantity: number) => void;
  toggleWishlist: (productId: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);
const CartWishlistContext = createContext<CartWishlistContextValue | undefined>(undefined);
const AppContext = createContext<AppContextValue | undefined>(undefined);

function formatFirebaseError(err: unknown, fallback: string): string {
  const code =
    typeof err === 'object' && err && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const msg =
    typeof err === 'object' && err && 'message' in err
      ? String((err as { message?: unknown }).message)
      : '';

  if (code.includes('auth/invalid-credential') || code.includes('auth/wrong-password')) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (code.includes('auth/user-not-found')) {
    return 'No Anosh account found with that email address.';
  }
  if (code.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Try signing in.';
  }
  if (code.includes('auth/weak-password')) {
    return 'Please choose a stronger password (6+ characters).';
  }
  if (code.includes('auth/too-many-requests')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (code.includes('auth/network-request-failed')) {
    return 'Network error while reaching Firebase. Check your connection and retry.';
  }
  if (code.includes('auth/requires-recent-login')) {
    return 'Please sign out and sign in again before changing your security credentials.';
  }
  if (msg) {
    return msg.replace(/^FirebaseError:\s*/i, '');
  }
  return fallback;
}

function sanitizeCategoryMeta(raw: Record<string, unknown>, id: string): StoreCategoryMeta {
  return {
    id: (raw.id as ProductCategory) ?? (id as ProductCategory),
    nameEn: String(raw.nameEn ?? id),
    nameAr: String(raw.nameAr ?? raw.nameEn ?? id),
    imageKey: (raw.imageKey as StoreCategoryMeta['imageKey']) ?? 'product-water-20l',
    imageUrl:
      typeof raw.imageUrl === 'string' && raw.imageUrl.trim()
        ? raw.imageUrl.trim()
        : undefined,
    accentHex: String(raw.accentHex ?? '#9E1B2A'),
    active: raw.active !== false,
    sortOrder: typeof raw.sortOrder === 'number' ? raw.sortOrder : 99,
  };
}

function sanitizeWaterVolumeList(rawItems: unknown[]): WaterVolumeCategory[] {
  const list: WaterVolumeCategory[] = [];
  rawItems.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const raw = entry as Record<string, unknown>;
    const labelEn = String(raw.labelEn ?? '').trim();
    const labelAr = String(raw.labelAr ?? labelEn).trim();
    if (!labelEn) return;
    const id = String(raw.id ?? `vol-${idx + 1}`);
    const volumeMatch = normalizeVolumeToken(
      String(raw.volumeMatch ?? labelEn),
    );
    const brandId =
      typeof raw.brandId === 'string' && raw.brandId.trim()
        ? raw.brandId.trim()
        : undefined;
    list.push({
      id,
      labelEn,
      labelAr: labelAr || labelEn,
      volumeMatch: volumeMatch || normalizeVolumeToken(labelEn),
      brandId,
      active: raw.active !== false,
      sortOrder: typeof raw.sortOrder === 'number' ? raw.sortOrder : idx + 1,
    });
  });
  return list.sort((a, b) => a.sortOrder - b.sortOrder);
}

function normalizeOrderRecord(raw: Record<string, unknown>, docId: string): Order {
  const timeline = Array.isArray(raw.timeline)
    ? raw.timeline.map((ev) => {
        const e = ev as Record<string, unknown>;
        return {
          status: normalizeOrderStatus(String(e.status ?? 'accepted')),
          title: String(e.title ?? 'Confirmed'),
          description: String(e.description ?? ''),
          timestamp: String(e.timestamp ?? raw.createdAt ?? new Date().toISOString()),
        };
      })
    : [];

  return {
    id: String(raw.id ?? docId),
    orderNumber: String(raw.orderNumber ?? docId),
    userId: String(raw.userId ?? ''),
    customerName: String(raw.customerName ?? 'Customer'),
    customerEmail: String(raw.customerEmail ?? ''),
    customerPhone: String(raw.customerPhone ?? ''),
    deliveryNotes:
      typeof raw.deliveryNotes === 'string' && raw.deliveryNotes
        ? raw.deliveryNotes
        : undefined,
    address: raw.address as DeliveryAddress,
    items: (Array.isArray(raw.items) ? raw.items : []) as Order['items'],
    paymentMethod: 'cash_on_delivery',
    deliverySpeed: raw.deliverySpeed === 'fast' ? 'fast' : 'standard',
    subtotal: Number(raw.subtotal ?? 0),
    deliveryFee: Number(raw.deliveryFee ?? 0),
    discount: Number(raw.discount ?? 0),
    firstOrderDiscount: Number(raw.firstOrderDiscount ?? 0),
    total: Number(raw.total ?? 0),
    status: normalizeOrderStatus(String(raw.status ?? 'accepted')),
    cancellationRequested: raw.cancellationRequested === true,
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
    estimatedDelivery: String(raw.estimatedDelivery ?? 'Within 12 hours'),
    assignedPartnerId:
      typeof raw.assignedPartnerId === 'string' && raw.assignedPartnerId.trim()
        ? raw.assignedPartnerId.trim()
        : undefined,
    courierName: String(raw.courierName ?? 'Anosh Dispatch'),
    courierPhone: String(raw.courierPhone ?? '+973 3925 5091'),
    courierVehicle:
      typeof raw.courierVehicle === 'string' && raw.courierVehicle.trim()
        ? raw.courierVehicle.trim()
        : undefined,
    assignedAt:
      typeof raw.assignedAt === 'string' && raw.assignedAt.trim()
        ? raw.assignedAt.trim()
        : undefined,
    createdAt: String(raw.createdAt ?? new Date().toISOString()),
    timeline,
  };
}

function buildFallbackUserFromAuth(fbUser: FirebaseAuthUser): User {
  return {
    id: fbUser.uid,
    fullName: fbUser.displayName?.trim() || fbUser.email?.split('@')[0] || 'Anosh Customer',
    email: fbUser.email ?? '',
    phone: fbUser.phoneNumber ?? '',
    notificationsEnabled: true,
    createdAt: fbUser.metadata.creationTime ?? new Date().toISOString(),
  };
}

interface AppStateProviderProps {
  children: React.ReactNode;
  showToast: (title: string, body?: string, tone?: 'blue' | 'red') => void;
  dismissToast: () => void;
}

const AppStateProvider: React.FC<AppStateProviderProps> = React.memo(({
  children,
  showToast,
  dismissToast,
}) => {
  const [authHydrated, setAuthHydrated] = useState(false);
  const [catalogHydrated, setCatalogHydrated] = useState(false);
  const isHydrated = authHydrated && catalogHydrated;
  const [fbUser, setFbUser] = useState<FirebaseAuthUser | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  const [categories, setCategories] = useState<StoreCategoryMeta[]>(DEFAULT_CATEGORIES);
  const [brands, setBrands] = useState<StoreBrandMeta[]>(() => [
    ...DEFAULT_STORE_BRANDS,
  ]);
  const [storeContact, setStoreContact] = useState<StoreContactInfo>({
    callNumber: DEFAULT_STORE_CALL_NUMBER,
    whatsappNumber: DEFAULT_STORE_WHATSAPP_NUMBER,
  });
  const [waterVolumeCategories, setWaterVolumeCategories] = useState<
    WaterVolumeCategory[]
  >(() => [...DEFAULT_WATER_VOLUME_CATEGORIES]);
  const [products, setProducts] = useState<Product[]>([]);
  const [promoBanners, setPromoBanners] = useState<PromoBanner[]>([]);
  const [launchBanners, setLaunchBanners] = useState<PromoBanner[]>([]);

  const [addresses, setAddresses] = useState<DeliveryAddress[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersHydrated, setOrdersHydrated] = useState(false);
  const [notifications, setNotifications] = useState<OrderNotification[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  const notificationsEnabledRef = useRef<boolean>(true);
  const notifInitForUidRef = useRef<string | null>(null);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const pushSyncedUidRef = useRef<string | null>(null);
  const registeredTokensRef = useRef<{ fcmToken: string | null; expoToken: string | null }>({
    fcmToken: null,
    expoToken: null,
  });
  const recentPlacedOrderIdRef = useRef<string | null>(null);
  const storeMockRemovedRef = useRef<boolean>(false);
  const productsSnapLoadedRef = useRef<boolean>(false);
  const latestProductsSnapRef = useRef<Product[]>([]);
  const bannersSnapLoadedRef = useRef<boolean>(false);
  const latestPromoBannersRef = useRef<PromoBanner[]>([]);
  const latestLaunchBannersRef = useRef<PromoBanner[]>([]);
  const categoriesRef = useRef<StoreCategoryMeta[]>(DEFAULT_CATEGORIES);
  const waterVolumesRef = useRef<WaterVolumeCategory[]>(waterVolumeCategories);
  const recentSearchesLoadedRef = useRef<boolean>(false);
  const prefetchedUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const candidates: string[] = [];
    for (const c of categories) {
      if (c.imageUrl && /^https?:\/\//i.test(c.imageUrl)) {
        candidates.push(optimizeImageUrl(c.imageUrl));
      }
    }
    for (const p of products) {
      if ((p.isFeatured || p.isBestSeller) && p.imageUrl && /^https?:\/\//i.test(p.imageUrl)) {
        candidates.push(optimizeImageUrl(p.imageUrl));
      }
      if (candidates.length >= 28) break;
    }
    const fresh = candidates.filter((u) => !prefetchedUrlsRef.current.has(u));
    if (fresh.length === 0) return;
    fresh.forEach((u) => prefetchedUrlsRef.current.add(u));
    ExpoImage.prefetch(fresh, 'memory-disk').catch(() => {});
  }, [categories, products]);

  const productMap = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) {
      map.set(p.id, p);
    }
    return map;
  }, [products]);

  const cartByKeyMap = useMemo(() => {
    const map = new Map<string, CartItem>();
    for (const item of cart) {
      map.set(`${item.productId}\0${item.variationId}`, item);
    }
    return map;
  }, [cart]);

  const wishlistSet = useMemo(() => new Set<string>(wishlist), [wishlist]);

  const stateRef = useRef({
    fbUser,
    currentUser,
    products,
    productMap,
    cart,
    cartByKeyMap,
    wishlistSet,
    addresses,
    orders,
    notifications,
  });
  stateRef.current = {
    fbUser,
    currentUser,
    products,
    productMap,
    cart,
    cartByKeyMap,
    wishlistSet,
    addresses,
    orders,
    notifications,
  };
  categoriesRef.current = categories;
  waterVolumesRef.current = waterVolumeCategories;

  useEffect(() => {
    if (!recentSearchesLoadedRef.current) return;
    AsyncStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(recentSearches)).catch(
      () => {},
    );
  }, [recentSearches]);

  // Subscribe to public Firestore collections (categories, products, banners, store settings)
  useEffect(() => {
    let settingsLoaded = false;
    let productsLoaded = false;
    let bannersLoaded = false;
    let unsubscribed = false;

    const persistCatalogSnapshot = (
      mockRemoved: boolean,
      nextProducts: Product[],
      nextPromos: PromoBanner[],
      nextLaunches: PromoBanner[],
    ) => {
      const payload: CachedStoreCatalog = {
        mockRemoved,
        products: nextProducts,
        promoBanners: nextPromos,
        launchBanners: nextLaunches,
        categories: categoriesRef.current,
        waterVolumeCategories: waterVolumesRef.current,
      };
      AsyncStorage.setItem(STORE_CATALOG_CACHE_KEY, JSON.stringify(payload)).catch(
        () => {},
      );
    };

    const finalizeInitialCatalog = () => {
      if (unsubscribed) return;
      if (settingsLoaded && productsLoaded && bannersLoaded) {
        const nextProducts = storeMockRemovedRef.current
          ? latestProductsSnapRef.current
          : latestProductsSnapRef.current.length > 0
            ? latestProductsSnapRef.current
            : INITIAL_PRODUCTS;
        const nextPromos = storeMockRemovedRef.current
          ? latestPromoBannersRef.current
          : latestPromoBannersRef.current.length > 0
            ? latestPromoBannersRef.current
            : PROMO_BANNERS;
        const nextLaunches = storeMockRemovedRef.current
          ? latestLaunchBannersRef.current
          : latestLaunchBannersRef.current.length > 0
            ? latestLaunchBannersRef.current
            : LAUNCH_BANNERS;

        setProducts(nextProducts);
        setPromoBanners(nextPromos);
        setLaunchBanners(nextLaunches);
        setCatalogHydrated(true);
        persistCatalogSnapshot(
          storeMockRemovedRef.current,
          nextProducts,
          nextPromos,
          nextLaunches,
        );
      }
    };

    // Offline safety fallback so startup never hangs indefinitely without network
    const hydrationTimer = setTimeout(() => {
      if (!unsubscribed) {
        setCatalogHydrated(true);
      }
    }, 3500);

    AsyncStorage.multiGet([
      RECENT_SEARCHES_KEY,
      MOCK_REMOVED_CACHE_KEY,
      STORE_CONTACT_CACHE_KEY,
      STORE_BRANDS_CACHE_KEY,
      STORE_CATALOG_CACHE_KEY,
    ])
      .then((entries) => {
        if (unsubscribed) return;
        const cache = new Map(entries);

        const rawSearches = cache.get(RECENT_SEARCHES_KEY);
        recentSearchesLoadedRef.current = true;
        if (rawSearches) {
          try {
            const parsed = JSON.parse(rawSearches) as unknown;
            if (Array.isArray(parsed)) {
              setRecentSearches(
                parsed.filter((s): s is string => typeof s === 'string'),
              );
            }
          } catch {}
        }

        const cachedMockRemoved = cache.get(MOCK_REMOVED_CACHE_KEY) === 'true';
        if (cachedMockRemoved && !settingsLoaded) {
          storeMockRemovedRef.current = true;
        }

        const rawContact = cache.get(STORE_CONTACT_CACHE_KEY);
        if (rawContact) {
          try {
            const parsed = JSON.parse(rawContact) as Partial<StoreContactInfo>;
            const callNumber =
              typeof parsed.callNumber === 'string' && parsed.callNumber.trim()
                ? parsed.callNumber.trim()
                : DEFAULT_STORE_CALL_NUMBER;
            const whatsappNumber =
              typeof parsed.whatsappNumber === 'string' &&
              parsed.whatsappNumber.trim()
                ? parsed.whatsappNumber.trim()
                : DEFAULT_STORE_WHATSAPP_NUMBER;
            setStoreContact({ callNumber, whatsappNumber });
          } catch {}
        }

        const rawBrands = cache.get(STORE_BRANDS_CACHE_KEY);
        if (rawBrands) {
          try {
            const parsed = JSON.parse(rawBrands) as unknown;
            if (Array.isArray(parsed) && parsed.length > 0) {
              setBrands(sanitizeStoreBrandList(parsed));
            }
          } catch {}
        }

        const rawCatalog = cache.get(STORE_CATALOG_CACHE_KEY);
        if (
          rawCatalog &&
          !(settingsLoaded && productsLoaded && bannersLoaded)
        ) {
          try {
            const parsed = JSON.parse(rawCatalog) as Partial<CachedStoreCatalog>;
            if (
              Array.isArray(parsed.products) &&
              (parsed.mockRemoved === true || parsed.products.length > 0)
            ) {
              if (!settingsLoaded) {
                storeMockRemovedRef.current = Boolean(parsed.mockRemoved);
              }
              if (!productsSnapLoadedRef.current) {
                setProducts(parsed.products);
              }
              if (!bannersSnapLoadedRef.current) {
                if (Array.isArray(parsed.promoBanners)) {
                  setPromoBanners(parsed.promoBanners);
                }
                if (Array.isArray(parsed.launchBanners)) {
                  setLaunchBanners(parsed.launchBanners);
                }
              }
              if (
                Array.isArray(parsed.categories) &&
                parsed.categories.length > 0
              ) {
                setCategories(parsed.categories);
              }
              if (
                Array.isArray(parsed.waterVolumeCategories) &&
                parsed.waterVolumeCategories.length > 0
              ) {
                setWaterVolumeCategories(parsed.waterVolumeCategories);
              }
              setCatalogHydrated(true);
            }
          } catch {}
        }
      })
      .catch(() => {
        recentSearchesLoadedRef.current = true;
      });

    const unsubSettings = onSnapshot(
      doc(firestoreDb, 'settings', 'store'),
      (snap) => {
        const data = snap.exists() ? snap.data() : undefined;
        const removed = Boolean(data?.mockDataRemoved === true);
        settingsLoaded = true;
        storeMockRemovedRef.current = removed;
        AsyncStorage.setItem(
          MOCK_REMOVED_CACHE_KEY,
          removed ? 'true' : 'false',
        ).catch(() => {});

        if (data) {
          const nextContact: StoreContactInfo = {
            callNumber:
              typeof data.callNumber === 'string' && data.callNumber.trim()
                ? data.callNumber.trim()
                : DEFAULT_STORE_CALL_NUMBER,
            whatsappNumber:
              typeof data.whatsappNumber === 'string' &&
              data.whatsappNumber.trim()
                ? data.whatsappNumber.trim()
                : DEFAULT_STORE_WHATSAPP_NUMBER,
          };
          setStoreContact(nextContact);
          AsyncStorage.setItem(
            STORE_CONTACT_CACHE_KEY,
            JSON.stringify(nextContact),
          ).catch(() => {});
        }

        if (productsLoaded && bannersLoaded) {
          finalizeInitialCatalog();
        } else if (removed) {
          if (productsSnapLoadedRef.current) {
            setProducts(latestProductsSnapRef.current);
          }
          if (bannersSnapLoadedRef.current) {
            setPromoBanners(latestPromoBannersRef.current);
            setLaunchBanners(latestLaunchBannersRef.current);
          }
        }
      },
      () => {
        settingsLoaded = true;
        finalizeInitialCatalog();
      },
    );

    const unsubWaterVolumes = onSnapshot(
      doc(firestoreDb, 'settings', 'waterVolumes'),
      (snap) => {
        if (!snap.exists()) return;
        const rawItems = snap.data()?.items;
        if (!Array.isArray(rawItems)) return;
        setWaterVolumeCategories(sanitizeWaterVolumeList(rawItems));
      },
      () => {},
    );

    const unsubBrands = onSnapshot(
      doc(firestoreDb, 'settings', 'brands'),
      (snap) => {
        if (!snap.exists()) return;
        const rawItems = snap.data()?.items;
        if (!Array.isArray(rawItems)) return;
        const parsed = sanitizeStoreBrandList(rawItems);
        setBrands(parsed);
        AsyncStorage.setItem(
          STORE_BRANDS_CACHE_KEY,
          JSON.stringify(parsed),
        ).catch(() => {});
      },
      () => {},
    );

    const unsubCategories = onSnapshot(
      fsQuery(collection(firestoreDb, 'categories'), orderBy('sortOrder', 'asc')),
      (snap) => {
        if (snap.empty) return;
        const list = snap.docs
          .map((d) => sanitizeCategoryMeta(d.data() as Record<string, unknown>, d.id))
          .filter((c) => c.active);
        if (list.length > 0) setCategories(list);
      },
      () => {},
    );

    const unsubProducts = onSnapshot(
      collection(firestoreDb, 'products'),
      (snap) => {
        const list = snap.docs.map((d) => ({
          ...(d.data() as Product),
          id: d.id,
        }));
        productsLoaded = true;
        productsSnapLoadedRef.current = true;
        latestProductsSnapRef.current = list;
        if (!settingsLoaded) {
          if (list.length > 0 || storeMockRemovedRef.current) {
            setProducts(list);
          }
          finalizeInitialCatalog();
          return;
        }
        finalizeInitialCatalog();
      },
      () => {
        productsLoaded = true;
        finalizeInitialCatalog();
      },
    );

    const unsubBanners = onSnapshot(
      collection(firestoreDb, 'banners'),
      (snap) => {
        const all = snap.docs
          .map((d) => ({ ...(d.data() as PromoBanner), id: d.id }))
          .filter((b) => b.active !== false);
        const promos = all.filter((b) => b.kind !== 'launch');
        const launches = all.filter((b) => b.kind === 'launch');
        bannersLoaded = true;
        bannersSnapLoadedRef.current = true;
        latestPromoBannersRef.current = promos;
        latestLaunchBannersRef.current = launches;
        if (!settingsLoaded) {
          if (promos.length > 0 || storeMockRemovedRef.current) {
            setPromoBanners(promos);
          }
          if (launches.length > 0 || storeMockRemovedRef.current) {
            setLaunchBanners(launches);
          }
          finalizeInitialCatalog();
          return;
        }
        finalizeInitialCatalog();
      },
      () => {
        bannersLoaded = true;
        finalizeInitialCatalog();
      },
    );

    return () => {
      unsubscribed = true;
      clearTimeout(hydrationTimer);
      unsubSettings();
      unsubWaterVolumes();
      unsubBrands();
      unsubCategories();
      unsubProducts();
      unsubBanners();
    };
  }, []);

  // Listen to Firebase Auth state changes
  useEffect(() => {
    let active = true;
    const unsubAuth = onAuthStateChanged(firebaseAuth, (user) => {
      setFbUser(user);
      if (!user) {
        setCurrentUser(null);
        setAddresses([]);
        setWishlist([]);
        setOrders([]);
        setOrdersHydrated(false);
        setNotifications([]);
        AsyncStorage.getItem(GUEST_CART_KEY)
          .then((raw) => {
            if (!active || firebaseAuth.currentUser) return;
            setCart(parseGuestCartItems(raw));
          })
          .catch(() => {
            if (active && !firebaseAuth.currentUser) {
              setCart([]);
            }
          })
          .finally(() => {
            if (active) {
              setAuthHydrated(true);
            }
          });
      } else {
        setCurrentUser((prev) =>
          prev?.id === user.uid ? prev : buildFallbackUserFromAuth(user),
        );
        setAuthHydrated(true);
      }
    });
    return () => {
      active = false;
      unsubAuth();
    };
  }, []);

  // Subscribe to signed-in user's private Firestore profile, addresses, cart, wishlist, orders, and notifications
  useEffect(() => {
    if (!fbUser) return;
    let cancelled = false;
    const uid = fbUser.uid;
    setOrdersHydrated(false);
    notifInitForUidRef.current = null;
    seenNotifIdsRef.current = new Set();

    // Hold incoming remote cart snapshots until local guest cart merge finishes
    let mergeDone = false;
    let latestRemoteItems: CartItem[] | null = null;

    const unsubCart = onSnapshot(
      collection(firestoreDb, 'users', uid, 'cart'),
      (snap) => {
        const items = snap.docs.map((d) => ({
          ...(d.data() as CartItem),
          id: d.id,
        }));
        latestRemoteItems = items;
        if (mergeDone) {
          setCart(items);
        }
      },
      () => {},
    );

    // Merge any items added while browsing as guest into the signed-in user's cart
    void (async () => {
      try {
        const rawGuest = await AsyncStorage.getItem(GUEST_CART_KEY);
        const guestItems = parseGuestCartItems(rawGuest);
        if (cancelled) return;
        if (guestItems.length === 0) {
          mergeDone = true;
          if (latestRemoteItems !== null) {
            setCart(latestRemoteItems);
          }
          return;
        }

        await AsyncStorage.removeItem(GUEST_CART_KEY).catch(() => {});
        const existingSnap = await getDocs(
          collection(firestoreDb, 'users', uid, 'cart'),
        );
        if (cancelled) return;

        const merged = new Map<string, CartItem>();
        for (const docSnap of existingSnap.docs) {
          const item = docSnap.data() as CartItem;
          merged.set(docSnap.id, { ...item, id: docSnap.id });
        }
        for (const guestItem of guestItems) {
          const prev = merged.get(guestItem.id);
          merged.set(guestItem.id, {
            id: guestItem.id,
            productId: guestItem.productId,
            variationId: guestItem.variationId,
            quantity: (prev?.quantity ?? 0) + guestItem.quantity,
          });
        }

        const mergedList = Array.from(merged.values());
        setCart(mergedList);
        const batch = writeBatch(firestoreDb);
        for (const item of mergedList) {
          batch.set(doc(firestoreDb, 'users', uid, 'cart', item.id), item);
        }
        await batch.commit();
        mergeDone = true;
      } catch {
        mergeDone = true;
        if (latestRemoteItems !== null) {
          setCart(latestRemoteItems);
        }
      }
    })();

    const syncDevicePushToken = async (
      enabled: boolean,
      promptUser: boolean,
    ) => {
      if (!enabled) {
        const { fcmToken, expoToken } = registeredTokensRef.current;
        if (fcmToken || expoToken) {
          await updateDoc(doc(firestoreDb, 'users', uid), {
            ...(fcmToken ? { fcmTokens: arrayRemove(fcmToken) } : {}),
            ...(expoToken ? { expoPushTokens: arrayRemove(expoToken) } : {}),
            updatedAt: new Date().toISOString(),
          }).catch(() => {});
        }
        return;
      }

      const reg = await registerForPushNotificationsAsync(promptUser);
      if (!reg.granted) return;
      if (reg.fcmToken || reg.expoToken) {
        registeredTokensRef.current = {
          fcmToken: reg.fcmToken ?? registeredTokensRef.current.fcmToken,
          expoToken: reg.expoToken ?? registeredTokensRef.current.expoToken,
        };
        await setDoc(
          doc(firestoreDb, 'users', uid),
          {
            ...(reg.fcmToken ? { fcmTokens: arrayUnion(reg.fcmToken) } : {}),
            ...(reg.expoToken ? { expoPushTokens: arrayUnion(reg.expoToken) } : {}),
            lastPushPlatform: reg.platform,
            pushUpdatedAt: new Date().toISOString(),
          },
          { merge: true },
        ).catch(() => {});
      }
    };

    const unsubUserDoc = onSnapshot(
      doc(firestoreDb, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<User>;
          const notifEnabled = data.notificationsEnabled ?? true;
          notificationsEnabledRef.current = notifEnabled;
          setCurrentUser({
            id: uid,
            fullName: data.fullName || fbUser.displayName || 'Anosh Customer',
            email: data.email || fbUser.email || '',
            phone: data.phone || '',
            role: data.role,
            mustChangePassword: Boolean(data.mustChangePassword),
            notificationsEnabled: notifEnabled,
            createdAt: data.createdAt || new Date().toISOString(),
          });
          if (pushSyncedUidRef.current !== uid) {
            pushSyncedUidRef.current = uid;
            void syncDevicePushToken(notifEnabled, notifEnabled);
          }
        } else {
          const seedProfile = buildFallbackUserFromAuth(fbUser);
          notificationsEnabledRef.current = true;
          setDoc(
            doc(firestoreDb, 'users', uid),
            { ...seedProfile, role: 'customer' },
            { merge: true },
          ).catch(() => {});
          setCurrentUser(seedProfile);
          if (pushSyncedUidRef.current !== uid) {
            pushSyncedUidRef.current = uid;
            void syncDevicePushToken(true, true);
          }
        }
      },
      () => {},
    );

    const unsubAddresses = onSnapshot(
      collection(firestoreDb, 'users', uid, 'addresses'),
      (snap) => {
        const list = snap.docs.map((d) => ({
          ...(d.data() as DeliveryAddress),
          id: d.id,
          userId: uid,
        }));
        setAddresses(list);
      },
      () => {},
    );

    const unsubWishlist = onSnapshot(
      collection(firestoreDb, 'users', uid, 'wishlist'),
      (snap) => {
        setWishlist(snap.docs.map((d) => d.id));
      },
      () => {},
    );

    const unsubOrders = onSnapshot(
      fsQuery(
        collection(firestoreDb, 'orders'),
        where('userId', '==', uid),
        orderBy('createdAt', 'desc'),
      ),
      (snap) => {
        setOrders(
          snap.docs.map((d) =>
            normalizeOrderRecord(d.data() as Record<string, unknown>, d.id),
          ),
        );
        setOrdersHydrated(true);
      },
      () => {
        setOrdersHydrated(true);
      },
    );

    const unsubNotifications = onSnapshot(
      fsQuery(
        collection(firestoreDb, 'users', uid, 'notifications'),
        orderBy('createdAt', 'desc'),
      ),
      (snap) => {
        const mapped: OrderNotification[] = snap.docs.map((d) => {
          const raw = d.data() as Record<string, unknown>;
          const rawType = String(raw.type ?? '');
          const cleanType =
            rawType === 'support' || rawType === 'announcement' || rawType === 'order'
              ? rawType
              : undefined;
          const cleanCat =
            typeof raw.categoryId === 'string' && raw.categoryId.trim()
              ? (raw.categoryId.trim() as ProductCategory)
              : undefined;
          return {
            id: d.id,
            userId: String(raw.userId ?? uid),
            orderId: String(raw.orderId ?? ''),
            orderNumber: String(raw.orderNumber ?? ''),
            type: cleanType,
            categoryId: cleanCat,
            title: String(raw.title ?? ''),
            message: String(raw.message ?? ''),
            status: normalizeOrderStatus(String(raw.status ?? 'accepted')),
            createdAt: String(raw.createdAt ?? new Date().toISOString()),
            read: Boolean(raw.read),
          };
        });

        setNotifications(mapped);
        const unreadCount = mapped.filter((n) => !n.read).length;
        void syncAppNotificationBadge(
          notificationsEnabledRef.current ? unreadCount : 0,
        );

        if (notifInitForUidRef.current !== uid) {
          notifInitForUidRef.current = uid;
          seenNotifIdsRef.current = new Set(mapped.map((n) => n.id));
          return;
        }

        const newlyArrived = mapped.filter(
          (n) => !seenNotifIdsRef.current.has(n.id),
        );
        for (const n of mapped) {
          seenNotifIdsRef.current.add(n.id);
        }

        if (!notificationsEnabledRef.current) return;

        for (const n of newlyArrived) {
          if (n.read) continue;
          const ageMs = Date.now() - Date.parse(n.createdAt);
          if (Number.isFinite(ageMs) && ageMs > 180_000) continue;

          const skipForegroundToast =
            n.orderId && recentPlacedOrderIdRef.current === n.orderId;
          if (!skipForegroundToast) {
            showToast(
              n.title,
              n.message,
              n.status === 'cancelled' || n.status === 'rejected'
                ? 'red'
                : 'blue',
            );
          }

          void presentLocalOrderNotification({
            title: n.title,
            body: n.message,
            data: {
              notificationId: n.id,
              orderId: n.orderId,
              orderNumber: n.orderNumber,
              type: n.type ?? (n.orderNumber === 'SUPPORT' ? 'support' : n.orderId ? 'order' : 'announcement'),
              categoryId: n.categoryId ?? '',
            },
          });
        }
      },
      () => {},
    );

    return () => {
      cancelled = true;
      unsubUserDoc();
      unsubAddresses();
      unsubCart();
      unsubWishlist();
      unsubOrders();
      unsubNotifications();
    };
  }, [fbUser]);

  const refreshData = useCallback(async () => {
    try {
      const uid = stateRef.current.fbUser?.uid ?? firebaseAuth.currentUser?.uid;
      const [settingsSnap, waterVolSnap, brandsSnap, catSnap, prodSnap, banSnap, addrSnap] = await Promise.all([
        getDoc(doc(firestoreDb, 'settings', 'store')).catch(() => null),
        getDoc(doc(firestoreDb, 'settings', 'waterVolumes')).catch(() => null),
        getDoc(doc(firestoreDb, 'settings', 'brands')).catch(() => null),
        getDocs(fsQuery(collection(firestoreDb, 'categories'), orderBy('sortOrder', 'asc'))),
        getDocs(collection(firestoreDb, 'products')),
        getDocs(collection(firestoreDb, 'banners')),
        uid
          ? getDocs(collection(firestoreDb, 'users', uid, 'addresses'))
          : Promise.resolve(null),
      ]);
      if (waterVolSnap?.exists() && Array.isArray(waterVolSnap.data()?.items)) {
        setWaterVolumeCategories(
          sanitizeWaterVolumeList(waterVolSnap.data()!.items as unknown[]),
        );
      }
      if (brandsSnap?.exists() && Array.isArray(brandsSnap.data()?.items)) {
        const parsedBrands = sanitizeStoreBrandList(
          brandsSnap.data()!.items as unknown[],
        );
        setBrands(parsedBrands);
        AsyncStorage.setItem(
          STORE_BRANDS_CACHE_KEY,
          JSON.stringify(parsedBrands),
        ).catch(() => {});
      }
      const mockRemoved = Boolean(
        settingsSnap?.exists() && settingsSnap.data()?.mockDataRemoved === true,
      );
      storeMockRemovedRef.current = mockRemoved;
      if (settingsSnap?.exists()) {
        const sData = settingsSnap.data();
        const nextContact: StoreContactInfo = {
          callNumber:
            typeof sData.callNumber === 'string' && sData.callNumber.trim()
              ? sData.callNumber.trim()
              : DEFAULT_STORE_CALL_NUMBER,
          whatsappNumber:
            typeof sData.whatsappNumber === 'string' &&
            sData.whatsappNumber.trim()
              ? sData.whatsappNumber.trim()
              : DEFAULT_STORE_WHATSAPP_NUMBER,
        };
        setStoreContact(nextContact);
        AsyncStorage.setItem(
          STORE_CONTACT_CACHE_KEY,
          JSON.stringify(nextContact),
        ).catch(() => {});
      }
      if (!catSnap.empty) {
        const list = catSnap.docs
          .map((d) => sanitizeCategoryMeta(d.data() as Record<string, unknown>, d.id))
          .filter((c) => c.active);
        if (list.length > 0) setCategories(list);
      }
      if (!prodSnap.empty || mockRemoved) {
        setProducts(
          prodSnap.docs.map((d) => ({ ...(d.data() as Product), id: d.id })),
        );
      }
      if (!banSnap.empty || mockRemoved) {
        const all = banSnap.docs
          .map((d) => ({ ...(d.data() as PromoBanner), id: d.id }))
          .filter((b) => b.active !== false);
        const promos = all.filter((b) => b.kind !== 'launch');
        const launches = all.filter((b) => b.kind === 'launch');
        if (promos.length > 0 || mockRemoved) setPromoBanners(promos);
        if (launches.length > 0 || mockRemoved) setLaunchBanners(launches);
      }
      if (addrSnap && uid) {
        setAddresses(
          addrSnap.docs.map((d) => ({
            ...(d.data() as DeliveryAddress),
            id: d.id,
            userId: uid,
          })),
        );
      }
    } catch {
      // Keep live in-memory snapshot if pull refresh fails
    }
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<ActionResult<User>> => {
      try {
        const cred = await signInWithEmailAndPassword(
          firebaseAuth,
          email.trim().toLowerCase(),
          password,
        );
        const profileSnap = await getDoc(doc(firestoreDb, 'users', cred.user.uid));
        const userObj: User = profileSnap.exists()
          ? {
              ...(profileSnap.data() as User),
              id: cred.user.uid,
            }
          : buildFallbackUserFromAuth(cred.user);
        if (userObj.mustChangePassword) {
          showToast(
            'Temporary Password Active',
            'Please open Profile -> Password & Security to set your new password.',
            'red',
          );
        } else {
          showToast(
            `Welcome back, ${userObj.fullName.split(' ')[0]}!`,
            'Ready for fresh hydration delivery.',
          );
        }
        return { ok: true, data: userObj };
      } catch (err) {
        return {
          ok: false,
          error: formatFirebaseError(err, 'Unable to sign in.'),
        };
      }
    },
    [showToast],
  );

  const register = useCallback(
    async (input: {
      fullName: string;
      email: string;
      phone: string;
      password: string;
    }): Promise<ActionResult<User>> => {
      try {
        const cleanEmail = input.email.trim().toLowerCase();
        const cleanName = input.fullName.trim();
        const cleanPhone = input.phone.trim();
        const cred = await createUserWithEmailAndPassword(
          firebaseAuth,
          cleanEmail,
          input.password,
        );
        await firebaseUpdateProfile(cred.user, { displayName: cleanName }).catch(
          () => {},
        );
        const newUser: User = {
          id: cred.user.uid,
          fullName: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          role: 'customer',
          notificationsEnabled: true,
          createdAt: new Date().toISOString(),
        };
        await setDoc(doc(firestoreDb, 'users', cred.user.uid), newUser, {
          merge: true,
        });
        showToast('Account Created!', `Welcome to Anosh, ${cleanName.split(' ')[0]}.`);
        return { ok: true, data: newUser };
      } catch (err) {
        return {
          ok: false,
          error: formatFirebaseError(err, 'Could not create account.'),
        };
      }
    },
    [showToast],
  );

  const loginDemoUser = useCallback(async () => {
    const demoPass = 'Anosh123';
    try {
      await signInWithEmailAndPassword(firebaseAuth, DEMO_USER.email, demoPass);
      showToast(
        'Signed in as Demo Customer',
        'Explore Water, Softdrinks, COD Checkout & Live Order Tracking.',
      );
    } catch {
      try {
        const cred = await createUserWithEmailAndPassword(
          firebaseAuth,
          DEMO_USER.email,
          demoPass,
        );
        await firebaseUpdateProfile(cred.user, {
          displayName: DEMO_USER.fullName,
        }).catch(() => {});
        await setDoc(doc(firestoreDb, 'users', cred.user.uid), {
          id: cred.user.uid,
          fullName: DEMO_USER.fullName,
          email: DEMO_USER.email,
          phone: DEMO_USER.phone,
          role: 'customer',
          notificationsEnabled: true,
          createdAt: new Date().toISOString(),
        });
        const batch = writeBatch(firestoreDb);
        for (const addr of DEMO_ADDRESSES) {
          const ref = doc(firestoreDb, 'users', cred.user.uid, 'addresses', addr.id);
          batch.set(ref, { ...addr, userId: cred.user.uid });
        }
        await batch.commit();
        showToast(
          'Signed in as Demo Customer',
          'Live Firebase account provisioned for testing.',
        );
      } catch (err) {
        showToast(
          'Demo Sign-In Unavailable',
          formatFirebaseError(err, 'Please verify Firebase Auth Email/Password is enabled.'),
          'red',
        );
      }
    }
  }, [showToast]);

  const requestPasswordReset = useCallback(
    async (email: string): Promise<ActionResult<{ emailSent: boolean }>> => {
      try {
        await sendPasswordResetEmail(firebaseAuth, email.trim().toLowerCase());
        showToast('Reset Email Sent', `Check ${email.trim()} for a reset link.`);
        return { ok: true, data: { emailSent: true } };
      } catch (err) {
        return {
          ok: false,
          error: formatFirebaseError(err, 'Could not send reset email.'),
        };
      }
    },
    [showToast],
  );

  const requestPasswordResetOtp = useCallback(
    async (
      email: string,
    ): Promise<
      ActionResult<{
        maskedEmail: string;
        expiresInSeconds: number;
        resendCooldownSeconds: number;
      }>
    > => {
      try {
        const fn = callFunction<
          { email: string },
          {
            ok: boolean;
            maskedEmail: string;
            expiresInSeconds: number;
            resendCooldownSeconds: number;
          }
        >('requestPasswordResetOtp');
        const res = await fn({ email: email.trim().toLowerCase() });
        showToast('OTP Sent', `Verification code sent to ${res.data.maskedEmail}`);
        return {
          ok: true,
          data: {
            maskedEmail: res.data.maskedEmail,
            expiresInSeconds: res.data.expiresInSeconds,
            resendCooldownSeconds: res.data.resendCooldownSeconds,
          },
        };
      } catch (err) {
        return {
          ok: false,
          error: formatFirebaseError(err, 'Could not send OTP email.'),
        };
      }
    },
    [showToast],
  );

  const verifyPasswordResetOtp = useCallback(
    async (
      email: string,
      otp: string,
    ): Promise<ActionResult<{ resetToken: string }>> => {
      try {
        const fn = callFunction<
          { email: string; otp: string },
          { ok: boolean; resetToken: string }
        >('verifyPasswordResetOtp');
        const res = await fn({
          email: email.trim().toLowerCase(),
          otp: otp.replace(/\D/g, ''),
        });
        return { ok: true, data: { resetToken: res.data.resetToken } };
      } catch (err) {
        return {
          ok: false,
          error: formatFirebaseError(err, 'Invalid or expired OTP code.'),
        };
      }
    },
    [],
  );

  const confirmPasswordResetWithOtp = useCallback(
    async (
      email: string,
      resetToken: string,
      newPassword: string,
    ): Promise<ActionResult> => {
      try {
        const fn = callFunction<
          { email: string; resetToken: string; newPassword: string },
          { ok: boolean }
        >('confirmPasswordResetWithOtp');
        await fn({
          email: email.trim().toLowerCase(),
          resetToken,
          newPassword,
        });
        showToast('Password Updated', 'Sign in with your new password.');
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: formatFirebaseError(err, 'Could not update password.'),
        };
      }
    },
    [showToast],
  );

  const submitAccountRecoveryRequest = useCallback(
    async (input: {
      fullName: string;
      phone: string;
      oldEmail?: string;
      requestedNewEmail?: string;
      notes?: string;
    }): Promise<ActionResult> => {
      try {
        const fn = callFunction<
          {
            fullName: string;
            phone: string;
            oldEmail?: string;
            requestedNewEmail?: string;
            notes?: string;
          },
          { ok: boolean }
        >('submitAccountRecoveryRequest');
        await fn({
          fullName: input.fullName.trim(),
          phone: input.phone.trim(),
          oldEmail: input.oldEmail?.trim() || undefined,
          requestedNewEmail: input.requestedNewEmail?.trim() || undefined,
          notes: input.notes?.trim() || undefined,
        });
        showToast(
          'Recovery Request Sent',
          'Anosh Support will verify your phone number and restore access.',
        );
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: formatFirebaseError(
            err,
            `Could not submit recovery request. Try contacting WhatsApp ${storeContact.whatsappNumber}.`,
          ),
        };
      }
    },
    [showToast, storeContact.whatsappNumber],
  );

  const logout = useCallback(async () => {
    const uid = fbUser?.uid;
    const { fcmToken, expoToken } = registeredTokensRef.current;
    if (uid && (fcmToken || expoToken)) {
      await updateDoc(doc(firestoreDb, 'users', uid), {
        ...(fcmToken ? { fcmTokens: arrayRemove(fcmToken) } : {}),
        ...(expoToken ? { expoPushTokens: arrayRemove(expoToken) } : {}),
        updatedAt: new Date().toISOString(),
      }).catch(() => {});
    }
    pushSyncedUidRef.current = null;
    notifInitForUidRef.current = null;
    seenNotifIdsRef.current = new Set();
    void syncAppNotificationBadge(0);
    await signOut(firebaseAuth).catch(() => {});
    showToast('Signed Out Safely', 'Your session has been cleared.');
  }, [fbUser, showToast]);

  const updateProfile = useCallback(
    async (input: {
      fullName: string;
      email: string;
      phone: string;
      notificationsEnabled: boolean;
    }): Promise<ActionResult> => {
      if (!fbUser || !currentUser) return { ok: false, error: 'Not signed in.' };
      try {
        const cleanName = input.fullName.trim();
        const cleanEmail = input.email.trim().toLowerCase();
        const cleanPhone = input.phone.trim();
        const wasNotificationsEnabled = currentUser.notificationsEnabled;
        const notifPreferenceChanged =
          wasNotificationsEnabled !== input.notificationsEnabled;

        if (cleanName !== fbUser.displayName) {
          await firebaseUpdateProfile(fbUser, { displayName: cleanName }).catch(
            () => {},
          );
        }
        if (cleanEmail !== (fbUser.email ?? '').toLowerCase()) {
          await updateEmail(fbUser, cleanEmail);
        }

        let pushPatch: Record<string, unknown> = {};
        let permissionDenied = false;

        if (input.notificationsEnabled) {
          const reg = await registerForPushNotificationsAsync(
            notifPreferenceChanged,
          );
          if (!reg.granted && notifPreferenceChanged) {
            permissionDenied = true;
          }
          if (reg.fcmToken || reg.expoToken) {
            registeredTokensRef.current = {
              fcmToken: reg.fcmToken ?? registeredTokensRef.current.fcmToken,
              expoToken: reg.expoToken ?? registeredTokensRef.current.expoToken,
            };
            pushPatch = {
              ...(reg.fcmToken ? { fcmTokens: arrayUnion(reg.fcmToken) } : {}),
              ...(reg.expoToken
                ? { expoPushTokens: arrayUnion(reg.expoToken) }
                : {}),
              lastPushPlatform: reg.platform,
              pushUpdatedAt: new Date().toISOString(),
            };
          }
        } else {
          const { fcmToken, expoToken } = registeredTokensRef.current;
          pushPatch = {
            ...(fcmToken ? { fcmTokens: arrayRemove(fcmToken) } : {}),
            ...(expoToken ? { expoPushTokens: arrayRemove(expoToken) } : {}),
            pushUpdatedAt: new Date().toISOString(),
          };
          void syncAppNotificationBadge(0);
        }

        notificationsEnabledRef.current = input.notificationsEnabled;

        await setDoc(
          doc(firestoreDb, 'users', fbUser.uid),
          {
            fullName: cleanName,
            email: cleanEmail,
            phone: cleanPhone,
            notificationsEnabled: input.notificationsEnabled,
            ...pushPatch,
            updatedAt: new Date().toISOString(),
          },
          { merge: true },
        );

        if (permissionDenied) {
          showToast(
            'Notifications Blocked',
            'Allow notifications in your phone Settings to get delivery alerts.',
            'red',
          );
        } else if (notifPreferenceChanged) {
          showToast(
            input.notificationsEnabled
              ? 'Notifications Enabled'
              : 'Notifications Paused',
            input.notificationsEnabled
              ? 'You will receive live order and delivery updates.'
              : 'Live push alerts have been turned off for this device.',
          );
        } else {
          showToast('Profile Updated', 'Your personal details have been saved.');
        }
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: formatFirebaseError(err, 'Failed to update profile.'),
        };
      }
    },
    [fbUser, currentUser, showToast],
  );

  const changePassword = useCallback(
    async (input: {
      currentPassword: string;
      newPassword: string;
    }): Promise<ActionResult> => {
      if (!fbUser || !fbUser.email) {
        return { ok: false, error: 'Not signed in.' };
      }
      try {
        const credential = EmailAuthProvider.credential(
          fbUser.email,
          input.currentPassword,
        );
        await reauthenticateWithCredential(fbUser, credential);
        await updatePassword(fbUser, input.newPassword);
        await setDoc(
          doc(firestoreDb, 'users', fbUser.uid),
          {
            mustChangePassword: false,
            updatedAt: new Date().toISOString(),
          },
          { merge: true },
        ).catch(() => {});
        setCurrentUser((prev) =>
          prev ? { ...prev, mustChangePassword: false } : prev,
        );
        showToast('Password Changed', 'Your account password is updated.');
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: formatFirebaseError(err, 'Could not update password.'),
        };
      }
    },
    [fbUser, showToast],
  );

  const deleteAccount = useCallback(
    async (password: string): Promise<ActionResult> => {
      if (!fbUser || !fbUser.email) {
        return { ok: false, error: 'Sign in required before deleting account.' };
      }
      if (!password.trim()) {
        return {
          ok: false,
          error: 'Enter your current password to confirm account deletion.',
        };
      }
      try {
        const credential = EmailAuthProvider.credential(fbUser.email, password);
        await reauthenticateWithCredential(fbUser, credential);
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (
          code.includes('auth/wrong-password') ||
          code.includes('auth/invalid-credential')
        ) {
          return {
            ok: false,
            error: 'Incorrect password. Please verify your password and try again.',
          };
        }
        return {
          ok: false,
          error: formatFirebaseError(err, 'Could not verify your password.'),
        };
      }

      try {
        const fn = callFunction<Record<string, never>, { ok: boolean }>(
          'deleteUserAccount',
        );
        await fn({});

        pushSyncedUidRef.current = null;
        notifInitForUidRef.current = null;
        seenNotifIdsRef.current = new Set();
        registeredTokensRef.current = { fcmToken: null, expoToken: null };
        void syncAppNotificationBadge(0);
        setAddresses([]);
        setCart([]);
        setWishlist([]);
        setOrders([]);
        setNotifications([]);
        setCurrentUser(null);
        await signOut(firebaseAuth).catch(() => {});
        showToast(
          'Account Deleted',
          'Your account and personal data have been permanently deleted.',
        );
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: formatFirebaseError(
            err,
            'Could not delete account right now. Please try again.',
          ),
        };
      }
    },
    [fbUser, showToast],
  );

  const openPrivacyPolicy = useCallback(async () => {
    try {
      await Linking.openURL(PRIVACY_POLICY_URL);
    } catch {
      showToast('Privacy Policy', PRIVACY_POLICY_URL, 'blue');
    }
  }, [showToast]);

  const uploadLocalPhotoIfNeeded = useCallback(
    async (uid: string, addrId: string, photoUri?: string): Promise<string | undefined> => {
      if (!photoUri) return undefined;
      if (/^https?:\/\//i.test(photoUri)) return photoUri;
      try {
        const resp = await fetch(photoUri);
        const blob = await resp.blob();
        const fileRef = storageRef(
          firebaseStorage,
          `delivery-photos/${uid}/${addrId}.jpg`,
        );
        await uploadBytes(fileRef, blob);
        return await getDownloadURL(fileRef);
      } catch {
        return photoUri;
      }
    },
    [],
  );

  const addAddress = useCallback(
    async (
      input: Omit<DeliveryAddress, 'id' | 'userId' | 'isDefault'> & {
        isDefault?: boolean;
      },
    ): Promise<ActionResult<DeliveryAddress>> => {
      const { fbUser: activeFb, currentUser: user, addresses: curAddresses } =
        stateRef.current;
      const uid = activeFb?.uid ?? user?.id;
      if (!uid) return { ok: false, error: 'Please sign in first.' };

      const shouldBeDefault = input.isDefault || curAddresses.length === 0;
      const baseAddress: DeliveryAddress = {
        ...input,
        id: `addr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        userId: uid,
        isDefault: shouldBeDefault,
      };

      try {
        const uploadedUrl = await uploadLocalPhotoIfNeeded(
          uid,
          baseAddress.id,
          baseAddress.photoUri,
        );
        const savedAddress = omitUndefined({
          ...baseAddress,
          ...(uploadedUrl ? { photoUri: uploadedUrl } : {}),
        }) as DeliveryAddress;

        const batch = writeBatch(firestoreDb);
        if (shouldBeDefault) {
          for (const existing of curAddresses) {
            if (existing.isDefault) {
              batch.update(doc(firestoreDb, 'users', uid, 'addresses', existing.id), {
                isDefault: false,
              });
            }
          }
        }
        batch.set(
          doc(firestoreDb, 'users', uid, 'addresses', savedAddress.id),
          omitUndefined(savedAddress),
        );
        await batch.commit();

        setAddresses((prev) => {
          const base = shouldBeDefault
            ? prev.map((a) => ({ ...a, isDefault: false }))
            : prev;
          return base.some((a) => a.id === savedAddress.id)
            ? base.map((a) => (a.id === savedAddress.id ? savedAddress : a))
            : [...base, savedAddress];
        });

        showToast(
          'Address Saved',
          `${input.customLabel || input.label} • ${input.area || input.city}`,
        );
        return { ok: true, data: savedAddress };
      } catch (err) {
        const errorMsg = formatFirebaseError(
          err,
          'Could not save address. Please check your connection and retry.',
        );
        showToast('Could Not Save Address', errorMsg, 'red');
        return { ok: false, error: errorMsg };
      }
    },
    [showToast, uploadLocalPhotoIfNeeded],
  );

  const updateAddress = useCallback(
    async (
      addressId: string,
      input: Partial<Omit<DeliveryAddress, 'id' | 'userId'>>,
    ): Promise<ActionResult> => {
      const { fbUser: activeFb, currentUser: user } = stateRef.current;
      const uid = activeFb?.uid ?? user?.id;
      if (!uid) return { ok: false, error: 'Please sign in first.' };

      try {
        const uploadedUrl = input.photoUri
          ? await uploadLocalPhotoIfNeeded(uid, addressId, input.photoUri)
          : undefined;
        const mergedInput: Partial<Omit<DeliveryAddress, 'id' | 'userId'>> = {
          ...input,
          ...(uploadedUrl ? { photoUri: uploadedUrl } : {}),
        };

        const firestoreUpdate: Record<string, unknown> = {};
        const clearedKeys = new Set<string>();
        for (const [key, value] of Object.entries(mergedInput)) {
          if (value === undefined) {
            firestoreUpdate[key] = deleteField();
            clearedKeys.add(key);
          } else {
            firestoreUpdate[key] = value;
          }
        }

        await updateDoc(
          doc(firestoreDb, 'users', uid, 'addresses', addressId),
          firestoreUpdate,
        );

        setAddresses((prev) =>
          prev.map((a) => {
            if (a.id !== addressId) return a;
            const next = { ...a, ...omitUndefined(mergedInput) } as Record<
              string,
              unknown
            >;
            for (const k of clearedKeys) {
              delete next[k];
            }
            return next as unknown as DeliveryAddress;
          }),
        );

        showToast('Address Updated');
        return { ok: true };
      } catch (err) {
        const errorMsg = formatFirebaseError(
          err,
          'Could not update address. Please retry.',
        );
        showToast('Could Not Update Address', errorMsg, 'red');
        return { ok: false, error: errorMsg };
      }
    },
    [showToast, uploadLocalPhotoIfNeeded],
  );

  const deleteAddress = useCallback(
    async (addressId: string) => {
      const { fbUser: activeFb, currentUser: user, addresses: curAddresses } =
        stateRef.current;
      const uid = activeFb?.uid ?? user?.id;
      if (!uid) return;
      const previous = curAddresses;
      const remaining = curAddresses
        .filter((a) => a.id !== addressId)
        .map((a, idx, arr) =>
          !arr.some((x) => x.isDefault) && idx === 0
            ? { ...a, isDefault: true }
            : a,
        );
      setAddresses(remaining);

      try {
        const batch = writeBatch(firestoreDb);
        batch.delete(doc(firestoreDb, 'users', uid, 'addresses', addressId));
        if (remaining.length > 0 && !curAddresses.filter((a) => a.id !== addressId).some((a) => a.isDefault)) {
          batch.update(doc(firestoreDb, 'users', uid, 'addresses', remaining[0].id), {
            isDefault: true,
          });
        }
        await batch.commit();
        showToast('Address Removed', undefined, 'red');
      } catch (err) {
        setAddresses(previous);
        showToast(
          'Could Not Remove Address',
          formatFirebaseError(err, 'Please retry.'),
          'red',
        );
      }
    },
    [showToast],
  );

  const setDefaultAddress = useCallback(
    async (addressId: string) => {
      const { fbUser: activeFb, currentUser: user, addresses: curAddresses } =
        stateRef.current;
      const uid = activeFb?.uid ?? user?.id;
      if (!uid) return;
      const previous = curAddresses;
      setAddresses((prev) =>
        prev.map((a) => ({ ...a, isDefault: a.id === addressId })),
      );
      try {
        const batch = writeBatch(firestoreDb);
        for (const a of curAddresses) {
          batch.update(doc(firestoreDb, 'users', uid, 'addresses', a.id), {
            isDefault: a.id === addressId,
          });
        }
        await batch.commit();
        showToast('Default Address Updated');
      } catch (err) {
        setAddresses(previous);
        showToast(
          'Could Not Update Default',
          formatFirebaseError(err, 'Please retry.'),
          'red',
        );
      }
    },
    [showToast],
  );

  const addToCart = useCallback(
    (productId: string, variationId: string, quantity = 1): ActionResult => {
      const { currentUser: user, productMap: pMap, cartByKeyMap: cMap } =
        stateRef.current;
      const product = pMap.get(productId);
      if (!product) return { ok: false, error: 'Product not found.' };
      const variation = findVariation(product, variationId);
      if (variation.stock <= 0) {
        showToast('Out of Stock', `${product.name} is temporarily unavailable.`, 'red');
        return { ok: false, error: 'This option is currently out of stock.' };
      }

      const existing = cMap.get(`${productId}\0${variation.id}`);
      const currentQty = existing?.quantity ?? 0;
      const nextQty = Math.min(variation.stock, currentQty + quantity);

      if (currentQty >= variation.stock) {
        showToast('Stock Limit Reached', `Only ${variation.stock} units left.`, 'red');
        return { ok: false, error: `Maximum ${variation.stock} units available.` };
      }

      const cartId = existing?.id ?? `cart-${productId}-${variation.id}`;
      const nextItem: CartItem = {
        id: cartId,
        productId,
        variationId: variation.id,
        quantity: nextQty,
      };

      if (user) {
        setDoc(
          doc(firestoreDb, 'users', user.id, 'cart', cartId),
          nextItem,
        ).catch(() => {});
      } else {
        setCart((prev) => {
          const found = prev.some((c) => c.id === cartId);
          const next = found
            ? prev.map((c) => (c.id === cartId ? nextItem : c))
            : [...prev, nextItem];
          persistGuestCart(next);
          return next;
        });
      }

      showToast(
        'Added to Cart',
        `${product.name} (${variation.sizeLabel}) • Qty ${nextQty}`,
      );
      return { ok: true };
    },
    [showToast],
  );

  const updateCartQuantity = useCallback(
    (cartItemId: string, quantity: number) => {
      const { currentUser: user, cart: curCart, productMap: pMap } =
        stateRef.current;
      if (quantity <= 0) {
        if (user) {
          deleteDoc(
            doc(firestoreDb, 'users', user.id, 'cart', cartItemId),
          ).catch(() => {});
        } else {
          setCart((prev) => {
            const next = prev.filter((c) => c.id !== cartItemId);
            persistGuestCart(next);
            return next;
          });
        }
        return;
      }
      const target = curCart.find((c) => c.id === cartItemId);
      if (!target) return;
      const prod = pMap.get(target.productId);
      const variation = prod ? findVariation(prod, target.variationId) : null;
      const capped = variation ? Math.min(variation.stock, quantity) : quantity;

      if (user) {
        updateDoc(
          doc(firestoreDb, 'users', user.id, 'cart', cartItemId),
          { quantity: capped },
        ).catch(() => {});
      } else {
        setCart((prev) => {
          const next = prev.map((c) =>
            c.id === cartItemId ? { ...c, quantity: capped } : c,
          );
          persistGuestCart(next);
          return next;
        });
      }
    },
    [],
  );

  const removeFromCart = useCallback((cartItemId: string) => {
    const user = stateRef.current.currentUser;
    if (user) {
      deleteDoc(
        doc(firestoreDb, 'users', user.id, 'cart', cartItemId),
      ).catch(() => {});
    } else {
      setCart((prev) => {
        const next = prev.filter((c) => c.id !== cartItemId);
        persistGuestCart(next);
        return next;
      });
    }
  }, []);

  const clearCart = useCallback(() => {
    const { currentUser: user, cart: curCart } = stateRef.current;
    if (curCart.length === 0) return;
    if (user) {
      const batch = writeBatch(firestoreDb);
      for (const item of curCart) {
        batch.delete(doc(firestoreDb, 'users', user.id, 'cart', item.id));
      }
      batch.commit().catch(() => {});
    } else {
      setCart([]);
      persistGuestCart([]);
    }
  }, []);

  const toggleWishlist = useCallback(
    (productId: string) => {
      const { currentUser: user, productMap: pMap, wishlistSet: wSet } =
        stateRef.current;
      if (!user) {
        showToast('Sign In Required', 'Sign in to save favourite items.', 'red');
        return;
      }
      const prod = pMap.get(productId);
      const exists = wSet.has(productId);
      const ref = doc(firestoreDb, 'users', user.id, 'wishlist', productId);
      if (exists) {
        deleteDoc(ref).catch(() => {});
        if (prod) showToast('Removed from Wishlist', prod.name, 'red');
      } else {
        setDoc(ref, { productId, addedAt: new Date().toISOString() }).catch(() => {});
        if (prod) showToast('Saved to Wishlist', prod.name);
      }
    },
    [showToast],
  );

  const isWishlisted = useCallback(
    (productId: string) => wishlistSet.has(productId),
    [wishlistSet],
  );

  const moveWishlistToCart = useCallback(
    (productId: string) => {
      const { currentUser: user, productMap: pMap } = stateRef.current;
      if (!user) return;
      const prod = pMap.get(productId);
      if (!prod) return;
      const variation = findVariation(prod);
      const res = addToCart(prod.id, variation.id, 1);
      if (res.ok) {
        deleteDoc(
          doc(firestoreDb, 'users', user.id, 'wishlist', productId),
        ).catch(() => {});
      }
    },
    [addToCart],
  );

  const placeOrder = useCallback(
    async (input: {
      customerName: string;
      customerEmail: string;
      customerPhone: string;
      deliveryNotes?: string;
      deliverySpeed?: DeliverySpeed;
      addressId: string;
    }): Promise<ActionResult<Order>> => {
      const {
        currentUser: user,
        cart: curCart,
        products: curProducts,
        addresses: curAddresses,
      } = stateRef.current;
      if (!user) {
        return { ok: false, error: 'Sign in required to place an order.' };
      }
      if (curCart.length === 0) {
        return { ok: false, error: 'Your cart is empty.' };
      }
      const speed: DeliverySpeed = input.deliverySpeed ?? 'standard';
      const totals = calculateCartTotals(curCart, curProducts, speed);
      const minOrderErr = validateMinimumOrder(totals.subtotal);
      if (minOrderErr) {
        showToast('Minimum Order Required', minOrderErr, 'red');
        return { ok: false, error: minOrderErr };
      }
      const address = curAddresses.find((a) => a.id === input.addressId);
      if (!address) {
        return { ok: false, error: 'Please select a valid delivery address.' };
      }

      try {
        const fn = callFunction<
          {
            customerName: string;
            customerEmail: string;
            customerPhone: string;
            deliveryNotes?: string;
            deliverySpeed: DeliverySpeed;
            address: DeliveryAddress;
            items: Array<{
              productId: string;
              variationId: string;
              quantity: number;
            }>;
          },
          { order: Record<string, unknown>; notification: Record<string, unknown> }
        >('placeOrder');

        const res = await fn({
          customerName: input.customerName,
          customerEmail: input.customerEmail,
          customerPhone: input.customerPhone,
          deliveryNotes: input.deliveryNotes,
          deliverySpeed: speed,
          address,
          items: curCart.map((c) => ({
            productId: c.productId,
            variationId: c.variationId,
            quantity: c.quantity,
          })),
        });

        const order = normalizeOrderRecord(res.data.order, String(res.data.order.id));
        recentPlacedOrderIdRef.current = order.id;
        setTimeout(() => {
          if (recentPlacedOrderIdRef.current === order.id) {
            recentPlacedOrderIdRef.current = null;
          }
        }, 8000);
        showToast(`Order ${order.orderNumber} Confirmed`, 'Cash on Delivery confirmed.');
        return { ok: true, data: order };
      } catch (err) {
        const errorMsg = formatFirebaseError(err, 'Could not place order.');
        showToast('Order Failed', errorMsg, 'red');
        return { ok: false, error: errorMsg };
      }
    },
    [showToast],
  );

  const cancelOrder = useCallback(
    async (orderId: string): Promise<ActionResult> => {
      if (!currentUser) return { ok: false, error: 'Not signed in.' };
      try {
        const fn = callFunction<
          { orderId: string },
          { ok: boolean; cancellationStatus?: string }
        >('cancelOrder');
        await fn({ orderId });
        const iso = new Date().toISOString();
        setOrders((prev) =>
          prev.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  cancellationRequested: true,
                  cancellationRequestedAt: iso,
                  cancellationStatus: 'in_review',
                  timeline: o.timeline.some(
                    (ev) => ev.title === 'Cancellation in Review',
                  )
                    ? o.timeline
                    : [
                        ...o.timeline,
                        {
                          status: o.status,
                          title: 'Cancellation in Review',
                          description:
                            'Customer requested order cancellation. Awaiting Anosh admin approval.',
                          timestamp: iso,
                        },
                      ],
                }
              : o,
          ),
        );
        showToast(
          'Cancellation in Review',
          'Your request was sent to Anosh admin.',
          'blue',
        );
        return { ok: true };
      } catch (err) {
        const msg = formatFirebaseError(err, 'Could not submit cancellation request.');
        showToast('Cancellation Failed', msg, 'red');
        return {
          ok: false,
          error: msg,
        };
      }
    },
    [currentUser, showToast],
  );

  const reorder = useCallback(
    (orderId: string): ActionResult => {
      const { orders: curOrders, productMap: pMap } = stateRef.current;
      const order = curOrders.find((o) => o.id === orderId);
      if (!order) return { ok: false, error: 'Order not found.' };

      let addedAny = false;
      for (const item of order.items) {
        const prod = pMap.get(item.productId);
        if (!prod) continue;
        const variation = findVariation(prod, item.variationId);
        if (variation.stock > 0) {
          const qtyToAdd = Math.min(item.quantity, variation.stock);
          const res = addToCart(prod.id, variation.id, qtyToAdd);
          if (res.ok) addedAny = true;
        }
      }

      if (!addedAny) {
        return { ok: false, error: 'Items from this order are currently out of stock.' };
      }
      showToast('Items Added to Cart', `Reordered from ${order.orderNumber}`);
      return { ok: true };
    },
    [addToCart, showToast],
  );

  const markNotificationRead = useCallback((notificationId: string) => {
    const user = stateRef.current.currentUser;
    if (!user) return;
    updateDoc(
      doc(
        firestoreDb,
        'users',
        user.id,
        'notifications',
        notificationId,
      ),
      { read: true },
    ).catch(() => {});
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    const { currentUser: user, notifications: curNotifications } =
      stateRef.current;
    if (!user || curNotifications.length === 0) return;
    const batch = writeBatch(firestoreDb);
    let hasUnread = false;
    for (const n of curNotifications) {
      if (!n.read) {
        hasUnread = true;
        batch.update(
          doc(firestoreDb, 'users', user.id, 'notifications', n.id),
          { read: true },
        );
      }
    }
    if (hasUnread) {
      batch.commit().catch(() => {});
    }
  }, []);

  const deleteNotification = useCallback((notificationId: string) => {
    const user = stateRef.current.currentUser;
    if (!user) return;
    deleteDoc(
      doc(
        firestoreDb,
        'users',
        user.id,
        'notifications',
        notificationId,
      ),
    ).catch(() => {});
  }, []);

  const clearReadNotifications = useCallback(() => {
    const { currentUser: user, notifications: curNotifications } =
      stateRef.current;
    if (!user || curNotifications.length === 0) return;
    const readItems = curNotifications.filter((n) => n.read);
    if (readItems.length === 0) return;
    const batch = writeBatch(firestoreDb);
    for (const n of readItems) {
      batch.delete(
        doc(firestoreDb, 'users', user.id, 'notifications', n.id),
      );
    }
    batch.commit().catch(() => {});
  }, []);

  const addRecentSearch = useCallback((queryText: string) => {
    const clean = queryText.trim();
    if (!clean) return;
    setRecentSearches((prev) =>
      [clean, ...prev.filter((q) => q.toLowerCase() !== clean.toLowerCase())].slice(
        0,
        6,
      ),
    );
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
  }, []);

  const defaultAddress = useMemo(
    () => addresses.find((a) => a.isDefault) ?? addresses[0] ?? null,
    [addresses],
  );

  const isFirstOrderEligible = useMemo(
    () =>
      Boolean(currentUser) &&
      ordersHydrated &&
      isFirstOrderDiscountEligible(orders),
    [currentUser, ordersHydrated, orders],
  );

  const cartTotals = useMemo(
    () => calculateCartTotals(cart, products, 'standard', isFirstOrderEligible),
    [cart, isFirstOrderEligible, products],
  );

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const cartWishlistValue = useMemo<CartWishlistContextValue>(
    () => ({
      cartByKeyMap,
      wishlistSet,
      addToCart,
      updateCartQuantity,
      toggleWishlist,
    }),
    [cartByKeyMap, wishlistSet, addToCart, updateCartQuantity, toggleWishlist],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      isHydrated,
      currentUser,
      categories,
      brands,
      storeContact,
      waterVolumeCategories,
      products,
      promoBanners,
      launchBanners,
      addresses,
      defaultAddress,
      cart,
      cartTotals,
      isFirstOrderEligible,
      wishlist,
      orders,
      notifications,
      unreadNotificationCount,
      recentSearches,
      dismissToast,
      showToast,
      addRecentSearch,
      clearRecentSearches,
      login,
      loginDemoUser,
      register,
      requestPasswordReset,
      requestPasswordResetOtp,
      verifyPasswordResetOtp,
      confirmPasswordResetWithOtp,
      submitAccountRecoveryRequest,
      logout,
      updateProfile,
      changePassword,
      deleteAccount,
      openPrivacyPolicy,
      addAddress,
      updateAddress,
      deleteAddress,
      setDefaultAddress,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      toggleWishlist,
      isWishlisted,
      moveWishlistToCart,
      placeOrder,
      cancelOrder,
      reorder,
      markNotificationRead,
      markAllNotificationsRead,
      deleteNotification,
      clearReadNotifications,
      refreshData,
    }),
    [
      isHydrated,
      currentUser,
      categories,
      brands,
      storeContact,
      waterVolumeCategories,
      products,
      promoBanners,
      launchBanners,
      addresses,
      defaultAddress,
      cart,
      cartTotals,
      isFirstOrderEligible,
      wishlist,
      orders,
      notifications,
      unreadNotificationCount,
      recentSearches,
      dismissToast,
      showToast,
      addRecentSearch,
      clearRecentSearches,
      login,
      loginDemoUser,
      register,
      requestPasswordReset,
      requestPasswordResetOtp,
      verifyPasswordResetOtp,
      confirmPasswordResetWithOtp,
      submitAccountRecoveryRequest,
      logout,
      updateProfile,
      changePassword,
      deleteAccount,
      openPrivacyPolicy,
      addAddress,
      updateAddress,
      deleteAddress,
      setDefaultAddress,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      toggleWishlist,
      isWishlisted,
      moveWishlistToCart,
      placeOrder,
      cancelOrder,
      reorder,
      markNotificationRead,
      markAllNotificationsRead,
      deleteNotification,
      clearReadNotifications,
      refreshData,
    ],
  );

  return (
    <CartWishlistContext.Provider value={cartWishlistValue}>
      <AppContext.Provider value={value}>{children}</AppContext.Provider>
    </CartWishlistContext.Provider>
  );
});

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback(
    (title: string, body?: string, tone: 'blue' | 'red' = 'blue') => {
      setToast({
        id: `toast-${Date.now()}-${Math.random()}`,
        title,
        body,
        tone,
      });
    },
    [],
  );

  const dismissToast = useCallback(() => setToast(null), []);

  const toastState = useMemo<ToastContextValue>(
    () => ({ toast, dismissToast }),
    [toast, dismissToast],
  );

  return (
    <ToastContext.Provider value={toastState}>
      <AppStateProvider showToast={showToast} dismissToast={dismissToast}>
        {children}
      </AppStateProvider>
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within AppProvider');
  }
  return ctx;
}

export function useCartWishlistLookup(): CartWishlistContextValue {
  const ctx = useContext(CartWishlistContext);
  if (!ctx) {
    throw new Error('useCartWishlistLookup must be used within AppProvider');
  }
  return ctx;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
