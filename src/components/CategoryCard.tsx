import React, { memo, useMemo } from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from './Motion';
import { useLanguage } from '../i18n/LanguageContext';
import { useTheme } from '../theme/ThemeContext';
import { FONTS, RADII, SHADOWS } from '../theme/tokens';
import { ImageKey, Product, ProductCategory, StoreCategoryMeta } from '../types';
import { resolveMediaSource } from '../utils/imageRegistry';

interface CategoryCardProps {
  id: ProductCategory;
  title: string;
  countLabel: string;
  iconName: keyof typeof Ionicons.glyphMap;
  imageKey: ImageKey;
  imageUrl?: string;
  active?: boolean;
  compact?: boolean;
  accessibilityLabel: string;
  onSelect: (category: ProductCategory) => void;
}

interface CategoryConfigItem {
  id: ProductCategory;
  title: string;
  iconName: keyof typeof Ionicons.glyphMap;
  imageKey: ImageKey;
}

export const CATEGORY_CARDS: readonly CategoryConfigItem[] = [
  {
    id: 'water',
    title: 'Water',
    iconName: 'water',
    imageKey: 'product-water-20l',
  },
  {
    id: 'sparkling_water',
    title: 'Sparkling Water',
    iconName: 'sparkles',
    imageKey: 'product-water-sparkling',
  },
  {
    id: 'still_water',
    title: 'Still Water',
    iconName: 'flask',
    imageKey: 'product-water-1l',
  },
  {
    id: 'soft_drinks',
    title: 'Softdrinks',
    iconName: 'wine',
    imageKey: 'product-soda-cola',
  },
  {
    id: 'juices',
    title: 'Juices',
    iconName: 'nutrition',
    imageKey: 'product-soda-orange',
  },
  {
    id: 'cakes_bakes',
    title: 'Cakes & Bakes',
    iconName: 'cafe',
    imageKey: 'product-cakes-bakes',
  },
  {
    id: 'tissue',
    title: 'Tissue',
    iconName: 'layers',
    imageKey: 'product-tissue',
  },
  {
    id: 'baby_care',
    title: 'Baby Care',
    iconName: 'happy',
    imageKey: 'product-tissue',
  },
  {
    id: 'offers',
    title: 'Anosh Offers',
    iconName: 'pricetag',
    imageKey: 'product-anosh-offer',
  },
] as const;

const CategoryCardBase: React.FC<CategoryCardProps> = ({
  id,
  title,
  countLabel,
  iconName,
  imageKey,
  imageUrl,
  active = false,
  compact = false,
  accessibilityLabel,
  onSelect,
}) => {
  const { colors, isDark } = useTheme();

  return (
    <AnimatedPressable
      scaleTo={0.96}
      containerStyle={styles.cardFlex}
      onPress={() => onSelect(id)}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.card,
        compact && styles.cardCompact,
        SHADOWS.card,
        {
          backgroundColor: active ? colors.primarySoft : colors.surface,
          borderColor: active ? colors.primary : colors.border,
          borderWidth: active ? 2 : 1,
        },
      ]}
    >
      <View
        style={[
          styles.mediaWrap,
          compact && styles.mediaWrapCompact,
          { backgroundColor: colors.surfaceBlueTint },
        ]}
      >
        <Image
          source={resolveMediaSource(imageKey, imageUrl)}
          style={styles.image}
          contentFit="cover"
          cachePolicy="memory-disk"
          recyclingKey={imageUrl || imageKey}
          transition={100}
        />

        <View
          style={[
            styles.countPill,
            {
              backgroundColor: isDark
                ? 'rgba(15, 23, 42, 0.84)'
                : 'rgba(255, 255, 255, 0.92)',
            },
          ]}
        >
          <Ionicons
            name={iconName}
            size={10}
            color={colors.primaryDark}
          />
          <Text style={[styles.countText, { color: colors.textPrimary }]}>
            {countLabel}
          </Text>
        </View>
      </View>

      <View style={[styles.textBlock, compact && styles.textBlockCompact]}>
        <Text
          style={[
            styles.title,
            compact && styles.titleCompact,
            { color: active ? colors.primaryDark : colors.textPrimary },
          ]}
          numberOfLines={2}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
        >
          {title}
        </Text>
      </View>
    </AnimatedPressable>
  );
};

export const CategoryCard = memo(CategoryCardBase);

interface CategoryCardGridProps {
  products: Product[];
  categories?: StoreCategoryMeta[];
  selectedCategory?: ProductCategory | 'all';
  onSelectCategory: (category: ProductCategory) => void;
  compact?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}

