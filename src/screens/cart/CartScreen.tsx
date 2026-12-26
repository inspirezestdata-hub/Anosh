import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeScreen } from '../../components/SafeScreen';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { AnoshButton } from '../../components/AnoshButton';
import { AnoshLogo } from '../../components/AnoshLogo';
import { GuestAuthCard } from '../../components/GuestAuthCard';
import { getGlassTabClearance } from '../../components/LiquidGlassTabBar';
import {
  AnimatedProgressBar,
  FocusReveal,
  RevealView,
  SpringPop,
  triggerLayoutEase,
} from '../../components/Motion';
import { RiyalPrice } from '../../components/RiyalPrice';
import { useApp } from '../../context/AppContext';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { useLanguage } from '../../i18n/LanguageContext';
import { useAuthPrompt } from '../../navigation/AuthPromptContext';
import { useTheme } from '../../theme/ThemeContext';
import { FONTS, HIT_SLOP, RADII, SHADOWS } from '../../theme/tokens';
import { MainTabParamList, RootStackParamList } from '../../types';
import { resolveMediaSource } from '../../utils/imageRegistry';
import { findVariation, getStockMeta } from '../../utils/orderLogic';
import {
  formatCurrency,
  FREE_DELIVERY_THRESHOLD,
  MIN_ORDER_AMOUNT,
} from '../../utils/validation';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'CartTab'>,
  NativeStackScreenProps<RootStackParamList>
>;

type ActiveSegment = 'cart' | 'wishlist';

