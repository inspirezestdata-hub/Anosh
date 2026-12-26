#!/usr/bin/env node
/**
 * Idempotent migration CLI for Anosh Trading legacy data (`anosh-trading-bh`).
 *
 * Usage:
 *   node scripts/migrate-legacy-sql.mjs --dry-run
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/to/sa.json node scripts/migrate-legacy-sql.mjs --limit=5
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/to/sa.json node scripts/migrate-legacy-sql.mjs
 *
 * Flags:
 *   --dry-run                Parse SQL & verify archives without touching Firebase.
 *   --limit=N                Canary mode: limit products, users, and orders to N each.
 *   --only=a,b,c             Comma list of steps: cleanup,images,categories,brands,products,users,orders,analytics
 *   --skip-images            Skip Storage image uploads (reuse cached URLs if present).
 *   --skip-auth              Skip Firebase Auth user imports.
 *   --skip-cleanup           Skip removing mock seed documents.
 */

import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);

const SQL_PATH = '/Users/inspirezesttechnologies/Downloads/anoshtrading.sql';
const PRODUCT_ZIP = '/Users/inspirezesttechnologies/Downloads/archive.zip';
const BRAND_ZIP = '/Users/inspirezesttechnologies/Downloads/archive (1).zip';
const CACHE_DIR = path.join(__dirname, 'migration-cache');
const PARSED_JSON = path.join(CACHE_DIR, 'parsed-legacy.json');
const IMAGE_CACHE_JSON = path.join(CACHE_DIR, 'uploaded-images.json');
const REPORT_JSON = path.join(CACHE_DIR, 'migration-report.json');

const PROJECT_ID = 'anosh-trading-bh';
const STORAGE_BUCKET = 'anosh-trading-bh.firebasestorage.app';
const PRESERVED_ADMIN_EMAILS = new Set(['anoshtrading@gmail.com']);

const MOCK_PRODUCT_IDS = new Set([
  'prod-bakery-croissant',
  'prod-cake-patisserie',
  'prod-juice-mango-orange',
  'prod-juice-pomegranate-berry',
  'prod-offer-essentials',
  'prod-offer-family-combo',
  'prod-soda-berry',
  'prod-soda-citrus',
  'prod-soda-cola',
  'prod-soda-frostdew-cans',
  'prod-soda-frostdew-zero',
  'prod-soda-mixer',
  'prod-soda-orangepop-cans',
  'prod-soda-orangepop-zero',
  'prod-soda-zero',
  'prod-tissue-facial',
  'prod-tissue-rolls',
  'prod-water-20l',
  'prod-water-5l',
  'prod-water-alkaline',
  'prod-water-aqua7-200ml',
  'prod-water-aqua7-500ml',
  'prod-water-aqua8-15l',
  'prod-water-aqua8-500ml',
  'prod-water-aquaclear-200ml',
  'prod-water-aquaclear-500ml',
  'prod-water-aquacool-20l',
  'prod-water-aquacool-330ml',
  'prod-water-areej-15l',
  'prod-water-areej-500ml',
  'prod-water-event-case',
  'prod-water-furata-330ml',
  'prod-water-furata-500ml',
  'prod-water-mineral',
  'prod-water-sparkling',
  'prod-water-sparkling-lime',
]);

const MOCK_ORDER_IDS = new Set([
  'ord-seed-1048',
  'ord-seed-1047',
  'ord-seed-1046',
  'ord-seed-1045',
  'ord-seed-1044',
  'ord-seed-1043',
]);

const MOCK_BANNER_IDS = new Set([
  'banner-anosh-offers',
  'banner-fizz-weekend',
  'banner-free-delivery',
  'banner-hydration-20',
  'launch-cakes-bakes',
  'launch-family-combos',
  'launch-pressed-juices',
  'launch-tissue-care',
]);

function parseArgs(argv) {
  const args = {
    dryRun: false,
    limit: 0,
    only: null,
    skipImages: false,
    skipAuth: false,
    skipCleanup: false,
    reparse: false,
  };
  for (const a of argv) {
    if (a === '--dry-run') args.dryRun = true;
    else if (a === '--skip-images') args.skipImages = true;
    else if (a === '--skip-auth') args.skipAuth = true;
    else if (a === '--skip-cleanup') args.skipCleanup = true;
    else if (a === '--reparse') args.reparse = true;
    else if (a.startsWith('--limit=')) args.limit = Math.max(0, Number(a.slice(8)) || 0);
    else if (a.startsWith('--only=')) {
      args.only = new Set(a.slice(7).split(',').map((s) => s.trim()).filter(Boolean));
    }
  }
  return args;
}

