import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { setGlobalOptions } from 'firebase-functions/v2/options';
import {
  NewOrderEmailPayload,
  OrderEmailItem,
  sendAccountRecoveryAdminEmail,
  sendNewOrderAdminEmail,
} from './orderEmail';

initializeApp();
setGlobalOptions({ region: 'europe-west1', maxInstances: 10 });

const db = getFirestore();
const adminAuth = getAuth();
const adminMessaging = getMessaging();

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

type DeliverySpeed = 'standard' | 'fast';

const FAST_DELIVERY_ETA = 'Fast Delivery (Within 4 hours)';
const STANDARD_DELIVERY_ETA = 'Within 12 hours';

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
    description: 'Your order has been accepted and confirmed for dispatch.',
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
      recipientName: string;
      phone: string;
      street: string;
      city: string;
      postalCode: string;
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
    imageKey: string;
    imageUrl: string | null;
    variationId: string;
  };

  const result = await db.runTransaction(async (tx) => {
    const counterRef = db.collection('counters').doc('orders');
    const counterSnap = await tx.get(counterRef);
    const nextSeq =
      typeof counterSnap.data()?.seq === 'number'
        ? (counterSnap.data()!.seq as number) + 1
        : 1049;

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

    subtotal = Number(subtotal.toFixed(2));
    savings = Number(savings.toFixed(2));
    if (subtotal < MIN_ORDER_AMOUNT) {
      throw new HttpsError(
        'failed-precondition',
        `Minimum order value is BD ${MIN_ORDER_AMOUNT.toFixed(2)}.`,
      );
    }

    const deliverySpeed: DeliverySpeed =
      data.deliverySpeed === 'fast' ? 'fast' : 'standard';
    const isFastDelivery = deliverySpeed === 'fast';
    const baseDeliveryFee =
      subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : STANDARD_DELIVERY_FEE;
    const deliveryFee = Number(
      (baseDeliveryFee + (isFastDelivery ? FAST_DELIVERY_FEE : 0)).toFixed(2),
    );
    const deliveryEta = isFastDelivery
      ? FAST_DELIVERY_ETA
      : STANDARD_DELIVERY_ETA;
    const total = Number((subtotal + deliveryFee).toFixed(2));
    const year = new Date().getFullYear();
    const orderNumber = `AN-${year}-${nextSeq}`;
    const orderRef = db.collection('orders').doc();
    const notifRef = db
      .collection('users')
      .doc(uid)
      .collection('notifications')
      .doc();

    const step = CUSTOMER_STEP_META.pending;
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
      address: customerAddress,
      city: customerAddress.city,
      addressLine: customerAddress.street,
      items: orderItems,
      paymentMethod: 'cash_on_delivery',
      subtotal,
      deliveryFee,
      discount: savings,
      total,
      status: 'pending' as OrderStatus,
      estimatedDelivery: deliveryEta,
      deliveryWindow: deliveryEta,
      courierName: 'Anosh Dispatch',
      courierPhone: '+973 3925 5091',
      createdAt: iso,
      updatedAt: iso,
      timeline: [
        {
          status: 'pending' as OrderStatus,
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
      title: `Order ${orderNumber} Pending`,
      message: `We received your Cash on Delivery order (${orderItems.length} item${orderItems.length === 1 ? '' : 's'}) totaling BD ${total.toFixed(2)}.`,
      status: 'pending' as OrderStatus,
      createdAt: iso,
      read: false,
    };

    tx.set(counterRef, { seq: nextSeq }, { merge: true });
    for (const upd of productUpdates) {
      tx.update(upd.ref, { variations: upd.variations, updatedAt: iso });
    }
    tx.set(orderRef, orderDoc);
    tx.set(notifRef, notifDoc);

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
        status: 'pending',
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
 * Cancels an order prior to dispatch (`pending`, `accepted`, `processing`)
 * and atomically restores inventory.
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

  const cancelNotify = await db.runTransaction(async (tx) => {
    const orderRef = db.collection('orders').doc(orderId);
    const orderSnap = await tx.get(orderRef);
    if (!orderSnap.exists) {
      throw new HttpsError('not-found', 'Order not found.');
    }
    const order = orderSnap.data()!;
    if (!callerIsAdmin && order.userId !== request.auth!.uid) {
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

    const items = (order.items ?? []) as Array<{
      productId: string;
      variationId: string;
      quantity: number;
    }>;

    const productRefs = items.map((i) => db.collection('products').doc(i.productId));
    const productSnaps = await Promise.all(productRefs.map((ref) => tx.get(ref)));

    productSnaps.forEach((pSnap, idx) => {
      if (!pSnap.exists) return;
      const item = items[idx];
      const variations = (pSnap.data()?.variations ?? []) as VariationRecord[];
      const nextVariations = variations.map((v) =>
        v.id === item.variationId
          ? { ...v, stock: v.stock + (item.quantity || 0) }
          : v,
      );
      tx.update(productRefs[idx], { variations: nextVariations, updatedAt: iso });
    });

    const timeline = Array.isArray(order.timeline) ? [...order.timeline] : [];
    timeline.push({
      status: 'cancelled',
      title: 'Order Cancelled',
      description: callerIsAdmin
        ? 'Cancelled by Anosh store administrator.'
        : 'Cancelled by customer prior to courier dispatch.',
      timestamp: iso,
    });

    tx.update(orderRef, {
      status: 'cancelled',
      estimatedDelivery: 'Cancelled',
      deliveryWindow: 'Cancelled',
      updatedAt: iso,
      timeline,
    });

    if (order.userId) {
      const orderNum = String(order.orderNumber ?? orderRef.id);
      const notifRef = db
        .collection('users')
        .doc(order.userId)
        .collection('notifications')
        .doc();
      const title = `Order ${orderNum} Cancelled`;
      const message =
        'Your order was cancelled before dispatch and stock was released.';
      tx.set(notifRef, {
        id: notifRef.id,
        userId: order.userId,
        orderId: orderRef.id,
        orderNumber: orderNum,
        type: 'order',
        title,
        message,
        status: 'cancelled',
        createdAt: iso,
        read: false,
      });
      return {
        userId: String(order.userId),
        notifId: notifRef.id,
        orderNum,
        title,
        message,
      };
    }
    return null;
  });

  if (cancelNotify) {
    await sendPushToUser(cancelNotify.userId, {
      title: cancelNotify.title,
      body: cancelNotify.message,
      data: {
        notificationId: cancelNotify.notifId,
        orderId,
        orderNumber: cancelNotify.orderNum,
        type: 'order',
        status: 'cancelled',
      },
    });
  }

  return { ok: true };
});

/**
 * Admin-only order status mutation (`pending`, `accepted`, `rejected`,
 * `processing`, `on_the_way`, `delivered`, `cancelled`).
 */
export const adminUpdateOrderStatus = onCall(PUBLIC_CALLABLE_OPTIONS, async (request) => {
  await assertAdminCaller(request.auth);
  const orderId = String(request.data?.orderId ?? '').trim();
  const nextStatus = String(request.data?.status ?? '').trim() as OrderStatus;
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
    const prevStatus = String(order.status ?? 'pending') as OrderStatus;

    // Restore stock if admin rejects or cancels an active order
    if (
      (nextStatus === 'rejected' || nextStatus === 'cancelled') &&
      prevStatus !== 'rejected' &&
      prevStatus !== 'cancelled' &&
      prevStatus !== 'delivered'
    ) {
      const items = (order.items ?? []) as Array<{
        productId: string;
        variationId: string;
        quantity: number;
      }>;
      const productRefs = items.map((i) =>
        db.collection('products').doc(i.productId),
      );
      const productSnaps = await Promise.all(
        productRefs.map((ref) => tx.get(ref)),
      );
      productSnaps.forEach((pSnap, idx) => {
        if (!pSnap.exists) return;
        const item = items[idx];
        const variations = (pSnap.data()?.variations ?? []) as VariationRecord[];
        const nextVariations = variations.map((v) =>
          v.id === item.variationId
            ? { ...v, stock: v.stock + (item.quantity || 0) }
            : v,
        );
        tx.update(productRefs[idx], { variations: nextVariations, updatedAt: iso });
      });
    }

    const timeline = Array.isArray(order.timeline) ? [...order.timeline] : [];
    if (prevStatus !== nextStatus) {
      timeline.push({
        status: nextStatus,
        title: meta.title,
        description: meta.description,
        timestamp: iso,
      });
    }

    const isFastOrder = order.deliverySpeed === 'fast';
    const isActiveStep =
      nextStatus === 'pending' ||
      nextStatus === 'accepted' ||
      nextStatus === 'processing' ||
      nextStatus === 'on_the_way';

    tx.update(orderRef, {
      status: nextStatus,
      ...(courierName ? { courierName } : {}),
      estimatedDelivery:
        isFastOrder && isActiveStep
          ? nextStatus === 'on_the_way'
            ? 'Arriving within 4 hours'
            : FAST_DELIVERY_ETA
          : meta.eta,
      deliveryWindow:
        isFastOrder && isActiveStep ? FAST_DELIVERY_ETA : meta.window,
      updatedAt: iso,
      timeline,
    });

    if (order.userId && prevStatus !== nextStatus) {
      const orderNum = String(order.orderNumber ?? orderRef.id);
      const notifRef = db
        .collection('users')
        .doc(order.userId)
        .collection('notifications')
        .doc();
      const title = `Order ${orderNum}: ${meta.title}`;
      tx.set(notifRef, {
        id: notifRef.id,
        userId: order.userId,
        orderId: orderRef.id,
        orderNumber: orderNum,
        type: 'order',
        title,
        message: meta.description,
        status: nextStatus,
        createdAt: iso,
        read: false,
      });
      return {
        userId: String(order.userId),
        notifId: notifRef.id,
        orderNum,
        title,
        message: meta.description,
      };
    }
    return null;
  });

  if (statusNotify) {
    await sendPushToUser(statusNotify.userId, {
      title: statusNotify.title,
      body: statusNotify.message,
      data: {
        notificationId: statusNotify.notifId,
        orderId,
        orderNumber: statusNotify.orderNum,
        type: 'order',
        status: nextStatus,
      },
    });
  }

  return { ok: true, status: nextStatus };
});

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
