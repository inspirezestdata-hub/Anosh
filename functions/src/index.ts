import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { getStorage } from 'firebase-admin/storage';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { setGlobalOptions } from 'firebase-functions/v2/options';
import {
  BAHRAIN_COUNTRY,
  formatOrderAddressLines,
  NewOrderEmailPayload,
  OrderEmailItem,
  sendAccountRecoveryAdminEmail,
  sendCancellationRequestAdminEmail,
  sendNewOrderAdminEmail,
  sendPasswordResetOtpEmail,
} from './orderEmail';
import { translateEnglishToArabic } from './translation';

initializeApp();
setGlobalOptions({ region: 'europe-west1', maxInstances: 10 });

const db = getFirestore();
const adminAuth = getAuth();
const adminMessaging = getMessaging();
const STORAGE_BUCKET = 'anosh-trading-bh.firebasestorage.app';

interface PushPayload {
  title: string;
  body: string;
  data?: Record<string, string>;
}

const INVALID_FCM_ERROR_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
]);

/**
 * Delivers native FCM push notifications (and Expo Push fallback) for a user document
 * when `notificationsEnabled` is not explicitly disabled, pruning stale tokens.
 */
async function deliverPushForUserDoc(
  uid: string,
  userData: Record<string, unknown> | undefined,
  payload: PushPayload,
): Promise<{ delivered: number; skippedDisabled?: boolean }> {
  if (!userData || userData.notificationsEnabled === false) {
    return { delivered: 0, skippedDisabled: true };
  }

  const fcmTokens = Array.isArray(userData.fcmTokens)
    ? Array.from(
        new Set(
          userData.fcmTokens.filter(
            (t): t is string => typeof t === 'string' && t.trim().length > 0,
          ),
        ),
      )
    : [];

  const expoPushTokens = Array.isArray(userData.expoPushTokens)
    ? Array.from(
        new Set(
          userData.expoPushTokens.filter(
            (t): t is string =>
              typeof t === 'string' && t.startsWith('ExponentPushToken['),
          ),
        ),
      )
    : [];

  if (fcmTokens.length === 0 && expoPushTokens.length === 0) {
    return { delivered: 0 };
  }

  const stringData: Record<string, string> = {};
  if (payload.data) {
    for (const [k, v] of Object.entries(payload.data)) {
      stringData[k] = String(v ?? '');
    }
  }

  let delivered = 0;

  if (fcmTokens.length > 0) {
    try {
      const fcmRes = await adminMessaging.sendEachForMulticast({
        tokens: fcmTokens,
        notification: {
          title: payload.title,
          body: payload.body,
        },
        android: {
          priority: 'high',
          notification: {
            channelId: 'anosh_orders',
            color: '#9E1B2A',
            sound: 'default',
          },
        },
        apns: {
          payload: {
            aps: {
              sound: 'default',
            },
          },
        },
        data: stringData,
      });

      delivered += fcmRes.successCount;

      const deadFcmTokens: string[] = [];
      fcmRes.responses.forEach((resp, idx) => {
        if (!resp.success && resp.error?.code && INVALID_FCM_ERROR_CODES.has(resp.error.code)) {
          deadFcmTokens.push(fcmTokens[idx]);
        }
      });
      if (deadFcmTokens.length > 0) {
        await db
          .collection('users')
          .doc(uid)
          .update({ fcmTokens: FieldValue.arrayRemove(...deadFcmTokens) })
          .catch(() => {});
      }
    } catch (err) {
      console.error(`FCM send failed for user ${uid}:`, err);
    }
  }

  if (delivered === 0 && expoPushTokens.length > 0) {
    try {
      const res = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(
          expoPushTokens.map((to) => ({
            to,
            title: payload.title,
            body: payload.body,
            sound: 'default',
            priority: 'high',
            channelId: 'anosh_orders',
            data: stringData,
          })),
        ),
      });
      if (res.ok) {
        delivered += expoPushTokens.length;
      }
    } catch (err) {
      console.error(`Expo push fallback failed for user ${uid}:`, err);
    }
  }

  return { delivered };
}

async function sendPushToUser(
  uid: string,
  payload: PushPayload,
): Promise<{ delivered: number; skippedDisabled?: boolean }> {
  if (!uid) return { delivered: 0 };
  try {
    const userSnap = await db.collection('users').doc(uid).get();
    if (!userSnap.exists) return { delivered: 0 };
    return await deliverPushForUserDoc(
      uid,
      userSnap.data() as Record<string, unknown>,
      payload,
    );
  } catch (err) {
    console.error(`sendPushToUser failed for ${uid}:`, err);
    return { delivered: 0 };
  }
}

// Allow public HTTP access to Cloud Run so browser CORS preflights reach
// Firebase callable handlers (which enforce auth & admin roles internally).
const PUBLIC_CALLABLE_OPTIONS = { invoker: 'public' as const };

type OrderStatus =
  | 'pending'
  | 'accepted'
  | 'rejected'
  | 'processing'
  | 'on_the_way'
  | 'delivered'
  | 'cancelled';

const MIN_ORDER_AMOUNT = 7;
const FREE_DELIVERY_THRESHOLD = 7;
const STANDARD_DELIVERY_FEE = 2.5;
const FAST_DELIVERY_FEE = 2;
const FIRST_ORDER_DISCOUNT = 1;

type DeliverySpeed = 'standard' | 'fast';

const FAST_DELIVERY_ETA = 'Fast Delivery (Within 4 hours)';
const STANDARD_DELIVERY_ETA = 'Within 12 hours';
const DEFAULT_DISPATCH_COURIER_NAME = 'Anosh Dispatch';
const DEFAULT_DISPATCH_COURIER_PHONE = '+973 3925 5091';

const VEHICLE_TYPE_LABELS: Record<string, string> = {
  van: 'Van',
  bike: 'Bike',
  car: 'Car',
  pickup: 'Pickup',
};

function formatPartnerVehicleLabel(
  vehicleType?: unknown,
  vehiclePlate?: unknown,
): string | null {
  const typeKey = String(vehicleType ?? '')
    .trim()
    .toLowerCase();
  const typeLabel =
    VEHICLE_TYPE_LABELS[typeKey] ??
    (typeKey ? `${typeKey.charAt(0).toUpperCase()}${typeKey.slice(1)}` : '');
  const plate = String(vehiclePlate ?? '').trim();
  if (typeLabel && plate) return `${typeLabel} • ${plate}`;
  return typeLabel || plate || null;
}

function resolveOrderEtaAndWindow(
  status: OrderStatus,
  isFastOrder: boolean,
): { estimatedDelivery: string; deliveryWindow: string } {
  const meta = CUSTOMER_STEP_META[status];
  const isActiveStep =
    status === 'pending' ||
    status === 'accepted' ||
    status === 'processing' ||
    status === 'on_the_way';
  if (!isFastOrder || !isActiveStep) {
    return {
      estimatedDelivery: meta.eta,
      deliveryWindow: meta.window,
    };
  }
  return {
    estimatedDelivery:
      status === 'on_the_way' ? 'Arriving within 4 hours' : FAST_DELIVERY_ETA,
    deliveryWindow: FAST_DELIVERY_ETA,
  };
}

interface PendingOrderNotification {
  userId: string;
  notifId: string;
  orderNum: string;
  status: OrderStatus;
  title: string;
  message: string;
}

function queueOrderNotification(
  tx: FirebaseFirestore.Transaction,
  params: {
    ownerUid: string;
    orderId: string;
    orderNum: string;
    status: OrderStatus;
    title: string;
    message: string;
    iso: string;
  },
): PendingOrderNotification | null {
  if (!params.ownerUid) return null;
  const notifRef = db
    .collection('users')
    .doc(params.ownerUid)
    .collection('notifications')
    .doc();
  tx.set(notifRef, {
    id: notifRef.id,
    userId: params.ownerUid,
    orderId: params.orderId,
    orderNumber: params.orderNum,
    type: 'order',
    title: params.title,
    message: params.message,
    status: params.status,
    createdAt: params.iso,
    read: false,
  });
  return {
    userId: params.ownerUid,
    notifId: notifRef.id,
    orderNum: params.orderNum,
    status: params.status,
    title: params.title,
    message: params.message,
  };
}

async function dispatchOrderPushNotification(
  orderId: string,
  pending: PendingOrderNotification | null,
): Promise<void> {
  if (!pending) return;
  await sendPushToUser(pending.userId, {
    title: pending.title,
    body: pending.message,
    data: {
      notificationId: pending.notifId,
      orderId,
      orderNumber: pending.orderNum,
      type: 'order',
      status: pending.status,
    },
  });
}

const ALLOWED_BOOTSTRAP_ADMIN_EMAILS = new Set<string>([
  'anoshtrading@gmail.com',
]);

const CUSTOMER_STEP_META: Record<
  OrderStatus,
  { title: string; description: string; eta: string; window: string }
> = {
  pending: {
    title: 'Pending',
    description:
      'Your Cash on Delivery order is awaiting confirmation from Anosh Dispatch.',
    eta: STANDARD_DELIVERY_ETA,
    window: STANDARD_DELIVERY_ETA,
  },
  accepted: {
    title: 'Confirmed',
    description: 'Your Cash on Delivery order has been confirmed for dispatch.',
    eta: STANDARD_DELIVERY_ETA,
    window: STANDARD_DELIVERY_ETA,
  },
  rejected: {
    title: 'Order Rejected',
    description: 'Your order could not be fulfilled and was rejected by Anosh Dispatch.',
    eta: 'Rejected',
    window: 'Rejected',
  },
  processing: {
    title: 'Processing',
    description:
      'Sealed water jars and chilled items are being packed for delivery.',
    eta: 'Preparing at Anosh Hub',
    window: STANDARD_DELIVERY_ETA,
  },
  on_the_way: {
    title: 'On the Way',
    description: 'Your delivery courier is on the way to your doorstep.',
    eta: 'Arriving soon',
    window: STANDARD_DELIVERY_ETA,
  },
  delivered: {
    title: 'Delivered',
    description: 'Order delivered and Cash on Delivery settled. Stay hydrated!',
    eta: 'Delivered',
    window: 'Delivered',
  },
  cancelled: {
    title: 'Order Cancelled',
    description: 'Order was cancelled before courier dispatch.',
    eta: 'Cancelled',
    window: 'Cancelled',
  },
};

const VALID_STATUSES = new Set<OrderStatus>([
  'pending',
  'accepted',
  'rejected',
  'processing',
  'on_the_way',
  'delivered',
  'cancelled',
]);

