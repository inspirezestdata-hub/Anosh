import * as nodemailer from 'nodemailer';

export const DEFAULT_ORDER_NOTIFY_EMAIL = 'anoshtrading@gmail.com';
const ADMIN_PORTAL_URL = 'https://anosh-trading-bh.web.app';

export interface OrderEmailItem {
  productId: string;
  productName: string;
  brand: string;
  volume: string;
  sizeLabel: string;
  unitPrice: number;
  quantity: number;
}

export interface OrderEmailAddress {
  label?: string;
  customLabel?: string;
  recipientName?: string;
  phone?: string;
  flatNo?: string;
  houseBuilding?: string;
  roadStreet?: string;
  area?: string;
  country?: string;
  street?: string;
  city?: string;
  postalCode?: string;
  landmark?: string;
  photoUri?: string;
}

export interface NewOrderEmailPayload {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryNotes?: string | null;
  deliverySpeed?: 'standard' | 'fast';
  estimatedDelivery: string;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  firstOrderDiscount?: number;
  total: number;
  createdAt: string;
  address: OrderEmailAddress;
  items: OrderEmailItem[];
}

export interface RecoveryRequestEmailPayload {
  id: string;
  fullName: string;
  phone: string;
  oldEmail?: string | null;
  requestedNewEmail?: string | null;
  notes?: string | null;
  matchedFullName?: string | null;
  matchedEmail?: string | null;
  matchedPhone?: string | null;
  matchedLastOrderNumber?: string | null;
  createdAt: string;
}

export interface CancellationRequestEmailPayload {
  orderId: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  total: number;
  currentStatus: string;
  requestedAt: string;
}

