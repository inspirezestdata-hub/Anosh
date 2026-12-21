import React, { memo, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { isReduceMotionEnabled, SpringPop } from './Motion';
import { useTheme } from '../theme/ThemeContext';
import { FONTS, RADII } from '../theme/tokens';

export const GLASS_TAB_BAR_HEIGHT = 66;

export function getGlassTabClearance(bottomInset: number): number {
  return GLASS_TAB_BAR_HEIGHT + Math.max(bottomInset, 10) + 18;
}

const TabBarIcon: React.FC<{
  name: keyof typeof Ionicons.glyphMap;
  focused: boolean;
  color: string;
  badge?: number;
}> = memo(({ name, focused, color, badge }) => {
  const { colors, isDark } = useTheme();
  const scale = useRef(new Animated.Value(focused ? 1.1 : 1)).current;

  useEffect(() => {
    if (isReduceMotionEnabled()) {
      scale.setValue(focused ? 1.1 : 1);
      return;
    }
    Animated.spring(scale, {
      toValue: focused ? 1.1 : 1,
      speed: 26,
      bounciness: 8,
      useNativeDriver: true,
    }).start();
  }, [focused, scale]);

  return (
    <View style={styles.iconWrap}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <Ionicons name={name} size={22} color={color} />
      </Animated.View>
      {typeof badge === 'number' && badge > 0 ? (
        <SpringPop trigger={badge} style={styles.badgeSpringWrap}>
          <View style={[styles.badge, { backgroundColor: colors.skyBlue }]}>
            <Text
              style={[
                styles.badgeText,
                { color: isDark ? '#082F49' : '#FFFFFF' },
              ]}
            >
              {badge > 99 ? '99+' : badge}
            </Text>
          </View>
        </SpringPop>
      ) : null}
    </View>
  );
});

export const LiquidGlassTabBar: React.FC<BottomTabBarProps> = ({
  state,
  descriptors,
  navigation,
  insets,
}) => {
  const { colors, isDark } = useTheme();
  const bottomOffset = Math.max(insets.bottom, 10);
  const [rowWidth, setRowWidth] = useState(0);
  const pillAnim = useRef(new Animated.Value(state.index)).current;

  useEffect(() => {
    Animated.spring(pillAnim, {
      toValue: state.index,
      speed: 22,
      bounciness: 6,
      useNativeDriver: true,
    }).start();
  }, [pillAnim, state.index]);

  const routeCount = Math.max(state.routes.length, 1);
  const horizontalPad = 6;
  const gapPx = 2;
  const slotWidth =
    rowWidth > 0
      ? (rowWidth - horizontalPad * 2 - gapPx * (routeCount - 1)) / routeCount
      : 0;
  const translateX = pillAnim.interpolate({
    inputRange: state.routes.map((_, idx) => idx),
    outputRange: state.routes.map((_, idx) => idx * (slotWidth + gapPx)),
  });

  return (
    <View
      pointerEvents="box-none"
      style={[styles.outerWrap, { bottom: bottomOffset }]}
    >
      <View
        style={[
          styles.shadowShell,
          isDark ? styles.shadowDark : styles.shadowLight,
        ]}
      >
        <View
          style={[
            styles.solidCapsule,
            {
              backgroundColor: colors.tabBarBg,
              borderColor: colors.tabBarBorder,
            },
          ]}
        >
          <View
            style={styles.tabRow}
            onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)}
          >
            {slotWidth > 0 ? (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.activePillSlider,
                  {
                    width: slotWidth,
                    backgroundColor: colors.primarySoft,
                    transform: [{ translateX }],
                  },
                ]}
              />
            ) : null}
            {state.routes.map((route, index) => {
              const { options } = descriptors[route.key];
              const isFocused = state.index === index;

              const label =
                typeof options.tabBarLabel === 'string'
                  ? options.tabBarLabel
                  : options.title ?? route.name;

              const badgeCount =
                typeof options.tabBarBadge === 'number'
                  ? options.tabBarBadge
                  : undefined;

              let iconName: keyof typeof Ionicons.glyphMap = 'home-outline';
              switch (route.name) {
                case 'HomeTab':
                  iconName = isFocused ? 'home' : 'home-outline';
                  break;
                case 'CategoriesTab':
                  iconName = isFocused ? 'grid' : 'grid-outline';
                  break;
                case 'CartTab':
                  iconName = isFocused ? 'cart' : 'cart-outline';
                  break;
                case 'OrdersTab':
                  iconName = isFocused ? 'receipt' : 'receipt-outline';
                  break;
                case 'ProfileTab':
                  iconName = isFocused ? 'person' : 'person-outline';
                  break;
              }

              const activeTint = colors.primaryDark;
              const inactiveTint = colors.textSecondary;
              const tint = isFocused ? activeTint : inactiveTint;

              const onPress = () => {
                const event = navigation.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!isFocused && !event.defaultPrevented) {
                  navigation.navigate(route.name, route.params);
                }
              };

              const onLongPress = () => {
                navigation.emit({
                  type: 'tabLongPress',
                  target: route.key,
                });
              };

              return (
                <Pressable
                  key={route.key}
                  onPress={onPress}
                  onLongPress={onLongPress}
                  accessibilityRole="button"
                  accessibilityState={isFocused ? { selected: true } : {}}
                  accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
                  style={({ pressed }) => [
                    styles.tabBtn,
                    isFocused && slotWidth === 0
                      ? [
                          styles.tabBtnActive,
                          {
                            backgroundColor: colors.primarySoft,
                          },
                        ]
                      : undefined,
                    pressed ? { opacity: 0.85 } : undefined,
                  ]}
                >
                  <TabBarIcon
                    name={iconName}
                    focused={isFocused}
                    color={tint}
                    badge={badgeCount}
                  />
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.tabLabel,
                      {
                        color: tint,
                        fontFamily: isFocused ? FONTS.bodyBold : FONTS.bodyMedium,
                        fontWeight: isFocused ? '700' : '500',
                      },
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerWrap: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 50,
  },
  shadowShell: {
    borderRadius: 34,
    height: GLASS_TAB_BAR_HEIGHT,
    ...(Platform.OS === 'ios' ? { borderCurve: 'continuous' as const } : {}),
  },
  shadowLight: {
    shadowColor: '#A61B2B',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 10,
  },
  shadowDark: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 14,
  },
  solidCapsule: {
    flex: 1,
    borderRadius: 34,
    borderWidth: 1,
    overflow: 'hidden',
    ...(Platform.OS === 'ios' ? { borderCurve: 'continuous' as const } : {}),
  },
  tabRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    gap: 2,
    position: 'relative',
  },
  activePillSlider: {
    position: 'absolute',
    left: 6,
    top: 7,
    height: 52,
    borderRadius: 26,
    ...(Platform.OS === 'ios' ? { borderCurve: 'continuous' as const } : {}),
  },
  badgeSpringWrap: {
    position: 'absolute',
    top: -4,
    right: -11,
  },
  tabBtn: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 2,
  },
  tabBtnActive: {
    ...(Platform.OS === 'ios' ? { borderCurve: 'continuous' as const } : {}),
  },
  iconWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    minWidth: 17,
    height: 17,
    borderRadius: RADII.pill,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 9.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  tabLabel: {
    fontSize: 10.5,
  },
});
