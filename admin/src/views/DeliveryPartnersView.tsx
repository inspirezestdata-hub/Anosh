import React, { useMemo, useState } from 'react';
import {
  Bike,
  Car,
  CheckCircle2,
  Edit3,
  MapPin,
  MessageCircle,
  PauseCircle,
  Phone,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { OrderStatusBadge } from '../components/StatusBadge';
import { useAdmin } from '../context/AdminContext';
import { formatBhd } from '../data/seed';
import { DeliveryPartner, DeliveryVehicleType, Order } from '../types';
import {
  buildDriverDispatchWhatsAppUrl,
  formatOrderBahrainLines,
  formatPartnerVehicleSummary,
  formatWhatsAppDigits,
  normalizePhoneDigits,
  VEHICLE_TYPE_OPTIONS,
} from '../utils/deliveryDispatch';

function VehicleIcon({
  type,
  className = 'h-4 w-4',
}: {
  type: DeliveryVehicleType;
  className?: string;
}) {
  if (type === 'bike') return <Bike className={className} />;
  if (type === 'car') return <Car className={className} />;
  return <Truck className={className} />;
}

function isOrderAssignedToThisPartner(order: Order, partner: DeliveryPartner): boolean {
  if (order.assignedPartnerId) {
    return order.assignedPartnerId === partner.id;
  }
  return order.courierName.trim().toLowerCase() === partner.name.trim().toLowerCase();
}

function isActiveDeliveryStatus(status: Order['status']): boolean {
  return status === 'pending' || status === 'accepted' || status === 'processing' || status === 'on_the_way';
}

export const DeliveryPartnersView: React.FC = () => {
  const {
    deliveryPartners,
    orders,
    language,
    t,
    globalQuery,
    updatingOrderIds,
    upsertDeliveryPartner,
    toggleDeliveryPartnerActive,
    deleteDeliveryPartner,
    assignDeliveryPartner,
    setSection,
  } = useAdmin();

  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused'>('all');
  const [editing, setEditing] = useState<DeliveryPartner | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [selectedPartnerId, setSelectedPartnerId] = useState<string | null>(null);

  const q = globalQuery.trim().toLowerCase();

  const filteredPartners = useMemo(() => {
    return deliveryPartners.filter((p) => {
      if (statusFilter === 'active' && !p.active) return false;
      if (statusFilter === 'paused' && p.active) return false;
      if (!q) return true;
      return `${p.name} ${p.phone} ${p.vehiclePlate ?? ''} ${p.zone ?? ''} ${p.notes ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [deliveryPartners, q, statusFilter]);

  const partnerMetrics = useMemo(() => {
    const map = new Map<
      string,
      { activeOrders: Order[]; deliveredCount: number; codTotal: number }
    >();
    for (const p of deliveryPartners) {
      map.set(p.id, { activeOrders: [], deliveredCount: 0, codTotal: 0 });
    }
    for (const order of orders) {
      const matched = deliveryPartners.find((p) =>
        isOrderAssignedToThisPartner(order, p),
      );
      if (!matched) continue;
      const entry = map.get(matched.id);
      if (!entry) continue;
      if (isActiveDeliveryStatus(order.status)) {
        entry.activeOrders.push(order);
        entry.codTotal += order.total;
      } else if (order.status === 'delivered') {
        entry.deliveredCount += 1;
      }
    }
    return map;
  }, [deliveryPartners, orders]);

  const unassignedActiveOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          isActiveDeliveryStatus(o.status) &&
          !o.assignedPartnerId &&
          (o.courierName.trim() === '' || o.courierName.trim() === 'Anosh Dispatch'),
      ),
    [orders],
  );

  const selectedPartner = useMemo(
    () => deliveryPartners.find((p) => p.id === selectedPartnerId) ?? null,
    [deliveryPartners, selectedPartnerId],
  );

  const selectedPartnerOrders = useMemo(() => {
    if (!selectedPartner) return [];
    return orders.filter((o) => isOrderAssignedToThisPartner(o, selectedPartner));
  }, [orders, selectedPartner]);

  const activeCount = deliveryPartners.filter((p) => p.active).length;
  const totalAssignedActive = useMemo(
    () =>
      Array.from(partnerMetrics.values()).reduce(
        (sum, m) => sum + m.activeOrders.length,
        0,
      ),
    [partnerMetrics],
  );
  const totalDeliveredTrips = useMemo(
    () =>
      Array.from(partnerMetrics.values()).reduce(
        (sum, m) => sum + m.deliveredCount,
        0,
      ),
    [partnerMetrics],
  );

  const openAddModal = () => {
    setFormError(null);
    setEditing({
      id: `dp-${Date.now()}`,
      name: '',
      phone: '+973 ',
      vehicleType: 'van',
      vehiclePlate: '',
      zone: '',
      notes: '',
      active: true,
      createdAt: new Date().toISOString(),
    });
  };

  const openEditModal = (partner: DeliveryPartner) => {
    setFormError(null);
    setEditing({ ...partner });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || saving) return;

    const cleanName = editing.name.trim();
    const cleanPhone = editing.phone.trim();
    const digits = normalizePhoneDigits(cleanPhone);

    if (cleanName.length < 2) {
      setFormError('Enter the delivery partner name (at least 2 characters).');
      return;
    }
    if (digits.length < 7 || digits.length > 15) {
      setFormError('Enter a valid phone number (7 to 15 digits).');
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      const ok = await upsertDeliveryPartner({
        ...editing,
        name: cleanName,
        phone: cleanPhone,
      });
      if (ok) {
        setEditing(null);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#0F172A] dark:text-white">
            {t('deliveryPartnersTitle')}
          </h1>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
            {t('deliveryPartnersSub')}
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#9E1B2A] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#7F1522]"
        >
          <Plus className="h-4 w-4" />
          <span>{t('addDeliveryPartner')}</span>
        </button>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 dark:border-[#273552] dark:bg-[#151E32]">
          <p className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
            Active Fleet
          </p>
          <p className="font-display tabular-nums mt-1 text-2xl font-extrabold text-[#0F172A] dark:text-white">
            {activeCount}{' '}
            <span className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">
              / {deliveryPartners.length}
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 dark:border-[#273552] dark:bg-[#151E32]">
          <p className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
            Assigned Active Orders
          </p>
          <p className="font-display tabular-nums mt-1 text-2xl font-extrabold text-[#0284C7] dark:text-[#38BDF8]">
            {totalAssignedActive}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 dark:border-[#273552] dark:bg-[#151E32]">
          <p className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
            Unassigned Queue
          </p>
          <div className="mt-1 flex items-center justify-between gap-2">
            <p className="font-display tabular-nums text-2xl font-extrabold text-[#9E1B2A] dark:text-[#FF8FA3]">
              {unassignedActiveOrders.length}
            </p>
            {unassignedActiveOrders.length > 0 ? (
              <button
                type="button"
                onClick={() => setSection('orders')}
                className="cursor-pointer rounded-lg bg-[#FFE4E6] px-2 py-1 text-[10px] font-bold text-[#9E1B2A] hover:bg-[#FECDD3] dark:bg-[#4A1822] dark:text-[#FDA4AF]"
              >
                Assign
              </button>
            ) : null}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 dark:border-[#273552] dark:bg-[#151E32]">
          <p className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
            Completed Deliveries
          </p>
          <p className="font-display tabular-nums mt-1 text-2xl font-extrabold text-[#166534] dark:text-[#4ADE80]">
            {totalDeliveredTrips}
          </p>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: t('allStatuses'), count: deliveryPartners.length },
            { id: 'active', label: t('active'), count: activeCount },
            {
              id: 'paused',
              label: t('paused'),
              count: deliveryPartners.length - activeCount,
            },
          ] as const
        ).map((tab) => {
          const isCurrent = statusFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                isCurrent
                  ? 'border-[#9E1B2A] bg-[#9E1B2A] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1] dark:border-[#273552] dark:bg-[#151E32] dark:text-[#CBD5E1]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`tabular-nums rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  isCurrent
                    ? 'bg-white/20 text-white'
                    : 'bg-[#F1F5F9] text-[#0F172A] dark:bg-[#1E2A45] dark:text-white'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Empty State or Partner Cards Grid */}
      {filteredPartners.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#CBD5E1] bg-white px-6 py-12 text-center dark:border-[#334155] dark:bg-[#151E32]">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFE4E6] text-[#9E1B2A] dark:bg-[#4A1822] dark:text-[#FF8FA3]">
            <Truck className="h-6 w-6" />
          </span>
          <h2 className="font-display mt-3 text-base font-extrabold text-[#0F172A] dark:text-white">
            {deliveryPartners.length === 0
              ? t('noDeliveryPartnersYet')
              : t('noResults')}
          </h2>
          <p className="mt-1 max-w-md text-xs text-[#64748B] dark:text-[#94A3B8]">
            {t('noDeliveryPartnersHint')}
          </p>
          <button
            type="button"
            onClick={openAddModal}
            className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#9E1B2A] px-4 py-2 text-xs font-bold text-white hover:bg-[#7F1522]"
          >
            <Plus className="h-4 w-4" />
            <span>{t('addDeliveryPartner')}</span>
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredPartners.map((partner) => {
            const metrics = partnerMetrics.get(partner.id) ?? {
              activeOrders: [],
              deliveredCount: 0,
              codTotal: 0,
            };
            const waDigits = formatWhatsAppDigits(partner.phone);
            const isDeleting = confirmDeleteId === partner.id;

            return (
              <article
                key={partner.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs transition hover:shadow-md dark:border-[#273552] dark:bg-[#151E32]"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          partner.active
                            ? 'bg-[#FFE4E6] text-[#9E1B2A] dark:bg-[#4A1822] dark:text-[#FF8FA3]'
                            : 'bg-[#F1F5F9] text-[#64748B] dark:bg-[#1E2A45] dark:text-[#94A3B8]'
                        }`}
                      >
                        <VehicleIcon type={partner.vehicleType} className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-extrabold text-[#0F172A] dark:text-white">
                          {partner.name}
                        </h3>
                        <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                          {formatPartnerVehicleSummary(
                            partner.vehicleType,
                            partner.vehiclePlate,
                            language,
                          )}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleDeliveryPartnerActive(partner.id)}
                      className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition ${
                        partner.active
                          ? 'border-[#86EFAC] bg-[#DCFCE7] text-[#166534] dark:border-[#15803D] dark:bg-[#14532D] dark:text-[#BBF7D0]'
                          : 'border-[#CBD5E1] bg-[#F1F5F9] text-[#475569] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8]'
                      }`}
                    >
                      {partner.active ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <PauseCircle className="h-3 w-3" />
                      )}
                      <span>{partner.active ? t('active') : t('paused')}</span>
                    </button>
                  </div>

                  <div className="space-y-1.5 rounded-xl border border-[#E2E8F0] bg-[#FAFAFC] p-3 text-xs dark:border-[#273552] dark:bg-[#1E2A45]">
                    <div className="flex items-center justify-between gap-2">
                      <a
                        href={`tel:${partner.phone}`}
                        className="tabular-nums inline-flex items-center gap-1.5 font-semibold text-[#0F172A] hover:text-[#9E1B2A] dark:text-white dark:hover:text-[#FF8FA3]"
                      >
                        <Phone className="h-3.5 w-3.5 text-[#0284C7]" />
                        <span>{partner.phone}</span>
                      </a>
                      {waDigits ? (
                        <a
                          href={`https://wa.me/${waDigits}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold text-[#166534] hover:bg-[#BBF7D0] dark:bg-[#14532D] dark:text-[#BBF7D0]"
                        >
                          <MessageCircle className="h-3 w-3" />
                          <span>WhatsApp</span>
                        </a>
                      ) : null}
                    </div>
                    {partner.zone ? (
                      <p className="flex items-center gap-1.5 text-[11px] text-[#475569] dark:text-[#CBD5E1]">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#9E1B2A]" />
                        <span className="truncate">{partner.zone}</span>
                      </p>
                    ) : null}
                    {partner.notes ? (
                      <p className="line-clamp-2 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        {partner.notes}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setSelectedPartnerId(partner.id)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#E0F2FE] px-2.5 py-1.5 text-[11px] font-bold text-[#0369A1] hover:bg-[#BAE6FD] dark:bg-[#0C4A6E] dark:text-[#BAE6FD]"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      <span className="tabular-nums">
                        {metrics.activeOrders.length} {t('activeDeliveriesUnit')}
                      </span>
                    </button>

                    <span className="tabular-nums text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                      {metrics.deliveredCount} {t('completedDeliveriesUnit')}
                      {metrics.codTotal > 0 ? ` • ${formatBhd(metrics.codTotal)} COD` : ''}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3 dark:border-[#273552]">
                  {isDeleting ? (
                    <div className="flex w-full items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#991B1B] dark:text-[#FECACA]">
                        Delete partner?
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            deleteDeliveryPartner(partner.id);
                            setConfirmDeleteId(null);
                          }}
                          className="cursor-pointer rounded-lg bg-[#DC2626] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#B91C1C]"
                        >
                          {t('deleteLabel')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="cursor-pointer rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-[11px] font-semibold text-[#475569] dark:border-[#273552] dark:text-[#CBD5E1]"
                        >
                          {t('cancel')}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditModal(partner)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white"
                      >
                        <Edit3 className="h-3.5 w-3.5 text-[#0284C7]" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedPartnerId(partner.id)}
                        className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#FAFAFC] px-3 py-1.5 text-xs font-semibold text-[#475569] hover:text-[#0F172A] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-[#CBD5E1]"
                      >
                        <span>Assigned Orders ({metrics.activeOrders.length + metrics.deliveredCount})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(partner.id)}
                        aria-label={`Delete ${partner.name}`}
                        className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-1.5 text-[#DC2626] hover:bg-[#FEE2E2] dark:border-[#7F1D1D] dark:bg-[#450A0A] dark:text-[#FCA5A5]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Partner Assigned Orders Slide-Over Drawer */}
      {selectedPartner ? (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-xs"
            onClick={() => setSelectedPartnerId(null)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-full max-w-md flex-col justify-between overflow-y-auto bg-white p-5 shadow-2xl dark:bg-[#151E32]">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4 dark:border-[#273552]">
                <div>
                  <span className="text-[11px] font-bold tracking-wide text-[#9E1B2A] uppercase dark:text-[#FF8FA3]">
                    {t('deliveryPartnerLabel')}
                  </span>
                  <h2 className="font-display text-xl font-extrabold text-[#0F172A] dark:text-white">
                    {selectedPartner.name}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                    {selectedPartner.phone} •{' '}
                    {formatPartnerVehicleSummary(
                      selectedPartner.vehicleType,
                      selectedPartner.vehiclePlate,
                      language,
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPartnerId(null)}
                  aria-label="Close partner orders drawer"
                  className="cursor-pointer rounded-xl p-2 text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#1E2A45]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {selectedPartnerOrders.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#CBD5E1] p-6 text-center text-xs text-[#64748B] dark:border-[#334155] dark:text-[#94A3B8]">
                  No orders assigned to {selectedPartner.name} yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {selectedPartnerOrders.map((ord) => {
                    const waUrl = buildDriverDispatchWhatsAppUrl(
                      selectedPartner.phone,
                      ord,
                    );
                    const isBusy = Boolean(updatingOrderIds[ord.id]);
                    const active = isActiveDeliveryStatus(ord.status);
                    return (
                      <div
                        key={ord.id}
                        className="space-y-2.5 rounded-2xl border border-[#E2E8F0] bg-[#FAFAFC] p-3.5 text-xs dark:border-[#273552] dark:bg-[#1E2A45]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="tabular-nums font-extrabold text-[#9E1B2A] dark:text-[#FF8FA3]">
                              {ord.orderNumber}
                            </p>
                            <p className="font-semibold text-[#0F172A] dark:text-white">
                              {ord.customerName} • {ord.city}
                            </p>
                            <p className="whitespace-pre-line text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                              {formatOrderBahrainLines(ord).join('\n')}
                            </p>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            <OrderStatusBadge status={ord.status} language={language} />
                            <span className="tabular-nums font-extrabold text-[#0F172A] dark:text-white">
                              {formatBhd(ord.total)}
                            </span>
                          </div>
                        </div>

                        {active ? (
                          <div className="flex flex-wrap items-center gap-2 border-t border-[#E2E8F0] pt-2.5 dark:border-[#273552]">
                            {ord.status !== 'on_the_way' ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void assignDeliveryPartner({
                                    orderId: ord.id,
                                    partnerId: selectedPartner.id,
                                    dispatchNow: true,
                                  })
                                }
                                className="cursor-pointer rounded-xl bg-[#9E1B2A] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#7F1522] disabled:opacity-60"
                              >
                                Dispatch (On the Way)
                              </button>
                            ) : null}
                            {waUrl ? (
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded-xl bg-[#DCFCE7] px-2.5 py-1.5 text-[11px] font-bold text-[#166534] hover:bg-[#BBF7D0] dark:bg-[#14532D] dark:text-[#BBF7D0]"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                                <span>{t('sendWhatsAppDispatch')}</span>
                              </a>
                            ) : null}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void assignDeliveryPartner({
                                  orderId: ord.id,
                                  partnerId: null,
                                })
                              }
                              className="cursor-pointer rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#475569] hover:text-[#0F172A] disabled:opacity-60 dark:border-[#334155] dark:bg-[#151E32] dark:text-[#CBD5E1]"
                            >
                              {t('unassignPartnerAction')}
                            </button>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="mt-4 border-t border-[#E2E8F0] pt-4 dark:border-[#273552]">
              <button
                type="button"
                onClick={() => {
                  setSelectedPartnerId(null);
                  setSection('orders');
                }}
                className="w-full cursor-pointer rounded-xl bg-[#0F172A] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1E293B] dark:bg-[#0284C7] dark:hover:bg-[#0369A1]"
              >
                Open Full Orders Queue
              </button>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Add / Edit Delivery Partner Modal */}
      {editing ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#0F172A]/50 backdrop-blur-xs"
            onClick={() => !saving && setEditing(null)}
            aria-hidden="true"
          />
          <form
            onSubmit={handleSave}
            className="relative z-10 w-full max-w-md space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xl dark:border-[#273552] dark:bg-[#151E32]"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3 dark:border-[#273552]">
              <h2 className="font-display text-lg font-extrabold text-[#0F172A] dark:text-white">
                {deliveryPartners.some((p) => p.id === editing.id)
                  ? t('editDeliveryPartner')
                  : t('addDeliveryPartner')}
              </h2>
              <button
                type="button"
                onClick={() => !saving && setEditing(null)}
                aria-label="Close modal"
                className="cursor-pointer rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#1E2A45]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError ? (
              <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#991B1B] dark:border-[#7F1D1D] dark:bg-[#450A0A] dark:text-[#FECACA]">
                {formError}
              </div>
            ) : null}

            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-bold text-[#334155] dark:text-[#CBD5E1]">
                  {t('partnerNameLabel')} *
                </label>
                <input
                  type="text"
                  required
                  value={editing.name}
                  onChange={(e) =>
                    setEditing((prev) =>
                      prev ? { ...prev, name: e.target.value } : null,
                    )
                  }
                  placeholder="e.g. Tariq Al-Mansoor"
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-xs font-medium text-[#0F172A] outline-none focus:border-[#9E1B2A] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-[#334155] dark:text-[#CBD5E1]">
                  {t('partnerPhoneLabel')} *
                </label>
                <input
                  type="tel"
                  required
                  value={editing.phone}
                  onChange={(e) =>
                    setEditing((prev) =>
                      prev ? { ...prev, phone: e.target.value } : null,
                    )
                  }
                  placeholder="+973 3900 1122"
                  className="tabular-nums w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-xs font-medium text-[#0F172A] outline-none focus:border-[#9E1B2A] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-[#334155] dark:text-[#CBD5E1]">
                    {t('partnerVehicleTypeLabel')}
                  </label>
                  <select
                    value={editing.vehicleType}
                    onChange={(e) =>
                      setEditing((prev) =>
                        prev
                          ? {
                              ...prev,
                              vehicleType: e.target.value as DeliveryVehicleType,
                            }
                          : null,
                      )
                    }
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-xs font-semibold text-[#0F172A] outline-none focus:border-[#9E1B2A] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white"
                  >
                    {VEHICLE_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {language === 'ar' ? opt.labelAr : opt.labelEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-bold text-[#334155] dark:text-[#CBD5E1]">
                    {t('partnerVehiclePlateLabel')}
                  </label>
                  <input
                    type="text"
                    value={editing.vehiclePlate ?? ''}
                    onChange={(e) =>
                      setEditing((prev) =>
                        prev ? { ...prev, vehiclePlate: e.target.value } : null,
                      )
                    }
                    placeholder="e.g. 142890"
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-xs font-medium text-[#0F172A] outline-none focus:border-[#9E1B2A] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold text-[#334155] dark:text-[#CBD5E1]">
                  {t('partnerZoneLabel')}
                </label>
                <input
                  type="text"
                  value={editing.zone ?? ''}
                  onChange={(e) =>
                    setEditing((prev) =>
                      prev ? { ...prev, zone: e.target.value } : null,
                    )
                  }
                  placeholder="e.g. Manama, Juffair, Seef"
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-xs font-medium text-[#0F172A] outline-none focus:border-[#9E1B2A] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-[#334155] dark:text-[#CBD5E1]">
                  {t('partnerNotesLabel')}
                </label>
                <textarea
                  rows={2}
                  value={editing.notes ?? ''}
                  onChange={(e) =>
                    setEditing((prev) =>
                      prev ? { ...prev, notes: e.target.value } : null,
                    )
                  }
                  placeholder="Shift hours, 20L jar rack capacity, etc."
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] outline-none focus:border-[#9E1B2A] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#FAFAFC] px-3 py-2.5 font-semibold text-[#0F172A] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white">
                <input
                  type="checkbox"
                  checked={editing.active}
                  onChange={(e) =>
                    setEditing((prev) =>
                      prev ? { ...prev, active: e.target.checked } : null,
                    )
                  }
                  className="h-4 w-4 accent-[#9E1B2A]"
                />
                <span>{t('partnerActiveLabel')}</span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] pt-3 dark:border-[#273552]">
              <button
                type="button"
                disabled={saving}
                onClick={() => setEditing(null)}
                className="cursor-pointer rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#475569] hover:text-[#0F172A] dark:border-[#273552] dark:text-[#CBD5E1]"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="cursor-pointer rounded-xl bg-[#9E1B2A] px-4 py-2 text-xs font-bold text-white hover:bg-[#7F1522] disabled:opacity-60"
              >
                {saving ? 'Saving...' : t('saveChanges')}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
};
