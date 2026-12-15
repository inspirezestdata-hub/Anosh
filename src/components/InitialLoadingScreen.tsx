import React, { useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import { useLanguage } from '../i18n/LanguageContext';
import { FONTS } from '../theme/tokens';
import { IMAGE_REGISTRY } from '../utils/imageRegistry';
import { FloatingBob } from './Motion';

/**
 * Branded initial startup screen rendered while Firebase Auth, store settings,
 * and the live Firestore catalog hydrate.
 */
export const InitialLoadingScreen: React.FC = () => {
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();

  const rippleAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let cancelled = false;
    let rippleLoop: Animated.CompositeAnimation | null = null;

    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 340,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => {
        if (cancelled || reduced) {
          return;
        }

        rippleLoop = Animated.loop(
          Animated.timing(rippleAnim, {
            toValue: 1,
            duration: 2400,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        );
        rippleLoop.start();
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      rippleLoop?.stop();
    };
  }, [fadeAnim, rippleAnim]);

  const rippleScale = rippleAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.98, 1.55],
  });
  const rippleOpacity = rippleAnim.interpolate({
    inputRange: [0, 0.3, 1],
    outputRange: [0.45, 0.25, 0],
  });

  return (
    <View style={styles.root} accessible accessibilityLabel="Anosh">
      <StatusBar style="light" />

      {/* Full-bleed Anosh Crimson -> Deep Navy Azure Gradient Backdrop */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 390 844"
          preserveAspectRatio="none"
        >
          <Defs>
            <LinearGradient id="anoshBg" x1="0" y1="0" x2="0.4" y2="1">
              <Stop offset="0" stopColor="#B81D30" stopOpacity="1" />
              <Stop offset="0.52" stopColor="#8E1524" stopOpacity="1" />
              <Stop offset="0.82" stopColor="#3B1A3C" stopOpacity="1" />
              <Stop offset="1" stopColor="#0E3B66" stopOpacity="1" />
            </LinearGradient>
            <LinearGradient id="waveTint" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#38BDF8" stopOpacity="0.22" />
              <Stop offset="1" stopColor="#0284C7" stopOpacity="0.06" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="390" height="844" fill="url(#anoshBg)" />
          <Circle cx="330" cy="110" r="145" fill="rgba(255,255,255,0.06)" />
          <Circle cx="42" cy="690" r="130" fill="rgba(56,189,248,0.12)" />
          <Path
            d="M0 708 C95 662 215 748 390 692 L390 844 L0 844 Z"
            fill="url(#waveTint)"
          />
        </Svg>
      </View>

      <Animated.View
        style={[
          styles.contentWrap,
          {
            opacity: fadeAnim,
            paddingTop: insets.top + 28,
            paddingBottom: Math.max(insets.bottom, 20) + 22,
          },
        ]}
      >
        <View style={styles.topSpacer} />

        {/* Central Animated Emblem + Typography */}
        <View style={styles.centerBlock}>
          <View style={styles.emblemStage}>
            <Animated.View
              style={[
                styles.rippleRing,
                {
                  opacity: rippleOpacity,
                  transform: [{ scale: rippleScale }],
                },
              ]}
            />
            <View style={styles.haloRing} />
            <FloatingBob amplitude={5} duration={2400}>
              <View style={styles.logoCard}>
                <Image
                  source={IMAGE_REGISTRY['anosh-logo']}
                  style={styles.logoImage}
                  contentFit="contain"
                  accessible={false}
                />
              </View>
            </FloatingBob>
          </View>

          <Text style={styles.brandWordmark}>Anosh</Text>
          <Text style={styles.brandSub}>{t('splash.brandSub')}</Text>
        </View>

        <Text style={styles.footerTag}>{t('splash.footerTag')}</Text>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#9E1B2A',
  },
  contentWrap: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  topSpacer: {
    height: 12,
  },
  centerBlock: {
    alignItems: 'center',
  },
  emblemStage: {
    width: 146,
    height: 146,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  rippleRing: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 34,
    borderWidth: 2,
    borderColor: '#7DD3FC',
  },
  haloRing: {
    position: 'absolute',
    width: 128,
    height: 128,
    borderRadius: 36,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  logoCard: {
    width: 108,
    height: 108,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#070B16',
    shadowOpacity: 0.28,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  brandWordmark: {
    fontFamily: FONTS.displayExtra,
    fontSize: 38,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.9,
  },
  brandSub: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 13.5,
    color: '#FFE4E6',
    marginTop: 4,
    textAlign: 'center',
  },
  footerTag: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 11.5,
    color: 'rgba(224, 242, 254, 0.8)',
    letterSpacing: 0.3,
  },
});
