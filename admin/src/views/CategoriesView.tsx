import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Droplets,
  Edit3,
  Eye,
  EyeOff,
  ImagePlus,
  Plus,
  Smartphone,
  Tags,
  Trash2,
  X,
} from 'lucide-react';
import { BrandModal, BrandModalInitial } from '../components/BrandModal';
import { useAdmin } from '../context/AdminContext';
import {
  formatBhd,
  getImageUrl,
  normalizeVolumeToken,
  WATER_BRAND_OPTIONS,
} from '../data/seed';
import { CategoryMeta, ProductCategory, WaterVolumeCategory } from '../types';

const IMAGE_CHOICES = [
  'product-water-20l',
  'product-water-sparkling',
  'product-water-1l',
  'product-water-alkaline',
  'product-soda-cola',
  'product-soda-citrus',
  'product-soda-berry',
  'product-soda-orange',
  'product-soda-mixer',
  'product-cakes-bakes',
  'product-tissue',
  'product-anosh-offer',
];

const ACCENT_CHOICES = [
  { hex: '#9E1B2A', label: 'Deep Crimson' },
  { hex: '#D62839', label: 'Anosh Red' },
  { hex: '#0284C7', label: 'Azure Blue' },
  { hex: '#0E3B66', label: 'Ocean Navy' },
  { hex: '#0369A1', label: 'Sky Cobalt' },
];

