import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps, useIsFocused } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeScreen } from '../../components/SafeScreen';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { AnoshButton } from '../../components/AnoshButton';
import { AnoshLogo } from '../../components/AnoshLogo';
import { CategoryCardGrid } from '../../components/CategoryCard';
import { LanguageSwitch } from '../../components/LanguageSwitch';
import { getGlassTabClearance } from '../../components/LiquidGlassTabBar';
import {
  AnimatedPressable,
  FocusReveal,
  LivePulseDot,
  RevealView,
  triggerLayoutEase,
} from '../../components/Motion';
import { ProductCard } from '../../components/ProductCard';
import { useApp } from '../../context/AppContext';
import { LAUNCH_BANNERS, PROMO_BANNERS } from '../../data/catalog';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { useLanguage } from '../../i18n/LanguageContext';
import { TranslationKey } from '../../i18n/translations';
import { useAuthPrompt } from '../../navigation/AuthPromptContext';
import { useTheme } from '../../theme/ThemeContext';
import { FONTS, HIT_SLOP, RADII, SHADOWS } from '../../theme/tokens';
import {
  MainTabParamList,
  Product,
  PromoBanner,
  RootStackParamList,
} from '../../types';
import { IMAGE_REGISTRY, resolveMediaSource } from '../../utils/imageRegistry';
import {
  getAddressAreaLabel,
  getOrderStatusLabel,
  isActiveOrderStatus,
} from '../../utils/orderLogic';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'HomeTab'>,
  NativeStackScreenProps<RootStackParamList>
>;

const SCREEN_WIDTH = Dimensions.get('window').width;
const BANNER_WIDTH = Math.min(SCREEN_WIDTH - 40, 500);
const BANNER_GAP = 14;
const HERO_RED = '#9E1B2A';

function useBannerAutoScroll(params: {
  count: number;
  setActiveIndex: React.Dispatch<React.SetStateAction<number>>;
  scrollRef: React.RefObject<React.ComponentRef<typeof ScrollView> | null>;
  intervalMs: number;
  enabled: boolean;
}) {
  const { count, setActiveIndex, scrollRef, intervalMs, enabled } = params;
  const pausedRef = useRef(false);

  useEffect(() => {
    if (!enabled || count <= 1) return;
    const timer = setInterval(() => {
      if (pausedRef.current) return;
      setActiveIndex((prev) => {
        const next = (prev + 1) % count;
        scrollRef.current?.scrollTo({
          x: next * (BANNER_WIDTH + BANNER_GAP),
          animated: true,
        });
        return next;
      });
    }, intervalMs);
    return () => clearInterval(timer);
  }, [count, enabled, intervalMs, scrollRef, setActiveIndex]);

  return useMemo(
    () => ({
      onScrollBeginDrag: () => {
        pausedRef.current = true;
      },
      onScrollEndDrag: () => {
        pausedRef.current = false;
      },
      onMomentumScrollEnd: () => {
        pausedRef.current = false;
      },
    }),
    [],
  );
}

interface HomeCarouselDotsProps {
  items: PromoBanner[];
  activeIdx: number;
  scrollRef: React.RefObject<React.ComponentRef<typeof ScrollView> | null>;
  onSelectIndex: (idx: number) => void;
  labelPrefix: string;
}

const HomeCarouselDots: React.FC<HomeCarouselDotsProps> = memo(
  ({ items, activeIdx, scrollRef, onSelectIndex, labelPrefix }) => {
    const { colors } = useTheme();
    return (
      <View style={styles.dotsRow}>
        {items.map((item, idx) => (
          <Pressable
            key={item.id}
            onPress={() => {
              onSelectIndex(idx);
              scrollRef.current?.scrollTo({
                x: idx * (BANNER_WIDTH + BANNER_GAP),
                animated: true,
              });
            }}
            accessibilityRole="button"
            accessibilityLabel={`Show ${labelPrefix} ${idx + 1}`}
            style={[
              styles.dot,
              {
                width: activeIdx === idx ? 20 : 6,
                backgroundColor:
                  activeIdx === idx ? colors.primary : colors.borderStrong,
              },
            ]}
          />
        ))}
      </View>
    );
  },
);

