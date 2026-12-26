import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCw,
  Send,
  Truck,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import { OrderStatusBadge, OrderStatusSelect } from '../components/StatusBadge';
import { useAdmin } from '../context/AdminContext';
import { formatBhd, getImageUrl } from '../data/seed';
import { getStatusLabel } from '../i18n/strings';
import { DeliveryPartner, Order, OrderStatus } from '../types';
import {
  buildDriverDispatchWhatsAppUrl,
  formatOrderBahrainLines,
  isOrderAssignedToPartner,
} from '../utils/deliveryDispatch';

type OrderTabFilter = 'all' | 'cancel_requests' | 'unassigned' | OrderStatus;

const STATUS_TABS: OrderTabFilter[] = [
  'all',
  'cancel_requests',
  'unassigned',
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
    totalOrdersCount,
    serverStatusCounts,
    loadOrdersForStatus,
    hasMoreOrders,
    loadingMoreOrders,
    searchingOrders,
    loadMoreOrders,
    searchOrdersByQuery,
    clearOrderSearch,
    deliveryPartners,
    language,
    t,
    globalQuery,
    updatingOrderIds,
    updateOrderStatus,
    markOrdersDeliveredBulk,
    assignDeliveryPartner,
    setSection,
  } = useAdmin();

  const [statusFilter, setStatusFilter] = useState<OrderTabFilter>('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [draftPartnerId, setDraftPartnerId] = useState<string>('');
  const [notifyCustomerOnAssign, setNotifyCustomerOnAssign] = useState<boolean>(true);
  const [bulkDeliverModalOpen, setBulkDeliverModalOpen] = useState(false);
  const [bulkDelivering, setBulkDelivering] = useState(false);

  const activePartners = useMemo(
    () => deliveryPartners.filter((p) => p.active),
    [deliveryPartners],
  );

  const resolvePartnerOptionsForOrder = (order: Order): DeliveryPartner[] => {
    if (!order.assignedPartnerId) return activePartners;
    const existsInActive = activePartners.some(
      (p) => p.id === order.assignedPartnerId,
    );
    if (existsInActive) return activePartners;
    const assigned = deliveryPartners.find(
      (p) => p.id === order.assignedPartnerId,
    );
    return assigned ? [assigned, ...activePartners] : activePartners;
  };

  const pendingCancelRequestsCount = useMemo(
    () => orders.filter(isActiveCancelRequest).length,
    [orders],
  );

  const unassignedOrdersCount = useMemo(
    () =>
      orders.filter(
        (o) => !isTerminalStatus(o.status) && !isOrderAssignedToPartner(o),
      ).length,
    [orders],
  );

  const bulkEligibleOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === 'accepted' ||
          o.status === 'processing' ||
          (!isTerminalStatus(o.status) && !isOrderAssignedToPartner(o)),
      ),
    [orders],
  );

  const bulkBreakdown = useMemo(() => {
    let confirmed = 0;
    let processing = 0;
    let otherUnassigned = 0;
    for (const o of bulkEligibleOrders) {
      if (o.status === 'accepted') confirmed += 1;
      else if (o.status === 'processing') processing += 1;
      else otherUnassigned += 1;
    }
    return { confirmed, processing, otherUnassigned };
  }, [bulkEligibleOrders]);

  const handleConfirmBulkDeliver = async () => {
    if (bulkDelivering || bulkEligibleOrders.length === 0) return;
    setBulkDelivering(true);
    try {
      const res = await markOrdersDeliveredBulk(
        bulkEligibleOrders.map((o) => o.id),
      );
      if (res.ok) {
        setBulkDeliverModalOpen(false);
      }
    } finally {
      setBulkDelivering(false);
    }
  };

  const filteredOrders = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter === 'cancel_requests') {
        if (!isActiveCancelRequest(o)) return false;
      } else if (statusFilter === 'unassigned') {
        if (isTerminalStatus(o.status) || isOrderAssignedToPartner(o)) {
          return false;
        }
      } else if (statusFilter !== 'all' && o.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return `${o.orderNumber} ${o.customerName} ${o.city} ${o.courierName} ${o.courierPhone ?? ''} ${o.items
        .map((i) => i.productName)
        .join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [globalQuery, orders, statusFilter]);

  useEffect(() => {
    const trimmed = globalQuery.trim();
    if (trimmed.length < 3) {
      clearOrderSearch();
      return;
    }
    const timer = window.setTimeout(() => {
      void searchOrdersByQuery(trimmed);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [clearOrderSearch, globalQuery, searchOrdersByQuery]);

  const selectedOrder: Order | null = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId],
  );

  useEffect(() => {
    if (!selectedOrder) {
      setDraftPartnerId('');
      return;
    }
    setDraftPartnerId(selectedOrder.assignedPartnerId ?? '');
  }, [selectedOrder?.id, selectedOrder?.assignedPartnerId]);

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

        {bulkEligibleOrders.length > 0 ? (
          <button
            type="button"
            disabled={bulkDelivering}
            onClick={() => setBulkDeliverModalOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#166534] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#14532D] disabled:cursor-wait disabled:opacity-60"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>
              {language === 'ar'
                ? `تعيين الكل كمُسلّم (${bulkEligibleOrders.length})`
                : `Mark Unassigned / Confirmed / Processing Delivered (${bulkEligibleOrders.length})`}
            </span>
          </button>
        ) : null}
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
              ? totalOrdersCount
              : status === 'cancel_requests'
                ? pendingCancelRequestsCount
                : status === 'unassigned'
                  ? unassignedOrdersCount
                  : serverStatusCounts
                    ? (serverStatusCounts[status] ?? 0)
                    : orders.filter((o) => o.status === status).length;
          const active = statusFilter === status;
          return (
            <button
              key={status}
              type="button"
              onClick={() => {
                setStatusFilter(status);
                if (
                  status === 'delivered' ||
                  status === 'rejected' ||
                  status === 'cancelled'
                ) {
                  void loadOrdersForStatus(status);
                }
              }}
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
                    : status === 'unassigned'
                      ? t('unassignedOrdersFilter')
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
                    {isOrderAssignedToPartner(order)
                      ? `${order.courierName}${order.courierPhone ? ` • ${order.courierPhone}` : ''}`
                      : t('unassignedLabel')}
                  </span>
                  <span className="tabular-nums shrink-0 text-sm font-extrabold text-[#0F172A] dark:text-white">
                    {formatBhd(order.total)}
                  </span>
                </div>

                {!isTerminalStatus(order.status) ? (
                  <div className="flex items-center gap-2">
                    <select
                      value={order.assignedPartnerId ?? ''}
                      disabled={Boolean(updatingOrderIds[order.id])}
                      aria-label={t('deliveryPartnerLabel')}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        void assignDeliveryPartner({
                          orderId: order.id,
                          partnerId: nextId || null,
                        });
                      }}
                      className="min-w-0 flex-1 rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-2 text-xs font-semibold text-[#0F172A] outline-none focus:border-[#9E1B2A] disabled:opacity-60 dark:border-[#273552] dark:bg-[#151E32] dark:text-white"
                    >
                      <option value="">{t('unassignedLabel')}</option>
                      {resolvePartnerOptionsForOrder(order).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.phone})
                        </option>
                      ))}
                    </select>
                    {isOrderAssignedToPartner(order) && order.courierPhone ? (
                      <a
                        href={buildDriverDispatchWhatsAppUrl(order.courierPhone, order)}
                        target="_blank"
                        rel="noreferrer"
                        title={t('sendWhatsAppDispatch')}
                        className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#DCFCE7] px-2.5 py-2 text-[11px] font-bold text-[#166534] hover:bg-[#BBF7D0] dark:bg-[#14532D] dark:text-[#BBF7D0]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>WA</span>
                      </a>
                    ) : null}
                  </div>
                ) : null}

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
          <table className="w-full min-w-[920px] text-left text-xs">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-[#94A3B8]">
              <tr>
                <th className="px-4 py-3 font-semibold">Order ID</th>
                <th className="px-4 py-3 font-semibold">Customer &amp; City</th>
                <th className="px-4 py-3 font-semibold">Items</th>
                <th className="px-4 py-3 font-semibold">{t('deliveryPartnerLabel')}</th>
                <th className="px-4 py-3 font-semibold">Total (COD)</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#273552]">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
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
                    <td className="px-4 py-3.5">
                      {!isTerminalStatus(order.status) ? (
                        <div className="flex min-w-[165px] items-center gap-1.5">
                          <select
                            value={order.assignedPartnerId ?? ''}
                            disabled={Boolean(updatingOrderIds[order.id])}
                            aria-label={t('deliveryPartnerLabel')}
                            onChange={(e) => {
                              const nextId = e.target.value;
                              void assignDeliveryPartner({
                                orderId: order.id,
                                partnerId: nextId || null,
                              });
                            }}
                            className={`min-w-0 flex-1 cursor-pointer rounded-lg border px-2 py-1.5 text-[11px] font-semibold outline-none focus:border-[#9E1B2A] disabled:cursor-wait disabled:opacity-60 ${
                              isOrderAssignedToPartner(order)
                                ? 'border-[#CBD5E1] bg-white text-[#0F172A] dark:border-[#334155] dark:bg-[#1E2A45] dark:text-white'
                                : 'border-[#FCD34D] bg-[#FEF3C7]/70 text-[#92400E] dark:border-[#B45309] dark:bg-[#78350F]/35 dark:text-[#FDE68A]'
                            }`}
                          >
                            <option value="">{t('unassignedLabel')}</option>
                            {resolvePartnerOptionsForOrder(order).map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                          {isOrderAssignedToPartner(order) && order.courierPhone ? (
                            <a
                              href={buildDriverDispatchWhatsAppUrl(
                                order.courierPhone,
                                order,
                              )}
                              target="_blank"
                              rel="noreferrer"
                              title={t('sendWhatsAppDispatch')}
                              className="inline-flex shrink-0 items-center justify-center rounded-lg bg-[#DCFCE7] p-1.5 text-[#166534] hover:bg-[#BBF7D0] dark:bg-[#14532D] dark:text-[#BBF7D0]"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                            </a>
                          ) : null}
                        </div>
                      ) : isOrderAssignedToPartner(order) ? (
                        <div>
                          <p className="font-semibold text-[#0F172A] dark:text-white">
                            {order.courierName}
                          </p>
                          {order.courierPhone ? (
                            <p className="tabular-nums text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                              {order.courierPhone}
                            </p>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#94A3B8]">—</span>
                      )}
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

        {(hasMoreOrders || searchingOrders || totalOrdersCount > orders.length) && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#FAFAFC] px-4 py-3 text-xs dark:border-[#273552] dark:bg-[#1E2A45]">
            <span className="tabular-nums text-[#64748B] dark:text-[#94A3B8]">
              {searchingOrders
                ? 'Searching full order history...'
                : `Showing ${orders.length} loaded of ${totalOrdersCount} total orders`}
            </span>
            {hasMoreOrders ? (
              <button
                type="button"
                disabled={loadingMoreOrders}
                onClick={() => void loadMoreOrders()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0E3B66] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#0A2C4D] disabled:cursor-wait disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingMoreOrders ? 'animate-spin' : ''}`}
                />
                <span>{loadingMoreOrders ? 'Loading...' : 'Load More Orders'}</span>
              </button>
            ) : null}
          </div>
        )}
      </div>

      {/* Bulk Mark Delivered Confirmation Modal */}
      {bulkDeliverModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#0F172A]/55 backdrop-blur-xs"
            onClick={() => !bulkDelivering && setBulkDeliverModalOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xl dark:border-[#273552] dark:bg-[#151E32]">
            <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] pb-3 dark:border-[#273552]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-[#166534]" />
                <h2 className="font-display text-base font-extrabold text-[#0F172A] dark:text-white">
                  {language === 'ar'
                    ? 'تحديث حالة الطلبات إلى مُسلّم'
                    : 'Mark Open Orders as Delivered'}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close bulk confirm dialog"
                disabled={bulkDelivering}
                onClick={() => setBulkDeliverModalOpen(false)}
                className="cursor-pointer rounded-lg p-1 text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#1E2A45]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs text-[#475569] dark:text-[#CBD5E1]">
              <p>
                This will update{' '}
                <strong className="text-[#0F172A] dark:text-white">
                  {bulkEligibleOrders.length} orders
                </strong>{' '}
                directly to <strong>Delivered</strong> (without sending push notifications to old customers):
              </p>
              <ul className="space-y-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 font-semibold dark:border-[#273552] dark:bg-[#1E2A45]">
                <li>Confirmed (Accepted): {bulkBreakdown.confirmed}</li>
                <li>Processing: {bulkBreakdown.processing}</li>
                <li>Other Unassigned Open: {bulkBreakdown.otherUnassigned}</li>
              </ul>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Assigned orders currently On the Way, plus Cancelled / Rejected / Delivered orders, will not be modified.
              </p>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={bulkDelivering}
                onClick={() => setBulkDeliverModalOpen(false)}
                className="cursor-pointer rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#475569] dark:border-[#273552] dark:text-[#CBD5E1]"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                disabled={bulkDelivering}
                onClick={() => void handleConfirmBulkDeliver()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white hover:bg-[#14532D] disabled:cursor-wait disabled:opacity-60"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>
                  {bulkDelivering
                    ? 'Updating...'
                    : `Confirm & Mark ${bulkEligibleOrders.length} Delivered`}
                </span>
              </button>
            </div>
          </div>
        </div>
      ) : null}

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
                <div className="flex items-start gap-2 font-semibold text-[#0F172A] dark:text-white">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#9E1B2A]" />
                  <div className="space-y-0.5 whitespace-pre-line">
                    {formatOrderBahrainLines(selectedOrder).map((line, i) => (
                      <p key={`${line}-${i}`}>{line}</p>
                    ))}
                  </div>
                </div>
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

              {/* Delivery Partner Assignment */}
              <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-[#FAFAFC] p-4 text-xs dark:border-[#273552] dark:bg-[#1E2A45]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold tracking-wide text-[#64748B] uppercase dark:text-[#94A3B8]">
                    {t('deliveryPartnerLabel')}
                  </span>
                  {isOrderAssignedToPartner(selectedOrder) ? (
                    <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold text-[#166534] dark:bg-[#14532D] dark:text-[#BBF7D0]">
                      {selectedOrder.courierName}
                    </span>
                  ) : (
                    <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-bold text-[#92400E] dark:bg-[#78350F] dark:text-[#FDE68A]">
                      {t('unassignedLabel')}
                    </span>
                  )}
                </div>

                {isOrderAssignedToPartner(selectedOrder) ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 dark:border-[#273552] dark:bg-[#151E32]">
                    <div>
                      <p className="font-bold text-[#0F172A] dark:text-white">
                        {selectedOrder.courierName}
                      </p>
                      <p className="tabular-nums text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        {[
                          selectedOrder.courierPhone,
                          selectedOrder.courierVehicle,
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                      </p>
                    </div>
                    {selectedOrder.courierPhone ? (
                      <div className="flex items-center gap-1.5">
                        <a
                          href={`tel:${selectedOrder.courierPhone}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-2 py-1 text-[11px] font-semibold text-[#0F172A] hover:bg-[#F8FAFC] dark:border-[#273552] dark:text-white"
                        >
                          <Phone className="h-3 w-3 text-[#0284C7]" />
                          <span>{t('callPartnerAction')}</span>
                        </a>
                        <a
                          href={buildDriverDispatchWhatsAppUrl(
                            selectedOrder.courierPhone,
                            selectedOrder,
                          )}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-[#DCFCE7] px-2 py-1 text-[11px] font-bold text-[#166534] hover:bg-[#BBF7D0] dark:bg-[#14532D] dark:text-[#BBF7D0]"
                        >
                          <MessageCircle className="h-3 w-3" />
                          <span>WhatsApp</span>
                        </a>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {!isTerminalStatus(selectedOrder.status) ? (
                  deliveryPartners.length === 0 ? (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-[#CBD5E1] bg-white px-3 py-2.5 dark:border-[#334155] dark:bg-[#151E32]">
                      <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        {t('noDeliveryPartnersYet')}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedOrderId(null);
                          setSection('delivery_partners');
                        }}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-[#9E1B2A] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#7F1522]"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        <span>{t('addDeliveryPartner')}</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <select
                        value={draftPartnerId}
                        disabled={Boolean(updatingOrderIds[selectedOrder.id])}
                        aria-label={t('selectDeliveryPartner')}
                        onChange={(e) => setDraftPartnerId(e.target.value)}
                        className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] outline-none focus:border-[#9E1B2A] disabled:opacity-60 dark:border-[#273552] dark:bg-[#151E32] dark:text-white"
                      >
                        <option value="">{t('selectDeliveryPartner')}</option>
                        {resolvePartnerOptionsForOrder(selectedOrder).map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.phone}
                            {p.zone ? ` • ${p.zone}` : ''})
                          </option>
                        ))}
                      </select>

                      <label className="flex cursor-pointer items-center gap-2 text-[11px] font-medium text-[#475569] dark:text-[#CBD5E1]">
                        <input
                          type="checkbox"
                          checked={notifyCustomerOnAssign}
                          onChange={(e) =>
                            setNotifyCustomerOnAssign(e.target.checked)
                          }
                          className="h-3.5 w-3.5 accent-[#9E1B2A]"
                        />
                        <span>{t('notifyCustomerOnAssign')}</span>
                      </label>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={
                            !draftPartnerId ||
                            Boolean(updatingOrderIds[selectedOrder.id])
                          }
                          onClick={() =>
                            void assignDeliveryPartner({
                              orderId: selectedOrder.id,
                              partnerId: draftPartnerId || null,
                              notifyCustomer: notifyCustomerOnAssign,
                            })
                          }
                          className="flex-1 cursor-pointer rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[11px] font-bold text-[#0F172A] hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#334155] dark:bg-[#151E32] dark:text-white"
                        >
                          {t('assignPartnerAction')}
                        </button>
                        {selectedOrder.status !== 'on_the_way' ? (
                          <button
                            type="button"
                            disabled={
                              !draftPartnerId ||
                              Boolean(updatingOrderIds[selectedOrder.id])
                            }
                            onClick={() =>
                              void assignDeliveryPartner({
                                orderId: selectedOrder.id,
                                partnerId: draftPartnerId || null,
                                dispatchNow: true,
                              })
                            }
                            className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl bg-[#9E1B2A] px-3 py-2 text-[11px] font-bold text-white hover:bg-[#7F1522] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Send className="h-3.5 w-3.5" />
                            <span>{t('assignAndDispatchAction')}</span>
                          </button>
                        ) : null}
                      </div>

                      {isOrderAssignedToPartner(selectedOrder) ? (
                        <button
                          type="button"
                          disabled={Boolean(updatingOrderIds[selectedOrder.id])}
                          onClick={() =>
                            void assignDeliveryPartner({
                              orderId: selectedOrder.id,
                              partnerId: null,
                            })
                          }
                          className="w-full cursor-pointer rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-[11px] font-semibold text-[#991B1B] hover:bg-[#FEE2E2] disabled:opacity-50 dark:border-[#7F1D1D] dark:bg-[#450A0A] dark:text-[#FECACA]"
                        >
                          {t('unassignPartnerAction')}
                        </button>
                      ) : null}
                    </div>
                  )
                ) : null}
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
                        src={getImageUrl(item.imageKey, (item as { imageUrl?: string }).imageUrl)}
                        alt={item.productName}
                        loading="lazy"
                        decoding="async"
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
