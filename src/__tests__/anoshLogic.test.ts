import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEMO_ADDRESSES,
  DEMO_USER,
  INITIAL_PRODUCTS,
  LAUNCH_BANNERS,
  PROMO_BANNERS,
  SOFT_DRINK_BRANDS,
  WATER_BRANDS,
} from '../data/catalog';
import { AR_STRINGS, EN_STRINGS } from '../i18n/translations';
import {
  BANNER_AR_MAP,
  CATEGORY_LABELS_AR,
  PRODUCT_AR_MAP,
} from '../i18n/catalogTranslations';
import {
  buildOrderRecord,
  calculateCartTotals,
  canCustomerCancelOrder,
  filterAndSortProducts,
  findVariation,
  formatBahrainAddressInline,
  formatBahrainAddressLines,
  getAddressAreaLabel,
  getBrandsForCategory,
  getNextOrderStatus,
  getOrderStatusLabel,
  getStockMeta,
  hasAssignedDeliveryPartner,
  isActiveOrderStatus,
  isCancellationInReview,
  isFirstOrderDiscountEligible,
  normalizeOrderStatus,
  normalizeVolumeToken,
  productMatchesWaterVolume,
  resolveLocalizedProductCopy,
  resolveNotificationTarget,
  sanitizeStoreBrandList,
  validateMinimumOrder,
} from '../utils/orderLogic';
import {
  FAST_DELIVERY_FEE,
  formatCurrency,
  formatStoreTelUrl,
  formatStoreWhatsAppDigits,
  FREE_DELIVERY_THRESHOLD,
  hashPasswordSync,
  MIN_ORDER_AMOUNT,
  normalizePhoneDigits,
  omitUndefined,
  PRIVACY_POLICY_URL,
  STANDARD_DELIVERY_FEE,
  validateEmail,
  validatePassword,
  validatePhone,
} from '../utils/validation';

test('validation helpers enforce valid email, phone, password and deterministic hashes', () => {
  assert.equal(validateEmail(''), 'Email address is required.');
  assert.notEqual(validateEmail('bad-email'), null);
  assert.equal(validateEmail('alex@anosh.app'), null);

  assert.notEqual(validatePhone('123'), null);
  assert.equal(validatePhone('+1 555 234 8890'), null);

  assert.notEqual(validatePassword('123'), null);
  assert.equal(validatePassword('Anosh123'), null);

  assert.equal(hashPasswordSync('Anosh123'), hashPasswordSync('Anosh123'));
  assert.notEqual(hashPasswordSync('Anosh123'), hashPasswordSync('Other123'));
  assert.equal(formatCurrency(4.5), 'BD 4.500');
  assert.equal(formatCurrency(0.625), 'BD 0.625');
  assert.equal(MIN_ORDER_AMOUNT, 7);
});