const HomePromoCarousel: React.FC<{
  banners: PromoBanner[];
  isFocused: boolean;
  onPressBanner: (banner: PromoBanner) => void;
}> = memo(({ banners, isFocused, onPressBanner }) => {
  const { colors } = useTheme();
  const { t, isRTL, getBannerCopy } = useLanguage();
  const [bannerIndex, setBannerIndex] = useState(0);
  const bannerScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(
    null,
  );

  const promoAutoScrollHandlers = useBannerAutoScroll({
    count: banners.length,
    setActiveIndex: setBannerIndex,
    scrollRef: bannerScrollRef,
    intervalMs: 4200,
    enabled: isFocused,
  });

  const handleBannerScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const idx = Math.round(
        e.nativeEvent.contentOffset.x / (BANNER_WIDTH + BANNER_GAP),
      );
      if (idx >= 0 && idx < banners.length) {
        setBannerIndex((prev) => (prev === idx ? prev : idx));
      }
    },
    [banners.length],
  );

  if (banners.length === 0) return null;

  return (
    <RevealView delay={70} distance={14} style={styles.sectionBlock}>
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
          {t('home.curatedOffers')}
        </Text>
        <HomeCarouselDots
          items={banners}
          activeIdx={bannerIndex}
          scrollRef={bannerScrollRef}
          onSelectIndex={setBannerIndex}
          labelPrefix="offer"
        />
      </View>

      <ScrollView
        ref={bannerScrollRef}
        horizontal
        pagingEnabled={false}
        decelerationRate="fast"
        snapToInterval={BANNER_WIDTH + BANNER_GAP}
        showsHorizontalScrollIndicator={false}
        onScroll={handleBannerScroll}
        {...promoAutoScrollHandlers}
        scrollEventThrottle={16}
        style={{ direction: 'ltr' }}
        contentContainerStyle={styles.bannerScroll}
      >
        {banners.map((banner) => {
          const isRedTone = banner.tone === 'red';
          const cardBg = isRedTone ? '#9E1B2A' : '#0E3B66';
          const accentColor = isRedTone ? '#9E1B2A' : '#0369A1';
          const bannerCopy = getBannerCopy(banner);
          return (
            <AnimatedPressable
              key={banner.id}
              scaleTo={0.98}
              onPress={() => onPressBanner(banner)}
              accessibilityRole="button"
              accessibilityLabel={`${bannerCopy.title}. ${bannerCopy.ctaLabel}`}
              style={[
                styles.bannerCard,
                SHADOWS.elevated,
                {
                  width: BANNER_WIDTH,
                  backgroundColor: cardBg,
                  direction: isRTL ? 'rtl' : 'ltr',
                },
              ]}
            >
              <View
                pointerEvents="none"
                style={[
                  styles.bannerOrb,
                  {
                    backgroundColor: isRedTone
                      ? 'rgba(255, 228, 230, 0.14)'
                      : 'rgba(56, 189, 248, 0.18)',
                  },
                ]}
              />

              <View style={styles.bannerSplitRow}>
                <View style={styles.bannerTextCol}>
                  <View
                    style={[
                      styles.bannerBadge,
                      {
                        backgroundColor: isRedTone
                          ? colors.primarySoft
                          : colors.cyanLight,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.bannerBadgeText,
                        {
                          color: isRedTone
                            ? colors.onPrimaryFixed
                            : colors.onCyan,
                        },
                      ]}
                    >
                      {bannerCopy.badge}
                    </Text>
                  </View>

                  <Text style={styles.bannerTitle} numberOfLines={2}>
                    {bannerCopy.title}
                  </Text>

                  <View style={styles.bannerCta}>
                    <Text
                      style={[styles.bannerCtaText, { color: accentColor }]}
                    >
                      {bannerCopy.ctaLabel}
                    </Text>
                    <Ionicons
                      name={isRTL ? 'arrow-back' : 'arrow-forward'}
                      size={13}
                      color={accentColor}
                    />
                  </View>
                </View>

                <View style={styles.bannerMediaFrame}>
                  <Image
                    source={resolveMediaSource(banner.imageKey, banner.imageUrl)}
                    style={styles.bannerMediaImg}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                    recyclingKey={banner.id}
                  />
                </View>
              </View>
            </AnimatedPressable>
          );
        })}
      </ScrollView>
    </RevealView>
  );
});

