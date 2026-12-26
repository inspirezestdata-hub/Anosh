import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Ionicons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ConfirmModal } from '../../components/ConfirmModal';
import { LanguageSwitch } from '../../components/LanguageSwitch';
import { SafeScreen } from '../../components/SafeScreen';
import { useApp } from '../../context/AppContext';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { useLanguage } from '../../i18n/LanguageContext';
import { useTheme } from '../../theme/ThemeContext';
import { FONTS, HIT_SLOP, SHADOWS } from '../../theme/tokens';
import { RootStackParamList } from '../../types';
import { IMAGE_REGISTRY } from '../../utils/imageRegistry';
import {
  FloatingBob,
  RevealView,
  triggerLayoutEase,
} from '../../components/Motion';
import {
  formatStoreWhatsAppDigits,
  validateEmail,
  validatePassword,
  validatePhone,
  validateRequired,
} from '../../utils/validation';

const LOGIN_WATER_VIDEO = require('../../../assets/videos/login-water.mp4');
const SHOW_DEMO_AUTH = process.env.EXPO_PUBLIC_ENABLE_DEMO_AUTH === 'true';

type Props = NativeStackScreenProps<RootStackParamList, 'Auth'>;
type AuthMode = 'login' | 'signup' | 'reset';
type ResetStep = 'email' | 'verify' | 'password';

interface GlassFieldProps extends Omit<TextInputProps, 'style'> {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  error?: string | null;
  isPassword?: boolean;
  rightLabel?: string;
  onRightPress?: () => void;
  rightAccessibilityLabel?: string;
}

/**
 * Translucent dark-outlined rounded input matching the full-bleed login aesthetic.
 */