function shouldRun(args, step) {
  return !args.only || args.only.has(step);
}

function ensureParsed(reparse) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  if (!fs.existsSync(PARSED_JSON) || reparse) {
    console.log('[parse] Parsing legacy SQL dump...');
    const out = execFileSync(
      'python3',
      [
        path.join(__dirname, 'parse-legacy-sql.py'),
        '--sql', SQL_PATH,
        '--product-zip', PRODUCT_ZIP,
        '--brand-zip', BRAND_ZIP,
        '--out', PARSED_JSON,
      ],
      { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 },
    );
    console.log(out.trim());
  } else {
    console.log(`[parse] Using cached ${PARSED_JSON}`);
  }
  return JSON.parse(fs.readFileSync(PARSED_JSON, 'utf8'));
}

function loadImageCache() {
  if (!fs.existsSync(IMAGE_CACHE_JSON)) return {};
  try {
    return JSON.parse(fs.readFileSync(IMAGE_CACHE_JSON, 'utf8'));
  } catch {
    return {};
  }
}

function saveImageCache(cache) {
  fs.writeFileSync(IMAGE_CACHE_JSON, JSON.stringify(cache, null, 2));
}

function guessContentType(filename) {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'image/jpeg';
}

function extractZipEntry(zipPath, entryName) {
  return execFileSync('unzip', ['-p', zipPath, entryName], {
    maxBuffer: 25 * 1024 * 1024,
  });
}