test('catalog covers all 8 store categories, variations, and promo banners', () => {
  const expectedCategories = [
    'water',
    'sparkling_water',
    'still_water',
    'soft_drinks',
    'juices',
    'cakes_bakes',
    'tissue',
    'offers',
  ] as const;

  for (const cat of expectedCategories) {
    const items = INITIAL_PRODUCTS.filter((p) => p.category === cat);
    assert.ok(items.length >= 2, `Should include multiple ${cat} products`);
    const filtered = filterAndSortProducts(INITIAL_PRODUCTS, { category: cat });
    assert.equal(filtered.length, items.length);
  }

  const allWaterProducts = INITIAL_PRODUCTS.filter((p) =>
    p.category.includes('water'),
  );
  for (const wb of WATER_BRANDS) {
    const matches = filterAndSortProducts(INITIAL_PRODUCTS, {
      category: 'water',
      brand: wb.id,
    });
    assert.ok(matches.length >= 2, `Water brand ${wb.id} must have products`);
  }
  for (const sdb of SOFT_DRINK_BRANDS) {
    const matches = filterAndSortProducts(INITIAL_PRODUCTS, {
      category: 'soft_drinks',
      brand: sdb.id,
    });
    assert.ok(matches.length >= 2, `Softdrink brand ${sdb.id} must have products`);
  }
  const sodaProducts = INITIAL_PRODUCTS.filter(
    (p) => p.category === 'soft_drinks',
  );
  const juiceProducts = INITIAL_PRODUCTS.filter(
    (p) => p.category === 'juices',
  );

  assert.ok(allWaterProducts.length >= 6, 'Should include multiple water products across water, sparkling, and still');
  assert.ok(sodaProducts.length >= 4, 'Should include multiple softdrink products');
  assert.ok(juiceProducts.length >= 2, 'Should include multiple juice products');
  assert.ok(PROMO_BANNERS.length >= 3, 'Should include promotional banners');
  assert.ok(LAUNCH_BANNERS.length >= 2, 'Should include new launch banners');

  for (const banner of LAUNCH_BANNERS) {
    assert.ok(banner.badge.length > 0);
    assert.ok(banner.title.length > 0);
    assert.ok(banner.subtitle.length > 0);
    if (banner.targetProductId) {
      assert.ok(
        INITIAL_PRODUCTS.some((p) => p.id === banner.targetProductId),
        `Launch banner target product ${banner.targetProductId} must exist`,
      );
    }
  }

  for (const product of INITIAL_PRODUCTS) {
    assert.ok(product.variations.length >= 2, `${product.name} needs variations`);
    const def = findVariation(product);
    assert.ok(def.brand.length > 0);
    assert.ok(def.volume.length > 0);
    assert.ok(def.sizeLabel.length > 0);
    assert.ok(def.price > 0);
  }
});

test('filterAndSortProducts accurately filters by category, query, brand, stock, and sort', () => {
  const onlyWater = filterAndSortProducts(INITIAL_PRODUCTS, {
    category: 'water',
  });
  assert.ok(onlyWater.every((p) => p.category === 'water'));

  const search20L = filterAndSortProducts(INITIAL_PRODUCTS, { query: '20L' });
  assert.ok(search20L.some((p) => p.id === 'prod-water-20l'));

  const brandFilter = filterAndSortProducts(INITIAL_PRODUCTS, {
    brand: 'RedSpark',
  });
  assert.ok(brandFilter.length >= 2);
  assert.ok(
    brandFilter.every((p) => p.variations.some((v) => v.brand === 'RedSpark')),
  );

  const sortedLow = filterAndSortProducts(INITIAL_PRODUCTS, {
    sortBy: 'price_low',
  });
  for (let i = 1; i < sortedLow.length; i += 1) {
    const prev = findVariation(sortedLow[i - 1]).price;
    const curr = findVariation(sortedLow[i]).price;
    assert.ok(prev <= curr);
  }
});

test('getStockMeta categorizes out of stock, low stock, and in stock states', () => {
  assert.equal(getStockMeta(0).status, 'out_of_stock');
  assert.equal(getStockMeta(3).status, 'low_stock');
  assert.equal(getStockMeta(24).status, 'in_stock');
});