const GlassField: React.FC<GlassFieldProps> = ({
  icon,
  error,
  isPassword = false,
  rightLabel,
  onRightPress,
  rightAccessibilityLabel,
  ...inputProps
}) => {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(isPassword);

  const borderColor = error
    ? '#FF8E88'
    : focused
      ? colors.cyanSoft
      : 'rgba(255, 255, 255, 0.36)';

  return (
    <View style={styles.fieldWrap}>
      <View style={[styles.glassBox, { borderColor }]}>
        <Ionicons
          name={icon}
          size={18}
          color={focused ? colors.cyanSoft : 'rgba(255, 255, 255, 0.78)'}
        />
        <TextInput
          {...inputProps}
          secureTextEntry={isPassword ? hidden : false}
          placeholderTextColor="rgba(255, 255, 255, 0.56)"
          selectionColor={colors.cyanSoft}
          onFocus={(e) => {
            setFocused(true);
            inputProps.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            inputProps.onBlur?.(e);
          }}
          style={styles.fieldInput}
        />
        {isPassword ? (
          <Pressable
            onPress={() => setHidden((prev) => !prev)}
            hitSlop={HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            style={styles.eyeBtn}
          >
            <Ionicons
              name={hidden ? 'eye-outline' : 'eye-off-outline'}
              size={18}
              color="rgba(255, 255, 255, 0.72)"
            />
          </Pressable>
        ) : null}
        {rightLabel && onRightPress ? (
          <Pressable
            onPress={onRightPress}
            hitSlop={HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={rightAccessibilityLabel ?? rightLabel}
            style={styles.inlineActionBtn}
          >
            <Text style={[styles.inlineActionText, { color: colors.cyanSoft }]}>
              {rightLabel}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
};

export const LoginScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const isFocused = useIsFocused();
  const {
    currentUser,
    storeContact,
    login,
    register,
    loginDemoUser,
    requestPasswordResetOtp,
    verifyPasswordResetOtp,
    confirmPasswordResetWithOtp,
    submitAccountRecoveryRequest,
    openPrivacyPolicy,
  } = useApp();
  const { refreshControl } = usePullToRefresh();

  const [mode, setMode] = useState<AuthMode>(route.params?.initialMode ?? 'login');
  const [resetStep, setResetStep] = useState<ResetStep>('email');
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [recoverySent, setRecoverySent] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState(route.params?.prefillEmail ?? '');
  const [requestedNewEmail, setRequestedNewEmail] = useState('');
  const [recoveryNotes, setRecoveryNotes] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetSentEmail, setResetSentEmail] = useState<string | null>(null);
  const [resetOtp, setResetOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [resetCooldown, setResetCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const completedAuthRef = useRef(false);

  useEffect(() => {
    if (resetCooldown <= 0) return;
    const timer = setTimeout(() => setResetCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resetCooldown]);

  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (route.params?.initialMode) {
      setMode(route.params.initialMode);
    }
    if (route.params?.prefillEmail) {
      setEmail(route.params.prefillEmail);
    }
  }, [route.params?.initialMode, route.params?.prefillEmail]);

  useEffect(() => {
    if (!currentUser || submitting || !isFocused || completedAuthRef.current) {
      return;
    }
    completedAuthRef.current = true;
    const target = route.params?.redirectTo;
    if (target) {
      (navigation.replace as (name: string, params?: object) => void)(
        target.screen,
        'params' in target ? target.params : undefined,
      );
    } else if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.replace('MainTabs');
    }
  }, [
    currentUser,
    submitting,
    isFocused,
    navigation,
    route.params?.redirectTo,
  ]);

  const player = useVideoPlayer(LOGIN_WATER_VIDEO, (videoPlayer) => {
    videoPlayer.loop = true;
    videoPlayer.muted = true;
    videoPlayer.allowsExternalPlayback = false;
    videoPlayer.audioMixingMode = 'mixWithOthers';
    videoPlayer.play();
  });

  useEffect(() => {
    if (isFocused) {
      player.play();
    } else {
      player.pause();
    }
  }, [isFocused, player]);

  const switchMode = (nextMode: AuthMode) => {
    if (nextMode === mode) return;
    triggerLayoutEase();
    setMode(nextMode);
    setErrors({});
    setFormError(null);
    if (nextMode === 'reset') {
      setResetStep('email');
      setResetSentEmail(null);
      setResetOtp('');
      setResetToken('');
      setResetCooldown(0);
      setRecoveryMode(false);
      setRecoverySent(false);
    }
  };

  const clearError = (key: string) => {
    setErrors((prev) => ({ ...prev, [key]: null }));
    if (formError) setFormError(null);
  };

  const handleLogin = async () => {
    if (submitting) return;
    const eErr = validateEmail(email);
    const pErr = validatePassword(password);
    setErrors({ email: eErr, password: pErr });
    setFormError(null);
    if (eErr || pErr) return;

    setSubmitting(true);
    try {
      const result = await login(email, password);
      if (!result.ok) {
        setFormError(result.error ?? 'Unable to sign in.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async () => {
    if (submitting) return;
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

    setSubmitting(true);
    try {
      const result = await register({ fullName, email, phone, password });
      if (!result.ok) {
        setFormError(result.error ?? 'Could not create account.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestResetCode = async () => {
    if (submitting) return;
    const eErr = validateEmail(email);
    setErrors({ email: eErr });
    setFormError(null);
    if (eErr) return;

    setSubmitting(true);
    try {
      const res = await requestPasswordResetOtp(email);
      if (!res.ok) {
        setFormError(res.error ?? 'Could not send OTP email.');
        return;
      }
      triggerLayoutEase();
      setResetSentEmail(res.data?.maskedEmail ?? email.trim());
      setResetCooldown(res.data?.resendCooldownSeconds ?? 60);
      setResetOtp('');
      setResetToken('');
      setResetStep('verify');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyResetOtp = async () => {
    if (submitting) return;
    const digits = resetOtp.replace(/\D/g, '');
    if (digits.length !== 6) {
      setErrors({ otp: 'Enter the 6-digit OTP code sent to your email.' });
      return;
    }
    setErrors({});
    setFormError(null);
    setSubmitting(true);
    try {
      const res = await verifyPasswordResetOtp(email, digits);
      if (!res.ok || !res.data?.resetToken) {
        setFormError(res.error ?? 'Invalid or expired OTP code.');
        return;
      }
      triggerLayoutEase();
      setResetToken(res.data.resetToken);
      setPassword('');
      setConfirmPassword('');
      setResetStep('password');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmResetPassword = async () => {
    if (submitting) return;
    const pErr = validatePassword(password);
    const cErr =
      password !== confirmPassword ? 'Passwords do not match.' : null;
    setErrors({ password: pErr, confirmPassword: cErr });
    setFormError(null);
    if (pErr || cErr) return;

    setSubmitting(true);
    try {
      const res = await confirmPasswordResetWithOtp(
        email,
        resetToken,
        password,
      );
      if (!res.ok) {
        setFormError(res.error ?? 'Could not update password.');
        return;
      }
      handleCompleteReset();
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteReset = () => {
    setResetSentEmail(null);
    setResetOtp('');
    setResetToken('');
    setResetCooldown(0);
    setResetStep('email');
    setPassword('');
    setConfirmPassword('');
    setRecoveryMode(false);
    setRecoverySent(false);
    switchMode('login');
  };

  const handleSubmitRecovery = async () => {
    if (submitting) return;
    const trimmedOldEmail = email.trim();
    const trimmedNewEmail = requestedNewEmail.trim();
    const nextErrors: Record<string, string | null> = {
      fullName: validateRequired(fullName, 'Full name'),
      phone: validatePhone(phone),
      email: trimmedOldEmail ? validateEmail(trimmedOldEmail) : null,
      requestedNewEmail: trimmedNewEmail ? validateEmail(trimmedNewEmail) : null,
    };
    setErrors(nextErrors);
    setFormError(null);
    if (Object.values(nextErrors).some(Boolean)) return;

    setSubmitting(true);
    try {
      const res = await submitAccountRecoveryRequest({
        fullName,
        phone,
        oldEmail: trimmedOldEmail || undefined,
        requestedNewEmail: trimmedNewEmail || undefined,
        notes: recoveryNotes.trim() || undefined,
      });
      if (!res.ok) {
        setFormError(res.error ?? 'Could not submit recovery request.');
        return;
      }
      triggerLayoutEase();
      setRecoverySent(true);
    } finally {
      setSubmitting(false);
    }
  };

  const openSupportWhatsApp = () => {
    const details = [
      'Hello Anosh Trading, I lost access to my Gmail / forgot my password.',
      fullName.trim() ? `Name: ${fullName.trim()}` : '',
      phone.trim() ? `Phone: ${phone.trim()}` : '',
      email.trim() ? `Old Email: ${email.trim()}` : '',
      requestedNewEmail.trim() ? `New Email: ${requestedNewEmail.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' | ');
    const waDigits = formatStoreWhatsAppDigits(storeContact.whatsappNumber);
    const url = `https://wa.me/${waDigits}?text=${encodeURIComponent(details)}`;
    Linking.openURL(url).catch(() => {});
  };

  return (
    <View style={styles.root}>
      {isFocused ? <StatusBar style="light" /> : null}

      {/* Full-bleed poster fallback + continuous ocean water background video */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Image
          source={IMAGE_REGISTRY['login-water-poster']}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
        />
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          nativeControls={false}
          surfaceType="textureView"
          allowsPictureInPicture={false}
          fullscreenOptions={{ enable: false }}
          playsInline
        />
        <View style={styles.scrimFull} />
      </View>

      <SafeScreen edges={['top', 'bottom']} style={styles.safe}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.flex}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            refreshControl={refreshControl}
          >
            {/* Top Utility Bar + Centered Circular Brand Emblem */}
            <View style={styles.topSection}>
              <View style={[styles.topActionRow, { justifyContent: 'space-between' }]}>
                <View style={styles.topLeftActions}>
                  {navigation.canGoBack() ? (
                    <Pressable
                      onPress={() => navigation.goBack()}
                      hitSlop={HIT_SLOP}
                      accessibilityRole="button"
                      accessibilityLabel={t('auth.continueGuest')}
                      style={styles.helpPill}
                    >
                      <Ionicons name="close" size={15} color="#FFFFFF" />
                      <Text style={styles.helpText}>{t('auth.continueGuest')}</Text>
                    </Pressable>
                  ) : null}
                  <LanguageSwitch variant="compact" onDarkBg />
                </View>
                <Pressable
                  onPress={() => setHelpOpen(true)}
                  hitSlop={HIT_SLOP}
                  accessibilityRole="button"
                  accessibilityLabel={t('auth.help')}
                  style={styles.helpPill}
                >
                  <Ionicons
                    name="help-circle-outline"
                    size={15}
                    color={colors.cyanSoft}
                  />
                  <Text style={styles.helpText}>{t('auth.help')}</Text>
                </Pressable>
              </View>

              <FloatingBob amplitude={4} duration={2800}>
                <View style={styles.badgeCenter}>
                  <View
                    style={[styles.brandLogoFrame, SHADOWS.buttonBlue]}
                    accessible
                    accessibilityLabel="Anosh — Pure Hydration"
                  >
                    <Image
                      source={IMAGE_REGISTRY['anosh-logo']}
                      style={styles.brandLogoImg}
                      contentFit="contain"
                    />
                  </View>
                </View>
              </FloatingBob>
            </View>

            {/* Middle Left-Aligned Bold Stacked Hero Copy + Bottom Form Controls */}
            <View style={styles.lowerStage}>
              <RevealView triggerKey={mode} delay={30} distance={14} duration={300}>
                <View style={styles.heroBlock}>
                  <Text style={[styles.heroEyebrow, { color: colors.cyanSoft }]}>
                    {mode === 'login'
                      ? t('auth.tagline')
                      : mode === 'signup'
                        ? t('auth.registerTitle')
                        : t('auth.resetTab')}
                  </Text>
                  <Text style={styles.heroHeadline}>
                    {mode === 'login'
                      ? t('auth.signInTab')
                      : mode === 'signup'
                        ? t('auth.createAccount')
                        : t('auth.resetTab')}
                  </Text>
                  {route.params?.promptReason ? (
                    <View
                      style={[
                        styles.promptReasonPill,
                        { borderColor: 'rgba(134, 239, 172, 0.35)' },
                      ]}
                    >
                      <Ionicons
                        name="information-circle-outline"
                        size={15}
                        color={colors.cyanSoft}
                      />
                      <Text style={styles.promptReasonText}>
                        {route.params.promptReason}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </RevealView>

              <RevealView delay={110} distance={16} duration={340}>

              {/* Mode Selector Boxes (mirrors 2-up rounded outlined tiles) */}
              <Text style={styles.groupLabel}>
                Choose how you want to continue
              </Text>
              <View style={styles.modeRow}>
                {(
                  [
                    { key: 'login', label: t('auth.signInTab') },
                    { key: 'signup', label: t('auth.registerTitle') },
                  ] as const
                ).map((item) => {
                  const active = mode === item.key;
                  return (
                    <Pressable
                      key={item.key}
                      onPress={() => switchMode(item.key)}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: active }}
                      style={[
                        styles.modeBox,
                        {
                          borderColor: active
                            ? colors.cyanSoft
                            : 'rgba(255, 255, 255, 0.42)',
                        },
                      ]}
                    >
                      <Text style={styles.modeBoxLabel}>{item.label}</Text>
                      <View
                        style={[
                          styles.checkBadge,
                          active
                            ? { backgroundColor: colors.primary }
                            : styles.checkBadgeInactive,
                        ]}
                      >
                        {active ? (
                          <Ionicons name="checkmark" size={13} color="#FFFFFF" />
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>

              {/* Account Inputs Section */}
              <Text style={[styles.groupLabel, styles.credentialsLabel]}>
                {mode === 'login'
                  ? 'Enter your credentials to hydrate fast'
                  : mode === 'signup'
                    ? 'Create your account for scheduled delivery'
                    : recoveryMode
                      ? t('auth.recoverySub')
                      : resetStep === 'email'
                        ? 'Enter your registered email to receive a 6-digit OTP'
                        : resetStep === 'verify'
                          ? `Enter the 6-digit OTP sent to ${resetSentEmail || email.trim()}`
                          : 'OTP verified — choose your new password'}
              </Text>

              {mode === 'reset' && recoveryMode && recoverySent ? (
                <View style={[styles.codeBanner, { borderColor: colors.cyanSoft }]}>
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={17}
                    color={colors.cyanSoft}
                  />
                  <Text style={styles.codeBannerText}>
                    {t('auth.recoverySentInfo')}
                  </Text>
                </View>
              ) : null}

              {mode === 'reset' && !recoveryMode && resetStep === 'verify' && resetSentEmail ? (
                <View style={[styles.codeBanner, { borderColor: colors.cyanSoft }]}>
                  <Ionicons
                    name="mail-unread-outline"
                    size={17}
                    color={colors.cyanSoft}
                  />
                  <Text style={styles.codeBannerText}>
                    {t('auth.resetSentInfo', { email: resetSentEmail })}
                  </Text>
                </View>
              ) : null}

              {formError ? (
                <View style={styles.errorBanner}>
                  <Ionicons name="alert-circle" size={17} color="#FFB4AB" />
                  <Text style={styles.errorBannerText}>{formError}</Text>
                </View>
              ) : null}

              <View style={styles.fieldsStack}>
                {mode === 'reset' ? (
                  recoveryMode ? (
                    <>
                      <GlassField
                        icon="person-outline"
                        placeholder={t('auth.fullName')}
                        value={fullName}
                        onChangeText={(val) => {
                          setFullName(val);
                          clearError('fullName');
                          if (recoverySent) setRecoverySent(false);
                        }}
                        error={errors.fullName}
                        returnKeyType="next"
                      />
                      <GlassField
                        icon="call-outline"
                        placeholder={t('auth.mobilePhone')}
                        keyboardType="phone-pad"
                        value={phone}
                        onChangeText={(val) => {
                          setPhone(val);
                          clearError('phone');
                          if (recoverySent) setRecoverySent(false);
                        }}
                        error={errors.phone}
                        returnKeyType="next"
                      />
                      <GlassField
                        icon="mail-outline"
                        placeholder={t('auth.recoveryOldEmail')}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                        value={email}
                        onChangeText={(val) => {
                          setEmail(val);
                          clearError('email');
                          if (recoverySent) setRecoverySent(false);
                        }}
                        error={errors.email}
                        returnKeyType="next"
                      />
                      <GlassField
                        icon="mail-open-outline"
                        placeholder={t('auth.recoveryNewEmail')}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                        value={requestedNewEmail}
                        onChangeText={(val) => {
                          setRequestedNewEmail(val);
                          clearError('requestedNewEmail');
                          if (recoverySent) setRecoverySent(false);
                        }}
                        error={errors.requestedNewEmail}
                        returnKeyType="next"
                      />
                      <GlassField
                        icon="chatbox-outline"
                        placeholder={t('auth.recoveryNotes')}
                        value={recoveryNotes}
                        onChangeText={(val) => {
                          setRecoveryNotes(val);
                          if (recoverySent) setRecoverySent(false);
                        }}
                        returnKeyType="done"
                        onSubmitEditing={handleSubmitRecovery}
                      />
                    </>
                  ) : resetStep === 'email' ? (
                    <GlassField
                      icon="mail-outline"
                      placeholder={t('auth.registeredEmail')}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      value={email}
                      onChangeText={(val) => {
                        setEmail(val);
                        clearError('email');
                      }}
                      error={errors.email}
                      returnKeyType="done"
                      onSubmitEditing={handleRequestResetCode}
                    />
                  ) : resetStep === 'verify' ? (
                    <>
                      <GlassField
                        icon="keypad-outline"
                        placeholder={t('auth.verificationCode')}
                        keyboardType="number-pad"
                        maxLength={6}
                        value={resetOtp}
                        onChangeText={(val) => {
                          setResetOtp(val.replace(/\D/g, '').slice(0, 6));
                          clearError('otp');
                        }}
                        error={errors.otp}
                        rightLabel={
                          resetCooldown > 0
                            ? `${resetCooldown}s`
                            : 'Resend'
                        }
                        rightAccessibilityLabel="Resend OTP code"
                        onRightPress={
                          resetCooldown > 0 ? undefined : handleRequestResetCode
                        }
                        returnKeyType="done"
                        onSubmitEditing={handleVerifyResetOtp}
                      />
                      <Pressable
                        onPress={() => {
                          triggerLayoutEase();
                          setResetStep('email');
                          setResetOtp('');
                          setResetSentEmail(null);
                          setErrors({});
                          setFormError(null);
                        }}
                        hitSlop={HIT_SLOP}
                        style={styles.recoveryToggleBtn}
                      >
                        <Ionicons
                          name="arrow-back-outline"
                          size={14}
                          color={colors.cyanSoft}
                        />
                        <Text
                          style={[
                            styles.recoveryToggleText,
                            { color: colors.cyanSoft },
                          ]}
                        >
                          {t('auth.changeEmail')}
                        </Text>
                      </Pressable>
                    </>
                  ) : (
                    <>
                      <GlassField
                        icon="lock-closed-outline"
                        placeholder={t('auth.newPassword')}
                        isPassword
                        value={password}
                        onChangeText={(val) => {
                          setPassword(val);
                          clearError('password');
                        }}
                        error={errors.password}
                        returnKeyType="next"
                      />
                      <GlassField
                        icon="checkmark-circle-outline"
                        placeholder={t('auth.confirmNewPassword')}
                        isPassword
                        value={confirmPassword}
                        onChangeText={(val) => {
                          setConfirmPassword(val);
                          clearError('confirmPassword');
                        }}
                        error={errors.confirmPassword}
                        returnKeyType="done"
                        onSubmitEditing={handleConfirmResetPassword}
                      />
                    </>
                  )
                ) : (
                  <>
                    {mode === 'signup' ? (
                      <GlassField
                        icon="person-outline"
                        placeholder={t('auth.fullName')}
                        value={fullName}
                        onChangeText={(val) => {
                          setFullName(val);
                          clearError('fullName');
                        }}
                        error={errors.fullName}
                        returnKeyType="next"
                      />
                    ) : null}

                    <GlassField
                      icon="mail-outline"
                      placeholder={t('auth.email')}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      value={email}
                      onChangeText={(val) => {
                        setEmail(val);
                        clearError('email');
                      }}
                      error={errors.email}
                      returnKeyType="next"
                    />

                    {mode === 'signup' ? (
                      <GlassField
                        icon="call-outline"
                        placeholder={t('auth.mobilePhone')}
                        keyboardType="phone-pad"
                        value={phone}
                        onChangeText={(val) => {
                          setPhone(val);
                          clearError('phone');
                        }}
                        error={errors.phone}
                        returnKeyType="next"
                      />
                    ) : null}

                    <GlassField
                      icon="lock-closed-outline"
                      placeholder={t('auth.password')}
                      isPassword
                      value={password}
                      onChangeText={(val) => {
                        setPassword(val);
                        clearError('password');
                      }}
                      error={errors.password}
                      rightLabel={mode === 'login' ? t('auth.forgotQuestion') : undefined}
                      rightAccessibilityLabel={t('auth.resetTab')}
                      onRightPress={
                        mode === 'login'
                          ? () => switchMode('reset')
                          : undefined
                      }
                      returnKeyType={mode === 'login' ? 'done' : 'next'}
                      onSubmitEditing={mode === 'login' ? handleLogin : undefined}
                    />

                    {mode === 'signup' ? (
                      <GlassField
                        icon="checkmark-circle-outline"
                        placeholder={t('auth.confirmPassword')}
                        isPassword
                        value={confirmPassword}
                        onChangeText={(val) => {
                          setConfirmPassword(val);
                          clearError('confirmPassword');
                        }}
                        error={errors.confirmPassword}
                        returnKeyType="done"
                        onSubmitEditing={handleRegister}
                      />
                    ) : null}
                  </>
                )}
              </View>

              {/* Bold Primary CTA Button */}
              <Pressable
                onPress={
                  mode === 'login'
                    ? handleLogin
                    : mode === 'signup'
                      ? handleRegister
                      : recoveryMode
                        ? recoverySent
                          ? handleCompleteReset
                          : handleSubmitRecovery
                        : resetStep === 'email'
                          ? handleRequestResetCode
                          : resetStep === 'verify'
                            ? handleVerifyResetOtp
                            : handleConfirmResetPassword
                }
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.primaryCta,
                  {
                    backgroundColor: pressed
                      ? colors.primaryPressed
                      : colors.primary,
                  },
                  SHADOWS.buttonBlue,
                ]}
              >
                <Text style={styles.primaryCtaText}>
                  {submitting
                    ? 'Please wait...'
                    : mode === 'login'
                      ? t('auth.signInBtn')
                      : mode === 'signup'
                        ? t('auth.createAccount')
                        : recoveryMode
                          ? recoverySent
                            ? t('auth.backToLogin')
                            : t('auth.submitRecovery')
                          : resetStep === 'email'
                            ? t('auth.sendCode')
                            : resetStep === 'verify'
                              ? 'Verify OTP'
                              : t('auth.updatePassword')}
                </Text>
              </Pressable>

              {mode === 'reset' ? (
                <View style={styles.recoveryActionsWrap}>
                  <Pressable
                    onPress={() => {
                      triggerLayoutEase();
                      setRecoveryMode((prev) => !prev);
                      setRecoverySent(false);
                      setResetStep('email');
                      setResetSentEmail(null);
                      setErrors({});
                      setFormError(null);
                    }}
                    hitSlop={HIT_SLOP}
                    style={styles.recoveryToggleBtn}
                  >
                    <Ionicons
                      name={recoveryMode ? 'mail-outline' : 'help-buoy-outline'}
                      size={15}
                      color={colors.cyanSoft}
                    />
                    <Text
                      style={[
                        styles.recoveryToggleText,
                        { color: colors.cyanSoft },
                      ]}
                    >
                      {recoveryMode
                        ? t('auth.useEmailResetToggle')
                        : t('auth.lostEmailToggle')}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={openSupportWhatsApp}
                    hitSlop={HIT_SLOP}
                    style={styles.whatsappSupportBtn}
                  >
                    <Ionicons name="logo-whatsapp" size={15} color="#86EFAC" />
                    <Text style={styles.whatsappSupportText}>
                      {t('auth.whatsappSupport', {
                        phone: storeContact.whatsappNumber,
                      })}
                    </Text>
                  </Pressable>
                </View>
              ) : null}

              {/* Secondary Navigation Row */}
              <View style={styles.utilityRow}>
                {SHOW_DEMO_AUTH ? (
                  <>
                    <Pressable
                      onPress={loginDemoUser}
                      hitSlop={HIT_SLOP}
                      style={styles.utilityBtn}
                    >
                      <Ionicons
                        name="flash"
                        size={13}
                        color={colors.cyanSoft}
                      />
                      <Text
                        style={[styles.utilityHighlight, { color: colors.cyanSoft }]}
                      >
                        {t('auth.instantDemo')}
                      </Text>
                    </Pressable>

                    <Text style={styles.utilityDot}>•</Text>
                  </>
                ) : null}

                <Pressable
                  onPress={() =>
                    switchMode(mode === 'reset' ? 'login' : 'reset')
                  }
                  hitSlop={HIT_SLOP}
                  style={styles.utilityBtn}
                >
                  <Text style={styles.utilityText}>
                    {mode === 'reset' ? t('auth.backToLogin') : t('auth.resetTab')}
                  </Text>
                </Pressable>

                <Text style={styles.utilityDot}>•</Text>

                <Pressable
                  onPress={() => {
                    void openPrivacyPolicy();
                  }}
                  hitSlop={HIT_SLOP}
                  style={styles.utilityBtn}
                >
                  <Text style={styles.utilityText}>
                    {t('profile.privacyPolicy')}
                  </Text>
                </Pressable>
              </View>
              </RevealView>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeScreen>

      <ConfirmModal
        visible={helpOpen}
        title={SHOW_DEMO_AUTH ? t('auth.demoTitle') : t('auth.supportTitle')}
        message={
          SHOW_DEMO_AUTH
            ? t('auth.demoMessage', {
                email: 'alex@anosh.app',
                password: 'Anosh123',
              })
            : t('auth.supportMessage', {
                phone: storeContact.whatsappNumber,
                email: 'anoshtrading@gmail.com',
              })
        }
        confirmLabel={
          SHOW_DEMO_AUTH
            ? t('auth.gotIt')
            : t('auth.whatsappSupport', { phone: storeContact.whatsappNumber })
        }
        cancelLabel={t('common.close')}
        tone="blue"
        icon={SHOW_DEMO_AUTH ? 'water-outline' : 'help-buoy-outline'}
        onConfirm={() => {
          setHelpOpen(false);
          if (!SHOW_DEMO_AUTH) {
            openSupportWhatsApp();
          }
        }}
        onCancel={() => setHelpOpen(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#040E1C',
  },
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrimFull: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(2, 10, 22, 0.22)',
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 20,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  topSection: {
    width: '100%',
    alignItems: 'center',
  },
  topActionRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginBottom: 4,
    gap: 8,
  },
  topLeftActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  promptReasonPill: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: 'rgba(2, 16, 36, 0.55)',
  },
  promptReasonText: {
    flex: 1,
    fontFamily: FONTS.bodyMedium,
    fontSize: 12.5,
    lineHeight: 17,
    color: '#E0F2FE',
  },
  helpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.32)',
    backgroundColor: 'transparent',
  },
  helpText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  badgeCenter: {
    marginTop: 6,
    marginBottom: 18,
    alignItems: 'center',
  },
  brandLogoFrame: {
    width: 112,
    height: 112,
    borderRadius: 26,
    overflow: 'hidden',
  },
  brandLogoImg: {
    width: '100%',
    height: '100%',
  },
  lowerStage: {
    width: '100%',
  },
  heroBlock: {
    marginBottom: 22,
  },
  heroEyebrow: {
    fontFamily: FONTS.displayBold,
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
    marginBottom: 4,
  },
  heroHeadline: {
    fontFamily: FONTS.displayExtra,
    fontSize: 39,
    fontWeight: '800',
    lineHeight: 44,
    letterSpacing: -1.1,
    color: '#FFFFFF',
    textShadowColor: 'rgba(0, 0, 0, 0.35)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  groupLabel: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 13.5,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.92)',
    marginBottom: 9,
    textShadowColor: 'rgba(0, 0, 0, 0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  credentialsLabel: {
    marginTop: 14,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 12,
  },
  modeBox: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: 'transparent',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modeBoxLabel: {
    fontFamily: FONTS.bodySemi,
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  checkBadge: {
    width: 20,
    height: 20,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBadgeInactive: {
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.38)',
    backgroundColor: 'transparent',
  },
  codeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: 'transparent',
    marginBottom: 10,
  },
  codeBannerText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 13,
    color: '#FFFFFF',
    flex: 1,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 142, 136, 0.55)',
    backgroundColor: 'rgba(147, 0, 10, 0.42)',
    marginBottom: 10,
  },
  errorBannerText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 12.5,
    color: '#FFDAD6',
    flex: 1,
  },
  fieldsStack: {
    gap: 10,
  },
  fieldWrap: {
    width: '100%',
  },
  glassBox: {
    minHeight: 50,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: 'transparent',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  fieldInput: {
    flex: 1,
    fontFamily: FONTS.body,
    fontSize: 14.5,
    color: '#FFFFFF',
    paddingVertical: 12,
  },
  eyeBtn: {
    paddingHorizontal: 4,
    paddingVertical: 6,
  },
  inlineActionBtn: {
    paddingLeft: 8,
    paddingVertical: 6,
  },
  inlineActionText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 13,
    fontWeight: '600',
  },
  fieldError: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 12,
    color: '#FFB4AB',
    marginTop: 4,
    marginLeft: 4,
  },
  primaryCta: {
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  primaryCtaText: {
    fontFamily: FONTS.displayBold,
    fontSize: 14.5,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: '#FFFFFF',
  },
  utilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 14,
  },
  utilityBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  utilityHighlight: {
    fontFamily: FONTS.bodySemi,
    fontSize: 12.5,
    fontWeight: '600',
  },
  utilityText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.78)',
  },
  utilityDot: {
    color: 'rgba(255, 255, 255, 0.35)',
    fontSize: 12,
  },
  recoveryActionsWrap: {
    marginTop: 12,
    alignItems: 'center',
    gap: 8,
  },
  recoveryToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  recoveryToggleText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  whatsappSupportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(134, 239, 172, 0.45)',
    backgroundColor: 'rgba(20, 83, 45, 0.35)',
  },
  whatsappSupportText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 12,
    fontWeight: '600',
    color: '#DCFCE7',
  },
});
