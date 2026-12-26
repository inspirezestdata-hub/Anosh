import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { AnoshButton } from '../../components/AnoshButton';
import { AnoshInput } from '../../components/AnoshInput';
import {
  FloatingBob,
  RevealView,
  triggerLayoutEase,
} from '../../components/Motion';
import { SafeScreen } from '../../components/SafeScreen';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useApp } from '../../context/AppContext';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { useTheme } from '../../theme/ThemeContext';
import { FONTS, RADII, SHADOWS } from '../../theme/tokens';
import { AuthStackParamList } from '../../types';
import { validateEmail, validatePassword } from '../../utils/validation';

type Props = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

export const ForgotPasswordScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors } = useTheme();
  const {
    requestPasswordResetOtp,
    verifyPasswordResetOtp,
    confirmPasswordResetWithOtp,
  } = useApp();
  const { refreshControl } = usePullToRefresh();

  const [step, setStep] = useState<'email' | 'otp' | 'password'>('email');
  const [email, setEmail] = useState(route.params?.initialEmail ?? '');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleRequestOtp = async () => {
    if (submitting) return;
    const emailErr = validateEmail(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await requestPasswordResetOtp(email);
      if (!res.ok) {
        setError(res.error ?? 'Could not send OTP email.');
        return;
      }
      setMaskedEmail(res.data?.maskedEmail ?? email.trim());
      setCooldown(res.data?.resendCooldownSeconds ?? 60);
      setOtp('');
      triggerLayoutEase();
      setStep('otp');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (submitting) return;
    const digits = otp.replace(/\D/g, '');
    if (digits.length !== 6) {
      setError('Enter the 6-digit OTP code sent to your email.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await verifyPasswordResetOtp(email, digits);
      if (!res.ok || !res.data?.resetToken) {
        setError(res.error ?? 'Invalid or expired OTP code.');
        return;
      }
      setResetToken(res.data.resetToken);
      triggerLayoutEase();
      setStep('password');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmPassword = async () => {
    if (submitting) return;
    const pwErr = validatePassword(newPassword);
    if (pwErr) {
      setError(pwErr);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await confirmPasswordResetWithOtp(
        email,
        resetToken,
        newPassword,
      );
      if (!res.ok) {
        setError(res.error ?? 'Could not update password.');
        return;
      }
      navigation.navigate('Login', { prefillEmail: email.trim().toLowerCase() });
    } finally {
      setSubmitting(false);
    }
  };

  const subtitle =
    step === 'email'
      ? 'Verify account and send OTP'
      : step === 'otp'
        ? 'Enter 6-digit code from your inbox'
        : 'Choose a new password';

  const title =
    step === 'email'
      ? 'Forgot Your Password?'
      : step === 'otp'
        ? 'Enter OTP Code'
        : 'Create New Password';

  const description =
    step === 'email'
      ? 'Enter your registered Anosh email. If an account exists, we will send a 6-digit OTP code to verify your identity.'
      : step === 'otp'
        ? `We sent a 6-digit verification code to ${maskedEmail || email.trim()}. Check your inbox (and spam folder) — the code expires in 10 minutes.`
        : 'Your email is verified. Set a new password (at least 6 characters) to sign in to your account.';

  return (
    <SafeScreen
      edges={['top']}
      style={[styles.safe, { backgroundColor: colors.surface }]}
    >
      <ScreenHeader
        title="Reset Password"
        subtitle={subtitle}
        onBack={() => {
          if (step === 'otp') {
            triggerLayoutEase();
            setStep('email');
            setError(null);
          } else if (step === 'password') {
            triggerLayoutEase();
            setStep('otp');
            setError(null);
          } else {
            navigation.goBack();
          }
        }}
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
                    name={
                      step === 'email'
                        ? 'mail-outline'
                        : step === 'otp'
                          ? 'shield-checkmark-outline'
                          : 'lock-closed-outline'
                    }
                    size={26}
                    color={colors.primaryDark}
                  />
                </View>
              </FloatingBob>

              <Text style={[styles.title, { color: colors.textPrimary }]}>
                {title}
              </Text>
              <Text style={[styles.desc, { color: colors.textSecondary }]}>
                {description}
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
                    label={submitting ? 'Checking & Sending...' : 'Send OTP Code'}
                    iconRight="arrow-forward"
                    disabled={submitting}
                    onPress={handleRequestOtp}
                  />
                </>
              ) : step === 'otp' ? (
                <>
                  <AnoshInput
                    label="6-Digit OTP Code"
                    placeholder="123456"
                    icon="keypad-outline"
                    keyboardType="number-pad"
                    maxLength={6}
                    value={otp}
                    onChangeText={(v) => {
                      setOtp(v.replace(/\D/g, '').slice(0, 6));
                      setError(null);
                    }}
                  />
                  <AnoshButton
                    label={submitting ? 'Verifying...' : 'Verify OTP'}
                    iconRight="checkmark-circle-outline"
                    disabled={submitting}
                    onPress={handleVerifyOtp}
                  />
                  <View style={styles.secondarySpacer}>
                    <AnoshButton
                      label={
                        cooldown > 0
                          ? `Resend OTP in ${cooldown}s`
                          : 'Resend OTP Code'
                      }
                      variant="ghost"
                      compact
                      disabled={submitting || cooldown > 0}
                      onPress={handleRequestOtp}
                    />
                  </View>
                  <View style={styles.secondarySpacer}>
                    <AnoshButton
                      label="Use Different Email"
                      variant="ghost"
                      compact
                      onPress={() => {
                        triggerLayoutEase();
                        setStep('email');
                        setOtp('');
                        setError(null);
                      }}
                    />
                  </View>
                </>
              ) : (
                <>
                  <AnoshInput
                    label="New Password"
                    placeholder="At least 6 characters"
                    icon="lock-closed-outline"
                    secureTextEntry
                    value={newPassword}
                    onChangeText={(v) => {
                      setNewPassword(v);
                      setError(null);
                    }}
                  />
                  <AnoshInput
                    label="Confirm New Password"
                    placeholder="Re-enter new password"
                    icon="lock-closed-outline"
                    secureTextEntry
                    value={confirmPassword}
                    onChangeText={(v) => {
                      setConfirmPassword(v);
                      setError(null);
                    }}
                  />
                  <AnoshButton
                    label={submitting ? 'Updating Password...' : 'Save New Password'}
                    icon="checkmark-done-outline"
                    disabled={submitting}
                    onPress={handleConfirmPassword}
                  />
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