test('calculateCartTotals computes subtotal, savings, and free delivery threshold', () => {
  const emptyTotals = calculateCartTotals([], INITIAL_PRODUCTS);
  assert.equal(emptyTotals.subtotal, 0);
  assert.equal(emptyTotals.deliveryFee, 0);
  assert.equal(emptyTotals.savings, 0);
  assert.equal(emptyTotals.total, 0);

  const smallCart = [
    {
      id: 'c1',
      productId: 'prod-water-20l',
      variationId: 'var-20l-tap',
      quantity: 1, // 1 * 4.50 = 4.50 < 7, orig 5.50 -> savings 1.00
    },
  ];
  const smallTotals = calculateCartTotals(smallCart, INITIAL_PRODUCTS);
  assert.equal(smallTotals.itemCount, 1);
  assert.equal(smallTotals.subtotal, 4.5);
  assert.equal(smallTotals.savings, 1.0);
  assert.equal(smallTotals.deliveryFee, STANDARD_DELIVERY_FEE);
  assert.equal(smallTotals.total, 4.5 + STANDARD_DELIVERY_FEE);
  assert.equal(
    smallTotals.amountForFreeDelivery,
    FREE_DELIVERY_THRESHOLD - 4.5,
  );

  const largeCart = [
    {
      id: 'c2',
      productId: 'prod-soda-cola',
      variationId: 'var-cola-330-24',
      quantity: 2, // 2 * 16.90 = 33.80 >= 7
    },
  ];
  const largeTotals = calculateCartTotals(largeCart, INITIAL_PRODUCTS);
  assert.equal(largeTotals.deliveryFee, 0);
  assert.equal(largeTotals.amountForFreeDelivery, 0);
  assert.equal(largeTotals.total, 33.8);

  const fastLargeTotals = calculateCartTotals(largeCart, INITIAL_PRODUCTS, 'fast');
  assert.equal(fastLargeTotals.deliverySpeed, 'fast');
  assert.equal(fastLargeTotals.expressFee, FAST_DELIVERY_FEE);
  assert.equal(fastLargeTotals.deliveryFee, FAST_DELIVERY_FEE);
  assert.equal(fastLargeTotals.total, 35.8);

  const belowMinErr = validateMinimumOrder(smallTotals.subtotal);
  assert.ok(belowMinErr && belowMinErr.includes('BD 7.00'));
  assert.ok(belowMinErr && belowMinErr.includes('BD 2.50'));
  assert.ok(validateMinimumOrder(6.99) !== null);
  assert.equal(validateMinimumOrder(7.0), null);
  assert.equal(validateMinimumOrder(largeTotals.subtotal), null);

  const firstOrderLarge = calculateCartTotals(
    largeCart,
    INITIAL_PRODUCTS,
    'standard',
    true,
  );
  assert.equal(firstOrderLarge.firstOrderDiscount, 1);
  assert.equal(
    firstOrderLarge.total,
    Number(Math.max(0, largeTotals.total - 1).toFixed(3)),
  );
  assert.equal(isFirstOrderDiscountEligible([]), true);
  assert.equal(isFirstOrderDiscountEligible([{ status: 'cancelled' }]), true);
  assert.equal(isFirstOrderDiscountEligible([{ status: 'rejected' }]), true);
  assert.equal(isFirstOrderDiscountEligible([{ status: 'pending' }]), false);
});

