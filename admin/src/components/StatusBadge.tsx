import React from 'react';
import { ChevronDown } from 'lucide-react';
import { getStatusLabel } from '../i18n/strings';
import { AdminLanguage, OrderStatus } from '../types';

export const ORDER_STATUS_OPTIONS: readonly OrderStatus[] = [
  'pending',
  'accepted',
  'processing',
  'on_the_way',
  'delivered',
  'rejected',
  'cancelled',
];

const STATUS_STYLE: Record<OrderStatus, string> = {
  pending:
    'bg-[#FFE4E6] text-[#9E1B2A] border-[#FCA5A5] dark:bg-[#4A1822] dark:text-[#FDA4AF] dark:border-[#7F1D2C]',
  accepted:
    'bg-[#E0F2FE] text-[#0369A1] border-[#7DD3FC] dark:bg-[#0C4A6E] dark:text-[#BAE6FD] dark:border-[#0369A1]',
  rejected:
    'bg-[#FEE2E2] text-[#991B1B] border-[#F87171] dark:bg-[#450A0A] dark:text-[#FCA5A5] dark:border-[#B91C1C]',
  processing:
    'bg-[#EFF6FF] text-[#1D4ED8] border-[#93C5FD] dark:bg-[#172554] dark:text-[#93C5FD] dark:border-[#1D4ED8]',
  on_the_way:
    'bg-[#DBEAFE] text-[#1E40AF] border-[#60A5FA] dark:bg-[#1E3A8A] dark:text-[#BFDBFE] dark:border-[#2563EB]',
  delivered:
    'bg-[#DCFCE7] text-[#166534] border-[#86EFAC] dark:bg-[#14532D] dark:text-[#BBF7D0] dark:border-[#15803D]',
  cancelled:
    'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1] dark:bg-[#1E293B] dark:text-[#94A3B8] dark:border-[#334155]',
};

export const OrderStatusBadge: React.FC<{
  status: OrderStatus;
  language: AdminLanguage;
}> = ({ status, language }) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[status]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {getStatusLabel(language, status)}
    </span>
  );
};

export const OrderStatusSelect: React.FC<{
  status: OrderStatus;
  language: AdminLanguage;
  disabled?: boolean;
  onChange: (nextStatus: OrderStatus) => void;
  className?: string;
  compact?: boolean;
}> = ({
  status,
  language,
  disabled = false,
  onChange,
  className = '',
  compact = false,
}) => {
  return (
    <div className={`relative inline-flex items-center ${className}`}>
      <select
        value={status}
        disabled={disabled}
        aria-label={language === 'ar' ? 'تغيير حالة الطلب' : 'Select order status'}
        onChange={(e) => {
          const next = e.target.value as OrderStatus;
          if (next !== status) {
            onChange(next);
          }
        }}
        className={`w-full cursor-pointer appearance-none rounded-xl border font-bold transition outline-none focus:ring-2 focus:ring-[#9E1B2A]/35 disabled:cursor-wait disabled:opacity-60 ${
          compact ? 'py-1.5 ps-2.5 pe-7 text-[11px]' : 'py-2 ps-3 pe-8 text-xs'
        } ${STATUS_STYLE[status]}`}
      >
        {ORDER_STATUS_OPTIONS.map((opt) => (
          <option
            key={opt}
            value={opt}
            className="bg-white font-semibold text-[#0F172A] dark:bg-[#151E32] dark:text-white"
          >
            {getStatusLabel(language, opt)}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute end-2.5 h-3.5 w-3.5 opacity-80"
      />
    </div>
  );
};

export const StockStatusBadge: React.FC<{
  stock: number;
  language: AdminLanguage;
}> = ({ stock, language }) => {
  const isOut = stock <= 0;
  const isLow = stock > 0 && stock <= 5;
  const label = isOut
    ? language === 'ar'
      ? 'نفد المخزون'
      : 'Out of Stock'
    : isLow
      ? language === 'ar'
        ? `منخفض (${stock})`
        : `Low (${stock})`
      : language === 'ar'
        ? `متوفر (${stock})`
        : `In Stock (${stock})`;

  const cls = isOut
    ? 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5] dark:bg-[#7F1D1D]/50 dark:text-[#FECACA] dark:border-[#991B1B]'
    : isLow
      ? 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D] dark:bg-[#78350F]/40 dark:text-[#FDE68A] dark:border-[#B45309]'
      : 'bg-[#E0F2FE] text-[#075985] border-[#7DD3FC] dark:bg-[#0C4A6E]/60 dark:text-[#BAE6FD] dark:border-[#0284C7]';

  return (
    <span
      className={`tabular-nums inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}
    >
      {label}
    </span>
  );
};
