import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { OrderStatus, Product, ProductCategory, PromoBanner } from '../types';
import { AR_STRINGS, AppLanguage, EN_STRINGS, TranslationKey } from './translations';
import {
  BANNER_AR_MAP,
  CATEGORY_LABELS_AR,
  PRODUCT_AR_MAP,
  SUBCATEGORY_LABELS_AR,
} from './catalogTranslations';

const LANGUAGE_STORAGE_KEY = '@anosh/language_v1';

export interface LanguageContextValue {
  language: AppLanguage;
  isRTL: boolean;
  setLanguage: (lang: AppLanguage) => void;
  toggleLanguage: () => void;
  t: (
    key: TranslationKey,
    params?: Record<string, string | number>,
  ) => string;
  getCategoryLabel: (category: ProductCategory, englishFallback: string) => string;
  getSubCategoryLabel: (subCategoryId: string, englishFallback: string) => string;
  getProductCopy: (product: Product) => {
    name: string;
    tagline: string;
    description: string;
    badgeText?: string;
  };
  getBannerCopy: (banner: PromoBanner) => {
    title: string;
    subtitle: string;
    badge: string;
    ctaLabel: string;
  };
  getOrderStatusText: (status: OrderStatus, englishFallback: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(
  undefined,
);

const INTERPOLATION_REGEX = /\{\{\s*(\w+)\s*\}\}/g;

export function translateKey(
  language: AppLanguage,
  key: TranslationKey,
  params?: Record<string, string | number>,
): string {
  const table = language === 'ar' ? AR_STRINGS : EN_STRINGS;
  const template: string = table[key] ?? EN_STRINGS[key] ?? key;
  if (!params) return template;
  return template.replace(INTERPOLATION_REGEX, (match, paramKey: string) =>
    Object.prototype.hasOwnProperty.call(params, paramKey)
      ? String(params[paramKey])
      : match,
  );
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [language, setLanguageState] = useState<AppLanguage>('en');

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(LANGUAGE_STORAGE_KEY)
      .then((saved) => {
        if (mounted && (saved === 'en' || saved === 'ar')) {
          setLanguageState(saved);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  const setLanguage = useCallback((nextLang: AppLanguage) => {
    setLanguageState(nextLang);
    AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, nextLang).catch(() => {});
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguageState((prev) => {
      const next: AppLanguage = prev === 'en' ? 'ar' : 'en';
      AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, next).catch(() => {});
      return next;
    });
  }, []);

  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) =>
      translateKey(language, key, params),
    [language],
  );

  const getCategoryLabel = useCallback(
    (category: ProductCategory, englishFallback: string) =>
      language === 'ar' ? CATEGORY_LABELS_AR[category] ?? englishFallback : englishFallback,
    [language],
  );

  const getSubCategoryLabel = useCallback(
    (subCategoryId: string, englishFallback: string) =>
      language === 'ar'
        ? SUBCATEGORY_LABELS_AR[subCategoryId] ?? englishFallback
        : englishFallback,
    [language],
  );

  const getProductCopy = useCallback(
    (product: Product) => {
      if (language !== 'ar') {
        return {
          name: product.name,
          tagline: product.tagline,
          description: product.description,
          badgeText: product.badgeText,
        };
      }
      const tr = PRODUCT_AR_MAP[product.id];
      if (!tr) {
        return {
          name: product.name,
          tagline: product.tagline,
          description: product.description,
          badgeText: product.badgeText,
        };
      }
      return {
        name: tr.name,
        tagline: tr.tagline,
        description: tr.description,
        badgeText: tr.badgeText ?? product.badgeText,
      };
    },
    [language],
  );

  const getBannerCopy = useCallback(
    (banner: PromoBanner) => {
      if (language !== 'ar') {
        return {
          title: banner.title,
          subtitle: banner.subtitle,
          badge: banner.badge,
          ctaLabel: banner.ctaLabel,
        };
      }
      return BANNER_AR_MAP[banner.id] ?? {
        title: banner.title,
        subtitle: banner.subtitle,
        badge: banner.badge,
        ctaLabel: banner.ctaLabel,
      };
    },
    [language],
  );

  const getOrderStatusText = useCallback(
    (status: OrderStatus, englishFallback: string) => {
      if (language !== 'ar') return englishFallback;
      const statusMap: Record<OrderStatus, TranslationKey> = {
        pending: 'orders.status.accepted',
        accepted: 'orders.status.accepted',
        rejected: 'orders.status.rejected',
        processing: 'orders.status.processing',
        on_the_way: 'orders.status.on_the_way',
        delivered: 'orders.status.delivered',
        cancelled: 'orders.status.cancelled',
      };
      return translateKey('ar', statusMap[status]) || englishFallback;
    },
    [language],
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      isRTL: false,
      setLanguage,
      toggleLanguage,
      t,
      getCategoryLabel,
      getSubCategoryLabel,
      getProductCopy,
      getBannerCopy,
      getOrderStatusText,
    }),
    [
      language,
      setLanguage,
      toggleLanguage,
      t,
      getCategoryLabel,
      getSubCategoryLabel,
      getProductCopy,
      getBannerCopy,
      getOrderStatusText,
    ],
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