test('buildOrderRecord creates Cash on Delivery order and status progression', () => {
  const babyCareProduct = {
    ...INITIAL_PRODUCTS[0],
    id: 'test-baby-care-1',
    name: 'Snuggy Baby Diaper Small',
    category: 'baby_care' as const,
    subCategory: 'baby_diapers' as const,
    variations: [
      {
        ...INITIAL_PRODUCTS[0].variations[0],
        id: 'test-var-snuggy',
        brand: 'Snuggy Baby Diaper',
        price: 0.625,
      },
    ],
  };
  const babyFiltered = filterAndSortProducts([babyCareProduct], {
    category: 'baby_care',
    query: 'snuggy',
  });
  assert.equal(babyFiltered.length, 1);
  const filsTotals = calculateCartTotals(
    [{ id: 'fc1', productId: babyCareProduct.id, variationId: 'test-var-snuggy', quantity: 1 }],
    [babyCareProduct],
  );
  assert.equal(filsTotals.subtotal, 0.625);

  const { order, notification } = buildOrderRecord({
    userId: DEMO_USER.id,
    customerName: DEMO_USER.fullName,
    customerEmail: DEMO_USER.email,
    customerPhone: DEMO_USER.phone,
    deliveryNotes: 'Ring bell',
    address: DEMO_ADDRESSES[0],
    cart: [
      {
        id: 'c1',
        productId: 'prod-water-20l',
        variationId: 'var-20l-tap',
        quantity: 1,
      },
    ],
    products: INITIAL_PRODUCTS,
    existingOrderCount: 2,
  });

  assert.equal(order.paymentMethod, 'cash_on_delivery');
  assert.equal(order.status, 'accepted');
  assert.equal(order.deliverySpeed, 'standard');
  assert.equal(order.estimatedDelivery, 'Within 12 hours');

  const fastOrderRes = buildOrderRecord({
    userId: DEMO_USER.id,
    customerName: DEMO_USER.fullName,
    customerEmail: DEMO_USER.email,
    customerPhone: DEMO_USER.phone,
    deliverySpeed: 'fast',
    address: DEMO_ADDRESSES[0],
    cart: [
      {
        id: 'c2',
        productId: 'prod-soda-cola',
        variationId: 'var-cola-330-24',
        quantity: 2,
      },
    ],
    products: INITIAL_PRODUCTS,
    existingOrderCount: 3,
  });
  assert.equal(fastOrderRes.order.deliverySpeed, 'fast');
  assert.equal(fastOrderRes.order.deliveryFee, FAST_DELIVERY_FEE);
  assert.equal(fastOrderRes.order.estimatedDelivery, 'Fast Delivery (Within 4 hours)');
  assert.match(order.orderNumber, /^AN-\d{4}-1043$/);
  assert.equal(order.courierName, 'Anosh Dispatch');
  assert.equal(order.items.length, 1);
  assert.equal(order.timeline.length, 1);
  assert.equal(notification.orderId, order.id);
  assert.equal(notification.read, false);
  assert.match(notification.message, /BD \d+\.\d{2}/);

  assert.equal(getNextOrderStatus('accepted'), 'processing');
  assert.equal(getNextOrderStatus('processing'), 'on_the_way');
  assert.equal(getNextOrderStatus('on_the_way'), 'delivered');
  assert.equal(getNextOrderStatus('delivered'), null);
  assert.equal(getNextOrderStatus('rejected'), null);
  assert.equal(getNextOrderStatus('cancelled'), null);
  assert.equal(getOrderStatusLabel('accepted'), 'Confirmed');
  assert.equal(getOrderStatusLabel('pending'), 'Confirmed');
  assert.equal(getOrderStatusLabel('rejected'), 'Rejected');
  assert.equal(getOrderStatusLabel('processing'), 'Processing');
  assert.equal(getOrderStatusLabel('on_the_way'), 'On the Way');
  assert.equal(normalizeOrderStatus('placed'), 'accepted');
  assert.equal(normalizeOrderStatus('pending'), 'accepted');
  assert.equal(normalizeOrderStatus('confirmed'), 'accepted');
  assert.equal(normalizeOrderStatus('out_for_delivery'), 'on_the_way');
  assert.equal(isActiveOrderStatus('processing'), true);
  assert.equal(isActiveOrderStatus('rejected'), false);
  assert.equal(isActiveOrderStatus('cancelled'), false);
  assert.equal(canCustomerCancelOrder('pending'), true);
  assert.equal(canCustomerCancelOrder('accepted'), true);
  assert.equal(canCustomerCancelOrder('processing'), true);
  assert.equal(canCustomerCancelOrder('accepted', true), false);
  assert.equal(canCustomerCancelOrder('on_the_way'), false);
  assert.equal(canCustomerCancelOrder('delivered'), false);
  assert.equal(canCustomerCancelOrder('rejected'), false);
  assert.equal(canCustomerCancelOrder('cancelled'), false);
  assert.equal(isCancellationInReview({ status: 'accepted', cancellationRequested: true }), true);
  assert.equal(isCancellationInReview({ status: 'cancelled', cancellationRequested: true }), false);

  const orderTarget = resolveNotificationTarget({
    orderId: 'ord-123',
    orderNumber: 'AN-2026-1043',
  });
  assert.equal(orderTarget.kind, 'order');
  assert.equal(orderTarget.kind === 'order' ? orderTarget.orderId : '', 'ord-123');

  const supportTarget = resolveNotificationTarget({
    orderId: '',
    orderNumber: 'SUPPORT',
  });
  assert.equal(supportTarget.kind, 'support');

  const catTarget = resolveNotificationTarget({
    orderId: '',
    orderNumber: '',
    type: 'announcement',
    categoryId: 'water',
  });
  assert.equal(catTarget.kind, 'category');
  assert.equal(catTarget.kind === 'category' ? catTarget.categoryId : '', 'water');

  const inboxTarget = resolveNotificationTarget({
    orderId: '',
    orderNumber: '',
    type: 'announcement',
  });
  assert.equal(inboxTarget.kind, 'inbox');

  assert.equal(normalizeVolumeToken('1 Litre'), '1l');
  assert.equal(normalizeVolumeToken('300 ml'), '300ml');
  assert.equal(normalizeVolumeToken('1000ml'), '1l');

  const litreProd = INITIAL_PRODUCTS.find((p) => p.id === 'prod-water-mineral')!;
  const jarProd = INITIAL_PRODUCTS.find((p) => p.id === 'prod-water-20l')!;
  const oneLitreCat = {
    id: 'vol-1l',
    labelEn: '1 Litre',
    labelAr: '١ لتر',
    volumeMatch: '1l',
    active: true,
    sortOrder: 6,
  };
  const fourHundredMlCat = {
    id: 'vol-400ml',
    labelEn: '400ml',
    labelAr: '٤٠٠ مل',
    volumeMatch: '400ml',
    active: true,
    sortOrder: 4,
  };
  assert.equal(productMatchesWaterVolume(litreProd, oneLitreCat, 'Anosh Alpine'), true);
  assert.equal(productMatchesWaterVolume(jarProd, oneLitreCat), false);
  assert.equal(productMatchesWaterVolume(litreProd, fourHundredMlCat), false);
});

