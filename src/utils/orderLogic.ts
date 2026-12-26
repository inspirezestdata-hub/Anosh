import {
  CartItem,
  DeliveryAddress,
  DeliverySpeed,
  NotificationType,
  Order,
  OrderItemSnapshot,
  OrderNotification,
  OrderStatus,
  Product,
  ProductCategory,
  ProductSubCategory,
  ProductVariation,
  StoreBrandMeta,
  WaterVolumeCategory,
} from '../types';
import {
  FAST_DELIVERY_FEE,
  FIRST_ORDER_DISCOUNT,
  formatCurrency,
  FREE_DELIVERY_THRESHOLD,
  MIN_ORDER_AMOUNT,
  STANDARD_DELIVERY_FEE,
} from './validation';

export interface CartTotals {
  itemCount: number;
  subtotal: number;
  savings: number;
  firstOrderDiscount: number;
  deliverySpeed: DeliverySpeed;
  expressFee: number;
  deliveryFee: number;
  amountForFreeDelivery: number;
  freeDeliveryProgress: number;
  total: number;
}

export function findVariation(
  product: Product,
  variationId?: string,
  preferredBrand?: string,
): ProductVariation {
  const targetBrand = preferredBrand?.trim().toLowerCase();
  return (
    (variationId
      ? product.variations.find((v) => v.id === variationId)
      : undefined) ??
    (targetBrand
      ? product.variations.find(
          (v) => v.brand.trim().toLowerCase() === targetBrand,
        )
      : undefined) ??
    product.variations.find((v) => v.id === product.defaultVariationId) ??
    product.variations[0]
  );
}

export function getStockMeta(stock: number): {
  status: 'in_stock' | 'low_stock' | 'out_of_stock';
  label: string;
} {
  if (stock <= 0) {
    return { status: 'out_of_stock', label: 'Out of Stock' };
  }
  if (stock <= 5) {
    return { status: 'low_stock', label: `Low Stock (${stock} left)` };
  }
  return { status: 'in_stock', label: `In Stock (${stock} available)` };
}

export function validateMinimumOrder(
  subtotal: number,
  minimumOrderAmount = MIN_ORDER_AMOUNT,
): string | null {
  if (subtotal < minimumOrderAmount) {
    const remaining = Number(
      Math.max(0, minimumOrderAmount - subtotal).toFixed(3),
    );
    return `Minimum order value is ${formatCurrency(minimumOrderAmount)}. Add ${formatCurrency(remaining)} more to complete your purchase.`;
  }
  return null;
}

export function isFirstOrderDiscountEligible(
  orders: ReadonlyArray<Pick<Order, 'status'>>,
): boolean {
  return !orders.some(
    (o) => o.status !== 'cancelled' && o.status !== 'rejected',
  );
}

export function calculateCartTotals(
  cart: CartItem[],
  products: Product[],
  deliverySpeed: DeliverySpeed = 'standard',
  isFirstOrderEligible = false,
): CartTotals {
  let itemCount = 0;
  let subtotal = 0;
  let savings = 0;

  const productById = new Map<string, Product>();
  for (const prod of products) {
    productById.set(prod.id, prod);
  }

  for (const item of cart) {
    const product = productById.get(item.productId);
    if (!product) {
      continue;
    }
    const variation = findVariation(product, item.variationId);
    itemCount += item.quantity;
    subtotal += variation.price * item.quantity;
    if (variation.originalPrice && variation.originalPrice > variation.price) {
      savings += (variation.originalPrice - variation.price) * item.quantity;
    }
  }

  subtotal = Number(subtotal.toFixed(3));
  savings = Number(savings.toFixed(3));
  const firstOrderDiscount =
    subtotal > 0 && isFirstOrderEligible
      ? Number(Math.min(subtotal, FIRST_ORDER_DISCOUNT).toFixed(3))
      : 0;

  const baseDeliveryFee =
    subtotal === 0 || subtotal >= FREE_DELIVERY_THRESHOLD
      ? 0
      : STANDARD_DELIVERY_FEE;
  const expressFee =
    subtotal > 0 && deliverySpeed === 'fast' ? FAST_DELIVERY_FEE : 0;
  const deliveryFee = Number((baseDeliveryFee + expressFee).toFixed(3));

  const amountForFreeDelivery = Math.max(
    0,
    Number((FREE_DELIVERY_THRESHOLD - subtotal).toFixed(3)),
  );
  const freeDeliveryProgress = Math.min(
    1,
    subtotal / FREE_DELIVERY_THRESHOLD,
  );
  const total = Math.max(
    0,
    Number((subtotal - firstOrderDiscount + deliveryFee).toFixed(3)),
  );

  return {
    itemCount,
    subtotal,
    savings,
    firstOrderDiscount,
    deliverySpeed,
    expressFee,
    deliveryFee,
    amountForFreeDelivery,
    freeDeliveryProgress,
    total,
  };
}

