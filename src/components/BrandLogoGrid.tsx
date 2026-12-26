import React, { memo, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { optimizeImageUrl } from '../utils/imageRegistry';
import { CategoryBrandMeta } from '../data/catalog';
import { useLanguage } from '../i18n/LanguageContext';
import { useTheme } from '../theme/ThemeContext';
import { FONTS, RADII, SHADOWS } from '../theme/tokens';
import { AnimatedPressable } from './Motion';

interface BrandArtworkProps {
  brandId: string;
  imageUrl?: string;
  accentColor?: string;
}

/**
 * Displays an uploaded brand photo when provided, falling back to a crisp vector emblem.
 */
export const BrandArtwork: React.FC<BrandArtworkProps> = ({
  brandId,
  imageUrl,
  accentColor = '#0284C7',
}) => {
  const cleanUrl = imageUrl?.trim();
  const optimizedUrl = cleanUrl ? optimizeImageUrl(cleanUrl) : '';
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [optimizedUrl]);

  if (optimizedUrl && /^(https?:|data:|file:)/i.test(optimizedUrl) && !imgError) {
    return (
      <View style={styles.artworkStage}>
        <Image
          source={{ uri: optimizedUrl }}
          style={styles.brandPhoto}
          contentFit="contain"
          cachePolicy="memory-disk"
          recyclingKey={brandId}
          transition={100}
          onError={() => setImgError(true)}
        />
      </View>
    );
  }

  switch (brandId) {
    case 'Aqua Clear':
      return (
        <View style={styles.artworkStage}>
          <Svg viewBox="0 0 180 110" width="90%" height="90%">
            <Defs>
              <LinearGradient id="aqcGrad" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#2B84C6" />
                <Stop offset="1" stopColor="#1B5B92" />
              </LinearGradient>
            </Defs>
            <Path
              d="M34 20 L34 52 C34 58 38 62 45 62 L58 62 C64 62 68 57 68 51 L68 38 C68 31 75 27 83 31 L108 42"
              fill="none"
              stroke="url(#aqcGrad)"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M50 22 L50 51"
              stroke="url(#aqcGrad)"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <Path
              d="M118 20 L118 52 C118 59 113 62 104 62 L85 62 C78 62 75 56 80 51 C85 46 95 50 94 56"
              fill="none"
              stroke="url(#aqcGrad)"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <Path
              d="M134 20 L134 62 C134 68 128 73 116 73 L55 73 C44 73 39 67 45 62"
              fill="none"
              stroke="url(#aqcGrad)"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <Path
              d="M148 22 L148 56 C148 63 142 68 134 68"
              fill="none"
              stroke="url(#aqcGrad)"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <Circle cx="102" cy="73" r="3" fill="#4BA3D9" />
            <Circle cx="30" cy="84" r="2" fill="#2B84C6" />
            <Circle cx="30" cy="91" r="2" fill="#2B84C6" />
            <SvgText
              x="95"
              y="91"
              fill="#22689B"
              fontSize="14.5"
              fontWeight="700"
              letterSpacing="1.6"
              textAnchor="middle"
            >
              AQUA CLEAR
            </SvgText>
          </Svg>
        </View>
      );

    case 'Aqua 8':
      return (
        <View style={styles.artworkStage}>
          <Svg viewBox="0 0 180 110" width="90%" height="90%">
            <Defs>
              <LinearGradient id="aq8Top" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#2A95D6" />
                <Stop offset="1" stopColor="#66C2EC" />
              </LinearGradient>
              <LinearGradient id="aq8Bot" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#2E9D6F" />
                <Stop offset="1" stopColor="#94D22B" />
              </LinearGradient>
            </Defs>
            <SvgText
              x="64"
              y="46"
              fill="#6D2878"
              fontSize="27"
              fontWeight="800"
              textAnchor="middle"
            >
              أكوا
            </SvgText>
            <SvgText
              x="63"
              y="72"
              fill="#6D2878"
              fontSize="23"
              fontWeight="800"
              letterSpacing="-0.5"
              textAnchor="middle"
            >
              aqua
            </SvgText>
            <Circle
              cx="132"
              cy="37"
              r="21"
              fill="none"
              stroke="url(#aq8Top)"
              strokeWidth="10"
            />
            <Circle
              cx="132"
              cy="73"
              r="22"
              fill="none"
              stroke="url(#aq8Bot)"
              strokeWidth="10"
            />
            <Circle cx="132" cy="37" r="7" fill="#FFFFFF" />
            <Circle cx="132" cy="73" r="7.5" fill="#FFFFFF" />
            <Circle cx="46" cy="90" r="11" fill="#BCE8EA" />
            <SvgText
              x="46"
              y="93.5"
              fill="#2B7A8B"
              fontSize="9.5"
              fontWeight="800"
              textAnchor="middle"
            >
              pH 8
            </SvgText>
          </Svg>
        </View>
      );

    case 'Aqua 7':
      return (
        <View style={styles.artworkStage}>
          <Svg viewBox="0 0 180 110" width="90%" height="90%">
            <Defs>
              <LinearGradient id="aq7Wave" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#1D4ED8" />
                <Stop offset="1" stopColor="#0EA5E9" />
              </LinearGradient>
            </Defs>
            <Circle cx="122" cy="38" r="2.2" fill="#0EA5E9" />
            <Circle cx="129" cy="31" r="3" fill="#0284C7" />
            <Circle cx="124" cy="22" r="4" fill="#1D4ED8" />
            <Circle cx="134" cy="26" r="2" fill="#38BDF8" />
            <Circle cx="138" cy="18" r="2.8" fill="#0284C7" />
            <Circle cx="131" cy="13" r="2" fill="#0EA5E9" />
            <SvgText
              x="76"
              y="66"
              fill="#1E40AF"
              fontSize="26"
              fontWeight="900"
              letterSpacing="1.2"
              textAnchor="middle"
            >
              AQUA
            </SvgText>
            <Path
              d="M126 42 L156 42 L139 74"
              fill="none"
              stroke="#1E40AF"
              strokeWidth="6.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M14 58 Q38 47 64 58 T114 58 T164 56"
              fill="none"
              stroke="url(#aq7Wave)"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </Svg>
        </View>
      );

    case 'Aqua Cool':
      return (
        <View style={styles.artworkStage}>
          <Svg viewBox="0 0 180 110" width="90%" height="90%">
            <Path
              d="M42 20 C24 44 17 58 17 70 C17 85 28 96 42 96 C56 96 67 85 67 70 C67 58 60 44 42 20 Z"
              fill="#F0F9FF"
              stroke="#0F5D9E"
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            <Path
              d="M21 69 Q32 64 42 69 T63 69 L63 75 Q52 70 42 75 T21 75 Z"
              fill="#0F5D9E"
            />
            <Path
              d="M20 79 Q31 74 42 79 T64 79 L62 86 Q51 81 42 86 T22 86 Z"
              fill="#0F5D9E"
            />
            <SvgText
              x="119"
              y="47"
              fill="#0F5D9E"
              fontSize="24"
              fontWeight="900"
              letterSpacing="1"
              textAnchor="middle"
            >
              AQUA
            </SvgText>
            <SvgText
              x="120"
              y="72"
              fill="#0F5D9E"
              fontSize="24"
              fontWeight="900"
              letterSpacing="1"
              textAnchor="middle"
            >
              COOL
            </SvgText>
            <SvgText
              x="120"
              y="88"
              fill="#0E9F6E"
              fontSize="9.2"
              fontWeight="700"
              fontStyle="italic"
              textAnchor="middle"
            >
              Ultra Pure Drinking Water
            </SvgText>
          </Svg>
        </View>
      );

    case 'Areej':
      return (
        <View style={styles.artworkStage}>
          <Svg viewBox="0 0 180 110" width="90%" height="90%">
            <SvgText
              x="82"
              y="49"
              fill="#1E40AF"
              fontSize="36"
              fontWeight="900"
              textAnchor="middle"
            >
              أريج
            </SvgText>
            <Circle cx="136" cy="24" r="3.5" fill="#06B6D4" />
            <Circle cx="145" cy="30" r="2.5" fill="#0284C7" />
            <Circle cx="138" cy="36" r="4" fill="#38BDF8" />
            <Circle cx="148" cy="41" r="2.2" fill="#0284C7" />
            <Circle cx="132" cy="46" r="2.8" fill="#06B6D4" />
            <Circle cx="142" cy="50" r="3.2" fill="#38BDF8" />
            <Circle cx="26" cy="70" r="3" fill="#06B6D4" />
            <Circle cx="34" cy="74" r="3.8" fill="#38BDF8" />
            <Circle cx="24" cy="80" r="2.5" fill="#0284C7" />
            <Circle cx="33" cy="84" r="3.4" fill="#06B6D4" />
            <Circle cx="26" cy="91" r="2.5" fill="#38BDF8" />
            <SvgText
              x="100"
              y="87"
              fill="#1E40AF"
              fontSize="26"
              fontWeight="900"
              letterSpacing="1.6"
              textAnchor="middle"
            >
              AREEJ
            </SvgText>
          </Svg>
        </View>
      );

    case 'Furata':
      return (
        <View style={[styles.artworkStage, { backgroundColor: '#EDF9F5' }]}>
          <Svg viewBox="0 0 180 110" width="100%" height="100%">
            <Rect x="0" y="0" width="180" height="110" fill="#EDF9F5" />
            <Path
              d="M52 12 L52 44 M52 38 L44 20 M52 42 L60 22"
              stroke="#9CA3AF"
              strokeWidth="1.2"
              fill="none"
            />
            <Circle cx="52" cy="12" r="4.5" fill="none" stroke="#9CA3AF" strokeWidth="1" />
            <Circle cx="44" cy="19" r="3.5" fill="none" stroke="#9CA3AF" strokeWidth="1" />
            <Circle cx="60" cy="21" r="3.2" fill="none" stroke="#9CA3AF" strokeWidth="1" />
            <Circle
              cx="148"
              cy="28"
              r="18"
              fill="#D1FAE5"
              stroke="#34D399"
              strokeWidth="1.5"
            />
            <SvgText
              x="148"
              y="24"
              fill="#047857"
              fontSize="10"
              fontWeight="800"
              textAnchor="middle"
            >
              0%
            </SvgText>
            <SvgText
              x="148"
              y="33"
              fill="#047857"
              fontSize="7"
              fontWeight="700"
              textAnchor="middle"
            >
              صوديوم
            </SvgText>
            <SvgText
              x="148"
              y="41"
              fill="#065F46"
              fontSize="6.5"
              fontWeight="700"
              textAnchor="middle"
            >
              Sodium
            </SvgText>
            <SvgText
              x="90"
              y="69"
              fill="#1D63DC"
              fontSize="31"
              fontWeight="800"
              fontStyle="italic"
              textAnchor="middle"
            >
              Furata
            </SvgText>
            <SvgText
              x="95"
              y="91"
              fill="#9CA3AF"
              fontSize="16"
              fontWeight="700"
              textAnchor="middle"
            >
              فراتا
            </SvgText>
          </Svg>
        </View>
      );

    case 'Anosh Fizz':
      return (
        <View style={[styles.artworkStage, { backgroundColor: '#FFF1F2' }]}>
          <Svg viewBox="0 0 180 110" width="100%" height="100%">
            <Defs>
              <LinearGradient id="afGrad" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#D80A0D" />
                <Stop offset="1" stopColor="#9E1B2A" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="180" height="110" fill="#FFF1F2" />
            <Path
              d="M14 78 Q58 58 102 74 T168 62 L168 110 L14 110 Z"
              fill="url(#afGrad)"
              opacity="0.14"
            />
            <Circle cx="136" cy="24" r="4" fill="#E11D48" opacity="0.28" />
            <Circle cx="148" cy="34" r="6" fill="#E11D48" opacity="0.2" />
            <Circle cx="34" cy="28" r="5" fill="#E11D48" opacity="0.2" />
            <Rect x="25" y="34" width="130" height="40" rx="20" fill="url(#afGrad)" />
            <SvgText
              x="90"
              y="60"
              fill="#FFFFFF"
              fontSize="18"
              fontWeight="900"
              letterSpacing="1.2"
              textAnchor="middle"
            >
              ANOSH FIZZ
            </SvgText>
            <SvgText
              x="90"
              y="90"
              fill="#9E1B2A"
              fontSize="10"
              fontWeight="700"
              letterSpacing="1.6"
              textAnchor="middle"
            >
              CLASSIC COLA
            </SvgText>
          </Svg>
        </View>
      );

    case 'RedSpark':
      return (
        <View style={[styles.artworkStage, { backgroundColor: '#FFF5F7' }]}>
          <Svg viewBox="0 0 180 110" width="100%" height="100%">
            <Defs>
              <LinearGradient id="rsGrad" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#F43F5E" />
                <Stop offset="1" stopColor="#BE123C" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="180" height="110" fill="#FFF5F7" />
            {/* Fizz starburst */}
            <Path
              d="M90 12 L94 24 L106 20 L99 30 L108 38 L95 36 L90 46 L85 36 L72 38 L81 30 L74 20 L86 24 Z"
              fill="url(#rsGrad)"
            />
            <Circle cx="122" cy="24" r="3" fill="#FB7185" />
            <Circle cx="130" cy="32" r="2" fill="#E11D48" />
            <Circle cx="56" cy="28" r="2.8" fill="#FB7185" />
            <SvgText
              x="90"
              y="74"
              fill="#BE123C"
              fontSize="24"
              fontWeight="900"
              fontStyle="italic"
              letterSpacing="0.4"
              textAnchor="middle"
            >
              RedSpark
            </SvgText>
            <SvgText
              x="90"
              y="91"
              fill="#E11D48"
              fontSize="9.5"
              fontWeight="700"
              letterSpacing="1.4"
              textAnchor="middle"
            >
              BERRY &amp; CHERRY FIZZ
            </SvgText>
          </Svg>
        </View>
      );

    case 'BlueWave':
      return (
        <View style={[styles.artworkStage, { backgroundColor: '#F0F9FF' }]}>
          <Svg viewBox="0 0 180 110" width="100%" height="100%">
            <Defs>
              <LinearGradient id="bwGrad" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#0369A1" />
                <Stop offset="1" stopColor="#06B6D4" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="180" height="110" fill="#F0F9FF" />
            <Path
              d="M22 44 Q48 22 78 38 T136 30 T160 40"
              fill="none"
              stroke="url(#bwGrad)"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <Circle cx="44" cy="26" r="3" fill="#38BDF8" />
            <Circle cx="120" cy="20" r="2.5" fill="#0284C7" />
            <Circle cx="144" cy="24" r="3.5" fill="#06B6D4" />
            <SvgText
              x="90"
              y="70"
              fill="#0369A1"
              fontSize="24"
              fontWeight="900"
              letterSpacing="0.5"
              textAnchor="middle"
            >
              BlueWave
            </SvgText>
            <SvgText
              x="90"
              y="88"
              fill="#0284C7"
              fontSize="9.5"
              fontWeight="700"
              letterSpacing="1.2"
              textAnchor="middle"
            >
              ICE LEMON-LIME SODA
            </SvgText>
          </Svg>
        </View>
      );

    case 'CrispCo':
      return (
        <View style={[styles.artworkStage, { backgroundColor: '#F0FDFA' }]}>
          <Svg viewBox="0 0 180 110" width="100%" height="100%">
            <Rect x="0" y="0" width="180" height="110" fill="#F0FDFA" />
            <Rect
              x="26"
              y="22"
              width="128"
              height="66"
              rx="14"
              fill="#FFFFFF"
              stroke="#0F766E"
              strokeWidth="2.5"
            />
            <Circle cx="90" cy="36" r="6" fill="#CCFBF1" stroke="#0F766E" strokeWidth="1.5" />
            <Path d="M90 31 L91.5 34.5 L95 36 L91.5 37.5 L90 41 L88.5 37.5 L85 36 L88.5 34.5 Z" fill="#0F766E" />
            <SvgText
              x="90"
              y="62"
              fill="#0F766E"
              fontSize="22"
              fontWeight="800"
              letterSpacing="1"
              textAnchor="middle"
            >
              CrispCo
            </SvgText>
            <SvgText
              x="90"
              y="78"
              fill="#115E59"
              fontSize="8.8"
              fontWeight="700"
              letterSpacing="1.4"
              textAnchor="middle"
            >
              TONIC &amp; MIXERS
            </SvgText>
          </Svg>
        </View>
      );

    case 'OrangePop':
      return (
        <View style={[styles.artworkStage, { backgroundColor: '#FFF7ED' }]}>
          <Svg viewBox="0 0 180 110" width="100%" height="100%">
            <Rect x="0" y="0" width="180" height="110" fill="#FFF7ED" />
            {/* Citrus slice badge */}
            <Circle cx="90" cy="33" r="17" fill="#F97316" />
            <Circle cx="90" cy="33" r="13.5" fill="#FFEDD5" />
            <Circle cx="90" cy="33" r="11" fill="#FB923C" />
            <Path
              d="M90 22 L90 44 M79 33 L101 33 M82 25 L98 41 M98 25 L82 41"
              stroke="#FFF7ED"
              strokeWidth="1.6"
            />
            <Circle cx="122" cy="24" r="3" fill="#F97316" opacity="0.6" />
            <Circle cx="130" cy="33" r="2.2" fill="#EA580C" opacity="0.7" />
            <SvgText
              x="90"
              y="73"
              fill="#C2410C"
              fontSize="22"
              fontWeight="900"
              fontStyle="italic"
              textAnchor="middle"
            >
              OrangePop
            </SvgText>
            <SvgText
              x="90"
              y="90"
              fill="#EA580C"
              fontSize="9.2"
              fontWeight="700"
              letterSpacing="1.2"
              textAnchor="middle"
            >
              TANGY CITRUS SPARKLE
            </SvgText>
          </Svg>
        </View>
      );

    case 'FrostDew':
      return (
        <View style={[styles.artworkStage, { backgroundColor: '#F0FDF4' }]}>
          <Svg viewBox="0 0 180 110" width="100%" height="100%">
            <Defs>
              <LinearGradient id="fdGrad" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#16A34A" />
                <Stop offset="1" stopColor="#84CC16" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="180" height="110" fill="#F0FDF4" />
            <Path
              d="M96 14 L82 32 L92 32 L85 47 L102 27 L91 27 Z"
              fill="url(#fdGrad)"
            />
            <Circle cx="120" cy="25" r="3.2" fill="#4ADE80" />
            <Circle cx="62" cy="29" r="2.5" fill="#22C55E" />
            <SvgText
              x="90"
              y="71"
              fill="#15803D"
              fontSize="24"
              fontWeight="900"
              fontStyle="italic"
              letterSpacing="0.5"
              textAnchor="middle"
            >
              FrostDew
            </SvgText>
            <SvgText
              x="90"
              y="89"
              fill="#166534"
              fontSize="9.2"
              fontWeight="700"
              letterSpacing="1.2"
              textAnchor="middle"
            >
              CHARGED LIME &amp; MINT
            </SvgText>
          </Svg>
        </View>
      );

    default: {
      const cleanName = brandId.trim() || 'Anosh';
      return (
        <View style={styles.artworkStage}>
          <Svg viewBox="0 0 180 110" width="90%" height="90%">
            <Defs>
              <LinearGradient id="customBrandGrad" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={accentColor} />
                <Stop offset="1" stopColor="#0E3B66" />
              </LinearGradient>
            </Defs>
            <Path
              d="M90 14 C90 14 112 39 112 53 A22 22 0 1 1 68 53 C68 39 90 14 90 14 Z"
              fill="url(#customBrandGrad)"
              opacity={0.14}
            />
            <Path
              d="M90 22 C90 22 104 39 104 49 A14 14 0 1 1 76 49 C76 39 90 22 90 22 Z"
              fill="url(#customBrandGrad)"
            />
            <SvgText
              x="90"
              y="92"
              fill="#0E3B66"
              fontSize="14.5"
              fontWeight="700"
              letterSpacing="1"
              textAnchor="middle"
            >
              {cleanName.toUpperCase().slice(0, 14)}
            </SvgText>
          </Svg>
        </View>
      );
    }
  }
};

