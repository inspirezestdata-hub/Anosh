import React, { useEffect, useMemo, useState } from 'react';
import { Edit3, ImagePlus, Minus, Plus, Trash2, Upload, X } from 'lucide-react';
import { BrandModal, BrandModalInitial } from '../components/BrandModal';
import { StockStatusBadge } from '../components/StatusBadge';
import { useAdmin } from '../context/AdminContext';
import {
  BrandOption,
  CATEGORY_BRAND_OPTIONS,
  CATEGORY_PRODUCT_DEFAULTS,
  formatBhd,
  getImageUrl,
} from '../data/seed';
import {
  Product,
  ProductCategory,
  ProductVariation,
  StoreBrandMeta,
} from '../types';

const IMAGE_KEY_OPTIONS = [
  'product-water-20l',
  'product-water-1l',
  'product-water-spring',
  'product-water-alkaline',
  'product-water-sparkling',
  'product-soda-cola',
  'product-soda-citrus',
  'product-soda-berry',
  'product-soda-orange',
  'product-soda-mixer',
  'product-cakes-bakes',
  'product-tissue',
  'product-anosh-offer',
];

interface ProductFormDraft {
  id: string;
  name: string;
  tagline: string;
  category: ProductCategory;
  subCategory: string;
  description: string;
  imageKey: string;
  imageUrl?: string;
  badgeText: string;
  brand: string;
  volume: string;
  sizeLabel: string;
  price: string;
  originalPrice: string;
  stock: string;
  sku: string;
  existingVariations: ProductVariation[];
}

function buildCategoryBrandOptions(
  category: ProductCategory,
  products: Product[],
  storeBrands: StoreBrandMeta[],
): BrandOption[] {
  const managed = storeBrands.filter((b) => b.category === category);
  const options: BrandOption[] = [];
  const seen = new Set<string>();

  for (const b of managed) {
    seen.add(b.id.trim().toLowerCase());
    seen.add(b.enName.trim().toLowerCase());
    if (!b.active) continue;
    options.push({
      id: b.id,
      nameEn: b.enName,
      nameAr: b.arName,
      isShowcase: true,
      imageUrl: b.imageUrl,
    });
  }

  const basePresets = CATEGORY_BRAND_OPTIONS[category] ?? [];
  for (const preset of basePresets) {
    if (!preset.isShowcase && !seen.has(preset.id.toLowerCase())) {
      seen.add(preset.id.toLowerCase());
      options.push(preset);
    }
  }

  for (const product of products) {
    if (product.category !== category) continue;
    for (const v of product.variations) {
      const trimmed = v.brand.trim();
      if (trimmed && !seen.has(trimmed.toLowerCase())) {
        seen.add(trimmed.toLowerCase());
        options.push({
          id: trimmed,
          nameEn: trimmed,
          nameAr: trimmed,
          isShowcase: false,
        });
      }
    }
  }
  return options;
}

function draftFromProduct(
  product?: Product,
  preferredCategory: ProductCategory = 'water',
): ProductFormDraft {
  if (!product) {
    const defaults =
      CATEGORY_PRODUCT_DEFAULTS[preferredCategory] ??
      CATEGORY_PRODUCT_DEFAULTS.water;
    return {
      id: `prod-${Date.now()}`,
      name: '',
      tagline: '',
      category: preferredCategory,
      subCategory: defaults.subCategory,
      description: '',
      imageKey: defaults.defaultImageKey,
      imageUrl: undefined,
      badgeText: 'NEW',
      brand: defaults.defaultBrand,
      volume: preferredCategory === 'soft_drinks' ? '330ml' : '1L',
      sizeLabel:
        preferredCategory === 'soft_drinks' ? 'Can 6-Pack' : 'Pack of 6',
      price: '12.00',
      originalPrice: '',
      stock: '24',
      sku: `AN-${Math.floor(1000 + Math.random() * 9000)}`,
      existingVariations: [],
    };
  }
  const first = product.variations[0];
  return {
    id: product.id,
    name: product.name,
    tagline: product.tagline,
    category: product.category,
    subCategory: product.subCategory,
    description: product.description,
    imageKey: product.imageKey,
    imageUrl: product.imageUrl,
    badgeText: product.badgeText ?? '',
    brand: first?.brand ?? 'Anosh',
    volume: first?.volume ?? '1L',
    sizeLabel: first?.sizeLabel ?? 'Standard Pack',
    price: String(first?.price ?? 10),
    originalPrice: first?.originalPrice ? String(first.originalPrice) : '',
    stock: String(first?.stock ?? 10),
    sku: first?.sku ?? 'AN-SKU-1',
    existingVariations: product.variations,
  };
}

