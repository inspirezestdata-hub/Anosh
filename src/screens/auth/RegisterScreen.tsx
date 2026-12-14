import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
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
import { RevealView } from '../../components/Motion';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useApp } from '../../context/AppContext';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { useTheme } from '../../theme/ThemeContext';
import { FONTS, RADII, SHADOWS } from '../../theme/tokens';
import { AuthStackParamList } from '../../types';
import {
  validateEmail,
  validatePassword,
  validatePhone,
  validateRequired,
} from '../../utils/validation';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

export const RegisterScreen: React.FC<Props> = ({ navigation }) => {
  const { colors } = useTheme();
  const { register } = useApp();
  const { refreshControl } = usePullToRefresh();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const handleRegister = async () => {
    const nextErrors: Record<string, string | null> = {
      fullName: validateRequired(fullName, 'Full name'),
      email: validateEmail(email),
      phone: validatePhone(phone),
      password: validatePassword(password),
      confirmPassword:
        confirmPassword !== password ? 'Passwords do not match.' : null,
    };
    setErrors(nextErrors);
    setFormError(null);

    if (Object.values(nextErrors).some(Boolean)) return;

    const result = await register({ fullName, email, phone, password });
    if (!result.ok) {
      setFormError(result.error ?? 'Could not create account.');
    }
  };

  return (
    <SafeScreen
      edges={['top']}
      style={[styles.safe, { backgroundColor: colors.surface }]}
    >
      <ScreenHeader
        title="Create Account"
        subtitle="Fast water & beverage delivery with COD"
        onBack={() => navigation.goBack()}
      />
      <KeyboardAvoidingView
        style={[styles.flex, { backgroundColor: colors.canvas }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          alwaysBounceVertical
          refreshControl={refreshControl}
        >
          <RevealView delay={40} distance={14} scaleFrom={0.98}>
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
            <View
              style={[
                styles.topNotice,
                {
                  backgroundColor: colors.cyanLight,
                },
              ]}
            >
              <Ionicons
                name="shield-checkmark"
                size={18}
                color={colors.onCyan}
              />
              <Text style={[styles.noticeText, { color: colors.onCyan }]}>
                Cash on Delivery (cash or BenefitPay) &amp; 4-hour Fast Delivery enabled.
              </Text>
            </View>

            {formError ? (
              <View
                style={[
                  styles.errorBanner,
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
                <Text
                  style={[styles.errorBannerText, { color: colors.onDangerSoft }]}
                >
                  {formError}
                </Text>
              </View>
            ) : null}

            <AnoshInput
              label="Full Name"
              placeholder="Alex Morgan"
              icon="person-outline"
              value={fullName}
              onChangeText={(v) => {
                setFullName(v);
                setErrors((p) => ({ ...p, fullName: null }));
              }}
              error={errors.fullName}
            />

            <AnoshInput
              label="Email Address"
              placeholder="you@example.com"
              icon="mail-outline"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                setErrors((p) => ({ ...p, email: null }));
              }}
              error={errors.email}
            />

            <AnoshInput
              label="Mobile Phone"
              placeholder="+1 555 234 5678"
              icon="call-outline"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={(v) => {
                setPhone(v);
                setErrors((p) => ({ ...p, phone: null }));
              }}
              error={errors.phone}
            />

            <AnoshInput
              label="Password"
              placeholder="Minimum 6 characters"
              icon="lock-closed-outline"
              isPassword
              value={password}
              onChangeText={(v) => {
                setPassword(v);
                setErrors((p) => ({ ...p, password: null }));
              }}
              error={errors.password}
            />

            <AnoshInput
              label="Confirm Password"
              placeholder="Re-enter password"
              icon="checkmark-circle-outline"
              isPassword
              value={confirmPassword}
              onChangeText={(v) => {
                setConfirmPassword(v);
                setErrors((p) => ({ ...p, confirmPassword: null }));
              }}
              error={errors.confirmPassword}
              returnKeyType="done"
              onSubmitEditing={handleRegister}
            />

            <AnoshButton
              label="Create Anosh Account"
              iconRight="arrow-forward"
              onPress={handleRegister}
            />
          </View>

          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: colors.textSecondary }]}>
              Already registered?
            </Text>
            <Pressable
              onPress={() => navigation.navigate('Login')}
              accessibilityRole="button"
              style={styles.linkTouch}
            >
              <Text style={[styles.linkText, { color: colors.primaryDark }]}>
                Sign In
              </Text>
            </Pressable>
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
    paddingBottom: 36,
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
  },
  card: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 20,
  },
  topNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
    borderRadius: RADII.md,
    marginBottom: 16,
  },
  noticeText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: RADII.sm,
    borderWidth: 1,
    marginBottom: 14,
  },
  errorBannerText: {
    fontFamily: FONTS.bodyMedium,
    flex: 1,
    fontSize: 13,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 18,
  },
  footerText: {
    fontFamily: FONTS.body,
    fontSize: 14,
  },
  linkTouch: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  linkText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 14.5,
    fontWeight: '700',
  },
});
