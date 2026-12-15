import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useTheme } from '../theme/ThemeContext';
import { FONTS } from '../theme/tokens';
import { IMAGE_REGISTRY } from '../utils/imageRegistry';

interface AnoshLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  onDarkBg?: boolean;
  hideIcon?: boolean;
}

export const AnoshLogo: React.FC<AnoshLogoProps> = ({
  size = 'md',
  showTagline = false,
  onDarkBg = false,
  hideIcon = false,
}) => {
  const { colors } = useTheme();
  const boxDim = size === 'lg' ? 58 : size === 'md' ? 42 : 36;
  const logoRadius = size === 'lg' ? 14 : size === 'md' ? 10 : 9;
  const wordSize = size === 'lg' ? 26 : size === 'md' ? 20 : 19;

  return (
    <View style={styles.row} accessible accessibilityLabel="Anosh">
      {!hideIcon ? (
        <View
          style={[
            styles.markWrap,
            {
              width: boxDim,
              height: boxDim,
              borderRadius: logoRadius,
            },
            onDarkBg ? { backgroundColor: '#FFFFFF', padding: 2 } : undefined,
          ]}
        >
          <Image
            source={IMAGE_REGISTRY['anosh-logo']}
            style={styles.logoImage}
            contentFit="contain"
            accessible={false}
          />
        </View>
      ) : null}
      <View style={styles.textBlock}>
        <Text
          style={[
            styles.brandText,
            {
              fontSize: wordSize,
              color: onDarkBg ? '#FFFFFF' : colors.primaryDark,
            },
          ]}
        >
          Anosh
        </Text>
        {showTagline ? (
          <Text
            style={[
              styles.tagline,
              { color: onDarkBg ? '#FFE4E6' : colors.textSecondary },
            ]}
          >
            Everyday Essentials, Delivered
          </Text>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  markWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  textBlock: {
    justifyContent: 'center',
  },
  brandText: {
    fontFamily: FONTS.displayExtra,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  tagline: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
  },
});
