import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useToast } from '../context/AppContext';
import { useTheme } from '../theme/ThemeContext';
import { FONTS, HIT_SLOP, RADII, SHADOWS } from '../theme/tokens';

export const ToastBanner: React.FC = () => {
  const { toast, dismissToast } = useToast();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const slideAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!toast) {
      slideAnim.setValue(0);
      return;
    }
    slideAnim.setValue(0);
    Animated.spring(slideAnim, {
      toValue: 1,
      speed: 22,
      bounciness: 8,
      useNativeDriver: true,
    }).start();
  }, [toast, slideAnim]);

  if (!toast) return null;

  const isError = toast.tone === 'red';
  const bg = isError ? '#991B1B' : '#0F172A';
  const iconColor = isError ? '#FEE2E2' : colors.cyanSoft;

  const translateY = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-28, 0],
  });
  const scale = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.94, 1],
  });

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.container,
        { top: Math.max(insets.top + 10, 18) },
      ]}
    >
      <Animated.View
        style={{
          opacity: slideAnim.interpolate({
            inputRange: [0, 0.4, 1],
            outputRange: [0, 1, 1],
            extrapolate: 'clamp',
          }),
          transform: [{ translateY }, { scale }],
          maxWidth: 420,
          width: '100%',
          alignItems: 'center',
        }}
      >
        <Pressable
          onPress={dismissToast}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[
            styles.banner,
            SHADOWS.elevated,
            { backgroundColor: bg },
          ]}
        >
          <Ionicons
            name={isError ? 'alert-circle' : 'checkmark-circle'}
            size={19}
            color={iconColor}
            accessible={false}
          />
          <View style={styles.textWrap}>
            <Text style={styles.title} numberOfLines={1}>
              {toast.title}
            </Text>
            {toast.body ? (
              <Text style={styles.body} numberOfLines={2}>
                {toast.body}
              </Text>
            ) : null}
          </View>
          <Pressable
            onPress={dismissToast}
            hitSlop={HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Dismiss notification"
          >
            <Ionicons name="close" size={17} color="#EEF0FF" />
          </Pressable>
        </Pressable>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 999,
    alignItems: 'center',
  },
  banner: {
    maxWidth: 420,
    width: '100%',
    borderRadius: RADII.pill,
    paddingVertical: 11,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  textWrap: {
    flex: 1,
  },
  title: {
    fontFamily: FONTS.bodySemi,
    color: '#EEF0FF',
    fontSize: 13,
    fontWeight: '600',
  },
  body: {
    fontFamily: FONTS.body,
    color: '#BAE6FD',
    fontSize: 11.5,
    fontWeight: '400',
    marginTop: 1,
  },
});