function slugifyCategory(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

const VOLUME_PRESETS = [
  { labelEn: '200ml', labelAr: '٢٠٠ مل', volumeMatch: '200ml' },
  { labelEn: '250ml', labelAr: '٢٥٠ مل', volumeMatch: '250ml' },
  { labelEn: '300ml', labelAr: '٣٠٠ مل', volumeMatch: '300ml' },
  { labelEn: '330ml', labelAr: '٣٣٠ مل', volumeMatch: '330ml' },
  { labelEn: '400ml', labelAr: '٤٠٠ مل', volumeMatch: '400ml' },
  { labelEn: '500ml', labelAr: '٥٠٠ مل', volumeMatch: '500ml' },
  { labelEn: '600ml', labelAr: '٦٠٠ مل', volumeMatch: '600ml' },
  { labelEn: '1 Litre', labelAr: '١ لتر', volumeMatch: '1l' },
  { labelEn: '1.5 Litre', labelAr: '١.٥ لتر', volumeMatch: '1.5l' },
  { labelEn: '5 Litre', labelAr: '٥ لتر', volumeMatch: '5l' },
  { labelEn: '18.9L / 5 Gal', labelAr: '١٨.٩ لتر', volumeMatch: '18.9l' },
  { labelEn: '20 Litre', labelAr: '٢٠ لتر', volumeMatch: '20l' },
] as const;

interface WaterVolumeDraft {
  isNew: boolean;
  id: string;
  labelEn: string;
  labelAr: string;
  volumeMatch: string;
  brandId: string;
  active: boolean;
  sortOrder: number;
}

interface CategoryDraft {
  isNew: boolean;
  id: string;
  nameEn: string;
  nameAr: string;
  imageKey: string;
  imageUrl?: string;
  accentHex: string;
  active: boolean;
  sortOrder: number;
}

export const CategoriesView: React.FC = () => {
  const {
    categories,
    brands,
    waterVolumeCategories,
    products,
    categoryStats,
    globalQuery,
    language,
    t,
    upsertCategory,
    uploadImageAsset,
    moveCategoryOrder,
    toggleCategoryActive,
    deleteCategory,
    moveBrandOrder,
    toggleBrandActive,
    deleteBrand,
    upsertWaterVolumeCategory,
    moveWaterVolumeOrder,
    toggleWaterVolumeActive,
    deleteWaterVolumeCategory,
    openCategoryProducts,
  } = useAdmin();

  const [draft, setDraft] = useState<CategoryDraft | null>(null);
  const [uploadingCatImg, setUploadingCatImg] = useState(false);
  const [slugEditedManually, setSlugEditedManually] = useState(false);
  const [brandModalDraft, setBrandModalDraft] =
    useState<BrandModalInitial | null>(null);
  const [brandCatFilter, setBrandCatFilter] = useState<'all' | ProductCategory>(
    'all',
  );
  const [volDraft, setVolDraft] = useState<WaterVolumeDraft | null>(null);
  const [volBrandFilter, setVolBrandFilter] = useState<string>('all');
  const q = globalQuery.trim().toLowerCase();

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const visibleBrands = useMemo(() => {
    return brands.filter((b) => {
      if (brandCatFilter !== 'all' && b.category !== brandCatFilter) return false;
      if (!q) return true;
      return `${b.enName} ${b.arName} ${b.subtitleEn} ${b.subtitleAr} ${b.category}`
        .toLowerCase()
        .includes(q);
    });
  }, [brandCatFilter, brands, q]);

  const productCountByBrandKey = useMemo(() => {
    const counts = new Map<string, number>();
    for (const product of products) {
      const seenInProduct = new Set<string>();
      for (const v of product.variations) {
        const key = `${product.category}::${v.brand.trim().toLowerCase()}`;
        if (!seenInProduct.has(key)) {
          seenInProduct.add(key);
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }
      }
    }
    return counts;
  }, [products]);

  const openNewBrandModal = () => {
    const defaultCategory: ProductCategory =
      brandCatFilter !== 'all' ? brandCatFilter : 'water';
    setBrandModalDraft({
      isNew: true,
      id: '',
      category: defaultCategory,
      enName: '',
      arName: '',
      subtitleEn: '',
      subtitleAr: '',
      accentColor: '#0284C7',
      imageUrl: undefined,
      active: true,
      sortOrder: brands.length + 1,
    });
  };

  const waterBrandChoices = useMemo(() => {
    const names = new Set<string>(
      brands.filter((b) => b.category === 'water').map((b) => b.id),
    );
    WATER_BRAND_OPTIONS.forEach((b) => names.add(b.id));
    products
      .filter((p) => p.category === 'water')
      .forEach((p) =>
        p.variations.forEach((v) => {
          if (v.brand.trim()) names.add(v.brand.trim());
        }),
      );
    return Array.from(names);
  }, [brands, products]);

  const visibleWaterVolumes = useMemo(() => {
    return waterVolumeCategories.filter((v) => {
      if (volBrandFilter === '__global__' && v.brandId) return false;
      if (
        volBrandFilter !== 'all' &&
        volBrandFilter !== '__global__' &&
        v.brandId &&
        v.brandId !== volBrandFilter
      ) {
        return false;
      }
      if (!q) return true;
      return `${v.labelEn} ${v.labelAr} ${v.volumeMatch} ${v.brandId ?? 'all brands'}`
        .toLowerCase()
        .includes(q);
    });
  }, [q, volBrandFilter, waterVolumeCategories]);

  const openNewWaterVolumeModal = () => {
    setVolDraft({
      isNew: true,
      id: `vol-${Date.now()}`,
      labelEn: '',
      labelAr: '',
      volumeMatch: '',
      brandId:
        volBrandFilter !== 'all' && volBrandFilter !== '__global__'
          ? volBrandFilter
          : '',
      active: true,
      sortOrder: waterVolumeCategories.length + 1,
    });
  };

  const handleSaveWaterVolume = (e: React.FormEvent) => {
    e.preventDefault();
    if (!volDraft || !volDraft.labelEn.trim()) return;
    const cleanEn = volDraft.labelEn.trim();
    const slug = slugifyCategory(cleanEn) || `size_${Date.now()}`;
    const item: WaterVolumeCategory = {
      id: volDraft.isNew ? `vol-${slug}` : volDraft.id,
      labelEn: cleanEn,
      labelAr: volDraft.labelAr.trim() || cleanEn,
      volumeMatch:
        normalizeVolumeToken(volDraft.volumeMatch || cleanEn) ||
        normalizeVolumeToken(cleanEn),
      brandId: volDraft.brandId.trim() || undefined,
      active: volDraft.active,
      sortOrder: volDraft.sortOrder,
    };
    upsertWaterVolumeCategory(item);
    setVolDraft(null);
  };

  const statsByCatId = useMemo(
    () => new Map(categoryStats.map((s) => [s.category, s])),
    [categoryStats],
  );

  const visibleCategories = useMemo(
    () =>
      categories.filter((cat) => {
        if (!q) return true;
        return `${cat.id} ${cat.nameEn} ${cat.nameAr}`
          .toLowerCase()
          .includes(q);
      }),
    [categories, q],
  );

  const activePreviewGrid = useMemo(
    () => categories.filter((c) => c.active).slice(0, 8),
    [categories],
  );

  const openNewModal = () => {
    setSlugEditedManually(false);
    setDraft({
      isNew: true,
      id: '',
      nameEn: '',
      nameAr: '',
      imageKey: 'product-water-20l',
      imageUrl: undefined,
      accentHex: '#9E1B2A',
      active: true,
      sortOrder: categories.length + 1,
    });
  };

  const openEditModal = (cat: CategoryMeta) => {
    setSlugEditedManually(true);
    setDraft({
      isNew: false,
      id: cat.id,
      nameEn: cat.nameEn,
      nameAr: cat.nameAr,
      imageKey: cat.imageKey,
      imageUrl: cat.imageUrl,
      accentHex: cat.accentHex,
      active: cat.active,
      sortOrder: cat.sortOrder,
    });
  };

  const handleSaveDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || !draft.nameEn.trim()) return;

    const finalId =
      draft.isNew && !slugEditedManually
        ? slugifyCategory(draft.nameEn) || `cat_${Date.now()}`
        : slugifyCategory(draft.id) || `cat_${Date.now()}`;

    if (
      draft.isNew &&
      categories.some((c) => c.id.toLowerCase() === finalId.toLowerCase())
    ) {
      upsertCategory({
        id: `${finalId}_${Date.now().toString().slice(-3)}`,
        nameEn: draft.nameEn.trim(),
        nameAr: draft.nameAr.trim() || draft.nameEn.trim(),
        imageKey: draft.imageKey,
        imageUrl: draft.imageUrl?.trim() || undefined,
        accentHex: draft.accentHex,
        active: draft.active,
        sortOrder: draft.sortOrder,
      });
    } else {
      upsertCategory({
        id: finalId,
        nameEn: draft.nameEn.trim(),
        nameAr: draft.nameAr.trim() || draft.nameEn.trim(),
        imageKey: draft.imageKey,
        imageUrl: draft.imageUrl?.trim() || undefined,
        accentHex: draft.accentHex,
        active: draft.active,
        sortOrder: draft.sortOrder,
      });
    }

    setDraft(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#0F172A] dark:text-white">
            {t('navCategoriesTitle')}
          </h1>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
            {t('categoriesSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openNewBrandModal}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0E3B66] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#0A2C4D]"
          >
            <ImagePlus className="h-4 w-4" />
            <span>{t('addBrand')}</span>
          </button>
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#9E1B2A] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#7F1522]"
          >
            <Plus className="h-4 w-4" />
            <span>{t('addCategory')}</span>
          </button>
        </div>
      </div>

      {/* Live 4x2 Mobile Storefront Preview Card */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-5 dark:border-[#273552] dark:bg-[#151E32]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFE4E6] text-[#9E1B2A] dark:bg-[#4A1822] dark:text-[#FF8FA3]">
              <Smartphone className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-sm font-bold text-[#0F172A] dark:text-white">
                Mobile Storefront Grid Preview (4 Columns × 2 Rows)
              </h2>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Top 8 active categories appear in this exact order on Home
              </p>
            </div>
          </div>
          <span className="tabular-nums rounded-full bg-[#E0F2FE] px-2.5 py-0.5 text-[11px] font-bold text-[#0369A1] dark:bg-[#0C4A6E] dark:text-[#BAE6FD]">
            {activePreviewGrid.length} / {categories.length}{' '}
            {language === 'ar' ? 'نشط' : 'active'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
          {activePreviewGrid.map((cat, idx) => {
            const stat = statsByCatId.get(cat.id);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => openEditModal(cat)}
                className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#FAFAFC] p-2 text-left transition hover:border-[#9E1B2A] hover:shadow-sm dark:border-[#273552] dark:bg-[#1E2A45]"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-[#EFF6FF]">
                  <img
                    src={getImageUrl(cat.imageKey, cat.imageUrl)}
                    alt={cat.nameEn}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition duration-200 group-hover:scale-105"
                  />
                  <span className="tabular-nums absolute top-1 left-1 rounded-full bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-[#0F172A]">
                    #{idx + 1}
                  </span>
                  <span className="tabular-nums absolute top-1 right-1 rounded-full bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-[#9E1B2A]">
                    {stat?.productCount ?? 0}
                  </span>
                </div>
                <p className="mt-1.5 truncate text-xs font-bold text-[#0F172A] dark:text-white">
                  {language === 'ar' ? cat.nameAr : cat.nameEn}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Categories Table / Mobile Cards */}
      <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xs dark:border-[#273552] dark:bg-[#151E32]">
        <div className="space-y-3 p-3.5 md:hidden">
          {visibleCategories.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#64748B]">
              {t('noResults')}
            </p>
          ) : (
            visibleCategories.map((cat, idx) => {
              const stat = statsByCatId.get(cat.id);
              const productCount = stat?.productCount ?? 0;
              const skuCount = stat?.skuCount ?? 0;
              const totalStock = stat?.totalStock ?? 0;
              const revenueBhd = stat?.revenueBhd ?? 0;

              return (
                <article
                  key={cat.id}
                  className={`space-y-3 rounded-xl border border-[#E2E8F0] bg-[#FAFAFC] p-3.5 text-xs dark:border-[#273552] dark:bg-[#1E2A45] ${
                    !cat.active ? 'opacity-65' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <img
                        src={getImageUrl(cat.imageKey, cat.imageUrl)}
                        alt={cat.nameEn}
                        loading="lazy"
                        decoding="async"
                        className="h-11 w-11 shrink-0 rounded-lg border border-[#E2E8F0] object-cover dark:border-[#273552]"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: cat.accentHex }}
                          />
                          <span className="truncate font-bold text-[#0F172A] dark:text-white">
                            {cat.nameEn}
                          </span>
                        </div>
                        <p className="truncate text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                          {cat.nameAr}
                        </p>
                        <code className="mt-1 inline-block rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#334155] dark:bg-[#151E32] dark:text-[#CBD5E1]">
                          {cat.id}
                        </code>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <span className="tabular-nums mr-1 text-[11px] font-bold text-[#64748B] dark:text-[#94A3B8]">
                        #{cat.sortOrder}
                      </span>
                      <button
                        type="button"
                        disabled={idx === 0}
                        aria-label={`Move ${cat.nameEn} up`}
                        onClick={() => moveCategoryOrder(cat.id, 'up')}
                        className="cursor-pointer rounded-md p-1.5 text-[#64748B] hover:bg-[#E2E8F0] disabled:opacity-30 dark:hover:bg-[#253352]"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === visibleCategories.length - 1}
                        aria-label={`Move ${cat.nameEn} down`}
                        onClick={() => moveCategoryOrder(cat.id, 'down')}
                        className="cursor-pointer rounded-md p-1.5 text-[#64748B] hover:bg-[#E2E8F0] disabled:opacity-30 dark:hover:bg-[#253352]"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-lg border border-[#E2E8F0] bg-white p-2.5 text-[11px] dark:border-[#273552] dark:bg-[#151E32]">
                    <div>
                      <span className="text-[#64748B] dark:text-[#94A3B8]">
                        Products
                      </span>
                      <button
                        type="button"
                        onClick={() => openCategoryProducts(cat.id)}
                        className="tabular-nums block cursor-pointer font-bold text-[#0284C7] hover:underline"
                      >
                        {productCount} ({skuCount})
                      </button>
                    </div>
                    <div>
                      <span className="text-[#64748B] dark:text-[#94A3B8]">
                        Stock
                      </span>
                      <p className="tabular-nums font-bold text-[#0F172A] dark:text-white">
                        {totalStock}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-[#64748B] dark:text-[#94A3B8]">
                        Revenue
                      </span>
                      <p className="tabular-nums font-bold text-[#9E1B2A] dark:text-[#FF8FA3]">
                        {formatBhd(revenueBhd)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleCategoryActive(cat.id)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                        cat.active
                          ? 'bg-[#DCFCE7] text-[#166534] dark:bg-[#14532D] dark:text-[#BBF7D0]'
                          : 'bg-white text-[#64748B] dark:bg-[#151E32] dark:text-[#94A3B8]'
                      }`}
                    >
                      {cat.active ? (
                        <Eye className="h-3.5 w-3.5" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5" />
                      )}
                      <span>{cat.active ? t('active') : t('paused')}</span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Edit category ${cat.nameEn}`}
                        onClick={() => openEditModal(cat)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 font-semibold text-[#475569] dark:border-[#273552] dark:bg-[#151E32] dark:text-[#CBD5E1]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete category ${cat.nameEn}`}
                        onClick={() => deleteCategory(cat.id)}
                        className="cursor-pointer rounded-lg border border-[#E2E8F0] bg-white p-1.5 text-[#64748B] hover:border-[#FCA5A5] hover:bg-[#FEE2E2] hover:text-[#DC2626] dark:border-[#273552] dark:bg-[#151E32]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-[#94A3B8]">
              <tr>
                <th className="px-4 py-3 font-semibold">Order</th>
                <th className="px-4 py-3 font-semibold">Category (EN / AR)</th>
                <th className="px-4 py-3 font-semibold">Catalog Slug</th>
                <th className="px-4 py-3 font-semibold">Products / SKUs</th>
                <th className="px-4 py-3 font-semibold">Total Stock</th>
                <th className="px-4 py-3 font-semibold">Category Revenue</th>
                <th className="px-4 py-3 font-semibold">Visibility</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#273552]">
              {visibleCategories.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-10 text-center text-sm text-[#64748B]"
                  >
                    {t('noResults')}
                  </td>
                </tr>
              ) : (
                visibleCategories.map((cat, idx) => {
                  const stat = statsByCatId.get(cat.id);
                  const productCount = stat?.productCount ?? 0;
                  const skuCount = stat?.skuCount ?? 0;
                  const totalStock = stat?.totalStock ?? 0;
                  const revenueBhd = stat?.revenueBhd ?? 0;

                  return (
                    <tr
                      key={cat.id}
                      className={`transition hover:bg-[#FAFAFC] dark:hover:bg-[#1E2A45]/60 ${
                        !cat.active ? 'opacity-65' : ''
                      }`}
                    >
                      <td className="px-4 py-3">
                        <div className="inline-flex items-center gap-1">
                          <span className="tabular-nums w-5 font-bold text-[#64748B] dark:text-[#94A3B8]">
                            {cat.sortOrder}
                          </span>
                          <button
                            type="button"
                            disabled={idx === 0}
                            aria-label={`Move ${cat.nameEn} up`}
                            onClick={() => moveCategoryOrder(cat.id, 'up')}
                            className="cursor-pointer rounded-md p-1 text-[#64748B] hover:bg-[#E2E8F0] disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-[#253352]"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === visibleCategories.length - 1}
                            aria-label={`Move ${cat.nameEn} down`}
                            onClick={() => moveCategoryOrder(cat.id, 'down')}
                            className="cursor-pointer rounded-md p-1 text-[#64748B] hover:bg-[#E2E8F0] disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-[#253352]"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={getImageUrl(cat.imageKey, cat.imageUrl)}
                            alt={cat.nameEn}
                            loading="lazy"
                            decoding="async"
                            className="h-10 w-10 rounded-lg border border-[#E2E8F0] object-cover dark:border-[#273552]"
                          />
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span
                                className="h-2.5 w-2.5 rounded-full"
                                style={{ backgroundColor: cat.accentHex }}
                              />
                              <span className="font-bold text-[#0F172A] dark:text-white">
                                {cat.nameEn}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                              {cat.nameAr}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <code className="rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-semibold text-[#334155] dark:bg-[#1E2A45] dark:text-[#CBD5E1]">
                          {cat.id}
                        </code>
                      </td>

                      <td className="tabular-nums px-4 py-3">
                        <button
                          type="button"
                          onClick={() => openCategoryProducts(cat.id)}
                          className="inline-flex cursor-pointer items-center gap-1 font-bold text-[#0284C7] hover:underline"
                        >
                          <span>
                            {productCount} items ({skuCount} SKUs)
                          </span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </td>

                      <td className="tabular-nums px-4 py-3 font-semibold text-[#0F172A] dark:text-white">
                        {totalStock} {t('unitsLeft')}
                      </td>

                      <td className="tabular-nums px-4 py-3 font-bold text-[#9E1B2A] dark:text-[#FF8FA3]">
                        {formatBhd(revenueBhd)}
                      </td>

                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleCategoryActive(cat.id)}
                          className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                            cat.active
                              ? 'bg-[#DCFCE7] text-[#166534] dark:bg-[#14532D] dark:text-[#BBF7D0]'
                              : 'bg-[#F1F5F9] text-[#64748B] dark:bg-[#1E2A45] dark:text-[#94A3B8]'
                          }`}
                        >
                          {cat.active ? (
                            <Eye className="h-3 w-3" />
                          ) : (
                            <EyeOff className="h-3 w-3" />
                          )}
                          <span>{cat.active ? t('active') : t('paused')}</span>
                        </button>
                      </td>

                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Edit category ${cat.nameEn}`}
                            onClick={() => openEditModal(cat)}
                            className="cursor-pointer rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:hover:bg-[#1E2A45] dark:hover:text-white"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>

                          <button
                            type="button"
                            aria-label={`Delete category ${cat.nameEn}`}
                            onClick={() => deleteCategory(cat.id)}
                            title={
                              productCount > 0
                                ? `Reassign ${productCount} product(s) before deleting`
                                : 'Delete empty category'
                            }
                            className={`cursor-pointer rounded-lg p-1.5 transition ${
                              productCount > 0
                                ? 'text-[#CBD5E1] hover:bg-[#FEF2F2] hover:text-[#991B1B] dark:text-[#475569]'
                                : 'text-[#64748B] hover:bg-[#FEE2E2] hover:text-[#DC2626]'
                            }`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Store Brands & Photos (`Categories -> Water / Softdrinks -> Brands Grid`) */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-5 dark:border-[#273552] dark:bg-[#151E32]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFE4E6] text-[#9E1B2A] dark:bg-[#4A1822] dark:text-[#FF8FA3]">
              <Tags className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold text-[#0F172A] dark:text-white">
                {t('brandsSectionTitle')}
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                {t('brandsSectionSub')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter store brands by category"
              value={brandCatFilter}
              onChange={(e) =>
                setBrandCatFilter(e.target.value as 'all' | ProductCategory)
              }
              className="h-9 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#0F172A] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white"
            >
              <option value="all">
                {t('allCategories')} ({brands.length})
              </option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {language === 'ar' ? cat.nameAr : cat.nameEn}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={openNewBrandModal}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#0E3B66] px-3.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#0A2C4D]"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span>{t('addBrand')}</span>
            </button>
          </div>
        </div>

        {visibleBrands.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#CBD5E1] py-10 text-center text-xs text-[#64748B] dark:border-[#334155] dark:text-[#94A3B8]">
            <p>{t('noResults')}</p>
            <button
              type="button"
              onClick={openNewBrandModal}
              className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#9E1B2A] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#7F1522]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t('addBrand')}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleBrands.map((brand) => {
              const catMeta = categoryMap.get(brand.category);
              const catLabel = catMeta
                ? language === 'ar'
                  ? catMeta.nameAr
                  : catMeta.nameEn
                : brand.category;
              const sameCategoryList = brands.filter(
                (b) => b.category === brand.category,
              );
              const posInCategory = sameCategoryList.findIndex(
                (b) => b.id === brand.id,
              );
              const linkedCount =
                productCountByBrandKey.get(
                  `${brand.category}::${brand.id.trim().toLowerCase()}`,
                ) ?? 0;

              return (
                <article
                  key={brand.id}
                  className={`flex flex-col justify-between overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#FAFAFC] p-3 text-xs transition hover:border-[#CBD5E1] dark:border-[#273552] dark:bg-[#1E2A45] ${
                    !brand.active ? 'opacity-60' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-start gap-3">
                      <div className="flex h-16 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E2E8F0] bg-white p-1.5 dark:border-[#334155]">
                        {brand.imageUrl ? (
                          <img
                            src={getImageUrl('', brand.imageUrl)}
                            alt={brand.enName}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <span
                            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-xs font-extrabold text-white"
                            style={{ backgroundColor: brand.accentColor }}
                          >
                            {brand.enName.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className="inline-flex max-w-[110px] truncate rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                            style={{
                              backgroundColor: catMeta?.accentHex ?? brand.accentColor,
                            }}
                          >
                            {catLabel}
                          </span>
                          <span className="tabular-nums text-[10px] font-bold text-[#64748B] dark:text-[#94A3B8]">
                            #{posInCategory + 1}
                          </span>
                        </div>

                        <p className="mt-1 truncate text-sm font-extrabold text-[#0F172A] dark:text-white">
                          {brand.enName}
                        </p>
                        <p className="truncate text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                          {brand.arName}
                        </p>
                        <p className="mt-1 truncate text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                          {language === 'ar' ? brand.subtitleAr : brand.subtitleEn}
                        </p>
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#E2E8F0] pt-2 text-[10px] dark:border-[#273552]">
                      <span
                        className={`rounded-full px-2 py-0.5 font-bold ${
                          brand.imageUrl
                            ? 'bg-[#DCFCE7] text-[#166534] dark:bg-[#14532D] dark:text-[#BBF7D0]'
                            : 'bg-[#F1F5F9] text-[#475569] dark:bg-[#151E32] dark:text-[#CBD5E1]'
                        }`}
                      >
                        {brand.imageUrl ? 'Photo Uploaded' : 'Built-in Emblem'}
                      </span>
                      <button
                        type="button"
                        onClick={() => openCategoryProducts(brand.category)}
                        className="tabular-nums cursor-pointer font-bold text-[#0284C7] hover:underline"
                      >
                        {linkedCount} {linkedCount === 1 ? 'product' : 'products'}
                      </button>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-1 pt-1">
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        disabled={posInCategory <= 0}
                        aria-label={`Move ${brand.enName} up`}
                        onClick={() => moveBrandOrder(brand.id, 'up')}
                        className="cursor-pointer rounded-md p-1 text-[#64748B] hover:bg-white hover:text-[#0F172A] disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-[#151E32]"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={posInCategory >= sameCategoryList.length - 1}
                        aria-label={`Move ${brand.enName} down`}
                        onClick={() => moveBrandOrder(brand.id, 'down')}
                        className="cursor-pointer rounded-md p-1 text-[#64748B] hover:bg-white hover:text-[#0F172A] disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-[#151E32]"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Toggle visibility for ${brand.enName}`}
                        onClick={() => toggleBrandActive(brand.id)}
                        className="cursor-pointer rounded-md p-1.5 text-[#64748B] hover:bg-white hover:text-[#0284C7] dark:hover:bg-[#151E32]"
                      >
                        {brand.active ? (
                          <Eye className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        aria-label={`Edit brand ${brand.enName}`}
                        onClick={() =>
                          setBrandModalDraft({
                            isNew: false,
                            id: brand.id,
                            category: brand.category,
                            enName: brand.enName,
                            arName: brand.arName,
                            subtitleEn: brand.subtitleEn,
                            subtitleAr: brand.subtitleAr,
                            accentColor: brand.accentColor,
                            imageUrl: brand.imageUrl,
                            active: brand.active,
                            sortOrder: brand.sortOrder,
                          })
                        }
                        className="cursor-pointer rounded-md p-1.5 text-[#64748B] hover:bg-white hover:text-[#0F172A] dark:hover:bg-[#151E32]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete brand ${brand.enName}`}
                        title={
                          linkedCount > 0
                            ? `${linkedCount} product(s) use this brand`
                            : 'Delete brand'
                        }
                        onClick={() => deleteBrand(brand.id)}
                        className="cursor-pointer rounded-md p-1.5 text-[#64748B] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Water Brand Bottle Size Categories (`Categories -> Water -> Brand -> 300ml, 400ml, 1 Litre...`) */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-5 dark:border-[#273552] dark:bg-[#151E32]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#0284C7] dark:bg-[#0C4A6E] dark:text-[#38BDF8]">
              <Droplets className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold text-[#0F172A] dark:text-white">
                {language === 'ar'
                  ? 'فئات أحجام عبوات المياه (حسب الماركة)'
                  : 'Water Brand Volume Categories (300ml, 400ml, 1 Litre...)'}
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                Shown inside mobile navigation: Categories &rarr; Water &rarr;
                Brand &rarr; Bottle Size
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter water size categories by brand"
              value={volBrandFilter}
              onChange={(e) => setVolBrandFilter(e.target.value)}
              className="h-9 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#0F172A] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white"
            >
              <option value="all">All Size Rules</option>
              <option value="__global__">Global (All Water Brands)</option>
              {waterBrandChoices.map((b) => (
                <option key={b} value={b}>
                  Brand: {b}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={openNewWaterVolumeModal}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#0E3B66] px-3.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#0A2C4D]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Water Size</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visibleWaterVolumes.map((vol, idx) => (
            <div
              key={vol.id}
              className={`flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#FAFAFC] p-3 text-xs dark:border-[#273552] dark:bg-[#1E2A45] ${
                !vol.active ? 'opacity-60' : ''
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="tabular-nums rounded-md bg-[#E0F2FE] px-1.5 py-0.5 text-[10px] font-bold text-[#0369A1] dark:bg-[#0C4A6E] dark:text-[#BAE6FD]">
                    #{idx + 1}
                  </span>
                  <span className="truncate font-bold text-[#0F172A] dark:text-white">
                    {language === 'ar' ? vol.labelAr : vol.labelEn}
                  </span>
                </div>
                <p className="mt-1 truncate text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                  Match: <code>{vol.volumeMatch}</code> &bull;{' '}
                  {vol.brandId ? vol.brandId : 'All Water Brands'}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  aria-label={`Move ${vol.labelEn} up`}
                  onClick={() => moveWaterVolumeOrder(vol.id, 'up')}
                  className="cursor-pointer rounded-md p-1 text-[#64748B] hover:bg-white hover:text-[#0F172A] dark:hover:bg-[#151E32]"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Move ${vol.labelEn} down`}
                  onClick={() => moveWaterVolumeOrder(vol.id, 'down')}
                  className="cursor-pointer rounded-md p-1 text-[#64748B] hover:bg-white hover:text-[#0F172A] dark:hover:bg-[#151E32]"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Toggle ${vol.labelEn}`}
                  onClick={() => toggleWaterVolumeActive(vol.id)}
                  className="cursor-pointer rounded-md p-1 text-[#64748B] hover:bg-white hover:text-[#0284C7] dark:hover:bg-[#151E32]"
                >
                  {vol.active ? (
                    <Eye className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  aria-label={`Edit ${vol.labelEn}`}
                  onClick={() =>
                    setVolDraft({
                      isNew: false,
                      id: vol.id,
                      labelEn: vol.labelEn,
                      labelAr: vol.labelAr,
                      volumeMatch: vol.volumeMatch,
                      brandId: vol.brandId ?? '',
                      active: vol.active,
                      sortOrder: vol.sortOrder,
                    })
                  }
                  className="cursor-pointer rounded-md p-1 text-[#64748B] hover:bg-white hover:text-[#0F172A] dark:hover:bg-[#151E32]"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${vol.labelEn}`}
                  onClick={() => deleteWaterVolumeCategory(vol.id)}
                  className="cursor-pointer rounded-md p-1 text-[#64748B] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Add / Edit Water Volume Size Modal */}
      {volDraft ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#0F172A]/50 backdrop-blur-xs"
            onClick={() => setVolDraft(null)}
            aria-hidden="true"
          />
          <form
            onSubmit={handleSaveWaterVolume}
            className="relative z-10 max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xl dark:border-[#273552] dark:bg-[#151E32]"
          >
            <div className="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3 dark:border-[#273552]">
              <h2 className="font-display text-base font-extrabold text-[#0F172A] dark:text-white">
                {volDraft.isNew
                  ? 'Add Water Volume Category'
                  : `Edit "${volDraft.labelEn}"`}
              </h2>
              <button
                type="button"
                aria-label="Close volume dialog"
                onClick={() => setVolDraft(null)}
                className="cursor-pointer rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#1E2A45]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <span className="block font-semibold text-[#64748B] dark:text-[#94A3B8]">
                  Quick Size Presets
                </span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {VOLUME_PRESETS.map((preset) => (
                    <button
                      key={preset.labelEn}
                      type="button"
                      onClick={() =>
                        setVolDraft({
                          ...volDraft,
                          labelEn: preset.labelEn,
                          labelAr: preset.labelAr,
                          volumeMatch: preset.volumeMatch,
                        })
                      }
                      className="cursor-pointer rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] hover:border-[#0284C7] hover:bg-[#EFF6FF] dark:border-[#273552] dark:bg-[#1E2A45] dark:text-white"
                    >
                      {preset.labelEn}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block font-semibold">
                Volume Label (English)
                <input
                  required
                  value={volDraft.labelEn}
                  onChange={(e) => {
                    const val = e.target.value;
                    setVolDraft({
                      ...volDraft,
                      labelEn: val,
                      volumeMatch: normalizeVolumeToken(val),
                    });
                  }}
                  placeholder="e.g. 300ml, 400ml, 1 Litre"
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                />
              </label>

              <label className="block font-semibold">
                Arabic Label
                <input
                  value={volDraft.labelAr}
                  onChange={(e) =>
                    setVolDraft({ ...volDraft, labelAr: e.target.value })
                  }
                  placeholder="مثال: ٣٠٠ مل أو ١ لتر"
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block font-semibold">
                  Water Brand Scope
                  <select
                    value={volDraft.brandId}
                    onChange={(e) =>
                      setVolDraft({ ...volDraft, brandId: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                  >
                    <option value="">All Water Brands</option>
                    {waterBrandChoices.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block font-semibold">
                  Volume Match Key
                  <input
                    value={volDraft.volumeMatch}
                    onChange={(e) =>
                      setVolDraft({ ...volDraft, volumeMatch: e.target.value })
                    }
                    placeholder="e.g. 300ml, 1l"
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                  />
                </label>
              </div>

              <label className="flex cursor-pointer items-center gap-2 pt-1 font-semibold">
                <input
                  type="checkbox"
                  checked={volDraft.active}
                  onChange={(e) =>
                    setVolDraft({ ...volDraft, active: e.target.checked })
                  }
                  className="h-4 w-4 rounded accent-[#0E3B66]"
                />
                <span>Visible inside Water Brand navigation</span>
              </label>
            </div>

            <div className="mt-5 flex justify-end gap-2 border-t border-[#E2E8F0] pt-4 dark:border-[#273552]">
              <button
                type="button"
                onClick={() => setVolDraft(null)}
                className="cursor-pointer rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#475569] dark:border-[#273552] dark:text-[#CBD5E1]"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                className="cursor-pointer rounded-xl bg-[#0E3B66] px-4 py-2 text-xs font-bold text-white hover:bg-[#0A2C4D]"
              >
                {t('saveChanges')}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Add / Edit Category Modal */}
      {draft ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#0F172A]/50 backdrop-blur-xs"
            onClick={() => setDraft(null)}
            aria-hidden="true"
          />
          <form
            onSubmit={handleSaveDraft}
            className="relative z-10 max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xl sm:p-6 dark:border-[#273552] dark:bg-[#151E32]"
          >
            <div className="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3 dark:border-[#273552]">
              <h2 className="font-display text-lg font-extrabold text-[#0F172A] dark:text-white">
                {draft.isNew ? t('addCategory') : `Edit "${draft.nameEn}"`}
              </h2>
              <button
                type="button"
                aria-label="Close category dialog"
                onClick={() => setDraft(null)}
                className="cursor-pointer rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#1E2A45]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#FAFAFC] p-3 dark:border-[#273552] dark:bg-[#1E2A45]">
                <img
                  src={getImageUrl(draft.imageKey, draft.imageUrl)}
                  alt="Category preview"
                  className="h-14 w-14 rounded-xl object-cover shadow-xs"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#0F172A] dark:text-white">
                    {draft.nameEn || 'Category Preview'}
                  </p>
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    {draft.nameAr || 'المعاينة بالعربية'}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-[10px] font-bold text-[#0E3B66] hover:bg-[#EFF6FF] dark:border-[#273552] dark:bg-[#151E32] dark:text-[#38BDF8]">
                      <ImagePlus className="h-3 w-3" />
                      <span>{uploadingCatImg ? 'Uploading...' : 'Upload Photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingCatImg}
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file || !draft) return;
                          setUploadingCatImg(true);
                          try {
                            const slug = slugifyCategory(draft.id || draft.nameEn) || `cat_${Date.now()}`;
                            const url = await uploadImageAsset('catalog', `cat-${slug}`, file);
                            setDraft((prev) => (prev ? { ...prev, imageUrl: url } : null));
                          } finally {
                            setUploadingCatImg(false);
                            e.target.value = '';
                          }
                        }}
                      />
                    </label>
                    {draft.imageUrl ? (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => (prev ? { ...prev, imageUrl: undefined } : null))
                        }
                        className="cursor-pointer rounded-lg border border-[#FCA5A5] px-2 py-1 text-[10px] font-semibold text-[#B91C1C]"
                      >
                        Clear Photo
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>

              <label className="block font-semibold">
                English Name
                <input
                  required
                  value={draft.nameEn}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    setDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            nameEn: nextName,
                            id:
                              prev.isNew && !slugEditedManually
                                ? slugifyCategory(nextName)
                                : prev.id,
                          }
                        : null,
                    );
                  }}
                  placeholder="e.g. Organic Honey"
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                />
              </label>

              <label className="block font-semibold">
                Arabic Name
                <input
                  required
                  value={draft.nameAr}
                  onChange={(e) =>
                    setDraft({ ...draft, nameAr: e.target.value })
                  }
                  placeholder="مثال: عسل طبيعي"
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block font-semibold">
                  Category Slug ID
                  <input
                    required
                    disabled={!draft.isNew}
                    value={draft.id}
                    onChange={(e) => {
                      setSlugEditedManually(true);
                      setDraft({ ...draft, id: e.target.value });
                    }}
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm disabled:opacity-60 dark:border-[#273552] dark:bg-[#1E2A45]"
                  />
                </label>

                <label className="block font-semibold">
                  Thumbnail Asset
                  <select
                    value={draft.imageKey}
                    onChange={(e) =>
                      setDraft({ ...draft, imageKey: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                  >
                    {IMAGE_CHOICES.map((key) => (
                      <option key={key} value={key}>
                        {key}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div>
                <span className="block font-semibold">Accent Color</span>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {ACCENT_CHOICES.map((accent) => {
                    const selected = draft.accentHex === accent.hex;
                    return (
                      <button
                        key={accent.hex}
                        type="button"
                        onClick={() =>
                          setDraft({ ...draft, accentHex: accent.hex })
                        }
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                          selected
                            ? 'border-[#0F172A] bg-[#F1F5F9] dark:border-white dark:bg-[#1E2A45]'
                            : 'border-[#E2E8F0] dark:border-[#273552]'
                        }`}
                      >
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: accent.hex }}
                        />
                        <span>{accent.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 pt-1 font-semibold">
                <input
                  type="checkbox"
                  checked={draft.active}
                  onChange={(e) =>
                    setDraft({ ...draft, active: e.target.checked })
                  }
                  className="h-4 w-4 rounded accent-[#9E1B2A]"
                />
                <span>Visible on storefront &amp; mobile category grid</span>
              </label>
            </div>

            <div className="mt-5 flex justify-end gap-2 border-t border-[#E2E8F0] pt-4 dark:border-[#273552]">
              <button
                type="button"
                onClick={() => setDraft(null)}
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

      <BrandModal
        initialDraft={brandModalDraft}
        onClose={() => setBrandModalDraft(null)}
      />
    </div>
  );
};