async function assertAdminCaller(
  auth: { uid: string; token: Record<string, unknown> } | undefined,
): Promise<string> {
  if (!auth) {
    throw new HttpsError('unauthenticated', 'Sign in required.');
  }
  if (auth.token.admin === true || auth.token.role === 'admin') {
    return auth.uid;
  }
  const userSnap = await db.collection('users').doc(auth.uid).get();
  if (userSnap.exists && userSnap.data()?.role === 'admin') {
    return auth.uid;
  }
  throw new HttpsError('permission-denied', 'Admin privileges required.');
}

interface CartOrderInput {
  productId: string;
  variationId: string;
  quantity: number;
}

interface VariationRecord {
  id: string;
  brand: string;
  volume: string;
  sizeLabel: string;
  price: number;
  originalPrice?: number;
  stock: number;
  sku: string;
}

/**
 * Grants Admin claims to verified store owner email (`anoshtrading@gmail.com`).
 */
export const claimOwnerAdminRole = onCall(PUBLIC_CALLABLE_OPTIONS, async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Sign in first.');
  }
  const email = String(request.auth.token.email ?? '').trim().toLowerCase();
  if (!ALLOWED_BOOTSTRAP_ADMIN_EMAILS.has(email)) {
    throw new HttpsError(
      'permission-denied',
      'Only authorized store owner accounts can claim initial admin access.',
    );
  }

  await adminAuth.setCustomUserClaims(request.auth.uid, {
    admin: true,
    role: 'admin',
  });

  await db
    .collection('users')
    .doc(request.auth.uid)
    .set(
      {
        id: request.auth.uid,
        email,
        fullName: String(request.auth.token.name ?? 'Anosh Trading Admin'),
        role: 'admin',
        notificationsEnabled: true,
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    );

  return { ok: true, role: 'admin', email };
});

/**
 * Allows an active admin to grant or revoke admin access by email.
 */
export const setUserAdminRole = onCall(PUBLIC_CALLABLE_OPTIONS, async (request) => {
  await assertAdminCaller(request.auth);
  const email = String(request.data?.email ?? '').trim().toLowerCase();
  const makeAdmin = Boolean(request.data?.makeAdmin);
  if (!email) {
    throw new HttpsError('invalid-argument', 'Target email is required.');
  }
  const targetUser = await adminAuth.getUserByEmail(email);
  await adminAuth.setCustomUserClaims(targetUser.uid, {
    admin: makeAdmin,
    role: makeAdmin ? 'admin' : 'customer',
  });
  await db
    .collection('users')
    .doc(targetUser.uid)
    .set(
      {
        role: makeAdmin ? 'admin' : 'customer',
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    );
  return { ok: true, uid: targetUser.uid, email, role: makeAdmin ? 'admin' : 'customer' };
});

/**
 * Atomically validates products, minimum BD 7 order value, and stock, then
 * creates a new Cash on Delivery order and customer notification.
 */
export const placeOrder = onCall(PUBLIC_CALLABLE_OPTIONS, async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Please sign in to place an order.');
  }
  const uid = request.auth.uid;
  const data = request.data as {
    customerName?: string;
    customerEmail?: string;
    customerPhone?: string;
    deliveryNotes?: string;
    deliverySpeed?: DeliverySpeed;
    address?: {
      id: string;
      label: string;
      customLabel?: string;
      flatNo?: string;
      houseBuilding?: string;
      roadStreet?: string;
      area?: string;
      country?: string;
      houseNumber?: string;
      floorNumber?: string;
      buildingStreet?: string;
      recipientName: string;
      phone: string;
      street: string;
      city: string;
      postalCode?: string;
      landmark?: string;
      photoUri?: string;
      isDefault?: boolean;
    };
    items?: CartOrderInput[];
  };

  if (!data?.address || !Array.isArray(data.items) || data.items.length === 0) {
    throw new HttpsError('invalid-argument', 'Address and cart items are required.');
  }
  const customerAddress = data.address;
  const rawItems = data.items;
  const iso = new Date().toISOString();

  type PlacedOrderItem = OrderEmailItem & {
    category?: string;
    imageKey: string;
    imageUrl: string | null;
    variationId: string;
  };

  const result = await db.runTransaction(async (tx) => {
    const counterRef = db.collection('counters').doc('orders');
    const counterSnap = await tx.get(counterRef);
    const priorOrdersSnap = await tx.get(
      db.collection('orders').where('userId', '==', uid).limit(20),
    );
    const nextSeq =
      typeof counterSnap.data()?.seq === 'number'
        ? (counterSnap.data()!.seq as number) + 1
        : 1049;

    const hasPriorActiveOrCompletedOrder = priorOrdersSnap.docs.some((d) => {
      const st = String(d.data().status ?? '');
      return st !== 'cancelled' && st !== 'rejected';
    });

    const productRefs = rawItems.map((i) =>
      db.collection('products').doc(i.productId),
    );
    const productSnaps = await Promise.all(productRefs.map((ref) => tx.get(ref)));

    let subtotal = 0;
    let savings = 0;
    const orderItems: PlacedOrderItem[] = [];
    const productUpdates: Array<{
      ref: FirebaseFirestore.DocumentReference;
      variations: VariationRecord[];
    }> = [];

    for (let idx = 0; idx < rawItems.length; idx += 1) {
      const reqItem = rawItems[idx];
      const qty = Math.max(1, Math.floor(Number(reqItem.quantity) || 0));
      const pSnap = productSnaps[idx];
      if (!pSnap.exists) {
        throw new HttpsError(
          'not-found',
          `Product ${reqItem.productId} no longer exists.`,
        );
      }
      const pData = pSnap.data()!;
      const variations = (pData.variations ?? []) as VariationRecord[];
      const varIdx = variations.findIndex((v) => v.id === reqItem.variationId);
      if (varIdx === -1) {
        throw new HttpsError(
          'not-found',
          `Selected option for ${pData.name} is unavailable.`,
        );
      }
      const chosen = variations[varIdx];
      if (chosen.stock < qty) {
        throw new HttpsError(
          'failed-precondition',
          `Insufficient stock for ${pData.name} (${chosen.sizeLabel}).`,
        );
      }

      subtotal += chosen.price * qty;
      if (chosen.originalPrice && chosen.originalPrice > chosen.price) {
        savings += (chosen.originalPrice - chosen.price) * qty;
      }

      const updatedVariations = variations.map((v, vIndex) =>
        vIndex === varIdx ? { ...v, stock: Math.max(0, v.stock - qty) } : v,
      );
      productUpdates.push({ ref: productRefs[idx], variations: updatedVariations });

      orderItems.push({
        productId: pSnap.id,
        productName: pData.name,
        category: String(pData.category ?? 'offers'),
        imageKey: pData.imageKey,
        imageUrl: pData.imageUrl ?? null,
        variationId: chosen.id,
        brand: chosen.brand,
        volume: chosen.volume,
        sizeLabel: chosen.sizeLabel,
        unitPrice: chosen.price,
        quantity: qty,
      });
    }

    subtotal = Number(subtotal.toFixed(3));
    savings = Number(savings.toFixed(3));
    if (subtotal < MIN_ORDER_AMOUNT) {
      throw new HttpsError(
        'failed-precondition',
        `Minimum order value is BD ${MIN_ORDER_AMOUNT.toFixed(3)}.`,
      );
    }

    const deliverySpeed: DeliverySpeed =
      data.deliverySpeed === 'fast' ? 'fast' : 'standard';
    const isFastDelivery = deliverySpeed === 'fast';
    const baseDeliveryFee =
      subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : STANDARD_DELIVERY_FEE;
    const deliveryFee = Number(
      (baseDeliveryFee + (isFastDelivery ? FAST_DELIVERY_FEE : 0)).toFixed(3),
    );
    const deliveryEta = isFastDelivery
      ? FAST_DELIVERY_ETA
      : STANDARD_DELIVERY_ETA;
    const firstOrderDiscount =
      !hasPriorActiveOrCompletedOrder && subtotal > 0
        ? Number(Math.min(subtotal, FIRST_ORDER_DISCOUNT).toFixed(3))
        : 0;
    const total = Math.max(
      0,
      Number((subtotal - firstOrderDiscount + deliveryFee).toFixed(3)),
    );
    const year = new Date().getFullYear();
    const orderNumber = `AN-${year}-${nextSeq}`;
    const orderRef = db.collection('orders').doc();
    const notifRef = db
      .collection('users')
      .doc(uid)
      .collection('notifications')
      .doc();

    const step = CUSTOMER_STEP_META.accepted;
    const areaVal = String(
      customerAddress.area || customerAddress.city || 'Kingdom of Bahrain',
    ).trim();
    const formattedAddressLines = formatOrderAddressLines(customerAddress);
    const streetSummary =
      String(customerAddress.street ?? '').trim() ||
      formattedAddressLines.slice(0, -2).join(', ');
    const normalizedAddress = {
      ...customerAddress,
      area: String(customerAddress.area ?? areaVal).trim(),
      country:
        String(customerAddress.country ?? '').trim() || BAHRAIN_COUNTRY,
      city: areaVal,
      street: streetSummary,
      postalCode: String(customerAddress.postalCode ?? ''),
    };
    const orderDoc = {
      id: orderRef.id,
      orderNumber,
      userId: uid,
      customerId: uid,
      customerName:
        (data.customerName ?? customerAddress.recipientName ?? 'Customer').trim(),
      customerEmail:
        (data.customerEmail ?? String(request.auth?.token.email ?? '')).trim(),
      customerPhone:
        (data.customerPhone ?? customerAddress.phone ?? '').trim(),
      deliveryNotes: data.deliveryNotes?.trim() || null,
      deliverySpeed,
      address: normalizedAddress,
      city: areaVal,
      addressLine: formattedAddressLines.join(', '),
      items: orderItems,
      paymentMethod: 'cash_on_delivery',
      subtotal,
      deliveryFee,
      discount: savings,
      firstOrderDiscount,
      total,
      status: 'accepted' as OrderStatus,
      estimatedDelivery: deliveryEta,
      deliveryWindow: deliveryEta,
      courierName: DEFAULT_DISPATCH_COURIER_NAME,
      courierPhone: DEFAULT_DISPATCH_COURIER_PHONE,
      createdAt: iso,
      updatedAt: iso,
      timeline: [
        {
          status: 'accepted' as OrderStatus,
          title: step.title,
          description: step.description,
          timestamp: iso,
        },
      ],
    };

    const notifDoc = {
      id: notifRef.id,
      userId: uid,
      orderId: orderRef.id,
      orderNumber,
      type: 'order',
      title: `Order ${orderNumber} Confirmed`,
      message: `Your Cash on Delivery order (${orderItems.length} item${orderItems.length === 1 ? '' : 's'}) totaling BD ${total.toFixed(3)} is confirmed.`,
      status: 'accepted' as OrderStatus,
      createdAt: iso,
      read: false,
    };

    const catRevIncrements: Record<string, FieldValue> = {};
    const catTotals = new Map<string, number>();
    for (const oi of orderItems as Array<{ category?: string; unitPrice: number; quantity: number }>) {
      const catKey = String(oi.category ?? 'offers').trim() || 'offers';
      catTotals.set(catKey, (catTotals.get(catKey) ?? 0) + oi.unitPrice * oi.quantity);
    }
    for (const [catKey, amt] of catTotals.entries()) {
      catRevIncrements[catKey] = FieldValue.increment(Number(amt.toFixed(3)));
    }
    const analyticsRef = db.collection('analytics').doc('summary');
    const userSummaryRef = db.collection('users').doc(uid);

    tx.set(counterRef, { seq: nextSeq }, { merge: true });
    for (const upd of productUpdates) {
      tx.update(upd.ref, { variations: upd.variations, updatedAt: iso });
    }
    tx.set(orderRef, orderDoc);
    tx.set(notifRef, notifDoc);
    tx.set(
      analyticsRef,
      {
        totalOrders: FieldValue.increment(1),
        nonCancelledOrders: FieldValue.increment(1),
        totalRevenue: FieldValue.increment(total),
        ...(subtotal >= FREE_DELIVERY_THRESHOLD || deliveryFee === 0
          ? { freeDeliveryOrders: FieldValue.increment(1) }
          : {}),
        ...(Object.keys(catRevIncrements).length > 0
          ? { revenueByCategory: catRevIncrements }
          : {}),
        updatedAt: iso,
      },
      { merge: true },
    );
    tx.set(
      userSummaryRef,
      {
        ordersCount: FieldValue.increment(1),
        totalSpend: FieldValue.increment(total),
        lastOrderNumber: orderNumber,
        emailLower: orderDoc.customerEmail.toLowerCase(),
        fullNameLower: orderDoc.customerName.toLowerCase(),
        updatedAt: iso,
      },
      { merge: true },
    );

    return { order: orderDoc, notification: notifDoc };
  });

  // Clear persisted cart subcollection items
  const cartSnap = await db.collection('users').doc(uid).collection('cart').get();
  if (!cartSnap.empty) {
    const batch = db.batch();
    cartSnap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }

  const emailPayload: NewOrderEmailPayload = result.order;
  const [emailNotification] = await Promise.all([
    sendNewOrderAdminEmail(emailPayload),
    sendPushToUser(uid, {
      title: result.notification.title,
      body: result.notification.message,
      data: {
        notificationId: result.notification.id,
        orderId: result.order.id,
        orderNumber: result.order.orderNumber,
        type: 'order',
        status: 'accepted',
      },
    }),
  ]);
  await db
    .collection('orders')
    .doc(result.order.id)
    .update({ emailNotification })
    .catch((err) => {
      console.error('Failed to record emailNotification metadata:', err);
    });

  return {
    ...result,
    order: {
      ...result.order,
      emailNotification,
    },
  };
});

