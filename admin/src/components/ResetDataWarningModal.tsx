import React, { useState } from 'react';
import { AlertTriangle, Loader2, RotateCcw, X } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';

interface ResetDataWarningModalProps {
  open: boolean;
  onClose: () => void;
}

export const ResetDataWarningModal: React.FC<ResetDataWarningModalProps> = ({
  open,
  onClose,
}) => {
  const { resetDemoData, language } = useAdmin();
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const isAr = language === 'ar';

  const handleConfirmReset = async () => {
    setSubmitting(true);
    try {
      const ok = await resetDemoData();
      if (ok) {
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
      aria-labelledby="reset-data-warning-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl dark:border-[#273552] dark:bg-[#151E32]">
        {/* Warning Header */}
        <div className="flex items-start justify-between gap-3 border-b border-amber-200 bg-amber-50 px-5 py-4 dark:border-amber-800/40 dark:bg-amber-950/40">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="reset-data-warning-title"
                className="font-display text-base font-extrabold text-[#0F172A] dark:text-white"
              >
                {isAr
                  ? 'تحذير: إعادة ضبط البيانات؟'
                  : 'Warning: Reset Store Data?'}
              </h2>
              <p className="mt-0.5 text-xs text-amber-900 dark:text-amber-200">
                {isAr
                  ? 'سيتم استعادة البيانات التجريبية والافتراضية فوق الحالية'
                  : 'This will restore default demo data into your live store'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close warning"
            className="cursor-pointer rounded-lg p-1 text-[#64748B] transition hover:bg-white/60 hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-5 text-xs leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 font-semibold text-red-900 dark:border-red-800/50 dark:bg-red-950/30 dark:text-red-200">
            {isAr
              ? 'تنبيه هام: قد يؤدي هذا الإجراء إلى استبدال المنتجات أو الأقسام أو البنرات المعدلة وإظهار البيانات التجريبية للعملاء.'
              : 'Caution: Resetting data writes sample seed records to Firebase and switches Admin & Mobile back to demo/mock mode.'}
          </div>

          <ul className="list-disc space-y-1.5 pl-4 text-[#0F172A] dark:text-[#E2E8F0]">
            <li>Restores 8 default store categories and 26 sample products.</li>
            <li>Restores promotional and launch banners to default seed items.</li>
            <li>Re-adds sample demo orders if the orders list is currently empty.</li>
            <li>Overwrites any edits made to items using default seed IDs.</li>
          </ul>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E2E8F0] bg-[#FAFAFC] px-5 py-3.5 dark:border-[#273552] dark:bg-[#0F172A]">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-bold text-[#475569] transition hover:bg-[#F1F5F9] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-[#CBD5E1]"
          >
            {isAr ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={() => void handleConfirmReset()}
            disabled={submitting}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#9E1B2A] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#7D1420] disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RotateCcw className="h-3.5 w-3.5" />
            )}
            <span>
              {submitting
                ? isAr
                  ? 'جاري إعادة الضبط...'
                  : 'Resetting Data...'
                : isAr
                  ? 'نعم، إعادة ضبط البيانات'
                  : 'Yes, Reset Store Data'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