test('i18n translations provide complete English and Arabic parity across UI and catalog', () => {
  const enKeys = Object.keys(EN_STRINGS) as (keyof typeof EN_STRINGS)[];
  const arKeys = Object.keys(AR_STRINGS);
  assert.equal(arKeys.length, enKeys.length);

  for (const key of enKeys) {
    assert.ok(AR_STRINGS[key] && AR_STRINGS[key].trim().length > 0, `Missing AR key: ${key}`);
  }

  for (const product of INITIAL_PRODUCTS) {
    const ar = PRODUCT_AR_MAP[product.id];
    assert.ok(ar && ar.name.length > 0, `Missing AR copy for product ${product.id}`);
  }

  for (const banner of [...PROMO_BANNERS, ...LAUNCH_BANNERS]) {
    const ar = BANNER_AR_MAP[banner.id];
    assert.ok(ar && ar.title.length > 0, `Missing AR copy for banner ${banner.id}`);
  }

  assert.equal(Object.keys(CATEGORY_LABELS_AR).length, 9);
});

test('omitUndefined strips optional undefined address fields before Firestore writes', () => {
  const cleaned = omitUndefined({
    id: 'addr-1',
    userId: 'uid-1',
    label: 'Home',
    customLabel: undefined,
    houseNumber: '12',
    floorNumber: '2',
    buildingStreet: undefined,
    recipientName: 'Ali',
    phone: '39255091',
    street: '12, Floor 2',
    landmark: undefined,
    photoUri: undefined,
    city: 'Riffa',
    postalCode: '905',
    isDefault: false,
  });

  assert.equal('customLabel' in cleaned, false);
  assert.equal('buildingStreet' in cleaned, false);
  assert.equal('landmark' in cleaned, false);
  assert.equal('photoUri' in cleaned, false);
  assert.equal(cleaned.houseNumber, '12');
  assert.equal(cleaned.isDefault, false);

  assert.equal(normalizePhoneDigits('+973 3925-5091'), '39255091');
  assert.equal(normalizePhoneDigits('39255091'), '39255091');
  assert.equal(normalizePhoneDigits('0097339255091'), '39255091');
  assert.equal(formatStoreTelUrl('39255091'), 'tel:+97339255091');
  assert.equal(formatStoreTelUrl('+973 3600 1234'), 'tel:+97336001234');
  assert.equal(formatStoreTelUrl('+971 50 123 4567'), 'tel:+971501234567');
  assert.equal(formatStoreWhatsAppDigits('39255091'), '97339255091');
  assert.equal(formatStoreWhatsAppDigits('00973 3600 1234'), '97336001234');
  assert.equal(
    PRIVACY_POLICY_URL,
    'https://anosh-trading-bh.web.app/privacy-policy',
  );
});

