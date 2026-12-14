import React, { useState } from 'react';
import {
  KeyRound,
  Loader2,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { InstallAppModal } from '../components/InstallAppModal';
import { useAdmin } from '../context/AdminContext';
import { usePwaInstall } from '../hooks/usePwaInstall';

export const AdminLoginView: React.FC = () => {
  const {
    signInAdmin,
    sendAdminResetEmail,
    signOutAdmin,
    authError,
    isAdminDenied,
    signedInEmail,
    language,
    t,
  } = useAdmin();

  const { isInstalled, isIos, triggerInstall } = usePwaInstall();
  const [installGuideOpen, setInstallGuideOpen] = useState(false);

  const handleInstallClick = async () => {
    const outcome = await triggerInstall();
    if (outcome === 'manual') {
      setInstallGuideOpen(true);
    }
  };

  const [email, setEmail] = useState('anoshtrading@gmail.com');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setLocalError(null);
    setResetMessage(null);
    setSubmitting(true);
    try {
      const err = await signInAdmin(email, password);
      if (err) {
        setLocalError(err);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async () => {
    if (!email.trim()) {
      setLocalError('Enter your admin email address first.');
      return;
    }
    setLocalError(null);
    setResetMessage(null);
    const err = await sendAdminResetEmail(email);
    if (err) {
      setLocalError(err);
    } else {
      setResetMessage(`Password reset email sent to ${email.trim()}.`);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-8 dark:bg-[#0B1120]">
      <div className="w-full max-w-md rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-xl sm:p-7 dark:border-[#273552] dark:bg-[#151E32]">
        <div className="mb-6 flex items-center gap-3.5 rounded-2xl bg-[#9E1B2A] px-4 py-3.5 text-white shadow-sm">
          <img
            src="/images/anosh-logo.png"
            alt="Anosh logo"
            className="h-11 w-11 rounded-xl bg-white object-contain p-1 shadow-xs"
          />
          <div className="min-w-0">
            <h1 className="font-display text-lg font-extrabold tracking-tight">
              {t('brandTitle')}
            </h1>
            <p className="text-xs text-white/85">{t('brandSub')}</p>
          </div>
        </div>

        {isAdminDenied ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] p-4 text-sm text-[#991B1B] dark:border-[#7F1D2C] dark:bg-[#4A1822] dark:text-[#FECACA]">
              <div className="mb-1 flex items-center gap-2 font-bold">
                <ShieldAlert className="h-4 w-4" />
                <span>Admin Access Required</span>
              </div>
              <p className="text-xs leading-relaxed">
                Signed in as <strong>{signedInEmail || 'unknown user'}</strong>,
                which does not have store administrator permissions. Sign in
                with an authorized admin account (`anoshtrading@gmail.com`).
              </p>
            </div>
            <button
              type="button"
              onClick={() => signOutAdmin()}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#9E1B2A] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#7F1522]"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out &amp; Switch Account</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-2 rounded-xl border border-[#BAE6FD] bg-[#E0F2FE]/60 px-3 py-2 text-xs text-[#0369A1] dark:border-[#0369A1] dark:bg-[#0C4A6E]/50 dark:text-[#BAE6FD]">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>
                Firebase role-protected admin login (`anosh-trading-bh`).
              </span>
            </div>

            {(localError || authError) ? (
              <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B] dark:border-[#7F1D2C] dark:bg-[#4A1822] dark:text-[#FECACA]">
                {localError || authError}
              </div>
            ) : null}

            {resetMessage ? (
              <div className="rounded-xl border border-[#86EFAC] bg-[#DCFCE7] px-3.5 py-2.5 text-xs font-medium text-[#166534] dark:border-[#15803D] dark:bg-[#14532D] dark:text-[#BBF7D0]">
                {resetMessage}
              </div>
            ) : null}

            <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
              Admin Email
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="anoshtrading@gmail.com"
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#0284C7] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white"
              />
            </label>

            <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
              Password
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#0284C7] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white"
              />
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#9E1B2A] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#7F1522] disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              <span>{submitting ? 'Signing In...' : 'Sign In to Admin Panel'}</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="w-full cursor-pointer py-1 text-center text-xs font-semibold text-[#0284C7] hover:underline dark:text-[#38BDF8]"
            >
              Forgot password? Send Firebase reset email
            </button>
          </form>
        )}

        {!isInstalled ? (
          <div className="mt-5 border-t border-[#E2E8F0] pt-4 dark:border-[#273552]">
            <button
              type="button"
              onClick={handleInstallClick}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#BAE6FD] bg-[#E0F2FE]/60 px-4 py-2.5 text-xs font-bold text-[#0369A1] transition hover:bg-[#BAE6FD]/60 dark:border-[#0369A1] dark:bg-[#0C4A6E]/50 dark:text-[#BAE6FD]"
            >
              <Smartphone className="h-4 w-4" />
              <span>{t('installAdminApp')}</span>
            </button>
          </div>
        ) : null}
      </div>

      <InstallAppModal
        open={installGuideOpen}
        onClose={() => setInstallGuideOpen(false)}
        isIos={isIos}
        language={language}
      />
    </div>
  );
};