async function uploadImageIfNeeded(bucket, cache, { zipPath, zipEntry, relPath, folder }) {
  if (!relPath || !zipEntry) return null;
  if (cache[relPath]) return cache[relPath];

  const buffer = extractZipEntry(zipPath, zipEntry);
  const safeName = path.basename(relPath).replace(/[^a-zA-Z0-9._-]/g, '_');
  const destPath = `catalog/legacy/${folder}/${safeName}`;
  const token = crypto.randomUUID();
  const contentType = guessContentType(safeName);

  const file = bucket.file(destPath);
  await file.save(buffer, {
    resumable: false,
    contentType,
    metadata: {
      cacheControl: 'public, max-age=31536000, immutable',
      metadata: { firebaseStorageDownloadTokens: token },
    },
  });

  const url = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(destPath)}?alt=media&token=${token}`;
  cache[relPath] = url;
  return url;
}

async function commitBatches(db, ops, label) {
  let committed = 0;
  for (let i = 0; i < ops.length; i += 400) {
    const batch = db.batch();
    const chunk = ops.slice(i, i + 400);
    for (const op of chunk) {
      if (op.type === 'set') batch.set(op.ref, op.data, op.opts ?? { merge: true });
      else if (op.type === 'delete') batch.delete(op.ref);
    }
    await batch.commit();
    committed += chunk.length;
    if (ops.length > 400) {
      console.log(`[${label}] Committed ${committed}/${ops.length}`);
    }
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const data = ensureParsed(args.reparse);

  const products = args.limit > 0 ? data.products.slice(0, args.limit) : data.products;
  const users = args.limit > 0 ? data.users.slice(0, args.limit) : data.users;
  const allowedUserIds = new Set(users.map((u) => u.uid));
  const orders = args.limit > 0
    ? data.orders.filter((o) => allowedUserIds.has(o.userId)).slice(0, args.limit)
    : data.orders;

  const summary = {
    mode: args.dryRun ? 'dry-run' : 'live',
    limit: args.limit || null,
    categories: data.categories.length,
    brands: data.brands.length,
    products: products.length,
    variations: products.reduce((s, p) => s + p.variations.length, 0),
    users: users.length,
    addresses: users.reduce((s, u) => s + u.addresses.length, 0),
    orders: orders.length,
    productImagesToUpload: new Set([
      ...products.map((p) => p.legacyImagePath).filter(Boolean),
      ...data.categories.map((c) => c.legacyImagePath).filter(Boolean),
      ...orders.flatMap((o) => o.items.map((it) => it.legacyImagePath).filter(Boolean)),
    ]).size,
    brandImagesToUpload: new Set(
      data.brands.map((b) => b.legacyImagePath).filter(Boolean),
    ).size,
    minOrderCounterSeq: data.minOrderCounterSeq,
    analytics: data.analytics,
  };

  if (args.dryRun) {
    console.log('[dry-run] Migration plan verified (zero Firebase writes):');
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  // Load firebase-admin via functions/package.json exports map
  const functionsRequire = createRequire(path.join(ROOT, 'functions/package.json'));
  const { initializeApp, applicationDefault } = functionsRequire('firebase-admin/app');
  const { getAuth } = functionsRequire('firebase-admin/auth');
  const { getFirestore } = functionsRequire('firebase-admin/firestore');
  const { getStorage } = functionsRequire('firebase-admin/storage');

  initializeApp({
    credential: applicationDefault(),
    projectId: PROJECT_ID,
    storageBucket: STORAGE_BUCKET,
  });

  const auth = getAuth();
  const db = getFirestore();
  const bucket = getStorage().bucket(STORAGE_BUCKET);

  const report = {
    startedAt: new Date().toISOString(),
    summary,
    authImported: 0,
    authSkippedExisting: 0,
    authFailed: [],
    imagesUploaded: 0,
    mockDocsDeleted: 0,
  };

  // 1. Probe credentials cleanly before doing any heavy uploads
  console.log('[auth-check] Verifying Admin SDK access to anosh-trading-bh...');
  await db.collection('settings').doc('store').get();
  console.log('[auth-check] Credentials OK.');

  // 2. Upload images from Downloads zips -> Firebase Storage
  const imgCache = loadImageCache();
  if (shouldRun(args, 'images') && !args.skipImages) {
    console.log('[images] Uploading brand & product assets to Firebase Storage...');
    const brandPaths = Array.from(new Set(data.brands.map((b) => b.legacyImagePath).filter(Boolean)));
    for (const rel of brandPaths) {
      const existed = Boolean(imgCache[rel]);
      await uploadImageIfNeeded(bucket, imgCache, {
        zipPath: BRAND_ZIP,
        zipEntry: data.brandZipEntries[rel],
        relPath: rel,
        folder: 'brands',
      });
      if (!existed && imgCache[rel]) report.imagesUploaded += 1;
    }
    const prodPaths = Array.from(new Set([
      ...products.map((p) => p.legacyImagePath).filter(Boolean),
      ...data.categories.map((c) => c.legacyImagePath).filter(Boolean),
      ...orders.flatMap((o) => o.items.map((it) => it.legacyImagePath).filter(Boolean)),
    ]));
    for (let i = 0; i < prodPaths.length; i += 1) {
      const rel = prodPaths[i];
      const existed = Boolean(imgCache[rel]);
      const entry = data.productZipEntries[rel];
      if (!entry) continue;
      await uploadImageIfNeeded(bucket, imgCache, {
        zipPath: PRODUCT_ZIP,
        zipEntry: entry,
        relPath: rel,
        folder: 'products',
      });
      if (!existed && imgCache[rel]) report.imagesUploaded += 1;
      if ((i + 1) % 25 === 0 || i + 1 === prodPaths.length) {
        saveImageCache(imgCache);
        console.log(`[images] Products ${i + 1}/${prodPaths.length}`);
      }
    }
    saveImageCache(imgCache);
  }

  // 3. Remove mock seed documents only (preserve real live users & orders)
  if (shouldRun(args, 'cleanup') && !args.skipCleanup) {
    console.log('[cleanup] Removing mock seed documents...');
    const [prodSnap, bannerSnap, ordSnap, userSnap] = await Promise.all([
      db.collection('products').get(),
      db.collection('banners').get(),
      db.collection('orders').get(),
      db.collection('users').get(),
    ]);
    const deleteOps = [];
    for (const d of prodSnap.docs) {
      if (MOCK_PRODUCT_IDS.has(d.id)) deleteOps.push({ type: 'delete', ref: d.ref });
    }
    for (const d of bannerSnap.docs) {
      if (MOCK_BANNER_IDS.has(d.id)) deleteOps.push({ type: 'delete', ref: d.ref });
    }
    for (const d of ordSnap.docs) {
      const ordNum = String(d.data()?.orderNumber ?? '');
      if (MOCK_ORDER_IDS.has(d.id) || /^AN-2026-104[3-8]$/.test(ordNum)) {
        deleteOps.push({ type: 'delete', ref: d.ref });
      }
    }
    for (const d of userSnap.docs) {
      if (d.id.startsWith('cust-') || d.id.startsWith('demo-')) {
        deleteOps.push({ type: 'delete', ref: d.ref });
      }
    }
    if (deleteOps.length > 0) {
      await commitBatches(db, deleteOps, 'cleanup');
    }
    report.mockDocsDeleted = deleteOps.length;
    console.log(`[cleanup] Deleted ${deleteOps.length} mock documents.`);

    await db.collection('settings').doc('store').set(
      {
        mockDataRemoved: true,
        initialized: true,
        legacyMigrationCompletedAt: new Date().toISOString(),
      },
      { merge: true },
    );
  }

  // 4. Write categories & settings/brands
  if (shouldRun(args, 'categories')) {
    console.log('[categories] Writing categories...');
    const catOps = data.categories.map((c) => {
      const docData = {
        id: c.id,
        nameEn: c.nameEn,
        nameAr: c.nameAr,
        imageKey: c.imageKey,
        ...(c.legacyImagePath && imgCache[c.legacyImagePath]
          ? { imageUrl: imgCache[c.legacyImagePath] }
          : {}),
        accentHex: c.accentHex,
        active: c.active,
        sortOrder: c.sortOrder,
      };
      return { type: 'set', ref: db.collection('categories').doc(c.id), data: docData, opts: { merge: true } };
    });
    await commitBatches(db, catOps, 'categories');
  }

  if (shouldRun(args, 'brands')) {
    console.log('[brands] Writing settings/brands...');
    const brandItems = data.brands.map((b) => ({
      id: b.id,
      category: b.category,
      enName: b.enName,
      arName: b.arName,
      subtitleEn: b.subtitleEn,
      subtitleAr: b.subtitleAr,
      accentColor: b.accentColor,
      ...(b.legacyImagePath && imgCache[b.legacyImagePath]
        ? { imageUrl: imgCache[b.legacyImagePath] }
        : {}),
      active: b.active,
      sortOrder: b.sortOrder,
    }));
    await db.collection('settings').doc('brands').set(
      { items: brandItems, updatedAt: new Date().toISOString() },
      { merge: true },
    );
  }

  // 5. Write products (162 docs)
  if (shouldRun(args, 'products')) {
    console.log(`[products] Writing ${products.length} products...`);
    const prodOps = products.map((p) => {
      const clean = {
        id: p.id,
        name: p.name,
        nameAr: p.nameAr,
        nameArAuto: false,
        tagline: p.tagline,
        category: p.category,
        subCategory: p.subCategory,
        description: p.description,
        highlights: p.highlights,
        imageKey: p.imageKey,
        ...(p.legacyImagePath && imgCache[p.legacyImagePath]
          ? { imageUrl: imgCache[p.legacyImagePath] }
          : {}),
        rating: p.rating,
        isFeatured: p.isFeatured,
        isBestSeller: p.isBestSeller,
        ...(p.badgeText ? { badgeText: p.badgeText } : {}),
        defaultVariationId: p.defaultVariationId,
        variations: p.variations,
        legacyProductIds: p.legacyProductIds,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      };
      return { type: 'set', ref: db.collection('products').doc(p.id), data: clean, opts: { merge: true } };
    });
    await commitBatches(db, prodOps, 'products');
  }

  // 6. Map existing Firebase Auth accounts by email so we never overwrite live users
  const canonicalUidByLegacyUid = new Map();
  const existingEmailToUid = new Map();
  if (shouldRun(args, 'users') || shouldRun(args, 'orders')) {
    console.log('[auth] Scanning existing Firebase Auth users...');
    let nextPageToken;
    do {
      const res = await auth.listUsers(1000, nextPageToken);
      for (const u of res.users) {
        if (u.email) existingEmailToUid.set(u.email.trim().toLowerCase(), u.uid);
      }
      nextPageToken = res.pageToken;
    } while (nextPageToken);
    console.log(`[auth] Found ${existingEmailToUid.size} existing Auth accounts.`);

    for (const u of users) {
      const existingUid = existingEmailToUid.get(u.emailLower);
      canonicalUidByLegacyUid.set(u.uid, existingUid || u.uid);
    }
  }

  // 7. Import missing customers to Firebase Auth ($2a$ BCRYPT)
  if (shouldRun(args, 'users') && !args.skipAuth) {
    const toImport = users.filter(
      (u) =>
        !PRESERVED_ADMIN_EMAILS.has(u.emailLower) &&
        !existingEmailToUid.has(u.emailLower) &&
        u.bcryptHash,
    );
    report.authSkippedExisting = users.length - toImport.length;
    console.log(`[auth] Importing ${toImport.length} users via BCRYPT ($2y$ -> $2a$)...`);

    for (let i = 0; i < toImport.length; i += 900) {
      const chunk = toImport.slice(i, i + 900).map((u) => ({
        uid: u.uid,
        email: u.email,
        emailVerified: Boolean(u.emailVerified),
        displayName: u.fullName.slice(0, 100),
        passwordHash: Buffer.from(u.bcryptHash, 'utf8'),
      }));
      const res = await auth.importUsers(chunk, {
        hash: { algorithm: 'BCRYPT' },
      });
      report.authImported += res.successCount;
      for (const err of res.errors) {
        const failedUser = toImport[i + err.index];
        report.authFailed.push({
          uid: failedUser?.uid,
          code: err.error.code,
          message: err.error.message,
        });
      }
      console.log(`[auth] Batch ${Math.floor(i / 900) + 1}: ok=${res.successCount}, err=${res.failureCount}`);
    }
  }

  // 8. Write users & users/{uid}/addresses subcollections
  if (shouldRun(args, 'users')) {
    console.log(`[users] Writing ${users.length} profiles & addresses...`);
    const userOps = [];
    const addrOps = [];
    for (const u of users) {
      if (PRESERVED_ADMIN_EMAILS.has(u.emailLower)) continue;
      const targetUid = canonicalUidByLegacyUid.get(u.uid) || u.uid;
      const isExisting = existingEmailToUid.has(u.emailLower);
      const profileData = {
        id: targetUid,
        email: u.email,
        emailLower: u.emailLower,
        fullName: u.fullName,
        fullNameLower: u.fullNameLower,
        phone: u.phone,
        city: u.city,
        addressSummary: u.addressSummary,
        ...(isExisting ? {} : { role: 'customer', notificationsEnabled: true }),
        hasLegacyOrders: u.hasLegacyOrders,
        ordersCount: u.ordersCount,
        totalSpend: u.totalSpend,
        ...(u.lastOrderNumber ? { lastOrderNumber: u.lastOrderNumber } : {}),
        legacySqlUserIds: u.legacySqlUserIds,
        createdAt: u.createdAt,
        updatedAt: u.updatedAt,
      };
      userOps.push({
        type: 'set',
        ref: db.collection('users').doc(targetUid),
        data: profileData,
        opts: { merge: true },
      });

      for (const a of u.addresses) {
        const cleanAddr = {
          ...a,
          userId: targetUid,
        };
        if (cleanAddr.latitude == null) delete cleanAddr.latitude;
        if (cleanAddr.longitude == null) delete cleanAddr.longitude;
        addrOps.push({
          type: 'set',
          ref: db.collection('users').doc(targetUid).collection('addresses').doc(a.id),
          data: cleanAddr,
          opts: { merge: true },
        });
      }
    }
    await commitBatches(db, userOps, 'users');
    await commitBatches(db, addrOps, 'addresses');
  }

  // 9. Write 2025-2026 orders & bump counters/orders
  if (shouldRun(args, 'orders')) {
    console.log(`[orders] Writing ${orders.length} orders...`);
    const ordOps = orders.map((o) => {
      const targetUid = canonicalUidByLegacyUid.get(o.userId) || o.userId;
      const items = o.items.map((it) => {
        const { legacyImagePath, ...rest } = it;
        return {
          ...rest,
          ...(legacyImagePath && imgCache[legacyImagePath]
            ? { imageUrl: imgCache[legacyImagePath] }
            : {}),
        };
      });
      return {
        type: 'set',
        ref: db.collection('orders').doc(o.id),
        data: {
          ...o,
          userId: targetUid,
          customerId: targetUid,
          address: { ...o.address, userId: targetUid },
          items,
        },
        opts: { merge: true },
      };
    });
    await commitBatches(db, ordOps, 'orders');

    const counterRef = db.collection('counters').doc('orders');
    const counterSnap = await counterRef.get();
    const currentSeq = Number(counterSnap.exists ? counterSnap.data()?.seq ?? 0 : 0) || 0;
    const nextSeq = Math.max(currentSeq, data.minOrderCounterSeq);
    await counterRef.set({ seq: nextSeq }, { merge: true });
    console.log(`[counters] orders.seq set to ${nextSeq}`);
  }

  // 10. Recompute private admin-only analytics/summary from ALL live Firestore orders & users
  if (shouldRun(args, 'analytics') && args.limit === 0) {
    console.log('[analytics] Recomputing analytics/summary from live Firestore...');
    const [allOrdersSnap, allUsersSnap, allProductsSnap] = await Promise.all([
      db.collection('orders').get(),
      db.collection('users').select('role').get(),
      db.collection('products').select('category').get(),
    ]);
    const prodCatMap = new Map();
    for (const d of allProductsSnap.docs) {
      prodCatMap.set(d.id, String(d.data()?.category ?? 'water'));
    }
    let totalOrders = 0;
    let nonCancelledOrders = 0;
    let deliveredOrders = 0;
    let cancelledOrders = 0;
    let totalRevenue = 0;
    let freeDeliveryOrders = 0;
    const revenueByCategory = {};

    for (const d of allOrdersSnap.docs) {
      const o = d.data();
      totalOrders += 1;
      const st = String(o.status ?? 'accepted');
      if (st === 'delivered') deliveredOrders += 1;
      if (st === 'cancelled' || st === 'rejected') {
        cancelledOrders += 1;
        continue;
      }
      nonCancelledOrders += 1;
      const ordTotal = Number(o.total ?? 0) || 0;
      totalRevenue += ordTotal;
      if ((Number(o.subtotal ?? 0) || 0) >= 7 || (Number(o.deliveryFee ?? 0) || 0) === 0) {
        freeDeliveryOrders += 1;
      }
      const items = Array.isArray(o.items) ? o.items : [];
      for (const it of items) {
        const catKey =
          String(it.category ?? '').trim() ||
          prodCatMap.get(String(it.productId ?? '')) ||
          'offers';
        const lineAmt = (Number(it.unitPrice ?? 0) || 0) * (Number(it.quantity ?? 0) || 0);
        revenueByCategory[catKey] = Number(((revenueByCategory[catKey] ?? 0) + lineAmt).toFixed(3));
      }
    }

    const totalCustomers = allUsersSnap.docs.filter((d) => d.data()?.role !== 'admin').length;
    const computedAnalytics = {
      totalOrders,
      nonCancelledOrders,
      deliveredOrders,
      cancelledOrders,
      totalRevenue: Number(totalRevenue.toFixed(3)),
      freeDeliveryOrders,
      totalCustomers,
      revenueByCategory,
      updatedAt: new Date().toISOString(),
    };
    await db.collection('analytics').doc('summary').set(computedAnalytics, { merge: true });
    report.analytics = computedAnalytics;
    console.log('[analytics] Recomputed:', JSON.stringify(computedAnalytics));
  }

  report.finishedAt = new Date().toISOString();
  fs.writeFileSync(REPORT_JSON, JSON.stringify(report, null, 2));
  console.log('[done] Migration complete. Report written to', REPORT_JSON);
  console.log(JSON.stringify({
    authImported: report.authImported,
    authSkippedExisting: report.authSkippedExisting,
    authFailedCount: report.authFailed.length,
    imagesUploaded: report.imagesUploaded,
    mockDocsDeleted: report.mockDocsDeleted,
  }, null, 2));
}

main().catch((err) => {
  console.error('[fatal]', err);
  process.exit(1);
});