export interface EmailSendResult {
  status: 'sent' | 'pending_config' | 'failed';
  to: string;
  sentAt?: string;
  provider?: 'smtp' | 'resend';
  error?: string;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatBhd(amount: number): string {
  return `BD ${Number(amount || 0).toFixed(3)}`;
}

function formatOrderTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-GB', {
    timeZone: 'Asia/Bahrain',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export const BAHRAIN_COUNTRY = 'Kingdom of Bahrain';

function formatFlatNoLine(raw?: string): string {
  const clean = String(raw ?? '').trim();
  if (!clean) return '';
  if (/^(flat|apt|apartment|suite|unit|office|room|شقة)\b/i.test(clean)) {
    return clean;
  }
  return `Flat no: ${clean}`;
}

function formatHouseBuildingLine(raw?: string): string {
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

function formatRoadStreetLine(raw?: string): string {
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

export function formatOrderAddressLines(addr: OrderEmailAddress): string[] {
  const flatLine = formatFlatNoLine(addr.flatNo);
  const houseLine = formatHouseBuildingLine(addr.houseBuilding);
  const roadLine = formatRoadStreetLine(addr.roadStreet);
  const areaLine = String(addr.area ?? addr.city ?? '').trim();
  const countryLine = String(addr.country ?? '').trim() || BAHRAIN_COUNTRY;

  const hasStructured = Boolean(
    flatLine || houseLine || roadLine || String(addr.area ?? '').trim(),
  );

  if (hasStructured) {
    return [flatLine, houseLine, roadLine, areaLine, countryLine].filter(Boolean);
  }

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

function formatAddressBlock(addr: OrderEmailAddress): {
  label: string;
  lines: string[];
} {
  const label = (addr.customLabel || addr.label || 'Delivery Address').trim();
  const baseLines = formatOrderAddressLines(addr);
  const lines = [
    ...baseLines,
    addr.landmark ? `Landmark: ${addr.landmark}` : undefined,
  ].filter((part): part is string => Boolean(part && part.trim()));
  return { label, lines };
}

function isSafeHttpUrl(url?: string): boolean {
  return Boolean(url && /^https:\/\//i.test(url.trim()));
}

/** Builds plain-text and HTML order summary content for store dispatch email. */
export function buildOrderEmailContent(order: NewOrderEmailPayload): {
  subject: string;
  text: string;
  html: string;
} {
  const isFast = order.deliverySpeed === 'fast';
  const subject = isFast
    ? `[FAST DELIVERY 4h] New Anosh Order #${order.orderNumber} (${formatBhd(order.total)})`
    : `New Anosh Order #${order.orderNumber} (${formatBhd(order.total)})`;

  const formattedTime = formatOrderTimestamp(order.createdAt);
  const addr = formatAddressBlock(order.address || {});
  const deliveryLabel = isFast
    ? 'Fast Delivery (Within 4 hours)'
    : `Standard Delivery (${order.estimatedDelivery || 'Within 12 hours'})`;
  const hasPhoto = isSafeHttpUrl(order.address?.photoUri);

  const itemLinesText = order.items.map(
    (item, idx) =>
      `${idx + 1}. ${item.productName} (${item.brand} - ${item.volume}, ${item.sizeLabel}) x${item.quantity} = ${formatBhd(item.unitPrice * item.quantity)}`,
  );

  const text = [
    `NEW ANOSH ORDER RECEIVED`,
    `Order #: ${order.orderNumber}`,
    `Placed: ${formattedTime} (Bahrain Time)`,
    `Delivery Option: ${deliveryLabel}`,
    `Payment: Cash on Delivery (Cash or BenefitPay)`,
    ``,
    `CUSTOMER DETAILS`,
    `Name: ${order.customerName}`,
    `Phone: ${order.customerPhone}`,
    `Email: ${order.customerEmail || 'N/A'}`,
    `Address (${addr.label}): ${addr.lines.join(', ')}`,
    order.deliveryNotes ? `Delivery Notes: ${order.deliveryNotes}` : '',
    hasPhoto ? `Building / Door Photo: ${order.address.photoUri}` : '',
    ``,
    `ORDER ITEMS (${order.items.length})`,
    ...itemLinesText,
    ``,
    `BILL SUMMARY`,
    `Subtotal: ${formatBhd(order.subtotal)}`,
    `Delivery Fee: ${order.deliveryFee === 0 ? 'FREE' : formatBhd(order.deliveryFee)}`,
    order.discount > 0 ? `Pack Savings: ${formatBhd(order.discount)}` : '',
    (order.firstOrderDiscount ?? 0) > 0
      ? `First Order Discount: -${formatBhd(order.firstOrderDiscount ?? 0)}`
      : '',
    `Total COD Due: ${formatBhd(order.total)}`,
    ``,
    `Manage Order in Admin Console: ${ADMIN_PORTAL_URL}`,
  ]
    .filter(Boolean)
    .join('\n');

  const itemRowsHtml = order.items
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;">
          <div style="font-weight:700;color:#0f172a;font-size:14px;">${escapeHtml(item.productName)}</div>
          <div style="color:#64748b;font-size:12px;margin-top:2px;">${escapeHtml(item.brand)} &bull; ${escapeHtml(item.volume)} &bull; ${escapeHtml(item.sizeLabel)}</div>
        </td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:center;font-weight:700;color:#0f172a;">${escapeHtml(item.quantity)}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;color:#475569;">${escapeHtml(formatBhd(item.unitPrice))}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;color:#9e1b2a;">${escapeHtml(formatBhd(item.unitPrice * item.quantity))}</td>
      </tr>`,
    )
    .join('');

  const fastBannerHtml = isFast
    ? `<div style="background:#fef3c7;border:1px solid #f59e0b;border-radius:10px;padding:12px 16px;margin-bottom:16px;color:#92400e;font-weight:700;font-size:14px;">
        &#9889; FAST DELIVERY SELECTED: Deliver within 4 hours (+ BD 2.00)
      </div>`
    : '';

  const html = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
  <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
    <div style="background:#9e1b2a;padding:20px 24px;color:#ffffff;">
      <div style="font-size:12px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;opacity:0.9;">Anosh Trading W.L.L &bull; New Order Alert</div>
      <h1 style="margin:6px 0 4px;font-size:22px;">Order #${escapeHtml(order.orderNumber)}</h1>
      <div style="font-size:13px;opacity:0.9;">Placed ${escapeHtml(formattedTime)} (Bahrain) &bull; Cash on Delivery (Cash or BenefitPay)</div>
    </div>

    <div style="padding:20px 24px;">
      ${fastBannerHtml}

      <table style="width:100%;border-collapse:collapse;margin-bottom:18px;background:#f8fafc;border-radius:10px;">
        <tr>
          <td style="padding:14px 16px;vertical-align:top;">
            <div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;margin-bottom:6px;">Customer</div>
            <div style="font-weight:700;font-size:15px;">${escapeHtml(order.customerName)}</div>
            <div style="font-size:13px;color:#334155;margin-top:4px;">Phone: <a href="tel:${escapeHtml(order.customerPhone)}" style="color:#0284c7;text-decoration:none;font-weight:700;">${escapeHtml(order.customerPhone)}</a></div>
            <div style="font-size:13px;color:#475569;margin-top:2px;">Email: ${escapeHtml(order.customerEmail || 'N/A')}</div>
          </td>
          <td style="padding:14px 16px;vertical-align:top;">
            <div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;margin-bottom:6px;">Delivery (${escapeHtml(addr.label)})</div>
            <div style="font-size:13px;color:#0f172a;line-height:1.45;">${addr.lines.map(escapeHtml).join('<br/>')}</div>
            <div style="font-size:12px;font-weight:700;color:${isFast ? '#b45309' : '#0284c7'};margin-top:6px;">${escapeHtml(deliveryLabel)}</div>
          </td>
        </tr>
      </table>

      ${
        order.deliveryNotes
          ? `<div style="background:#f1f5f9;border-radius:8px;padding:10px 14px;margin-bottom:16px;font-size:13px;"><strong>Delivery Notes:</strong> ${escapeHtml(order.deliveryNotes)}</div>`
          : ''
      }
      ${
        hasPhoto
          ? `<div style="margin-bottom:16px;font-size:13px;"><strong>Building / Door Photo:</strong> <a href="${escapeHtml(order.address.photoUri)}" style="color:#0284c7;">View Uploaded Photo</a></div>`
          : ''
      }

      <table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
        <thead>
          <tr style="background:#f1f5f9;color:#475569;font-size:12px;text-transform:uppercase;">
            <th style="padding:10px 12px;text-align:left;">Product</th>
            <th style="padding:10px 12px;text-align:center;">Qty</th>
            <th style="padding:10px 12px;text-align:right;">Price</th>
            <th style="padding:10px 12px;text-align:right;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${itemRowsHtml}
        </tbody>
      </table>

      <table style="width:100%;margin-top:16px;font-size:14px;">
        <tr>
          <td style="padding:4px 0;color:#64748b;">Subtotal</td>
          <td style="padding:4px 0;text-align:right;font-weight:600;">${escapeHtml(formatBhd(order.subtotal))}</td>
        </tr>
        <tr>
          <td style="padding:4px 0;color:#64748b;">Delivery Fee</td>
          <td style="padding:4px 0;text-align:right;font-weight:600;">${order.deliveryFee === 0 ? 'FREE' : escapeHtml(formatBhd(order.deliveryFee))}</td>
        </tr>
        ${
          order.discount > 0
            ? `<tr>
                <td style="padding:4px 0;color:#0284c7;">Pack Savings</td>
                <td style="padding:4px 0;text-align:right;color:#0284c7;font-weight:600;">-${escapeHtml(formatBhd(order.discount))}</td>
              </tr>`
            : ''
        }
        ${
          (order.firstOrderDiscount ?? 0) > 0
            ? `<tr>
                <td style="padding:4px 0;color:#16a34a;font-weight:700;">First Order Discount</td>
                <td style="padding:4px 0;text-align:right;color:#16a34a;font-weight:700;">-${escapeHtml(formatBhd(order.firstOrderDiscount ?? 0))}</td>
              </tr>`
            : ''
        }
        <tr>
          <td style="padding:10px 0 0;border-top:2px solid #e2e8f0;font-weight:800;font-size:16px;">Total COD Due</td>
          <td style="padding:10px 0 0;border-top:2px solid #e2e8f0;text-align:right;font-weight:800;font-size:18px;color:#9e1b2a;">${escapeHtml(formatBhd(order.total))}</td>
        </tr>
      </table>

      <div style="margin-top:22px;text-align:center;">
        <a href="${ADMIN_PORTAL_URL}" style="display:inline-block;background:#9e1b2a;color:#ffffff;text-decoration:none;font-weight:700;font-size:13px;padding:12px 22px;border-radius:10px;">
          Open Admin Console &amp; Accept Order
        </a>
      </div>
    </div>
  </div>
</body>
</html>`;

  return { subject, text, html };
}

async function deliverStoreAdminEmail(params: {
  to?: string;
  fromLabel: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
  logLabel: string;
}): Promise<EmailSendResult> {
  const to = (
    params.to ||
    process.env.ORDER_NOTIFY_EMAIL ||
    DEFAULT_ORDER_NOTIFY_EMAIL
  ).trim();
  const { fromLabel, subject, text, html, replyTo, logLabel } = params;

  const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
  if (resendApiKey) {
    try {
      const from = (
        process.env.ORDER_EMAIL_FROM || `${fromLabel} <onboarding@resend.dev>`
      ).trim();
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [to],
          reply_to: replyTo || undefined,
          subject,
          text,
          html,
        }),
      });
      if (!resp.ok) {
        const body = await resp.text();
        throw new Error(`Resend HTTP ${resp.status}: ${body}`);
      }
      return {
        status: 'sent',
        to,
        sentAt: new Date().toISOString(),
        provider: 'resend',
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Resend email failed';
      console.error(`${logLabel} (Resend) error:`, msg);
      return { status: 'failed', to, provider: 'resend', error: msg };
    }
  }

  const smtpPass = (
    process.env.ORDER_SMTP_PASS ||
    process.env.SMTP_PASS ||
    process.env.GMAIL_APP_PASSWORD ||
    ''
  ).trim();

  if (!smtpPass) {
    const reason =
      'Email credential missing: set ORDER_SMTP_PASS (Gmail App Password) or RESEND_API_KEY.';
    console.warn(`${logLabel}; admin email skipped: ${reason}`);
    return { status: 'pending_config', to, error: reason };
  }

  const smtpHost = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const smtpPort = Number(process.env.SMTP_PORT || 465);
  const smtpUser = (process.env.SMTP_USER || DEFAULT_ORDER_NOTIFY_EMAIL).trim();

  try {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 8000,
    });

    await transporter.sendMail({
      from: `"${fromLabel}" <${smtpUser}>`,
      to,
      replyTo: replyTo || undefined,
      subject,
      text,
      html,
    });

    return {
      status: 'sent',
      to,
      sentAt: new Date().toISOString(),
      provider: 'smtp',
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'SMTP delivery failed';
    console.error(`${logLabel} (SMTP) error:`, msg);
    return { status: 'failed', to, provider: 'smtp', error: msg };
  }
}

/**
 * Sends new-order dispatch email to `anoshtrading@gmail.com` via configured
 * Resend API or SMTP (Gmail App Password). Never throws so checkout never fails.
 */
export async function sendNewOrderAdminEmail(
  order: NewOrderEmailPayload,
): Promise<EmailSendResult> {
  const { subject, text, html } = buildOrderEmailContent(order);
  return deliverStoreAdminEmail({
    fromLabel: 'Anosh Orders',
    subject,
    text,
    html,
    replyTo: order.customerEmail || undefined,
    logLabel: `Order ${order.orderNumber}`,
  });
}

/**
 * Sends lost-Gmail account recovery alert to `anoshtrading@gmail.com` for
 * phone verification and reset via the Admin Console. Never throws.
 */
export async function sendAccountRecoveryAdminEmail(
  req: RecoveryRequestEmailPayload,
): Promise<EmailSendResult> {
  const formattedTime = formatOrderTimestamp(req.createdAt);
  const subject = `[ACCOUNT RECOVERY] ${req.fullName} (${req.phone})`;
  const matchSummary = req.matchedEmail
    ? `Matched Account: ${req.matchedFullName || req.fullName} • ${req.matchedEmail} (${req.matchedPhone || req.phone})${req.matchedLastOrderNumber ? ` • Last Order #${req.matchedLastOrderNumber}` : ''}`
    : 'No exact automatic match found — look up customer in Admin Console.';

  const text = [
    `ACCOUNT RECOVERY REQUEST (LOST GMAIL ACCESS)`,
    `Request ID: ${req.id}`,
    `Submitted: ${formattedTime} (Bahrain Time)`,
    `Name Entered: ${req.fullName}`,
    `Phone Entered: ${req.phone}`,
    req.oldEmail ? `Old Email Entered: ${req.oldEmail}` : '',
    req.requestedNewEmail ? `Requested New Email: ${req.requestedNewEmail}` : '',
    req.notes ? `Notes: ${req.notes}` : '',
    ``,
    matchSummary,
    ``,
    `Verify on the registered phone number and recover account in Admin Console: ${ADMIN_PORTAL_URL}`,
  ]
    .filter(Boolean)
    .join('\n');

  const html = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
    <div style="background:#0e3b66;padding:20px 24px;color:#ffffff;">
      <div style="font-size:12px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;opacity:0.9;">Anosh Trading W.L.L &bull; Customer Support</div>
      <h1 style="margin:6px 0 4px;font-size:20px;">Account Recovery Request</h1>
      <div style="font-size:13px;opacity:0.9;">Submitted ${escapeHtml(formattedTime)} (Bahrain)</div>
    </div>
    <div style="padding:20px 24px;font-size:13px;line-height:1.55;">
      <p style="margin:0 0 12px;"><strong>Customer Name:</strong> ${escapeHtml(req.fullName)}</p>
      <p style="margin:0 0 12px;"><strong>Phone Provided:</strong> <a href="tel:${escapeHtml(req.phone)}" style="color:#0284c7;font-weight:700;text-decoration:none;">${escapeHtml(req.phone)}</a></p>
      ${req.oldEmail ? `<p style="margin:0 0 12px;"><strong>Old Email Entered:</strong> ${escapeHtml(req.oldEmail)}</p>` : ''}
      ${req.requestedNewEmail ? `<p style="margin:0 0 12px;"><strong>Requested New Email:</strong> ${escapeHtml(req.requestedNewEmail)}</p>` : ''}
      ${req.notes ? `<p style="margin:0 0 12px;"><strong>Notes:</strong> ${escapeHtml(req.notes)}</p>` : ''}
      <div style="background:${req.matchedEmail ? '#ecfeff' : '#fef3c7'};border:1px solid ${req.matchedEmail ? '#0284c7' : '#f59e0b'};border-radius:10px;padding:12px 14px;margin:14px 0;">
        ${escapeHtml(matchSummary)}
      </div>
      <div style="text-align:center;margin-top:18px;">
        <a href="${ADMIN_PORTAL_URL}" style="display:inline-block;background:#9e1b2a;color:#ffffff;text-decoration:none;font-weight:700;font-size:13px;padding:12px 22px;border-radius:10px;">
          Open Admin Customers &amp; Recover Account
        </a>
      </div>
    </div>
  </div>
</body>
</html>`;

  return deliverStoreAdminEmail({
    fromLabel: 'Anosh Support',
    subject,
    text,
    html,
    replyTo: req.requestedNewEmail || undefined,
    logLabel: `Recovery ${req.id}`,
  });
}

/**
 * Notifies `anoshtrading@gmail.com` when a customer requests cancellation of an active order.
 * Never throws.
 */
export async function sendCancellationRequestAdminEmail(
  req: CancellationRequestEmailPayload,
): Promise<EmailSendResult> {
  const formattedTime = formatOrderTimestamp(req.requestedAt);
  const subject = `[CANCELLATION REQUEST] Order #${req.orderNumber} (${formatBhd(req.total)})`;
  const text = [
    `CUSTOMER ORDER CANCELLATION REQUEST`,
    `Order Number: #${req.orderNumber}`,
    `Current Status: ${req.currentStatus}`,
    `Requested At: ${formattedTime} (Bahrain Time)`,
    `Customer: ${req.customerName}`,
    `Phone: ${req.customerPhone}`,
    `Total (COD): ${formatBhd(req.total)}`,
    ``,
    `Open Admin Console -> Orders to review and cancel this order: ${ADMIN_PORTAL_URL}`,
  ].join('\n');

  const html = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
    <div style="background:#b45309;padding:20px 24px;color:#ffffff;">
      <div style="font-size:12px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;opacity:0.9;">Anosh Trading W.L.L &bull; Cancellation Request</div>
      <h1 style="margin:6px 0 4px;font-size:20px;">Order #${escapeHtml(req.orderNumber)} Cancellation in Review</h1>
      <div style="font-size:13px;opacity:0.9;">Requested ${escapeHtml(formattedTime)} (Bahrain)</div>
    </div>
    <div style="padding:20px 24px;font-size:13px;line-height:1.55;">
      <p style="margin:0 0 10px;"><strong>Customer:</strong> ${escapeHtml(req.customerName)}</p>
      <p style="margin:0 0 10px;"><strong>Phone:</strong> ${escapeHtml(req.customerPhone)}</p>
      <p style="margin:0 0 10px;"><strong>Current Status:</strong> ${escapeHtml(req.currentStatus)}</p>
      <p style="margin:0 0 14px;"><strong>Order Total (COD):</strong> ${escapeHtml(formatBhd(req.total))}</p>
      <div style="text-align:center;margin-top:16px;">
        <a href="${ADMIN_PORTAL_URL}" style="display:inline-block;background:#9e1b2a;color:#ffffff;text-decoration:none;font-weight:700;font-size:13px;padding:12px 22px;border-radius:10px;">
          Review &amp; Cancel in Admin Console
        </a>
      </div>
    </div>
  </div>
</body>
</html>`;

  return deliverStoreAdminEmail({
    fromLabel: 'Anosh Orders',
    subject,
    text,
    html,
    replyTo: req.customerEmail || undefined,
    logLabel: `CancelReq ${req.orderNumber}`,
  });
}

/**
 * Sends a 6-digit password reset OTP email to the customer's registered email address.
 * Never throws.
 */
export async function sendPasswordResetOtpEmail(params: {
  to: string;
  name?: string;
  otp: string;
  expiresMinutes: number;
}): Promise<EmailSendResult> {
  const recipientName = (params.name || 'Customer').trim();
  const subject = `${params.otp} is your Anosh password reset code`;
  const text = [
    `Hello ${recipientName},`,
    ``,
    `Your Anosh Trading password reset code is: ${params.otp}`,
    ``,
    `This code expires in ${params.expiresMinutes} minutes.`,
    `If you did not request a password reset, you can safely ignore this email.`,
  ].join('\n');

  const html = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
    <div style="background:#9e1b2a;padding:20px 24px;color:#ffffff;">
      <div style="font-size:12px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;opacity:0.9;">Anosh Trading W.L.L</div>
      <h1 style="margin:6px 0 0;font-size:20px;">Password Reset Code</h1>
    </div>
    <div style="padding:24px;font-size:14px;line-height:1.6;">
      <p style="margin:0 0 12px;">Hello <strong>${escapeHtml(recipientName)}</strong>,</p>
      <p style="margin:0 0 16px;">Use the verification code below in the Anosh app to reset your password:</p>
      <div style="margin:18px 0;padding:18px;border-radius:12px;background:#f1f5f9;border:1px solid #cbd5e1;text-align:center;">
        <span style="font-size:32px;font-weight:800;letter-spacing:8px;color:#9e1b2a;font-family:monospace;">${escapeHtml(params.otp)}</span>
      </div>
      <p style="margin:0 0 8px;color:#475569;font-size:13px;">This code expires in <strong>${params.expiresMinutes} minutes</strong>.</p>
      <p style="margin:0;color:#64748b;font-size:12px;">If you did not request a password reset, please ignore this email — your account password remains unchanged.</p>
    </div>
  </div>
</body>
</html>`;

  return deliverStoreAdminEmail({
    to: params.to,
    fromLabel: 'Anosh Trading',
    subject,
    text,
    html,
    logLabel: 'PasswordResetOTP',
  });
}
