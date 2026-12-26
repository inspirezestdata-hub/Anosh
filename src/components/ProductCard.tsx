import React, { memo, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { isReduceMotionEnabled, SpringPop } from './Motion';
import { RiyalPrice } from './RiyalPrice';
import { useCartWishlistLookup } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuthPrompt } from '../navigation/AuthPromptContext';
import { useTheme } from '../theme/ThemeContext';
import { FONTS, HIT_SLOP, RADII, SHADOWS } from '../theme/tokens';
import { Product } from '../types';
import { resolveMediaSource } from '../utils/imageRegistry';
import { findVariation, getStockMeta } from '../utils/orderLogic';
import { formatCurrency } from '../utils/validation';

interface ProductCardProps {
  product: Product;
  onPress: (product: Product, variationId?: string) => void;
  preferredBrand?: string;
  style?: ViewStyle;
  compact?: boolean;
  showFullAddButton?: boolean;
}

const ProductCardBase: React.FC<ProductCardProps> = ({
  product,
  onPress,
  preferredBrand,
  style,
  compact = false,
  showFullAddButton = false,
}) => {
  const { colors, isDark } = useTheme();
  const { t, getProductCopy } = useLanguage();
  const { requireAuth } = useAuthPrompt();
  const {
    cartByKeyMap,
    wishlistSet,
    addToCart,
    updateCartQuantity,
    toggleWishlist,
  } = useCartWishlistLookup();
  const [addPulse, setAddPulse] = useState(0);
  const cardScale = useRef(new Animated.Value(1)).current;

  const animateCard = (toValue: number) => {
    if (isReduceMotionEnabled()) return;
    Animated.spring(cardScale, {
      toValue,
      speed: 30,
      bounciness: 6,
      useNativeDriver: true,
    }).start();
  };

  const variation = useMemo(
    () => findVariation(product, undefined, preferredBrand),
    [product, preferredBrand],
  );
  const stockMeta = useMemo(
    () => getStockMeta(variation.stock),
    [variation.stock],
  );
  const saved = wishlistSet.has(product.id);
  const outOfStock = variation.stock <= 0;
  const copy = useMemo(() => getProductCopy(product), [getProductCopy, product]);

  const cartEntry = cartByKeyMap.get(`${product.id}\0${variation.id}`);

  const discountPct =
    variation.originalPrice && variation.originalPrice > variation.price
      ? Math.round(
          ((variation.originalPrice - variation.price) /
            variation.originalPrice) *
            100,
        )
      : 0;

  // Single concise badge at top-left to keep photo uncluttered
  const topLeftBadge = outOfStock
    ? {
        label: t('common.outOfStock'),
        bg: colors.dangerSoft,
        fg: colors.onDangerSoft,
      }
    : stockMeta.status === 'low_stock'
    ? {
        label: t('common.left', { count: variation.stock }),
        bg: colors.cyanLight,
        fg: colors.onCyan,
      }
    : copy.badgeText
    ? {
        label: copy.badgeText,
        bg:
          product.badgeText === 'NEW' || product.badgeText === 'NEW FLAVOR'
            ? colors.cyanLight
            : isDark
            ? 'rgba(15, 23, 42, 0.84)'
            : 'rgba(255, 255, 255, 0.92)',
        fg:
          product.badgeText === 'NEW' || product.badgeText === 'NEW FLAVOR'
            ? colors.onCyan
            : isDark
            ? colors.textPrimary
            : colors.onPrimaryFixed,
      }
    : null;

  return (
    <Animated.View
      style={[
        styles.card,
        SHADOWS.card,
        compact ? styles.compactCard : undefined,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          transform: [{ scale: cardScale }],
        },
        style,
      ]}
    >
      <Pressable
        onPress={() => onPress(product, variation.id)}
        onPressIn={() => animateCard(0.97)}
        onPressOut={() => animateCard(1)}
        accessibilityRole="button"
        accessibilityLabel={`${copy.name}, ${variation.volume}, ${formatCurrency(variation.price)}`}
        style={styles.cardInnerPressable}
      >
        <View
          style={[
            styles.imageWrap,
            { backgroundColor: colors.surfaceBlueTint },
          ]}
        >
          <Image
            source={resolveMediaSource(product.imageKey, product.imageUrl)}
            style={styles.image}
            contentFit="cover"
            cachePolicy="memory-disk"
            recyclingKey={product.id}
            transition={100}
          />

          {topLeftBadge ? (
            <View
              style={[
                styles.badge,
                { backgroundColor: topLeftBadge.bg },
              ]}
            >
              <Text
                style={[styles.badgeText, { color: topLeftBadge.fg }]}
                numberOfLines={1}
              >
                {topLeftBadge.label}
              </Text>
            </View>
          ) : null}

          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              requireAuth(() => toggleWishlist(product.id), {
                title: t('guest.wishlistTitle'),
                message: t('guest.wishlistMsg'),
                icon: 'heart-outline',
              });
            }}
            hitSlop={HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={
              saved
                ? `Remove ${product.name} from wishlist`
                : `Save ${product.name} to wishlist`
            }
            style={({ pressed }) => [
              styles.heartBtn,
              SHADOWS.card,
              {
                backgroundColor: isDark
                  ? 'rgba(15, 23, 42, 0.82)'
                  : 'rgba(255, 255, 255, 0.92)',
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <SpringPop trigger={saved}>
              <Ionicons
                name={saved ? 'heart' : 'heart-outline'}
                size={14}
                color={saved ? colors.danger : colors.textSecondary}
              />
            </SpringPop>
          </Pressable>
        </View>

        <View style={styles.body}>
          <View style={styles.metaTopRow}>
            <Text
              style={[styles.brandText, { color: colors.primaryDark }]}
              numberOfLines={1}
            >
              {variation.brand}
            </Text>
            <View style={styles.ratingInline}>
              <Ionicons name="star" size={11} color={colors.star} />
              <Text style={[styles.ratingNum, { color: colors.textPrimary }]}>
                {product.rating.toFixed(1)}
              </Text>
            </View>
          </View>

          <Text
            style={[styles.title, { color: colors.textPrimary }]}
            numberOfLines={2}
          >
            {copy.name}
          </Text>

          <Text
            style={[styles.sizeLabel, { color: colors.textSecondary }]}
            numberOfLines={1}
          >
            {variation.volume} • {variation.sizeLabel}
          </Text>

          <View style={styles.priceBlock}>
            <View style={styles.pricePair}>
              <RiyalPrice
                amount={variation.price}
                style={[styles.price, { color: colors.textPrimary }]}
              />
              {variation.originalPrice ? (
                <RiyalPrice
                  amount={variation.originalPrice}
                  strikethrough
                  style={[styles.oldPrice, { color: colors.textTertiary }]}
                />
              ) : null}
            </View>

            {discountPct > 0 && showFullAddButton ? (
              <View
                style={[
                  styles.discountPill,
                  { backgroundColor: colors.cyanLight },
                ]}
              >
                <Text style={[styles.discountText, { color: colors.onCyan }]}>
                  -{discountPct}%
                </Text>
              </View>
            ) : null}
          </View>

          {outOfStock ? (
            <View
              style={[
                styles.actionPill,
                { backgroundColor: colors.surfaceMuted },
              ]}
            >
              <Ionicons
                name="ban-outline"
                size={14}
                color={colors.textTertiary}
              />
              <Text
                style={[styles.actionPillText, { color: colors.textTertiary }]}
              >
                {t('common.unavailable')}
              </Text>
            </View>
          ) : cartEntry && cartEntry.quantity > 0 ? (
            <View
              style={[
                styles.stepperPill,
                { backgroundColor: colors.primary },
              ]}
            >
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  updateCartQuantity(cartEntry.id, cartEntry.quantity - 1);
                }}
                hitSlop={HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel={`Decrease ${product.name} quantity`}
                style={styles.stepperStepBtn}
              >
                <Ionicons name="remove" size={14} color="#FFFFFF" />
              </Pressable>

              <SpringPop trigger={cartEntry.quantity}>
                <Text style={styles.stepperCount}>{cartEntry.quantity}</Text>
              </SpringPop>

              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  updateCartQuantity(cartEntry.id, cartEntry.quantity + 1);
                }}
                hitSlop={HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel={`Increase ${product.name} quantity`}
                style={styles.stepperStepBtn}
              >
                <Ionicons name="add" size={14} color="#FFFFFF" />
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                setAddPulse((c) => c + 1);
                addToCart(product.id, variation.id, 1);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Add ${product.name} to cart`}
              style={({ pressed }) => [
                styles.actionPill,
                {
                  backgroundColor: pressed
                    ? colors.primaryDark
                    : colors.primary,
                },
              ]}
            >
              <SpringPop trigger={addPulse}>
                <Ionicons name="add" size={15} color="#FFFFFF" />
              </SpringPop>
              <Text style={styles.actionPillText}>
                {showFullAddButton ? t('common.addToCart') : t('common.add')}
              </Text>
            </Pressable>
          )}
        </View>
      </Pressable>
    </Animated.View>
  );
};

export const ProductCard = memo(ProductCardBase);

const styles = StyleSheet.create({
  card: {
    borderTopLeftRadius: 16,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
    borderTopRightRadius: 28,
    borderWidth: 1,
    padding: 8,
  },
  compactCard: {
    width: 168,
  },
  cardInnerPressable: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 6,
  },
  imageWrap: {
    width: '100%',
    aspectRatio: 1.65,
    borderTopLeftRadius: 11,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    borderTopRightRadius: 22,
    overflow: 'hidden',
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  badge: {
    position: 'absolute',
    top: 6,
    left: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADII.pill,
  },
  badgeText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 9.5,
    letterSpacing: 0.3,
  },
  heartBtn: {
    position: 'absolute',
    top: 5,
    right: 6,
    width: 28,
    height: 28,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    paddingHorizontal: 2,
    justifyContent: 'space-between',
    gap: 3,
  },
  metaTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  brandText: {
    flex: 1,
    fontFamily: FONTS.bodyBold,
    fontSize: 10.5,
  },
  ratingInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ratingNum: {
    fontFamily: FONTS.bodySemi,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  title: {
    fontFamily: FONTS.displaySemi,
    fontSize: 13,
    lineHeight: 16,
    minHeight: 32,
  },
  sizeLabel: {
    fontFamily: FONTS.body,
    fontSize: 11,
    lineHeight: 14,
  },
  priceBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginTop: 0,
  },
  pricePair: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
    flexWrap: 'wrap',
    flex: 1,
  },
  price: {
    fontFamily: FONTS.displayBold,
    fontSize: 14.5,
    fontVariant: ['tabular-nums'],
  },
  oldPrice: {
    fontFamily: FONTS.body,
    fontSize: 10.5,
    textDecorationLine: 'line-through',
    fontVariant: ['tabular-nums'],
  },
  discountPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADII.pill,
  },
  discountText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 9.5,
    fontVariant: ['tabular-nums'],
  },
  actionPill: {
    marginTop: 2,
    height: 30,
    borderRadius: RADII.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  actionPillText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
    color: '#FFFFFF',
  },
  stepperPill: {
    marginTop: 2,
    height: 30,
    borderRadius: RADII.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 5,
  },
  stepperStepBtn: {
    width: 24,
    height: 24,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperCount: {
    fontFamily: FONTS.displayBold,
    fontSize: 12.5,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
});