export type ProductSortOption =
  | 'popular'
  | 'price_low'
  | 'price_high'
  | 'rating'
  | 'newest';

export interface ProductFilterParams {
  category?: ProductCategory | 'all';
  subCategory?: ProductSubCategory;
  query?: string;
  brand?: string | 'all';
  volumeCategory?: WaterVolumeCategory | null;
  inStockOnly?: boolean;
  sortBy?: ProductSortOption;
}

/**
 * Normalizes a bottle/container volume string (e.g. "1 Litre" -> "1l", "300 ml" -> "300ml").
 */
export function normalizeVolumeToken(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/litres?|liters?/g, 'l')
    .replace(/millilitres?|milliliters?/g, 'ml')
    .replace(/gallons?|gal/g, 'gal')
    .replace(/\s+/g, '');
  if (!cleaned) return '';
  if (cleaned === '1000ml') return '1l';
  if (cleaned === '1500ml') return '1.5l';
  if (cleaned === '2000ml') return '2l';
  if (cleaned === '5000ml') return '5l';
  return cleaned;
}

/**
 * Extracts normalized size tokens from variation labels (e.g. "2 x 20L" -> ["20l"]).
 */
export function extractVolumeTokens(raw: string): string[] {
  const lower = raw
    .trim()
    .toLowerCase()
    .replace(/litres?|liters?/g, 'l')
    .replace(/millilitres?|milliliters?/g, 'ml')
    .replace(/gallons?/g, 'gal');
  const matches = lower.match(/\d+(?:\.\d+)?\s*(?:ml|l|gal)/g) ?? [];
  const tokens = matches
    .map((m) => normalizeVolumeToken(m))
    .filter(Boolean);
  if (tokens.length > 0) return tokens;
  const fallback = normalizeVolumeToken(raw);
  return fallback ? [fallback] : [];
}

/**
 * Returns true if the product matches a configured Water volume category (optionally scoped to a brand).
 */
export function productMatchesWaterVolume(
  product: Product,
  volumeCat: WaterVolumeCategory,
  brand?: string | 'all',
): boolean {
  const targetBrand =
    brand && brand !== 'all' ? brand.trim().toLowerCase() : undefined;
  if (product.subCategory === volumeCat.id) {
    if (!targetBrand) return true;
    return product.variations.some(
      (v) => v.brand.trim().toLowerCase() === targetBrand,
    );
  }
  const targetTokens = extractVolumeTokens(
    volumeCat.volumeMatch || volumeCat.labelEn,
  );
  if (targetTokens.length === 0) return false;
  return product.variations.some((v) => {
    if (targetBrand && v.brand.trim().toLowerCase() !== targetBrand) {
      return false;
    }
    const varTokens = [
      ...extractVolumeTokens(v.volume),
      ...extractVolumeTokens(v.sizeLabel),
    ];
    return targetTokens.some((t) => varTokens.includes(t));
  });
}

const CATEGORY_SEARCH_TERMS: Record<ProductCategory, string> = {
  water: 'drinking water packaged dispenser gallon 20l 5l',
  sparkling_water: 'sparkling water carbonated fizz bubbles seltzer',
  still_water: 'still water mineral spring alkaline bottles',
  soft_drinks: 'soft drinks soda cola citrus fizz mixer beverage',
  juices: 'juices pressed fruit orange mango pomegranate nectar citrus',
  cakes_bakes: 'cakes bakes bakery croissant pastry muffin cookies',
  tissue: 'tissue facial tissues kitchen rolls paper towel',
  baby_care: 'baby care diapers pants snuggy newborn small medium large xlarge',
  offers: 'anosh offers bundle combo deal discount value pack',
};

