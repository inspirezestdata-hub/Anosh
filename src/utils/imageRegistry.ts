import { ImageSource } from 'expo-image';
import { ImageKey } from '../types';

export const IMAGE_REGISTRY: Record<ImageKey, ImageSource> = {
  'banner-water-deal': require('../../assets/images/banner-water-deal.jpg'),
  'banner-soda-fizz': require('../../assets/images/banner-soda-fizz.jpg'),
  'login-splash': require('../../assets/images/login-splash.jpg'),
  'login-water-poster': require('../../assets/images/login-water-poster.jpg'),
  'welcome-hydration': require('../../assets/images/welcome-hydration.jpg'),
  'welcome-savings': require('../../assets/images/welcome-savings.jpg'),
  'anosh-logo': require('../../assets/images/anosh-logo.png'),
  'product-water-20l': require('../../assets/images/product-water-20l.jpg'),
  'product-water-1l': require('../../assets/images/product-water-1l.jpg'),
  'product-water-spring': require('../../assets/images/product-water-spring.jpg'),
  'product-water-alkaline': require('../../assets/images/product-water-alkaline.jpg'),
  'product-water-sparkling': require('../../assets/images/product-water-sparkling.jpg'),
  'product-soda-cola': require('../../assets/images/product-soda-cola.jpg'),
  'product-soda-citrus': require('../../assets/images/product-soda-citrus.jpg'),
  'product-soda-berry': require('../../assets/images/product-soda-berry.jpg'),
  'product-soda-orange': require('../../assets/images/product-soda-orange.jpg'),
  'product-soda-mixer': require('../../assets/images/product-soda-mixer.jpg'),
  'product-cakes-bakes': require('../../assets/images/product-cakes-bakes.jpg'),
  'product-tissue': require('../../assets/images/product-tissue.jpg'),
  'product-anosh-offer': require('../../assets/images/product-anosh-offer.jpg'),
  'courier-avatar': require('../../assets/images/courier-avatar.jpg'),
  'profile-avatar': require('../../assets/images/profile-avatar.jpg'),
};

const LEGACY_STORAGE_RE =
  /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/anosh-trading-bh\.firebasestorage\.app\/o\/catalog%2Flegacy%2F(products|brands)%2F([^?%]+)\.(?:jpe?g|png|webp)\b/i;

export function optimizeImageUrl(url: string): string {
  const clean = url.trim();
  const match = LEGACY_STORAGE_RE.exec(clean);
  if (match) {
    return `https://anosh-trading-bh.web.app/catalog/${match[1]}/${match[2]}.webp`;
  }
  return clean;
}

export function resolveMediaSource(
  imageKey: ImageKey,
  imageUrl?: string | null,
): ImageSource {
  if (imageUrl && /^https?:\/\//i.test(imageUrl)) {
    return { uri: optimizeImageUrl(imageUrl) };
  }
  return IMAGE_REGISTRY[imageKey] ?? IMAGE_REGISTRY['product-water-20l'];
}
