import React, { useEffect, useState } from 'react';
import { Check, Loader2, MessageCircle, Phone, X } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';

interface StoreContactModalProps {
  open: boolean;
  onClose: () => void;
}

function normalizeWaPreview(rawPhone: string): string {
  const trimmed = rawPhone.trim();
  const digits = trimmed.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (trimmed.startsWith('+')) return digits;
  if (digits.startsWith('00')) return digits.slice(2);
  return digits.length === 8 ? `973${digits}` : digits;
}

export const StoreContactModal: React.FC<StoreContactModalProps> = ({
  open,
  onClose,
}) => {
  const { storeContact, updateStoreContact, language } = useAdmin();
  const [callNumber, setCallNumber] = useState(storeContact.callNumber);
  const [whatsappNumber, setWhatsappNumber] = useState(
    storeContact.whatsappNumber,
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setCallNumber(storeContact.callNumber);
      setWhatsappNumber(storeContact.whatsappNumber);
      setError(null);
    }
  }, [open, storeContact.callNumber, storeContact.whatsappNumber]);

  if (!open) return null;

  const isAr = language === 'ar';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCall = callNumber.trim();
    const cleanWa = whatsappNumber.trim();
    if (cleanCall.replace(/[^\d]/g, '').length < 6) {
      setError(
        isAr
          ? 'يرجى إدخال رقم اتصال صحيح (٦ أرقام على الأقل).'
          : 'Please enter a valid Call number (at least 6 digits).',
      );
      return;
    }
    if (cleanWa.replace(/[^\d]/g, '').length < 6) {
      setError(
        isAr
          ? 'يرجى إدخال رقم واتساب صحيح (٦ أرقام على الأقل).'
          : 'Please enter a valid WhatsApp number (at least 6 digits).',
      );
      return;
    }

    setError(null);
    setSaving(true);
    try {
      const ok = await updateStoreContact({
        callNumber: cleanCall,
        whatsappNumber: cleanWa,
      });
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  const waDigits = normalizeWaPreview(whatsappNumber);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="store-contact-modal-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl dark:border-[#273552] dark:bg-[#151E32]">
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4 dark:border-[#273552] dark:bg-[#1E2A45]">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#9E1B2A] text-white">
              <Phone className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="store-contact-modal-title"
                className="font-display text-base font-extrabold text-[#0F172A] dark:text-white"
              >
                {isAr
                  ? 'أرقام الاتصال والواتساب للمتجر'
                  : 'Store Call & WhatsApp Numbers'}
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                {isAr
                  ? 'يتم تحديثها مباشرة في تطبيق العملاء وشاشة تسجيل الدخول'
                  : 'Updates live across customer Profile & Login Support'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
            className="cursor-pointer rounded-lg p-1 text-[#64748B] transition hover:bg-white hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 p-5 text-xs">
          <div>
            <label
              htmlFor="store-call-number"
              className="mb-1.5 flex items-center gap-1.5 font-bold text-[#0F172A] dark:text-white"
            >
              <Phone className="h-3.5 w-3.5 text-[#0284C7]" />
              <span>{isAr ? 'رقم الاتصال المباشر' : 'Call Number'}</span>
            </label>
            <input
              id="store-call-number"
              type="tel"
              value={callNumber}
              onChange={(e) => setCallNumber(e.target.value)}
              placeholder="39255091 or +973 3925 5091"
              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#0F172A] outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20 dark:border-[#334155] dark:bg-[#0F172A] dark:text-white"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="store-whatsapp-number"
                className="flex items-center gap-1.5 font-bold text-[#0F172A] dark:text-white"
              >
                <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                <span>{isAr ? 'رقم الواتساب' : 'WhatsApp Number'}</span>
              </label>
              <button
                type="button"
                onClick={() => setWhatsappNumber(callNumber)}
                className="cursor-pointer text-[11px] font-bold text-[#0284C7] hover:underline"
              >
                {isAr ? 'نفس رقم الاتصال' : 'Use same as Call'}
              </button>
            </div>
            <input
              id="store-whatsapp-number"
              type="tel"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="39255091 or +973 3925 5091"
              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#0F172A] outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-[#334155] dark:bg-[#0F172A] dark:text-white"
            />
            {waDigits ? (
              <p className="mt-1 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                WhatsApp link: <span className="font-mono">wa.me/{waDigits}</span>
              </p>
            ) : null}
          </div>

          <p className="rounded-xl bg-[#F8FAFC] px-3 py-2 text-[11px] text-[#475569] dark:bg-[#1E2A45] dark:text-[#CBD5E1]">
            {isAr
              ? 'الأرقام المحلية من ٨ أرقام يُضاف لها رمز البحرين (+973) تلقائياً، أو يمكنك كتابة رمز الدولة الكامل مثل +973.'
              : '8-digit Bahrain numbers automatically prepend +973 for calling and WhatsApp links, or enter a full international code (e.g. +973...).'}
          </p>

          {error ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 font-semibold text-red-700 dark:border-red-800/50 dark:bg-red-950/30 dark:text-red-300">
              {error}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="cursor-pointer rounded-xl border border-[#CBD5E1] px-4 py-2 text-xs font-bold text-[#475569] hover:bg-[#F8FAFC] dark:border-[#334155] dark:text-[#CBD5E1] dark:hover:bg-[#1E2A45]"
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#9E1B2A] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#7D1420] disabled:cursor-wait disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              <span>
                {isAr ? 'حفظ الأرقام' : 'Save Contact Numbers'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