const DEFAULT_ICON_BY_ID: Record<ProductCategory, keyof typeof Ionicons.glyphMap> = {
  water: 'water',
  sparkling_water: 'sparkles',
  still_water: 'flask',
  soft_drinks: 'wine',
  juices: 'nutrition',
  cakes_bakes: 'cafe',
  tissue: 'layers',
  baby_care: 'happy',
  offers: 'pricetag',
};

const CategoryCardGridBase: React.FC<CategoryCardGridProps> = ({
  products,
  categories,
  selectedCategory = 'all',
  onSelectCategory,
  compact = false,
  containerStyle,
}) => {
  const { language, getCategoryLabel } = useLanguage();
  const countsByCategory = useMemo(() => {
    const counts: Record<ProductCategory, number> = {
      water: 0,
      sparkling_water: 0,
      still_water: 0,
      soft_drinks: 0,
      juices: 0,
      cakes_bakes: 0,
      tissue: 0,
      baby_care: 0,
      offers: 0,
    };
    for (const product of products) {
      counts[product.category] = (counts[product.category] ?? 0) + 1;
    }
    return counts;
  }, [products]);

  const orderedItems = useMemo(() => {
    if (!categories || categories.length === 0) {
      return CATEGORY_CARDS.map((item) => ({
        id: item.id,
        title: getCategoryLabel(item.id, item.title),
        iconName: item.iconName,
        imageKey: item.imageKey,
        imageUrl: undefined as string | undefined,
      }));
    }
    return [...categories]
      .filter((c) => c.active !== false)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((c) => ({
        id: c.id,
        title:
          language === 'ar'
            ? c.nameAr || getCategoryLabel(c.id, c.nameEn)
            : c.nameEn || getCategoryLabel(c.id, c.nameEn),
        iconName: DEFAULT_ICON_BY_ID[c.id] ?? 'pricetag',
        imageKey: c.imageKey,
        imageUrl: c.imageUrl,
      }));
  }, [categories, getCategoryLabel, language]);

  const rows = useMemo(() => {
    const result: (typeof orderedItems)[] = [];
    for (let i = 0; i < orderedItems.length; i += 4) {
      result.push(orderedItems.slice(i, i + 4));
    }
    return result;
  }, [orderedItems]);

  return (
    <View style={[styles.gridWrap, containerStyle]}>
      {rows.map((row, rowIdx) => (
        <View key={rowIdx} style={styles.gridRow}>
          {row.map((item) => {
            const count = countsByCategory[item.id] ?? 0;
            return (
              <CategoryCard
                key={item.id}
                id={item.id}
                title={item.title}
                countLabel={`${count}`}
                iconName={item.iconName}
                imageKey={item.imageKey}
                imageUrl={item.imageUrl}
                active={selectedCategory === item.id}
                compact={compact}
                accessibilityLabel={`${item.title}, ${count}`}
                onSelect={onSelectCategory}
              />
            );
          })}
          {row.length < 4 &&
            Array.from({ length: 4 - row.length }).map((_, fillerIdx) => (
              <View key={`filler-${fillerIdx}`} style={styles.cardFlex} />
            ))}
        </View>
      ))}
    </View>
  );
};

export const CategoryCardGrid = memo(CategoryCardGridBase);

const styles = StyleSheet.create({
  gridWrap: {
    paddingHorizontal: 16,
    paddingTop: 4,
    gap: 10,
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 9,
  },
  cardFlex: {
    flex: 1,
  },
  card: {
    flex: 1,
    borderTopLeftRadius: 14,
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
    borderTopRightRadius: 24,
    padding: 6,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  cardCompact: {
    borderTopRightRadius: 20,
    padding: 5,
  },
  mediaWrap: {
    width: '100%',
    aspectRatio: 1,
    borderTopLeftRadius: 10,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    borderTopRightRadius: 18,
    overflow: 'hidden',
    position: 'relative',
  },
  mediaWrapCompact: {
    aspectRatio: 1.15,
    borderTopRightRadius: 16,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  countPill: {
    position: 'absolute',
    top: 4,
    left: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: RADII.pill,
  },
  countText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 9.5,
  },
  textBlock: {
    width: '100%',
    paddingHorizontal: 2,
    paddingTop: 7,
    paddingBottom: 2,
    minHeight: 38,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textBlockCompact: {
    paddingTop: 5,
    minHeight: 33,
  },
  title: {
    fontFamily: FONTS.displayBold,
    fontSize: 11.5,
    lineHeight: 14.5,
    textAlign: 'center',
  },
  titleCompact: {
    fontSize: 10.5,
    lineHeight: 13.5,
  },
});