/**
 * Restores product variation stock once for all items in a cancelled/rejected order.
 */
async function restoreOrderInventory(
  tx: FirebaseFirestore.Transaction,
  order: FirebaseFirestore.DocumentData,
  iso: string,
): Promise<void> {
  const items = (order.items ?? []) as Array<{
    productId: string;
    variationId: string;
    quantity: number;
  }>;

  const restoreByProduct = new Map<string, Map<string, number>>();
  for (const item of items) {
    const pid = String(item.productId ?? '').trim();
    const vid = String(item.variationId ?? '').trim();
    const qty = Math.max(0, Number(item.quantity) || 0);
    if (!pid || !vid || qty <= 0) continue;
    const perVar = restoreByProduct.get(pid) ?? new Map<string, number>();
    perVar.set(vid, (perVar.get(vid) ?? 0) + qty);
    restoreByProduct.set(pid, perVar);
  }

  if (restoreByProduct.size === 0) return;

  const productRefs = Array.from(restoreByProduct.keys()).map((pid) =>
    db.collection('products').doc(pid),
  );
  const productSnaps = await Promise.all(productRefs.map((ref) => tx.get(ref)));

  productSnaps.forEach((pSnap, idx) => {
    if (!pSnap.exists) return;
    const perVar = restoreByProduct.get(pSnap.id);
    if (!perVar) return;
    const variations = (pSnap.data()?.variations ?? []) as VariationRecord[];
    const nextVariations = variations.map((v) => {
      const delta = perVar.get(v.id) ?? 0;
      return delta > 0 ? { ...v, stock: v.stock + delta } : v;
    });
    tx.update(productRefs[idx], { variations: nextVariations, updatedAt: iso });
  });
}

/**
 * Submits a customer cancellation request prior to courier dispatch (`pending`,
 * `accepted`, `processing`), putting the order into `Cancellation in Review`
 * until an Anosh store administrator reviews and cancels the order.
 */
export const cancelOrder = onCall(PUBLIC_CALLABLE_OPTIONS, async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Please sign in.');
  }
  const orderId = String(request.data?.orderId ?? '').trim();
  if (!orderId) {
    throw new HttpsError('invalid-argument', 'orderId is required.');
  }

  const callerIsAdmin =
    request.auth.token.admin === true ||
    request.auth.token.role === 'admin' ||
    (await db.collection('users').doc(request.auth.uid).get()).data()?.role === 'admin';

  const iso = new Date().toISOString();

  const reviewResult = await db.runTransaction(async (tx) => {
    const orderRef = db.collection('orders').doc(orderId);
    const orderSnap = await tx.get(orderRef);
    if (!orderSnap.exists) {
      throw new HttpsError('not-found', 'Order not found.');
    }
    const order = orderSnap.data()!;
    const ownerUid = String(order.userId ?? order.customerId ?? '');
    if (!callerIsAdmin && ownerUid !== request.auth!.uid) {
      throw new HttpsError('permission-denied', 'Cannot cancel another user order.');
    }
    if (
      order.status !== 'pending' &&
      order.status !== 'accepted' &&
      order.status !== 'processing'
    ) {
      throw new HttpsError(
        'failed-precondition',
        'Orders already on the way or completed cannot be cancelled.',
      );
    }
    if (order.cancellationRequested === true) {
      throw new HttpsError(
        'failed-precondition',
        'Cancellation request is already in review.',
      );
    }

    const currentStatus = String(order.status ?? 'pending') as OrderStatus;
    const orderNum = String(order.orderNumber ?? orderRef.id);
    const timeline = Array.isArray(order.timeline) ? [...order.timeline] : [];
    timeline.push({
      status: currentStatus,
      title: 'Cancellation in Review',
      description:
        'Customer requested order cancellation. Awaiting Anosh admin approval.',
      timestamp: iso,
    });

    tx.update(orderRef, {
      cancellationRequested: true,
      cancellationRequestedAt: iso,
      cancellationStatus: 'in_review',
      updatedAt: iso,
      timeline,
    });

    let notifPayload: {
      userId: string;
      notifId: string;
      orderNum: string;
      title: string;
      message: string;
      status: OrderStatus;
    } | null = null;

    if (ownerUid) {
      const notifRef = db
        .collection('users')
        .doc(ownerUid)
        .collection('notifications')
        .doc();
      const title = `Order ${orderNum}: Cancellation in Review`;
      const message =
        'Your cancellation request has been sent to Anosh admin for review.';
      tx.set(notifRef, {
        id: notifRef.id,
        userId: ownerUid,
        orderId: orderRef.id,
        orderNumber: orderNum,
        type: 'order',
        title,
        message,
        status: currentStatus,
        createdAt: iso,
        read: false,
      });
      notifPayload = {
        userId: ownerUid,
        notifId: notifRef.id,
        orderNum,
        title,
        message,
        status: currentStatus,
      };
    }

    return {
      notifPayload,
      emailPayload: {
        orderId: orderRef.id,
        orderNumber: orderNum,
        customerName: String(order.customerName ?? 'Customer'),
        customerPhone: String(order.customerPhone ?? ''),
        customerEmail: String(order.customerEmail ?? ''),
        total: Number(order.total ?? 0),
        currentStatus,
        requestedAt: iso,
      },
    };
  });

  await Promise.all([
    reviewResult.notifPayload
      ? sendPushToUser(reviewResult.notifPayload.userId, {
          title: reviewResult.notifPayload.title,
          body: reviewResult.notifPayload.message,
          data: {
            notificationId: reviewResult.notifPayload.notifId,
            orderId,
            orderNumber: reviewResult.notifPayload.orderNum,
            type: 'order',
            status: reviewResult.notifPayload.status,
          },
        })
      : Promise.resolve(),
    sendCancellationRequestAdminEmail(reviewResult.emailPayload),
  ]);

  return { ok: true, cancellationStatus: 'in_review' };
});

/**
 * Admin-only order status mutation (`pending`, `accepted`, `rejected`,
 * `processing`, `on_the_way`, `delivered`, `cancelled`) and cancellation resolution.
 */