interface CategoryBrandsGridProps {
  brands: readonly CategoryBrandMeta[];
  title: string;
  subtitle: string;
  viewAllLabel?: string;
  onSelectBrand: (brand: CategoryBrandMeta) => void;
  onViewAll?: () => void;
}

const CategoryBrandsGridBase: React.FC<CategoryBrandsGridProps> = ({
  brands,
  title,
  subtitle,
  viewAllLabel,
  onSelectBrand,
  onViewAll,
}) => {
  const { colors } = useTheme();
  const { language } = useLanguage();

  const rowStarts = Array.from(
    { length: Math.ceil(brands.length / 2) },
    (_, i) => i * 2,
  );

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            {title}
          </Text>
          <Text style={[styles.sectionSub, { color: colors.textSecondary }]}>
            {subtitle}
          </Text>
        </View>
        {onViewAll && viewAllLabel ? (
          <AnimatedPressable
            scaleTo={0.96}
            onPress={onViewAll}
            accessibilityRole="button"
            accessibilityLabel={viewAllLabel}
            style={[
              styles.viewAllPill,
              {
                backgroundColor: colors.primarySoft,
                borderColor: colors.primary,
              },
            ]}
          >
            <Text style={[styles.viewAllText, { color: colors.primaryDark }]}>
              {viewAllLabel}
            </Text>
          </AnimatedPressable>
        ) : null}
      </View>

      <View style={styles.gridWrap}>
        {rowStarts.map((rowStart) => (
          <View key={rowStart} style={styles.gridRow}>
            {brands.slice(rowStart, rowStart + 2).map((brand) => {
              const displayName =
                language === 'ar' ? brand.arName : brand.enName;
              return (
                <AnimatedPressable
                  key={brand.id}
                  scaleTo={0.96}
                  containerStyle={styles.cardFlex}
                  onPress={() => onSelectBrand(brand)}
                  accessibilityRole="button"
                  accessibilityLabel={displayName}
                  style={[
                    styles.brandCard,
                    SHADOWS.card,
                    {
                      backgroundColor: '#FFFFFF',
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View style={styles.logoFrame}>
                    <BrandArtwork
                      brandId={brand.id}
                      imageUrl={brand.imageUrl}
                      accentColor={brand.accentColor}
                    />
                  </View>
                  <View
                    style={[
                      styles.divider,
                      { backgroundColor: colors.border },
                    ]}
                  />
                  <View style={styles.labelWrap}>
                    <Text
                      style={[styles.brandLabel, { color: '#0F172A' }]}
                      numberOfLines={1}
                    >
                      {displayName}
                    </Text>
                  </View>
                </AnimatedPressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
};

export const CategoryBrandsGrid = memo(CategoryBrandsGridBase);

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 16,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sectionTitle: {
    fontFamily: FONTS.displaySemi,
    fontSize: 16,
    fontWeight: '700',
  },
  sectionSub: {
    fontFamily: FONTS.body,
    fontSize: 12,
    marginTop: 2,
  },
  viewAllPill: {
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  viewAllText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 11.5,
    fontWeight: '600',
  },
  gridWrap: {
    gap: 12,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'stretch',
  },
  cardFlex: {
    flex: 1,
  },
  brandCard: {
    borderRadius: RADII.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  logoFrame: {
    width: '100%',
    aspectRatio: 1.4,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
  },
  artworkStage: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADII.sm,
    overflow: 'hidden',
  },
  brandPhoto: {
    width: '100%',
    height: '100%',
  },
  divider: {
    height: 1,
    width: '100%',
  },
  labelWrap: {
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  brandLabel: {
    fontFamily: FONTS.bodySemi,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
});