test('sanitizeStoreBrandList & getBrandsForCategory preserve uploaded brand photos, order, and visibility', () => {
  const parsed = sanitizeStoreBrandList([
    {
      id: 'Mai Dubai',
      category: 'water',
      enName: 'Mai Dubai',
      arName: 'ماي دبي',
      subtitleEn: 'Bottled Drinking Water',
      subtitleAr: 'مياه شرب معبأة',
      accentColor: '#9E1B2A',
      imageUrl: 'https://firebasestorage.googleapis.com/v0/b/anosh/o/mai-dubai.png',
      active: true,
      sortOrder: 2,
    },
    {
      id: 'Aqua Clear',
      category: 'water',
      enName: 'Aqua Clear',
      arName: 'اكوا كلير',
      active: false,
      sortOrder: 1,
    },
    {
      id: 'SunPress',
      category: 'juices',
      enName: 'SunPress',
      arName: 'صن برس',
      imageUrl: 'https://example.com/sunpress.jpg',
      active: true,
      sortOrder: 3,
    },
    {
      // Missing enName should be ignored safely
      category: 'water',
      enName: '   ',
    },
  ]);

  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].id, 'Aqua Clear');
  assert.equal(parsed[1].id, 'Mai Dubai');
  assert.equal(
    parsed[1].imageUrl,
    'https://firebasestorage.googleapis.com/v0/b/anosh/o/mai-dubai.png',
  );
  assert.equal(parsed[2].arName, 'صن برس');

  const waterBrands = getBrandsForCategory('water', parsed, INITIAL_PRODUCTS);
  assert.ok(waterBrands);
  // Paused configured brand ('Aqua Clear') stays hidden even though mock products reference it
  assert.equal(
    waterBrands?.some((b) => b.id === 'Aqua Clear'),
    false,
  );
  // Newly added active brand with photo is preserved cleanly
  const mai = waterBrands?.find((b) => b.id === 'Mai Dubai');
  assert.ok(mai);
  assert.equal(
    mai?.imageUrl,
    'https://firebasestorage.googleapis.com/v0/b/anosh/o/mai-dubai.png',
  );

  // Non-water/softdrink categories always skip the brand selection page and show products directly
  assert.equal(getBrandsForCategory('juices', parsed, INITIAL_PRODUCTS), undefined);
  assert.equal(getBrandsForCategory('baby_care', parsed, INITIAL_PRODUCTS), undefined);
  assert.equal(getBrandsForCategory('cakes_bakes', parsed, INITIAL_PRODUCTS), undefined);
  assert.equal(getBrandsForCategory('sparkling_water', parsed, INITIAL_PRODUCTS), undefined);
  assert.equal(getBrandsForCategory('tissue', parsed, INITIAL_PRODUCTS), undefined);
  assert.equal(getBrandsForCategory('all', parsed, INITIAL_PRODUCTS), undefined);

  // Case-insensitive product brand matching works cleanly
  const customProduct = {
    ...INITIAL_PRODUCTS[0],
    id: 'prod-mai-dubai',
    variations: [
      {
        ...INITIAL_PRODUCTS[0].variations[0],
        id: 'var-mai-1',
        brand: 'mai dubai',
      },
    ],
  };
  const filtered = filterAndSortProducts([customProduct], {
    category: 'water',
    brand: 'Mai Dubai',
  });
  assert.equal(filtered.length, 1);
});

