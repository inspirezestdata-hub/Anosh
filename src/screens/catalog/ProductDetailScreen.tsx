import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeScreen } from '../../components/SafeScreen';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { AnoshButton } from '../../components/AnoshButton';
import { AnoshLogo } from '../../components/AnoshLogo';
import {
  LivePulseDot,
  RevealView,
  SpringPop,
} from '../../components/Motion';
import { RiyalPrice } from '../../components/RiyalPrice';
import { useApp } from '../../context/AppContext';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { useLanguage } from '../../i18n/LanguageContext';
import { useAuthPrompt } from '../../navigation/AuthPromptContext';
import { useTheme } from '../../theme/ThemeContext';
import { FONTS, HIT_SLOP, RADII, SHADOWS } from '../../theme/tokens';
import { RootStackParamList } from '../../types';
import { resolveMediaSource } from '../../utils/imageRegistry';
import { findVariation, getStockMeta } from '../../utils/orderLogic';
import { formatCurrency } from '../../utils/validation';

type Props = NativeStackScreenProps<RootStackParamList, 'ProductDetail'>;

const BENTO_FEATURES = [
  { icon: 'water-outline' as const, label: 'Natural Minerals' },
  { icon: 'refresh-circle-outline' as const, label: '100% Recyclable' },
  { icon: 'snow-outline' as const, label: 'Chilled Delivery' },
  { icon: 'flash-outline' as const, label: '4-Hour Express' },
];

