import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeScreen } from '../../components/SafeScreen';
import { Ionicons } from '@expo/vector-icons';
import { RevealView, triggerLayoutEase } from '../../components/Motion';
import { DeleteAccountModal } from '../../components/DeleteAccountModal';
import { GuestAuthCard } from '../../components/GuestAuthCard';
import { useApp } from '../../context/AppContext';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { useLanguage } from '../../i18n/LanguageContext';
import { useTheme } from '../../theme/ThemeContext';
import { FONTS, HIT_SLOP, RADII, SHADOWS } from '../../theme/tokens';
import { RootStackParamList } from '../../types';
import {
  validateEmail,
  validatePassword,
  validatePhone,
  validateRequired,
} from '../../utils/validation';

type Props = NativeStackScreenProps<RootStackParamList, 'EditProfile'>;

export const EditProfileScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const { currentUser, updateProfile, changePassword, openPrivacyPolicy } =
    useApp();
  const { refreshControl } = usePullToRefresh();
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  const [fullName, setFullName] = useState(currentUser?.fullName ?? '');
  const [email, setEmail] = useState(currentUser?.email ?? '');
  const [phone, setPhone] = useState(currentUser?.phone ?? '');
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    currentUser?.notificationsEnabled ?? true,
  );
  const [formError, setFormError] = useState<string | null>(null);

  const [passwordExpanded, setPasswordExpanded] = useState(
    Boolean(route.params?.focusPassword || currentUser?.mustChangePassword),
  );
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);

  const hasPasswordAttempt =
    currentPassword.length > 0 ||
    newPassword.length > 0 ||
    confirmPassword.length > 0;

  const isFormReady =
    fullName.trim().length > 0 &&
    email.trim().length > 0 &&
    phone.trim().length > 0;

  const [submitting, setSubmitting] = useState(false);

  const handleSave = async () => {
    if (submitting) return;
    const profileErr =
      validateRequired(fullName, 'Full name') ||
      validateEmail(email) ||
      validatePhone(phone);
    if (profileErr) {
      setFormError(profileErr);
      return;
    }

    if (hasPasswordAttempt) {
      const curErr = validatePassword(currentPassword);
      const nextErr = validatePassword(newPassword);
      if (curErr) {
        setFormError(`Current password: ${curErr}`);
        return;
      }
      if (nextErr) {
        setFormError(`New password: ${nextErr}`);
        return;
      }
      if (newPassword !== confirmPassword) {
        setFormError('New passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await updateProfile({
        fullName,
        email,
        phone,
        notificationsEnabled,
      });
      if (!res.ok) {
        setFormError(res.error ?? 'Failed to save profile.');
        return;
      }

      if (hasPasswordAttempt) {
        const pwRes = await changePassword({ currentPassword, newPassword });
        if (!pwRes.ok) {
          setFormError(pwRes.error ?? 'Could not change password.');
          return;
        }
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setPasswordExpanded(false);
      }

      setFormError(null);
      navigation.goBack();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeScreen
      edges={['top', 'bottom']}
      style={[styles.safe, { backgroundColor: colors.canvas }]}
    >
      {/* Top Back Arrow Header */}
      <View style={styles.topBar}>
        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={styles.backBtn}
        >
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
          Edit Profile
        </Text>
      </View>

      {!currentUser ? (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          alwaysBounceVertical
          refreshControl={refreshControl}
        >
          <GuestAuthCard
            icon="person-circle-outline"
            title={t('guest.profileTitle')}
            message={t('guest.profileMsg')}
            redirectTo={{ screen: 'EditProfile' }}
            onContinueBrowsing={() => navigation.goBack()}
          />
        </ScrollView>
      ) : (
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          alwaysBounceVertical
          refreshControl={refreshControl}
        >
          {formError ? (
            <View
              style={[
                styles.errBanner,
                {
                  backgroundColor: colors.dangerSoft,
                  borderColor: colors.dangerBorder,
                },
              ]}
            >
              <Ionicons name="alert-circle" size={17} color={colors.danger} />
              <Text style={[styles.errText, { color: colors.danger }]}>
                {formError}
              </Text>
            </View>
          ) : null}

          {/* Section 1: Account Information */}
          <RevealView delay={25} distance={14}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Account Details
            </Text>
            <View
              style={[
                styles.sectionCard,
                SHADOWS.card,
                { backgroundColor: colors.surface },
              ]}
            >
            <View
              style={[
                styles.notchedFieldWrap,
                {
                  borderColor: colors.borderStrong,
                  backgroundColor: colors.surface,
                },
              ]}
            >
              <Text
                style={[
                  styles.notchedLabel,
                  {
                    backgroundColor: colors.surface,
                    color: colors.textSecondary,
                  },
                ]}
              >
                Full Name *
              </Text>
              <TextInput
                value={fullName}
                onChangeText={(v) => {
                  setFullName(v);
                  setFormError(null);
                }}
                placeholder="Enter your full name"
                placeholderTextColor={colors.textTertiary}
                style={[styles.notchedInput, { color: colors.textPrimary }]}
              />
            </View>

            <View
              style={[
                styles.notchedFieldWrap,
                {
                  borderColor: colors.borderStrong,
                  backgroundColor: colors.surface,
                },
              ]}
            >
              <Text
                style={[
                  styles.notchedLabel,
                  {
                    backgroundColor: colors.surface,
                    color: colors.textSecondary,
                  },
                ]}
              >
                Email Address *
              </Text>
              <TextInput
                value={email}
                onChangeText={(v) => {
                  setEmail(v);
                  setFormError(null);
                }}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="name@example.com"
                placeholderTextColor={colors.textTertiary}
                style={[styles.notchedInput, { color: colors.textPrimary }]}
              />
            </View>

            <View
              style={[
                styles.notchedFieldWrap,
                {
                  borderColor: colors.borderStrong,
                  backgroundColor: colors.surface,
                },
              ]}
            >
              <Text
                style={[
                  styles.notchedLabel,
                  {
                    backgroundColor: colors.surface,
                    color: colors.textSecondary,
                  },
                ]}
              >
                Phone Number *
              </Text>
              <TextInput
                value={phone}
                onChangeText={(v) => {
                  setPhone(v);
                  setFormError(null);
                }}
                keyboardType="phone-pad"
                placeholder="+973 3XXX XXXX"
                placeholderTextColor={colors.textTertiary}
                style={[styles.notchedInput, { color: colors.textPrimary }]}
              />
            </View>
          </View>

          {/* Section 2: Preferences */}
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            Preferences
          </Text>
          <View
            style={[
              styles.sectionCard,
              SHADOWS.card,
              { backgroundColor: colors.surface },
            ]}
          >
            <Pressable
              onPress={() => {
                triggerLayoutEase();
                setNotificationsEnabled((v) => !v);
              }}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: notificationsEnabled }}
              style={styles.checkboxRow}
            >
              <View
                style={[
                  styles.checkboxBox,
                  notificationsEnabled
                    ? {
                        backgroundColor: colors.primary,
                        borderColor: colors.primary,
                      }
                    : {
                        backgroundColor: 'transparent',
                        borderColor: colors.borderStrong,
                      },
                ]}
              >
                {notificationsEnabled ? (
                  <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                ) : null}
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={[styles.checkboxTitle, { color: colors.textPrimary }]}
                >
                  Order Status Notifications
                </Text>
                <Text
                  style={[styles.checkboxSub, { color: colors.textSecondary }]}
                >
                  Alerts for courier dispatch and chilled delivery
                </Text>
              </View>
            </Pressable>
          </View>

          {/* Section 3: Password & Security */}
          <View style={styles.securityHeaderRow}>
            <Text
              style={[
                styles.sectionTitle,
                { color: colors.textPrimary, marginTop: 0, marginBottom: 0 },
              ]}
            >
              Password &amp; Security
            </Text>
            <View
              style={[
                styles.optionalBadge,
                {
                  backgroundColor: colors.cyanLight,
                  borderColor: colors.primary,
                },
              ]}
            >
              <Text style={[styles.optionalText, { color: colors.onCyan }]}>
                OPTIONAL
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.sectionCard,
              SHADOWS.card,
              { backgroundColor: colors.surface },
            ]}
          >
            <View style={styles.pwToggleRow}>
              <Text
                style={[styles.pwRowLabel, { color: colors.textSecondary }]}
                numberOfLines={1}
              >
                {hasPasswordAttempt && !passwordExpanded
                  ? 'New password ready to update'
                  : 'Update your account password'}
              </Text>
              <Pressable
                onPress={() => {
                  triggerLayoutEase();
                  setPasswordExpanded((v) => !v);
                }}
                hitSlop={HIT_SLOP}
                accessibilityRole="button"
              >
                <Text style={[styles.linkBtn, { color: colors.primaryDark }]}>
                  {passwordExpanded
                    ? 'Hide'
                    : hasPasswordAttempt
                    ? 'Edit'
                    : 'Change'}
                </Text>
              </Pressable>
            </View>

            {passwordExpanded ? (
              <View style={styles.pwFieldsWrap}>
                {currentUser?.mustChangePassword ? (
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '600',
                      color: colors.primaryDark,
                      marginBottom: 4,
                    }}
                  >
                    Enter your support temporary password below, then set a new
                    personal password.
                  </Text>
                ) : null}
                <View
                  style={[
                    styles.passwordBox,
                    {
                      borderColor: colors.borderStrong,
                      backgroundColor: colors.surface,
                    },
                  ]}
                >
                  <TextInput
                    value={currentPassword}
                    onChangeText={(v) => {
                      setCurrentPassword(v);
                      setFormError(null);
                    }}
                    placeholder="Current Password *"
                    placeholderTextColor={colors.textTertiary}
                    secureTextEntry={!showCurrentPw}
                    style={[styles.pwInput, { color: colors.textPrimary }]}
                  />
                  <Pressable
                    onPress={() => setShowCurrentPw((v) => !v)}
                    hitSlop={HIT_SLOP}
                  >
                    <Ionicons
                      name={showCurrentPw ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color={colors.textSecondary}
                    />
                  </Pressable>
                </View>

                <View
                  style={[
                    styles.passwordBox,
                    {
                      borderColor: colors.borderStrong,
                      backgroundColor: colors.surface,
                    },
                  ]}
                >
                  <TextInput
                    value={newPassword}
                    onChangeText={(v) => {
                      setNewPassword(v);
                      setFormError(null);
                    }}
                    placeholder="New Password *"
                    placeholderTextColor={colors.textTertiary}
                    secureTextEntry={!showNewPw}
                    style={[styles.pwInput, { color: colors.textPrimary }]}
                  />
                  <Pressable
                    onPress={() => setShowNewPw((v) => !v)}
                    hitSlop={HIT_SLOP}
                  >
                    <Ionicons
                      name={showNewPw ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color={colors.textSecondary}
                    />
                  </Pressable>
                </View>

                <TextInput
                  value={confirmPassword}
                  onChangeText={(v) => {
                    setConfirmPassword(v);
                    setFormError(null);
                  }}
                  placeholder="Confirm New Password *"
                  placeholderTextColor={colors.textTertiary}
                  secureTextEntry={!showNewPw}
                  style={[
                    styles.outlinedInput,
                    {
                      borderColor: colors.borderStrong,
                      backgroundColor: colors.surface,
                      color: colors.textPrimary,
                    },
                  ]}
                />
              </View>
            ) : null}
          </View>
          </RevealView>

          {/* Section 4: Account & Privacy */}
          <RevealView delay={70} distance={14}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              {t('editProfile.dangerTitle')}
            </Text>
            <View
              style={[
                styles.sectionCard,
                SHADOWS.card,
                { backgroundColor: colors.surface, gap: 4 },
              ]}
            >
              <Pressable
                onPress={() => {
                  void openPrivacyPolicy();
                }}
                style={[styles.actionListRow, { borderBottomColor: colors.border }]}
              >
                <View
                  style={[
                    styles.actionIconBox,
                    { backgroundColor: colors.surfaceBlueTint },
                  ]}
                >
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={19}
                    color={colors.primaryDark}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[styles.actionRowTitle, { color: colors.textPrimary }]}
                  >
                    {t('profile.privacyPolicy')}
                  </Text>
                  <Text
                    style={[
                      styles.actionRowSub,
                      { color: colors.textSecondary },
                    ]}
                  >
                    {t('profile.privacyPolicySub')}
                  </Text>
                </View>
                <Ionicons
                  name="open-outline"
                  size={17}
                  color={colors.textSecondary}
                />
              </Pressable>

              <Pressable
                onPress={() => setDeleteModalOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={t('profile.deleteAccount')}
                style={[styles.actionListRow, { borderBottomWidth: 0 }]}
              >
                <View
                  style={[
                    styles.actionIconBox,
                    { backgroundColor: colors.dangerSoft },
                  ]}
                >
                  <Ionicons
                    name="trash-outline"
                    size={19}
                    color={colors.danger}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[styles.actionRowTitle, { color: colors.danger }]}
                  >
                    {t('profile.deleteAccount')}
                  </Text>
                  <Text
                    style={[
                      styles.actionRowSub,
                      { color: colors.textSecondary },
                    ]}
                  >
                    {t('profile.deleteAccountSub')}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={colors.danger}
                />
              </Pressable>
            </View>
          </RevealView>
        </ScrollView>

        {/* Bottom Sticky Save Changes Button */}
        <RevealView delay={95} distance={16} duration={260}>
          <View style={[styles.footerBar, { backgroundColor: colors.canvas }]}>
          <Pressable
            onPress={handleSave}
            accessibilityRole="button"
            accessibilityLabel="Save Changes"
            style={({ pressed }) => [
              styles.saveBtn,
              {
                backgroundColor: isFormReady
                  ? colors.primary
                  : colors.surfaceMuted,
                opacity: pressed ? 0.9 : 1,
              },
            ]}
          >
            <Text
              style={[
                styles.saveBtnText,
                {
                  color: isFormReady ? '#FFFFFF' : colors.textTertiary,
                },
              ]}
            >
              Save Changes
            </Text>
          </Pressable>
        </View>
        </RevealView>
      </KeyboardAvoidingView>
      )}

      <DeleteAccountModal
        visible={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
      />
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    height: 48,
    gap: 10,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 17,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 2,
    paddingBottom: 24,
  },
  errBanner: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  errText: {
    flex: 1,
    fontFamily: FONTS.bodySemi,
    fontSize: 12.5,
  },
  sectionTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 17,
    marginTop: 16,
    marginBottom: 10,
  },
  sectionCard: {
    borderRadius: RADII.lg,
    padding: 14,
    gap: 14,
  },
  notchedFieldWrap: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    minHeight: 52,
    justifyContent: 'center',
    position: 'relative',
  },
  notchedLabel: {
    position: 'absolute',
    top: -9,
    left: 11,
    paddingHorizontal: 5,
    fontFamily: FONTS.body,
    fontSize: 12,
  },
  notchedInput: {
    fontFamily: FONTS.body,
    fontSize: 14.5,
    paddingVertical: 10,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 2,
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  checkboxTitle: {
    fontFamily: FONTS.bodyBold,
    fontSize: 14.5,
  },
  checkboxSub: {
    fontFamily: FONTS.body,
    fontSize: 13,
    marginTop: 2,
  },
  securityHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 18,
    marginBottom: 10,
  },
  optionalBadge: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  optionalText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 10,
    letterSpacing: 0.3,
  },
  pwToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  pwRowLabel: {
    flex: 1,
    fontFamily: FONTS.body,
    fontSize: 13.5,
  },
  linkBtn: {
    fontFamily: FONTS.bodyBold,
    fontSize: 14,
  },
  pwFieldsWrap: {
    gap: 12,
  },
  passwordBox: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pwInput: {
    flex: 1,
    fontFamily: FONTS.body,
    fontSize: 14.5,
    paddingVertical: 10,
  },
  outlinedInput: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    minHeight: 50,
    fontFamily: FONTS.body,
    fontSize: 14.5,
  },
  footerBar: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
  },
  saveBtn: {
    height: 50,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontFamily: FONTS.displayBold,
    fontSize: 15.5,
  },
  actionListRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  actionIconBox: {
    width: 38,
    height: 38,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionRowTitle: {
    fontFamily: FONTS.bodyBold,
    fontSize: 14.5,
  },
  actionRowSub: {
    fontFamily: FONTS.body,
    fontSize: 12.5,
    marginTop: 1,
  },
});
