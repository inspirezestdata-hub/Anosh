import React, { useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Megaphone,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';

const QUICK_TEMPLATES = [
  {
    id: 'weekend-offer',
    label: 'Free Delivery Offer',
    title: 'Free Chilled Delivery Over BD 7',
    message:
      'Stock up on Anosh Alkaline, Sparkling & Soft Drinks today — free 12-hour Cash on Delivery across Bahrain on orders BD 7+.',
    type: 'announcement' as const,
    categoryId: 'offers',
  },
  {
    id: 'fast-delivery',
    label: '4-Hour Fast Delivery',
    title: 'Need Water Fast? 4-Hour Express',
    message:
      'Choose Fast Delivery at checkout for guaranteed doorstep arrival within 4 hours across Bahrain.',
    type: 'announcement' as const,
    categoryId: 'water',
  },
  {
    id: 'restock',
    label: 'Restock Alert',
    title: 'Fresh Stock Arrived at Anosh Hub',
    message:
      'Your favorite bottled water cases, soft drinks & freshly baked treats are back in stock. Order now!',
    type: 'announcement' as const,
    categoryId: 'soft_drinks',
  },
];

export const NotificationsView: React.FC = () => {
  const {
    customers,
    categories,
    language,
    sendCustomerNotification,
    browserAlertPermission,
    requestBrowserAlerts,
  } = useAdmin();

  const [target, setTarget] = useState<'all' | 'user'>('all');
  const [targetUid, setTargetUid] = useState<string>('');
  const [type, setType] = useState<'announcement' | 'support'>('announcement');
  const [categoryId, setCategoryId] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [message, setMessage] = useState<string>('');
  const [sending, setSending] = useState(false);
  const [lastResult, setLastResult] = useState<{
    recipientCount: number;
    pushedCount: number;
  } | null>(null);

  const realCustomers = useMemo(
    () => customers.filter((c) => !c.id.startsWith('cust-') && c.email),
    [customers],
  );

  const pushReadyCount = useMemo(
    () => realCustomers.filter((c) => (c.pushTokensCount ?? 0) > 0).length,
    [realCustomers],
  );

  const enabledCount = useMemo(
    () =>
      realCustomers.filter((c) => c.notificationsEnabled !== false).length,
    [realCustomers],
  );

  const activeCategories = useMemo(
    () => categories.filter((c) => c.active),
    [categories],
  );

  const selectedCustomer = useMemo(
    () => realCustomers.find((c) => c.id === targetUid),
    [realCustomers, targetUid],
  );

  const handleApplyTemplate = (tpl: (typeof QUICK_TEMPLATES)[number]) => {
    setType(tpl.type);
    setCategoryId(tpl.categoryId);
    setTitle(tpl.title);
    setMessage(tpl.message);
    setLastResult(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    if (target === 'user' && !targetUid) return;

    setSending(true);
    setLastResult(null);
    try {
      const res = await sendCustomerNotification({
        target,
        targetUid: target === 'user' ? targetUid : undefined,
        title: title.trim(),
        message: message.trim(),
        type,
        categoryId: categoryId || undefined,
      });
      if (res.ok) {
        setLastResult({
          recipientCount: res.recipientCount ?? 0,
          pushedCount: res.pushedCount ?? 0,
        });
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#0F172A] dark:text-white">
            {language === 'ar'
              ? 'مركز الإشعارات والبث المباشر'
              : 'Push & Customer Notification Center'}
          </h2>
          <p className="mt-0.5 text-sm text-[#64748B] dark:text-[#94A3B8]">
            {language === 'ar'
              ? 'إرسال تنبيهات الطلبات والعروض مباشرة إلى تطبيق العملاء وأجهزتهم'
              : 'Send instant in-app inbox alerts & native Android/iOS push notifications'}
          </p>
        </div>

        {browserAlertPermission !== 'unsupported' ? (
          <button
            type="button"
            onClick={() => void requestBrowserAlerts()}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
              browserAlertPermission === 'granted'
                ? 'border border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700/50 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'bg-[#0E3B66] text-white hover:bg-[#0B2E50]'
            }`}
          >
            <Bell className="h-3.5 w-3.5" />
            {browserAlertPermission === 'granted'
              ? language === 'ar'
                ? 'تنبيهات المتصفح مفعّلة'
                : 'Admin Device Alerts Active'
              : language === 'ar'
                ? 'تفعيل تنبيهات الطلبات الفورية'
                : 'Enable Admin Device Alerts'}
          </button>
        ) : null}
      </div>

      {/* Readiness KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm dark:border-[#273552] dark:bg-[#151E32]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">
              {language === 'ar' ? 'الحسابات المسجلة' : 'Registered Accounts'}
            </span>
            <Users className="h-4 w-4 text-[#0284C7]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#0F172A] dark:text-white">
            {realCustomers.length}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm dark:border-[#273552] dark:bg-[#151E32]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">
              {language === 'ar'
                ? 'تفعيل التنبيهات بالتطبيق'
                : 'Notifications Enabled'}
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#0F172A] dark:text-white">
            {enabledCount}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm dark:border-[#273552] dark:bg-[#151E32]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">
              {language === 'ar'
                ? 'أجهزة جاهزة للبوش'
                : 'Push-Registered Devices'}
            </span>
            <Smartphone className="h-4 w-4 text-[#9E1B2A]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#0F172A] dark:text-white">
            {pushReadyCount}
          </p>
        </div>
      </div>

      {/* Main Compose Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Form Column */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm lg:col-span-3 dark:border-[#273552] dark:bg-[#151E32]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#0F172A] dark:text-white">
              <Megaphone className="h-4 w-4 text-[#9E1B2A]" />
              {language === 'ar'
                ? 'إنشاء إشعار للعملاء'
                : 'Compose Customer Notification'}
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleApplyTemplate(tpl)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] transition hover:border-[#0284C7] hover:bg-[#EFF6FF] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white"
                >
                  <Sparkles className="h-3 w-3 text-[#0284C7]" />
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#0F172A] dark:text-[#E2E8F0]">
                {language === 'ar' ? 'الجمهور المستهدف' : 'Target Audience'}
              </label>
              <select
                value={target}
                onChange={(e) =>
                  setTarget(e.target.value === 'user' ? 'user' : 'all')
                }
                className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm text-[#0F172A] focus:border-[#0284C7] focus:outline-none dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white"
              >
                <option value="all">
                  All Customers ({realCustomers.length})
                </option>
                <option value="user">Specific Customer</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#0F172A] dark:text-[#E2E8F0]">
                {language === 'ar' ? 'نوع الإشعار' : 'Notification Type'}
              </label>
              <select
                value={type}
                onChange={(e) =>
                  setType(e.target.value === 'support' ? 'support' : 'announcement')
                }
                className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm text-[#0F172A] focus:border-[#0284C7] focus:outline-none dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white"
              >
                <option value="announcement">Store Announcement / Promo</option>
                <option value="support">Account / Support Update</option>
              </select>
            </div>
          </div>

          {target === 'user' ? (
            <div>
              <label className="mb-1 block text-xs font-bold text-[#0F172A] dark:text-[#E2E8F0]">
                Select Customer
              </label>
              <select
                value={targetUid}
                onChange={(e) => setTargetUid(e.target.value)}
                required
                className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm text-[#0F172A] focus:border-[#0284C7] focus:outline-none dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white"
              >
                <option value="">Choose a registered customer...</option>
                {realCustomers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} • {c.email}
                    {(c.pushTokensCount ?? 0) > 0 ? ' (Push Ready)' : ' (In-App)'}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-xs font-bold text-[#0F172A] dark:text-[#E2E8F0]">
              {language === 'ar'
                ? 'توجيه عند الضغط (اختياري)'
                : 'Open Category on Tap (Optional)'}
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm text-[#0F172A] focus:border-[#0284C7] focus:outline-none dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white"
            >
              <option value="">Open Inbox (Default)</option>
              {activeCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.nameEn}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#0F172A] dark:text-[#E2E8F0]">
              {language === 'ar' ? 'عنوان الإشعار' : 'Notification Title'}
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              required
              placeholder="e.g. Fresh Alkaline Cases Restocked!"
              className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0284C7] focus:outline-none dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#0F172A] dark:text-[#E2E8F0]">
              {language === 'ar' ? 'نص الرسالة' : 'Message Body'}
            </label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={500}
              required
              rows={3}
              placeholder="Write the message shown in the customer phone notification & inbox..."
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0284C7] focus:outline-none dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white"
            />
          </div>

          {lastResult ? (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800/50 dark:bg-emerald-950/30 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Delivered to {lastResult.recipientCount} inbox(es) •{' '}
              {lastResult.pushedCount} native device push(es) sent.
            </div>
          ) : null}

          <button
            type="submit"
            disabled={
              sending ||
              !title.trim() ||
              !message.trim() ||
              (target === 'user' && !targetUid)
            }
            className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#9E1B2A] to-[#D62839] px-5 text-sm font-bold text-white shadow-sm transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {sending
              ? 'Sending Notifications...'
              : target === 'all'
                ? `Broadcast to All Customers (${realCustomers.length})`
                : `Send to ${selectedCustomer?.fullName ?? 'Selected Customer'}`}
          </button>
        </form>

        {/* Live Preview & Automatic Triggers Card */}
        <div className="space-y-4 lg:col-span-2">
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm dark:border-[#273552] dark:bg-[#151E32]">
            <h4 className="text-xs font-bold tracking-wider text-[#64748B] uppercase dark:text-[#94A3B8]">
              Live Mobile Preview
            </h4>
            <div className="mt-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 dark:border-[#273552] dark:bg-[#1E2A45]">
              <div className="flex items-center justify-between text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                <span className="flex items-center gap-1.5 font-bold text-[#9E1B2A] dark:text-[#FF8FA3]">
                  <span className="h-2 w-2 rounded-full bg-[#D62839]" />
                  Anosh
                </span>
                <span>now</span>
              </div>
              <p className="mt-1.5 text-sm font-bold text-[#0F172A] dark:text-white">
                {title.trim() || 'Notification Title'}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
                {message.trim() ||
                  'Your live notification message preview appears here before sending.'}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm dark:border-[#273552] dark:bg-[#151E32]">
            <h4 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-[#64748B] uppercase dark:text-[#94A3B8]">
              <ShieldCheck className="h-4 w-4 text-[#0284C7]" />
              Automatic Triggers Active
            </h4>
            <ul className="mt-3 space-y-2 text-xs text-[#475569] dark:text-[#CBD5E1]">
              <li className="flex items-center justify-between">
                <span>Order Placed (Confirmed)</span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                  Inbox + Push
                </span>
              </li>
              <li className="flex items-center justify-between">
                <span>Status Updates (Confirmed → Delivered)</span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                  Inbox + Push
                </span>
              </li>
              <li className="flex items-center justify-between">
                <span>Order Cancelled / Rejected</span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                  Inbox + Push
                </span>
              </li>
              <li className="flex items-center justify-between">
                <span>Account Access Restored</span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                  Inbox + Push
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