export function filterAndSortProducts(
  products: Product[],
  params: ProductFilterParams,
): Product[] {
  const query = (params.query ?? '').trim().toLowerCase();

  const filtered = products.filter((product) => {
    if (params.category && params.category !== 'all' && product.category !== params.category) {
      return false;
    }
    if (
      params.subCategory &&
      params.subCategory !== 'all' &&
      product.subCategory !== params.subCategory
    ) {
      return false;
    }
    if (params.brand && params.brand !== 'all') {
      const targetBrand = params.brand.trim().toLowerCase();
      const hasBrand = product.variations.some(
        (v) => v.brand.trim().toLowerCase() === targetBrand,
      );
      if (!hasBrand) {
        return false;
      }
    }
    if (params.volumeCategory) {
      if (
        !productMatchesWaterVolume(product, params.volumeCategory, params.brand)
      ) {
        return false;
      }
    }
    if (params.inStockOnly) {
      const hasStock = product.variations.some((v) => v.stock > 0);
      if (!hasStock) {
        return false;
      }
    }
    if (query) {
      const haystack = [
        product.name,
        product.nameAr ?? '',
        product.tagline,
        product.description,
        CATEGORY_SEARCH_TERMS[product.category],
        ...product.variations.map((v) => `${v.brand} ${v.volume} ${v.sizeLabel}`),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }
    return true;
  });

  const sortBy = params.sortBy ?? 'popular';
  if (sortBy === 'price_low' || sortBy === 'price_high') {
    const decorated = filtered.map((product) => ({
      product,
      price: findVariation(product).price,
    }));
    decorated.sort((a, b) =>
      sortBy === 'price_low' ? a.price - b.price : b.price - a.price,
    );
    return decorated.map((entry) => entry.product);
  }

  return [...filtered].sort((a, b) => {
    switch (sortBy) {
      case 'rating':
        return b.rating - a.rating;
      case 'newest':
        return (b.isNewArrival ? 1 : 0) - (a.isNewArrival ? 1 : 0);
      case 'popular':
      default:
        return (b.isBestSeller ? 1 : 0) - (a.isBestSeller ? 1 : 0) || b.rating - a.rating;
    }
  });
}

export const ORDER_STEPS: {
  status: Exclude<OrderStatus, 'rejected' | 'cancelled'>;
  title: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    status: 'accepted',
    title: 'Confirmed',
    shortLabel: 'Confirmed',
    description: 'Your Cash on Delivery order has been confirmed for dispatch.',
  },
  {
    status: 'processing',
    title: 'Processing',
    shortLabel: 'Processing',
    description: 'Sealed water jars and chilled bottles are being packed for delivery.',
  },
  {
    status: 'on_the_way',
    title: 'On the Way',
    shortLabel: 'On the Way',
    description: 'Your delivery courier is on the way to your doorstep.',
  },
  {
    status: 'delivered',
    title: 'Delivered',
    shortLabel: 'Delivered',
    description: 'Order delivered and Cash on Delivery settled. Stay hydrated!',
  },
];

export function isActiveOrderStatus(status: OrderStatus): boolean {
  return (
    status === 'pending' ||
    status === 'accepted' ||
    status === 'processing' ||
    status === 'on_the_way'
  );
}

/**
 * Customers may submit a cancellation request from placement (`pending`) and confirmation (`accepted`)
 * through warehouse `processing`, until the order goes `on_the_way` or already has a pending request.
 */
export function canCustomerCancelOrder(
  status: OrderStatus,
  cancellationRequested?: boolean,
): boolean {
  if (cancellationRequested) return false;
  return (
    status === 'pending' ||
    status === 'accepted' ||
    status === 'processing'
  );
}

export function isCancellationInReview(order: {
  status: OrderStatus;
  cancellationRequested?: boolean;
}): boolean {
  return (
    Boolean(order.cancellationRequested) &&
    order.status !== 'cancelled' &&
    order.status !== 'rejected' &&
    order.status !== 'delivered'
  );
}

