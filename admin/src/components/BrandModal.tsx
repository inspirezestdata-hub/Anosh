import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2, Upload, X } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { getImageUrl } from '../data/seed';
import { ProductCategory, StoreBrandMeta } from '../types';

const BRAND_ACCENT_CHOICES = [
  { hex: '#1E64A8', label: 'Cobalt' },
  { hex: '#0284C7', label: 'Sky Blue' },
  { hex: '#9E1B2A', label: 'Anosh Red' },
  { hex: '#6D2878', label: 'Plum' },
  { hex: '#0F766E', label: 'Teal' },
  { hex: '#EA580C', label: 'Citrus' },
  { hex: '#16A34A', label: 'Fresh Green' },
];

export interface BrandModalInitial {
  isNew: boolean;
  id: string;
  category: ProductCategory;
  enName: string;
  arName: string;
  subtitleEn: string;
  subtitleAr: string;
  accentColor: string;
  imageUrl?: string;
  active: boolean;
  sortOrder: number;
}

interface BrandModalProps {
  initialDraft: BrandModalInitial | null;
  onClose: () => void;
  onSaved?: (savedBrand: StoreBrandMeta) => void;
}

export const BrandModal: React.FC<BrandModalProps> = ({
  initialDraft,
  onClose,
  onSaved,
}) => {
  const { categories, brands, language, t, upsertBrand, uploadImageAsset } =
    useAdmin();

  const [draft, setDraft] = useState<BrandModalInitial | null>(initialDraft);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const uploadTokenRef = useRef<string>(`brand-${Date.now()}`);

  useEffect(() => {
    setDraft(initialDraft);
    setUploadError(null);
    setFormError(null);
    setUploadingPhoto(false);
    uploadTokenRef.current = initialDraft?.id
      ? initialDraft.id
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || `brand-${Date.now()}`
      : `brand-${Date.now()}`;
  }, [initialDraft]);

  if (!draft) return null;

  const handlePhotoUpload = async (file: File) => {
    setUploadingPhoto(true);
    setUploadError(null);
    try {
      const url = await uploadImageAsset(
        'catalog',
        `brand-${uploadTokenRef.current}`,
        file,
      );
      setDraft((prev) => (prev ? { ...prev, imageUrl: url } : null));
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Failed to upload brand photo.',
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;

    const cleanEn = draft.enName.trim();
    if (!cleanEn) {
      setFormError('Brand name is required.');
      return;
    }

    if (draft.isNew) {
      const duplicateSameCategory = brands.some(
        (b) =>
          b.category === draft.category &&
          (b.id.toLowerCase() === cleanEn.toLowerCase() ||
            b.enName.trim().toLowerCase() === cleanEn.toLowerCase()),
      );
      if (duplicateSameCategory) {
        setFormError('This brand already exists in the selected category.');
        return;
      }
    }

    const collisionElsewhere =
      draft.isNew &&
      brands.some(
        (b) =>
          b.category !== draft.category &&
          b.id.toLowerCase() === cleanEn.toLowerCase(),
      );

    const finalId = draft.isNew
      ? collisionElsewhere
        ? `${cleanEn} (${draft.category})`
        : cleanEn
      : draft.id;

    const cleanAr = draft.arName.trim() || cleanEn;
    const defaultSubEn =
      draft.category === 'water'
        ? 'Pure Bottled Water'
        : draft.category === 'soft_drinks'
          ? 'Cold Beverages'
          : 'Featured Brand';
    const defaultSubAr =
      draft.category === 'water'
        ? 'مياه شرب نقية'
        : draft.category === 'soft_drinks'
          ? 'مشروبات باردة'
          : 'علامة مميزة';

    const saved: StoreBrandMeta = {
      id: finalId,
      category: draft.category,
      enName: cleanEn,
      arName: cleanAr,
      subtitleEn: draft.subtitleEn.trim() || defaultSubEn,
      subtitleAr: draft.subtitleAr.trim() || defaultSubAr,
      accentColor: draft.accentColor || '#0284C7',
      imageUrl: draft.imageUrl?.trim() || undefined,
      active: draft.active,
      sortOrder: draft.sortOrder,
    };

    upsertBrand(saved);
    onSaved?.(saved);
    onClose();
  };

  const previewTitle =
    (language === 'ar' ? draft.arName : draft.enName).trim() || 'New Brand';
  const previewSub =
    (language === 'ar' ? draft.subtitleAr : draft.subtitleEn).trim() ||
    'Brand storefront card';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-[#0F172A]/55 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xl sm:p-6 dark:border-[#273552] dark:bg-[#151E32]"
      >
        <div className="mb-4 flex items-center justify-between border-b border-[#E2E8F0] pb-3 dark:border-[#273552]">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFE4E6] text-[#9E1B2A] dark:bg-[#4A1822] dark:text-[#FF8FA3]">
              <ImagePlus className="h-4 w-4" />
            </span>
            <h2 className="font-display text-base font-extrabold text-[#0F172A] sm:text-lg dark:text-white">
              {draft.isNew ? t('addBrand') : `Edit "${draft.enName}"`}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close brand dialog"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#1E2A45]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 text-xs">
          {/* Live Mobile Brand Card Preview + Photo Uploader */}
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-[#E2E8F0] bg-[#FAFAFC] p-3.5 sm:flex-row sm:items-stretch dark:border-[#273552] dark:bg-[#1E2A45]">
            <div className="w-36 shrink-0 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xs dark:border-[#334155]">
              <div className="flex aspect-[1.4] w-full items-center justify-center bg-white p-2">
                {draft.imageUrl ? (
                  <img
                    src={getImageUrl('', draft.imageUrl)}
                    alt={previewTitle}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center gap-1 text-center">
                    <span
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full text-sm font-extrabold text-white shadow-xs"
                      style={{ backgroundColor: draft.accentColor }}
                    >
                      {previewTitle.slice(0, 2).toUpperCase()}
                    </span>
                    <span className="text-[10px] font-semibold text-[#64748B]">
                      {draft.isNew ? 'No photo yet' : 'Default emblem'}
                    </span>
                  </div>
                )}
              </div>
              <div className="border-t border-[#E2E8F0] bg-white px-2 py-2 text-center">
                <p className="truncate text-xs font-bold text-[#0F172A]">
                  {previewTitle}
                </p>
              </div>
            </div>

            <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5 text-center sm:text-left">
              <div>
                <p className="text-xs font-bold text-[#0F172A] dark:text-white">
                  Brand Logo / Photo
                </p>
                <p className="mt-0.5 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                  {previewSub} &bull; PNG, JPG or WebP up to 5 MB
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0E3B66] px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#0A2C4D]">
                  <Upload className="h-3.5 w-3.5" />
                  <span>
                    {uploadingPhoto
                      ? 'Uploading...'
                      : draft.imageUrl
                        ? 'Replace Photo'
                        : 'Upload Brand Photo'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingPhoto}
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      await handlePhotoUpload(file);
                    }}
                  />
                </label>

                {draft.imageUrl ? (
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) =>
                        prev ? { ...prev, imageUrl: undefined } : null,
                      )
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#FCA5A5] px-2.5 py-2 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] dark:border-[#7F1D1D] dark:text-[#FCA5A5] dark:hover:bg-[#450A0A]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove Photo</span>
                  </button>
                ) : null}
              </div>

              {uploadError ? (
                <p className="text-[11px] font-semibold text-[#DC2626]">
                  {uploadError}
                </p>
              ) : null}
            </div>
          </div>

          <label className="block font-semibold">
            Store Category
            <select
              value={draft.category}
              disabled={!draft.isNew}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  category: e.target.value as ProductCategory,
                })
              }
              className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm disabled:opacity-65 dark:border-[#273552] dark:bg-[#1E2A45]"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.nameEn} ({cat.nameAr})
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block font-semibold">
              Brand Name (English)
              <input
                required
                value={draft.enName}
                onChange={(e) => {
                  setFormError(null);
                  setDraft({ ...draft, enName: e.target.value });
                }}
                placeholder="e.g. Mai Dubai, Evian, Pepsi"
                className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
              />
            </label>

            <label className="block font-semibold">
              Arabic Name
              <input
                value={draft.arName}
                onChange={(e) =>
                  setDraft({ ...draft, arName: e.target.value })
                }
                placeholder="مثال: مياه دبي، بيبسي"
                className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block font-semibold">
              Subtitle (English)
              <input
                value={draft.subtitleEn}
                onChange={(e) =>
                  setDraft({ ...draft, subtitleEn: e.target.value })
                }
                placeholder="e.g. Pure Bottled Water"
                className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
              />
            </label>

            <label className="block font-semibold">
              Subtitle (Arabic)
              <input
                value={draft.subtitleAr}
                onChange={(e) =>
                  setDraft({ ...draft, subtitleAr: e.target.value })
                }
                placeholder="مثال: مياه شرب نقية"
                className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm dark:border-[#273552] dark:bg-[#1E2A45]"
              />
            </label>
          </div>

          <div>
            <span className="block font-semibold">Brand Accent Color</span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {BRAND_ACCENT_CHOICES.map((accent) => {
                const selected = draft.accentColor === accent.hex;
                return (
                  <button
                    key={accent.hex}
                    type="button"
                    onClick={() =>
                      setDraft({ ...draft, accentColor: accent.hex })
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
            <span>Show brand on storefront &amp; mobile category grid</span>
          </label>

          {formError ? (
            <p className="rounded-xl bg-[#FEE2E2] px-3 py-2 text-xs font-semibold text-[#B91C1C] dark:bg-[#450A0A] dark:text-[#FCA5A5]">
              {formError}
            </p>
          ) : null}
        </div>

        <div className="mt-5 flex justify-end gap-2 border-t border-[#E2E8F0] pt-4 dark:border-[#273552]">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#475569] dark:border-[#273552] dark:text-[#CBD5E1]"
          >
            {t('cancel')}
          </button>
          <button
            type="submit"
            disabled={uploadingPhoto}
            className="cursor-pointer rounded-xl bg-[#9E1B2A] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#7F1522] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {uploadingPhoto ? 'Uploading photo...' : t('saveChanges')}
          </button>
        </div>
      </form>
    </div>
  );
};
