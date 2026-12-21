import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeScreen } from '../../components/SafeScreen';
import { Ionicons } from '@expo/vector-icons';
import { AnoshButton } from '../../components/AnoshButton';
import { AnoshLogo } from '../../components/AnoshLogo';
import { CategoryCardGrid } from '../../components/CategoryCard';
import { getGlassTabClearance } from '../../components/LiquidGlassTabBar';
import {
  FocusReveal,
  RevealView,
  triggerLayoutEase,
} from '../../components/Motion';
import { ProductCard } from '../../components/ProductCard';
import {
  BrandArtwork,
  CategoryBrandsGrid,
} from '../../components/BrandLogoGrid';
import { useApp } from '../../context/AppContext';
import {
  CategoryBrandMeta,
} from '../../data/catalog';
import { SUBCATEGORIES_BY_CATEGORY } from '../../data/catalog';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { useLanguage } from '../../i18n/LanguageContext';
import { TranslationKey } from '../../i18n/translations';
import { useAuthPrompt } from '../../navigation/AuthPromptContext';
import { useTheme } from '../../theme/ThemeContext';
import { FONTS, HIT_SLOP, RADII, SHADOWS } from '../../theme/tokens';
import {
  MainTabParamList,
  Product,
  ProductCategory,
  ProductSubCategory,
  RootStackParamList,
} from '../../types';
import {
  filterAndSortProducts,
  getBrandsForCategory,
  ProductSortOption,
} from '../../utils/orderLogic';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'CategoriesTab'>,
  NativeStackScreenProps<RootStackParamList>
>;

const SORT_OPTIONS: { id: ProductSortOption; labelKey: TranslationKey }[] = [
  { id: 'popular', labelKey: 'cat.sortPopular' },
  { id: 'price_low', labelKey: 'cat.sortPriceLow' },
  { id: 'price_high', labelKey: 'cat.sortPriceHigh' },
  { id: 'rating', labelKey: 'cat.sortRating' },
  { id: 'newest', labelKey: 'cat.sortNewest' },
];