export const adminUpdateOrderStatus = onCall(PUBLIC_CALLABLE_OPTIONS, async (request) => {
  await assertAdminCaller(request.auth);
  const orderId = String(request.data?.orderId ?? '').trim();
  const nextStatus = String(request.data?.status ?? '').trim() as OrderStatus;
  const dismissCancellationRequest = Boolean(
    request.data?.dismissCancellationRequest,
  );
  const courierName =
    typeof request.data?.courierName === 'string'
      ? request.data.courierName.trim()
      : undefined;

  if (!orderId || !VALID_STATUSES.has(nextStatus)) {
    throw new HttpsError('invalid-argument', 'Valid orderId and status are required.');
  }

  const iso = new Date().toISOString();
  const meta = CUSTOMER_STEP_META[nextStatus];

  const statusNotify = await db.runTransaction(async (tx) => {
    const orderRef = db.collection('orders').doc(orderId);
    const orderSnap = await tx.get(orderRef);
    if (!orderSnap.exists) {
      throw new HttpsError('not-found', 'Order not found.');
    }
    const order = orderSnap.data()!;
    const prevStatus = String(order.status ?? 'accepted') as OrderStatus;
    const hadCancelRequest = Boolean(order.cancellationRequested);

    // Restore stock if admin rejects or cancels an active order
    if (
      (nextStatus === 'rejected' || nextStatus === 'cancelled') &&
      prevStatus !== 'rejected' &&
      prevStatus !== 'cancelled' &&
      prevStatus !== 'delivered'
    ) {
      await restoreOrderInventory(tx, order, iso);
    }

    const timeline = Array.isArray(order.timeline) ? [...order.timeline] : [];
    const statusChanged = prevStatus !== nextStatus;
    const resolvingCancelRequest =
      hadCancelRequest &&
      (nextStatus === 'cancelled' ||
        nextStatus === 'rejected' ||
        nextStatus === 'on_the_way' ||
        nextStatus === 'delivered' ||
        dismissCancellationRequest);

    const isFastOrder = order.deliverySpeed === 'fast';
    const etaFields = resolveOrderEtaAndWindow(nextStatus, isFastOrder);
    const assignedCourierName =
      courierName || String(order.courierName ?? DEFAULT_DISPATCH_COURIER_NAME);
    const assignedCourierPhone = String(
      order.courierPhone ?? DEFAULT_DISPATCH_COURIER_PHONE,
    );
    const hasNamedPartner =
      Boolean(order.assignedPartnerId) ||
      (assignedCourierName.length > 0 &&
        assignedCourierName !== DEFAULT_DISPATCH_COURIER_NAME);

    const statusDescription =
      nextStatus === 'cancelled' && hadCancelRequest
        ? 'Cancellation request approved by Anosh admin.'
        : nextStatus === 'on_the_way' && hasNamedPartner
          ? `${assignedCourierName} is on the way to your doorstep (${assignedCourierPhone}).`
          : meta.description;

    if (statusChanged) {
      timeline.push({
        status: nextStatus,
        title: meta.title,
        description: statusDescription,
        timestamp: iso,
      });
    } else if (dismissCancellationRequest && hadCancelRequest) {
      timeline.push({
        status: prevStatus,
        title: 'Cancellation Request Declined',
        description:
          'Your order is continuing as scheduled with Anosh Dispatch.',
        timestamp: iso,
      });
    }

    const nextCancelPatch =
      nextStatus === 'cancelled'
        ? {
            cancellationRequested: false,
            cancellationStatus: hadCancelRequest
              ? 'approved'
              : (order.cancellationStatus ?? 'none'),
          }
        : resolvingCancelRequest
          ? {
              cancellationRequested: false,
              cancellationStatus: 'declined',
            }
          : {};

    tx.update(orderRef, {
      status: nextStatus,
      ...(courierName ? { courierName } : {}),
      ...nextCancelPatch,
      ...etaFields,
      updatedAt: iso,
      timeline,
    });

    const ownerUid = String(order.userId ?? order.customerId ?? '');
    if (statusChanged) {
      const wasTerminalCancel =
        prevStatus === 'cancelled' || prevStatus === 'rejected';
      const isTerminalCancel =
        nextStatus === 'cancelled' || nextStatus === 'rejected';
      const wasDelivered = prevStatus === 'delivered';
      const isDelivered = nextStatus === 'delivered';
      const orderTotalNum = Number(order.total ?? 0);
      const orderSubtotalNum = Number(order.subtotal ?? 0);
      const orderFeeNum = Number(order.deliveryFee ?? 0);
      const isFreeDel = orderSubtotalNum >= FREE_DELIVERY_THRESHOLD || orderFeeNum === 0;
      const analyticsPatch: Record<string, unknown> = { updatedAt: iso };

      if (wasDelivered !== isDelivered) {
        analyticsPatch.deliveredOrders = FieldValue.increment(isDelivered ? 1 : -1);
      }
      if (wasTerminalCancel !== isTerminalCancel) {
        const sign = isTerminalCancel ? -1 : 1;
        analyticsPatch.nonCancelledOrders = FieldValue.increment(sign);
        analyticsPatch.cancelledOrders = FieldValue.increment(-sign);
        analyticsPatch.totalRevenue = FieldValue.increment(
          Number((sign * orderTotalNum).toFixed(3)),
        );
        if (isFreeDel) {
          analyticsPatch.freeDeliveryOrders = FieldValue.increment(sign);
        }
        const rawItems = Array.isArray(order.items) ? order.items : [];
        const catDeltas = new Map<string, number>();
        for (const item of rawItems as Array<{
          category?: string;
          unitPrice?: number;
          quantity?: number;
        }>) {
          const catKey = String(item.category ?? '').trim();
          if (!catKey) continue;
          const delta = Number(item.unitPrice ?? 0) * Number(item.quantity ?? 0);
          catDeltas.set(catKey, (catDeltas.get(catKey) ?? 0) + delta);
        }
        if (catDeltas.size > 0) {
          const catRevPatch: Record<string, FieldValue> = {};
          for (const [k, amt] of catDeltas.entries()) {
            catRevPatch[k] = FieldValue.increment(Number((sign * amt).toFixed(3)));
          }
          analyticsPatch.revenueByCategory = catRevPatch;
        }
        if (ownerUid) {
          tx.set(
            db.collection('users').doc(ownerUid),
            {
              ordersCount: FieldValue.increment(sign),
              totalSpend: FieldValue.increment(
                Number((sign * orderTotalNum).toFixed(3)),
              ),
              updatedAt: iso,
            },
            { merge: true },
          );
        }
      }
      if (Object.keys(analyticsPatch).length > 1) {
        tx.set(db.collection('analytics').doc('summary'), analyticsPatch, {
          merge: true,
        });
      }
    }

    if (statusChanged || (dismissCancellationRequest && hadCancelRequest)) {
      const orderNum = String(order.orderNumber ?? orderRef.id);
      const title =
        !statusChanged && dismissCancellationRequest
          ? `Order ${orderNum}: Cancellation Declined`
          : `Order ${orderNum}: ${meta.title}`;
      const message =
        !statusChanged && dismissCancellationRequest
          ? 'Your order is continuing as scheduled with Anosh Dispatch.'
          : nextStatus === 'cancelled' && hadCancelRequest
            ? 'Your cancellation request was approved and stock has been released.'
            : statusDescription;
      return queueOrderNotification(tx, {
        ownerUid,
        orderId: orderRef.id,
        orderNum,
        status: nextStatus,
        title,
        message,
        iso,
      });
    }
    return null;
  });

  await dispatchOrderPushNotification(orderId, statusNotify);

  return { ok: true, status: nextStatus };
});

/**
 * Admin-only callable to assign, reassign, or unassign a delivery partner
 * for an active order, with optional one-click dispatch to `on_the_way` and
 * customer notification/timeline updates.
 */
export const adminAssignDeliveryPartner = onCall(
  PUBLIC_CALLABLE_OPTIONS,
  async (request) => {
    const adminUid = await assertAdminCaller(request.auth);
    const orderId = String(request.data?.orderId ?? '').trim();
    const rawPartnerId = request.data?.partnerId;
    const partnerId =
      typeof rawPartnerId === 'string' ? rawPartnerId.trim() : '';
    const dispatchNow = Boolean(request.data?.dispatchNow);
    const notifyCustomer = Boolean(request.data?.notifyCustomer);

    if (!orderId) {
      throw new HttpsError('invalid-argument', 'orderId is required.');
    }
    if (dispatchNow && !partnerId) {
      throw new HttpsError(
        'invalid-argument',
        'Select a delivery partner before dispatching an order.',
      );
    }

    const iso = new Date().toISOString();

    const assignResult = await db.runTransaction(async (tx) => {
      const orderRef = db.collection('orders').doc(orderId);
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists) {
        throw new HttpsError('not-found', 'Order not found.');
      }

      const order = orderSnap.data()!;
      const prevStatus = String(order.status ?? 'accepted') as OrderStatus;
      if (
        prevStatus === 'delivered' ||
        prevStatus === 'rejected' ||
        prevStatus === 'cancelled'
      ) {
        throw new HttpsError(
          'failed-precondition',
          'Cannot change delivery partner on a completed or closed order.',
        );
      }

      if (!partnerId) {
        tx.update(orderRef, {
          assignedPartnerId: null,
          courierName: DEFAULT_DISPATCH_COURIER_NAME,
          courierPhone: DEFAULT_DISPATCH_COURIER_PHONE,
          courierVehicle: null,
          assignedAt: null,
          assignedBy: null,
          updatedAt: iso,
        });
        return {
          status: prevStatus,
          courierName: DEFAULT_DISPATCH_COURIER_NAME,
          courierPhone: DEFAULT_DISPATCH_COURIER_PHONE,
          pendingNotif: null as PendingOrderNotification | null,
        };
      }

      const partnerRef = db.collection('deliveryPartners').doc(partnerId);
      const partnerSnap = await tx.get(partnerRef);
      if (!partnerSnap.exists) {
        throw new HttpsError('not-found', 'Delivery partner not found.');
      }
      const partner = partnerSnap.data()!;
      if (partner.active === false) {
        throw new HttpsError(
          'failed-precondition',
          'This delivery partner is paused. Activate them first to assign orders.',
        );
      }

      const partnerName = String(partner.name ?? '').trim();
      const partnerPhone = String(partner.phone ?? '').trim();
      if (!partnerName || !partnerPhone) {
        throw new HttpsError(
          'failed-precondition',
          'Selected delivery partner is missing name or phone.',
        );
      }
      const courierVehicle = formatPartnerVehicleLabel(
        partner.vehicleType,
        partner.vehiclePlate,
      );

      const timeline = Array.isArray(order.timeline) ? [...order.timeline] : [];
      const prevPartnerId = String(order.assignedPartnerId ?? '').trim();
      const partnerChanged = prevPartnerId !== partnerId;
      const shouldDispatch = dispatchNow && prevStatus !== 'on_the_way';
      const nextStatus: OrderStatus = shouldDispatch ? 'on_the_way' : prevStatus;
      const hadCancelRequest = Boolean(order.cancellationRequested);
      const isFastOrder = order.deliverySpeed === 'fast';
      const etaFields = shouldDispatch
        ? resolveOrderEtaAndWindow('on_the_way', isFastOrder)
        : {};

      const orderNum = String(order.orderNumber ?? orderRef.id);
      const ownerUid = String(order.userId ?? order.customerId ?? '');
      let pendingNotif: PendingOrderNotification | null = null;

      if (shouldDispatch) {
        const dispatchDesc = `${partnerName} is on the way to your doorstep (${partnerPhone}).`;
        timeline.push({
          status: 'on_the_way',
          title: CUSTOMER_STEP_META.on_the_way.title,
          description: dispatchDesc,
          timestamp: iso,
        });
        pendingNotif = queueOrderNotification(tx, {
          ownerUid,
          orderId: orderRef.id,
          orderNum,
          status: 'on_the_way',
          title: `Order ${orderNum}: ${CUSTOMER_STEP_META.on_the_way.title}`,
          message: dispatchDesc,
          iso,
        });
      } else if (partnerChanged) {
        const assignDesc = `${partnerName} (${partnerPhone}) has been assigned to deliver your order.`;
        timeline.push({
          status: prevStatus,
          title: 'Delivery Partner Assigned',
          description: assignDesc,
          timestamp: iso,
        });
        if (notifyCustomer) {
          pendingNotif = queueOrderNotification(tx, {
            ownerUid,
            orderId: orderRef.id,
            orderNum,
            status: prevStatus,
            title: `Order ${orderNum}: Delivery Partner Assigned`,
            message: assignDesc,
            iso,
          });
        }
      }

      tx.update(orderRef, {
        assignedPartnerId: partnerId,
        courierName: partnerName,
        courierPhone: partnerPhone,
        courierVehicle,
        assignedAt: iso,
        assignedBy: adminUid,
        ...(shouldDispatch ? { status: 'on_the_way' as OrderStatus } : {}),
        ...(shouldDispatch && hadCancelRequest
          ? {
              cancellationRequested: false,
              cancellationStatus: 'declined',
            }
          : {}),
        ...etaFields,
        updatedAt: iso,
        timeline,
      });

      return {
        status: nextStatus,
        courierName: partnerName,
        courierPhone: partnerPhone,
        pendingNotif,
      };
    });

    await dispatchOrderPushNotification(orderId, assignResult.pendingNotif);

    return {
      ok: true,
      status: assignResult.status,
      courierName: assignResult.courierName,
      courierPhone: assignResult.courierPhone,
    };
  },
);

