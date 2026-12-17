import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeScreen } from '../../components/SafeScreen';
import { Ionicons } from '@expo/vector-icons';
import { AnoshButton } from '../../components/AnoshButton';
import { AnoshInput } from '../../components/AnoshInput';
import {
  FloatingBob,
  RevealView,
  triggerLayoutEase,
} from '../../components/Motion';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useApp } from '../../context/AppContext';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { useTheme } from '../../theme/ThemeContext';
import { FONTS, RADII, SHADOWS } from '../../theme/tokens';
import { AuthStackParamList } from '../../types';
import { validateEmail } from '../../utils/validation';

type Props = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

export const ForgotPasswordScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors } = useTheme();
  const { requestPasswordReset } = useApp();
  const { refreshControl } = usePullToRefresh();

  const [step, setStep] = useState<'email' | 'verify'>('email');
  const [email, setEmail] = useState(route.params?.initialEmail ?? '');
  const [error, setError] = useState<string | null>(null);

  const handleRequestCode = async () => {
    const emailErr = validateEmail(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }
    const res = await requestPasswordReset(email);
    if (!res.ok) {
      setError(res.error ?? 'Could not send reset email.');
      return;
    }
    setError(null);
    triggerLayoutEase();
    setStep('verify');
  };

  return (
    <SafeScreen
      edges={['top']}
      style={[styles.safe, { backgroundColor: colors.surface }]}
    >
      <ScreenHeader
        title="Reset Password"
        subtitle={
          step === 'email'
            ? 'Send Firebase password reset link'
            : 'Check your email inbox'
        }
        onBack={() => navigation.goBack()}
      />
      <KeyboardAvoidingView
        style={[styles.flex, { backgroundColor: colors.canvas }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          alwaysBounceVertical
          refreshControl={refreshControl}
        >
          <RevealView triggerKey={step} delay={30} distance={14} scaleFrom={0.98}>
            <View
              style={[
                styles.card,
                SHADOWS.elevated,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <FloatingBob amplitude={3} duration={2600}>
                <View
                  style={[
                    styles.iconBadge,
                    { backgroundColor: colors.primarySoft },
                  ]}
                >
                  <Ionicons
                    name={step === 'email' ? 'key-outline' : 'shield-checkmark-outline'}
                    size={26}
                    color={colors.primaryDark}
                  />
                </View>
              </FloatingBob>

            <Text style={[styles.title, { color: colors.textPrimary }]}>
              {step === 'email' ? 'Forgot Your Password?' : 'Reset Link Sent'}
            </Text>
            <Text style={[styles.desc, { color: colors.textSecondary }]}>
              {step === 'email'
                ? 'Enter your registered Anosh email address and we will email a secure password reset link.'
                : `We sent a password reset email to ${email.trim()}. Follow the link in your inbox, then return to sign in.`}
            </Text>

            {error ? (
              <View
                style={[
                  styles.errorBox,
                  {
                    backgroundColor: colors.dangerSoft,
                    borderColor: colors.dangerBorder,
                  },
                ]}
              >
                <Ionicons
                  name="alert-circle"
                  size={18}
                  color={colors.onDangerSoft}
                />
                <Text style={[styles.errorText, { color: colors.onDangerSoft }]}>
                  {error}
                </Text>
              </View>
            ) : null}

            {step === 'email' ? (
              <>
                <AnoshInput
                  label="Registered Email"
                  placeholder="name@example.com"
                  icon="mail-outline"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={email}
                  onChangeText={(v) => {
                    setEmail(v);
                    setError(null);
                  }}
                />
                <AnoshButton
                  label="Send Reset Email"
                  iconRight="arrow-forward"
                  onPress={handleRequestCode}
                />
              </>
            ) : (
              <>
                <AnoshButton
                  label="Back to Sign In"
                  icon="log-in-outline"
                  onPress={() =>
                    navigation.navigate('Login', { prefillEmail: email.trim() })
                  }
                />
                <View style={styles.secondarySpacer}>
                  <AnoshButton
                    label="Use Different Email"
                    variant="ghost"
                    compact
                    onPress={() => {
                      triggerLayoutEase();
                      setStep('email');
                      setError(null);
                    }}
                  />
                </View>
              </>
            )}
          </View>
          </RevealView>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: {
    padding: 16,
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
  },
  card: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 20,
  },
  iconBadge: {
    width: 52,
    height: 52,
    borderRadius: RADII.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontFamily: FONTS.displayBold,
    fontSize: 21,
    fontWeight: '700',
    marginBottom: 6,
  },
  desc: {
    fontFamily: FONTS.body,
    fontSize: 13.5,
    lineHeight: 20,
    marginBottom: 16,
  },
  codeNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: RADII.md,
    marginBottom: 14,
  },
  codeNoticeText: {
    fontFamily: FONTS.bodySemi,
    flex: 1,
    fontSize: 13.5,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: RADII.sm,
    borderWidth: 1,
    marginBottom: 14,
  },
  errorText: {
    fontFamily: FONTS.bodyMedium,
    flex: 1,
    fontSize: 13,
  },
  secondarySpacer: {
    marginTop: 8,
  },
});