test('hasAssignedDeliveryPartner distinguishes named couriers from default Anosh Dispatch', () => {
  assert.equal(
    hasAssignedDeliveryPartner({ courierName: 'Anosh Dispatch' }),
    false,
  );
  assert.equal(
    hasAssignedDeliveryPartner({ courierName: '   ' }),
    false,
  );
  assert.equal(
    hasAssignedDeliveryPartner({
      assignedPartnerId: 'dp-101',
      courierName: 'Anosh Dispatch',
    }),
    true,
  );
  assert.equal(
    hasAssignedDeliveryPartner({
      assignedPartnerId: 'dp-102',
      courierName: 'Tariq Al-Mansoor',
    }),
    true,
  );
});

test('resolveLocalizedProductCopy prefers admin product.nameAr and Arabic search matches nameAr', () => {
  const customProduct = {
    ...INITIAL_PRODUCTS[0],
    id: 'prod-custom-ar',
    name: 'Anosh Spring 500ml',
    nameAr: 'مياه أنوش ينابيع ٥٠٠ مل',
  };

  assert.equal(resolveLocalizedProductCopy('en', customProduct).name, 'Anosh Spring 500ml');
  assert.equal(
    resolveLocalizedProductCopy('ar', customProduct, {
      name: 'اسم تجريبي قديم',
      tagline: 'وصف',
      description: 'تفاصيل',
    }).name,
    'مياه أنوش ينابيع ٥٠٠ مل',
  );

  const withoutCustomAr = { ...customProduct, nameAr: '   ' };
  assert.equal(
    resolveLocalizedProductCopy('ar', withoutCustomAr, {
      name: 'الاسم الافتراضي',
      tagline: 'وصف',
      description: 'تفاصيل',
    }).name,
    'الاسم الافتراضي',
  );
  assert.equal(
    resolveLocalizedProductCopy('ar', withoutCustomAr).name,
    'Anosh Spring 500ml',
  );

  const matched = filterAndSortProducts([customProduct], {
    query: 'ينابيع',
  });
  assert.equal(matched.length, 1);
});

test('formatBahrainAddressLines formats Flat no, House/Building, Road/Street, Area, Kingdom of Bahrain and preserves legacy fallback', () => {
  const numericEntry = {
    flatNo: '4',
    houseBuilding: '1311',
    roadStreet: '533',
    area: 'East Riffa',
    country: 'Kingdom of Bahrain',
  };
  assert.equal(
    formatBahrainAddressLines(numericEntry).join('\n'),
    [
      'Flat no: 4',
      'House / Building: 1311',
      'Road / Street: 533',
      'East Riffa',
      'Kingdom of Bahrain',
    ].join('\n'),
  );
  assert.equal(
    formatBahrainAddressLines(numericEntry, 'ar').join('\n'),
    [
      'Flat no: 4',
      'House / Building: 1311',
      'Road / Street: 533',
      'East Riffa',
      'مملكة البحرين',
    ].join('\n'),
  );

  const descriptiveVilla = {
    houseBuilding: 'Villa 24',
    roadStreet: 'Road 2412',
    area: 'Juffair',
  };
  assert.equal(
    formatBahrainAddressLines(descriptiveVilla).join('\n'),
    ['Villa 24', 'Road 2412', 'Juffair', 'Kingdom of Bahrain'].join('\n'),
  );
  assert.equal(
    formatBahrainAddressInline(descriptiveVilla),
    'Villa 24, Road 2412, Juffair, Kingdom of Bahrain',
  );
  assert.equal(getAddressAreaLabel(descriptiveVilla), 'Juffair');

  // Legacy saved address without new structured keys falls back cleanly
  const legacyAddress = {
    street: 'Bldg 18, Road 12',
    city: 'Manama',
  };
  assert.equal(
    formatBahrainAddressLines(legacyAddress).join('\n'),
    ['Bldg 18, Road 12', 'Manama', 'Kingdom of Bahrain'].join('\n'),
  );
});
