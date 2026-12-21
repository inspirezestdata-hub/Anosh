import React, { useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  LayoutAnimation,
  Platform,
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  UIManager,
  View,
  ViewStyle,
} from 'react-native';
import { useIsFocused } from '@react-navigation/native';

// Enable LayoutAnimation on legacy Android architecture cleanly
if (
  Platform.OS === 'android' &&
  !(globalThis as { nativeFabricUIManager?: unknown }).nativeFabricUIManager &&
  typeof UIManager.setLayoutAnimationEnabledExperimental === 'function'
) {
  try {
    UIManager.setLayoutAnimationEnabledExperimental(true);
  } catch {
    // Ignored cleanly if unavailable
  }
}

export function triggerLayoutEase(): void {
  if (Platform.OS === 'web') {
    return;
  }
  try {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
  } catch {
    // No-op if layout animation is unsupported
  }
}

let cachedReduceMotion = false;
AccessibilityInfo.isReduceMotionEnabled()
  .then((enabled) => {
    cachedReduceMotion = Boolean(enabled);
  })
  .catch(() => {});

export function isReduceMotionEnabled(): boolean {
  return cachedReduceMotion;
}

interface AnimatedPressableProps extends PressableProps {
  children: React.ReactNode;
  scaleTo?: number;
  containerStyle?: StyleProp<ViewStyle>;
}

/**
 * Spring-animated tactile pressable container for cards, banners, chips, and actions.
 */