export const ProductsView: React.FC = () => {
  const {
    categories,
    brands,
    waterVolumeCategories,
    products,
    productCategoryFilter: selectedCat,
    setProductCategoryFilter: setSelectedCat,
    language,
    t,
    globalQuery,
    updateVariationStock,
    restockVariation,
    upsertProduct,
    deleteProduct,
    uploadImageAsset,
  } = useAdmin();

  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [brandFilter, setBrandFilter] = useState<string>('all');
  const [editingDraft, setEditingDraft] = useState<ProductFormDraft | null>(
    null,
  );
  const [isNewMode, setIsNewMode] = useState(false);
  const [customBrandMode, setCustomBrandMode] = useState(false);
  const [imageManuallyPicked, setImageManuallyPicked] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [brandModalDraft, setBrandModalDraft] =
    useState<BrandModalInitial | null>(null);

  useEffect(() => {
    setBrandFilter('all');
  }, [selectedCat]);

  const filterBrandOptions = useMemo(() => {
    if (selectedCat === 'all') return [];
    return buildCategoryBrandOptions(selectedCat, products, brands);
  }, [brands, products, selectedCat]);

  const draftBrandOptions = useMemo(() => {
    if (!editingDraft) return [];
    return buildCategoryBrandOptions(editingDraft.category, products, brands);
  }, [brands, editingDraft, products]);

  const openBrandCreatorForDraft = () => {
    if (!editingDraft) return;
    setBrandModalDraft({
      isNew: true,
      id: '',
      category: editingDraft.category,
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

  const filteredProducts = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCat !== 'all' && p.category !== selectedCat) return false;
      if (
        brandFilter !== 'all' &&
        !p.variations.some((v) => v.brand === brandFilter)
      ) {
        return false;
      }
      if (
        stockFilter === 'low' &&
        !p.variations.some((v) => v.stock > 0 && v.stock <= 5)
      ) {
        return false;
      }
      if (
        stockFilter === 'out' &&
        !p.variations.some((v) => v.stock === 0)
      ) {
        return false;
      }
      if (!q) return true;
      return `${p.name} ${p.tagline} ${p.variations
        .map((v) => `${v.sku} ${v.brand} ${v.sizeLabel}`)
        .join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [brandFilter, globalQuery, products, selectedCat, stockFilter]);

  const handleSaveDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDraft || !editingDraft.name.trim()) return;

    const priceNum = Math.max(0.5, Number(editingDraft.price) || 1);
    const origNum = editingDraft.originalPrice
      ? Number(editingDraft.originalPrice)
      : undefined;
    const stockNum = Math.max(0, Math.round(Number(editingDraft.stock) || 0));

    const firstVar: ProductVariation = {
      id: editingDraft.existingVariations[0]?.id ?? `var-${Date.now()}`,
      brand:
        editingDraft.brand.trim() ||
        (CATEGORY_PRODUCT_DEFAULTS[editingDraft.category]?.defaultBrand ??
          'Anosh'),
      volume: editingDraft.volume.trim() || '1L',
      sizeLabel: editingDraft.sizeLabel.trim() || 'Standard Pack',
      price: priceNum,
      originalPrice: origNum && origNum > priceNum ? origNum : undefined,
      stock: stockNum,
      sku: editingDraft.sku.trim() || `AN-${Date.now()}`,
    };

    const nextProduct: Product = {
      id: editingDraft.id,
      name: editingDraft.name.trim(),
      tagline:
        editingDraft.tagline.trim() || 'Fresh daily delivery within 12 hours',
      category: editingDraft.category,
      subCategory: editingDraft.subCategory || 'default',
      description:
        editingDraft.description.trim() ||
        'Prepared and quality-checked for 12-hour doorstep delivery.',
      imageKey: editingDraft.imageKey,
      imageUrl: editingDraft.imageUrl?.trim() || undefined,
      rating: 4.8,
      isFeatured: true,
      badgeText: editingDraft.badgeText.trim() || undefined,
      variations:
        editingDraft.existingVariations.length > 1
          ? [firstVar, ...editingDraft.existingVariations.slice(1)]
          : [firstVar],
    };

    upsertProduct(nextProduct);
    setEditingDraft(null);
  };

  return (
    <div className="min-w-0 space-y-4 sm:space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-extrabold text-[#0F172A] sm:text-2xl dark:text-white">
            {t('navProducts')}
          </h1>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
            Manage all 8 categories, SKU variations, BD pricing &amp; live inventory
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setIsNewMode(true);
            setCustomBrandMode(false);
            setImageManuallyPicked(false);
            setUploadError(null);
            setEditingDraft(
              draftFromProduct(
                undefined,
                selectedCat !== 'all' ? selectedCat : 'water',
              ),
            );
          }}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#9E1B2A] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#7F1522] sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          <span>{t('addProduct')}</span>
        </button>
      </div>

      {/* Category & Stock Filter Controls */}
      <div className="flex min-w-0 flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div className="scrollbar-none flex w-full min-w-0 gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
          <button
            type="button"
            onClick={() => setSelectedCat('all')}
            className={`shrink-0 cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              selectedCat === 'all'
                ? 'border-[#9E1B2A] bg-[#9E1B2A] text-white'
                : 'border-[#E2E8F0] bg-white text-[#475569] dark:border-[#273552] dark:bg-[#151E32] dark:text-[#CBD5E1]'
            }`}
          >
            {t('allCategories')}
          </button>
          {categories.map((cat) => {
            const active = selectedCat === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCat(cat.id)}
                className={`shrink-0 cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-[#9E1B2A] bg-[#9E1B2A] text-white'
                    : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1] dark:border-[#273552] dark:bg-[#151E32] dark:text-[#CBD5E1]'
                }`}
              >
                {language === 'ar' ? cat.nameAr : cat.nameEn}
              </button>
            );
          })}
        </div>

        <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center lg:justify-end">
          {filterBrandOptions.length > 0 && (
            <select
              aria-label="Filter by brand"
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              className="w-full cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] sm:w-auto sm:py-1.5 dark:border-[#273552] dark:bg-[#151E32] dark:text-[#CBD5E1]"
            >
              <option value="all">All Brands</option>
              {filterBrandOptions.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nameEn}
                  {b.nameAr !== b.nameEn ? ` (${b.nameAr})` : ''}
                </option>
              ))}
            </select>
          )}

          <div className="grid w-full grid-cols-3 rounded-xl border border-[#E2E8F0] bg-white p-0.5 text-[11px] font-semibold sm:inline-flex sm:w-auto sm:text-xs dark:border-[#273552] dark:bg-[#151E32]">
            {(
              [
                { id: 'all', label: 'All Stock' },
                { id: 'low', label: 'Low (<=5)' },
                { id: 'out', label: 'Out of Stock' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setStockFilter(item.id)}
                className={`cursor-pointer truncate rounded-lg px-2 py-1.5 text-center transition sm:px-2.5 ${
                  stockFilter === item.id
                    ? 'bg-[#0284C7] text-white'
                    : 'text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Product Cards Grid */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white py-12 text-center text-sm text-[#64748B] dark:border-[#273552] dark:bg-[#151E32]">
          {t('noResults')}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:gap-4 lg:grid-cols-2">
          {filteredProducts.map((product) => {
            const catMeta = categoryById.get(product.category);
            return (
              <article
                key={product.id}
                className="flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-xs sm:p-4 dark:border-[#273552] dark:bg-[#151E32]"
              >
                <div className="min-w-0">
                  <div className="flex items-start justify-between gap-2.5 sm:gap-3">
                    <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:items-center sm:gap-3">
                      <img
                        src={getImageUrl(product.imageKey, product.imageUrl)}
                        alt={product.name}
                        className="h-12 w-12 shrink-0 rounded-xl border border-[#E2E8F0] object-cover sm:h-14 sm:w-14 dark:border-[#273552]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full bg-[#FFE4E6] px-2 py-0.5 text-[10px] font-bold text-[#9E1B2A] dark:bg-[#4A1822] dark:text-[#FF8FA3]">
                            {catMeta
                              ? language === 'ar'
                                ? catMeta.nameAr
                                : catMeta.nameEn
                              : product.category}
                          </span>
                          {product.badgeText ? (
                            <span className="rounded-full bg-[#E0F2FE] px-2 py-0.5 text-[10px] font-bold text-[#0369A1] dark:bg-[#0C4A6E] dark:text-[#BAE6FD]">
                              {product.badgeText}
                            </span>
                          ) : null}
                        </div>
                        <h2 className="font-display mt-1 line-clamp-2 text-sm font-bold text-[#0F172A] sm:truncate sm:text-base dark:text-white">
                          {product.name}
                        </h2>
                        <p className="truncate text-xs text-[#64748B] dark:text-[#94A3B8]">
                          {product.tagline}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
                      <button
                        type="button"
                        aria-label={`Edit ${product.name}`}
                        onClick={() => {
                          setIsNewMode(false);
                          setCustomBrandMode(false);
                          setImageManuallyPicked(true);
                          setUploadError(null);
                          setEditingDraft(draftFromProduct(product));
                        }}
                        className="cursor-pointer rounded-lg p-2 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:hover:bg-[#1E2A45] dark:hover:text-white"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${product.name}`}
                        onClick={() => deleteProduct(product.id)}
                        className="cursor-pointer rounded-lg p-2 text-[#64748B] hover:bg-[#FEE2E2] hover:text-[#DC2626] dark:hover:bg-[#7F1D1D]/50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Variations & Inline Stock Steppers */}
                  <div className="mt-3.5 space-y-2 border-t border-[#E2E8F0] pt-3 sm:mt-4 dark:border-[#273552]">
                    {product.variations.map((v) => (
                      <div
                        key={v.id}
                        className="flex flex-col gap-2.5 rounded-xl bg-[#FAFAFC] p-2.5 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-3 sm:py-2 dark:bg-[#1E2A45]"
                      >
                        <div className="flex min-w-0 items-start justify-between gap-2 sm:block sm:flex-1">
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-[#0F172A] dark:text-white">
                              {v.brand} • {v.volume} ({v.sizeLabel})
                            </p>
                            <p className="tabular-nums truncate text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                              SKU: {v.sku} •{' '}
                              <strong className="text-[#9E1B2A] dark:text-[#FF8FA3]">
                                {formatBhd(v.price)}
                              </strong>
                            </p>
                          </div>
                          <div className="shrink-0 sm:hidden">
                            <StockStatusBadge
                              stock={v.stock}
                              language={language}
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 sm:shrink-0 sm:justify-end">
                          <div className="hidden sm:block">
                            <StockStatusBadge
                              stock={v.stock}
                              language={language}
                            />
                          </div>

                          <div className="inline-flex items-center rounded-lg border border-[#E2E8F0] bg-white dark:border-[#273552] dark:bg-[#151E32]">
                            <button
                              type="button"
                              aria-label={`Decrease stock for ${v.sku}`}
                              onClick={() =>
                                updateVariationStock(
                                  product.id,
                                  v.id,
                                  v.stock - 1,
                                )
                              }
                              className="cursor-pointer p-2 text-[#475569] hover:text-[#0F172A] sm:p-1.5 dark:text-[#CBD5E1]"
                            >
                              <Minus className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                            </button>
                            <span className="tabular-nums w-9 text-center text-xs font-bold sm:w-8">
                              {v.stock}
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase stock for ${v.sku}`}
                              onClick={() =>
                                updateVariationStock(
                                  product.id,
                                  v.id,
                                  v.stock + 1,
                                )
                              }
                              className="cursor-pointer p-2 text-[#475569] hover:text-[#0F172A] sm:p-1.5 dark:text-[#CBD5E1]"
                            >
                              <Plus className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              restockVariation(product.id, v.id, 20)
                            }
                            className="cursor-pointer rounded-lg bg-[#E0F2FE] px-3 py-2 text-[11px] font-bold text-[#0369A1] hover:bg-[#0284C7] hover:text-white sm:px-2 sm:py-1 dark:bg-[#0C4A6E] dark:text-[#BAE6FD]"
                          >
                            +20 Stock
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {editingDraft ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
          <div
            className="fixed inset-0 bg-[#0F172A]/50 backdrop-blur-xs"
            onClick={() => setEditingDraft(null)}
            aria-hidden="true"
          />
          <form
            onSubmit={handleSaveDraft}
            className="relative z-10 max-h-[92dvh] w-full max-w-lg overflow-x-hidden overflow-y-auto rounded-t-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xl sm:max-h-[90dvh] sm:rounded-2xl sm:p-6 dark:border-[#273552] dark:bg-[#151E32]"
          >
            <div className="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3 dark:border-[#273552]">
              <h2 className="font-display text-lg font-extrabold text-[#0F172A] dark:text-white">
                {isNewMode ? t('addProduct') : 'Edit Product'}
              </h2>
              <button
                type="button"
                aria-label="Close product dialog"
                onClick={() => setEditingDraft(null)}
                className="cursor-pointer rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#1E2A45]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block min-w-0 text-xs font-semibold sm:col-span-2">
                Product Name
                <input
                  required
                  value={editingDraft.name}
                  onChange={(e) =>
                    setEditingDraft({ ...editingDraft, name: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                />
              </label>

              <label className="block text-xs font-semibold sm:col-span-2">
                Tagline
                <input
                  value={editingDraft.tagline}
                  onChange={(e) =>
                    setEditingDraft({
                      ...editingDraft,
                      tagline: e.target.value,
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                />
              </label>

              <label className="block text-xs font-semibold">
                Store Category
                <select
                  value={editingDraft.category}
                  onChange={(e) => {
                    const nextCat = e.target.value as ProductCategory;
                    const defaults =
                      CATEGORY_PRODUCT_DEFAULTS[nextCat] ??
                      CATEGORY_PRODUCT_DEFAULTS.water;
                    const prevCat = editingDraft.category;
                    const prevCatBrands = buildCategoryBrandOptions(
                      prevCat,
                      products,
                      brands,
                    );
                    const nextCatBrands = buildCategoryBrandOptions(
                      nextCat,
                      products,
                      brands,
                    );
                    const isBrandFromOtherPreset =
                      prevCatBrands.some(
                        (b) => b.id === editingDraft.brand,
                      ) &&
                      !nextCatBrands.some((b) => b.id === editingDraft.brand);

                    const nextBrand =
                      isNewMode ||
                      isBrandFromOtherPreset ||
                      !editingDraft.brand.trim()
                        ? defaults.defaultBrand
                        : editingDraft.brand;

                    const nextSubCat =
                      isNewMode || prevCat !== nextCat
                        ? defaults.subCategory
                        : editingDraft.subCategory;

                    const nextImageKey =
                      isNewMode &&
                      !imageManuallyPicked &&
                      !editingDraft.imageUrl
                        ? defaults.defaultImageKey
                        : editingDraft.imageKey;

                    setCustomBrandMode(false);
                    setEditingDraft({
                      ...editingDraft,
                      category: nextCat,
                      subCategory: nextSubCat,
                      brand: nextBrand,
                      imageKey: nextImageKey,
                    });
                  }}
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameEn}
                    </option>
                  ))}
                </select>
              </label>

              <div className="min-w-0 space-y-2">
                <label className="block min-w-0 text-xs font-semibold">
                  Image Asset (Preset or Upload)
                  <select
                    value={editingDraft.imageKey}
                    onChange={(e) => {
                      setImageManuallyPicked(true);
                      setEditingDraft({
                        ...editingDraft,
                        imageKey: e.target.value,
                      });
                    }}
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                  >
                    {IMAGE_KEY_OPTIONS.map((key) => (
                      <option key={key} value={key}>
                        {key}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E2E8F0] p-2.5 dark:border-[#273552]">
                  <img
                    src={getImageUrl(
                      editingDraft.imageKey,
                      editingDraft.imageUrl,
                    )}
                    alt="Product preview"
                    className="h-12 w-12 rounded-lg border border-[#E2E8F0] object-cover dark:border-[#273552]"
                  />
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs font-semibold hover:bg-[#F8FAFC] dark:border-[#273552] dark:hover:bg-[#1E2A45]">
                      <Upload size={13} />
                      {uploadingImg
                        ? 'Uploading...'
                        : 'Upload to Firebase Storage'}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingImg}
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file || !editingDraft) return;
                          setUploadingImg(true);
                          setUploadError(null);
                          try {
                            const url = await uploadImageAsset(
                              'catalog',
                              editingDraft.id,
                              file,
                            );
                            setImageManuallyPicked(true);
                            setEditingDraft((prev) =>
                              prev ? { ...prev, imageUrl: url } : null,
                            );
                          } catch (err) {
                            setUploadError(
                              err instanceof Error
                                ? err.message
                                : 'Failed to upload product image.',
                            );
                          } finally {
                            setUploadingImg(false);
                            e.target.value = '';
                          }
                        }}
                      />
                    </label>
                    {editingDraft.imageUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditingDraft((prev) =>
                            prev ? { ...prev, imageUrl: undefined } : null,
                          )
                        }
                        className="rounded-lg border border-[#FCA5A5] px-2.5 py-1.5 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] dark:border-[#7F1D1D] dark:text-[#FCA5A5] dark:hover:bg-[#450A0A]"
                      >
                        Use Preset Only
                      </button>
                    )}
                  </div>
                </div>
                {uploadError && (
                  <p className="text-xs font-medium text-[#DC2626]">
                    {uploadError}
                  </p>
                )}
              </div>

              {draftBrandOptions.length > 0 ? (
                <div className="block text-xs font-semibold">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="product-brand-select" className="font-semibold">
                      Brand
                    </label>
                    <button
                      type="button"
                      onClick={openBrandCreatorForDraft}
                      className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold text-[#0E3B66] hover:underline dark:text-[#38BDF8]"
                    >
                      <ImagePlus className="h-3 w-3" />
                      <span>+ New Brand with Photo</span>
                    </button>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    {(() => {
                      const pickedBrand = draftBrandOptions.find(
                        (b) => b.id === editingDraft.brand,
                      );
                      return pickedBrand?.imageUrl ? (
                        <img
                          src={pickedBrand.imageUrl}
                          alt={pickedBrand.nameEn}
                          className="h-9 w-9 shrink-0 rounded-lg border border-[#E2E8F0] bg-white object-contain p-0.5 dark:border-[#273552]"
                        />
                      ) : null;
                    })()}
                    <select
                      id="product-brand-select"
                      value={
                        customBrandMode ||
                        !draftBrandOptions.some(
                          (b) => b.id === editingDraft.brand,
                        )
                          ? '__custom__'
                          : editingDraft.brand
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        const matched = draftBrandOptions.some(
                          (b) => b.id === editingDraft.brand,
                        );
                        if (val === '__new_brand__') {
                          openBrandCreatorForDraft();
                          return;
                        }
                        if (val === '__custom__') {
                          setCustomBrandMode(true);
                          setEditingDraft({
                            ...editingDraft,
                            brand: matched ? '' : editingDraft.brand,
                          });
                          return;
                        }
                        const picked = draftBrandOptions.find(
                          (b) => b.id === val,
                        );
                        setCustomBrandMode(false);
                        setEditingDraft({
                          ...editingDraft,
                          brand: val,
                          imageKey:
                            isNewMode &&
                            !imageManuallyPicked &&
                            !editingDraft.imageUrl &&
                            picked?.defaultImageKey
                              ? picked.defaultImageKey
                              : editingDraft.imageKey,
                        });
                      }}
                      className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                    >
                      <optgroup label="App Showcase Brands">
                        {draftBrandOptions
                          .filter((b) => b.isShowcase)
                          .map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.nameEn}
                              {b.nameAr !== b.nameEn ? ` (${b.nameAr})` : ''}
                            </option>
                          ))}
                      </optgroup>
                      {draftBrandOptions.some((b) => !b.isShowcase) && (
                        <optgroup label="Additional Store Brands">
                          {draftBrandOptions
                            .filter((b) => !b.isShowcase)
                            .map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.nameEn}
                                {b.nameAr !== b.nameEn ? ` (${b.nameAr})` : ''}
                              </option>
                            ))}
                        </optgroup>
                      )}
                      <option value="__new_brand__">+ Add New Brand with Photo...</option>
                      <option value="__custom__">+ Type Custom Brand Name...</option>
                    </select>
                  </div>
                  {(customBrandMode ||
                    !draftBrandOptions.some(
                      (b) => b.id === editingDraft.brand,
                    )) && (
                    <input
                      required
                      placeholder="Enter custom brand name"
                      value={editingDraft.brand}
                      onChange={(e) =>
                        setEditingDraft({
                          ...editingDraft,
                          brand: e.target.value,
                        })
                      }
                      className="mt-2 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                    />
                  )}
                </div>
              ) : (
                <div className="block text-xs font-semibold">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="product-brand-input" className="font-semibold">
                      Brand (Primary Variation)
                    </label>
                    <button
                      type="button"
                      onClick={openBrandCreatorForDraft}
                      className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold text-[#0E3B66] hover:underline dark:text-[#38BDF8]"
                    >
                      <ImagePlus className="h-3 w-3" />
                      <span>+ Add Brand with Photo</span>
                    </button>
                  </div>
                  <input
                    id="product-brand-input"
                    value={editingDraft.brand}
                    onChange={(e) =>
                      setEditingDraft({
                        ...editingDraft,
                        brand: e.target.value,
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                  />
                </div>
              )}

              <label className="block text-xs font-semibold">
                SKU Code
                <input
                  value={editingDraft.sku}
                  onChange={(e) =>
                    setEditingDraft({ ...editingDraft, sku: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                />
              </label>

              <label className="block min-w-0 text-xs font-semibold">
                Volume
                {editingDraft.category === 'water' &&
                waterVolumeCategories.length > 0 ? (
                  <select
                    aria-label="Choose Water Volume Category preset"
                    value={
                      waterVolumeCategories.some(
                        (v) =>
                          v.labelEn.toLowerCase() ===
                            editingDraft.volume.trim().toLowerCase() ||
                          v.volumeMatch.toLowerCase() ===
                            editingDraft.volume.trim().toLowerCase(),
                      )
                        ? editingDraft.volume
                        : ''
                    }
                    onChange={(e) => {
                      if (!e.target.value) return;
                      setEditingDraft({
                        ...editingDraft,
                        volume: e.target.value,
                      });
                    }}
                    className="mt-1 mb-1.5 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold dark:border-[#273552] dark:bg-[#1E2A45]"
                  >
                    <option value="">
                      Quick pick size (300ml, 400ml, 1 Litre...)
                    </option>
                    {waterVolumeCategories
                      .filter(
                        (v) =>
                          v.active &&
                          (!v.brandId || v.brandId === editingDraft.brand),
                      )
                      .map((v) => (
                        <option key={v.id} value={v.labelEn}>
                          {v.labelEn}
                        </option>
                      ))}
                  </select>
                ) : null}
                <input
                  value={editingDraft.volume}
                  placeholder="e.g. 300ml, 400ml, 1 Litre, 20L"
                  onChange={(e) =>
                    setEditingDraft({ ...editingDraft, volume: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                />
              </label>

              <label className="block min-w-0 text-xs font-semibold">
                Pack Label
                <input
                  value={editingDraft.sizeLabel}
                  onChange={(e) =>
                    setEditingDraft({
                      ...editingDraft,
                      sizeLabel: e.target.value,
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                />
              </label>

              <div className="grid grid-cols-2 gap-3 sm:col-span-2">
                <label className="block min-w-0 text-xs font-semibold">
                  Price (BD)
                  <input
                    type="number"
                    step="0.25"
                    min="0.5"
                    required
                    value={editingDraft.price}
                    onChange={(e) =>
                      setEditingDraft({ ...editingDraft, price: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                  />
                </label>

                <label className="block min-w-0 text-xs font-semibold">
                  Stock Units
                  <input
                    type="number"
                    min="0"
                    required
                    value={editingDraft.stock}
                    onChange={(e) =>
                      setEditingDraft({ ...editingDraft, stock: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
                  />
                </label>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2 border-t border-[#E2E8F0] pt-4 sm:flex sm:justify-end dark:border-[#273552]">
              <button
                type="button"
                onClick={() => setEditingDraft(null)}
                className="cursor-pointer rounded-xl border border-[#E2E8F0] px-4 py-2.5 text-xs font-semibold text-[#475569] sm:py-2 dark:border-[#273552] dark:text-[#CBD5E1]"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                className="cursor-pointer rounded-xl bg-[#9E1B2A] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#7F1522] sm:py-2"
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
        onSaved={(saved) => {
          setCustomBrandMode(false);
          setEditingDraft((prev) =>
            prev
              ? {
                  ...prev,
                  category: saved.category,
                  brand: saved.id,
                }
              : null,
          );
        }}
      />
    </div>
  );
};
