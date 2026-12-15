import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  PackagePlus,
  Phone,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Truck,
  Wallet,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { formatBhd, getImageUrl } from '../data/seed';
import { RevenueChart } from '../components/RevenueChart';
import {
  OrderStatusBadge,
  OrderStatusSelect,
  StockStatusBadge,
} from '../components/StatusBadge';

export const DashboardView: React.FC = () => {
  const {
    t,
    language,
    revenueSeries,
    totalRevenue,
    activePipelineCount,
    deliveredOrdersCount,
    lowStockAlerts,
    averageOrderValue,
    freeDeliveryRate,
    categoryStats,
    orders,
    products,
    globalQuery,
    restockVariation,
    updatingOrderIds,
    updateOrderStatus,
    setSection,
    mockDataSummary,
    setRemoveMockModalOpen,
    storeContact,
    setStoreContactModalOpen,
  } = useAdmin();

  const totalSkus = products.reduce((sum, p) => sum + p.variations.length, 0);
  const maxCategoryRevenue = Math.max(
    ...categoryStats.map((c) => c.revenueBhd),
    1,
  );

  const normalizedQuery = globalQuery.trim().toLowerCase();

  const recentOrders = orders
    .filter((o) => {
      if (!normalizedQuery) return true;
      return `${o.orderNumber} ${o.customerName} ${o.city} ${o.status}`
        .toLowerCase()
        .includes(normalizedQuery);
    })
    .slice(0, 5);

  const visibleLowStock = lowStockAlerts.filter((item) => {
    if (!normalizedQuery) return true;
    return `${item.productName} ${item.variation.sku} ${item.variation.brand}`
      .toLowerCase()
      .includes(normalizedQuery);
  });

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Page Hero Strip */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-[#9E1B2A] px-4 py-4 text-white shadow-sm sm:flex-row sm:flex-wrap sm:items-center sm:px-6 sm:py-5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3 py-0.5 text-[11px] font-bold tracking-wide uppercase">
            <span className="h-1.5 w-1.5 rounded-full bg-[#38BDF8]" />
            {t('deliveryWithin24h')}
          </span>
          <h1 className="font-display mt-2 text-xl font-extrabold tracking-tight sm:text-2xl">
            {t('navDashboard')}
          </h1>
          <p className="text-xs text-white/85 sm:text-sm">{t('freeDeliveryRule')}</p>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
          <button
            type="button"
            onClick={() => setSection('orders')}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-[#9E1B2A] shadow-xs transition hover:bg-[#FFE4E6]"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>
              {activePipelineCount}{' '}
              {language === 'ar' ? 'طلبات قيد التنفيذ' : 'Active COD Orders'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSection('products')}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/15 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/25"
          >
            <PackagePlus className="h-4 w-4" />
            <span>{t('addProduct')}</span>
          </button>
          <button
            type="button"
            onClick={() => setStoreContactModalOpen(true)}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/15 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/25"
          >
            <Phone className="h-4 w-4" />
            <span>
              {t('editContactNumbers')} ({storeContact.callNumber})
            </span>
          </button>
        </div>
      </div>

      {mockDataSummary.hasAnyMockData ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FCA5A5] bg-[#FFF1F2] px-4 py-3 text-xs dark:border-[#7F1D2C] dark:bg-[#3B121D]">
          <div className="min-w-0 flex-1 text-[#991B1B] dark:text-[#FECACA]">
            <span className="font-extrabold">
              {language === 'ar' ? 'البيانات التجريبية نشطة:' : 'Demo / Mock Data Active:'}
            </span>{' '}
            <span>
              {mockDataSummary.mockOrderCount} mock orders,{' '}
              {mockDataSummary.mockProductCount} sample products,{' '}
              {mockDataSummary.mockBannerCount} sample banners &amp; chart baseline.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setRemoveMockModalOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#9E1B2A] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#7D1420]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{t('removeMockData')}</span>
          </button>
        </div>
      ) : null}

      {/* 4 KPI Metric Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        {/* KPI 1: Revenue BD */}
        <article className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs transition hover:shadow-md sm:p-5 dark:border-[#273552] dark:bg-[#151E32]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">
                {t('kpiRevenue')}
              </p>
              <p className="font-display tabular-nums mt-1.5 text-2xl font-extrabold text-[#0F172A] dark:text-white">
                {formatBhd(totalRevenue)}
              </p>
            </div>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFE4E6] text-[#9E1B2A] dark:bg-[#4A1822] dark:text-[#FF8FA3]">
              <Wallet className="h-5 w-5" />
            </span>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2 py-0.5 font-bold text-[#166534] dark:bg-[#14532D] dark:text-[#BBF7D0]">
              <TrendingUp className="h-3 w-3" />
              +18.4% vs prior 14d
            </span>
            <svg width="64" height="20" viewBox="0 0 64 20" aria-hidden="true">
              <polyline
                fill="none"
                stroke="#9E1B2A"
                strokeWidth="2"
                strokeLinecap="round"
                points="2,17 14,13 24,14 36,9 48,6 62,2"
              />
            </svg>
          </div>
        </article>

        {/* KPI 2: Orders Pipeline */}
        <article className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs transition hover:shadow-md dark:border-[#273552] dark:bg-[#151E32]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">
                {t('kpiOrders')}
              </p>
              <p className="font-display tabular-nums mt-1.5 text-2xl font-extrabold text-[#0F172A] dark:text-white">
                {orders.length}{' '}
                <span className="text-sm font-semibold text-[#64748B] dark:text-[#94A3B8]">
                  ({activePipelineCount} active)
                </span>
              </p>
            </div>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#0284C7] dark:bg-[#0C4A6E] dark:text-[#38BDF8]">
              <Truck className="h-5 w-5" />
            </span>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs text-[#64748B] dark:text-[#94A3B8]">
            <span>{deliveredOrdersCount} delivered via COD</span>
            <button
              type="button"
              onClick={() => setSection('orders')}
              className="inline-flex cursor-pointer items-center gap-1 font-bold text-[#0284C7] hover:underline"
            >
              <span>Queue</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </article>

        {/* KPI 3: Low Stock Alerts */}
        <article className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs transition hover:shadow-md dark:border-[#273552] dark:bg-[#151E32]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">
                {t('kpiLowStock')}
              </p>
              <p className="font-display tabular-nums mt-1.5 text-2xl font-extrabold text-[#9E1B2A] dark:text-[#FF8FA3]">
                {lowStockAlerts.length}{' '}
                <span className="text-sm font-semibold text-[#64748B] dark:text-[#94A3B8]">
                  / {totalSkus} {t('skusUnit')}
                </span>
              </p>
            </div>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEE2E2] text-[#DC2626] dark:bg-[#7F1D1D]/60 dark:text-[#FECACA]">
              <AlertTriangle className="h-5 w-5" />
            </span>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs text-[#64748B] dark:text-[#94A3B8]">
            <span>
              {lowStockAlerts.filter((a) => a.variation.stock === 0).length} out
              of stock
            </span>
            <button
              type="button"
              onClick={() => setSection('products')}
              className="inline-flex cursor-pointer items-center gap-1 font-bold text-[#9E1B2A] hover:underline dark:text-[#FF8FA3]"
            >
              <span>Restock</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </article>

        {/* KPI 4: Avg Order Value & Free Delivery */}
        <article className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs transition hover:shadow-md dark:border-[#273552] dark:bg-[#151E32]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">
                {t('kpiAov')}
              </p>
              <p className="font-display tabular-nums mt-1.5 text-2xl font-extrabold text-[#0F172A] dark:text-white">
                {formatBhd(averageOrderValue)}
              </p>
            </div>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#0369A1] dark:bg-[#0C4A6E] dark:text-[#BAE6FD]">
              <CheckCircle2 className="h-5 w-5" />
            </span>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs text-[#64748B] dark:text-[#94A3B8]">
            <span>Free shipping rate (BD 7+)</span>
            <span className="tabular-nums font-bold text-[#0369A1] dark:text-[#38BDF8]">
              {freeDeliveryRate}%
            </span>
          </div>
        </article>
      </div>

      {/* Main Analytics Grid: Trend Chart + 8-Category Breakdown */}
      <div className="grid min-w-0 gap-6 xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-7">
          <RevenueChart
            data={revenueSeries}
            title={t('revenueTrendTitle')}
            subtitle={t('revenueTrendSub')}
            language={language}
          />
        </div>

        <section className="min-w-0 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-5 xl:col-span-5 dark:border-[#273552] dark:bg-[#151E32]">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
                {t('categoryBreakdownTitle')}
              </h2>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                {t('categoryBreakdownSub')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSection('categories')}
              className="cursor-pointer text-xs font-bold text-[#0284C7] hover:underline"
            >
              {t('viewAll')}
            </button>
          </div>

          <div className="space-y-3">
            {categoryStats.map((cat) => {
              const pct =
                cat.revenueBhd > 0
                  ? Math.max(
                      8,
                      Math.round((cat.revenueBhd / maxCategoryRevenue) * 100),
                    )
                  : 0;
              const isBlue =
                cat.category === 'sparkling_water' ||
                cat.category === 'still_water' ||
                cat.category === 'juices' ||
                cat.category === 'tissue';
              return (
                <div key={cat.category} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#0F172A] dark:text-white">
                      {language === 'ar' ? cat.nameAr : cat.nameEn}
                      <span className="ml-1.5 text-[11px] font-normal text-[#64748B] dark:text-[#94A3B8]">
                        ({cat.skuCount} {t('skusUnit')})
                      </span>
                    </span>
                    <span className="tabular-nums font-bold text-[#0F172A] dark:text-white">
                      {formatBhd(cat.revenueBhd)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9] dark:bg-[#1E2A45]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isBlue ? 'bg-[#0284C7]' : 'bg-[#9E1B2A]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Bottom Operational Split: Low-Stock Action Queue + Recent COD Orders */}
      <div className="grid min-w-0 gap-6 xl:grid-cols-12">
        {/* Low Stock Table */}
        <section className="min-w-0 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-5 xl:col-span-5 dark:border-[#273552] dark:bg-[#151E32]">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
                {t('lowStockTitle')}
              </h2>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                {t('lowStockSub')}
              </p>
            </div>
            <span className="tabular-nums rounded-full bg-[#FEE2E2] px-2.5 py-1 text-xs font-bold text-[#991B1B]">
              {visibleLowStock.length}
            </span>
          </div>

          <div className="space-y-2.5">
            {visibleLowStock.length === 0 ? (
              <p className="rounded-xl bg-[#FAFAFC] py-8 text-center text-sm text-[#64748B] dark:bg-[#1E2A45]">
                Every SKU is well stocked (&gt; 5 units).
              </p>
            ) : (
              visibleLowStock.map((alert) => (
                <div
                  key={alert.variation.id}
                  className="flex flex-col gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#FAFAFC] p-3 sm:flex-row sm:items-center sm:justify-between dark:border-[#273552] dark:bg-[#1E2A45]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={getImageUrl(alert.imageKey)}
                      alt={alert.productName}
                      className="h-11 w-11 shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#0F172A] dark:text-white">
                        {alert.productName}
                      </p>
                      <p className="truncate text-xs text-[#64748B] dark:text-[#94A3B8]">
                        {alert.variation.sku} • {alert.variation.sizeLabel}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
                    <StockStatusBadge
                      stock={alert.variation.stock}
                      language={language}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        restockVariation(alert.productId, alert.variation.id, 20)
                      }
                      className="cursor-pointer rounded-lg bg-[#0284C7] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#0369A1]"
                    >
                      {t('quickRestock')}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Recent COD Orders Table / Mobile Cards */}
        <section className="min-w-0 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-5 xl:col-span-7 dark:border-[#273552] dark:bg-[#151E32]">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
                {t('recentOrdersTitle')}
              </h2>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                {t('recentOrdersSub')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSection('orders')}
              className="cursor-pointer text-xs font-bold text-[#9E1B2A] hover:underline dark:text-[#FF8FA3]"
            >
              {t('viewAll')}
            </button>
          </div>

          {/* Mobile Order Cards */}
          <div className="space-y-2.5 md:hidden">
            {recentOrders.length === 0 ? (
              <p className="rounded-xl bg-[#FAFAFC] py-8 text-center text-sm text-[#64748B] dark:bg-[#1E2A45]">
                {t('noResults')}
              </p>
            ) : (
              recentOrders.map((order) => (
                <div
                  key={order.id}
                  className="space-y-2.5 rounded-xl border border-[#E2E8F0] bg-[#FAFAFC] p-3 text-xs dark:border-[#273552] dark:bg-[#1E2A45]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="tabular-nums font-bold text-[#0F172A] dark:text-white">
                        {order.orderNumber}
                      </p>
                      <p className="truncate font-semibold text-[#334155] dark:text-[#CBD5E1]">
                        {order.customerName} • {order.city}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <OrderStatusBadge status={order.status} language={language} />
                      {order.cancellationRequested ? (
                        <span className="rounded-full border border-[#F59E0B] bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-bold text-[#92400E] dark:border-[#92400E] dark:bg-[#78350F]/50 dark:text-[#FDE68A]">
                          {t('cancellationInReviewBadge')}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-[#E2E8F0] pt-2 dark:border-[#273552]">
                    <div>
                      <p className="tabular-nums text-sm font-extrabold text-[#9E1B2A] dark:text-[#FF8FA3]">
                        {formatBhd(order.total)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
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
                        onClick={() => setSection('orders')}
                        className="cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#64748B] hover:text-[#0F172A] dark:border-[#273552] dark:bg-[#151E32] dark:text-[#94A3B8]"
                      >
                        Details
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead className="border-b border-[#E2E8F0] text-[#64748B] dark:border-[#273552] dark:text-[#94A3B8]">
                <tr>
                  <th className="pb-2.5 font-semibold">Order</th>
                  <th className="pb-2.5 font-semibold">Customer &amp; City</th>
                  <th className="pb-2.5 font-semibold">Total</th>
                  <th className="pb-2.5 font-semibold">Status</th>
                  <th className="pb-2.5 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#273552]">
                {recentOrders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-8 text-center text-sm text-[#64748B]"
                    >
                      {t('noResults')}
                    </td>
                  </tr>
                ) : (
                  recentOrders.map((order) => (
                    <tr key={order.id} className="group">
                      <td className="py-3 pr-3 font-bold text-[#0F172A] dark:text-white">
                        <span className="tabular-nums">{order.orderNumber}</span>
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-[#0F172A] dark:text-white">
                          {order.customerName}
                        </p>
                        <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                          {order.city}
                        </p>
                      </td>
                      <td className="tabular-nums py-3 pr-3 font-bold text-[#0F172A] dark:text-white">
                        {formatBhd(order.total)}
                      </td>
                      <td className="py-3 pr-3">
                        <div className="flex flex-col items-start gap-1">
                          <OrderStatusBadge
                            status={order.status}
                            language={language}
                          />
                          {order.cancellationRequested ? (
                            <span className="rounded-full border border-[#F59E0B] bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-bold text-[#92400E] dark:border-[#92400E] dark:bg-[#78350F]/50 dark:text-[#FDE68A]">
                              {t('cancellationInReviewBadge')}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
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
                            onClick={() => setSection('orders')}
                            className="cursor-pointer rounded-xl border border-[#E2E8F0] px-2.5 py-1.5 text-[11px] font-semibold text-[#64748B] hover:text-[#0F172A] dark:border-[#273552] dark:text-[#94A3B8]"
                          >
                            Details
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
