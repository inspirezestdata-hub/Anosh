import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Copy,
  KeyRound,
  LifeBuoy,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { formatBhd } from '../data/seed';
import { AccountRecoveryRequest, CustomerRecord } from '../types';

function formatWhatsAppDigits(rawPhone: string): string {
  const digits = rawPhone.replace(/[^\d]/g, '');
  if (!digits) return '';
  return digits.length === 8 ? `973${digits}` : digits;
}

function generateReadableTempPassword(): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `Anosh${digits}`;
}

interface RecoveryModalState {
  request: AccountRecoveryRequest | null;
  selectedCustomerId: string;
  newEmail: string;
  temporaryPassword: string;
  note: string;
  submitting: boolean;
  error: string | null;
  doneSummary: {
    email: string;
    temporaryPassword?: string;
    phone: string;
    customerName: string;
  } | null;
}

interface EditCustomerModalState {
  customer: CustomerRecord;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  addressSummary: string;
  submitting: boolean;
  error: string | null;
}

interface SuspendModalState {
  customer: CustomerRecord;
  targetSuspended: boolean;
  reason: string;
  submitting: boolean;
  error: string | null;
}

interface DeleteCustomerModalState {
  customer: CustomerRecord;
  submitting: boolean;
  error: string | null;
}

export const CustomersView: React.FC = () => {
  const {
    customers,
    totalCustomersCount,
    hasMoreCustomers,
    loadingMoreCustomers,
    searchingCustomers,
    loadMoreCustomers,
    searchCustomersByQuery,
    clearCustomerSearch,
    orders,
    recoveryRequests,
    pendingRecoveryCount,
    globalQuery,
    t,
    storeContact,
    setStoreContactModalOpen,
    recoverCustomerAccount,
    updateCustomer,
    setCustomerSuspended,
    deleteCustomer,
    dismissRecoveryRequest,
  } = useAdmin();

  const [recoveryFilter, setRecoveryFilter] = useState<'pending' | 'all'>(
    'pending',
  );
  const [modal, setModal] = useState<RecoveryModalState | null>(null);
  const [editModal, setEditModal] = useState<EditCustomerModalState | null>(null);
  const [suspendModal, setSuspendModal] = useState<SuspendModalState | null>(null);
  const [deleteModal, setDeleteModal] = useState<DeleteCustomerModalState | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const openEditCustomer = (customer: CustomerRecord) => {
    setEditModal({
      customer,
      fullName: customer.fullName,
      email: customer.email,
      phone: customer.phone,
      city: customer.city,
      addressSummary: customer.addressSummary,
      submitting: false,
      error: null,
    });
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editModal || editModal.submitting) return;
    if (!editModal.fullName.trim()) {
      setEditModal((prev) =>
        prev ? { ...prev, error: 'Customer name is required.' } : null,
      );
      return;
    }
    setEditModal((prev) =>
      prev ? { ...prev, submitting: true, error: null } : null,
    );
    const res = await updateCustomer({
      targetUid: editModal.customer.id,
      fullName: editModal.fullName.trim(),
      email: editModal.email.trim(),
      phone: editModal.phone.trim(),
      city: editModal.city.trim(),
      addressSummary: editModal.addressSummary.trim(),
    });
    if (!res.ok) {
      setEditModal((prev) =>
        prev
          ? {
              ...prev,
              submitting: false,
              error: res.error ?? 'Could not update customer.',
            }
          : null,
      );
      return;
    }
    setEditModal(null);
  };

  const handleConfirmSuspend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendModal || suspendModal.submitting) return;
    setSuspendModal((prev) =>
      prev ? { ...prev, submitting: true, error: null } : null,
    );
    const res = await setCustomerSuspended({
      targetUid: suspendModal.customer.id,
      suspended: suspendModal.targetSuspended,
      reason: suspendModal.reason.trim() || undefined,
    });
    if (!res.ok) {
      setSuspendModal((prev) =>
        prev
          ? {
              ...prev,
              submitting: false,
              error: res.error ?? 'Could not update account status.',
            }
          : null,
      );
      return;
    }
    setSuspendModal(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteModal || deleteModal.submitting) return;
    setDeleteModal((prev) =>
      prev ? { ...prev, submitting: true, error: null } : null,
    );
    const res = await deleteCustomer(deleteModal.customer.id);
    if (!res.ok) {
      setDeleteModal((prev) =>
        prev
          ? {
              ...prev,
              submitting: false,
              error: res.error ?? 'Could not delete customer.',
            }
          : null,
      );
      return;
    }
    setDeleteModal(null);
  };

  const q = globalQuery.trim().toLowerCase();

  useEffect(() => {
    if (q.length < 2) {
      clearCustomerSearch();
      return;
    }
    const timer = window.setTimeout(() => {
      void searchCustomersByQuery(q);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [clearCustomerSearch, q, searchCustomersByQuery]);

  const visibleRecoveryRequests = useMemo(() => {
    return recoveryRequests.filter((r) => {
      if (recoveryFilter === 'pending' && r.status !== 'pending') return false;
      if (!q) return true;
      return `${r.fullName} ${r.phone} ${r.oldEmail ?? ''} ${r.requestedNewEmail ?? ''} ${r.matchedEmail ?? ''} ${r.matchedFullName ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [recoveryRequests, recoveryFilter, q]);

  const openRecoveryForCustomer = (customer: CustomerRecord) => {
    setCopiedId(false);
    setModal({
      request: null,
      selectedCustomerId: customer.id,
      newEmail: '',
      temporaryPassword: generateReadableTempPassword(),
      note: '',
      submitting: false,
      error: null,
      doneSummary: null,
    });
  };

  const openRecoveryForRequest = (req: AccountRecoveryRequest) => {
    setCopiedId(false);
    setModal({
      request: req,
      selectedCustomerId: req.matchedUserId ?? '',
      newEmail: req.requestedNewEmail ?? '',
      temporaryPassword: generateReadableTempPassword(),
      note: '',
      submitting: false,
      error: null,
      doneSummary: null,
    });
  };

  const selectedModalCustomer = useMemo(
    () =>
      modal?.selectedCustomerId
        ? customers.find((c) => c.id === modal.selectedCustomerId) ?? null
        : null,
    [customers, modal?.selectedCustomerId],
  );

  const handleSubmitRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal || modal.submitting) return;
    if (!modal.selectedCustomerId) {
      setModal((prev) =>
        prev
          ? {
              ...prev,
              error: 'Select the matching customer account before resetting.',
            }
          : null,
      );
      return;
    }
    if (!modal.newEmail.trim() && !modal.temporaryPassword.trim()) {
      setModal((prev) =>
        prev
          ? {
              ...prev,
              error: 'Enter a new email address, a temporary password, or both.',
            }
          : null,
      );
      return;
    }

    setModal((prev) =>
      prev ? { ...prev, submitting: true, error: null } : null,
    );

    const res = await recoverCustomerAccount({
      targetUid: modal.selectedCustomerId,
      newEmail: modal.newEmail.trim() || undefined,
      temporaryPassword: modal.temporaryPassword.trim() || undefined,
      requestId: modal.request?.id,
      resolutionNote: modal.note.trim() || undefined,
    });

    if (!res.ok) {
      setModal((prev) =>
        prev
          ? {
              ...prev,
              submitting: false,
              error: res.error ?? 'Could not restore account.',
            }
          : null,
      );
      return;
    }

    const customerPhone =
      selectedModalCustomer?.phone ||
      modal.request?.matchedPhone ||
      modal.request?.phone ||
      '';
    const customerName =
      selectedModalCustomer?.fullName ||
      modal.request?.matchedFullName ||
      modal.request?.fullName ||
      'Customer';

    setModal((prev) =>
      prev
        ? {
            ...prev,
            submitting: false,
            doneSummary: {
              email:
                res.email ||
                modal.newEmail.trim() ||
                selectedModalCustomer?.email ||
                modal.request?.matchedEmail ||
                '',
              temporaryPassword: modal.temporaryPassword.trim() || undefined,
              phone: customerPhone,
              customerName,
            },
          }
        : null,
    );
  };

  const customerMetrics = useMemo(() => {
    const filtered = customers.filter((c) => {
      if (!q) return true;
      return `${c.fullName} ${c.email} ${c.city} ${c.phone}`
        .toLowerCase()
        .includes(q);
    });

    return filtered.map((c) => {
      const custOrders = orders.filter(
        (o) =>
          o.customerId === c.id &&
          o.status !== 'cancelled' &&
          o.status !== 'rejected',
      );
      const spend = custOrders.reduce((s, o) => s + o.total, 0);
      return {
        ...c,
        ordersCount:
          typeof c.ordersCount === 'number' && c.ordersCount >= custOrders.length
            ? c.ordersCount
            : custOrders.length,
        totalSpend:
          typeof c.totalSpend === 'number' && c.totalSpend >= spend
            ? c.totalSpend
            : spend,
      };
    });
  }, [customers, orders, q]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#0F172A] dark:text-white">
            {t('navCustomers')}
          </h1>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
            Customer delivery accounts, COD spend &amp; lost-Gmail account recovery
          </p>
        </div>
        <button
          type="button"
          onClick={() => setStoreContactModalOpen(true)}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-bold text-[#0F172A] shadow-xs transition hover:border-[#0284C7] hover:bg-[#EFF6FF] dark:border-[#273552] dark:bg-[#151E32] dark:text-white"
        >
          <Phone className="h-3.5 w-3.5 text-[#0284C7]" />
          <span>
            {t('storeContactTitle')}: {storeContact.callNumber} / WA {storeContact.whatsappNumber}
          </span>
        </button>
      </div>

      {/* Lost-Gmail Account Recovery Queue */}
      <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xs dark:border-[#273552] dark:bg-[#151E32]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-4 py-3.5 sm:px-5 dark:border-[#273552]">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FFE4E6] text-[#9E1B2A] dark:bg-[#4A1822] dark:text-[#FF8FA3]">
              <LifeBuoy className="h-4 w-4" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-white">
                  Account Recovery Requests
                </h2>
                {pendingRecoveryCount > 0 ? (
                  <span className="tabular-nums rounded-full bg-[#D62839] px-2 py-0.5 text-[10px] font-bold text-white">
                    {pendingRecoveryCount} pending
                  </span>
                ) : null}
              </div>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Verify customers on their registered phone before updating email or setting a temporary password
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-xs font-semibold dark:border-[#273552] dark:bg-[#1E2A45]">
            {(
              [
                { id: 'pending', label: `Pending (${pendingRecoveryCount})` },
                { id: 'all', label: `All (${recoveryRequests.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRecoveryFilter(tab.id)}
                className={`cursor-pointer rounded-lg px-2.5 py-1 transition ${
                  recoveryFilter === tab.id
                    ? 'bg-[#9E1B2A] text-white'
                    : 'text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3 p-3.5 sm:p-5">
          {visibleRecoveryRequests.length === 0 ? (
            <p className="rounded-xl bg-[#FAFAFC] py-6 text-center text-xs text-[#64748B] dark:bg-[#1E2A45] dark:text-[#94A3B8]">
              {recoveryFilter === 'pending'
                ? 'No pending lost-Gmail recovery requests.'
                : 'No matching recovery requests found.'}
            </p>
          ) : (
            visibleRecoveryRequests.map((req) => {
              const waTarget = formatWhatsAppDigits(
                req.matchedPhone || req.phone,
              );
              return (
                <article
                  key={req.id}
                  className="space-y-3 rounded-xl border border-[#E2E8F0] bg-[#FAFAFC] p-3.5 text-xs dark:border-[#273552] dark:bg-[#1E2A45]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-[#0F172A] dark:text-white">
                          {req.fullName}
                        </p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            req.status === 'pending'
                              ? 'bg-[#FEF3C7] text-[#92400E] dark:bg-[#78350F] dark:text-[#FDE68A]'
                              : req.status === 'resolved'
                                ? 'bg-[#DCFCE7] text-[#166534] dark:bg-[#14532D] dark:text-[#BBF7D0]'
                                : 'bg-[#F1F5F9] text-[#64748B] dark:bg-[#151E32] dark:text-[#94A3B8]'
                          }`}
                        >
                          {req.status}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        Submitted {new Date(req.createdAt).toLocaleString()}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <a
                        href={`tel:${req.matchedPhone || req.phone}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#BAE6FD] bg-[#E0F2FE] px-2.5 py-1.5 font-bold text-[#0369A1] hover:bg-[#BAE6FD] dark:border-[#0369A1] dark:bg-[#0C4A6E] dark:text-[#BAE6FD]"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        <span className="tabular-nums">{req.phone}</span>
                      </a>
                      {waTarget ? (
                        <a
                          href={`https://wa.me/${waTarget}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-[#86EFAC] bg-[#DCFCE7] px-2.5 py-1.5 font-bold text-[#166534] hover:bg-[#BBF7D0] dark:border-[#15803D] dark:bg-[#14532D] dark:text-[#BBF7D0]"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>WhatsApp</span>
                        </a>
                      ) : null}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 rounded-lg border border-[#E2E8F0] bg-white p-2.5 text-[11px] sm:grid-cols-2 dark:border-[#273552] dark:bg-[#151E32]">
                    <div>
                      <span className="text-[#64748B] dark:text-[#94A3B8]">
                        Submitted Details:
                      </span>
                      <p className="mt-0.5 text-[#0F172A] dark:text-white">
                        Old Email: <strong>{req.oldEmail || 'Not provided'}</strong>
                      </p>
                      <p className="text-[#0F172A] dark:text-white">
                        New Email Requested:{' '}
                        <strong>{req.requestedNewEmail || 'None'}</strong>
                      </p>
                      {req.notes ? (
                        <p className="mt-0.5 text-[#475569] dark:text-[#CBD5E1]">
                          Note: {req.notes}
                        </p>
                      ) : null}
                    </div>

                    <div>
                      <span className="text-[#64748B] dark:text-[#94A3B8]">
                        Server Account Match:
                      </span>
                      {req.matchedUserId ? (
                        <div className="mt-0.5 text-[#166534] dark:text-[#BBF7D0]">
                          <p className="font-bold">
                            {req.matchedFullName || req.fullName} •{' '}
                            {req.matchedEmail}
                          </p>
                          <p>
                            Phone on file: {req.matchedPhone || req.phone}
                            {req.matchedLastOrderNumber
                              ? ` • Last Order #${req.matchedLastOrderNumber}`
                              : ''}
                          </p>
                        </div>
                      ) : (
                        <p className="mt-0.5 font-semibold text-[#B45309] dark:text-[#FDE68A]">
                          No automatic match — choose customer manually inside Recover dialog
                        </p>
                      )}
                    </div>
                  </div>

                  {req.status === 'pending' ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openRecoveryForRequest(req)}
                        className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#9E1B2A] px-3 py-2 font-bold text-white transition hover:bg-[#7F1522] sm:flex-none"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        <span>Verify &amp; Reset Access</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => dismissRecoveryRequest(req.id)}
                        className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 font-semibold text-[#475569] hover:bg-[#F1F5F9] dark:border-[#273552] dark:bg-[#151E32] dark:text-[#CBD5E1]"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Dismiss</span>
                      </button>
                    </div>
                  ) : req.resolutionNote ? (
                    <p className="text-[11px] font-medium text-[#475569] dark:text-[#CBD5E1]">
                      Resolution: {req.resolutionNote}
                    </p>
                  ) : null}
                </article>
              );
            })
          )}
        </div>
      </section>

      {/* Customers Directory Cards (Mobile) & Table (Desktop) */}
      <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xs dark:border-[#273552] dark:bg-[#151E32]">
        <div className="border-b border-[#E2E8F0] px-4 py-3.5 sm:px-5 dark:border-[#273552]">
          <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-white">
            Registered Customers ({totalCustomersCount})
          </h2>
        </div>

        <div className="space-y-3 p-3.5 md:hidden">
          {customerMetrics.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#64748B]">
              {t('noResults')}
            </p>
          ) : (
            customerMetrics.map((c) => (
              <article
                key={c.id}
                className="space-y-2.5 rounded-xl border border-[#E2E8F0] bg-[#FAFAFC] p-3.5 text-xs dark:border-[#273552] dark:bg-[#1E2A45]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-bold text-[#0F172A] dark:text-white">
                        {c.fullName}
                      </p>
                      {c.suspended ? (
                        <span className="shrink-0 rounded-full bg-[#FEE2E2] px-2 py-0.5 text-[10px] font-bold text-[#B91C1C] dark:bg-[#7F1D1D]/60 dark:text-[#FECACA]">
                          Suspended
                        </span>
                      ) : null}
                    </div>
                    <p className="truncate text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                      {c.email}
                    </p>
                  </div>
                  <span className="tabular-nums shrink-0 rounded-full bg-[#E0F2FE] px-2.5 py-0.5 text-[11px] font-bold text-[#0369A1] dark:bg-[#0C4A6E] dark:text-[#BAE6FD]">
                    {c.ordersCount} orders
                  </span>
                </div>

                <div className="space-y-1 text-[11px]">
                  <p className="flex items-center gap-1.5 font-semibold text-[#0F172A] dark:text-white">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#9E1B2A]" />
                    <span>{c.city}</span>
                  </p>
                  <p className="text-[#64748B] dark:text-[#94A3B8]">
                    {c.addressSummary}
                  </p>
                </div>

                <div className="space-y-2 border-t border-[#E2E8F0] pt-2 dark:border-[#273552]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="tabular-nums font-medium text-[#475569] dark:text-[#CBD5E1]">
                      {c.phone}
                    </span>
                    <span className="tabular-nums text-sm font-extrabold text-[#9E1B2A] dark:text-[#FF8FA3]">
                      {formatBhd(c.totalSpend)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditCustomer(c)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#0F172A] dark:border-[#273552] dark:bg-[#151E32] dark:text-white"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSuspendModal({
                          customer: c,
                          targetSuspended: !c.suspended,
                          reason: c.suspendedReason ?? '',
                          submitting: false,
                          error: null,
                        })
                      }
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                        c.suspended
                          ? 'border-[#86EFAC] bg-[#DCFCE7] text-[#166534] dark:border-[#15803D] dark:bg-[#14532D] dark:text-[#BBF7D0]'
                          : 'border-[#FCD34D] bg-[#FEF3C7] text-[#92400E] dark:border-[#92400E] dark:bg-[#78350F]/40 dark:text-[#FDE68A]'
                      }`}
                    >
                      {c.suspended ? (
                        <>
                          <UserCheck className="h-3 w-3" />
                          <span>Restore</span>
                        </>
                      ) : (
                        <>
                          <Ban className="h-3 w-3" />
                          <span>Suspend</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => openRecoveryForCustomer(c)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#BAE6FD] bg-[#E0F2FE] px-2.5 py-1.5 text-[11px] font-semibold text-[#0369A1] dark:border-[#0369A1] dark:bg-[#0C4A6E] dark:text-[#BAE6FD]"
                    >
                      <KeyRound className="h-3 w-3" />
                      <span>Recover</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${c.fullName}`}
                      onClick={() =>
                        setDeleteModal({
                          customer: c,
                          submitting: false,
                          error: null,
                        })
                      }
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#FCA5A5] bg-[#FEE2E2] px-2.5 py-1.5 text-[11px] font-semibold text-[#B91C1C] dark:border-[#7F1D2C] dark:bg-[#4A1822] dark:text-[#FCA5A5]"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </article>
            ))
          )}
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-[#94A3B8]">
              <tr>
                <th className="px-5 py-3 font-semibold">Customer</th>
                <th className="px-5 py-3 font-semibold">Location &amp; Address</th>
                <th className="px-5 py-3 font-semibold">Phone</th>
                <th className="px-5 py-3 font-semibold">Orders</th>
                <th className="px-5 py-3 text-right font-semibold">
                  Total COD Spend
                </th>
                <th className="px-5 py-3 text-right font-semibold">Support</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#273552]">
              {customerMetrics.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-sm text-[#64748B]"
                  >
                    {t('noResults')}
                  </td>
                </tr>
              ) : (
                customerMetrics.map((c) => (
                  <tr
                    key={c.id}
                    className="hover:bg-[#FAFAFC] dark:hover:bg-[#1E2A45]/60"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-bold text-[#0F172A] dark:text-white">
                          {c.fullName}
                        </p>
                        {c.suspended ? (
                          <span className="rounded-full bg-[#FEE2E2] px-2 py-0.5 text-[10px] font-bold text-[#B91C1C] dark:bg-[#7F1D1D]/60 dark:text-[#FECACA]">
                            Suspended
                          </span>
                        ) : null}
                      </div>
                      <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        {c.email}
                      </p>
                      {c.suspended && c.suspendedReason ? (
                        <p className="text-[10px] font-medium text-[#B91C1C] dark:text-[#FCA5A5]">
                          {c.suspendedReason}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="flex items-center gap-1.5 font-semibold text-[#0F172A] dark:text-white">
                        <MapPin className="h-3.5 w-3.5 text-[#9E1B2A]" />
                        <span>{c.city}</span>
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        {c.addressSummary}
                      </p>
                    </td>
                    <td className="tabular-nums px-5 py-3.5 text-[#475569] dark:text-[#CBD5E1]">
                      {c.phone}
                    </td>
                    <td className="tabular-nums px-5 py-3.5 font-semibold">
                      {c.ordersCount}
                    </td>
                    <td className="tabular-nums px-5 py-3.5 text-right font-bold text-[#9E1B2A] dark:text-[#FF8FA3]">
                      {formatBhd(c.totalSpend)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          aria-label={`Edit ${c.fullName}`}
                          onClick={() => openEditCustomer(c)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2 py-1.5 text-[11px] font-semibold text-[#0F172A] hover:bg-[#F8FAFC] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          aria-label={c.suspended ? `Restore ${c.fullName}` : `Suspend ${c.fullName}`}
                          onClick={() =>
                            setSuspendModal({
                              customer: c,
                              targetSuspended: !c.suspended,
                              reason: c.suspendedReason ?? '',
                              submitting: false,
                              error: null,
                            })
                          }
                          className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold ${
                            c.suspended
                              ? 'border-[#86EFAC] bg-[#DCFCE7] text-[#166534] dark:border-[#15803D] dark:bg-[#14532D] dark:text-[#BBF7D0]'
                              : 'border-[#FCD34D] bg-[#FEF3C7] text-[#92400E] dark:border-[#92400E] dark:bg-[#78350F]/40 dark:text-[#FDE68A]'
                          }`}
                        >
                          {c.suspended ? (
                            <>
                              <UserCheck className="h-3 w-3" />
                              <span>Restore</span>
                            </>
                          ) : (
                            <>
                              <Ban className="h-3 w-3" />
                              <span>Suspend</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => openRecoveryForCustomer(c)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#BAE6FD] bg-[#E0F2FE] px-2 py-1.5 text-[11px] font-semibold text-[#0369A1] hover:bg-[#0284C7] hover:text-white dark:border-[#0369A1] dark:bg-[#0C4A6E] dark:text-[#BAE6FD]"
                        >
                          <KeyRound className="h-3 w-3" />
                          <span>Recover</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${c.fullName}`}
                          onClick={() =>
                            setDeleteModal({
                              customer: c,
                              submitting: false,
                              error: null,
                            })
                          }
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#FCA5A5] bg-[#FEE2E2] px-2 py-1.5 text-[11px] font-semibold text-[#B91C1C] hover:bg-[#B91C1C] hover:text-white dark:border-[#7F1D2C] dark:bg-[#4A1822] dark:text-[#FCA5A5]"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {(hasMoreCustomers || searchingCustomers || totalCustomersCount > customers.length) && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#FAFAFC] px-4 py-3 text-xs dark:border-[#273552] dark:bg-[#1E2A45]">
            <span className="tabular-nums text-[#64748B] dark:text-[#94A3B8]">
              {searchingCustomers
                ? 'Searching full customer directory...'
                : `Showing ${customers.length} loaded of ${totalCustomersCount} total customers`}
            </span>
            {hasMoreCustomers ? (
              <button
                type="button"
                disabled={loadingMoreCustomers}
                onClick={() => void loadMoreCustomers()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0E3B66] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#0A2C4D] disabled:cursor-wait disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingMoreCustomers ? 'animate-spin' : ''}`}
                />
                <span>{loadingMoreCustomers ? 'Loading...' : 'Load More Customers'}</span>
              </button>
            ) : null}
          </div>
        )}
      </section>

      {/* Admin Customer Account Recovery Modal */}
      {modal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#0F172A]/55 backdrop-blur-xs"
            onClick={() => setModal(null)}
            aria-hidden="true"
          />
          <form
            onSubmit={handleSubmitRecovery}
            className="relative z-10 max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xl sm:p-6 dark:border-[#273552] dark:bg-[#151E32]"
          >
            <div className="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3 dark:border-[#273552]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#9E1B2A] dark:text-[#FF8FA3]" />
                <h2 className="font-display text-lg font-extrabold text-[#0F172A] dark:text-white">
                  Recover Customer Access
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close recovery modal"
                onClick={() => setModal(null)}
                className="cursor-pointer rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#1E2A45]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modal.doneSummary ? (
              <div className="space-y-4 text-xs">
                <div className="rounded-xl border border-[#86EFAC] bg-[#DCFCE7] p-3.5 text-[#166534] dark:border-[#15803D] dark:bg-[#14532D] dark:text-[#BBF7D0]">
                  <div className="flex items-center gap-2 font-bold">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      Access updated for {modal.doneSummary.customerName}
                    </span>
                  </div>
                  <p className="mt-1.5">
                    Sign-in Email:{' '}
                    <strong className="select-all">
                      {modal.doneSummary.email}
                    </strong>
                  </p>
                  {modal.doneSummary.temporaryPassword ? (
                    <p className="mt-1">
                      Temporary Password:{' '}
                      <strong className="select-all">
                        {modal.doneSummary.temporaryPassword}
                      </strong>
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const msg = [
                        `Anosh Account Restored (${modal.doneSummary!.customerName})`,
                        `Sign-in Email: ${modal.doneSummary!.email}`,
                        modal.doneSummary!.temporaryPassword
                          ? `Temporary Password: ${modal.doneSummary!.temporaryPassword} (Please change it in Profile -> Password & Security)`
                          : '',
                      ]
                        .filter(Boolean)
                        .join('\n');
                      navigator.clipboard?.writeText(msg).catch(() => {});
                      setCopiedId(true);
                    }}
                    className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#BAE6FD] bg-[#E0F2FE] px-3 py-2.5 font-bold text-[#0369A1] dark:border-[#0369A1] dark:bg-[#0C4A6E] dark:text-[#BAE6FD]"
                  >
                    <Copy className="h-4 w-4" />
                    <span>{copiedId ? 'Copied!' : 'Copy Details'}</span>
                  </button>
                  {formatWhatsAppDigits(modal.doneSummary.phone) ? (
                    <a
                      href={`https://wa.me/${formatWhatsAppDigits(
                        modal.doneSummary.phone,
                      )}?text=${encodeURIComponent(
                        `Hello ${modal.doneSummary.customerName}, your Anosh account access is restored.\nEmail: ${modal.doneSummary.email}${
                          modal.doneSummary.temporaryPassword
                            ? `\nTemporary Password: ${modal.doneSummary.temporaryPassword}\nPlease sign in and update your password in Profile.`
                            : ''
                        }`,
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#166534] px-3 py-2.5 font-bold text-white hover:bg-[#14532D]"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>Send via WhatsApp</span>
                    </a>
                  ) : null}
                </div>

                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="w-full cursor-pointer rounded-xl bg-[#9E1B2A] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#7F1522]"
                >
                  Done
                </button>
              </div>
            ) : (
              <div className="space-y-3.5 text-xs">
                {modal.error ? (
                  <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2.5 font-semibold text-[#991B1B] dark:border-[#7F1D2C] dark:bg-[#4A1822] dark:text-[#FCA5A5]">
                    {modal.error}
                  </div>
                ) : null}

                {modal.request ? (
                  <label className="block font-semibold">
                    Select Customer Account
                    <select
                      value={modal.selectedCustomerId}
                      onChange={(e) =>
                        setModal((prev) =>
                          prev
                            ? {
                                ...prev,
                                selectedCustomerId: e.target.value,
                                error: null,
                              }
                            : null,
                        )
                      }
                      className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                    >
                      <option value="">-- Choose registered customer --</option>
                      {customers.map((cust) => (
                        <option key={cust.id} value={cust.id}>
                          {cust.fullName} • {cust.phone || 'No phone'} •{' '}
                          {cust.email}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}

                {selectedModalCustomer ? (
                  <div className="space-y-1.5 rounded-xl border border-[#E2E8F0] bg-[#FAFAFC] p-3 dark:border-[#273552] dark:bg-[#1E2A45]">
                    <p className="font-bold text-[#0F172A] dark:text-white">
                      {selectedModalCustomer.fullName}
                    </p>
                    <p className="text-[#475569] dark:text-[#CBD5E1]">
                      Current Email: <strong>{selectedModalCustomer.email}</strong>
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="tabular-nums font-semibold text-[#0369A1] dark:text-[#38BDF8]">
                        Registered Phone: {selectedModalCustomer.phone || 'None'}
                      </span>
                      {selectedModalCustomer.phone ? (
                        <>
                          <a
                            href={`tel:${selectedModalCustomer.phone}`}
                            className="inline-flex items-center gap-1 rounded-md bg-[#E0F2FE] px-2 py-0.5 text-[11px] font-bold text-[#0369A1] dark:bg-[#0C4A6E] dark:text-[#BAE6FD]"
                          >
                            <Phone className="h-3 w-3" />
                            Call
                          </a>
                          <a
                            href={`https://wa.me/${formatWhatsAppDigits(selectedModalCustomer.phone)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-md bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-bold text-[#166534] dark:bg-[#14532D] dark:text-[#BBF7D0]"
                          >
                            <MessageCircle className="h-3 w-3" />
                            WhatsApp
                          </a>
                        </>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                <label className="block font-semibold">
                  New Login Email (Optional)
                  <input
                    type="email"
                    value={modal.newEmail}
                    onChange={(e) =>
                      setModal((prev) =>
                        prev ? { ...prev, newEmail: e.target.value } : null,
                      )
                    }
                    placeholder="Leave blank to keep existing email"
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                  />
                </label>

                <label className="block font-semibold">
                  Temporary Password (Optional, 6+ chars)
                  <div className="mt-1 flex gap-2">
                    <input
                      type="text"
                      value={modal.temporaryPassword}
                      onChange={(e) =>
                        setModal((prev) =>
                          prev
                            ? { ...prev, temporaryPassword: e.target.value }
                            : null,
                        )
                      }
                      placeholder="e.g. Anosh4821"
                      className="min-w-0 flex-1 rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setModal((prev) =>
                          prev
                            ? {
                                ...prev,
                                temporaryPassword:
                                  generateReadableTempPassword(),
                              }
                            : null,
                        )
                      }
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-bold text-[#0F172A] hover:bg-[#F1F5F9] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Generate</span>
                    </button>
                  </div>
                </label>

                <label className="block font-semibold">
                  Verification Note (Optional)
                  <input
                    type="text"
                    value={modal.note}
                    onChange={(e) =>
                      setModal((prev) =>
                        prev ? { ...prev, note: e.target.value } : null,
                      )
                    }
                    placeholder="e.g. Verified via call on 3925xxxx"
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                  />
                </label>

                <div className="mt-4 flex justify-end gap-2 border-t border-[#E2E8F0] pt-4 dark:border-[#273552]">
                  <button
                    type="button"
                    onClick={() => setModal(null)}
                    className="cursor-pointer rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#475569] dark:border-[#273552] dark:text-[#CBD5E1]"
                  >
                    {t('cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={modal.submitting}
                    className="cursor-pointer rounded-xl bg-[#9E1B2A] px-4 py-2 text-xs font-bold text-white hover:bg-[#7F1522] disabled:opacity-60"
                  >
                    {modal.submitting ? 'Applying...' : 'Reset Customer Access'}
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>
      ) : null}

      {/* Edit Customer Modal */}
      {editModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#0F172A]/55 backdrop-blur-xs"
            onClick={() => !editModal.submitting && setEditModal(null)}
            aria-hidden="true"
          />
          <form
            onSubmit={handleSaveCustomer}
            className="relative z-10 max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xl dark:border-[#273552] dark:bg-[#151E32]"
          >
            <div className="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3 dark:border-[#273552]">
              <div className="flex items-center gap-2">
                <Pencil className="h-4 w-4 text-[#0E3B66] dark:text-[#38BDF8]" />
                <h2 className="font-display text-lg font-extrabold text-[#0F172A] dark:text-white">
                  Edit Customer
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close edit dialog"
                disabled={editModal.submitting}
                onClick={() => setEditModal(null)}
                className="cursor-pointer rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#1E2A45]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {editModal.error ? (
                <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 font-semibold text-[#991B1B] dark:border-[#7F1D2C] dark:bg-[#4A1822] dark:text-[#FCA5A5]">
                  {editModal.error}
                </div>
              ) : null}

              <label className="block font-semibold">
                Full Name
                <input
                  required
                  value={editModal.fullName}
                  onChange={(e) =>
                    setEditModal((prev) =>
                      prev ? { ...prev, fullName: e.target.value } : null,
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                />
              </label>

              <label className="block font-semibold">
                Email Address
                <input
                  type="email"
                  value={editModal.email}
                  onChange={(e) =>
                    setEditModal((prev) =>
                      prev ? { ...prev, email: e.target.value } : null,
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                />
              </label>

              <label className="block font-semibold">
                Phone Number
                <input
                  value={editModal.phone}
                  onChange={(e) =>
                    setEditModal((prev) =>
                      prev ? { ...prev, phone: e.target.value } : null,
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                />
              </label>

              <label className="block font-semibold">
                Area / City
                <input
                  value={editModal.city}
                  onChange={(e) =>
                    setEditModal((prev) =>
                      prev ? { ...prev, city: e.target.value } : null,
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                />
              </label>

              <label className="block font-semibold">
                Address Summary
                <textarea
                  rows={2}
                  value={editModal.addressSummary}
                  onChange={(e) =>
                    setEditModal((prev) =>
                      prev ? { ...prev, addressSummary: e.target.value } : null,
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                />
              </label>

              <div className="mt-4 flex justify-end gap-2 border-t border-[#E2E8F0] pt-4 dark:border-[#273552]">
                <button
                  type="button"
                  disabled={editModal.submitting}
                  onClick={() => setEditModal(null)}
                  className="cursor-pointer rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#475569] dark:border-[#273552] dark:text-[#CBD5E1]"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={editModal.submitting}
                  className="cursor-pointer rounded-xl bg-[#0E3B66] px-4 py-2 text-xs font-bold text-white hover:bg-[#0A2C4D] disabled:opacity-60"
                >
                  {editModal.submitting ? 'Saving...' : t('saveChanges')}
                </button>
              </div>
            </div>
          </form>
        </div>
      ) : null}

      {/* Suspend / Restore Customer Modal */}
      {suspendModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#0F172A]/55 backdrop-blur-xs"
            onClick={() => !suspendModal.submitting && setSuspendModal(null)}
            aria-hidden="true"
          />
          <form
            onSubmit={handleConfirmSuspend}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xl dark:border-[#273552] dark:bg-[#151E32]"
          >
            <div className="mb-3 flex items-center justify-between border-b border-[#E2E8F0] pb-3 dark:border-[#273552]">
              <div className="flex items-center gap-2">
                {suspendModal.targetSuspended ? (
                  <Ban className="h-5 w-5 text-[#B45309]" />
                ) : (
                  <UserCheck className="h-5 w-5 text-[#166534]" />
                )}
                <h2 className="font-display text-base font-extrabold text-[#0F172A] dark:text-white">
                  {suspendModal.targetSuspended
                    ? 'Suspend Customer Account'
                    : 'Restore Customer Account'}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close suspend dialog"
                disabled={suspendModal.submitting}
                onClick={() => setSuspendModal(null)}
                className="cursor-pointer rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#1E2A45]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-[#475569] dark:text-[#CBD5E1]">
              {suspendModal.error ? (
                <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 font-semibold text-[#991B1B] dark:border-[#7F1D2C] dark:bg-[#4A1822] dark:text-[#FCA5A5]">
                  {suspendModal.error}
                </div>
              ) : null}

              <p>
                {suspendModal.targetSuspended ? (
                  <>
                    Suspending <strong>{suspendModal.customer.fullName}</strong>{' '}
                    ({suspendModal.customer.email}) disables Firebase sign-in and
                    revokes active sessions immediately. Existing orders remain intact.
                  </>
                ) : (
                  <>
                    Restoring <strong>{suspendModal.customer.fullName}</strong>{' '}
                    ({suspendModal.customer.email}) re-enables sign-in to the Anosh app.
                  </>
                )}
              </p>

              {suspendModal.targetSuspended ? (
                <label className="block font-semibold">
                  Reason (Optional, Admin note)
                  <input
                    value={suspendModal.reason}
                    onChange={(e) =>
                      setSuspendModal((prev) =>
                        prev ? { ...prev, reason: e.target.value } : null,
                      )
                    }
                    placeholder="e.g. Repeated fake COD orders"
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                  />
                </label>
              ) : null}

              <div className="mt-4 flex justify-end gap-2 border-t border-[#E2E8F0] pt-4 dark:border-[#273552]">
                <button
                  type="button"
                  disabled={suspendModal.submitting}
                  onClick={() => setSuspendModal(null)}
                  className="cursor-pointer rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#475569] dark:border-[#273552] dark:text-[#CBD5E1]"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={suspendModal.submitting}
                  className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-60 ${
                    suspendModal.targetSuspended
                      ? 'bg-[#B45309] hover:bg-[#92400E]'
                      : 'bg-[#166534] hover:bg-[#14532D]'
                  }`}
                >
                  {suspendModal.submitting
                    ? 'Updating...'
                    : suspendModal.targetSuspended
                      ? 'Suspend Account'
                      : 'Restore Account'}
                </button>
              </div>
            </div>
          </form>
        </div>
      ) : null}

      {/* Delete Customer Confirmation Modal */}
      {deleteModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#0F172A]/55 backdrop-blur-xs"
            onClick={() => !deleteModal.submitting && setDeleteModal(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-[#FCA5A5] bg-white p-5 shadow-2xl dark:border-[#7F1D2C] dark:bg-[#151E32]">
            <div className="mb-3 flex items-center justify-between border-b border-[#E2E8F0] pb-3 dark:border-[#273552]">
              <div className="flex items-center gap-2">
                <Trash2 className="h-5 w-5 text-[#B91C1C]" />
                <h2 className="font-display text-base font-extrabold text-[#B91C1C] dark:text-[#FCA5A5]">
                  Delete Customer Permanently
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close delete dialog"
                disabled={deleteModal.submitting}
                onClick={() => setDeleteModal(null)}
                className="cursor-pointer rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#1E2A45]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-[#475569] dark:text-[#CBD5E1]">
              {deleteModal.error ? (
                <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 font-semibold text-[#991B1B] dark:border-[#7F1D2C] dark:bg-[#4A1822] dark:text-[#FCA5A5]">
                  {deleteModal.error}
                </div>
              ) : null}

              <p>
                Permanently delete{' '}
                <strong className="text-[#0F172A] dark:text-white">
                  {deleteModal.customer.fullName}
                </strong>{' '}
                ({deleteModal.customer.email})? This removes their Firebase Auth login,
                profile, saved addresses, cart, wishlist, and notifications.
              </p>
              <p className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-[11px] dark:border-[#273552] dark:bg-[#1E2A45]">
                Historical order revenue totals will be preserved with personal details
                anonymized as <strong>Deleted User</strong>.
              </p>
            </div>

            <div className="mt-5 flex justify-end gap-2 border-t border-[#E2E8F0] pt-4 dark:border-[#273552]">
              <button
                type="button"
                disabled={deleteModal.submitting}
                onClick={() => setDeleteModal(null)}
                className="cursor-pointer rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#475569] dark:border-[#273552] dark:text-[#CBD5E1]"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                disabled={deleteModal.submitting}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#B91C1C] px-4 py-2 text-xs font-bold text-white hover:bg-[#991B1B] disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{deleteModal.submitting ? 'Deleting...' : 'Delete Customer'}</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
