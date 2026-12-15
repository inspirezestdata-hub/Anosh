import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Trash2, X } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';

interface RemoveMockDataModalProps {
  open: boolean;
  onClose: () => void;
}

export const RemoveMockDataModal: React.FC<RemoveMockDataModalProps> = ({
  open,
  onClose,
}) => {
  const { mockDataSummary, removeMockData, language } = useAdmin();

  const [removeMockOrders, setRemoveMockOrders] = useState(true);
  const [removeMockProducts, setRemoveMockProducts] = useState(true);
  const [removeMockBanners, setRemoveMockBanners] = useState(true);

  const [removeAllOrders, setRemoveAllOrders] = useState(false);
  const [removeAllProducts, setRemoveAllProducts] = useState(false);
  const [removeAllBanners, setRemoveAllBanners] = useState(false);
  const [removeAllRecoveryRequests, setRemoveAllRecoveryRequests] =
    useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const isAr = language === 'ar';

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      const res = await removeMockData({
        removeMockOrders: removeMockOrders || removeAllOrders,
        removeAllOrders,
        removeMockProducts: removeMockProducts || removeAllProducts,
        removeAllProducts,
        removeMockBanners: removeMockBanners || removeAllBanners,
        removeAllBanners,
        removeAllRecoveryRequests,
      });
      if (res.ok) {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="remove-mock-title"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl dark:border-[#273552] dark:bg-[#151E32]">
        {/* Warning Header */}
        <div className="flex items-start justify-between gap-3 border-b border-red-200 bg-[#FEF2F2] px-5 py-4 dark:border-red-900/50 dark:bg-[#3B121D]">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#DC2626] text-white">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="remove-mock-title"
                className="font-display text-base font-extrabold text-[#0F172A] dark:text-white"
              >
                {isAr
                  ? 'تحذير: حذف جميع البيانات التجريبية؟'
                  : 'Warning: Remove All Mock Data?'}
              </h2>
              <p className="mt-0.5 text-xs font-medium text-[#991B1B] dark:text-[#FECACA]">
                {isAr
                  ? 'هذا الإجراء دائم وسيزيل البيانات التجريبية من المتجر والتطبيق فوراً'
                  : 'Permanent action — deletes selected demo records from Firebase & Mobile App'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close"
            className="cursor-pointer rounded-lg p-1 text-[#64748B] transition hover:bg-white/60 hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[70vh] space-y-4 overflow-y-auto p-5 text-sm">
          <div className="flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-900 dark:border-red-800/50 dark:bg-red-950/40 dark:text-red-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>
              {isAr
                ? 'تحذير هام: لا يمكن التراجع عن الحذف بعد التأكيد (إلا بإعادة الضبط لاحقاً). ستبقى الأقسام الثمانية كما هي.'
                : 'Warning: Deleted items cannot be restored automatically. Your 8 store categories stay intact, while selected demo records will vanish from both Admin and Mobile App.'}
            </span>
          </div>

          {!mockDataSummary.hasAnyMockData ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs font-semibold text-emerald-800 dark:border-emerald-800/40 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                All seeded mock data and fake baseline analytics are already
                removed. You can still use the full-wipe options below if needed.
              </span>
            </div>
          ) : null}

          {/* Default Seeded Mock Removal Checkboxes */}
          <div className="space-y-2">
            <p className="text-xs font-bold tracking-wide text-[#64748B] uppercase dark:text-[#94A3B8]">
              Seeded Mock / Demo Data
            </p>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs dark:border-[#273552] dark:bg-[#1E2A45]">
              <input
                type="checkbox"
                checked={removeMockOrders || removeAllOrders}
                disabled={removeAllOrders}
                onChange={(e) => setRemoveMockOrders(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#9E1B2A]"
              />
              <div>
                <p className="font-bold text-[#0F172A] dark:text-white">
                  Demo Orders ({mockDataSummary.mockOrderCount}) &amp; Fake
                  Revenue Baseline
                </p>
                <p className="mt-0.5 text-[#64748B] dark:text-[#94A3B8]">
                  Deletes sample orders (ord-1043–1048), removes demo Doha
                  customers, and switches KPI &amp; trend charts to 100% real
                  live orders.
                </p>
              </div>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs dark:border-[#273552] dark:bg-[#1E2A45]">
              <input
                type="checkbox"
                checked={removeMockProducts || removeAllProducts}
                disabled={removeAllProducts}
                onChange={(e) => setRemoveMockProducts(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#9E1B2A]"
              />
              <div>
                <p className="font-bold text-[#0F172A] dark:text-white">
                  Sample Catalog Products ({mockDataSummary.mockProductCount})
                </p>
                <p className="mt-0.5 text-[#64748B] dark:text-[#94A3B8]">
                  Removes pre-loaded demo SKUs while keeping any custom products
                  you added yourself.
                </p>
              </div>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs dark:border-[#273552] dark:bg-[#1E2A45]">
              <input
                type="checkbox"
                checked={removeMockBanners || removeAllBanners}
                disabled={removeAllBanners}
                onChange={(e) => setRemoveMockBanners(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#9E1B2A]"
              />
              <div>
                <p className="font-bold text-[#0F172A] dark:text-white">
                  Sample Promo &amp; Launch Banners (
                  {mockDataSummary.mockBannerCount})
                </p>
                <p className="mt-0.5 text-[#64748B] dark:text-[#94A3B8]">
                  Clears demo promotional cards while preserving custom banners.
                </p>
              </div>
            </label>
          </div>

          {/* Optional Complete Wipe */}
          <details className="rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-xs dark:border-[#273552]">
            <summary className="cursor-pointer font-bold text-[#9E1B2A] dark:text-[#FF8FA3]">
              Advanced: Full Clean Slate Options (Also Clear Test / Custom Data)
            </summary>
            <div className="mt-3 space-y-2 border-t border-[#E2E8F0] pt-3 dark:border-[#273552]">
              <label className="flex cursor-pointer items-center gap-2 text-[#0F172A] dark:text-white">
                <input
                  type="checkbox"
                  checked={removeAllOrders}
                  onChange={(e) => setRemoveAllOrders(e.target.checked)}
                  className="h-4 w-4 accent-[#9E1B2A]"
                />
                <span>
                  Delete ALL orders ({mockDataSummary.totalOrderCount})
                  including test orders
                </span>
              </label>

              <label className="flex cursor-pointer items-center gap-2 text-[#0F172A] dark:text-white">
                <input
                  type="checkbox"
                  checked={removeAllProducts}
                  onChange={(e) => setRemoveAllProducts(e.target.checked)}
                  className="h-4 w-4 accent-[#9E1B2A]"
                />
                <span>
                  Delete ALL products ({mockDataSummary.totalProductCount}) to
                  start catalog from zero
                </span>
              </label>

              <label className="flex cursor-pointer items-center gap-2 text-[#0F172A] dark:text-white">
                <input
                  type="checkbox"
                  checked={removeAllBanners}
                  onChange={(e) => setRemoveAllBanners(e.target.checked)}
                  className="h-4 w-4 accent-[#9E1B2A]"
                />
                <span>
                  Delete ALL banners ({mockDataSummary.totalBannerCount})
                </span>
              </label>

              <label className="flex cursor-pointer items-center gap-2 text-[#0F172A] dark:text-white">
                <input
                  type="checkbox"
                  checked={removeAllRecoveryRequests}
                  onChange={(e) =>
                    setRemoveAllRecoveryRequests(e.target.checked)
                  }
                  className="h-4 w-4 accent-[#9E1B2A]"
                />
                <span>Clear all account recovery requests</span>
              </label>
            </div>
          </details>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E2E8F0] bg-[#FAFAFC] px-5 py-3.5 dark:border-[#273552] dark:bg-[#0F172A]">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-bold text-[#475569] transition hover:bg-[#F1F5F9] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-[#CBD5E1]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={submitting}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#9E1B2A] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#7D1420] disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" />
            )}
            <span>
              {submitting
                ? 'Removing Mock Data...'
                : isAr
                  ? 'نعم، حذف البيانات التجريبية'
                  : 'Yes, Remove Mock Data'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
