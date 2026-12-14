import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { formatBhd, getImageUrl } from '../data/seed';
import { CategoryMeta } from '../types';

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

interface CategoryDraft {
  isNew: boolean;
  id: string;
  nameEn: string;
  nameAr: string;
  imageKey: string;
  accentHex: string;
  active: boolean;
  sortOrder: number;
}

export const CategoriesView: React.FC = () => {
  const {
    categories,
    categoryStats,
    globalQuery,
    language,
    t,
    upsertCategory,
    moveCategoryOrder,
    toggleCategoryActive,
    deleteCategory,
    openCategoryProducts,
  } = useAdmin();

  const [draft, setDraft] = useState<CategoryDraft | null>(null);
  const [slugEditedManually, setSlugEditedManually] = useState(false);

  const statsByCatId = useMemo(
    () => new Map(categoryStats.map((s) => [s.category, s])),
    [categoryStats],
  );

  const q = globalQuery.trim().toLowerCase();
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
            {t('navCategories')}
          </h1>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
            {t('categoriesSubtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#9E1B2A] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#7F1522]"
        >
          <Plus className="h-4 w-4" />
          <span>{t('addCategory')}</span>
        </button>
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
                    src={getImageUrl(cat.imageKey)}
                    alt={cat.nameEn}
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
                        src={getImageUrl(cat.imageKey)}
                        alt={cat.nameEn}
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
                            src={getImageUrl(cat.imageKey)}
                            alt={cat.nameEn}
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
                  src={getImageUrl(draft.imageKey)}
                  alt="Category preview"
                  className="h-14 w-14 rounded-xl object-cover shadow-xs"
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0F172A] dark:text-white">
                    {draft.nameEn || 'Category Preview'}
                  </p>
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    {draft.nameAr || 'المعاينة بالعربية'}
                  </p>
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
    </div>
  );
};