export const CategoriesScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors } = useTheme();
  const { language, t, getSubCategoryLabel } = useLanguage();
  const { requireAuth } = useAuthPrompt();
  const insets = useSafeAreaInsets();
  const {
    categories,
    brands,
    waterVolumeCategories,
    products,
    wishlist,
    addRecentSearch,
  } = useApp();
  const { refreshControl } = usePullToRefresh();

  const [category, setCategory] = useState<ProductCategory | 'all'>(
    route.params?.initialCategory ?? 'all',
  );
  const [subCategory, setSubCategory] = useState<ProductSubCategory>(
    route.params?.initialSubCategory ?? 'all',
  );
  const [query, setQuery] = useState(route.params?.initialQuery ?? '');
  const [sortBy, setSortBy] = useState<ProductSortOption>('popular');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [selectedBrand, setSelectedBrand] = useState<string>('all');
  const [selectedVolumeId, setSelectedVolumeId] = useState<string>('all');
  const [showAllInCategory, setShowAllInCategory] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showSearch, setShowSearch] = useState(
    Boolean(route.params?.initialQuery),
  );
  const searchInputRef = useRef<React.ComponentRef<typeof TextInput> | null>(
    null,
  );

  useEffect(() => {
    if (!route.params?.focusToken) return;
    triggerLayoutEase();
    setShowSearch(true);
    const timer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 80);
    return () => clearTimeout(timer);
  }, [route.params?.focusToken]);

  useEffect(() => {
    if (route.params?.initialCategory !== undefined) {
      setCategory(route.params.initialCategory);
      setSubCategory(route.params.initialSubCategory ?? 'all');
      setSelectedBrand('all');
      setSelectedVolumeId('all');
      setShowAllInCategory(false);
    } else if (route.params?.initialSubCategory !== undefined) {
      setSubCategory(route.params.initialSubCategory);
    }
    if (route.params?.initialQuery !== undefined) {
      setQuery(route.params.initialQuery);
      if (route.params.initialQuery.trim().length > 0) {
        setShowSearch(true);
      }
    }
  }, [
    route.params?.initialCategory,
    route.params?.initialSubCategory,
    route.params?.initialQuery,
    route.params?.navToken,
  ]);

  const availableBrands = useMemo(() => {
    const map = new Map<string, string>();
    brands
      .filter(
        (b) =>
          b.active !== false &&
          (category === 'all' || b.category === category),
      )
      .forEach((b) => {
        const key = b.id.trim().toLowerCase();
        if (key && !map.has(key)) map.set(key, b.id);
      });
    products
      .filter((p) => category === 'all' || p.category === category)
      .forEach((p) =>
        p.variations.forEach((v) => {
          const clean = v.brand.trim();
          const key = clean.toLowerCase();
          if (clean && !map.has(key)) map.set(key, clean);
        }),
      );
    return ['all', ...Array.from(map.values())];
  }, [brands, products, category]);

  const subCategories = useMemo(() => {
    type SubChipItem = {
      readonly id: ProductSubCategory;
      readonly label: string;
      readonly icon: keyof typeof Ionicons.glyphMap;
    };
    if (category !== 'all') {
      return SUBCATEGORIES_BY_CATEGORY[category] as readonly SubChipItem[];
    }
    const groups = Object.values(
      SUBCATEGORIES_BY_CATEGORY,
    ) as readonly (readonly SubChipItem[])[];
    const seen = new Set<string>();
    return groups
      .flatMap((group) => group)
      .filter((item) => {
        if (item.id === 'all' || seen.has(item.id)) return false;
        seen.add(item.id);
        return true;
      });
  }, [category]);

  const categoryBrands = useMemo(
    () => getBrandsForCategory(category, brands, products),
    [brands, category, products],
  );

  const brandWaterVolumes = useMemo(() => {
    if (category !== 'water' || selectedBrand === 'all') return [];
    const targetBrand = selectedBrand.trim().toLowerCase();
    return waterVolumeCategories
      .filter(
        (v) =>
          v.active &&
          (!v.brandId || v.brandId.trim().toLowerCase() === targetBrand),
      )
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [category, selectedBrand, waterVolumeCategories]);

  const selectedVolumeCategory = useMemo(
    () => brandWaterVolumes.find((v) => v.id === selectedVolumeId) ?? null,
    [brandWaterVolumes, selectedVolumeId],
  );

  const isShowingBrandsGrid =
    Boolean(categoryBrands) &&
    selectedBrand === 'all' &&
    subCategory === 'all' &&
    !showAllInCategory &&
    query.trim().length === 0;

  const selectedCategoryBrand = useMemo(() => {
    const target = selectedBrand.trim().toLowerCase();
    return (
      categoryBrands?.find((b) => b.id.trim().toLowerCase() === target) ?? null
    );
  }, [categoryBrands, selectedBrand]);

  const brandsTitleKey: TranslationKey =
    category === 'water'
      ? 'cat.waterBrandsTitle'
      : category === 'soft_drinks'
        ? 'cat.softDrinkBrandsTitle'
        : 'cat.categoryBrandsTitle';
  const brandsSubKey: TranslationKey =
    category === 'water'
      ? 'cat.waterBrandsSub'
      : category === 'soft_drinks'
        ? 'cat.softDrinkBrandsSub'
        : 'cat.categoryBrandsSub';
  const viewAllKey: TranslationKey =
    category === 'water'
      ? 'cat.viewAllWater'
      : category === 'soft_drinks'
        ? 'cat.viewAllSoftDrinks'
        : 'cat.viewAllCategory';

  const filteredProducts = useMemo(
    () =>
      filterAndSortProducts(products, {
        category,
        subCategory,
        query,
        brand: selectedBrand,
        volumeCategory: selectedVolumeCategory,
        inStockOnly,
        sortBy,
      }),
    [
      products,
      category,
      subCategory,
      query,
      selectedBrand,
      selectedVolumeCategory,
      inStockOnly,
      sortBy,
    ],
  );

  const resetFilters = useCallback(() => {
    setCategory('all');
    setSubCategory('all');
    setQuery('');
    setSortBy('popular');
    setInStockOnly(false);
    setSelectedBrand('all');
    setSelectedVolumeId('all');
    setShowAllInCategory(false);
  }, []);

  const hasCategoryBrands = Boolean(categoryBrands && categoryBrands.length > 0);
  const handleSelectCategory = useCallback(
    (cat: ProductCategory) => {
      triggerLayoutEase();
      if (
        category === cat &&
        hasCategoryBrands &&
        (selectedBrand !== 'all' || showAllInCategory)
      ) {
        setSelectedBrand('all');
        setSelectedVolumeId('all');
        setSubCategory('all');
        setShowAllInCategory(false);
        return;
      }
      setCategory((prev) => (prev === cat ? 'all' : cat));
      setSubCategory('all');
      setSelectedBrand('all');
      setSelectedVolumeId('all');
      setShowAllInCategory(false);
    },
    [category, hasCategoryBrands, selectedBrand, showAllInCategory],
  );

  const handleSelectBrand = useCallback((brand: CategoryBrandMeta) => {
    triggerLayoutEase();
    setSelectedBrand(brand.id);
    setSelectedVolumeId('all');
    setSubCategory('all');
    setShowAllInCategory(false);
  }, []);

  const handleViewAllBrands = useCallback(() => {
    triggerLayoutEase();
    setShowAllInCategory(true);
  }, []);

  const handleOpenProduct = useCallback(
    (prod: Product, varId?: string) => {
      navigation.navigate('ProductDetail', {
        productId: prod.id,
        variationId: varId,
      });
    },
    [navigation],
  );

  const preferredBrandProp = selectedBrand !== 'all' ? selectedBrand : undefined;
  const renderProductItem = useCallback(
    ({ item }: { item: Product }) => (
      <View style={styles.cardWrap}>
        <ProductCard
          product={item}
          preferredBrand={preferredBrandProp}
          showFullAddButton
          onPress={handleOpenProduct}
        />
      </View>
    ),
    [handleOpenProduct, preferredBrandProp],
  );

  const keyExtractor = useCallback((item: Product) => item.id, []);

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
        <AnoshLogo size="sm" hideIcon />
        <View style={styles.topActions}>
          <Pressable
            onPress={() => {
              triggerLayoutEase();
              setShowSearch((prev) => {
                const next = !prev;
                if (next) {
                  setTimeout(() => searchInputRef.current?.focus(), 80);
                }
                return next;
              });
            }}
            hitSlop={HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={t('cat.searchPlaceholder')}
            style={[
              styles.topIconBtn,
              showSearch || query.length > 0
                ? { backgroundColor: colors.primarySoft }
                : undefined,
            ]}
          >
            <Ionicons
              name={showSearch || query.length > 0 ? 'search' : 'search-outline'}
              size={21}
              color={
                showSearch || query.length > 0
                  ? colors.primaryDark
                  : colors.textSecondary
              }
            />
          </Pressable>
          <Pressable
            onPress={() => {
              triggerLayoutEase();
              setShowFilters((s) => !s);
            }}
            hitSlop={HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Toggle sort and brand filters"
            style={[
              styles.topIconBtn,
              showFilters
                ? { backgroundColor: colors.primarySoft }
                : undefined,
            ]}
          >
            <Ionicons
              name="options-outline"
              size={21}
              color={showFilters ? colors.primaryDark : colors.textSecondary}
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
            accessibilityLabel="Wishlist"
            style={styles.topIconBtn}
          >
            <Ionicons
              name={wishlist.length > 0 ? 'heart' : 'heart-outline'}
              size={21}
              color={wishlist.length > 0 ? colors.danger : colors.primaryDark}
            />
          </Pressable>
        </View>
      </View>

      <FocusReveal style={{ flex: 1, backgroundColor: colors.canvas }}>
        <FlatList
          data={isShowingBrandsGrid ? [] : filteredProducts}
          style={{ flex: 1, backgroundColor: colors.canvas }}
          keyExtractor={keyExtractor}
          numColumns={2}
          columnWrapperStyle={styles.columnWrap}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: getGlassTabClearance(insets.bottom) },
          ]}
          showsVerticalScrollIndicator={false}
          alwaysBounceVertical
          initialNumToRender={8}
          maxToRenderPerBatch={6}
          windowSize={5}
          updateCellsBatchingPeriod={40}
          removeClippedSubviews={Platform.OS === 'android'}
          refreshControl={refreshControl}
          ListHeaderComponent={
            <RevealView delay={20} distance={10} duration={260}>
              <View style={styles.filtersWrap}>
            {/* Collapsible Search Input (toggled from header search icon) */}
            {showSearch ? (
              <View
                style={[
                  styles.searchBar,
                  SHADOWS.card,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.borderStrong,
                  },
                ]}
              >
                <Ionicons name="search" size={18} color={colors.textSecondary} />
                <TextInput
                  ref={searchInputRef}
                  value={query}
                  onChangeText={setQuery}
                  onSubmitEditing={() => addRecentSearch(query)}
                  placeholder={t('cat.searchPlaceholder')}
                  placeholderTextColor={colors.textTertiary}
                  returnKeyType="search"
                  accessibilityLabel="Filter products by keyword"
                  style={[styles.searchInput, { color: colors.textPrimary }]}
                />
                <Pressable
                  onPress={() => {
                    if (query.length > 0) {
                      setQuery('');
                    } else {
                      triggerLayoutEase();
                      setShowSearch(false);
                    }
                  }}
                  hitSlop={HIT_SLOP}
                  accessibilityRole="button"
                  accessibilityLabel={
                    query.length > 0 ? 'Clear search' : 'Close search'
                  }
                >
                  <Ionicons
                    name="close-circle"
                    size={18}
                    color={colors.textTertiary}
                  />
                </Pressable>
              </View>
            ) : null}

            {/* Asymmetric Category Showcase Cards (4 columns x 2 rows) */}
            <CategoryCardGrid
              products={products}
              categories={categories}
              selectedCategory={category}
              compact
              onSelectCategory={handleSelectCategory}
            />

            {/* Selected Brand Header Bar */}
            {selectedCategoryBrand ? (
              <View
                style={[
                  styles.selectedBrandBar,
                  SHADOWS.card,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.selectedBrandLogoBox}>
                  <BrandArtwork
                    brandId={selectedCategoryBrand.id}
                    imageUrl={selectedCategoryBrand.imageUrl}
                    accentColor={selectedCategoryBrand.accentColor}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.selectedBrandTitle,
                      { color: colors.textPrimary },
                    ]}
                    numberOfLines={1}
                  >
                    {language === 'ar'
                      ? selectedCategoryBrand.arName
                      : selectedCategoryBrand.enName}
                  </Text>
                  <Text
                    style={[
                      styles.selectedBrandSub,
                      { color: colors.textSecondary },
                    ]}
                    numberOfLines={1}
                  >
                    {language === 'ar'
                      ? selectedCategoryBrand.subtitleAr
                      : selectedCategoryBrand.subtitleEn}
                  </Text>
                </View>
                  <Pressable
                    onPress={() => {
                      triggerLayoutEase();
                      setSelectedBrand('all');
                      setSelectedVolumeId('all');
                      setShowAllInCategory(false);
                    }}
                    hitSlop={HIT_SLOP}
                    accessibilityRole="button"
                    accessibilityLabel={t('cat.backToBrands')}
                    style={[
                      styles.backBrandsPill,
                      {
                        backgroundColor: colors.primarySoft,
                        borderColor: colors.primary,
                      },
                    ]}
                  >
                    <Ionicons
                      name="arrow-back"
                      size={13}
                      color={colors.primaryDark}
                    />
                    <Text
                      style={[
                        styles.backBrandsText,
                        { color: colors.primaryDark },
                      ]}
                    >
                      {t('cat.backToBrands')}
                    </Text>
                  </Pressable>
                </View>
            ) : null}

            {/* Sub-filter Chips */}
            {!isShowingBrandsGrid ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {categoryBrands && !selectedCategoryBrand ? (
                  <Pressable
                    onPress={() => {
                      triggerLayoutEase();
                      setSelectedBrand('all');
                      setSelectedVolumeId('all');
                      setSubCategory('all');
                      setShowAllInCategory(false);
                    }}
                    accessibilityRole="button"
                    style={[
                      styles.subChip,
                      {
                        backgroundColor: colors.primarySoft,
                        borderColor: colors.primary,
                        flexDirection: 'row',
                        gap: 4,
                      },
                    ]}
                  >
                    <Ionicons
                      name="grid-outline"
                      size={13}
                      color={colors.primaryDark}
                    />
                    <Text
                      style={[
                        styles.subChipText,
                        { color: colors.primaryDark, fontWeight: '600' },
                      ]}
                    >
                      {t('cat.backToBrands')}
                    </Text>
                  </Pressable>
                ) : null}
                {category === 'water' &&
                selectedBrand !== 'all' &&
                brandWaterVolumes.length > 0 ? (
                  <>
                    <Pressable
                      onPress={() => {
                        triggerLayoutEase();
                        setSelectedVolumeId('all');
                      }}
                      style={[
                        styles.subChip,
                        {
                          backgroundColor:
                            selectedVolumeId === 'all'
                              ? colors.primary
                              : colors.surface,
                          borderColor:
                            selectedVolumeId === 'all'
                              ? colors.primary
                              : colors.borderStrong,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.subChipText,
                          {
                            color:
                              selectedVolumeId === 'all'
                                ? '#FFFFFF'
                                : colors.textSecondary,
                          },
                        ]}
                      >
                        {t('cat.allSizes')}
                      </Text>
                    </Pressable>
                    {brandWaterVolumes.map((vol) => {
                      const active = selectedVolumeId === vol.id;
                      return (
                        <Pressable
                          key={vol.id}
                          onPress={() => {
                            triggerLayoutEase();
                            setSelectedVolumeId(active ? 'all' : vol.id);
                          }}
                          style={[
                            styles.subChip,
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
                              styles.subChipText,
                              {
                                color: active ? '#FFFFFF' : colors.textSecondary,
                              },
                            ]}
                          >
                            {language === 'ar' ? vol.labelAr : vol.labelEn}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </>
                ) : null}
                {category !== 'all' ? (
                  <Pressable
                    onPress={() => {
                      triggerLayoutEase();
                      setCategory('all');
                      setSubCategory('all');
                      setSelectedBrand('all');
                      setSelectedVolumeId('all');
                      setShowAllInCategory(false);
                    }}
                    accessibilityRole="button"
                    style={[
                      styles.subChip,
                      {
                        backgroundColor: colors.primarySoft,
                        borderColor: colors.primary,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.subChipText,
                        { color: colors.primaryDark, fontWeight: '600' },
                      ]}
                    >
                      {t('cat.allCategories')}
                    </Text>
                  </Pressable>
                ) : null}
                {!(
                  category === 'water' &&
                  selectedBrand !== 'all' &&
                  brandWaterVolumes.length > 0
                )
                  ? subCategories
                      .filter((s) => s.id !== 'all')
                      .map((sub) => {
                        const active = subCategory === sub.id;
                        return (
                          <Pressable
                            key={sub.id}
                            onPress={() => {
                              triggerLayoutEase();
                              setSubCategory(active ? 'all' : sub.id);
                            }}
                            style={[
                              styles.subChip,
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
                                styles.subChipText,
                                {
                                  color: active ? '#FFFFFF' : colors.textSecondary,
                                },
                              ]}
                            >
                              {getSubCategoryLabel(sub.id, sub.label)}
                            </Text>
                          </Pressable>
                        );
                      })
                  : null}
              </ScrollView>
            ) : null}

            {/* Optional Expandable Sort & Brand Filter Drawer */}
            {showFilters ? (
              <View
                style={[
                  styles.filterPanel,
                  SHADOWS.card,
                  { backgroundColor: colors.surface },
                ]}
              >
                <Text
                  style={[styles.filterHeading, { color: colors.textPrimary }]}
                >
                  {t('cat.sort')}
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.panelRow}
                >
                  <Pressable
                    onPress={() => setInStockOnly((v) => !v)}
                    style={[
                      styles.subChip,
                      {
                        backgroundColor: inStockOnly
                          ? colors.primary
                          : colors.surfaceBlueTint,
                        borderColor: inStockOnly
                          ? colors.primary
                          : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.subChipText,
                        {
                          color: inStockOnly ? '#FFFFFF' : colors.primaryDark,
                        },
                      ]}
                    >
                      {t('cat.inStockOnly')}
                    </Text>
                  </Pressable>
                  {SORT_OPTIONS.map((opt) => {
                    const active = sortBy === opt.id;
                    return (
                      <Pressable
                        key={opt.id}
                        onPress={() => setSortBy(opt.id)}
                        style={[
                          styles.subChip,
                          {
                            backgroundColor: active
                              ? colors.primarySoft
                              : colors.surfaceBlueTint,
                            borderColor: active
                              ? colors.primary
                              : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.subChipText,
                            {
                              color: active
                                ? colors.primaryDark
                                : colors.textSecondary,
                            },
                          ]}
                        >
                          {t(opt.labelKey)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                <Text
                  style={[
                    styles.filterHeading,
                    { color: colors.textPrimary, marginTop: 8 },
                  ]}
                >
                  {t('cat.brand')}
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.panelRow}
                >
                  {availableBrands.map((brand) => {
                    const active = selectedBrand === brand;
                    return (
                      <Pressable
                        key={brand}
                        onPress={() => {
                          setSelectedBrand(brand);
                          setSelectedVolumeId('all');
                        }}
                        style={[
                          styles.subChip,
                          {
                            backgroundColor: active
                              ? colors.primary
                              : colors.surfaceBlueTint,
                            borderColor: active
                              ? colors.primary
                              : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.subChipText,
                            {
                              color: active ? '#FFFFFF' : colors.textSecondary,
                            },
                          ]}
                        >
                          {brand === 'all' ? t('cat.allCategories') : brand}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}

            {/* Results & Sort Summary Row */}
            {!isShowingBrandsGrid ? (
              <View style={styles.resultsBar}>
                <Text
                  style={[styles.resultCount, { color: colors.textSecondary }]}
                >
                  {t('cat.productsFound', { count: filteredProducts.length })}
                </Text>
                <Pressable
                  onPress={() => {
                    triggerLayoutEase();
                    setShowFilters((s) => !s);
                  }}
                >
                  <Text
                    style={[styles.sortedByText, { color: colors.primaryDark }]}
                  >
                    {t('cat.sort')}:{' '}
                    {t(
                      SORT_OPTIONS.find((s) => s.id === sortBy)?.labelKey ??
                        'cat.sortPopular',
                    )}
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>
          </RevealView>
        }
        ListEmptyComponent={
          isShowingBrandsGrid && categoryBrands ? (
            <CategoryBrandsGrid
              brands={categoryBrands}
              title={t(brandsTitleKey)}
              subtitle={t(brandsSubKey)}
              viewAllLabel={t(viewAllKey)}
              onSelectBrand={handleSelectBrand}
              onViewAll={handleViewAllBrands}
            />
          ) : (
            <View
              style={[
                styles.emptyCard,
                SHADOWS.card,
                { backgroundColor: colors.surface },
              ]}
            >
              <Ionicons
                name="water-outline"
                size={36}
                color={colors.primaryDark}
              />
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                {t('cat.emptyTitle')}
              </Text>
              <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                {t('cat.emptySub')}
              </Text>
              <AnoshButton
                label={t('common.resetFilters')}
                compact
                fullWidth={false}
                onPress={resetFilters}
              />
            </View>
          )
        }
        renderItem={renderProductItem}
        />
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
    height: 60,
    borderBottomWidth: 1,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  topIconBtn: {
    width: 42,
    height: 42,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingBottom: 28,
  },
  filtersWrap: {
    paddingTop: 12,
    paddingBottom: 6,
    gap: 10,
  },
  searchBar: {
    marginHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADII.sm,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 46,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.body,
    fontSize: 14,
    paddingVertical: 8,
  },
  chipRow: {
    paddingHorizontal: 16,
    gap: 8,
  },
  selectedBrandBar: {
    marginHorizontal: 16,
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  selectedBrandLogoBox: {
    width: 58,
    height: 40,
    borderRadius: RADII.sm,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedBrandTitle: {
    fontFamily: FONTS.displaySemi,
    fontSize: 15,
    fontWeight: '700',
  },
  selectedBrandSub: {
    fontFamily: FONTS.body,
    fontSize: 11.5,
    marginTop: 1,
  },
  backBrandsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  backBrandsText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 11.5,
    fontWeight: '600',
  },
  subChip: {
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 14,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subChipText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 12.5,
    fontWeight: '500',
  },
  filterPanel: {
    marginHorizontal: 16,
    borderRadius: RADII.lg,
    padding: 12,
    gap: 8,
  },
  filterHeading: {
    fontFamily: FONTS.bodySemi,
    fontSize: 12.5,
    fontWeight: '600',
  },
  panelRow: {
    gap: 8,
  },
  resultsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginTop: 2,
  },
  resultCount: {
    fontFamily: FONTS.body,
    fontSize: 12.5,
  },
  sortedByText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 12.5,
    fontWeight: '600',
  },
  columnWrap: {
    paddingHorizontal: 10,
  },
  cardWrap: {
    width: '50%',
    padding: 6,
  },
  emptyCard: {
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: RADII.xl,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 17,
    fontWeight: '700',
  },
  emptySub: {
    fontFamily: FONTS.body,
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 4,
  },
});
