import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { triggerLayoutEase } from './Motion';
import { useLanguage } from '../i18n/LanguageContext';
import { useTheme } from '../theme/ThemeContext';
import { FONTS, RADII } from '../theme/tokens';

interface LanguageSwitchProps {
  variant?: 'compact' | 'segmented';
  onDarkBg?: boolean;
  showIcon?: boolean;
}

export const LanguageSwitch: React.FC<LanguageSwitchProps> = ({
  variant = 'compact',
  onDarkBg = false,
  showIcon = true,
}) => {
  const { language, setLanguage, toggleLanguage, t } = useLanguage();
  const { colors } = useTheme();

  if (variant === 'segmented') {
    return (
      <View
        style={[
          styles.segmentedWrap,
          {
            backgroundColor: colors.surfaceBlueTint,
            borderColor: colors.border,
          },
        ]}
      >
        {(['en', 'ar'] as const).map((lang) => {
          const active = language === lang;
          return (
            <Pressable
              key={lang}
              onPress={() => {
                if (language !== lang) {
                  triggerLayoutEase();
                  setLanguage(lang);
                }
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={
                lang === 'ar'
                  ? t('common.langSwitchToArabic')
                  : t('common.langSwitchToEnglish')
              }
              style={[
                styles.segmentBtn,
                active && { backgroundColor: colors.primary },
              ]}
            >
              <Text
                style={[
                  styles.segmentText,
                  { color: active ? '#FFFFFF' : colors.textPrimary },
                ]}
              >
                {lang === 'en' ? t('common.english') : t('common.arabic')}
              </Text>
            </Pressable>
          );
        })}
      </View>
    );
  }

  return (
    <Pressable
      onPress={() => {
        triggerLayoutEase();
        toggleLanguage();
      }}
      accessibilityRole="button"
      accessibilityLabel={
        language === 'en'
          ? t('common.langSwitchToArabic')
          : t('common.langSwitchToEnglish')
      }
      style={({ pressed }) => [
        styles.compactPill,
        {
          backgroundColor: onDarkBg
            ? 'rgba(255, 255, 255, 0.14)'
            : colors.surfaceBlueTint,
          borderColor: onDarkBg
            ? 'rgba(255, 255, 255, 0.24)'
            : colors.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      {showIcon ? (
        <Ionicons
          name="globe-outline"
          size={14}
          color={onDarkBg ? '#FFFFFF' : colors.primaryDark}
        />
      ) : null}
      <Text
        style={[
          styles.compactText,
          { color: onDarkBg ? '#FFFFFF' : colors.primaryDark },
        ]}
      >
        {t('common.langShort')}
      </Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  compactPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 10,
    minHeight: 36,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  compactText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
  },
  segmentedWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADII.pill,
    borderWidth: 1,
    padding: 3,
    gap: 3,
  },
  segmentBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  segmentText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 11.5,
  },
});
