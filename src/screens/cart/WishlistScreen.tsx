import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeScreen } from '../../components/SafeScreen';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { AnoshButton } from '../../components/AnoshButton';
import { GuestAuthCard } from '../../components/GuestAuthCard';
import { RevealView, triggerLayoutEase } from '../../components/Motion';
import { RiyalPrice } from '../../components/RiyalPrice';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useApp } from '../../context/AppContext';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { useLanguage } from '../../i18n/LanguageContext';
import { useTheme } from '../../theme/ThemeContext';
import { FONTS, HIT_SLOP, RADII, SHADOWS } from '../../theme/tokens';
import { RootStackParamList } from '../../types';
import { resolveMediaSource } from '../../utils/imageRegistry';
import { findVariation, getStockMeta } from '../../utils/orderLogic';

type Props = NativeStackScreenProps<RootStackParamList, 'Wishlist'>;

export const WishlistScreen: React.FC<Props> = ({ navigation }) => {
  const { colors } = useTheme();
  const { t, getProductCopy } = useLanguage();
  const { currentUser, products, wishlist, toggleWishlist, moveWishlistToCart } = useApp();
  const { refreshControl } = usePullToRefresh();

  const savedProducts = products.filter((p) => wishlist.includes(p.id));

  return (
    <SafeScreen style={[styles.safe, { backgroundColor: colors.surface }]}>
      <ScreenHeader
        title={t('cart.wishlistTitle')}
        subtitle={
          savedProducts.length === 1
            ? t('wishlist.savedCount_one')
            : t('wishlist.savedCount_many', { count: savedProducts.length })
        }
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        style={{ flex: 1, backgroundColor: colors.canvas }}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        alwaysBounceVertical
        refreshControl={refreshControl}
      >
        {!currentUser ? (
          <GuestAuthCard
            icon="heart-outline"
            title={t('guest.wishlistTitle')}
            message={t('guest.wishlistMsg')}
            redirectTo={{ screen: 'Wishlist' }}
            onContinueBrowsing={() => navigation.goBack()}
          />
        ) : savedProducts.length === 0 ? (
          <RevealView delay={40} distance={14} scaleFrom={0.98}>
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
                styles.emptyIcon,
                { backgroundColor: colors.accentRedSoft },
              ]}
            >
              <Ionicons
                name="heart-outline"
                size={34}
                color={colors.accentRed}
              />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
              {t('wishlist.emptyTitle')}
            </Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
              {t('wishlist.emptySub')}
            </Text>
            <AnoshButton
              label={t('home.exploreCatalog')}
              icon="water-outline"
              pill
              onPress={() =>
                navigation.navigate('MainTabs', { screen: 'CategoriesTab' })
              }
            />
          </View>
          </RevealView>
        ) : (
          <View style={styles.grid}>
            {savedProducts.map((prod, idx) => {
              const variation = findVariation(prod);
              const stockMeta = getStockMeta(variation.stock);
              const copy = getProductCopy(prod);

              return (
                <RevealView
                  key={prod.id}
                  delay={Math.min(idx, 6) * 50}
                  distance={14}
                  scaleFrom={0.98}
                  style={styles.cardSlot}
                >
                  <View
                    style={[
                      styles.card,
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
                      styles.imageBox,
                      { backgroundColor: colors.surfaceBlueTint },
                    ]}
                  >
                    <Image
                      source={resolveMediaSource(prod.imageKey, prod.imageUrl)}
                      style={styles.image}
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
                        styles.heartBtn,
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

                  <View style={styles.info}>
                    <Text
                      style={[styles.name, { color: colors.textPrimary }]}
                      numberOfLines={1}
                    >
                      {copy.name}
                    </Text>
                    <Text
                      style={[styles.meta, { color: colors.textSecondary }]}
                      numberOfLines={1}
                    >
                      {variation.sizeLabel} • {variation.volume}
                    </Text>

                    <View style={styles.priceRow}>
                      <RiyalPrice
                        amount={variation.price}
                        style={[styles.price, { color: colors.textPrimary }]}
                      />
                      <Text
                        style={[
                          styles.stockText,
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
                </RevealView>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 32 },
  emptyCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 12,
    marginTop: 24,
  },
  emptyIcon: {
    width: 74,
    height: 74,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 19,
  },
  emptySub: {
    fontFamily: FONTS.body,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  cardSlot: {
    width: '48.2%',
  },
  card: {
    width: '100%',
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 8,
    gap: 7,
  },
  imageBox: {
    height: 98,
    borderRadius: RADII.md,
    overflow: 'hidden',
    position: 'relative',
  },
  image: { width: '100%', height: '100%' },
  heartBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 28,
    height: 28,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: { gap: 3 },
  name: {
    fontFamily: FONTS.displayBold,
    fontSize: 13,
  },
  meta: {
    fontFamily: FONTS.body,
    fontSize: 11,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 1,
    marginBottom: 2,
  },
  price: {
    fontFamily: FONTS.displayExtra,
    fontSize: 14.5,
    fontVariant: ['tabular-nums'],
  },
  stockText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 11,
  },
});