const HomeLaunchCarousel: React.FC<{
  banners: PromoBanner[];
  isFocused: boolean;
  onPressBanner: (banner: PromoBanner) => void;
}> = memo(({ banners, isFocused, onPressBanner }) => {
  const { colors } = useTheme();
  const { t, isRTL, getBannerCopy } = useLanguage();
  const [launchBannerIndex, setLaunchBannerIndex] = useState(0);
  const launchScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(
    null,
  );

  const launchAutoScrollHandlers = useBannerAutoScroll({
    count: banners.length,
    setActiveIndex: setLaunchBannerIndex,
    scrollRef: launchScrollRef,
    intervalMs: 5200,
    enabled: isFocused,
  });

  const handleLaunchScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const idx = Math.round(
        e.nativeEvent.contentOffset.x / (BANNER_WIDTH + BANNER_GAP),
      );
      if (idx >= 0 && idx < banners.length) {
        setLaunchBannerIndex((prev) => (prev === idx ? prev : idx));
      }
    },
    [banners.length],
  );

  if (banners.length === 0) return null;

  return (
    <RevealView delay={160} distance={14} style={styles.sectionBlock}>
      <View style={styles.sectionHeader}>
        <View style={styles.launchHeaderTitleRow}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            {t('home.whatsNew')}
          </Text>
          <View
            style={[
              styles.launchSectionTag,
              { backgroundColor: colors.primarySoft },
            ]}
          >
            <Text
              style={[
                styles.launchSectionTagText,
                { color: colors.primaryDark },
              ]}
            >
              {t('home.launchesTag')}
            </Text>
          </View>
        </View>
        <HomeCarouselDots
          items={banners}
          activeIdx={launchBannerIndex}
          scrollRef={launchScrollRef}
          onSelectIndex={setLaunchBannerIndex}
          labelPrefix="new launch banner"
        />
      </View>

      <ScrollView
        ref={launchScrollRef}
        horizontal
        pagingEnabled={false}
        decelerationRate="fast"
        snapToInterval={BANNER_WIDTH + BANNER_GAP}
        showsHorizontalScrollIndicator={false}
        onScroll={handleLaunchScroll}
        {...launchAutoScrollHandlers}
        scrollEventThrottle={16}
        style={{ direction: 'ltr' }}
        contentContainerStyle={styles.bannerScroll}
      >
        {banners.map((banner) => {
          const isRedTone = banner.tone === 'red';
          const cardBg = isRedTone ? '#9E1B2A' : '#0E3B66';
          const accentColor = isRedTone ? '#9E1B2A' : '#0369A1';
          const bannerCopy = getBannerCopy(banner);
          return (
            <AnimatedPressable
              key={banner.id}
              scaleTo={0.98}
              onPress={() => onPressBanner(banner)}
              accessibilityRole="button"
              accessibilityLabel={`${bannerCopy.badge}: ${bannerCopy.title}. ${bannerCopy.ctaLabel}`}
              style={[
                styles.launchBannerCard,
                SHADOWS.elevated,
                {
                  width: BANNER_WIDTH,
                  backgroundColor: cardBg,
                  direction: isRTL ? 'rtl' : 'ltr',
                },
              ]}
            >
              <View
                pointerEvents="none"
                style={[
                  styles.launchBannerOrb,
                  {
                    backgroundColor: isRedTone
                      ? 'rgba(255, 228, 230, 0.14)'
                      : 'rgba(56, 189, 248, 0.18)',
                  },
                ]}
              />

              <View style={styles.bannerSplitRow}>
                <View style={styles.launchTextCol}>
                  <View
                    style={[
                      styles.launchBadge,
                      {
                        backgroundColor: isRedTone
                          ? colors.primarySoft
                          : colors.cyanLight,
                      },
                    ]}
                  >
                    <LivePulseDot color={accentColor} size={5} />
                    <Text
                      style={[
                        styles.bannerBadgeText,
                        {
                          color: isRedTone
                            ? colors.onPrimaryFixed
                            : colors.onCyan,
                        },
                      ]}
                    >
                      {bannerCopy.badge}
                    </Text>
                  </View>

                  <Text style={styles.launchTitle} numberOfLines={1}>
                    {bannerCopy.title}
                  </Text>
                  <Text style={styles.launchSubtitle} numberOfLines={2}>
                    {bannerCopy.subtitle}
                  </Text>

                  <View style={styles.launchCta}>
                    <Text
                      style={[styles.bannerCtaText, { color: accentColor }]}
                    >
                      {bannerCopy.ctaLabel}
                    </Text>
                    <Ionicons
                      name={isRTL ? 'arrow-back' : 'arrow-forward'}
                      size={13}
                      color={accentColor}
                    />
                  </View>
                </View>

                <View style={styles.launchMediaFrame}>
                  <Image
                    source={resolveMediaSource(banner.imageKey, banner.imageUrl)}
                    style={styles.bannerMediaImg}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                    recyclingKey={banner.id}
                  />
                </View>
              </View>
            </AnimatedPressable>
          );
        })}
      </ScrollView>
    </RevealView>
  );
});