export const CartScreen: React.FC<Props> = ({ navigation }) => {
  const { colors } = useTheme();
  const { t, getProductCopy } = useLanguage();
  const { requireAuth } = useAuthPrompt();
  const insets = useSafeAreaInsets();
  const {
    currentUser,
    cart,
    cartTotals,
    isFirstOrderEligible,
    products,
    wishlist,
    updateCartQuantity,
    removeFromCart,
    toggleWishlist,
    moveWishlistToCart,
    isWishlisted,
  } = useApp();

  const [activeSegment, setActiveSegment] = useState<ActiveSegment>('cart');
  const { refreshControl } = usePullToRefresh();

  const savedProducts = useMemo(
    () => products.filter((p) => wishlist.includes(p.id)),
    [products, wishlist],
  );

  const freeDeliveryUnlocked = cartTotals.amountForFreeDelivery === 0;
  const isBelowMinimum =
    cartTotals.subtotal > 0 && cartTotals.subtotal < MIN_ORDER_AMOUNT;
  const remainingForMinimum = Math.max(
    0,
    Number((MIN_ORDER_AMOUNT - cartTotals.subtotal).toFixed(3)),
  );

  return (
    <SafeScreen
      edges={['top']}
      style={[styles.safe, { backgroundColor: colors.surface }]}
    >
      {/* Stitch Top Bar */}
      <View
        style={[
          styles.topBar,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <AnoshLogo size="sm" hideIcon />
        <Pressable
          onPress={() => {
            triggerLayoutEase();
            setActiveSegment((prev) => (prev === 'cart' ? 'wishlist' : 'cart'));
          }}
          hitSlop={HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel={`Switch to Wishlist (${savedProducts.length})`}
          style={({ pressed }) => [
            styles.headerWishBtn,
            {
              backgroundColor:
                activeSegment === 'wishlist'
                  ? colors.accentRedSoft
                  : pressed
                  ? colors.surfaceMuted
                  : colors.surfaceBlueTint,
            },
          ]}
        >
          <Ionicons
            name={activeSegment === 'wishlist' ? 'heart' : 'heart-outline'}
            size={20}
            color={
              activeSegment === 'wishlist'
                ? colors.accentRed
                : colors.primaryDark
            }
          />
          {savedProducts.length > 0 ? (
            <View
              style={[
                styles.headerWishBadge,
                { backgroundColor: colors.accentRed },
              ]}
            >
              <Text style={styles.headerWishBadgeText}>
                {savedProducts.length}
              </Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      <FocusReveal style={{ flex: 1, backgroundColor: colors.canvas }}>
        <ScrollView
          style={{ flex: 1, backgroundColor: colors.canvas }}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: getGlassTabClearance(insets.bottom) },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          alwaysBounceVertical
          refreshControl={refreshControl}
        >
        {/* Segmented Toggle: My Cart (X) & Wishlist (Y) */}
          <View
            style={[
              styles.segmentWrap,
              { backgroundColor: colors.surfaceBlueTint },
            ]}
          >
            <Pressable
              onPress={() => {
                triggerLayoutEase();
                setActiveSegment('cart');
              }}
              accessibilityRole="tab"
            accessibilityState={{ selected: activeSegment === 'cart' }}
            style={[
              styles.segmentTab,
              activeSegment === 'cart' && [
                styles.segmentTabActive,
                SHADOWS.card,
                { backgroundColor: colors.surface },
              ],
            ]}
          >
            <Ionicons
              name={activeSegment === 'cart' ? 'cart' : 'cart-outline'}
              size={18}
              color={
                activeSegment === 'cart'
                  ? colors.primaryDark
                  : colors.textSecondary
              }
            />
            <Text
              style={[
                styles.segmentText,
                {
                  color:
                    activeSegment === 'cart'
                      ? colors.primaryDark
                      : colors.textSecondary,
                },
              ]}
            >
              {t('cart.tabCart', { count: cartTotals.itemCount })}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              triggerLayoutEase();
              setActiveSegment('wishlist');
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeSegment === 'wishlist' }}
            style={[
              styles.segmentTab,
              activeSegment === 'wishlist' && [
                styles.segmentTabActive,
                SHADOWS.card,
                { backgroundColor: colors.surface },
              ],
            ]}
          >
            <Ionicons
              name={activeSegment === 'wishlist' ? 'heart' : 'heart-outline'}
              size={18}
              color={
                activeSegment === 'wishlist'
                  ? colors.primaryDark
                  : colors.textSecondary
              }
            />
            <Text
              style={[
                styles.segmentText,
                {
                  color:
                    activeSegment === 'wishlist'
                      ? colors.primaryDark
                      : colors.textSecondary,
                },
              ]}
            >
              {t('cart.tabSaved', { count: savedProducts.length })}
            </Text>
          </Pressable>
        </View>

        <RevealView triggerKey={activeSegment} distance={10} duration={240}>
          {activeSegment === 'cart' ? (
          cart.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                SHADOWS.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.emptyIconCircle,
                  { backgroundColor: colors.surfaceBlueTint },
                ]}
              >
                <Ionicons name="cart-outline" size={38} color={colors.primary} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                {t('cart.emptyTitle')}
              </Text>
              <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                {t('cart.emptySub')}
              </Text>
              <AnoshButton
                label={t('cart.exploreProducts')}
                icon="water-outline"
                pill
                onPress={() =>
                  navigation.navigate('MainTabs', { screen: 'CategoriesTab' })
                }
              />
            </View>
          ) : (
            <>
              {/* Minimum Order & Free Delivery Progress Banner */}
              <View
                style={[
                  styles.deliveryBanner,
                  {
                    backgroundColor: isBelowMinimum
                      ? colors.dangerSoft
                      : freeDeliveryUnlocked
                        ? colors.successSoft
                        : colors.surfaceBlueTint,
                    borderColor: isBelowMinimum
                      ? colors.dangerBorder
                      : freeDeliveryUnlocked
                        ? colors.successBorder
                        : colors.border,
                  },
                ]}
              >
                <View style={styles.deliveryBannerTop}>
                  <Ionicons
                    name={
                      isBelowMinimum
                        ? 'alert-circle-outline'
                        : freeDeliveryUnlocked
                          ? 'checkmark-circle'
                          : 'car-outline'
                    }
                    size={18}
                    color={
                      isBelowMinimum
                        ? colors.danger
                        : freeDeliveryUnlocked
                          ? colors.success
                          : colors.primaryDark
                    }
                  />
                  <Text
                    style={[
                      styles.deliveryBannerText,
                      {
                        color: isBelowMinimum
                          ? colors.danger
                          : freeDeliveryUnlocked
                            ? colors.success
                            : colors.textPrimary,
                      },
                    ]}
                  >
                    {isBelowMinimum
                      ? t('cart.minOrderRemaining', {
                          minimum: formatCurrency(MIN_ORDER_AMOUNT),
                          amount: formatCurrency(remainingForMinimum),
                        })
                      : freeDeliveryUnlocked
                        ? t('cart.freeUnlocked')
                        : t('cart.freeRemaining', {
                            amount: formatCurrency(
                              cartTotals.amountForFreeDelivery,
                            ),
                          })}
                  </Text>
                </View>
                <AnimatedProgressBar
                  progress={cartTotals.freeDeliveryProgress}
                  trackColor={colors.surface}
                  fillColor={
                    isBelowMinimum
                      ? colors.danger
                      : freeDeliveryUnlocked
                        ? colors.success
                        : colors.primary
                  }
                  height={6}
                />
              </View>

              {isFirstOrderEligible ? (
                <View
                  style={[
                    styles.deliveryBanner,
                    {
                      backgroundColor: colors.successSoft,
                      borderColor: colors.successBorder,
                    },
                  ]}
                >
                  <View style={styles.deliveryBannerTop}>
                    <Ionicons
                      name="gift-outline"
                      size={18}
                      color={colors.success}
                    />
                    <Text
                      style={[
                        styles.deliveryBannerText,
                        { color: colors.success },
                      ]}
                    >
                      {t('cart.firstOrderBadge')}
                    </Text>
                  </View>
                </View>
              ) : null}

              {/* Cart Items List */}
              <View style={styles.itemsList}>
                {cart.map((item) => {
                  const product = products.find((p) => p.id === item.productId);
                  if (!product) {
                    return null;
                  }
                  const variation = findVariation(product, item.variationId);
                  const lineTotal = variation.price * item.quantity;
                  const atMaxStock = item.quantity >= variation.stock;
                  const saved = isWishlisted(product.id);

                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.cartCard,
                        SHADOWS.card,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <Pressable
                        onPress={() =>
                          navigation.navigate('ProductDetail', {
                            productId: product.id,
                            variationId: variation.id,
                          })
                        }
                        style={[
                          styles.cartImageBox,
                          { backgroundColor: colors.surfaceBlueTint },
                        ]}
                        accessibilityLabel={`View ${product.name}`}
                      >
                        <Image
                          source={resolveMediaSource(product.imageKey, product.imageUrl)}
                          style={styles.cartImage}
                          contentFit="cover"
                          cachePolicy="memory-disk"
                          recyclingKey={item.id}
                        />
                      </Pressable>

                      <View style={styles.cartInfo}>
                        <View style={styles.cartTitleRow}>
                          <Pressable
                            style={styles.cartTitleWrap}
                            onPress={() =>
                              navigation.navigate('ProductDetail', {
                                productId: product.id,
                                variationId: variation.id,
                              })
                            }
                          >
                            <Text
                              style={[
                                styles.cartTitle,
                                { color: colors.textPrimary },
                              ]}
                              numberOfLines={1}
                            >
                              {getProductCopy(product).name}
                            </Text>
                            <Text
                              style={[
                                styles.cartVariant,
                                { color: colors.textSecondary },
                              ]}
                              numberOfLines={1}
                            >
                              {variation.sizeLabel} ({variation.volume}) •{' '}
                              {variation.brand}
                            </Text>
                          </Pressable>

                          <View style={styles.cardActionsMini}>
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
                                saved
                                  ? `Remove ${product.name} from wishlist`
                                  : `Save ${product.name} to wishlist`
                              }
                              style={styles.iconActionBtn}
                            >
                              <Ionicons
                                name={saved ? 'heart' : 'heart-outline'}
                                size={19}
                                color={
                                  saved ? colors.accentRed : colors.textTertiary
                                }
                              />
                            </Pressable>
                            <Pressable
                              onPress={() => removeFromCart(item.id)}
                              hitSlop={HIT_SLOP}
                              accessibilityRole="button"
                              accessibilityLabel={`Remove ${product.name} from cart`}
                              style={styles.iconActionBtn}
                            >
                              <Ionicons
                                name="trash-outline"
                                size={19}
                                color={colors.textTertiary}
                              />
                            </Pressable>
                          </View>
                        </View>

                        <View style={styles.cartBottomRow}>
                          <View>
                            <RiyalPrice
                              amount={lineTotal}
                              style={[
                                styles.lineTotal,
                                { color: colors.textPrimary },
                              ]}
                            />
                            {atMaxStock ? (
                              <Text
                                style={[
                                  styles.stockCapNote,
                                  { color: colors.danger },
                                ]}
                              >
                                Max stock ({variation.stock})
                              </Text>
                            ) : (
                              <RiyalPrice
                                amount={variation.price}
                                suffix=" each"
                                style={[
                                  styles.unitRate,
                                  { color: colors.textTertiary },
                                ]}
                              />
                            )}
                          </View>

                          {/* Stitch Stepper */}
                          <View
                            style={[
                              styles.stepperBox,
                              { backgroundColor: colors.surfaceBlueTint },
                            ]}
                          >
                            <Pressable
                              onPress={() =>
                                updateCartQuantity(item.id, item.quantity - 1)
                              }
                              hitSlop={HIT_SLOP}
                              accessibilityRole="button"
                              accessibilityLabel={`Decrease quantity of ${product.name}`}
                              style={[
                                styles.stepperDec,
                                SHADOWS.card,
                                { backgroundColor: colors.surface },
                              ]}
                            >
                              <Ionicons
                                name="remove"
                                size={16}
                                color={colors.textPrimary}
                              />
                            </Pressable>
                            <SpringPop trigger={item.quantity}>
                              <Text
                                style={[
                                  styles.stepperVal,
                                  { color: colors.textPrimary },
                                ]}
                              >
                                {item.quantity}
                              </Text>
                            </SpringPop>
                            <Pressable
                              onPress={() =>
                                updateCartQuantity(item.id, item.quantity + 1)
                              }
                              disabled={atMaxStock}
                              hitSlop={HIT_SLOP}
                              accessibilityRole="button"
                              accessibilityLabel={`Increase quantity of ${product.name}`}
                              style={[
                                styles.stepperInc,
                                {
                                  backgroundColor: atMaxStock
                                    ? colors.surfaceMuted
                                    : colors.primary,
                                },
                              ]}
                            >
                              <Ionicons
                                name="add"
                                size={16}
                                color={
                                  atMaxStock
                                    ? colors.textTertiary
                                    : colors.textOnPrimary
                                }
                              />
                            </Pressable>
                          </View>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>

              {/* Order Total Breakdown Card */}
              <View
                style={[
                  styles.summaryCard,
                  SHADOWS.card,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text
                  style={[styles.summaryHeading, { color: colors.textPrimary }]}
                >
                  {t('cart.orderSummary')}
                </Text>

                <View style={styles.summaryRows}>
                  <View style={styles.summaryRow}>
                    <Text
                      style={[
                        styles.summaryLabel,
                        { color: colors.textSecondary },
                      ]}
                    >
                      {t('cart.subtotal')} ({cartTotals.itemCount})
                    </Text>
                    <RiyalPrice
                      amount={cartTotals.subtotal}
                      style={[
                        styles.summaryVal,
                        { color: colors.textPrimary },
                      ]}
                    />
                  </View>

                  <View style={styles.summaryRow}>
                    <Text
                      style={[
                        styles.summaryLabel,
                        { color: colors.textSecondary },
                      ]}
                    >
                      {t('cart.deliveryFee')}
                    </Text>
                    {cartTotals.deliveryFee === 0 ? (
                      <Text
                        style={[
                          styles.summaryVal,
                          { color: colors.primary },
                        ]}
                      >
                        {t('common.free')}
                      </Text>
                    ) : (
                      <RiyalPrice
                        amount={cartTotals.deliveryFee}
                        style={[
                          styles.summaryVal,
                          { color: colors.textPrimary },
                        ]}
                      />
                    )}
                  </View>

                  {cartTotals.savings > 0 ? (
                    <View style={styles.summaryRow}>
                      <Text
                        style={[
                          styles.summaryLabel,
                          { color: colors.textSecondary },
                        ]}
                      >
                        {t('cart.bundleSavings')}
                      </Text>
                      <RiyalPrice
                        amount={cartTotals.savings}
                        prefix="-"
                        style={[styles.summaryVal, { color: colors.success }]}
                      />
                    </View>
                  ) : null}

                  {cartTotals.firstOrderDiscount > 0 ? (
                    <View style={styles.summaryRow}>
                      <Text
                        style={[
                          styles.summaryLabel,
                          { color: colors.success, fontWeight: '700' },
                        ]}
                      >
                        {t('cart.firstOrderDiscount')}
                      </Text>
                      <RiyalPrice
                        amount={cartTotals.firstOrderDiscount}
                        prefix="-"
                        style={[styles.summaryVal, { color: colors.success }]}
                      />
                    </View>
                  ) : null}

                  <View
                    style={[
                      styles.summaryDivider,
                      { backgroundColor: colors.border },
                    ]}
                  />

                  <View style={styles.summaryRow}>
                    <Text
                      style={[
                        styles.grandLabel,
                        { color: colors.textPrimary },
                      ]}
                    >
                      {t('cart.total')}
                    </Text>
                    <RiyalPrice
                      amount={cartTotals.total}
                      style={[
                        styles.grandValue,
                        { color: colors.primaryDark },
                      ]}
                    />
                  </View>
                </View>

                {isBelowMinimum ? (
                  <View
                    style={[
                      styles.minOrderHintBox,
                      {
                        backgroundColor: colors.dangerSoft,
                        borderColor: colors.dangerBorder,
                      },
                    ]}
                  >
                    <Ionicons
                      name="alert-circle"
                      size={17}
                      color={colors.danger}
                    />
                    <Text
                      style={[
                        styles.minOrderHintText,
                        { color: colors.danger },
                      ]}
                    >
                      {t('cart.minOrderNotice', {
                        minimum: formatCurrency(MIN_ORDER_AMOUNT),
                        amount: formatCurrency(remainingForMinimum),
                      })}
                    </Text>
                  </View>
                ) : null}

                <AnoshButton
                  label={
                    currentUser
                      ? t('cart.proceedCheckout')
                      : t('guest.checkoutTitle')
                  }
                  iconRight="arrow-forward"
                  disabled={isBelowMinimum}
                  onPress={() =>
                    requireAuth(() => navigation.navigate('Checkout'), {
                      title: t('guest.checkoutTitle'),
                      message: t('guest.checkoutMsg'),
                      confirmLabel: t('guest.signInCta'),
                      icon: 'bag-check-outline',
                      redirectTo: { screen: 'Checkout' },
                      promptReason: t('guest.checkoutReason'),
                    })
                  }
                  style={styles.checkoutBtn}
                />

                {!currentUser && !isBelowMinimum ? (
                  <Text
                    style={[
                      styles.guestCheckoutHint,
                      { color: colors.textSecondary },
                    ]}
                  >
                    {t('guest.checkoutHint')}
                  </Text>
                ) : null}

                {isBelowMinimum ? (
                  <AnoshButton
                    label={t('cart.addMoreItems')}
                    icon="add-circle-outline"
                    variant="soft"
                    onPress={() => navigation.navigate('CategoriesTab')}
                  />
                ) : null}
              </View>
            </>
          )
        ) : /* WISHLIST VIEW */
        !currentUser ? (
          <GuestAuthCard
            icon="heart-outline"
            title={t('guest.wishlistTitle')}
            message={t('guest.wishlistMsg')}
          />
        ) : savedProducts.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              SHADOWS.card,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.emptyIconCircle,
                { backgroundColor: colors.accentRedSoft },
              ]}
            >
              <Ionicons
                name="heart-outline"
                size={36}
                color={colors.accentRed}
              />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
              No Favourites Saved Yet
            </Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
              Tap the heart icon on any packaged water or soft drink to keep it
              handy for one-tap reordering.
            </Text>
            <AnoshButton
              label="Browse Catalog"
              icon="grid-outline"
              pill
              onPress={() =>
                navigation.navigate('MainTabs', { screen: 'CategoriesTab' })
              }
            />
          </View>
        ) : (
          <View style={styles.wishlistGrid}>
            {savedProducts.map((prod) => {
              const variation = findVariation(prod);
              const stockMeta = getStockMeta(variation.stock);

              return (
                <View
                  key={prod.id}
                  style={[
                    styles.wishCard,
                    SHADOWS.card,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Pressable
                    onPress={() =>
                      navigation.navigate('ProductDetail', {
                        productId: prod.id,
                      })
                    }
                    style={[
                      styles.wishImageWrap,
                      { backgroundColor: colors.surfaceBlueTint },
                    ]}
                  >
                    <Image
                      source={resolveMediaSource(prod.imageKey, prod.imageUrl)}
                      style={styles.wishImage}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                      recyclingKey={prod.id}
                    />
                    <Pressable
                      onPress={() => toggleWishlist(prod.id)}
                      hitSlop={HIT_SLOP}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${prod.name} from wishlist`}
                      style={[
                        styles.wishHeartBtn,
                        SHADOWS.card,
                        { backgroundColor: colors.surface },
                      ]}
                    >
                      <Ionicons
                        name="heart"
                        size={15}
                        color={colors.accentRed}
                      />
                    </Pressable>
                  </Pressable>

                  <View style={styles.wishBody}>
                    <Text
                      style={[styles.wishTitle, { color: colors.textPrimary }]}
                      numberOfLines={1}
                    >
                      {getProductCopy(prod).name}
                    </Text>
                    <Text
                      style={[
                        styles.wishMeta,
                        { color: colors.textSecondary },
                      ]}
                      numberOfLines={1}
                    >
                      {variation.sizeLabel} • {variation.volume}
                    </Text>

                    <View style={styles.wishPriceRow}>
                      <RiyalPrice
                        amount={variation.price}
                        style={[
                          styles.wishPrice,
                          { color: colors.textPrimary },
                        ]}
                      />
                      <Text
                        style={[
                          styles.wishStock,
                          {
                            color:
                              stockMeta.status === 'out_of_stock'
                                ? colors.danger
                                : colors.success,
                          },
                        ]}
                      >
                        {stockMeta.status === 'out_of_stock'
                          ? t('common.outOfStock')
                          : t('common.inStock')}
                      </Text>
                    </View>

                    <AnoshButton
                      label={t('common.addToCart')}
                      icon="cart-outline"
                      compact
                      disabled={variation.stock <= 0}
                      onPress={() => {
                        triggerLayoutEase();
                        moveWishlistToCart(prod.id);
                      }}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        )}
        </RevealView>
      </ScrollView>
      </FocusReveal>
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  headerWishBtn: {
    width: 44,
    height: 44,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerWishBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 17,
    height: 17,
    borderRadius: RADII.pill,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerWishBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontFamily: FONTS.bodyBold,
    fontVariant: ['tabular-nums'],
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 16,
  },
  segmentWrap: {
    flexDirection: 'row',
    borderRadius: RADII.md,
    padding: 5,
    gap: 6,
  },
  segmentTab: {
    flex: 1,
    minHeight: 46,
    borderRadius: RADII.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  segmentTabActive: {},
  segmentText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 13.5,
    fontVariant: ['tabular-nums'],
  },
  emptyCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
  },
  emptyIconCircle: {
    width: 78,
    height: 78,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 20,
    textAlign: 'center',
  },
  emptySub: {
    fontFamily: FONTS.body,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 4,
  },
  deliveryBanner: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  deliveryBannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  deliveryBannerText: {
    flex: 1,
    fontFamily: FONTS.bodySemi,
    fontSize: 12.5,
  },
  progressTrack: {
    height: 6,
    borderRadius: RADII.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: RADII.pill,
  },
  itemsList: {
    gap: 12,
  },
  cartCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 11,
    flexDirection: 'row',
    gap: 11,
    alignItems: 'center',
  },
  cartImageBox: {
    width: 72,
    height: 72,
    borderRadius: RADII.md,
    overflow: 'hidden',
  },
  cartImage: {
    width: '100%',
    height: '100%',
  },
  cartInfo: {
    flex: 1,
    gap: 7,
  },
  cartTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 6,
  },
  cartTitleWrap: {
    flex: 1,
    gap: 2,
  },
  cartTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 15,
  },
  cartVariant: {
    fontFamily: FONTS.body,
    fontSize: 12,
  },
  cardActionsMini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginRight: -4,
    marginTop: -4,
  },
  iconActionBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  lineTotal: {
    fontFamily: FONTS.displayExtra,
    fontSize: 17,
    fontVariant: ['tabular-nums'],
  },
  unitRate: {
    fontFamily: FONTS.body,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  stockCapNote: {
    fontFamily: FONTS.bodySemi,
    fontSize: 11,
  },
  stepperBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADII.md,
    padding: 4,
    gap: 4,
  },
  stepperDec: {
    width: 30,
    height: 30,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperVal: {
    minWidth: 24,
    textAlign: 'center',
    fontFamily: FONTS.bodyBold,
    fontSize: 13.5,
    fontVariant: ['tabular-nums'],
  },
  stepperInc: {
    width: 30,
    height: 30,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  summaryHeading: {
    fontFamily: FONTS.displayBold,
    fontSize: 18,
  },
  summaryRows: {
    gap: 10,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontFamily: FONTS.body,
    fontSize: 14,
  },
  summaryVal: {
    fontFamily: FONTS.bodyBold,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  summaryDivider: {
    height: 1,
    marginVertical: 4,
  },
  grandLabel: {
    fontFamily: FONTS.displayBold,
    fontSize: 16,
  },
  grandValue: {
    fontFamily: FONTS.displayExtra,
    fontSize: 22,
    fontVariant: ['tabular-nums'],
  },
  checkoutBtn: {
    marginTop: 4,
  },
  minOrderHintBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  minOrderHintText: {
    flex: 1,
    fontFamily: FONTS.bodySemi,
    fontSize: 12.5,
    lineHeight: 17,
  },
  guestCheckoutHint: {
    fontFamily: FONTS.body,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 6,
  },
  wishlistGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  wishCard: {
    width: '48.2%',
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 8,
    gap: 7,
  },
  wishImageWrap: {
    height: 98,
    borderRadius: RADII.md,
    overflow: 'hidden',
    position: 'relative',
  },
  wishImage: {
    width: '100%',
    height: '100%',
  },
  wishHeartBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 28,
    height: 28,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wishBody: {
    gap: 3,
  },
  wishTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 13,
  },
  wishMeta: {
    fontFamily: FONTS.body,
    fontSize: 11,
  },
  wishPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 1,
    marginBottom: 2,
  },
  wishPrice: {
    fontFamily: FONTS.displayExtra,
    fontSize: 14.5,
    fontVariant: ['tabular-nums'],
  },
  wishStock: {
    fontFamily: FONTS.bodySemi,
    fontSize: 11,
  },
});
