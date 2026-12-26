import React, { memo } from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { useLanguage } from '../i18n/LanguageContext';
import { useTheme } from '../theme/ThemeContext';

interface BahrainiDinarSymbolProps {
  size?: number;
  color?: string;
}

/**
 * Compact Bahraini Dinar currency mark ('BD' in English, 'د.ب' in Arabic)
 * aligned cleanly with price typography across the app.
 */
const BahrainiDinarSymbolBase: React.FC<BahrainiDinarSymbolProps> = ({
  size = 11,
  color,
}) => {
  const { colors } = useTheme();
  const { language } = useLanguage();
  const labelColor = color ?? colors.textPrimary;

  return (
    <Text
      accessible={false}
      style={{
        color: labelColor,
        fontSize: size,
        fontWeight: '700',
        letterSpacing: language === 'ar' ? 0 : 0.3,
      }}
    >
      {language === 'ar' ? 'د.ب' : 'BD'}
    </Text>
  );
};

export const BahrainiDinarSymbol = memo(BahrainiDinarSymbolBase);

interface RiyalPriceProps {
  amount: number;
  style?: StyleProp<TextStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  symbolSize?: number;
  prefix?: string;
  suffix?: string;
  strikethrough?: boolean;
}

/**
 * Displays a numeric price prefixed by the Bahraini Dinar symbol/code ('BD' / 'د.ب'),
 * matching typography size and text color seamlessly.
 */
const RiyalPriceBase: React.FC<RiyalPriceProps> = ({
  amount,
  style,
  containerStyle,
  symbolSize,
  prefix,
  suffix,
  strikethrough = false,
}) => {
  const { colors } = useTheme();
  const flatStyle = StyleSheet.flatten(style) ?? {};
  const resolvedFontSize =
    typeof flatStyle.fontSize === 'number' ? flatStyle.fontSize : 15;
  const resolvedColor =
    typeof flatStyle.color === 'string' ? flatStyle.color : colors.textPrimary;
  const codeSize =
    symbolSize ?? Math.max(10, Math.round(resolvedFontSize * 0.72));

  return (
    <View style={[styles.row, containerStyle]}>
      {prefix ? <Text style={style}>{prefix}</Text> : null}
      <BahrainiDinarSymbol size={codeSize} color={resolvedColor} />
      <Text
        style={[
          style,
          strikethrough ? styles.strikethrough : undefined,
        ]}
      >
        {amount.toFixed(3)}
        {suffix ?? ''}
      </Text>
    </View>
  );
};

export const RiyalPrice = memo(RiyalPriceBase);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
    flexShrink: 1,
  },
  strikethrough: {
    textDecorationLine: 'line-through',
  },
});
