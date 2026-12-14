import React from 'react';
import { StyleProp, View, ViewProps, ViewStyle } from 'react-native';
import { Edge, useSafeAreaInsets } from 'react-native-safe-area-context';

interface SafeScreenProps extends ViewProps {
  edges?: readonly Edge[];
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * Synchronous safe-area wrapper backed by useSafeAreaInsets().
 * Unlike native <SafeAreaView>, padding is committed on Frame 0 before
 * push/pop screen transitions begin, preventing top/bottom layout jumps.
 */
export const SafeScreen: React.FC<SafeScreenProps> = ({
  edges = ['top', 'bottom'],
  style,
  children,
  ...rest
}) => {
  const insets = useSafeAreaInsets();

  const insetStyle: ViewStyle = {
    paddingTop: edges.includes('top') ? insets.top : 0,
    paddingBottom: edges.includes('bottom') ? insets.bottom : 0,
    paddingLeft: edges.includes('left') ? insets.left : 0,
    paddingRight: edges.includes('right') ? insets.right : 0,
  };

  return (
    <View style={[insetStyle, style]} {...rest}>
      {children}
    </View>
  );
};