function normalizePhoneMatchKey(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return '';
  return digits.length > 8 ? digits.slice(-8) : digits;
}

const RECOVERY_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Unauthenticated callable allowing a customer who lost Gmail access to submit
 * an account recovery request. Privately matches candidate records server-side
 * and always returns a neutral acknowledgement to prevent enumeration.
 */
export const submitAccountRecoveryRequest = onCall(
  PUBLIC_CALLABLE_OPTIONS,
  async (request) => {
    const fullName = String(request.data?.fullName ?? '')
      .trim()
      .slice(0, 120);
    const phone = String(request.data?.phone ?? '')
      .trim()
      .slice(0, 32);
    const oldEmail = String(request.data?.oldEmail ?? '')
      .trim()
      .toLowerCase()
      .slice(0, 160);
    const requestedNewEmail = String(request.data?.requestedNewEmail ?? '')
      .trim()
      .toLowerCase()
      .slice(0, 160);
    const notes = String(request.data?.notes ?? '')
      .trim()
      .slice(0, 500);

    if (!fullName) {
      throw new HttpsError('invalid-argument', 'Full name is required.');
    }

    const phoneDigits = phone.replace(/[^\d]/g, '');
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      throw new HttpsError(
        'invalid-argument',
        'Enter a valid phone number (7–15 digits).',
      );
    }

    if (oldEmail && !RECOVERY_EMAIL_REGEX.test(oldEmail)) {
      throw new HttpsError(
        'invalid-argument',
        'Old email address format is invalid.',
      );
    }

    if (requestedNewEmail && !RECOVERY_EMAIL_REGEX.test(requestedNewEmail)) {
      throw new HttpsError(
        'invalid-argument',
        'New email address format is invalid.',
      );
    }

    const phoneKey = normalizePhoneMatchKey(phone);
    const iso = new Date().toISOString();

    // Reuse recent pending ticket for same phone (anti-spam / 10-minute window)
    const existingPendingSnap = await db
      .collection('recoveryRequests')
      .where('normalizedPhone', '==', phoneKey)
      .get();
    const tenMinAgoMs = Date.now() - 10 * 60 * 1000;
    const recentPendingDoc = existingPendingSnap.docs.find((d) => {
      const data = d.data();
      const createdMs = Date.parse(String(data.createdAt ?? ''));
      return (
        data.status === 'pending' &&
        !Number.isNaN(createdMs) &&
        createdMs >= tenMinAgoMs
      );
    });

    if (recentPendingDoc) {
      await recentPendingDoc.ref.update({
        fullName,
        phone,
        oldEmail: oldEmail || null,
        requestedNewEmail: requestedNewEmail || null,
        notes: notes || null,
        updatedAt: iso,
      });
      return { ok: true, submittedAt: iso };
    }

    // Match non-admin customer privately on server by oldEmail or normalized phone tail
    const usersSnap = await db.collection('users').get();
    let matchedDoc: FirebaseFirestore.QueryDocumentSnapshot | null = null;
    for (const uDoc of usersSnap.docs) {
      const uData = uDoc.data();
      if (uData.role === 'admin') continue;
      const uEmail = String(uData.email ?? '').trim().toLowerCase();
      const uPhoneKey = normalizePhoneMatchKey(String(uData.phone ?? ''));
      if (oldEmail && uEmail && uEmail === oldEmail) {
        matchedDoc = uDoc;
        break;
      }
      if (phoneKey && uPhoneKey && uPhoneKey === phoneKey && !matchedDoc) {
        matchedDoc = uDoc;
      }
    }

    let matchedLastOrderNumber: string | null = null;
    if (matchedDoc) {
      const ordersSnap = await db
        .collection('orders')
        .where('userId', '==', matchedDoc.id)
        .get();
      if (!ordersSnap.empty) {
        const sorted = [...ordersSnap.docs].sort((a, b) =>
          String(b.data().createdAt ?? '').localeCompare(
            String(a.data().createdAt ?? ''),
          ),
        );
        matchedLastOrderNumber = String(sorted[0].data().orderNumber ?? '');
      }
    }

    const reqRef = db.collection('recoveryRequests').doc();
    const matchedData = matchedDoc?.data();
    const record = {
      id: reqRef.id,
      status: 'pending',
      fullName,
      phone,
      normalizedPhone: phoneKey,
      oldEmail: oldEmail || null,
      requestedNewEmail: requestedNewEmail || null,
      notes: notes || null,
      matchedUserId: matchedDoc?.id ?? null,
      matchedFullName: matchedData ? String(matchedData.fullName ?? '') : null,
      matchedEmail: matchedData ? String(matchedData.email ?? '') : null,
      matchedPhone: matchedData ? String(matchedData.phone ?? '') : null,
      matchedLastOrderNumber,
      createdAt: iso,
      updatedAt: iso,
    };

    await reqRef.set(record);

    const emailResult = await sendAccountRecoveryAdminEmail(record);
    await reqRef
      .update({
        adminEmailStatus: emailResult.status,
        adminEmailTo: emailResult.to,
      })
      .catch(() => {});

    return { ok: true, submittedAt: iso };
  },
);

/**
 * Admin-only callable to recover a verified customer account (update login
 * email and/or issue a one-time temporary password) or dismiss a request.
 */
export const adminRecoverUserAccount = onCall(
  PUBLIC_CALLABLE_OPTIONS,
  async (request) => {
    const adminUid = await assertAdminCaller(request.auth);
    const action =
      request.data?.action === 'dismiss' ? 'dismiss' : 'recover';
    const requestId = String(request.data?.requestId ?? '').trim();
    const targetUid = String(request.data?.targetUid ?? '').trim();
    const newEmailRaw = String(request.data?.newEmail ?? '')
      .trim()
      .toLowerCase();
    const temporaryPassword = String(
      request.data?.temporaryPassword ?? '',
    ).trim();
    const resolutionNote = String(request.data?.resolutionNote ?? '')
      .trim()
      .slice(0, 300);

    const iso = new Date().toISOString();
    const adminEmail = String(request.auth?.token?.email ?? '');

    if (action === 'dismiss') {
      if (!requestId) {
        throw new HttpsError(
          'invalid-argument',
          'requestId is required to dismiss a recovery request.',
        );
      }
      const reqRef = db.collection('recoveryRequests').doc(requestId);
      const reqSnap = await reqRef.get();
      if (!reqSnap.exists) {
        throw new HttpsError('not-found', 'Recovery request not found.');
      }
      await reqRef.update({
        status: 'dismissed',
        resolvedBy: adminUid,
        resolvedByEmail: adminEmail || null,
        resolvedAt: iso,
        updatedAt: iso,
        resolutionNote: resolutionNote || 'Dismissed by admin',
      });
      return { ok: true, action: 'dismissed' };
    }

    if (!targetUid) {
      throw new HttpsError('invalid-argument', 'Target customer UID is required.');
    }

    if (!newEmailRaw && !temporaryPassword) {
      throw new HttpsError(
        'invalid-argument',
        'Provide a new email address, a temporary password, or both.',
      );
    }

    if (newEmailRaw && !RECOVERY_EMAIL_REGEX.test(newEmailRaw)) {
      throw new HttpsError('invalid-argument', 'Enter a valid new email address.');
    }

    if (temporaryPassword && temporaryPassword.length < 6) {
      throw new HttpsError(
        'invalid-argument',
        'Temporary password must be at least 6 characters.',
      );
    }

    const userRef = db.collection('users').doc(targetUid);
    const [userSnap, authUser] = await Promise.all([
      userRef.get(),
      adminAuth.getUser(targetUid).catch(() => null),
    ]);

    if (!authUser) {
      throw new HttpsError('not-found', 'Firebase Auth customer user not found.');
    }

    if (
      userSnap.data()?.role === 'admin' ||
      authUser.customClaims?.admin === true ||
      authUser.customClaims?.role === 'admin'
    ) {
      throw new HttpsError(
        'permission-denied',
        'Customer recovery tool cannot modify administrator accounts.',
      );
    }

    const authUpdate: { email?: string; password?: string } = {};
    if (newEmailRaw && newEmailRaw !== (authUser.email ?? '').toLowerCase()) {
      authUpdate.email = newEmailRaw;
    }
    if (temporaryPassword) {
      authUpdate.password = temporaryPassword;
    }

    if (Object.keys(authUpdate).length > 0) {
      try {
        await adminAuth.updateUser(targetUid, authUpdate);
      } catch (err) {
        const code =
          typeof err === 'object' && err && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (code.includes('email-already-exists')) {
          throw new HttpsError(
            'already-exists',
            'That email address is already linked to another account.',
          );
        }
        throw new HttpsError(
          'internal',
          err instanceof Error
            ? err.message
            : 'Could not update Firebase Auth user credentials.',
        );
      }
    }

    const effectiveEmail = newEmailRaw || authUser.email || '';
    await userRef.set(
      {
        email: effectiveEmail,
        ...(temporaryPassword ? { mustChangePassword: true } : {}),
        lastRecoveredAt: iso,
        lastRecoveredBy: adminUid,
        updatedAt: iso,
      },
      { merge: true },
    );

    const notifRef = userRef.collection('notifications').doc();
    const supportTitle = 'Account Access Restored';
    const supportMsg = temporaryPassword
      ? 'Anosh Support reset your sign-in access. Open Profile to set your new personal password.'
      : `Your Anosh sign-in email was updated to ${effectiveEmail}.`;
    await notifRef.set({
      id: notifRef.id,
      userId: targetUid,
      orderId: '',
      orderNumber: 'SUPPORT',
      type: 'support',
      title: supportTitle,
      message: supportMsg,
      status: 'accepted',
      createdAt: iso,
      read: false,
    });

    await sendPushToUser(targetUid, {
      title: supportTitle,
      body: supportMsg,
      data: {
        notificationId: notifRef.id,
        orderId: '',
        orderNumber: 'SUPPORT',
        type: 'support',
      },
    });

    if (requestId) {
      await db
        .collection('recoveryRequests')
        .doc(requestId)
        .set(
          {
            status: 'resolved',
            resolvedBy: adminUid,
            resolvedByEmail: adminEmail || null,
            resolvedAt: iso,
            updatedAt: iso,
            resolutionNote:
              resolutionNote ||
              [
                newEmailRaw ? `Email -> ${newEmailRaw}` : '',
                temporaryPassword ? 'Temporary password issued' : '',
              ]
                .filter(Boolean)
                .join(' • '),
          },
          { merge: true },
        );
    }

    return {
      ok: true,
      action: 'recovered',
      uid: targetUid,
      email: effectiveEmail,
      passwordReset: Boolean(temporaryPassword),
    };
  },
);