export function normalizeOrderStatus(raw: string): OrderStatus {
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

export function getNextOrderStatus(
  current: OrderStatus,
): Exclude<OrderStatus, 'rejected' | 'cancelled'> | null {
  const index = ORDER_STEPS.findIndex((s) => s.status === current);
  if (index === -1 || index >= ORDER_STEPS.length - 1) {
    return null;
  }
  return ORDER_STEPS[index + 1].status;
}

export function getOrderStatusLabel(status: OrderStatus): string {
  switch (status) {
    case 'pending':
    case 'accepted':
      return 'Confirmed';
    case 'rejected':
      return 'Rejected';
    case 'processing':
      return 'Processing';
    case 'on_the_way':
      return 'On the Way';
    case 'delivered':
      return 'Delivered';
    case 'cancelled':
      return 'Cancelled';
  }
}

export function buildOrderRecord(input: {
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryNotes?: string;
  deliverySpeed?: DeliverySpeed;
  address: DeliveryAddress;
  cart: CartItem[];
  products: Product[];
  existingOrderCount: number;
  isFirstOrderEligible?: boolean;
}): { order: Order; notification: OrderNotification } {
  const now = new Date();
  const iso = now.toISOString();
  const orderSeq = 1041 + input.existingOrderCount;
  const orderNumber = `AN-${now.getFullYear()}-${orderSeq}`;
  const orderId = `ord-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

  const productById = new Map<string, Product>();
  for (const prod of input.products) {
    productById.set(prod.id, prod);
  }

  const items: OrderItemSnapshot[] = [];
  for (const cartItem of input.cart) {
    const product = productById.get(cartItem.productId);
    if (!product) {
      continue;
    }
    const variation = findVariation(product, cartItem.variationId);
    items.push({
      productId: product.id,
      productName: product.name,
      imageKey: product.imageKey,
      variationId: variation.id,
      brand: variation.brand,
      volume: variation.volume,
      sizeLabel: variation.sizeLabel,
      unitPrice: variation.price,
      quantity: cartItem.quantity,
    });
  }

  const speed: DeliverySpeed = input.deliverySpeed ?? 'standard';
  const totals = calculateCartTotals(
    input.cart,
    input.products,
    speed,
    Boolean(input.isFirstOrderEligible),
  );
  const etaLabel =
    speed === 'fast' ? 'Fast Delivery (Within 4 hours)' : 'Within 12 hours';

  const order: Order = {
    id: orderId,
    orderNumber,
    userId: input.userId,
    customerName: input.customerName.trim(),
    customerEmail: input.customerEmail.trim(),
    customerPhone: input.customerPhone.trim(),
    deliveryNotes: input.deliveryNotes?.trim() || undefined,
    deliverySpeed: speed,
    address: input.address,
    items,
    paymentMethod: 'cash_on_delivery',
    subtotal: totals.subtotal,
    deliveryFee: totals.deliveryFee,
    discount: Number(totals.savings.toFixed(3)),
    firstOrderDiscount: totals.firstOrderDiscount,
    total: totals.total,
    status: 'accepted',
    estimatedDelivery: etaLabel,
    courierName: 'Anosh Dispatch',
    courierPhone: '+973 3925 5091',
    createdAt: iso,
    timeline: [
      {
        status: 'accepted',
        title: ORDER_STEPS[0].title,
        description: ORDER_STEPS[0].description,
        timestamp: iso,
      },
    ],
  };

  const notification: OrderNotification = {
    id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    userId: input.userId,
    orderId: order.id,
    orderNumber: order.orderNumber,
    type: 'order',
    title: `Order ${order.orderNumber} Confirmed`,
    message: `Your Cash on Delivery order (${items.length} item${items.length === 1 ? '' : 's'}) totaling ${formatCurrency(totals.total)} is confirmed.`,
    status: 'accepted',
    createdAt: iso,
    read: false,
  };

  return { order, notification };
}

export type NotificationNavigationTarget =
  | { kind: 'order'; orderId: string }
  | { kind: 'support' }
  | { kind: 'category'; categoryId: ProductCategory }
  | { kind: 'inbox' };

/**
 * Resolves the safe screen destination when a customer taps an in-app or OS notification.
 */
export function resolveNotificationTarget(input: {
  orderId?: string | null;
  orderNumber?: string | null;
  type?: NotificationType | string | null;
  categoryId?: ProductCategory | string | null;
}): NotificationNavigationTarget {
  const cleanOrderId = String(input.orderId ?? '').trim();
  if (cleanOrderId) {
    return { kind: 'order', orderId: cleanOrderId };
  }

  const cleanType = String(input.type ?? '').trim().toLowerCase();
  const cleanOrderNum = String(input.orderNumber ?? '').trim().toUpperCase();
  if (cleanType === 'support' || cleanOrderNum === 'SUPPORT') {
    return { kind: 'support' };
  }

  const cleanCategory = String(input.categoryId ?? '').trim();
  if (cleanCategory) {
    return { kind: 'category', categoryId: cleanCategory as ProductCategory };
  }

  return { kind: 'inbox' };
}

/**
 * Normalizes persisted Firestore brand entries from settings/brands.
 */
export function sanitizeStoreBrandList(rawItems: unknown[]): StoreBrandMeta[] {
  const list: StoreBrandMeta[] = [];
  rawItems.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const raw = entry as Record<string, unknown>;
    const enName = String(raw.enName ?? '').trim();
    if (!enName) return;
    const id = String(raw.id ?? enName).trim() || enName;
    const category = (String(raw.category ?? 'water').trim() ||
      'water') as ProductCategory;
    const arName = String(raw.arName ?? enName).trim() || enName;
    const subtitleEn =
      String(raw.subtitleEn ?? '').trim() ||
      (category === 'water'
        ? 'Pure Bottled Water'
        : category === 'soft_drinks'
          ? 'Cold Beverages'
          : 'Featured Brand');
    const subtitleAr =
      String(raw.subtitleAr ?? '').trim() ||
      (category === 'water'
        ? 'مياه شرب نقية'
        : category === 'soft_drinks'
          ? 'مشروبات باردة'
          : 'علامة مميزة');
    const accentColor = String(raw.accentColor ?? '#0284C7').trim() || '#0284C7';
    const imageUrl =
      typeof raw.imageUrl === 'string' && raw.imageUrl.trim()
        ? raw.imageUrl.trim()
        : undefined;
    list.push({
      id,
      category,
      enName,
      arName,
      subtitleEn,
      subtitleAr,
      accentColor,
      imageUrl,
      active: raw.active !== false,
      sortOrder: typeof raw.sortOrder === 'number' ? raw.sortOrder : idx + 1,
    });
  });
  return list.sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
}

/**
 * Resolves the ordered brand selection grid strictly for `water` and `soft_drinks`.
 * All other categories browse products directly without a brand selection screen.
 */
export function getBrandsForCategory(
  category: ProductCategory | 'all',
  storeBrands: readonly StoreBrandMeta[],
  products: readonly Product[],
): StoreBrandMeta[] | undefined {
  if (category !== 'water' && category !== 'soft_drinks') return undefined;

  const configured = storeBrands
    .filter((b) => b.category === category)
    .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));

  const activeConfigured = configured.filter((b) => b.active !== false);
  const known = new Set<string>();
  configured.forEach((b) => {
    known.add(b.id.trim().toLowerCase());
    known.add(b.enName.trim().toLowerCase());
  });

  const discovered: StoreBrandMeta[] = [];
  if (activeConfigured.length > 0) {
    products
      .filter((p) => p.category === category)
      .forEach((p) =>
        p.variations.forEach((v) => {
          const bName = v.brand.trim();
          if (bName && !known.has(bName.toLowerCase())) {
            known.add(bName.toLowerCase());
            discovered.push({
              id: bName,
              category,
              enName: bName,
              arName: bName,
              subtitleEn:
                category === 'water'
                  ? 'Pure Bottled Water'
                  : category === 'soft_drinks'
                    ? 'Cold Beverages'
                    : 'Featured Brand',
              subtitleAr:
                category === 'water'
                  ? 'مياه شرب نقية'
                  : category === 'soft_drinks'
                    ? 'مشروبات باردة'
                    : 'علامة مميزة',
              accentColor: '#0284C7',
              active: true,
              sortOrder: activeConfigured.length + discovered.length + 1,
            });
          }
        }),
      );
  }

  const combined = [...activeConfigured, ...discovered];
  return combined.length > 0 ? combined : undefined;
}

export interface SeededLocalizedProductCopy {
  name: string;
  tagline: string;
  description: string;
  badgeText?: string;
}

/**
 * Resolves customer-facing product copy for the active language, prioritizing
 * admin-entered `product.nameAr` over static seed fallbacks in Arabic mode.
 */
export function resolveLocalizedProductCopy(
  language: 'en' | 'ar',
  product: Product,
  seededAr?: SeededLocalizedProductCopy,
): {
  name: string;
  tagline: string;
  description: string;
  badgeText?: string;
} {
  if (language !== 'ar') {
    return {
      name: product.name,
      tagline: product.tagline,
      description: product.description,
      badgeText: product.badgeText,
    };
  }
  const customNameAr = product.nameAr?.trim();
  return {
    name: customNameAr || seededAr?.name || product.name,
    tagline: seededAr?.tagline ?? product.tagline,
    description: seededAr?.description ?? product.description,
    badgeText: seededAr?.badgeText ?? product.badgeText,
  };
}

export const DEFAULT_DISPATCH_COURIER_NAME = 'Anosh Dispatch';

export function hasAssignedDeliveryPartner(
  order: Pick<Order, 'assignedPartnerId' | 'courierName'>,
): boolean {
  const cleanName = String(order.courierName ?? '').trim();
  return Boolean(
    order.assignedPartnerId?.trim() ||
      (cleanName.length > 0 && cleanName !== DEFAULT_DISPATCH_COURIER_NAME),
  );
}

export const BAHRAIN_COUNTRY = 'Kingdom of Bahrain';
export const BAHRAIN_COUNTRY_AR = 'مملكة البحرين';

export const BAHRAIN_POPULAR_AREAS = [
  'East Riffa',
  'Riffa',
  'Manama',
  'Juffair',
  'Seef',
  'Muharraq',
  'Isa Town',
  'Hamad Town',
  'Saar',
  'Budaiya',
  'Sanad',
  'Sitra',
] as const;

export function formatFlatNoLine(raw?: string): string {
  const clean = String(raw ?? '').trim();
  if (!clean) return '';
  if (/^(flat|apt|apartment|suite|unit|office|room|شقة)\b/i.test(clean)) {
    return clean;
  }
  return `Flat no: ${clean}`;
}

export function formatHouseBuildingLine(raw?: string): string {
  const clean = String(raw ?? '').trim();
  if (!clean) return '';
  if (
    /^(house|bldg|building|villa|tower|block|house\s*\/\s*building|منزل|بيت|مبنى|فيلا)\b/i.test(
      clean,
    )
  ) {
    return clean;
  }
  if (/^\d+[a-zA-Z]?$/.test(clean)) {
    return `House / Building: ${clean}`;
  }
  return clean;
}

export function formatRoadStreetLine(raw?: string): string {
  const clean = String(raw ?? '').trim();
  if (!clean) return '';
  if (
    /^(road|rd|street|st|ave|avenue|highway|way|lane|road\s*\/\s*street|طريق|شارع)\b/i.test(
      clean,
    )
  ) {
    return clean;
  }
  if (/^\d+[a-zA-Z]?$/.test(clean)) {
    return `Road / Street: ${clean}`;
  }
  return clean;
}

export type BahrainAddressInput = Partial<
  Pick<
    DeliveryAddress,
    | 'flatNo'
    | 'houseBuilding'
    | 'roadStreet'
    | 'area'
    | 'country'
    | 'street'
    | 'city'
    | 'houseNumber'
    | 'buildingStreet'
  >
>;

/**
 * Formats any saved or draft address into the standard Bahrain multi-line format:
 * Flat no -> House / Building -> Road / Street -> Area -> Kingdom of Bahrain.
 * Supports legacy records cleanly as fallback.
 */
export function formatBahrainAddressLines(
  addr: BahrainAddressInput | null | undefined,
  language: 'en' | 'ar' = 'en',
): string[] {
  if (!addr) return [];

  const flatLine = formatFlatNoLine(addr.flatNo);
  const houseLine = formatHouseBuildingLine(addr.houseBuilding);
  const roadLine = formatRoadStreetLine(addr.roadStreet);
  const areaLine = String(addr.area ?? addr.city ?? '').trim();
  const rawCountry = String(addr.country ?? '').trim();
  const countryLine =
    language === 'ar'
      ? !rawCountry || rawCountry.toLowerCase() === 'kingdom of bahrain'
        ? BAHRAIN_COUNTRY_AR
        : rawCountry
      : rawCountry || BAHRAIN_COUNTRY;

  const hasStructuredBahrainFields = Boolean(
    flatLine || houseLine || roadLine || String(addr.area ?? '').trim(),
  );

  if (hasStructuredBahrainFields) {
    return [
      flatLine,
      houseLine || formatHouseBuildingLine(addr.houseNumber),
      roadLine || formatRoadStreetLine(addr.buildingStreet),
      areaLine,
      countryLine,
    ].filter(Boolean);
  }

  // Fallback for legacy addresses stored before the structured Bahrain format
  const legacyStreet = String(addr.street ?? '').trim();
  const legacyCity = String(addr.city ?? '').trim();
  return [
    legacyStreet,
    legacyCity && legacyCity.toLowerCase() !== legacyStreet.toLowerCase()
      ? legacyCity
      : '',
    countryLine,
  ].filter(Boolean);
}

export function formatBahrainAddressInline(
  addr: BahrainAddressInput | null | undefined,
  language: 'en' | 'ar' = 'en',
): string {
  return formatBahrainAddressLines(addr, language).join(', ');
}

export function getAddressAreaLabel(
  addr: BahrainAddressInput | null | undefined,
): string {
  if (!addr) return '';
  return String(addr.area ?? addr.city ?? '').trim();
}
