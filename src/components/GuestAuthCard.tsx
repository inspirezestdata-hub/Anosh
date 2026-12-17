import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AnoshButton } from './AnoshButton';
import { RevealView } from './Motion';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuthPrompt } from '../navigation/AuthPromptContext';
import { useTheme } from '../theme/ThemeContext';
import { FONTS, RADII, SHADOWS } from '../theme/tokens';
import { AuthRedirectTarget } from '../types';

interface GuestAuthCardProps {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  message: string;
  redirectTo?: AuthRedirectTarget;
  onContinueBrowsing?: () => void;
}

/**
 * Reusable sign-in / create-account prompt card for guest views on account screens.
 */
export const GuestAuthCard: React.FC<GuestAuthCardProps> = ({
  icon = 'person-circle-outline',
  title,
  message,
  redirectTo,
  onContinueBrowsing,
}) => {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const { openAuth } = useAuthPrompt();

  return (
    <RevealView delay={35} distance={14} scaleFrom={0.98}>
      <View
        style={[
          styles.card,
          SHADOWS.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <View
          style={[
            styles.iconCircle,
            { backgroundColor: colors.surfaceBlueTint },
          ]}
        >
          <Ionicons name={icon} size={34} color={colors.primaryDark} />
        </View>
        <Text style={[styles.title, { color: colors.textPrimary }]}>
          {title}
        </Text>
        <Text style={[styles.message, { color: colors.textSecondary }]}>
          {message}
        </Text>

        <View style={styles.actions}>
          <AnoshButton
            label={t('guest.signInCta')}
            icon="log-in-outline"
            pill
            onPress={() =>
              openAuth({
                initialMode: 'login',
                redirectTo,
                promptReason: title,
              })
            }
          />
          <AnoshButton
            label={t('guest.createAccountCta')}
            icon="person-add-outline"
            variant="soft"
            pill
            onPress={() =>
              openAuth({
                initialMode: 'signup',
                redirectTo,
                promptReason: title,
              })
            }
          />
          {onContinueBrowsing ? (
            <AnoshButton
              label={t('guest.continueBrowsing')}
              variant="outline"
              compact
              onPress={onContinueBrowsing}
            />
          ) : null}
        </View>
      </View>
    </RevealView>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontFamily: FONTS.displayBold,
    fontSize: 19,
    textAlign: 'center',
  },
  message: {
    fontFamily: FONTS.body,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 320,
  },
  actions: {
    width: '100%',
    gap: 10,
    marginTop: 6,
  },
});
