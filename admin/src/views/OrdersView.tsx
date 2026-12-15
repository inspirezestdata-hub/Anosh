import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Phone,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { OrderStatusBadge, OrderStatusSelect } from '../components/StatusBadge';
import { useAdmin } from '../context/AdminContext';
import { formatBhd, getImageUrl } from '../data/seed';
import { getStatusLabel } from '../i18n/strings';
import { Order, OrderStatus } from '../types';

type OrderTabFilter = 'all' | 'cancel_requests' | OrderStatus;

const STATUS_TABS: OrderTabFilter[] = [
  'all',
  'cancel_requests',
  'pending',
  'accepted',
  'processing',
  'on_the_way',
  'delivered',
  'rejected',
  'cancelled',
];

function isActiveCancelRequest(order: Order): boolean {
  return (
    Boolean(order.cancellationRequested) &&
    order.status !== 'cancelled' &&
    order.status !== 'rejected' &&
    order.status !== 'delivered'
  );
}

function isTerminalStatus(status: OrderStatus): boolean {
  return (
    status === 'delivered' ||
    status === 'rejected' ||
    status === 'cancelled'
  );
}

export const OrdersView: React.FC = () => {
  const {
    orders,
    language,
    t,
    globalQuery,
    updatingOrderIds,
    updateOrderStatus,
  } = useAdmin();

  const [statusFilter, setStatusFilter] = useState<OrderTabFilter>('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const pendingCancelRequestsCount = useMemo(
    () => orders.filter(isActiveCancelRequest).length,
    [orders],
  );

  const filteredOrders = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter === 'cancel_requests') {
        if (!isActiveCancelRequest(o)) return false;
      } else if (statusFilter !== 'all' && o.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return `${o.orderNumber} ${o.customerName} ${o.city} ${o.items
        .map((i) => i.productName)
        .join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [globalQuery, orders, statusFilter]);

  const selectedOrder: Order | null = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#0F172A] dark:text-white">
            {t('navOrders')}
          </h1>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
            {t('recentOrdersSub')}
          </p>
        </div>
      </div>

      {/* Active Cancellation Request Banner */}
      {pendingCancelRequestsCount > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F59E0B] bg-[#FEF3C7] px-4 py-3 text-xs text-[#92400E] dark:border-[#92400E] dark:bg-[#78350F]/35 dark:text-[#FDE68A]">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706]" />
            <div>
              <p className="font-bold">
                {pendingCancelRequestsCount}{' '}
                {pendingCancelRequestsCount === 1
                  ? 'customer cancellation request awaiting approval'
                  : 'customer cancellation requests awaiting approval'}
              </p>
              <p className="text-[11px] opacity-90">
                Review each request and click Approve &amp; Cancel to cancel the order and restore inventory.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setStatusFilter('cancel_requests')}
            className="cursor-pointer rounded-xl bg-[#9E1B2A] px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#7F1522]"
          >
            {t('cancellationRequestsTab')} ({pendingCancelRequestsCount})
          </button>
        </div>
      ) : null}

      {/* Status Filter Pills */}
      <div className="scrollbar-none flex w-full min-w-0 gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
        {STATUS_TABS.map((status) => {
          const count =
            status === 'all'
              ? orders.length
              : status === 'cancel_requests'
                ? pendingCancelRequestsCount
                : orders.filter((o) => o.status === status).length;
          const active = statusFilter === status;
          return (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'border-[#9E1B2A] bg-[#9E1B2A] text-white'
                  : status === 'cancel_requests' && pendingCancelRequestsCount > 0
                    ? 'border-[#F59E0B] bg-[#FEF3C7] text-[#92400E] hover:bg-[#FDE68A]/70 dark:border-[#92400E] dark:bg-[#78350F]/40 dark:text-[#FDE68A]'
                    : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1] dark:border-[#273552] dark:bg-[#151E32] dark:text-[#CBD5E1]'
              }`}
            >
              <span>
                {status === 'all'
                  ? t('allStatuses')
                  : status === 'cancel_requests'
                    ? t('cancellationRequestsTab')
                    : getStatusLabel(language, status)}
              </span>
              <span
                className={`tabular-nums rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-[#F1F5F9] text-[#0F172A] dark:bg-[#1E2A45] dark:text-white'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Orders Mobile Cards + Desktop Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xs dark:border-[#273552] dark:bg-[#151E32]">
        <div className="space-y-3 p-3.5 md:hidden">
          {filteredOrders.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#64748B]">
              {t('noResults')}
            </p>
          ) : (
            filteredOrders.map((order) => (
              <article
                key={order.id}
                className="space-y-3 rounded-xl border border-[#E2E8F0] bg-[#FAFAFC] p-3.5 text-xs dark:border-[#273552] dark:bg-[#1E2A45]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => setSelectedOrderId(order.id)}
                      className="tabular-nums cursor-pointer text-sm font-extrabold text-[#9E1B2A] hover:underline dark:text-[#FF8FA3]"
                    >
                      {order.orderNumber}
                    </button>
                    <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                      {new Date(order.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <OrderStatusBadge status={order.status} language={language} />
                    {isActiveCancelRequest(order) && (
                      <span className="rounded-full border border-[#F59E0B] bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-bold text-[#92400E] dark:border-[#92400E] dark:bg-[#78350F]/50 dark:text-[#FDE68A]">
                        {t('cancellationInReviewBadge')}
                      </span>
                    )}
                    {order.deliverySpeed === 'fast' && (
                      <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-bold text-[#92400E] dark:bg-[#78350F] dark:text-[#FDE68A]">
                        FAST 4h
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <p className="font-bold text-[#0F172A] dark:text-white">
                    {order.customerName}{' '}
                    <span className="font-normal text-[#64748B] dark:text-[#94A3B8]">
                      • {order.city}
                    </span>
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-[#475569] dark:text-[#CBD5E1]">
                    {order.items
                      .map((i) => `${i.quantity}x ${i.productName}`)
                      .join(', ')}
                  </p>
                  <p className="mt-1 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    {order.deliveryWindow}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-[#E2E8F0] pt-2.5 dark:border-[#273552]">
                  <span className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                    COD (Cash or BenefitPay)
                  </span>
                  <span className="tabular-nums shrink-0 text-sm font-extrabold text-[#0F172A] dark:text-white">
                    {formatBhd(order.total)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isActiveCancelRequest(order) ? (
                    <>
                      <button
                        type="button"
                        disabled={Boolean(updatingOrderIds[order.id])}
                        onClick={() => updateOrderStatus(order.id, 'cancelled')}
                        className="cursor-pointer rounded-xl bg-[#9E1B2A] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#7F1522] disabled:cursor-wait disabled:opacity-60"
                      >
                        {t('approveCancelOrder')}
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(updatingOrderIds[order.id])}
                        onClick={() =>
                          updateOrderStatus(order.id, order.status, {
                            dismissCancellationRequest: true,
                          })
                        }
                        className="cursor-pointer rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-2 text-xs font-semibold text-[#475569] hover:text-[#0F172A] disabled:cursor-wait disabled:opacity-60 dark:border-[#334155] dark:bg-[#151E32] dark:text-[#CBD5E1]"
                      >
                        {t('declineCancelRequest')}
                      </button>
                    </>
                  ) : null}
                  {order.status === 'pending' && !isActiveCancelRequest(order) ? (
                    <>
                      <button
                        type="button"
                        disabled={Boolean(updatingOrderIds[order.id])}
                        onClick={() => updateOrderStatus(order.id, 'accepted')}
                        className="cursor-pointer rounded-xl bg-[#9E1B2A] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#7F1522] disabled:cursor-wait disabled:opacity-60"
                      >
                        {t('acceptOrder')}
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(updatingOrderIds[order.id])}
                        onClick={() => updateOrderStatus(order.id, 'rejected')}
                        className="cursor-pointer rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-xs font-bold text-[#991B1B] transition hover:bg-[#FEE2E2] disabled:cursor-wait disabled:opacity-60 dark:border-[#7F1D2C] dark:bg-[#4A1822] dark:text-[#FCA5A5]"
                      >
                        {t('rejectOrder')}
                      </button>
                    </>
                  ) : null}
                  <OrderStatusSelect
                    status={order.status}
                    language={language}
                    disabled={Boolean(updatingOrderIds[order.id])}
                    onChange={(nextStatus) =>
                      updateOrderStatus(order.id, nextStatus)
                    }
                    className="min-w-[132px] flex-1"
                  />
                  <button
                    type="button"
                    onClick={() => setSelectedOrderId(order.id)}
                    className="cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#475569] hover:text-[#0F172A] dark:border-[#273552] dark:bg-[#151E32] dark:text-[#CBD5E1]"
                  >
                    View
                  </button>
                </div>
              </article>
            ))
          )}
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-[#94A3B8]">
              <tr>
                <th className="px-4 py-3 font-semibold">Order ID</th>
                <th className="px-4 py-3 font-semibold">Customer &amp; City</th>
                <th className="px-4 py-3 font-semibold">Items</th>
                <th className="px-4 py-3 font-semibold">Total (COD)</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#273552]">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 text-center text-sm text-[#64748B]"
                  >
                    {t('noResults')}
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => (
                  <tr
                    key={order.id}
                    className="transition hover:bg-[#FAFAFC] dark:hover:bg-[#1E2A45]/60"
                  >
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => setSelectedOrderId(order.id)}
                        className="tabular-nums cursor-pointer font-bold text-[#9E1B2A] hover:underline dark:text-[#FF8FA3]"
                      >
                        {order.orderNumber}
                      </button>
                      <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        {new Date(order.createdAt).toLocaleString()}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#0F172A] dark:text-white">
                        {order.customerName}
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        {order.city}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="max-w-[220px] truncate font-medium text-[#0F172A] dark:text-white">
                        {order.items
                          .map((i) => `${i.quantity}x ${i.productName}`)
                          .join(', ')}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        {order.deliverySpeed === 'fast' && (
                          <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-bold text-[#92400E] dark:bg-[#78350F] dark:text-[#FDE68A]">
                            FAST 4h
                          </span>
                        )}
                        <span>{order.deliveryWindow}</span>
                      </div>
                    </td>
                    <td className="tabular-nums px-4 py-3.5 font-bold text-[#0F172A] dark:text-white">
                      {formatBhd(order.total)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col items-start gap-1">
                        <OrderStatusBadge
                          status={order.status}
                          language={language}
                        />
                        {isActiveCancelRequest(order) && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#F59E0B] bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-bold text-[#92400E] dark:border-[#92400E] dark:bg-[#78350F]/50 dark:text-[#FDE68A]">
                            <AlertTriangle className="h-3 w-3" />
                            {t('cancellationInReviewBadge')}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        {isActiveCancelRequest(order) ? (
                          <>
                            <button
                              type="button"
                              disabled={Boolean(updatingOrderIds[order.id])}
                              onClick={() =>
                                updateOrderStatus(order.id, 'cancelled')
                              }
                              className="cursor-pointer rounded-lg bg-[#9E1B2A] px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#7F1522] disabled:cursor-wait disabled:opacity-60"
                            >
                              {t('approveCancelOrder')}
                            </button>
                            <button
                              type="button"
                              disabled={Boolean(updatingOrderIds[order.id])}
                              onClick={() =>
                                updateOrderStatus(order.id, order.status, {
                                  dismissCancellationRequest: true,
                                })
                              }
                              className="cursor-pointer rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-[11px] font-semibold text-[#475569] hover:text-[#0F172A] disabled:cursor-wait disabled:opacity-60 dark:border-[#334155] dark:text-[#CBD5E1]"
                            >
                              {t('declineCancelRequest')}
                            </button>
                          </>
                        ) : null}
                        {order.status === 'pending' && !isActiveCancelRequest(order) ? (
                          <>
                            <button
                              type="button"
                              disabled={Boolean(updatingOrderIds[order.id])}
                              onClick={() =>
                                updateOrderStatus(order.id, 'accepted')
                              }
                              className="cursor-pointer rounded-lg bg-[#9E1B2A] px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#7F1522] disabled:cursor-wait disabled:opacity-60"
                            >
                              {t('acceptOrder')}
                            </button>
                            <button
                              type="button"
                              disabled={Boolean(updatingOrderIds[order.id])}
                              onClick={() =>
                                updateOrderStatus(order.id, 'rejected')
                              }
                              className="cursor-pointer rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-2.5 py-1.5 text-[11px] font-bold text-[#991B1B] transition hover:bg-[#FEE2E2] disabled:cursor-wait disabled:opacity-60 dark:border-[#7F1D2C] dark:bg-[#4A1822] dark:text-[#FCA5A5]"
                            >
                              {t('rejectOrder')}
                            </button>
                          </>
                        ) : null}
                        <OrderStatusSelect
                          compact
                          status={order.status}
                          language={language}
                          disabled={Boolean(updatingOrderIds[order.id])}
                          onChange={(nextStatus) =>
                            updateOrderStatus(order.id, nextStatus)
                          }
                        />
                        <button
                          type="button"
                          onClick={() => setSelectedOrderId(order.id)}
                          className="cursor-pointer rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-[11px] font-semibold text-[#475569] hover:text-[#0F172A] dark:border-[#273552] dark:text-[#CBD5E1]"
                        >
                          View
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Detail Slide-Over Drawer */}
      {selectedOrder ? (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-xs"
            onClick={() => setSelectedOrderId(null)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-full max-w-md flex-col justify-between overflow-y-auto bg-white p-4 shadow-2xl sm:p-6 dark:bg-[#151E32]">
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4 dark:border-[#273552]">
                <div>
                  <span className="tabular-nums text-xs font-bold text-[#9E1B2A] dark:text-[#FF8FA3]">
                    {selectedOrder.orderNumber}
                  </span>
                  <h2 className="font-display text-xl font-extrabold text-[#0F172A] dark:text-white">
                    {selectedOrder.customerName}
                  </h2>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <OrderStatusBadge
                      status={selectedOrder.status}
                      language={language}
                    />
                    {isActiveCancelRequest(selectedOrder) && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#F59E0B] bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold text-[#92400E] dark:border-[#92400E] dark:bg-[#78350F]/50 dark:text-[#FDE68A]">
                        <AlertTriangle className="h-3 w-3" />
                        {t('cancellationInReviewBadge')}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedOrderId(null)}
                  aria-label="Close order details"
                  className="cursor-pointer rounded-xl p-2 text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#1E2A45]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Delivery Details */}
              <div className="space-y-2 rounded-2xl border border-[#E2E8F0] bg-[#FAFAFC] p-4 text-xs dark:border-[#273552] dark:bg-[#1E2A45]">
                <p className="flex items-center gap-2 font-semibold text-[#0F172A] dark:text-white">
                  <MapPin className="h-4 w-4 text-[#9E1B2A]" />
                  <span>
                    {selectedOrder.city} — {selectedOrder.addressLine}
                  </span>
                </p>
                <p className="flex items-center gap-2 text-[#475569] dark:text-[#CBD5E1]">
                  <Phone className="h-4 w-4 text-[#0284C7]" />
                  <span className="tabular-nums">
                    {selectedOrder.customerPhone}
                  </span>
                </p>
                <p className="flex items-center gap-2 text-[#475569] dark:text-[#CBD5E1]">
                  <Truck className="h-4 w-4 text-[#0284C7]" />
                  <span>
                    Delivery Window:{' '}
                    <strong className="text-[#0F172A] dark:text-white">
                      {selectedOrder.deliveryWindow}
                    </strong>
                  </span>
                </p>
                <p className="flex items-center gap-2 text-[#475569] dark:text-[#CBD5E1]">
                  <Truck className="h-4 w-4 text-[#0284C7]" />
                  <span>
                    Payment Method:{' '}
                    <strong>Cash on Delivery</strong> (Cash or BenefitPay on
                    Delivery)
                  </span>
                </p>
              </div>

              {/* Line Items */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold tracking-wide text-[#64748B] uppercase dark:text-[#94A3B8]">
                  Order Items ({selectedOrder.items.length})
                </h3>
                {selectedOrder.items.map((item, idx) => (
                  <div
                    key={`${item.productId}-${idx}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] p-3 dark:border-[#273552]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <img
                        src={getImageUrl(item.imageKey)}
                        alt={item.productName}
                        className="h-11 w-11 rounded-lg object-cover"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[#0F172A] dark:text-white">
                          {item.productName}
                        </p>
                        <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                          {item.sizeLabel} • Qty {item.quantity}
                        </p>
                      </div>
                    </div>
                    <span className="tabular-nums shrink-0 text-xs font-bold text-[#0F172A] dark:text-white">
                      {formatBhd(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              {/* COD Summary */}
              <div className="space-y-1.5 rounded-2xl bg-[#F8FAFC] p-4 text-xs dark:bg-[#1E2A45]">
                <div className="flex justify-between text-[#64748B] dark:text-[#94A3B8]">
                  <span>Subtotal</span>
                  <span className="tabular-nums">
                    {formatBhd(selectedOrder.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-[#64748B] dark:text-[#94A3B8]">
                  <span>Delivery Fee</span>
                  <span className="tabular-nums">
                    {selectedOrder.deliveryFee === 0
                      ? 'FREE'
                      : formatBhd(selectedOrder.deliveryFee)}
                  </span>
                </div>
                {(selectedOrder.firstOrderDiscount ?? 0) > 0 ? (
                  <div className="flex justify-between font-bold text-emerald-700 dark:text-emerald-400">
                    <span>First Order Discount</span>
                    <span className="tabular-nums">
                      -{formatBhd(selectedOrder.firstOrderDiscount ?? 0)}
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between border-t border-[#E2E8F0] pt-2 text-sm font-extrabold text-[#0F172A] dark:border-[#273552] dark:text-white">
                  <span>Total COD Due</span>
                  <span className="tabular-nums text-[#9E1B2A] dark:text-[#FF8FA3]">
                    {formatBhd(selectedOrder.total)}
                  </span>
                </div>
              </div>
            </div>

            {/* Footer Controls */}
            <div className="mt-6 space-y-3 border-t border-[#E2E8F0] pt-4 dark:border-[#273552]">
              {isActiveCancelRequest(selectedOrder) ? (
                <div className="space-y-2 rounded-2xl border border-[#F59E0B] bg-[#FEF3C7] p-3 text-xs text-[#92400E] dark:border-[#92400E] dark:bg-[#78350F]/40 dark:text-[#FDE68A]">
                  <p className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706]" />
                    <span>{t('cancellationInReviewBadge')}</span>
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={Boolean(updatingOrderIds[selectedOrder.id])}
                      onClick={() =>
                        updateOrderStatus(selectedOrder.id, 'cancelled')
                      }
                      className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#9E1B2A] px-3 py-2 text-xs font-bold text-white hover:bg-[#7F1522] disabled:cursor-wait disabled:opacity-60"
                    >
                      <XCircle className="h-4 w-4" />
                      <span>{t('approveCancelOrder')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(updatingOrderIds[selectedOrder.id])}
                      onClick={() =>
                        updateOrderStatus(
                          selectedOrder.id,
                          selectedOrder.status,
                          { dismissCancellationRequest: true },
                        )
                      }
                      className="cursor-pointer rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-bold text-[#475569] hover:text-[#0F172A] disabled:cursor-wait disabled:opacity-60 dark:border-[#334155] dark:bg-[#151E32] dark:text-[#CBD5E1]"
                    >
                      {t('declineCancelRequest')}
                    </button>
                  </div>
                </div>
              ) : null}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold tracking-wide text-[#64748B] uppercase dark:text-[#94A3B8]">
                  {t('orderStatusLabel')}
                </label>
                <OrderStatusSelect
                  status={selectedOrder.status}
                  language={language}
                  disabled={Boolean(updatingOrderIds[selectedOrder.id])}
                  onChange={(nextStatus) =>
                    updateOrderStatus(selectedOrder.id, nextStatus)
                  }
                  className="w-full"
                />
              </div>
              {!isTerminalStatus(selectedOrder.status) ? (
                <div className="flex flex-wrap gap-2">
                  {selectedOrder.status === 'pending' ? (
                    <>
                      <button
                        type="button"
                        disabled={Boolean(updatingOrderIds[selectedOrder.id])}
                        onClick={() =>
                          updateOrderStatus(selectedOrder.id, 'accepted')
                        }
                        className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#9E1B2A] px-3 py-2.5 text-xs font-bold text-white hover:bg-[#7F1522] disabled:cursor-wait disabled:opacity-60"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>{t('acceptOrder')}</span>
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(updatingOrderIds[selectedOrder.id])}
                        onClick={() =>
                          updateOrderStatus(selectedOrder.id, 'rejected')
                        }
                        className="flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2.5 text-xs font-bold text-[#991B1B] hover:bg-[#FEE2E2] disabled:cursor-wait disabled:opacity-60 dark:border-[#7F1D2C] dark:bg-[#4A1822] dark:text-[#FCA5A5]"
                      >
                        <XCircle className="h-4 w-4" />
                        <span>{t('rejectOrder')}</span>
                      </button>
                    </>
                  ) : null}
                  <button
                    type="button"
                    disabled={Boolean(updatingOrderIds[selectedOrder.id])}
                    onClick={() =>
                      updateOrderStatus(selectedOrder.id, 'cancelled')
                    }
                    className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-xs font-bold text-[#475569] hover:bg-[#F1F5F9] disabled:cursor-wait disabled:opacity-60 dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#CBD5E1]"
                  >
                    <XCircle className="h-4 w-4" />
                    <span>{t('cancelOrder')}</span>
                  </button>
                </div>
              ) : null}
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
};
