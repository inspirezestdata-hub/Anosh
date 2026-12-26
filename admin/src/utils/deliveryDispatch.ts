import { AdminLanguage, DeliveryVehicleType, Order } from '../types';

export const DEFAULT_DISPATCH_COURIER = 'Anosh Dispatch';

export const VEHICLE_TYPE_OPTIONS: ReadonlyArray<{
  value: DeliveryVehicleType;
  labelEn: string;
  labelAr: string;
}> = [
  { value: 'van', labelEn: 'Delivery Van', labelAr: 'فان توصيل' },
  { value: 'pickup', labelEn: 'Pickup Truck', labelAr: 'بيك أب' },
  { value: 'car', labelEn: 'Car / Sedan', labelAr: 'سيارة' },
  { value: 'bike', labelEn: 'Motorbike', labelAr: 'دراجة نارية' },
];

export function getVehicleLabel(
  vehicleType: DeliveryVehicleType,
  language: AdminLanguage = 'en',
): string {
  const found = VEHICLE_TYPE_OPTIONS.find((v) => v.value === vehicleType);
  if (!found) return vehicleType;
  return language === 'ar' ? found.labelAr : found.labelEn;
}

export function formatPartnerVehicleSummary(
  vehicleType: DeliveryVehicleType,
  vehiclePlate?: string,
  language: AdminLanguage = 'en',
): string {
  const base = getVehicleLabel(vehicleType, language);
  const plate = vehiclePlate?.trim();
  return plate ? `${base} • ${plate}` : base;
}

export function formatWhatsAppDigits(rawPhone: string): string {
  const digits = rawPhone.replace(/[^\d]/g, '');
  if (!digits) return '';
  return digits.length === 8 ? `973${digits}` : digits;
}

export function normalizePhoneDigits(rawPhone: string): string {
  return rawPhone.replace(/[^\d]/g, '');
}

export function isOrderAssignedToPartner(order: Order): boolean {
  return Boolean(
    order.assignedPartnerId ||
      (order.courierName.trim().length > 0 &&
        order.courierName.trim() !== DEFAULT_DISPATCH_COURIER),
  );
}

export function formatOrderBahrainLines(
  order: Pick<Order, 'addressLine' | 'addressLines' | 'city'>,
): string[] {
  if (Array.isArray(order.addressLines) && order.addressLines.length > 0) {
    return order.addressLines;
  }
  const line = order.addressLine?.trim() ?? '';
  const area = order.city?.trim() ?? '';
  const country = 'Kingdom of Bahrain';
  const result = [line];
  if (area && !line.toLowerCase().includes(area.toLowerCase())) {
    result.push(area);
  }
  if (!line.toLowerCase().includes('bahrain') && area.toLowerCase() !== 'kingdom of bahrain') {
    result.push(country);
  }
  return result.filter(Boolean);
}

export function buildDriverDispatchWhatsAppText(order: Order): string {
  const speedTag = order.deliverySpeed === 'fast' ? ' [FAST 4h]' : '';
  const itemsText = order.items
    .map((item) => `• ${item.quantity}x ${item.productName} (${item.sizeLabel})`)
    .join('\n');
  const addressText = formatOrderBahrainLines(order).join('\n');

  const lines = [
    `Anosh Delivery Assignment — #${order.orderNumber}${speedTag}`,
    `Customer: ${order.customerName}`,
    order.customerPhone ? `Phone: ${order.customerPhone}` : null,
    `Address:\n${addressText}`,
    `Window: ${order.deliveryWindow}`,
    `COD Total: BD ${Number(order.total || 0).toFixed(3)}`,
    itemsText ? `Items:\n${itemsText}` : null,
  ].filter((line): line is string => Boolean(line));

  return lines.join('\n');
}

export function buildDriverDispatchWhatsAppUrl(
  partnerPhone: string,
  order: Order,
): string {
  const digits = formatWhatsAppDigits(partnerPhone);
  if (!digits) return '';
  return `https://wa.me/${digits}?text=${encodeURIComponent(
    buildDriverDispatchWhatsAppText(order),
  )}`;
}
