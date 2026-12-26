import React, { useState } from 'react';
import {
  ArrowRight,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { getImageUrl } from '../data/seed';
import { AdminBanner, ProductCategory } from '../types';

const BANNER_IMAGES = [
  'banner-water-deal',
  'banner-soda-fizz',
  'product-anosh-offer',
  'product-cakes-bakes',
  'product-soda-orange',
  'product-tissue',
];

const RECOMMENDED_STORE_BANNERS: AdminBanner[] = [
  // Curated Offers
  {
    id: 'offer-aquaclear-bulk',
    group: 'curated_offer',
    title: 'Aqua Clear Buy 20 Get 4 Free',
    subtitle: 'Stock up on 200ml & 330ml bundles — wholesale savings delivered within 12 hours.',
    badge: 'BUY 20 GET 4',
    ctaLabel: 'Shop Deal',
    targetCategory: 'water',
    targetProductId: 'leg-prod-1',
    tone: 'red',
    imageKey: 'banner-water-deal',
    imageUrl: 'https://anosh-trading-bh.web.app/catalog/products/Y1z7lbsOF6a99kfhmdc4x3xCyYrQOfFXUri8P2Pm.webp',
    active: true,
    sortOrder: 1,
  },
  {
    id: 'offer-free-delivery-bd7',
    group: 'curated_offer',
    title: 'Free Delivery Over BD 7.000',
    subtitle: 'Across Bahrain within 12 hours on water, drinks, cakes, tissues & baby care. Cash on Delivery.',
    badge: 'FREE DELIVERY',
    ctaLabel: 'Explore All',
    targetCategory: 'all',
    tone: 'blue',
    imageKey: 'banner-water-deal',
    active: true,
    sortOrder: 2,
  },
  {
    id: 'offer-water-carton-deals',
    group: 'curated_offer',
    title: '10-Carton Value Packs',
    subtitle: 'Save on bulk cartons from Aquafina, Adhari, Al Ain & Aqua Clear starting from BD 12.000.',
    badge: 'WHOLESALE',
    ctaLabel: 'Shop Water',
    targetCategory: 'water',
    targetProductId: 'leg-prod-152',
    tone: 'red',
    imageKey: 'banner-water-deal',
    imageUrl: 'https://anosh-trading-bh.web.app/catalog/products/k4a8XCg4MWUrTNzReZTvEph2fiZHrO4x8tNLLIMG.webp',
    active: true,
    sortOrder: 3,
  },
  {
    id: 'offer-tissue-bulk',
    group: 'curated_offer',
    title: 'Tissue Multi-Pack Savings',
    subtitle: 'Thameen, Deluxe & Basma rolls — single packs or 10-pack wholesale deals from BD 10.900.',
    badge: 'SAVE BIG',
    ctaLabel: 'Shop Tissue',
    targetCategory: 'tissue',
    targetProductId: 'leg-prod-97',
    tone: 'blue',
    imageKey: 'product-tissue',
    imageUrl: 'https://anosh-trading-bh.web.app/catalog/products/jZ1uEgcUmqFS2W8cuFlke5YmnAgwq7ZN9fL3Kxo4.webp',
    active: true,
    sortOrder: 4,
  },
  // What's New / New Launch
  {
    id: 'launch-baby-care',
    group: 'whats_new',
    title: 'Snuggy Baby Care & Diapers',
    subtitle: 'New aisle live! Newborn to XL diapers & baby pants starting from BD 1.490.',
    badge: 'NEW LAUNCH',
    ctaLabel: 'Shop Baby Care',
    targetCategory: 'baby_care',
    targetProductId: 'leg-prod-256',
    tone: 'blue',
    imageKey: 'product-tissue',
    imageUrl: 'https://anosh-trading-bh.web.app/catalog/products/duDNKSLg5oKUUv9PyhT7tdGxcklidy4HfmqNyDXt.webp',
    active: true,
    sortOrder: 5,
  },
  {
    id: 'launch-celebration-cakes',
    group: 'whats_new',
    title: 'Celebration & Theme Cakes',
    subtitle: '25 fresh cakes now available — Lotus Biscuit, Fruits, Unicorn & Black Forest from BD 7.000.',
    badge: 'JUST LAUNCHED',
    ctaLabel: 'Shop Cakes',
    targetCategory: 'cakes_bakes',
    targetProductId: 'leg-prod-270',
    tone: 'red',
    imageKey: 'product-cakes-bakes',
    imageUrl: 'https://anosh-trading-bh.web.app/catalog/products/ghLdCKR8OmuJT4k3ULzaXi832nUXfsw2UdTPbrg0.webp',
    active: true,
    sortOrder: 6,
  },
  {
    id: 'launch-soft-drinks',
    group: 'whats_new',
    title: 'Pepsi & Coca-Cola Cases',
    subtitle: '30 chilled softdrink packs — Pepsi, 7Up, Mirinda, Coca-Cola, Sprite & Fanta delivered fast.',
    badge: 'NOW LIVE',
    ctaLabel: 'Shop Drinks',
    targetCategory: 'soft_drinks',
    tone: 'red',
    imageKey: 'banner-soda-fizz',
    active: true,
    sortOrder: 7,
  },
  {
    id: 'launch-sparkling-refresh',
    group: 'whats_new',
    title: 'Berain Sparkling & Freez',
    subtitle: 'Crisp sparkling water glass bottles & sparkling fruit drinks starting at BD 0.450.',
    badge: 'NEW ARRIVAL',
    ctaLabel: 'Shop Sparkling',
    targetCategory: 'sparkling_water',
    targetProductId: 'leg-prod-160',
    tone: 'blue',
    imageKey: 'product-water-sparkling',
    imageUrl: 'https://anosh-trading-bh.web.app/catalog/products/iyQD3lQJxHRW4Y9myW9BuKx3XaS2ou9gCMaTZ8TR.webp',
    active: true,
    sortOrder: 8,
  },
];

export const BannersView: React.FC = () => {
  const {
    categories,
    banners,
    language,
    t,
    globalQuery,
    upsertBanner,
    toggleBannerActive,
    deleteBanner,
    uploadImageAsset,
  } = useAdmin();

  const [editing, setEditing] = useState<AdminBanner | null>(null);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [seedingRecommended, setSeedingRecommended] = useState(false);
  const [groupFilter, setGroupFilter] = useState<
    'all' | 'curated_offer' | 'whats_new'
  >('all');

  const existingIds = new Set(banners.map((b) => b.id));
  const missingRecommended = RECOMMENDED_STORE_BANNERS.filter(
    (b) => !existingIds.has(b.id),
  );

  const handleLoadRecommended = () => {
    if (missingRecommended.length === 0 || seedingRecommended) return;
    setSeedingRecommended(true);
    try {
      for (const banner of missingRecommended) {
        upsertBanner(banner);
      }
    } finally {
      setSeedingRecommended(false);
    }
  };

  const q = globalQuery.trim().toLowerCase();
  const filtered = banners.filter((b) => {
    if (groupFilter !== 'all' && b.group !== groupFilter) return false;
    if (!q) return true;
    return `${b.title} ${b.subtitle} ${b.badge}`.toLowerCase().includes(q);
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.title.trim()) return;
    upsertBanner(editing);
    setEditing(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#0F172A] dark:text-white">
            {t('navBanners')}
          </h1>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
            Manage Curated Offers &amp; What&apos;s New Launch cards matching the mobile app
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {missingRecommended.length > 0 ? (
            <button
              type="button"
              disabled={seedingRecommended}
              onClick={handleLoadRecommended}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0E3B66] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#0A2C4D] disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {language === 'ar'
                  ? `إضافة بنرات العروض والجديد (${missingRecommended.length})`
                  : `Add Offer & Launch Banners (${missingRecommended.length})`}
              </span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() =>
              setEditing({
                id: `banner-${Date.now()}`,
                group: 'whats_new',
                title: '',
                subtitle: '',
                badge: 'NEW LAUNCH',
                ctaLabel: 'Explore',
                targetCategory: 'all',
                tone: 'red',
                imageKey: 'product-anosh-offer',
                active: true,
              })
            }
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#9E1B2A] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#7F1522]"
          >
            <Plus className="h-4 w-4" />
            <span>{t('addBanner')}</span>
          </button>
        </div>
      </div>

      {/* Group Tabs */}
      <div className="scrollbar-none flex w-full min-w-0 gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
        {(
          [
            { id: 'all', label: 'All Banners' },
            { id: 'curated_offer', label: t('curatedOffersLabel') },
            { id: 'whats_new', label: t('whatsNewLabel') },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setGroupFilter(tab.id)}
            className={`shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
              groupFilter === tab.id
                ? 'border-[#9E1B2A] bg-[#9E1B2A] text-white'
                : 'border-[#E2E8F0] bg-white text-[#475569] dark:border-[#273552] dark:bg-[#151E32] dark:text-[#CBD5E1]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Visual Banner Cards matching #9E1B2A and #0E3B66 mobile palette */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#CBD5E1] bg-white px-6 py-12 text-center dark:border-[#273552] dark:bg-[#151E32]">
          <Sparkles className="h-8 w-8 text-[#0284C7]" />
          <h2 className="font-display mt-3 text-base font-extrabold text-[#0F172A] dark:text-white">
            {language === 'ar' ? 'لا توجد بنرات حالياً' : 'No Banners Active Yet'}
          </h2>
          <p className="mt-1 max-w-md text-xs text-[#64748B] dark:text-[#94A3B8]">
            {language === 'ar'
              ? 'أضف ٤ بنرات للعروض و٤ بنرات للإطلاقات الجديدة مرتبطة بأقسام المتجر ومنتجاته الفعلية.'
              : 'Publish 4 Curated Offer banners and 4 New Launch banners linked directly to your live categories and products.'}
          </p>
          {missingRecommended.length > 0 ? (
            <button
              type="button"
              onClick={handleLoadRecommended}
              className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0E3B66] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#0A2C4D]"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {language === 'ar'
                  ? `إضافة ${missingRecommended.length} بنر الآن`
                  : `Publish ${missingRecommended.length} Offer & Launch Banners`}
              </span>
            </button>
          ) : null}
        </div>
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((banner) => {
          const isRed = banner.tone === 'red';
          return (
            <article
              key={banner.id}
              className={`relative min-w-0 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-xs transition sm:p-4 dark:border-[#273552] dark:bg-[#151E32] ${
                !banner.active ? 'opacity-65' : ''
              }`}
            >
              {/* Mobile Carousel Preview Strip */}
              <div
                className={`flex items-center justify-between gap-4 rounded-2xl p-4 text-white ${
                  isRed ? 'bg-[#9E1B2A]' : 'bg-[#0E3B66]'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide ${
                      isRed
                        ? 'bg-[#FFE4E6] text-[#3F0710]'
                        : 'bg-[#E0F2FE] text-[#075985]'
                    }`}
                  >
                    {banner.badge}
                  </span>
                  <h2 className="font-display line-clamp-1 text-base font-extrabold">
                    {banner.title}
                  </h2>
                  <p className="line-clamp-2 text-xs text-white/85">
                    {banner.subtitle}
                  </p>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-bold ${
                      isRed ? 'text-[#9E1B2A]' : 'text-[#0369A1]'
                    }`}
                  >
                    <span>{banner.ctaLabel}</span>
                    <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
                <img
                  src={getImageUrl(banner.imageKey, banner.imageUrl)}
                  alt={banner.title}
                  loading="lazy"
                  decoding="async"
                  className="h-20 w-20 shrink-0 rounded-xl border border-white/25 object-cover shadow-md sm:h-24 sm:w-24"
                />
              </div>

              {/* Meta & Controls */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-[#F1F5F9] px-2 py-1 font-semibold text-[#475569] dark:bg-[#1E2A45] dark:text-[#CBD5E1]">
                    {banner.group === 'curated_offer'
                      ? t('curatedOffersLabel')
                      : t('whatsNewLabel')}
                  </span>
                  <span className="text-[#64748B] dark:text-[#94A3B8]">
                    Target: <strong>{banner.targetCategory}</strong>
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleBannerActive(banner.id)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold transition ${
                      banner.active
                        ? 'bg-[#DCFCE7] text-[#166534] dark:bg-[#14532D] dark:text-[#BBF7D0]'
                        : 'bg-[#F1F5F9] text-[#64748B] dark:bg-[#1E2A45] dark:text-[#94A3B8]'
                    }`}
                  >
                    {banner.active ? (
                      <Eye className="h-3.5 w-3.5" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" />
                    )}
                    <span>{banner.active ? t('active') : t('paused')}</span>
                  </button>

                  <button
                    type="button"
                    aria-label={`Edit banner ${banner.title}`}
                    onClick={() => setEditing(banner)}
                    className="cursor-pointer rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#1E2A45]"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    aria-label={`Delete banner ${banner.title}`}
                    onClick={() => deleteBanner(banner.id)}
                    className="cursor-pointer rounded-lg p-1.5 text-[#64748B] hover:bg-[#FEE2E2] hover:text-[#DC2626] dark:hover:bg-[#7F1D1D]/40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Edit / Create Banner Modal */}
      {editing ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#0F172A]/50 backdrop-blur-xs"
            onClick={() => setEditing(null)}
            aria-hidden="true"
          />
          <form
            onSubmit={handleSave}
            className="relative z-10 max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xl sm:p-6 dark:border-[#273552] dark:bg-[#151E32]"
          >
            <div className="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3 dark:border-[#273552]">
              <h2 className="font-display text-lg font-extrabold text-[#0F172A] dark:text-white">
                Configure Banner
              </h2>
              <button
                type="button"
                aria-label="Close banner dialog"
                onClick={() => setEditing(null)}
                className="cursor-pointer rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#1E2A45]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block font-semibold">
                  Carousel Group
                  <select
                    value={editing.group}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        group: e.target.value as AdminBanner['group'],
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                  >
                    <option value="curated_offer">Curated Offers</option>
                    <option value="whats_new">What&apos;s New</option>
                  </select>
                </label>

                <label className="block font-semibold">
                  Card Color Theme
                  <select
                    value={editing.tone}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        tone: e.target.value as AdminBanner['tone'],
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                  >
                    <option value="red">Crimson Red (#9E1B2A)</option>
                    <option value="blue">Deep Ocean Blue (#0E3B66)</option>
                  </select>
                </label>
              </div>

              <label className="block font-semibold">
                Title
                <input
                  required
                  value={editing.title}
                  onChange={(e) =>
                    setEditing({ ...editing, title: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                />
              </label>

              <label className="block font-semibold">
                Subtitle
                <input
                  required
                  value={editing.subtitle}
                  onChange={(e) =>
                    setEditing({ ...editing, subtitle: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block font-semibold">
                  Badge Pill
                  <input
                    required
                    value={editing.badge}
                    onChange={(e) =>
                      setEditing({ ...editing, badge: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                  />
                </label>
                <label className="block font-semibold">
                  CTA Button Label
                  <input
                    required
                    value={editing.ctaLabel}
                    onChange={(e) =>
                      setEditing({ ...editing, ctaLabel: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block font-semibold">
                  Target Category
                  <select
                    value={editing.targetCategory}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        targetCategory: e.target.value as
                          | ProductCategory
                          | 'all',
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                  >
                    <option value="all">All Categories</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameEn}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block font-semibold">
                  Image Asset
                  <select
                    value={editing.imageKey}
                    onChange={(e) =>
                      setEditing({ ...editing, imageKey: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                  >
                    {BANNER_IMAGES.map((key) => (
                      <option key={key} value={key}>
                        {key}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block font-semibold">
                Upload Banner Image (Firebase Storage)
                <div className="mt-1 flex items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#BAE6FD] bg-[#E0F2FE]/60 px-3 py-2 text-xs font-bold text-[#0369A1] hover:bg-[#BAE6FD] dark:border-[#0369A1] dark:bg-[#0C4A6E]/50 dark:text-[#BAE6FD]">
                    <Upload className="h-3.5 w-3.5" />
                    <span>
                      {uploadingBanner ? 'Uploading...' : 'Upload Image'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingBanner}
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file || !editing) return;
                        setUploadingBanner(true);
                        try {
                          const url = await uploadImageAsset(
                            'banners',
                            editing.id,
                            file,
                          );
                          setEditing({ ...editing, imageUrl: url });
                        } finally {
                          setUploadingBanner(false);
                        }
                      }}
                    />
                  </label>
                  {editing.imageUrl ? (
                    <span className="truncate text-[11px] font-medium text-[#166534] dark:text-[#BBF7D0]">
                      Cloud image uploaded
                    </span>
                  ) : null}
                </div>
              </label>
            </div>

            <div className="mt-5 flex justify-end gap-2 border-t border-[#E2E8F0] pt-4 dark:border-[#273552]">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="cursor-pointer rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#475569] dark:border-[#273552] dark:text-[#CBD5E1]"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                className="cursor-pointer rounded-xl bg-[#9E1B2A] px-4 py-2 text-xs font-bold text-white hover:bg-[#7F1522]"
              >
                {t('saveChanges')}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
};
