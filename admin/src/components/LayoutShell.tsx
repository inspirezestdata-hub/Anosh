import React, { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  Download,
  Globe,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  Package,
  Phone,
  RotateCcw,
  Search,
  Send,
  ShoppingBag,
  Smartphone,
  Sun,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { AdminSection } from '../types';
import { InstallAppModal } from './InstallAppModal';
import { RemoveMockDataModal } from './RemoveMockDataModal';
import { ResetDataWarningModal } from './ResetDataWarningModal';
import { StoreContactModal } from './StoreContactModal';

interface NavItem {
  id: AdminSection;
  labelKey:
    | 'navDashboard'
    | 'navOrders'
    | 'navCategories'
    | 'navProducts'
    | 'navBanners'
    | 'navCustomers'
    | 'navNotifications';
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', labelKey: 'navDashboard', icon: LayoutDashboard },
  { id: 'orders', labelKey: 'navOrders', icon: ShoppingBag },
  { id: 'categories', labelKey: 'navCategories', icon: LayoutGrid },
  { id: 'products', labelKey: 'navProducts', icon: Package },
  { id: 'banners', labelKey: 'navBanners', icon: Megaphone },
  { id: 'customers', labelKey: 'navCustomers', icon: Users },
  { id: 'notifications', labelKey: 'navNotifications', icon: Send },
];

export const LayoutShell: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const {
    section,
    setSection,
    globalQuery,
    setGlobalQuery,
    language,
    toggleLanguage,
    theme,
    toggleTheme,
    t,
    categories,
    orders,
    activePipelineCount,
    pendingRecoveryCount,
    lowStockAlerts,
    browserAlertPermission,
    requestBrowserAlerts,
    exportSnapshot,
    resetDataModalOpen,
    setResetDataModalOpen,
    mockDataRemoved,
    mockDataSummary,
    storeContact,
    storeContactModalOpen,
    setStoreContactModalOpen,
    removeMockModalOpen,
    setRemoveMockModalOpen,
    adminUser,
    signOutAdmin,
    toast,
  } = useAdmin();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [installGuideOpen, setInstallGuideOpen] = useState(false);

  const pendingOrders = orders.filter(
    (o) => o.status === 'accepted' || o.status === 'pending',
  );
  const cancellationRequests = orders.filter(
    (o) =>
      o.cancellationRequested &&
      o.status !== 'cancelled' &&
      o.status !== 'rejected' &&
      o.status !== 'delivered',
  );
  const totalAlertCount =
    cancellationRequests.length +
    pendingOrders.length +
    pendingRecoveryCount +
    lowStockAlerts.length;

  const { isInstalled, isIos, triggerInstall } = usePwaInstall();

  const handleInstallClick = async () => {
    setMobileMenuOpen(false);
    const outcome = await triggerInstall();
    if (outcome === 'manual') {
      setInstallGuideOpen(true);
    }
  };

  const mobileBottomTabs = NAV_ITEMS.filter((item) =>
    item.id === 'dashboard' ||
    item.id === 'orders' ||
    item.id === 'categories' ||
    item.id === 'products',
  );

  const selectSection = (next: AdminSection) => {
    setSection(next);
    setMobileMenuOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        {/* Brand Header matching Anosh Crimson + Blue identity */}
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#9E1B2A] px-3.5 py-3 text-white shadow-sm">
          <div className="flex items-center gap-3">
            <img
              src="/images/anosh-logo.png"
              alt="Anosh logo"
              className="h-9 w-9 rounded-xl bg-white object-contain p-0.5 shadow-sm"
            />
            <div className="min-w-0">
              <p className="font-display truncate text-base font-extrabold tracking-tight">
                {t('brandTitle')}
              </p>
              <p className="truncate text-[11px] text-white/80">
                {t('brandSub')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Admin sections" className="space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            const badge =
              item.id === 'orders' && activePipelineCount > 0
                ? activePipelineCount
                : item.id === 'categories'
                  ? categories.filter((c) => c.active).length
                  : item.id === 'products' && lowStockAlerts.length > 0
                    ? lowStockAlerts.length
                    : item.id === 'customers' && pendingRecoveryCount > 0
                      ? pendingRecoveryCount
                      : null;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectSection(item.id)}
                className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all duration-150 ${
                  active
                    ? 'bg-[#FFE4E6] text-[#9E1B2A] dark:bg-[#4A1822] dark:text-[#FF8FA3]'
                    : 'text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-[#CBD5E1] dark:hover:bg-[#1E2A45] dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-[18px] w-[18px] ${
                      active
                        ? 'text-[#9E1B2A] dark:text-[#FF8FA3]'
                        : 'text-[#64748B] dark:text-[#94A3B8]'
                    }`}
                  />
                  <span>{t(item.labelKey)}</span>
                </span>
                {badge !== null ? (
                  <span
                    className={`tabular-nums rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      item.id === 'products' || item.id === 'customers'
                        ? 'bg-[#FEE2E2] text-[#991B1B] dark:bg-[#7F1D1D] dark:text-[#FECACA]'
                        : 'bg-[#E0F2FE] text-[#0369A1] dark:bg-[#0C4A6E] dark:text-[#BAE6FD]'
                    }`}
                  >
                    {badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Rule Pill & Backup Controls */}
      <div className="space-y-3 border-t border-[#E2E8F0] pt-4 dark:border-[#273552]">
        <div className="rounded-xl border border-[#7DD3FC]/60 bg-[#E0F2FE]/70 px-3 py-2.5 dark:border-[#0369A1] dark:bg-[#0C4A6E]/50">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0369A1] dark:text-[#BAE6FD]">
            <span className="h-2 w-2 rounded-full bg-[#0284C7] dark:bg-[#38BDF8]" />
            <span>{t('freeDeliveryRule')}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            setStoreContactModalOpen(true);
          }}
          className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-left text-xs transition hover:border-[#0284C7] hover:bg-[#EFF6FF] dark:border-[#273552] dark:bg-[#1E2A45] dark:hover:border-[#38BDF8]/50"
        >
          <span className="min-w-0">
            <span className="flex items-center gap-1.5 font-bold text-[#0F172A] dark:text-white">
              <Phone className="h-3.5 w-3.5 text-[#0284C7]" />
              <span>{t('storeContactTitle')}</span>
            </span>
            <span className="mt-0.5 block truncate text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              Call {storeContact.callNumber} • WA {storeContact.whatsappNumber}
            </span>
          </span>
          <span className="shrink-0 rounded-lg bg-[#E0F2FE] px-2 py-0.5 text-[10px] font-bold text-[#0369A1] dark:bg-[#0C4A6E] dark:text-[#BAE6FD]">
            Edit
          </span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={exportSnapshot}
            className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-2 text-xs font-semibold text-[#0F172A] transition hover:bg-[#F8FAFC] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white dark:hover:bg-[#253352]"
          >
            <Download className="h-3.5 w-3.5 text-[#0284C7]" />
            <span className="truncate">{t('exportJson')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setResetDataModalOpen(true);
            }}
            className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-2.5 py-2 text-xs font-semibold text-[#991B1B] transition hover:bg-[#FEE2E2] dark:border-[#7F1D2C] dark:bg-[#4A1822]/70 dark:text-[#FECACA] dark:hover:bg-[#4A1822]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="truncate">{t('resetDemo')}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            setRemoveMockModalOpen(true);
          }}
          className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition ${
            mockDataRemoved && !mockDataSummary.hasAnyMockData
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800/40 dark:bg-emerald-950/30 dark:text-emerald-300'
              : 'border-[#FCA5A5] bg-[#FFF1F2] text-[#9E1B2A] hover:bg-[#FFE4E6] dark:border-[#7F1D2C] dark:bg-[#3B121D] dark:text-[#FF8FA3]'
          }`}
        >
          <span className="flex items-center gap-2 truncate">
            <Trash2 className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{t('removeMockData')}</span>
          </span>
          {mockDataSummary.hasAnyMockData ? (
            <span className="rounded-full bg-[#9E1B2A] px-1.5 py-0.5 text-[10px] font-bold text-white">
              Active
            </span>
          ) : (
            <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
              Clean
            </span>
          )}
        </button>

        {!isInstalled ? (
          <button
            type="button"
            onClick={handleInstallClick}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0E3B66] px-3 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#0A2C4D]"
          >
            <Smartphone className="h-4 w-4 text-[#38BDF8]" />
            <span>{t('installAdminApp')}</span>
          </button>
        ) : null}

        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs dark:border-[#273552] dark:bg-[#1E2A45]">
          <span className="truncate font-medium text-[#475569] dark:text-[#CBD5E1]">
            {adminUser?.email}
          </span>
          <button
            type="button"
            onClick={() => signOutAdmin()}
            title="Sign out"
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 font-bold text-[#9E1B2A] hover:underline dark:text-[#FF8FA3]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#FAFAFC] text-[#0F172A] dark:bg-[#0B1120] dark:text-[#F1F5F9]">
      <div className="flex min-h-screen w-full min-w-0">
        {/* Desktop Sidebar */}
        <aside className="hidden w-72 shrink-0 border-r border-[#E2E8F0] bg-white dark:border-[#273552] dark:bg-[#151E32] lg:block">
          <div className="sticky top-0 h-screen overflow-y-auto">
            {renderSidebarContent()}
          </div>
        </aside>

        {/* Mobile Drawer Overlay */}
        {mobileMenuOpen ? (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-[#0F172A]/50 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 h-full w-72 max-w-[85vw] overflow-y-auto bg-white shadow-2xl dark:bg-[#151E32]">
              {renderSidebarContent()}
            </aside>
          </div>
        ) : null}

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Sticky Top Bar */}
          <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 px-3.5 py-2.5 backdrop-blur-md sm:px-6 sm:py-3 dark:border-[#273552] dark:bg-[#151E32]/95">
            <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2.5 sm:flex-nowrap sm:gap-3">
              <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open navigation menu"
                  className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] hover:bg-[#F1F5F9] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white"
                >
                  <Menu className="h-5 w-5" />
                </button>
                <div className="flex min-w-0 items-center gap-2">
                  <img
                    src="/images/anosh-logo.png"
                    alt="Anosh logo"
                    className="h-8 w-8 shrink-0 rounded-lg border border-[#E2E8F0] bg-white object-contain p-0.5 dark:border-[#273552]"
                  />
                  <span className="font-display truncate text-sm font-extrabold text-[#9E1B2A] dark:text-white">
                    {t('brandTitle')}
                  </span>
                </div>
              </div>

              <div className="order-last w-full sm:order-none sm:max-w-md sm:flex-1">
                <div className="relative w-full">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={globalQuery}
                    onChange={(e) => setGlobalQuery(e.target.value)}
                    placeholder={t('searchPlaceholder')}
                    aria-label={t('searchPlaceholder')}
                    className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pr-3 pl-9 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#0284C7] focus:bg-white focus:ring-2 focus:ring-[#0284C7]/20 focus:outline-none dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white dark:placeholder:text-[#94A3B8] dark:focus:bg-[#151E32]"
                  />
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {/* Operations Alert Center Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setAlertsOpen((o) => !o)}
                    aria-label="Operations alerts"
                    aria-expanded={alertsOpen}
                    className="relative inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] transition hover:bg-[#F1F5F9] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white dark:hover:bg-[#253352]"
                  >
                    <Bell className="h-4 w-4" />
                    {totalAlertCount > 0 ? (
                      <span className="tabular-nums absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#D62839] px-1 text-[10px] font-bold text-white">
                        {totalAlertCount}
                      </span>
                    ) : null}
                  </button>

                  {alertsOpen ? (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setAlertsOpen(false)}
                        aria-hidden="true"
                      />
                      <div className="fixed inset-x-3 top-14 z-50 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-xl sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-96 dark:border-[#273552] dark:bg-[#1E2A45]">
                      <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5 dark:border-[#273552]">
                        <span className="flex items-center gap-1.5 text-xs font-bold text-[#9E1B2A] dark:text-[#FF8FA3]">
                          <BellRing className="h-3.5 w-3.5" />
                          {t('alertsTitle')} ({totalAlertCount})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setAlertsOpen(false);
                            setSection('notifications');
                          }}
                          className="cursor-pointer rounded-full bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-bold text-[#0369A1] hover:bg-[#E0F2FE] dark:bg-[#151E32] dark:text-[#38BDF8]"
                        >
                          {t('navNotifications')}
                        </button>
                      </div>

                      {browserAlertPermission !== 'unsupported' ? (
                        <div className="mb-2.5 flex items-center justify-between gap-2 rounded-xl bg-[#F8FAFC] px-2.5 py-2 text-[11px] dark:bg-[#151E32]">
                          <span className="font-semibold text-[#475569] dark:text-[#CBD5E1]">
                            {browserAlertPermission === 'granted'
                              ? t('liveAlertsActive')
                              : 'Desktop/Mobile Push'}
                          </span>
                          {browserAlertPermission !== 'granted' ? (
                            <button
                              type="button"
                              onClick={() => void requestBrowserAlerts()}
                              className="cursor-pointer rounded-lg bg-[#0E3B66] px-2 py-1 text-[10px] font-bold text-white"
                            >
                              {t('enableLiveAlerts')}
                            </button>
                          ) : (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              ON
                            </span>
                          )}
                        </div>
                      ) : null}

                      <div className="max-h-72 space-y-2.5 overflow-y-auto pr-0.5">
                        {cancellationRequests.length > 0 ? (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between px-1 text-[11px] font-bold text-[#B45309] dark:text-[#FBBF24]">
                              <span>
                                {t('cancellationRequestsAlertLabel')} ({cancellationRequests.length})
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setAlertsOpen(false);
                                  setSection('orders');
                                }}
                                className="cursor-pointer hover:underline"
                              >
                                {t('viewAll')}
                              </button>
                            </div>
                            {cancellationRequests.slice(0, 4).map((ord) => (
                              <button
                                key={`cancel-${ord.id}`}
                                type="button"
                                onClick={() => {
                                  setAlertsOpen(false);
                                  setSection('orders');
                                }}
                                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#FCD34D] bg-[#FEF3C7] px-2.5 py-2 text-left text-xs transition hover:bg-[#FDE68A]/70 dark:border-[#92400E] dark:bg-[#78350F]/40"
                              >
                                <div className="min-w-0">
                                  <p className="truncate font-bold text-[#92400E] dark:text-[#FDE68A]">
                                    #{ord.orderNumber} • {ord.customerName}
                                  </p>
                                  <p className="truncate text-[11px] text-[#B45309] dark:text-[#FCD34D]">
                                    {t('cancellationInReviewBadge')} • {ord.city}
                                  </p>
                                </div>
                                <span className="tabular-nums shrink-0 rounded-full bg-[#9E1B2A] px-2 py-0.5 font-bold text-white">
                                  BD {ord.total.toFixed(2)}
                                </span>
                              </button>
                            ))}
                          </div>
                        ) : null}

                        {pendingOrders.length > 0 ? (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between px-1 text-[11px] font-bold text-[#0369A1] dark:text-[#38BDF8]">
                              <span>
                                {t('pendingOrdersAlertLabel')} ({pendingOrders.length})
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setAlertsOpen(false);
                                  setSection('orders');
                                }}
                                className="cursor-pointer hover:underline"
                              >
                                {t('viewAll')}
                              </button>
                            </div>
                            {pendingOrders.slice(0, 4).map((ord) => (
                              <button
                                key={ord.id}
                                type="button"
                                onClick={() => {
                                  setAlertsOpen(false);
                                  setSection('orders');
                                }}
                                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl bg-[#EFF6FF] px-2.5 py-2 text-left text-xs transition hover:bg-[#E0F2FE] dark:bg-[#151E32]"
                              >
                                <div className="min-w-0">
                                  <p className="truncate font-bold text-[#0F172A] dark:text-white">
                                    #{ord.orderNumber} • {ord.customerName}
                                  </p>
                                  <p className="truncate text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                                    {ord.items.length} items • {ord.city}
                                  </p>
                                </div>
                                <span className="tabular-nums shrink-0 rounded-full bg-[#0E3B66] px-2 py-0.5 font-bold text-white">
                                  BD {ord.total.toFixed(2)}
                                </span>
                              </button>
                            ))}
                          </div>
                        ) : null}

                        {pendingRecoveryCount > 0 ? (
                          <button
                            type="button"
                            onClick={() => {
                              setAlertsOpen(false);
                              setSection('customers');
                            }}
                            className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl bg-[#FEF3C7] px-2.5 py-2 text-left text-xs font-semibold text-[#92400E]"
                          >
                            <span>{t('recoveryAlertLabel')}</span>
                            <span className="tabular-nums rounded-full bg-[#D97706] px-2 py-0.5 text-[11px] font-bold text-white">
                              {pendingRecoveryCount}
                            </span>
                          </button>
                        ) : null}

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between px-1">
                            <span className="flex items-center gap-1 text-[11px] font-bold text-[#9E1B2A] dark:text-[#FF8FA3]">
                              <AlertTriangle className="h-3 w-3" />
                              {t('lowStockTitle')} ({lowStockAlerts.length})
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setAlertsOpen(false);
                                setSection('products');
                              }}
                              className="cursor-pointer text-[11px] font-semibold text-[#0284C7] hover:underline"
                            >
                              {t('viewAll')}
                            </button>
                          </div>
                          {lowStockAlerts.length === 0 ? (
                            <p className="py-2 text-center text-xs text-[#64748B]">
                              All SKUs are healthy (&gt; 5 units).
                            </p>
                          ) : (
                            lowStockAlerts.map((item) => (
                              <div
                                key={item.variation.id}
                                className="flex items-center justify-between gap-2 rounded-xl bg-[#FAFAFC] px-2.5 py-2 text-xs dark:bg-[#151E32]"
                              >
                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-[#0F172A] dark:text-white">
                                    {item.productName}
                                  </p>
                                  <p className="truncate text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                                    {item.variation.sku} • {item.variation.sizeLabel}
                                  </p>
                                </div>
                                <span className="tabular-nums shrink-0 rounded-full bg-[#FEE2E2] px-2 py-0.5 font-bold text-[#991B1B]">
                                  {item.variation.stock} {t('unitsLeft')}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                      </div>
                    </>
                  ) : null}
                </div>

                {/* Language Switch */}
                <button
                  type="button"
                  onClick={toggleLanguage}
                  aria-label="Toggle language"
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#EFF6FF] px-3 text-xs font-bold text-[#0369A1] transition hover:bg-[#E0F2FE] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-[#38BDF8]"
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>{language === 'en' ? 'عربي' : 'EN'}</span>
                </button>

                {!isInstalled ? (
                  <button
                    type="button"
                    onClick={handleInstallClick}
                    aria-label={t('installAdminApp')}
                    className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#9E1B2A] px-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#7F1522] sm:px-3"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span className="hidden min-[380px]:inline">
                      {t('installApp')}
                    </span>
                  </button>
                ) : null}

                {/* Theme Switch */}
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label="Toggle dark mode"
                  className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] transition hover:bg-[#F1F5F9] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white"
                >
                  {theme === 'light' ? (
                    <Moon className="h-4 w-4" />
                  ) : (
                    <Sun className="h-4 w-4 text-[#FBBF24]" />
                  )}
                </button>
              </div>
            </div>
          </header>

          {/* Main Content */}
          <main className="mx-auto w-full min-w-0 max-w-[1440px] flex-1 p-3.5 pb-24 sm:p-6 lg:pb-6">
            {children}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Quick mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[#E2E8F0] bg-white/95 px-1 py-1.5 backdrop-blur-md lg:hidden dark:border-[#273552] dark:bg-[#151E32]/95"
      >
        {mobileBottomTabs.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          const badge =
            item.id === 'orders' && activePipelineCount > 0
              ? activePipelineCount
              : item.id === 'products' && lowStockAlerts.length > 0
                ? lowStockAlerts.length
                : null;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectSection(item.id)}
              className={`relative flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[10px] font-bold transition ${
                active
                  ? 'text-[#9E1B2A] dark:text-[#FF8FA3]'
                  : 'text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              <div className="relative">
                <Icon className="h-[18px] w-[18px]" />
                {badge !== null ? (
                  <span className="tabular-nums absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D62839] px-1 text-[9px] font-bold text-white">
                    {badge}
                  </span>
                ) : null}
              </div>
              <span className="max-w-full truncate">{t(item.labelKey)}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className={`relative flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[10px] font-bold transition ${
            section === 'banners' ||
            section === 'customers' ||
            section === 'notifications'
              ? 'text-[#9E1B2A] dark:text-[#FF8FA3]'
              : 'text-[#64748B] dark:text-[#94A3B8]'
          }`}
        >
          <div className="relative">
            <Menu className="h-[18px] w-[18px]" />
            {pendingRecoveryCount > 0 ? (
              <span className="tabular-nums absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D62839] px-1 text-[9px] font-bold text-white">
                {pendingRecoveryCount}
              </span>
            ) : null}
          </div>
          <span>{language === 'ar' ? 'المزيد' : 'More'}</span>
        </button>
      </nav>

      {/* Live Toast Feedback */}
      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className={`fixed inset-x-3 bottom-20 z-50 flex items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-xl sm:inset-x-auto sm:right-5 lg:bottom-5 ${
            toast.tone === 'crimson' ? 'bg-[#9E1B2A]' : 'bg-[#0E3B66]'
          }`}
        >
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#38BDF8]" />
          <span className="min-w-0 flex-1 truncate sm:flex-none">{toast.text}</span>
        </div>
      ) : null}

      <InstallAppModal
        open={installGuideOpen}
        onClose={() => setInstallGuideOpen(false)}
        isIos={isIos}
        language={language}
      />

      <RemoveMockDataModal
        open={removeMockModalOpen}
        onClose={() => setRemoveMockModalOpen(false)}
      />

      <ResetDataWarningModal
        open={resetDataModalOpen}
        onClose={() => setResetDataModalOpen(false)}
      />

      <StoreContactModal
        open={storeContactModalOpen}
        onClose={() => setStoreContactModalOpen(false)}
      />
    </div>
  );
};