const CHIP_ICON_BY_ID: Record<string, keyof typeof Ionicons.glyphMap> = {
  all: 'apps-outline',
  water: 'water-outline',
  sparkling_water: 'sparkles-outline',
  still_water: 'flask-outline',
  soft_drinks: 'wine-outline',
  juices: 'nutrition-outline',
  cakes_bakes: 'cafe-outline',
  tissue: 'layers-outline',
  baby_care: 'happy-outline',
  offers: 'pricetag-outline',
};

const QUICK_CHIPS: {
  id: string;
  labelKey: TranslationKey;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { id: 'all', labelKey: 'home.chipAll', icon: 'apps-outline' },
  { id: 'water', labelKey: 'home.chipWater', icon: 'water-outline' },
  { id: 'sparkling_water', labelKey: 'home.chipSparkling', icon: 'sparkles-outline' },
  { id: 'still_water', labelKey: 'home.chipStill', icon: 'flask-outline' },
  { id: 'soft_drinks', labelKey: 'home.chipSoftdrinks', icon: 'wine-outline' },
  { id: 'juices', labelKey: 'home.chipJuices', icon: 'nutrition-outline' },
  { id: 'cakes_bakes', labelKey: 'home.chipCakes', icon: 'cafe-outline' },
  { id: 'tissue', labelKey: 'home.chipTissue', icon: 'layers-outline' },
  { id: 'baby_care', labelKey: 'home.chipBabyCare', icon: 'happy-outline' },
  { id: 'offers', labelKey: 'home.chipOffers', icon: 'pricetag-outline' },
];