export const AnimatedPressable: React.FC<AnimatedPressableProps> = ({
  children,
  scaleTo = 0.96,
  containerStyle,
  style,
  onPressIn,
  onPressOut,
  disabled,
  ...rest
}) => {
  const scale = useRef(new Animated.Value(1)).current;

  const animateTo = (val: number) => {
    if (cachedReduceMotion) return;
    Animated.spring(scale, {
      toValue: val,
      speed: 28,
      bounciness: 6,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View style={[containerStyle, { transform: [{ scale }] }]}>
      <Pressable
        {...rest}
        disabled={disabled}
        onPressIn={(e) => {
          if (!disabled) animateTo(scaleTo);
          onPressIn?.(e);
        }}
        onPressOut={(e) => {
          animateTo(1);
          onPressOut?.(e);
        }}
        style={style}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
};

interface FloatingBobProps {
  children: React.ReactNode;
  amplitude?: number;
  duration?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Smooth infinite vertical hydration float for droplet marks & hero highlights.
 */
export const FloatingBob: React.FC<FloatingBobProps> = ({
  children,
  amplitude = 5,
  duration = 2400,
  style,
}) => {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (cachedReduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, {
          toValue: 1,
          duration: duration / 2,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(anim, {
          toValue: 0,
          duration: duration / 2,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [anim, duration]);

  const translateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [-amplitude, amplitude],
  });

  return (
    <Animated.View style={[style, { transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
};

interface LivePulseDotProps {
  color: string;
  size?: number;
}

/**
 * Pulsing beacon indicator for active orders, chilled courier tracking, and unread alerts.
 */
export const LivePulseDot: React.FC<LivePulseDotProps> = ({
  color,
  size = 8,
}) => {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (cachedReduceMotion) return;
    const loop = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: 1500,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const haloScale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 2.3],
  });
  const haloOpacity = pulse.interpolate({
    inputRange: [0, 0.7, 1],
    outputRange: [0.55, 0.15, 0],
  });

  return (
    <View
      style={{
        width: size * 2.2,
        height: size * 2.2,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Animated.View
        style={{
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
          opacity: haloOpacity,
          transform: [{ scale: haloScale }],
        }}
      />
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        }}
      />
    </View>
  );
};

interface SpringPopProps {
  children: React.ReactNode;
  trigger?: unknown;
  initialPop?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Satisfying spring bounce when trigger changes (heart toggle, add-to-cart, confirmation ring).
 */
export const SpringPop: React.FC<SpringPopProps> = ({
  children,
  trigger,
  initialPop = false,
  style,
}) => {
  const scale = useRef(new Animated.Value(initialPop ? 0.55 : 1)).current;
  const didMount = useRef(false);

  useEffect(() => {
    if (cachedReduceMotion) {
      scale.setValue(1);
      return;
    }
    if (!didMount.current) {
      didMount.current = true;
      if (!initialPop) {
        return;
      }
      Animated.spring(scale, {
        toValue: 1,
        tension: 120,
        friction: 8,
        useNativeDriver: true,
      }).start();
      return;
    }

    scale.setValue(0.8);
    Animated.spring(scale, {
      toValue: 1,
      tension: 180,
      friction: 7,
      useNativeDriver: true,
    }).start();
  }, [trigger, initialPop, scale]);

  return (
    <Animated.View style={[style, { transform: [{ scale }] }]}>
      {children}
    </Animated.View>
  );
};

interface AnimatedProgressBarProps {
  progress: number;
  trackColor: string;
  fillColor: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Smoothly animated progress bar for free delivery thresholds and rating breakdown bars.
 */
export const AnimatedProgressBar: React.FC<AnimatedProgressBarProps> = ({
  progress,
  trackColor,
  fillColor,
  height = 7,
  style,
}) => {
  const clamped = Math.max(0, Math.min(1, progress));
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (cachedReduceMotion) {
      anim.setValue(clamped);
      return;
    }
    Animated.timing(anim, {
      toValue: clamped,
      duration: 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [anim, clamped]);

  const width = anim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View
      style={[
        progressStyles.track,
        { height, backgroundColor: trackColor },
        style,
      ]}
    >
      <Animated.View
        style={[
          progressStyles.fill,
          { backgroundColor: fillColor, width },
        ]}
      />
    </View>
  );
};

const progressStyles = StyleSheet.create({
  track: {
    borderRadius: 999,
    overflow: 'hidden',
    width: '100%',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
});

export type RevealDirection = 'up' | 'down' | 'left' | 'right' | 'none';

interface RevealViewProps {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  distance?: number;
  direction?: RevealDirection;
  scaleFrom?: number;
  triggerKey?: unknown;
  style?: StyleProp<ViewStyle>;
}

/**
 * UI-thread entrance transition (fade + directional glide + optional scale).
 */
export const RevealView: React.FC<RevealViewProps> = ({
  children,
  delay = 0,
  duration = 300,
  distance = 14,
  direction = 'up',
  scaleFrom = 1,
  triggerKey,
  style,
}) => {
  const progress = useRef(
    new Animated.Value(cachedReduceMotion ? 1 : 0),
  ).current;

  useEffect(() => {
    if (cachedReduceMotion) {
      progress.setValue(1);
      return;
    }

    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [delay, duration, progress, triggerKey]);

  const opacity = progress;
  const transforms: Array<Record<string, Animated.AnimatedInterpolation<number>>> =
    [];

  if (direction === 'up' || direction === 'down') {
    const startY = direction === 'up' ? distance : -distance;
    transforms.push({
      translateY: progress.interpolate({
        inputRange: [0, 1],
        outputRange: [startY, 0],
      }),
    });
  } else if (direction === 'left' || direction === 'right') {
    const startX = direction === 'left' ? distance : -distance;
    transforms.push({
      translateX: progress.interpolate({
        inputRange: [0, 1],
        outputRange: [startX, 0],
      }),
    });
  }

  if (scaleFrom !== 1) {
    transforms.push({
      scale: progress.interpolate({
        inputRange: [0, 1],
        outputRange: [scaleFrom, 1],
      }),
    });
  }

  return (
    <Animated.View style={[style, { opacity, transform: transforms }]}>
      {children}
    </Animated.View>
  );
};

interface FocusRevealProps {
  children: React.ReactNode;
  distance?: number;
  duration?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Focus-triggered transition for persistent bottom tabs so tab switches glide smoothly
 * without touching top SafeScreen chrome.
 */
export const FocusReveal: React.FC<FocusRevealProps> = ({
  children,
  distance = 10,
  duration = 230,
  style,
}) => {
  const isFocused = useIsFocused();
  const progress = useRef(
    new Animated.Value(cachedReduceMotion || isFocused ? 1 : 0),
  ).current;

  useEffect(() => {
    if (cachedReduceMotion) {
      progress.setValue(1);
      return;
    }
    if (!isFocused) {
      progress.setValue(0);
      return;
    }

    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [duration, isFocused, progress]);

  const opacity = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.76, 1],
  });
  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [distance, 0],
  });

  return (
    <Animated.View style={[style, { opacity, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
};