/**
 * Admin-only callable to send an in-app inbox notification and native push
 * notification (FCM/Expo) to one customer or broadcast to all customers.
 */
export const adminSendNotification = onCall(
  PUBLIC_CALLABLE_OPTIONS,
  async (request) => {
    await assertAdminCaller(request.auth);

    const target = request.data?.target === 'user' ? 'user' : 'all';
    const targetUid = String(request.data?.targetUid ?? '').trim();
    const title = String(request.data?.title ?? '').trim().slice(0, 120);
    const message = String(request.data?.message ?? '').trim().slice(0, 500);
    const notifType =
      request.data?.type === 'support' ? 'support' : 'announcement';
    const categoryId = String(request.data?.categoryId ?? '').trim();

    if (!title || !message) {
      throw new HttpsError(
        'invalid-argument',
        'Notification title and message are required.',
      );
    }

    const iso = new Date().toISOString();

    if (target === 'user') {
      if (!targetUid) {
        throw new HttpsError(
          'invalid-argument',
          'Target customer ID is required.',
        );
      }
      const userRef = db.collection('users').doc(targetUid);
      const userSnap = await userRef.get();
      if (!userSnap.exists) {
        throw new HttpsError('not-found', 'Customer account not found.');
      }

      const notifRef = userRef.collection('notifications').doc();
      await notifRef.set({
        id: notifRef.id,
        userId: targetUid,
        orderId: '',
        orderNumber: notifType === 'support' ? 'SUPPORT' : '',
        type: notifType,
        ...(categoryId ? { categoryId } : {}),
        title,
        message,
        status: 'accepted',
        createdAt: iso,
        read: false,
      });

      const pushRes = await deliverPushForUserDoc(
        targetUid,
        userSnap.data() as Record<string, unknown>,
        {
          title,
          body: message,
          data: {
            notificationId: notifRef.id,
            orderId: '',
            orderNumber: notifType === 'support' ? 'SUPPORT' : '',
            type: notifType,
            categoryId,
          },
        },
      );

      return {
        ok: true,
        recipientCount: 1,
        pushedCount: pushRes.delivered > 0 ? 1 : 0,
      };
    }

    // Broadcast to all registered customer accounts
    const usersSnap = await db.collection('users').get();
    const targetDocs = usersSnap.docs.filter((d) => {
      if (d.id.startsWith('demo')) return false;
      const role = d.data()?.role;
      return !role || role === 'customer';
    });

    let recipientCount = 0;
    const notifRecords: Array<{
      uid: string;
      userData: Record<string, unknown>;
      notifId: string;
    }> = [];

    for (let i = 0; i < targetDocs.length; i += 350) {
      const chunk = targetDocs.slice(i, i + 350);
      const batch = db.batch();
      for (const userDoc of chunk) {
        const notifRef = userDoc.ref.collection('notifications').doc();
        batch.set(notifRef, {
          id: notifRef.id,
          userId: userDoc.id,
          orderId: '',
          orderNumber: '',
          type: notifType,
          ...(categoryId ? { categoryId } : {}),
          title,
          message,
          status: 'accepted',
          createdAt: iso,
          read: false,
        });
        notifRecords.push({
          uid: userDoc.id,
          userData: userDoc.data() as Record<string, unknown>,
          notifId: notifRef.id,
        });
        recipientCount += 1;
      }
      await batch.commit();
    }

    const pushResults = await Promise.allSettled(
      notifRecords.map((rec) =>
        deliverPushForUserDoc(rec.uid, rec.userData, {
          title,
          body: message,
          data: {
            notificationId: rec.notifId,
            orderId: '',
            orderNumber: '',
            type: notifType,
            categoryId,
          },
        }),
      ),
    );

    const pushedCount = pushResults.reduce((acc, r) => {
      if (r.status === 'fulfilled' && r.value.delivered > 0) return acc + 1;
      return acc;
    }, 0);

    return {
      ok: true,
      recipientCount,
      pushedCount,
    };
  },
);

/**
 * Customer-initiated permanent account deletion.
 * Anonymizes PII on historical orders, removes recovery tickets and Storage photos,
 * recursively deletes `users/{uid}` and subcollections, and deletes Firebase Auth user.
 */
export const deleteUserAccount = onCall(
  PUBLIC_CALLABLE_OPTIONS,
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Sign in required.');
    }

    const uid = request.auth.uid;
    const tokenEmail = String(request.auth.token.email ?? '')
      .trim()
      .toLowerCase();
    const userRef = db.collection('users').doc(uid);
    const userSnap = await userRef.get();
    const userData = userSnap.data() as Record<string, unknown> | undefined;
    const userRole = String(userData?.role ?? '');

    if (
      userRole === 'admin' ||
      request.auth.token.admin === true ||
      request.auth.token.role === 'admin' ||
      ALLOWED_BOOTSTRAP_ADMIN_EMAILS.has(tokenEmail)
    ) {
      throw new HttpsError(
        'failed-precondition',
        'Store administrator accounts cannot be deleted inside the customer app.',
      );
    }

    const iso = new Date().toISOString();

    // Scrub PII from order records while retaining non-personal accounting totals
    const [ordersByUserIdSnap, ordersByCustomerIdSnap] = await Promise.all([
      db.collection('orders').where('userId', '==', uid).get(),
      db.collection('orders').where('customerId', '==', uid).get(),
    ]);
    const orderDocsMap = new Map<string, FirebaseFirestore.QueryDocumentSnapshot>();
    ordersByUserIdSnap.docs.forEach((d) => orderDocsMap.set(d.id, d));
    ordersByCustomerIdSnap.docs.forEach((d) => orderDocsMap.set(d.id, d));
    const uniqueOrderDocs = Array.from(orderDocsMap.values());

    for (let i = 0; i < uniqueOrderDocs.length; i += 350) {
      const batch = db.batch();
      for (const ordDoc of uniqueOrderDocs.slice(i, i + 350)) {
        const ordData = ordDoc.data() as Record<string, unknown>;
        const addrObj = ordData.address as Record<string, unknown> | undefined;
        const areaVal = String(
          addrObj?.area ?? ordData.city ?? addrObj?.city ?? BAHRAIN_COUNTRY,
        );
        batch.update(ordDoc.ref, {
          userId: 'deleted_user',
          customerId: 'deleted_user',
          customerName: 'Deleted User',
          customerEmail: '',
          customerPhone: '',
          deliveryNotes: null,
          addressLine: 'Removed upon account deletion',
          address: {
            id: 'redacted',
            userId: 'deleted_user',
            label: 'Other',
            flatNo: '',
            houseBuilding: '',
            roadStreet: '',
            area: areaVal,
            country: BAHRAIN_COUNTRY,
            recipientName: 'Deleted User',
            phone: '',
            street: 'Removed upon account deletion',
            city: areaVal,
            postalCode: '',
            isDefault: false,
          },
          accountDeletedAt: iso,
          updatedAt: iso,
        });
      }
      await batch.commit();
    }

    // Delete any account recovery requests linked to this account
    const recMap = new Map<string, FirebaseFirestore.QueryDocumentSnapshot>();
    const recByUidSnap = await db
      .collection('recoveryRequests')
      .where('matchedUserId', '==', uid)
      .get();
    recByUidSnap.docs.forEach((d) => recMap.set(d.id, d));
    if (tokenEmail) {
      const recByEmailSnap = await db
        .collection('recoveryRequests')
        .where('matchedEmail', '==', tokenEmail)
        .get();
      recByEmailSnap.docs.forEach((d) => recMap.set(d.id, d));
    }
    const recDocs = Array.from(recMap.values());
    for (let i = 0; i < recDocs.length; i += 350) {
      const batch = db.batch();
      recDocs.slice(i, i + 350).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }

    // Remove uploaded delivery door/building photos from Cloud Storage
    await getStorage()
      .bucket(STORAGE_BUCKET)
      .deleteFiles({ prefix: `delivery-photos/${uid}/` })
      .catch(() => {});

    // Recursively delete user document and subcollections (addresses, cart, wishlist, notifications)
    await db.recursiveDelete(userRef);

    // Delete Firebase Authentication user record
    try {
      await adminAuth.deleteUser(uid);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code !== 'auth/user-not-found') {
        throw err;
      }
    }

    return { ok: true, deletedAt: iso };
  },
);

