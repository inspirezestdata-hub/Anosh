import React from 'react';
import { Download, MoreVertical, Share, Smartphone, X } from 'lucide-react';
import { AdminLanguage } from '../types';

interface InstallAppModalProps {
  open: boolean;
  onClose: () => void;
  isIos: boolean;
  language: AdminLanguage;
}

/**
 * Fallback instructions modal when the browser does not expose a native
 * `beforeinstallprompt` dialog (e.g., iOS Safari or already-dismissed prompt).
 */
export const InstallAppModal: React.FC<InstallAppModalProps> = ({
  open,
  onClose,
  isIos,
  language,
}) => {
  if (!open) return null;
  const isAr = language === 'ar';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-[#0F172A]/55 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xl sm:p-6 dark:border-[#273552] dark:bg-[#151E32]">
        <div className="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3 dark:border-[#273552]">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFE4E6] text-[#9E1B2A] dark:bg-[#4A1822] dark:text-[#FF8FA3]">
              <Smartphone className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold text-[#0F172A] dark:text-white">
                {isAr ? 'تثبيت تطبيق لوحة الإدارة' : 'Install Anosh Admin App'}
              </h2>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                {isAr
                  ? 'افتح لوحة الإدارة كتطبيق مستقل من الشاشة الرئيسية'
                  : 'Launch directly from your phone or desktop home screen'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install instructions"
            className="cursor-pointer rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#1E2A45]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs text-[#334155] dark:text-[#CBD5E1]">
          {isIos ? (
            <div className="space-y-2.5 rounded-xl border border-[#BAE6FD] bg-[#E0F2FE]/60 p-3.5 dark:border-[#0369A1] dark:bg-[#0C4A6E]/40">
              <p className="flex items-center gap-1.5 font-bold text-[#0369A1] dark:text-[#BAE6FD]">
                <Share className="h-4 w-4" />
                <span>
                  {isAr ? 'على آيفون / آيباد (Safari):' : 'On iPhone / iPad (Safari):'}
                </span>
              </p>
              <ol className="list-decimal space-y-1.5 pl-4">
                <li>
                  {isAr
                    ? 'اضغط على زر المشاركة (Share) في شريط المتصفح.'
                    : 'Tap the Share button in Safari’s toolbar.'}
                </li>
                <li>
                  {isAr
                    ? 'مرّر للأسفل واختر "إضافة إلى الشاشة الرئيسية" (Add to Home Screen).'
                    : 'Scroll down and tap "Add to Home Screen".'}
                </li>
                <li>
                  {isAr
                    ? 'اضغط "إضافة" لتثبيت تطبيق إدارة أنوش.'
                    : 'Tap "Add" to install the Anosh Admin app.'}
                </li>
              </ol>
            </div>
          ) : (
            <div className="space-y-2.5 rounded-xl border border-[#BAE6FD] bg-[#E0F2FE]/60 p-3.5 dark:border-[#0369A1] dark:bg-[#0C4A6E]/40">
              <p className="flex items-center gap-1.5 font-bold text-[#0369A1] dark:text-[#BAE6FD]">
                <MoreVertical className="h-4 w-4" />
                <span>
                  {isAr
                    ? 'على أندرويد (Chrome) أو الكمبيوتر:'
                    : 'On Android (Chrome) or Desktop:'}
                </span>
              </p>
              <ol className="list-decimal space-y-1.5 pl-4">
                <li>
                  {isAr
                    ? 'افتح قائمة المتصفح (⋮) في أعلى الشاشة أو أيقونة التثبيت في شريط العنوان.'
                    : 'Open your browser menu (⋮) or click the Install icon in the address bar.'}
                </li>
                <li>
                  {isAr
                    ? 'اختر "تثبيت التطبيق" (Install app) أو "الإضافة إلى الشاشة الرئيسية".'
                    : 'Choose "Install app" or "Add to Home screen".'}
                </li>
                <li>
                  {isAr
                    ? 'أكّد التثبيت لفتح لوحة الإدارة بوضع التطبيق الكامل.'
                    : 'Confirm to install Anosh Admin as a standalone app.'}
                </li>
              </ol>
            </div>
          )}

          <p className="flex items-center gap-1.5 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
            <Download className="h-3.5 w-3.5 shrink-0 text-[#9E1B2A] dark:text-[#FF8FA3]" />
            <span>
              {isAr
                ? 'إذا كنت تستخدم رابط localhost أو HTTPS، سيظهر التثبيت التلقائي مباشرة عند دعم المتصفح.'
                : 'Works offline-ready on HTTPS (anosh-trading-bh.web.app) and Chromium browsers.'}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full cursor-pointer rounded-xl bg-[#9E1B2A] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#7F1522]"
        >
          {isAr ? 'حسناً' : 'Got It'}
        </button>
      </div>
    </div>
  );
};