export const HomeScreen: React.FC<Props> = ({ navigation }) => {
  const { colors, isDark } = useTheme();
  const { t, language, isRTL, getCategoryLabel, getOrderStatusText } = useLanguage();
  const { requireAuth } = useAuthPrompt();
  const insets = useSafeAreaInsets();
  const {
    currentUser,
    categories,
    products,
    promoBanners,
    launchBanners,
    orders,
    defaultAddress,
    wishlist,
    unreadNotificationCount,
  } = useApp();

  const isFocused = useIsFocused();
  const [activeChip, setActiveChip] = useState<string>('all');
  const { refreshControl } = usePullToRefresh({ tintColor: '#FFFFFF' });

  const firstName = useMemo(() => {
    const raw = currentUser?.fullName?.trim();
    if (!raw) return 'there';
    return raw.split(/\s+/)[0];
  }, [currentUser?.fullName]);

  const activeOrder = useMemo(
    () => orders.find((o) => isActiveOrderStatus(o.status)) ?? null,
    [orders],
  );

  const quickChips = useMemo(() => {
    const allChip = {
      id: 'all',
      label: t('home.chipAll'),
      icon: 'apps-outline' as keyof typeof Ionicons.glyphMap,
    };
    const activeCats = [...categories]
      .filter((c) => c.active !== false)
      .sort((a, b) => a.sortOrder - b.sortOrder);

    if (activeCats.length === 0) {
      return QUICK_CHIPS.map((c) => ({
        id: c.id,
        label: t(c.labelKey),
        icon: c.icon,
      }));
    }

    return [
      allChip,
      ...activeCats.map((c) => ({
        id: c.id,
        label:
          language === 'ar'
            ? c.nameAr || getCategoryLabel(c.id, c.nameEn)
            : c.nameEn || getCategoryLabel(c.id, c.nameEn),
        icon: CHIP_ICON_BY_ID[c.id] ?? 'pricetag-outline',
      })),
    ];
  }, [categories, getCategoryLabel, language, t]);

  useEffect(() => {
    if (
      activeChip !== 'all' &&
      !quickChips.some((chip) => chip.id === activeChip)
    ) {
      setActiveChip('all');
    }
  }, [activeChip, quickChips]);

  const featuredProducts = useMemo(() => {
    if (activeChip === 'all') {
      return products.filter((p) => p.isFeatured);
    }
    return products.filter(
      (p) => p.category === activeChip || p.subCategory === activeChip,
    );
  }, [products, activeChip]);

  const popularPicks = useMemo(
    () => products.filter((p) => p.isBestSeller).slice(0, 4),
    [products],
  );

  const openProduct = useCallback(
    (product: Product) => {
      navigation.navigate('ProductDetail', { productId: product.id });
    },
    [navigation],
  );

  const handleBannerPress = useCallback(
    (banner: PromoBanner) => {
      if (banner.targetProductId) {
        navigation.navigate('ProductDetail', {
          productId: banner.targetProductId,
        });
        return;
      }
      if (banner.targetCategory === 'all') {
        navigation.navigate('CategoriesTab', { initialCategory: undefined });
      } else {
        navigation.navigate('CategoriesTab', {
          initialCategory: banner.targetCategory,
        });
      }
    },
    [navigation],
  );

  const handleSelectHomeCategory = useCallback(
    (cat: Product['category']) => {
      navigation.navigate('CategoriesTab', {
        initialCategory: cat,
        navToken: Date.now(),
      });
    },
    [navigation],
  );

  const renderFeaturedItem = useCallback(
    ({ item }: { item: Product }) => (
      <ProductCard product={item} compact onPress={openProduct} />
    ),
    [openProduct],
  );

  const featuredKeyExtractor = useCallback((item: Product) => item.id, []);

  return (
    <SafeScreen
      edges={['top']}
      style={[styles.safe, { backgroundColor: HERO_RED }]}
    >
      {isFocused ? <StatusBar style="light" /> : null}

      <FocusReveal style={{ flex: 1, backgroundColor: colors.canvas }}>
        {/* Keeps top pull-to-refresh overscroll matching the red hero header without tinting bottom bounce */}
        <View pointerEvents="none" style={styles.topBounceBackdrop} />
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={{
            flexGrow: 1,
            backgroundColor: colors.canvas,
            paddingBottom: getGlassTabClearance(insets.bottom),
          }}
          showsVerticalScrollIndicator={false}
          alwaysBounceVertical
          refreshControl={refreshControl}
        >
          {/* Flush-Top Curved-Bottom Red Hero Header (#9E1B2A) + White Location Strip */}
          <RevealView delay={0} distance={0} direction="none" duration={240}>
            <View
              style={[
                styles.heroBandOuter,
                SHADOWS.card,
                { backgroundColor: colors.surface },
              ]}
            >
              <View
                style={[
                  styles.heroHeaderSheet,
                  { backgroundColor: HERO_RED },
                ]}
              >
                <View style={styles.topActionBar}>
                  <AnoshLogo size="md" onDarkBg hideIcon />

                  <View style={styles.topRightActions}>
                    <LanguageSwitch
                      variant="compact"
                      onDarkBg
                      showIcon={false}
                    />

                    <Pressable
                      onPress={() =>
                        navigation.navigate('CategoriesTab', {
                          focusToken: Date.now(),
                        })
                      }
                      hitSlop={HIT_SLOP}
                      accessibilityRole="button"
                      accessibilityLabel={t('cat.searchPlaceholder')}
                      style={[styles.topIconBtn, styles.topIconBtnOnDark]}
                    >
                      <Ionicons
                        name="search-outline"
                        size={19}
                        color="#FFFFFF"
                      />
                    </Pressable>

                    <Pressable
                      onPress={() =>
                        requireAuth(() => navigation.navigate('Wishlist'), {
                          title: t('guest.wishlistTitle'),
                          message: t('guest.wishlistMsg'),
                          icon: 'heart-outline',
                          redirectTo: { screen: 'Wishlist' },
                        })
                      }
                      hitSlop={HIT_SLOP}
                      accessibilityRole="button"
                      accessibilityLabel={t('wishlist.savedCount_many', {
                        count: wishlist.length,
                      })}
                      style={[styles.topIconBtn, styles.topIconBtnOnDark]}
                    >
                      <Ionicons
                        name={wishlist.length > 0 ? 'heart' : 'heart-outline'}
                        size={19}
                        color="#FFFFFF"
                      />
                      {wishlist.length > 0 ? (
                        <View
                          style={[
                            styles.smallDot,
                            { backgroundColor: colors.cyanSoft },
                          ]}
                        />
                      ) : null}
                    </Pressable>

                    <Pressable
                      onPress={() =>
                        requireAuth(
                          () => navigation.navigate('Notifications'),
                          {
                            title: t('guest.notificationsTitle'),
                            message: t('guest.notificationsMsg'),
                            icon: 'notifications-outline',
                            redirectTo: { screen: 'Notifications' },
                          },
                        )
                      }
                      hitSlop={HIT_SLOP}
                      accessibilityRole="button"
                      accessibilityLabel={t('notifications.title')}
                      style={[styles.topIconBtn, styles.topIconBtnOnDark]}
                    >
                      <Ionicons
                        name="notifications-outline"
                        size={19}
                        color="#FFFFFF"
                      />
                      {unreadNotificationCount > 0 ? (
                        <View style={styles.pulseWrap}>
                          <LivePulseDot color={colors.cyanSoft} size={7} />
                        </View>
                      ) : null}
                    </Pressable>
                  </View>
                </View>

                <View style={styles.welcomeBlock}>
                  <Text style={[styles.welcomeHeadline, { color: '#FFFFFF' }]}>
                    {currentUser
                      ? t('home.hello', { name: firstName })
                      : t('home.helloGuest')}
                  </Text>
                  <Text
                    style={[
                      styles.welcomeSub,
                      { color: 'rgba(255, 255, 255, 0.88)' },
                    ]}
                  >
                    {t('home.freeDeliverySub')}
                  </Text>
                </View>
              </View>

              <View style={styles.locationPillRow}>
                <Pressable
                  onPress={() =>
                    requireAuth(() => navigation.navigate('ManageAddresses'), {
                      title: t('guest.addressTitle'),
                      message: t('guest.addressMsg'),
                      icon: 'location-outline',
                      redirectTo: { screen: 'ManageAddresses' },
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={t('home.setLocation')}
                  style={({ pressed }) => [
                    styles.locationSelectorPill,
                    { opacity: pressed ? 0.72 : 1 },
                  ]}
                >
                  <Ionicons
                    name="location-outline"
                    size={17}
                    color={colors.primaryDark}
                  />
                  <Text
                    style={[
                      styles.locationSelectorText,
                      { color: colors.textPrimary },
                    ]}
                    numberOfLines={1}
                  >
                    {defaultAddress
                      ? `${defaultAddress.customLabel || defaultAddress.label} • ${getAddressAreaLabel(defaultAddress)}`
                      : t('home.setLocation')}
                  </Text>
                  <Ionicons
                    name="chevron-down"
                    size={15}
                    color={colors.textPrimary}
                  />
                </Pressable>

                <View
                  style={[
                    styles.etaChip,
                    { backgroundColor: isDark ? colors.cyanLight : '#EBF5FF' },
                  ]}
                >
                  <LivePulseDot
                    color={isDark ? colors.cyanSoft : '#026AA2'}
                    size={6}
                  />
                  <Text
                    style={[
                      styles.etaChipText,
                      { color: isDark ? colors.onCyan : '#026AA2' },
                    ]}
                    numberOfLines={1}
                  >
                    {t('home.delivery24h')}
                  </Text>
                </View>
              </View>
            </View>
          </RevealView>

        {/* Active Delivery Tracker Pill (Shown only when an order is in progress) */}
        {activeOrder ? (
          <RevealView delay={50} distance={10}>
            <AnimatedPressable
            scaleTo={0.98}
            onPress={() =>
              navigation.navigate('OrderTracking', { orderId: activeOrder.id })
            }
            accessibilityRole="button"
            accessibilityLabel={`Track active order ${activeOrder.orderNumber}`}
            style={[
              styles.activeOrderCard,
              SHADOWS.card,
              {
                backgroundColor: isDark ? colors.primarySoft : colors.surface,
                borderColor: colors.primary,
              },
            ]}
          >
            <View style={styles.activeOrderLeft}>
              <View
                style={[
                  styles.activeOrderIcon,
                  { backgroundColor: colors.cyanLight },
                ]}
              >
                <LivePulseDot color={colors.primaryDark} size={7} />
                <Ionicons
                  name="bicycle-outline"
                  size={17}
                  color={colors.onCyan}
                />
              </View>
              <View style={styles.activeOrderCopy}>
                <Text
                  style={[styles.activeOrderTitle, { color: colors.textPrimary }]}
                  numberOfLines={1}
                >
                  {t('home.activeOrderTitle', {
                    orderNumber: activeOrder.orderNumber,
                    status: getOrderStatusText(
                      activeOrder.status,
                      getOrderStatusLabel(activeOrder.status),
                    ),
                  })}
                </Text>
                <Text
                  style={[styles.activeOrderSub, { color: colors.textSecondary }]}
                  numberOfLines={1}
                >
                  {t('home.activeOrderSub')}
                </Text>
              </View>
            </View>
            <Ionicons
              name={isRTL ? 'chevron-back' : 'chevron-forward'}
              size={18}
              color={colors.primaryDark}
            />
          </AnimatedPressable>
          </RevealView>
        ) : null}

        {/* Section 1: Special Offers Editorial Carousel */}
        <HomePromoCarousel
          banners={promoBanners}
          isFocused={isFocused}
          onPressBanner={handleBannerPress}
        />

        {/* Section 2: Shop by Category */}
        <RevealView delay={130} distance={14} style={styles.sectionBlock}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              {t('home.shopByCategory')}
            </Text>
            <Pressable
              onPress={() => navigation.navigate('CategoriesTab')}
              style={styles.seeAllRow}
            >
              <Text style={[styles.seeAllText, { color: colors.primaryDark }]}>
                {t('common.allItems')}
              </Text>
              <Ionicons
                name={isRTL ? 'chevron-back' : 'chevron-forward'}
                size={15}
                color={colors.primaryDark}
              />
            </Pressable>
          </View>

          <CategoryCardGrid
            products={products}
            categories={categories}
            containerStyle={styles.catGridPad}
            onSelectCategory={handleSelectHomeCategory}
          />
        </RevealView>

        {/* Section 3: What's New & Product Launch Banners */}
        <HomeLaunchCarousel
          banners={launchBanners}
          isFocused={isFocused}
          onPressBanner={handleBannerPress}
        />

        {/* Section 4: Discover Essentials Carousel with Icon Quick-Filters */}
        <RevealView delay={200} distance={14} style={styles.sectionBlock}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              {activeChip === 'all'
                ? t('home.discoverEssentials')
                : t('home.filteredSelection')}
            </Text>
            <Pressable
              onPress={() => navigation.navigate('CategoriesTab')}
              style={styles.seeAllRow}
            >
              <Text style={[styles.seeAllText, { color: colors.primaryDark }]}>
                {t('common.seeAll')}
              </Text>
              <Ionicons
                name={isRTL ? 'chevron-back' : 'chevron-forward'}
                size={15}
                color={colors.primaryDark}
              />
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScroll}
          >
            {quickChips.map((chip) => {
              const active = activeChip === chip.id;
              return (
                <Pressable
                  key={chip.id}
                  onPress={() => {
                    triggerLayoutEase();
                    setActiveChip(chip.id);
                  }}
                  style={[
                    styles.chipBtn,
                    {
                      backgroundColor: active ? colors.primary : colors.surface,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Ionicons
                    name={chip.icon}
                    size={14}
                    color={active ? '#FFFFFF' : colors.primaryDark}
                  />
                  <Text
                    style={[
                      styles.chipLabel,
                      { color: active ? '#FFFFFF' : colors.textPrimary },
                    ]}
                  >
                    {chip.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <RevealView triggerKey={activeChip} distance={10} duration={220}>
            {products.length === 0 ? (
              <View
                style={[
                  styles.emptyStoreCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View
                  style={[
                    styles.emptyStoreIcon,
                    { backgroundColor: colors.surfaceBlueTint },
                  ]}
                >
                  <Ionicons
                    name="water-outline"
                    size={26}
                    color={colors.primaryDark}
                  />
                </View>
                <Text
                  style={[styles.emptyStoreTitle, { color: colors.textPrimary }]}
                >
                  {t('home.emptyStoreTitle')}
                </Text>
                <Text
                  style={[styles.emptyStoreSub, { color: colors.textSecondary }]}
                >
                  {t('home.emptyStoreSub')}
                </Text>
              </View>
            ) : (
              <FlatList
                data={featuredProducts}
                horizontal
                showsHorizontalScrollIndicator={false}
                keyExtractor={featuredKeyExtractor}
                contentContainerStyle={styles.horizontalList}
                initialNumToRender={4}
                maxToRenderPerBatch={4}
                windowSize={3}
                removeClippedSubviews={Platform.OS === 'android'}
                renderItem={renderFeaturedItem}
              />
            )}
          </RevealView>
        </RevealView>

        {/* Section 4: Top Customer Favorites */}
        {popularPicks.length > 0 ? (
        <RevealView delay={240} distance={14} style={styles.sectionBlock}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              {t('home.popularPicks')}
            </Text>
            <Pressable
              onPress={() => navigation.navigate('CategoriesTab')}
              style={styles.seeAllRow}
            >
              <Text style={[styles.seeAllText, { color: colors.primaryDark }]}>
                {t('common.browseAll')}
              </Text>
              <Ionicons
                name={isRTL ? 'chevron-back' : 'chevron-forward'}
                size={15}
                color={colors.primaryDark}
              />
            </Pressable>
          </View>

          <View style={styles.grid}>
            {popularPicks.map((prod) => (
              <View key={prod.id} style={styles.gridItem}>
                <ProductCard product={prod} onPress={openProduct} />
              </View>
            ))}
          </View>

          <View style={styles.browseCtaWrap}>
            <AnoshButton
              label={t('home.exploreCatalog')}
              variant="soft"
              icon="grid-outline"
              pill
              onPress={() => navigation.navigate('CategoriesTab')}
            />
          </View>
        </RevealView>
        ) : null}
      </ScrollView>
      </FocusReveal>
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scrollView: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  topBounceBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '50%',
    backgroundColor: HERO_RED,
  },
  heroBandOuter: {
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  heroHeaderSheet: {
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 20,
    gap: 14,
  },
  topActionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 42,
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  topIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  topIconBtnOnDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
  },
  smallDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 7,
    height: 7,
    borderRadius: 99,
  },
  pulseWrap: {
    position: 'absolute',
    top: 7,
    right: 7,
  },
  welcomeBlock: {
    gap: 4,
  },
  welcomeHeadline: {
    fontFamily: FONTS.displayBold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.4,
  },
  welcomeSub: {
    fontFamily: FONTS.body,
    fontSize: 13,
  },
  locationPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    gap: 10,
  },
  locationSelectorPill: {
    flex: 1,
    minWidth: 120,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
  },
  locationSelectorText: {
    flexShrink: 1,
    fontFamily: FONTS.bodySemi,
    fontSize: 13.5,
  },
  etaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    minHeight: 34,
    borderRadius: RADII.pill,
  },
  etaChipText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
  },
  activeOrderCard: {
    marginHorizontal: 20,
    marginTop: 18,
    borderRadius: RADII.lg,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  activeOrderLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  activeOrderIcon: {
    width: 38,
    height: 38,
    borderRadius: RADII.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  activeOrderCopy: {
    flex: 1,
  },
  activeOrderTitle: {
    fontFamily: FONTS.bodyBold,
    fontSize: 13.5,
  },
  activeOrderSub: {
    fontFamily: FONTS.body,
    fontSize: 11.5,
    marginTop: 1,
  },
  sectionBlock: {
    marginTop: 26,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  sectionTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  seeAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 32,
  },
  seeAllText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 13.5,
    fontWeight: '600',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    height: 6,
    borderRadius: 99,
  },
  bannerScroll: {
    paddingHorizontal: 20,
    gap: BANNER_GAP,
  },
  bannerCard: {
    height: 158,
    borderTopLeftRadius: 22,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    borderTopRightRadius: 64,
    padding: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  bannerOrb: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 999,
    top: -50,
    left: -30,
  },
  bannerSplitRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  bannerTextCol: {
    flex: 1,
    height: '100%',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  bannerBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  bannerBadgeText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 10,
    letterSpacing: 0.4,
  },
  bannerTitle: {
    fontFamily: FONTS.displayBold,
    color: '#FFFFFF',
    fontSize: 17.5,
    lineHeight: 22,
  },
  bannerCta: {
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    height: 34,
    borderRadius: RADII.pill,
  },
  bannerCtaText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
  },
  bannerMediaFrame: {
    width: 112,
    height: '100%',
    borderTopLeftRadius: 22,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 16,
    borderTopRightRadius: 50,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  bannerMediaImg: {
    width: '100%',
    height: '100%',
  },
  launchHeaderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  launchSectionTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  launchSectionTagText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 10,
    letterSpacing: 0.6,
  },
  launchBannerCard: {
    height: 168,
    borderTopLeftRadius: 24,
    borderBottomLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomRightRadius: 48,
    padding: 15,
    overflow: 'hidden',
    position: 'relative',
  },
  launchBannerOrb: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 999,
    bottom: -70,
    right: -25,
  },
  launchTextCol: {
    flex: 1,
    height: '100%',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  launchBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  launchTitle: {
    fontFamily: FONTS.displayBold,
    color: '#FFFFFF',
    fontSize: 16.5,
    lineHeight: 21,
  },
  launchSubtitle: {
    fontFamily: FONTS.body,
    color: 'rgba(255, 255, 255, 0.88)',
    fontSize: 12,
    lineHeight: 16,
  },
  launchCta: {
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    height: 32,
    borderRadius: RADII.pill,
  },
  launchMediaFrame: {
    width: 108,
    height: '100%',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.34)',
  },
  catGridPad: {
    paddingHorizontal: 16,
    paddingTop: 2,
    gap: 10,
  },
  chipsScroll: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    gap: 9,
  },
  chipBtn: {
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 14,
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipLabel: {
    fontFamily: FONTS.bodySemi,
    fontSize: 12.5,
    fontWeight: '600',
  },
  horizontalList: {
    paddingHorizontal: 20,
    gap: 14,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 13,
  },
  gridItem: {
    width: '50%',
    padding: 7,
  },
  browseCtaWrap: {
    paddingHorizontal: 20,
    marginTop: 14,
  },
  emptyStoreCard: {
    marginHorizontal: 20,
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyStoreIcon: {
    width: 50,
    height: 50,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyStoreTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 16,
    textAlign: 'center',
  },
  emptyStoreSub: {
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
});
