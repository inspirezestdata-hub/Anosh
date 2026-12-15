import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { FONTS, RADII, SHADOWS } from '../theme/tokens';

type ButtonVariant =
  | 'primary'
  | 'red'
  | 'danger'
  | 'softDanger'
  | 'soft'
  | 'outline'
  | 'ghost';

interface AnoshButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: keyof typeof Ionicons.glyphMap;
  iconRight?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  loading?: boolean;
  loadingLabel?: string;
  fullWidth?: boolean;
  compact?: boolean;
  pill?: boolean;
  style?: ViewStyle;
  accessibilityLabel?: string;
}

export const AnoshButton: React.FC<AnoshButtonProps> = ({
  label,
  onPress,
  variant = 'primary',
  icon,
  iconRight,
  disabled = false,
  loading = false,
  loadingLabel,
  fullWidth = true,
  compact = false,
  pill = false,
  style,
  accessibilityLabel,
}) => {
  const { colors } = useTheme();
  const pressScale = useRef(new Animated.Value(1)).current;
  const loadingPulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!loading) {
      loadingPulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(loadingPulse, {
          toValue: 0.72,
          duration: 520,
          useNativeDriver: true,
        }),
        Animated.timing(loadingPulse, {
          toValue: 1,
          duration: 520,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [loading, loadingPulse]);

  const animateScale = (toValue: number) => {
    Animated.spring(pressScale, {
      toValue,
      speed: 32,
      bounciness: 6,
      useNativeDriver: true,
    }).start();
  };

  const getColors = (pressed: boolean) => {
    if (disabled) {
      return {
        bg: colors.surfaceMuted,
        text: colors.textTertiary,
        border: colors.border,
      };
    }
    switch (variant) {
      case 'red':
        return {
          bg: pressed ? colors.primaryDark : colors.primary,
          text: colors.textOnPrimary,
          border: 'transparent',
        };
      case 'danger':
        return {
          bg: pressed ? colors.onDangerSoft : colors.danger,
          text: '#FFFFFF',
          border: 'transparent',
        };
      case 'softDanger':
        return {
          bg: pressed ? colors.danger : colors.dangerSoft,
          text: pressed ? '#FFFFFF' : colors.onDangerSoft,
          border: 'transparent',
        };
      case 'soft':
        return {
          bg: pressed ? colors.primarySoft : colors.surfaceBlueTint,
          text: colors.primaryDark,
          border: 'transparent',
        };
      case 'outline':
        return {
          bg: pressed ? colors.surfaceBlueTint : colors.surface,
          text: colors.primaryDark,
          border: colors.borderStrong,
        };
      case 'ghost':
        return {
          bg: pressed ? colors.surfaceBlueTint : 'transparent',
          text: colors.primaryDark,
          border: 'transparent',
        };
      case 'primary':
      default:
        return {
          bg: pressed ? colors.primaryPressed : colors.primary,
          text: colors.textOnPrimary,
          border: 'transparent',
        };
    }
  };

  return (
    <Animated.View
      style={[
        fullWidth ? styles.fullWidth : undefined,
        { transform: [{ scale: pressScale }] },
      ]}
    >
      <Pressable
        onPress={onPress}
        onPressIn={() => {
          if (!disabled && !loading) animateScale(0.965);
        }}
        onPressOut={() => animateScale(1)}
        disabled={disabled || loading}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ disabled: disabled || loading }}
        style={({ pressed }) => {
          const c = getColors(pressed);
          return [
            styles.base,
            compact ? styles.compact : styles.regular,
            pill ? styles.pill : undefined,
            fullWidth ? styles.fullWidth : undefined,
            (variant === 'primary' || variant === 'red') && !disabled
              ? SHADOWS.buttonBlue
              : undefined,
            {
              backgroundColor: c.bg,
              borderColor: c.border,
              borderWidth: variant === 'outline' ? 1 : 0,
              opacity: pressed ? 0.96 : loading ? 0.92 : 1,
            },
            style,
          ];
        }}
      >
      {loading ? (
        <Animated.View style={[styles.content, { opacity: loadingPulse }]}>
          <ActivityIndicator
            size="small"
            color={
              variant === 'outline' || variant === 'ghost' || variant === 'soft'
                ? colors.primaryDark
                : colors.white
            }
          />
          {loadingLabel ? (
            <Text
              numberOfLines={1}
              style={[
                styles.label,
                compact ? styles.labelCompact : undefined,
                { color: getColors(false).text },
              ]}
            >
              {loadingLabel}
            </Text>
          ) : null}
        </Animated.View>
      ) : (
        <View style={styles.content}>
          {icon ? (
            <Ionicons
              name={icon}
              size={compact ? 17 : 19}
              color={getColors(false).text}
              accessible={false}
            />
          ) : null}
          <Text
            numberOfLines={1}
            style={[
              styles.label,
              compact ? styles.labelCompact : undefined,
              { color: getColors(false).text },
            ]}
          >
            {label}
          </Text>
          {iconRight ? (
            <Ionicons
              name={iconRight}
              size={compact ? 16 : 18}
              color={getColors(false).text}
              accessible={false}
            />
          ) : null}
        </View>
      )}
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  regular: {
    paddingVertical: 13,
    paddingHorizontal: 18,
  },
  compact: {
    minHeight: 42,
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  pill: {
    borderRadius: RADII.pill,
  },
  fullWidth: {
    width: '100%',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  label: {
    fontFamily: FONTS.bodySemi,
    fontSize: 14.5,
    fontWeight: '600',
    letterSpacing: 0.15,
  },
  labelCompact: {
    fontSize: 13.5,
  },
});