export const ProductDetailScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors, isDark } = useTheme();
  const { t, getProductCopy } = useLanguage();
  const { requireAuth } = useAuthPrompt();
  const insets = useSafeAreaInsets();
  const {
    products,
    addToCart,
    toggleWishlist,
    isWishlisted,
    showToast,
  } = useApp();

  const product = products.find((p) => p.id === route.params.productId);

  const [selectedVariationId, setSelectedVariationId] = useState<string>(
    route.params.variationId ?? product?.defaultVariationId ?? '',
  );
  const [quantity, setQuantity] = useState(1);
  const { refreshControl } = usePullToRefresh();

  if (!product) {
    return (
      <SafeScreen style={[styles.safe, { backgroundColor: colors.canvas }]}>
        <ScrollView
          contentContainerStyle={styles.missingWrap}
          alwaysBounceVertical
          refreshControl={refreshControl}
        >
          <Text style={[styles.missingText, { color: colors.textSecondary }]}>
            {t('detail.notFound')}
          </Text>
          <AnoshButton label={t('detail.returnHome')} onPress={() => navigation.goBack()} />
        </ScrollView>
      </SafeScreen>
    );
  }

  const activeVariation = findVariation(product, selectedVariationId);
  const stockMeta = getStockMeta(activeVariation.stock);
  const saved = isWishlisted(product.id);
  const copy = getProductCopy(product);

  const uniqueBrands = useMemo(
    () => Array.from(new Set(product.variations.map((v) => v.brand))),
    [product.variations],
  );

  const handleSelectVariation = (variationId: string) => {
    setSelectedVariationId(variationId);
    const v = findVariation(product, variationId);
    if (v.stock > 0) {
      setQuantity((q) => Math.min(q, v.stock));
    } else {
      setQuantity(1);
    }
  };

  const handleSelectBrand = (brand: string) => {
    const matchSameVol = product.variations.find(
      (v) => v.brand === brand && v.volume === activeVariation.volume,
    );
    const matchAny = product.variations.find((v) => v.brand === brand);
    if (matchSameVol || matchAny) {
      handleSelectVariation((matchSameVol ?? matchAny)!.id);
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Check out ${product.name} (${activeVariation.volume}) on Anosh for ${formatCurrency(activeVariation.price)}!`,
      });
    } catch {
      showToast('Link Copied', product.name);
    }
  };

  const handleAddToCart = () => {
    const res = addToCart(product.id, activeVariation.id, quantity);
    if (res.ok) {
      setQuantity(1);
    }
  };

  const lineTotal = activeVariation.price * quantity;
  const isOutOfStock = activeVariation.stock <= 0;

  return (
    <SafeScreen
      edges={['top']}
      style={[styles.safe, { backgroundColor: colors.surface }]}
    >
      {/* Stitch Top Bar */}
      <View
        style={[
          styles.topBar,
          SHADOWS.card,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={styles.topIconBtn}
        >
          <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
        </Pressable>

        <AnoshLogo size="sm" hideIcon />

        <View style={styles.headerRight}>
          <Pressable
            onPress={handleShare}
            hitSlop={HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Share product"
            style={styles.topIconBtn}
          >
            <Ionicons
              name="share-social-outline"
              size={21}
              color={colors.textPrimary}
            />
          </Pressable>
          <Pressable
            onPress={() =>
              requireAuth(() => toggleWishlist(product.id), {
                title: t('guest.wishlistTitle'),
                message: t('guest.wishlistMsg'),
                icon: 'heart-outline',
              })
            }
            hitSlop={HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={
              saved ? 'Remove from wishlist' : 'Save to wishlist'
            }
            style={styles.topIconBtn}
          >
            <SpringPop trigger={saved}>
              <Ionicons
                name={saved ? 'heart' : 'heart-outline'}
                size={22}
                color={saved ? colors.danger : colors.textPrimary}
              />
            </SpringPop>
          </Pressable>
        </View>
      </View>

      <View style={[styles.flex, { backgroundColor: colors.canvas }]}>
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: 110 + insets.bottom },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          alwaysBounceVertical
          refreshControl={refreshControl}
        >
          {/* Product Showcase Gallery */}
          <RevealView delay={20} distance={14} scaleFrom={0.97} duration={300}>
            <View
              style={[
                styles.heroWrap,
                SHADOWS.card,
                { backgroundColor: colors.surface },
              ]}
            >
            <View
              style={[
                styles.heroInner,
                { backgroundColor: colors.surfaceBlueTint },
              ]}
            >
              <Image
                source={resolveMediaSource(product.imageKey, product.imageUrl)}
                style={styles.heroImage}
                contentFit="cover"
                cachePolicy="memory-disk"
                transition={120}
              />
              {product.badgeText ? (
                <View
                  style={[
                    styles.heroBadge,
                    { backgroundColor: colors.cyanLight },
                  ]}
                >
                  <Text
                    style={[styles.heroBadgeText, { color: colors.onCyan }]}
                  >
                    {product.badgeText}
                  </Text>
                </View>
              ) : null}
              <View
                style={[
                  styles.skuChip,
                  {
                    backgroundColor: isDark
                      ? 'rgba(15, 23, 42, 0.86)'
                      : 'rgba(255, 255, 255, 0.92)',
                  },
                ]}
              >
                <Text style={[styles.skuText, { color: colors.textSecondary }]}>
                  SKU: {activeVariation.sku}
                </Text>
              </View>
            </View>
          </View>
          </RevealView>

          <RevealView delay={90} distance={14} duration={320}>

          {/* Product Info Card */}
          <View
            style={[
              styles.infoCard,
              SHADOWS.card,
              { backgroundColor: colors.surface },
            ]}
          >
            <View style={styles.titleTopRow}>
              <Text style={[styles.brandLine, { color: colors.primaryDark }]}>
                Brand: {activeVariation.brand}
              </Text>
              <View
                style={[
                  styles.stockPill,
                  {
                    backgroundColor:
                      stockMeta.status === 'in_stock'
                        ? colors.cyanLight
                        : stockMeta.status === 'low_stock'
                        ? colors.primarySoft
                        : colors.dangerSoft,
                  },
                ]}
              >
                {stockMeta.status === 'in_stock' ? (
                  <LivePulseDot color={colors.primaryDark} size={6} />
                ) : (
                  <View
                    style={[
                      styles.stockDot,
                      {
                        backgroundColor:
                          stockMeta.status === 'out_of_stock'
                            ? colors.danger
                            : colors.primaryDark,
                      },
                    ]}
                  />
                )}
                <Text
                  style={[
                    styles.stockText,
                    {
                      color:
                        stockMeta.status === 'out_of_stock'
                          ? colors.onDangerSoft
                          : colors.onCyan,
                    },
                  ]}
                >
                  {stockMeta.label}
                </Text>
              </View>
            </View>

            <Text style={[styles.name, { color: colors.textPrimary }]}>
              {copy.name}
            </Text>

            <View style={styles.priceRatingRow}>
              <View style={styles.priceWrap}>
                <RiyalPrice
                  amount={activeVariation.price}
                  style={[styles.price, { color: colors.textPrimary }]}
                />
                <Text
                  style={[styles.priceUnit, { color: colors.textSecondary }]}
                >
                  / {activeVariation.volume} • {activeVariation.sizeLabel}
                </Text>
              </View>
            </View>
          </View>

          {/* Brand & Pack Variations Card */}
          <View
            style={[
              styles.infoCard,
              SHADOWS.card,
              { backgroundColor: colors.surface },
            ]}
          >
            <View style={styles.varHeaderRow}>
              <Text style={[styles.varLabel, { color: colors.textPrimary }]}>
                Brand
              </Text>
              <Text style={[styles.varActiveVal, { color: colors.primaryDark }]}>
                {activeVariation.brand}
              </Text>
            </View>
            <View style={styles.chipWrap}>
              {uniqueBrands.map((brand) => {
                const active = activeVariation.brand === brand;
                return (
                  <Pressable
                    key={brand}
                    onPress={() => handleSelectBrand(brand)}
                    style={[
                      styles.varBtn,
                      {
                        backgroundColor: active
                          ? colors.primary
                          : colors.surface,
                        borderColor: active
                          ? colors.primary
                          : colors.borderStrong,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.varBtnText,
                        { color: active ? '#FFFFFF' : colors.textPrimary },
                      ]}
                    >
                      {brand}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={[styles.varHeaderRow, { marginTop: 10 }]}>
              <Text style={[styles.varLabel, { color: colors.textPrimary }]}>
                Pack Quantity
              </Text>
              <Text style={[styles.varActiveVal, { color: colors.primaryDark }]}>
                {activeVariation.sizeLabel}
              </Text>
            </View>
            <View style={styles.packList}>
              {product.variations.map((v) => {
                const selected = v.id === activeVariation.id;
                const vOut = v.stock <= 0;
                return (
                  <Pressable
                    key={v.id}
                    onPress={() => handleSelectVariation(v.id)}
                    style={[
                      styles.packRow,
                      {
                        backgroundColor: selected
                          ? colors.primary
                          : colors.surface,
                        borderColor: selected
                          ? colors.primary
                          : colors.borderStrong,
                        opacity: vOut ? 0.6 : 1,
                      },
                    ]}
                  >
                    <View style={styles.packInfo}>
                      <Text
                        style={[
                          styles.packName,
                          {
                            color: selected ? '#FFFFFF' : colors.textPrimary,
                          },
                        ]}
                      >
                        {v.sizeLabel} ({v.volume})
                      </Text>
                      <Text
                        style={[
                          styles.packBrand,
                          {
                            color: selected ? '#FFE4E6' : colors.textSecondary,
                          },
                        ]}
                      >
                        {v.brand} •{' '}
                        {vOut
                          ? 'Out of Stock'
                          : v.stock <= 5
                          ? `Only ${v.stock} left`
                          : `${v.stock} in stock`}
                      </Text>
                    </View>
                    <RiyalPrice
                      amount={v.price}
                      style={[
                        styles.packPrice,
                        { color: selected ? '#FFFFFF' : colors.textPrimary },
                      ]}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* 2x2 Bento Highlights Grid (Stitch 03_product_details) */}
          <View style={styles.bentoGrid}>
            {BENTO_FEATURES.map((feat) => (
              <View key={feat.label} style={styles.bentoCell}>
                <View
                  style={[
                    styles.bentoCard,
                    SHADOWS.card,
                    { backgroundColor: colors.surface },
                  ]}
                >
                  <Ionicons
                    name={feat.icon}
                    size={22}
                    color={colors.primaryDark}
                  />
                  <Text
                    style={[styles.bentoLabel, { color: colors.textPrimary }]}
                  >
                    {feat.label}
                  </Text>
                </View>
              </View>
            ))}
          </View>

          {/* Product Description */}
          <View
            style={[
              styles.infoCard,
              SHADOWS.card,
              { backgroundColor: colors.surface },
            ]}
          >
            <Text style={[styles.blockTitle, { color: colors.textPrimary }]}>
              {t('detail.description')}
            </Text>
            <Text style={[styles.descText, { color: colors.textSecondary }]}>
              {copy.description}
            </Text>

            <View style={styles.highlightsList}>
              {product.highlights.map((item) => (
                <View key={item} style={styles.highlightRow}>
                  <Ionicons
                    name="checkmark-circle"
                    size={16}
                    color={colors.primary}
                  />
                  <Text
                    style={[styles.highlightText, { color: colors.textPrimary }]}
                  >
                    {item}
                  </Text>
                </View>
              ))}
            </View>
          </View>
          </RevealView>
        </ScrollView>
      </View>

      {/* Sticky Bottom Bar */}
      <RevealView delay={140} distance={18} duration={280}>
        <View
          style={[
            styles.stickyFooter,
            SHADOWS.elevated,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              paddingBottom: Math.max(insets.bottom, 12),
            },
          ]}
        >
        <View
          style={[
            styles.stepper,
            { backgroundColor: colors.surfaceBlueTint },
          ]}
        >
          <Pressable
            onPress={() => setQuantity((q) => Math.max(1, q - 1))}
            disabled={quantity <= 1 || isOutOfStock}
            hitSlop={HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Decrease quantity"
            style={styles.stepBtn}
          >
            <Ionicons
              name="remove"
              size={19}
              color={
                quantity <= 1 || isOutOfStock
                  ? colors.textTertiary
                  : colors.textPrimary
              }
            />
          </Pressable>
          <SpringPop trigger={quantity}>
            <Text style={[styles.qtyVal, { color: colors.textPrimary }]}>
              {isOutOfStock ? 0 : quantity}
            </Text>
          </SpringPop>
          <Pressable
            onPress={() =>
              setQuantity((q) => Math.min(activeVariation.stock, q + 1))
            }
            disabled={quantity >= activeVariation.stock || isOutOfStock}
            hitSlop={HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Increase quantity"
            style={styles.stepBtn}
          >
            <Ionicons
              name="add"
              size={19}
              color={
                quantity >= activeVariation.stock || isOutOfStock
                  ? colors.textTertiary
                  : colors.textPrimary
              }
            />
          </Pressable>
        </View>

        <View style={styles.footerCta}>
          <AnoshButton
            label={
              isOutOfStock
                ? t('common.outOfStock')
                : t('detail.addToCartPrice', { price: formatCurrency(lineTotal) })
            }
            icon={isOutOfStock ? 'ban-outline' : 'cart-outline'}
            disabled={isOutOfStock}
            onPress={handleAddToCart}
          />
        </View>
        </View>
      </RevealView>
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  missingWrap: {
    flexGrow: 1,
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  missingText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 15,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    height: 60,
    borderBottomWidth: 1,
  },
  topIconBtn: {
    width: 42,
    height: 42,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  scroll: {
    padding: 16,
    gap: 14,
  },
  heroWrap: {
    borderRadius: RADII.lg,
    padding: 12,
  },
  heroInner: {
    height: 260,
    borderRadius: RADII.md,
    overflow: 'hidden',
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  heroBadgeText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 11,
    fontWeight: '700',
  },
  skuChip: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  skuText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 11,
  },
  infoCard: {
    borderRadius: RADII.lg,
    padding: 16,
  },
  titleTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  brandLine: {
    fontFamily: FONTS.bodySemi,
    fontSize: 12.5,
    fontWeight: '600',
  },
  stockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  stockDot: {
    width: 6,
    height: 6,
    borderRadius: 99,
  },
  stockText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 11.5,
    fontWeight: '600',
  },
  name: {
    fontFamily: FONTS.displayBold,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  priceRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    flexWrap: 'wrap',
    gap: 8,
  },
  priceWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    flexWrap: 'wrap',
  },
  price: {
    fontFamily: FONTS.displayBold,
    fontSize: 25,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  priceUnit: {
    fontFamily: FONTS.body,
    fontSize: 12.5,
  },
  varHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  varLabel: {
    fontFamily: FONTS.bodySemi,
    fontSize: 14,
    fontWeight: '600',
  },
  varActiveVal: {
    fontFamily: FONTS.bodySemi,
    fontSize: 12.5,
    fontWeight: '600',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 6,
  },
  varBtn: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 14,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  varBtnText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 13.5,
    fontWeight: '600',
  },
  packList: {
    gap: 8,
  },
  packRow: {
    borderRadius: RADII.sm,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  packInfo: {
    flex: 1,
  },
  packName: {
    fontFamily: FONTS.bodySemi,
    fontSize: 13.5,
    fontWeight: '600',
  },
  packBrand: {
    fontFamily: FONTS.body,
    fontSize: 12,
    marginTop: 2,
  },
  packPrice: {
    fontFamily: FONTS.bodyBold,
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  bentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -5,
  },
  bentoCell: {
    width: '50%',
    padding: 5,
  },
  bentoCard: {
    borderRadius: RADII.md,
    padding: 14,
    alignItems: 'center',
    gap: 6,
  },
  bentoLabel: {
    fontFamily: FONTS.bodySemi,
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  blockTitle: {
    fontFamily: FONTS.displaySemi,
    fontSize: 17,
    fontWeight: '600',
    marginBottom: 8,
  },
  descText: {
    fontFamily: FONTS.body,
    fontSize: 14,
    lineHeight: 21,
  },
  highlightsList: {
    marginTop: 12,
    gap: 7,
  },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  highlightText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 13.5,
    flex: 1,
  },
  stickyFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADII.sm,
    padding: 4,
    gap: 4,
  },
  stepBtn: {
    width: 40,
    height: 40,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyVal: {
    fontFamily: FONTS.bodySemi,
    fontSize: 15.5,
    fontWeight: '600',
    minWidth: 28,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  footerCta: {
    flex: 1,
  },
});