/**
 * Admin-only callable to translate an English product name into Arabic on demand
 * for live Admin UI preview before saving.
 */
export const adminTranslateText = onCall(
  PUBLIC_CALLABLE_OPTIONS,
  async (request) => {
    await assertAdminCaller(request.auth);
    const text = String(request.data?.text ?? '')
      .trim()
      .slice(0, 240);
    const category =
      typeof request.data?.category === 'string'
        ? request.data.category.trim().slice(0, 64)
        : undefined;

    if (!text) {
      throw new HttpsError('invalid-argument', 'Text to translate is required.');
    }

    const result = await translateEnglishToArabic(text, { category });
    return {
      ok: true,
      textAr: result.textAr,
      provider: result.provider,
    };
  },
);

/**
 * Admin-only callable that scans Firestore products missing an Arabic title and
 * populates `nameAr` automatically in batches.
 */
export const adminBulkTranslateProducts = onCall(
  PUBLIC_CALLABLE_OPTIONS,
  async (request) => {
    await assertAdminCaller(request.auth);
    const productsSnap = await db.collection('products').get();

    const targets = productsSnap.docs.filter((d) => {
      const data = d.data();
      const name = String(data.name ?? '').trim();
      const nameAr = String(data.nameAr ?? '').trim();
      return name.length > 0 && nameAr.length === 0;
    });

    if (targets.length === 0) {
      return { ok: true, translatedCount: 0, skippedCount: productsSnap.size };
    }

    const iso = new Date().toISOString();
    let translatedCount = 0;

    for (let i = 0; i < targets.length; i += 10) {
      const chunk = targets.slice(i, i + 10);
      const translated = await Promise.all(
        chunk.map(async (docSnap) => {
          const data = docSnap.data();
          const res = await translateEnglishToArabic(String(data.name ?? ''), {
            category: String(data.category ?? ''),
          });
          return { ref: docSnap.ref, res };
        }),
      );

      const batch = db.batch();
      let batchOps = 0;
      for (const entry of translated) {
        if (!entry.res.textAr.trim()) continue;
        batch.update(entry.ref, {
          nameAr: entry.res.textAr.trim(),
          nameArAuto: true,
          nameArProvider: entry.res.provider,
          updatedAt: iso,
        });
        batchOps += 1;
        translatedCount += 1;
      }
      if (batchOps > 0) {
        await batch.commit();
      }
    }

    return {
      ok: true,
      translatedCount,
      skippedCount: productsSnap.size - translatedCount,
    };
  },
);

/**
 * Firestore safety trigger: when a product is written without `nameAr` (or its
 * English `name` changes while `nameArAuto === true` and `nameAr` wasn't manually
 * customized), generates and saves `nameAr` automatically.
 */
export const onProductWriteAutoTranslate = onDocumentWritten(
  'products/{productId}',
  async (event) => {
    const afterSnap = event.data?.after;
    if (!afterSnap?.exists) return;

    const afterData = afterSnap.data();
    const beforeData = event.data?.before?.exists
      ? event.data.before.data()
      : undefined;

    const name = String(afterData?.name ?? '').trim();
    const nameAr = String(afterData?.nameAr ?? '').trim();
    if (!name) return;

    const prevName = String(beforeData?.name ?? '').trim();
    const prevNameAr = String(beforeData?.nameAr ?? '').trim();
    const isAutoManaged = afterData?.nameArAuto === true;
    const manualArabicChanged = Boolean(
      beforeData && nameAr && nameAr !== prevNameAr,
    );

    const shouldTranslate =
      nameAr.length === 0 ||
      (isAutoManaged &&
        !manualArabicChanged &&
        prevName.length > 0 &&
        name !== prevName);

    if (!shouldTranslate) return;

    const result = await translateEnglishToArabic(name, {
      category: String(afterData?.category ?? ''),
    });
    const nextAr = result.textAr.trim();
    if (!nextAr || nextAr === nameAr) return;

    await afterSnap.ref.update({
      nameAr: nextAr,
      nameArAuto: true,
      nameArProvider: result.provider,
      updatedAt: new Date().toISOString(),
    });
  },
);

const OTP_COLLECTION = 'passwordResetOtps';
const OTP_EXPIRY_MS = 10 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const OTP_HOUR_WINDOW_MS = 60 * 60 * 1000;
const OTP_MAX_SENDS_PER_HOUR = 5;
const OTP_MAX_ATTEMPTS = 5;
const OTP_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function hashOtpSecret(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

function maskEmailAddress(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  const shown = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${shown}${'*'.repeat(Math.max(2, local.length - shown.length))}@${domain}`;
}

/**
 * Checks whether an account exists for the supplied email; if so, generates a
 * 6-digit OTP (stored strictly as a salted SHA-256 hash) and sends it via SMTP/Resend.
 */
export const requestPasswordResetOtp = onCall(
  PUBLIC_CALLABLE_OPTIONS,
  async (request) => {
    const email = String(request.data?.email ?? '').trim().toLowerCase();
    if (!email || !OTP_EMAIL_REGEX.test(email)) {
      throw new HttpsError(
        'invalid-argument',
        'Please enter a valid email address.',
      );
    }

    let userRecord;
    try {
      userRecord = await adminAuth.getUserByEmail(email);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/user-not-found') {
        throw new HttpsError(
          'not-found',
          'No Anosh account found with this email address.',
        );
      }
      throw new HttpsError('internal', 'Unable to check email right now.');
    }

    const docId = hashOtpSecret(email);
    const otpRef = db.collection(OTP_COLLECTION).doc(docId);
    const now = Date.now();
    const existingSnap = await otpRef.get();
    const existing = existingSnap.exists ? existingSnap.data() : undefined;

    if (existing) {
      const lastSentAt = Number(existing.lastSentAt ?? 0);
      if (now - lastSentAt < OTP_RESEND_COOLDOWN_MS) {
        const waitSec = Math.ceil(
          (OTP_RESEND_COOLDOWN_MS - (now - lastSentAt)) / 1000,
        );
        throw new HttpsError(
          'resource-exhausted',
          `Please wait ${waitSec}s before requesting another OTP.`,
        );
      }
    }

    const hourStart = Number(existing?.hourWindowStart ?? now);
    const withinHour = now - hourStart < OTP_HOUR_WINDOW_MS;
    const prevSends = withinHour ? Number(existing?.sendCountHour ?? 0) : 0;
    if (prevSends >= OTP_MAX_SENDS_PER_HOUR) {
      throw new HttpsError(
        'resource-exhausted',
        'Too many OTP requests. Please try again in an hour.',
      );
    }

    const otp = String(randomInt(100000, 1000000));
    const otpSalt = randomBytes(16).toString('hex');
    const otpHash = hashOtpSecret(`${otpSalt}:${otp}`);

    const emailResult = await sendPasswordResetOtpEmail({
      to: email,
      name: userRecord.displayName || undefined,
      otp,
      expiresMinutes: 10,
    });

    if (emailResult.status === 'pending_config') {
      throw new HttpsError(
        'failed-precondition',
        'Email OTP service is not configured yet. Please set ORDER_SMTP_PASS (Gmail App Password) or RESEND_API_KEY in Cloud Functions.',
      );
    }
    if (emailResult.status !== 'sent') {
      throw new HttpsError(
        'internal',
        'Failed to deliver OTP email. Please try again shortly.',
      );
    }

    await otpRef.set({
      uid: userRecord.uid,
      email,
      otpSalt,
      otpHash,
      expiresAt: now + OTP_EXPIRY_MS,
      attempts: 0,
      verified: false,
      resetTokenHash: null,
      resetExpiresAt: null,
      lastSentAt: now,
      hourWindowStart: withinHour ? hourStart : now,
      sendCountHour: prevSends + 1,
      updatedAt: new Date(now).toISOString(),
    });

    return {
      ok: true,
      maskedEmail: maskEmailAddress(email),
      expiresInSeconds: Math.floor(OTP_EXPIRY_MS / 1000),
      resendCooldownSeconds: Math.floor(OTP_RESEND_COOLDOWN_MS / 1000),
    };
  },
);

/**
 * Verifies the 6-digit OTP sent to the user's email and returns a single-use
 * short-lived `resetToken` required to set the new password.
 */
export const verifyPasswordResetOtp = onCall(
  PUBLIC_CALLABLE_OPTIONS,
  async (request) => {
    const email = String(request.data?.email ?? '').trim().toLowerCase();
    const otp = String(request.data?.otp ?? '').replace(/\D/g, '');
    if (!email || !OTP_EMAIL_REGEX.test(email) || otp.length !== 6) {
      throw new HttpsError(
        'invalid-argument',
        'Enter your registered email and the 6-digit OTP code.',
      );
    }

    const otpRef = db.collection(OTP_COLLECTION).doc(hashOtpSecret(email));
    const snap = await otpRef.get();
    if (!snap.exists) {
      throw new HttpsError(
        'not-found',
        'No active OTP found. Please request a new code.',
      );
    }

    const data = snap.data()!;
    const now = Date.now();
    if (now > Number(data.expiresAt ?? 0)) {
      await otpRef.delete();
      throw new HttpsError(
        'deadline-exceeded',
        'This OTP has expired. Please request a new code.',
      );
    }

    const attempts = Number(data.attempts ?? 0);
    if (attempts >= OTP_MAX_ATTEMPTS) {
      await otpRef.delete();
      throw new HttpsError(
        'resource-exhausted',
        'Too many incorrect attempts. Please request a new code.',
      );
    }

    const expectedHash = String(data.otpHash ?? '');
    const actualHash = hashOtpSecret(`${String(data.otpSalt ?? '')}:${otp}`);
    if (!safeEqualHex(expectedHash, actualHash)) {
      const nextAttempts = attempts + 1;
      await otpRef.update({ attempts: nextAttempts });
      const remaining = Math.max(0, OTP_MAX_ATTEMPTS - nextAttempts);
      throw new HttpsError(
        'invalid-argument',
        remaining > 0
          ? `Incorrect OTP code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
          : 'Too many incorrect attempts. Please request a new code.',
      );
    }

    const resetToken = randomBytes(24).toString('hex');
    await otpRef.update({
      verified: true,
      resetTokenHash: hashOtpSecret(resetToken),
      resetExpiresAt: now + OTP_EXPIRY_MS,
      updatedAt: new Date(now).toISOString(),
    });

    return { ok: true, resetToken };
  },
);

