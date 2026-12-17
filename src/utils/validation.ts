export const FREE_DELIVERY_THRESHOLD = 7;
export const MIN_ORDER_AMOUNT = 7;
export const STANDARD_DELIVERY_FEE = 2.5;
export const FAST_DELIVERY_FEE = 2;
export const FIRST_ORDER_DISCOUNT = 1;
export const DEFAULT_STORE_CALL_NUMBER = '39255091';
export const DEFAULT_STORE_WHATSAPP_NUMBER = '39255091';
export const PRIVACY_POLICY_URL =
  'https://anosh-trading-bh.web.app/privacy-policy';

/**
 * Formats a Bahrain local or international phone string into a `tel:` URI.
 */
export function formatStoreTelUrl(rawPhone: string): string {
  const trimmed = rawPhone.trim();
  const digits = trimmed.replace(/[^\d]/g, '');
  if (!digits) return `tel:+973${DEFAULT_STORE_CALL_NUMBER}`;
  if (trimmed.startsWith('+')) return `tel:+${digits}`;
  if (digits.startsWith('00')) return `tel:+${digits.slice(2)}`;
  if (digits.length === 8) return `tel:+973${digits}`;
  return `tel:+${digits}`;
}

/**
 * Normalizes a Bahrain local or international number into digits for `wa.me/<digits>`.
 */
export function formatStoreWhatsAppDigits(rawPhone: string): string {
  const trimmed = rawPhone.trim();
  const digits = trimmed.replace(/[^\d]/g, '');
  if (!digits) return `973${DEFAULT_STORE_WHATSAPP_NUMBER}`;
  if (trimmed.startsWith('+')) return digits;
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.length === 8) return `973${digits}`;
  return digits;
}

export function formatCurrency(amount: number): string {
  return `BD ${amount.toFixed(2)}`;
}

export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) {
    return 'Email address is required.';
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(trimmed)) {
    return 'Enter a valid email address (e.g. name@example.com).';
  }
  return null;
}

export function validatePhone(phone: string): string | null {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) {
    return 'Phone number is required.';
  }
  if (digits.length < 7 || digits.length > 15) {
    return 'Enter a valid phone number (7–15 digits).';
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) {
    return 'Password is required.';
  }
  if (password.length < 6) {
    return 'Password must be at least 6 characters.';
  }
  return null;
}

export function validateRequired(value: string, label: string): string | null {
  if (!value.trim()) {
    return `${label} is required.`;
  }
  return null;
}

export function hashPasswordSync(password: string): string {
  // Deterministic lightweight hash for local client demo auth persistence
  let hash = 2166136261;
  for (let i = 0; i < password.length; i += 1) {
    hash ^= password.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `anosh_v1_${(hash >>> 0).toString(16)}`;
}

export function formatDateShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return iso;
  }
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatTimeShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return '';
  }
  return d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

/**
 * Returns a shallow copy omitting `undefined` properties so Firestore writes
 * never fail on optional unset fields.
 */
export function omitUndefined<T extends object>(obj: T): Partial<T> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      cleaned[key] = value;
    }
  }
  return cleaned as Partial<T>;
}

/** Normalizes a phone string into its matching tail digits for account recovery. */
export function normalizePhoneDigits(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return '';
  return digits.length > 8 ? digits.slice(-8) : digits;
}