/**
 * Sets a new Firebase Auth password after verifying the single-use `resetToken`.
 */
export const confirmPasswordResetWithOtp = onCall(
  PUBLIC_CALLABLE_OPTIONS,
  async (request) => {
    const email = String(request.data?.email ?? '').trim().toLowerCase();
    const resetToken = String(request.data?.resetToken ?? '').trim();
    const newPassword = String(request.data?.newPassword ?? '');

    if (!email || !resetToken) {
      throw new HttpsError(
        'invalid-argument',
        'Reset session is missing or invalid. Please verify your OTP again.',
      );
    }
    if (newPassword.length < 6) {
      throw new HttpsError(
        'invalid-argument',
        'Password must be at least 6 characters.',
      );
    }

    const otpRef = db.collection(OTP_COLLECTION).doc(hashOtpSecret(email));
    const snap = await otpRef.get();
    if (!snap.exists) {
      throw new HttpsError(
        'not-found',
        'Reset session expired. Please request a new OTP.',
      );
    }

    const data = snap.data()!;
    const now = Date.now();
    if (
      data.verified !== true ||
      now > Number(data.resetExpiresAt ?? 0) ||
      !safeEqualHex(String(data.resetTokenHash ?? ''), hashOtpSecret(resetToken))
    ) {
      throw new HttpsError(
        'permission-denied',
        'Invalid or expired reset session. Please request a new OTP.',
      );
    }

    const uid = String(data.uid ?? '');
    if (!uid) {
      throw new HttpsError('internal', 'Account reference missing.');
    }

    await adminAuth.updateUser(uid, { password: newPassword });
    await db
      .collection('users')
      .doc(uid)
      .set(
        { mustChangePassword: false, updatedAt: new Date(now).toISOString() },
        { merge: true },
      );
    await otpRef.delete();

    return { ok: true };
  },
);

async function assertNonAdminTargetCustomer(targetUid: string): Promise<{
  userRef: FirebaseFirestore.DocumentReference;
  userData: Record<string, unknown>;
}> {
  const userRef = db.collection('users').doc(targetUid);
  const userSnap = await userRef.get();
  const userData = (userSnap.data() as Record<string, unknown> | undefined) ?? {};
  const userRole = String(userData.role ?? '');
  const userEmail = String(userData.email ?? '').trim().toLowerCase();

  if (
    userRole === 'admin' ||
    ALLOWED_BOOTSTRAP_ADMIN_EMAILS.has(userEmail)
  ) {
    throw new HttpsError(
      'failed-precondition',
      'Administrator accounts cannot be modified, suspended, or deleted here.',
    );
  }

  try {
    const authUser = await adminAuth.getUser(targetUid);
    const claims = authUser.customClaims ?? {};
    if (
      claims.admin === true ||
      claims.role === 'admin' ||
      ALLOWED_BOOTSTRAP_ADMIN_EMAILS.has((authUser.email ?? '').trim().toLowerCase())
    ) {
      throw new HttpsError(
        'failed-precondition',
        'Administrator accounts cannot be modified, suspended, or deleted here.',
      );
    }
  } catch (err: unknown) {
    if (err instanceof HttpsError) throw err;
    const code = (err as { code?: string })?.code ?? '';
    if (code !== 'auth/user-not-found') throw err;
  }

  return { userRef, userData };
}

/**
 * Allows an admin to edit a customer's profile details (Firestore + Firebase Auth).
 */
export const adminUpdateCustomer = onCall(
  PUBLIC_CALLABLE_OPTIONS,
  async (request) => {
    await assertAdminCaller(request.auth);
    const targetUid = String(request.data?.targetUid ?? '').trim();
    const fullName = String(request.data?.fullName ?? '').trim();
    const email = String(request.data?.email ?? '').trim().toLowerCase();
    const phone = String(request.data?.phone ?? '').trim();
    const city = String(request.data?.city ?? '').trim();
    const addressSummary = String(request.data?.addressSummary ?? '').trim();

    if (!targetUid) {
      throw new HttpsError('invalid-argument', 'Customer ID is required.');
    }
    if (!fullName) {
      throw new HttpsError('invalid-argument', 'Customer full name is required.');
    }
    if (email && !OTP_EMAIL_REGEX.test(email)) {
      throw new HttpsError('invalid-argument', 'Enter a valid email address.');
    }

    const { userRef, userData } = await assertNonAdminTargetCustomer(targetUid);
    const prevEmail = String(userData.email ?? '').trim().toLowerCase();

    try {
      const authPatch: { displayName?: string; email?: string } = {
        displayName: fullName.slice(0, 100),
      };
      if (email && email !== prevEmail) {
        authPatch.email = email;
      }
      await adminAuth.updateUser(targetUid, authPatch);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/email-already-exists') {
        throw new HttpsError(
          'already-exists',
          'That email address is already linked to another account.',
        );
      }
      if (code !== 'auth/user-not-found') {
        throw new HttpsError(
          'internal',
          err instanceof Error ? err.message : 'Could not update Auth profile.',
        );
      }
    }

    const iso = new Date().toISOString();
    const nextEmail = email || prevEmail;
    await userRef.set(
      {
        id: targetUid,
        fullName,
        fullNameLower: fullName.toLowerCase(),
        email: nextEmail,
        emailLower: nextEmail.toLowerCase(),
        phone,
        city: city || String(userData.city ?? 'Bahrain'),
        addressSummary:
          addressSummary || String(userData.addressSummary ?? ''),
        updatedAt: iso,
      },
      { merge: true },
    );

    return { ok: true, email: nextEmail };
  },
);

/**
 * Suspends or restores a customer account (disables Firebase Auth sign-in &
 * revokes active refresh tokens when suspended).
 */
export const adminSetCustomerSuspended = onCall(
  PUBLIC_CALLABLE_OPTIONS,
  async (request) => {
    await assertAdminCaller(request.auth);
    const targetUid = String(request.data?.targetUid ?? '').trim();
    const suspended = Boolean(request.data?.suspended);
    const reason = String(request.data?.reason ?? '').trim().slice(0, 240);

    if (!targetUid) {
      throw new HttpsError('invalid-argument', 'Customer ID is required.');
    }

    const { userRef } = await assertNonAdminTargetCustomer(targetUid);
    const iso = new Date().toISOString();

    try {
      await adminAuth.updateUser(targetUid, { disabled: suspended });
      if (suspended) {
        await adminAuth.revokeRefreshTokens(targetUid);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code !== 'auth/user-not-found') {
        throw new HttpsError(
          'internal',
          err instanceof Error ? err.message : 'Could not update account status.',
        );
      }
    }

    await userRef.set(
      {
        suspended,
        suspendedAt: suspended ? iso : null,
        suspendedReason: suspended && reason ? reason : null,
        updatedAt: iso,
      },
      { merge: true },
    );

    return { ok: true, suspended };
  },
);

/**
 * Permanently deletes a customer's Auth login, profile, and private subcollections,
 * while anonymizing PII on historical orders so accounting totals remain intact.
 */
export const adminDeleteCustomer = onCall(
  PUBLIC_CALLABLE_OPTIONS,
  async (request) => {
    await assertAdminCaller(request.auth);
    const targetUid = String(request.data?.targetUid ?? '').trim();
    if (!targetUid) {
      throw new HttpsError('invalid-argument', 'Customer ID is required.');
    }

    const { userRef } = await assertNonAdminTargetCustomer(targetUid);
    const iso = new Date().toISOString();

    // Anonymize PII on historical orders while keeping non-personal accounting totals
    const [ordersByUserIdSnap, ordersByCustomerIdSnap] = await Promise.all([
      db.collection('orders').where('userId', '==', targetUid).get(),
      db.collection('orders').where('customerId', '==', targetUid).get(),
    ]);
    const orderDocsMap = new Map<string, FirebaseFirestore.QueryDocumentSnapshot>();
    ordersByUserIdSnap.docs.forEach((d) => orderDocsMap.set(d.id, d));
    ordersByCustomerIdSnap.docs.forEach((d) => orderDocsMap.set(d.id, d));
    const uniqueOrderDocs = Array.from(orderDocsMap.values());

    for (let i = 0; i < uniqueOrderDocs.length; i += 350) {
      const batch = db.batch();
      for (const ordDoc of uniqueOrderDocs.slice(i, i + 350)) {
        const ordData = ordDoc.data() as Record<string, unknown>;
        const addrObj = ordData.address as Record<string, unknown> | undefined;
        const areaVal = String(
          addrObj?.area ?? ordData.city ?? addrObj?.city ?? BAHRAIN_COUNTRY,
        );
        batch.update(ordDoc.ref, {
          userId: 'deleted_user',
          customerId: 'deleted_user',
          customerName: 'Deleted User',
          customerEmail: '',
          customerPhone: '',
          deliveryNotes: null,
          addressLine: 'Removed upon account deletion',
          address: {
            id: 'redacted',
            userId: 'deleted_user',
            label: 'Other',
            flatNo: '',
            houseBuilding: '',
            roadStreet: '',
            area: areaVal,
            country: BAHRAIN_COUNTRY,
            recipientName: 'Deleted User',
            phone: '',
            street: 'Removed upon account deletion',
            city: areaVal,
            postalCode: '',
            isDefault: false,
          },
          updatedAt: iso,
        });
      }
      await batch.commit();
    }

    // Delete user subcollections
    const subcols = ['addresses', 'cart', 'wishlist', 'notifications'];
    for (const sub of subcols) {
      const snap = await userRef.collection(sub).get();
      for (let i = 0; i < snap.docs.length; i += 350) {
        const batch = db.batch();
        snap.docs.slice(i, i + 350).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    }

    const userExisted = (await userRef.get()).exists;
    if (userExisted) {
      await userRef.delete();
      await db
        .collection('analytics')
        .doc('summary')
        .set(
          {
            totalCustomers: FieldValue.increment(-1),
            updatedAt: iso,
          },
          { merge: true },
        );
    }

    try {
      await adminAuth.deleteUser(targetUid);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code !== 'auth/user-not-found') {
        throw new HttpsError(
          'internal',
          err instanceof Error ? err.message : 'Could not delete Auth account.',
        );
      }
    }

    return { ok: true, scrubbedOrders: uniqueOrderDocs.length };
  },
);
