import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useTheme } from '../theme/ThemeContext';
import { FONTS, HIT_SLOP, RADII, SHADOWS } from '../theme/tokens';
import { AnoshButton } from './AnoshButton';

interface DeleteAccountModalProps {
  visible: boolean;
  onClose: () => void;
}

export const DeleteAccountModal: React.FC<DeleteAccountModalProps> = ({
  visible,
  onClose,
}) => {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const { currentUser, deleteAccount, openPrivacyPolicy } = useApp();

  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (visible) {
      setPassword('');
      setShowPassword(false);
      setError(null);
      setSubmitting(false);
    }
  }, [visible]);

  const handleConfirmDelete = async () => {
    if (submitting) return;
    if (!password.trim()) {
      setError(t('deleteAccount.errorRequired'));
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await deleteAccount(password);
      if (!res.ok) {
        setError(res.error ?? 'Could not delete account right now.');
        return;
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!submitting) onClose();
      }}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          style={[styles.overlay, { backgroundColor: colors.scrim }]}
          onPress={() => {
            if (!submitting) onClose();
          }}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        >
          <View style={styles.centerWrap}>
            <Pressable
              onPress={(e) => e.stopPropagation()}
              style={[
                styles.dialog,
                SHADOWS.elevated,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.dialogContent}
              >
                <View
                  style={[
                    styles.iconCircle,
                    { backgroundColor: colors.dangerSoft },
                  ]}
                >
                  <Ionicons
                    name="trash-outline"
                    size={26}
                    color={colors.danger}
                    accessible={false}
                  />
                </View>

                <Text style={[styles.title, { color: colors.textPrimary }]}>
                  {t('deleteAccount.title')}
                </Text>

                {currentUser?.email ? (
                  <View
                    style={[
                      styles.emailPill,
                      {
                        backgroundColor: colors.surfaceBlueTint,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Ionicons
                      name="person-circle-outline"
                      size={16}
                      color={colors.primaryDark}
                    />
                    <Text
                      numberOfLines={1}
                      style={[styles.emailPillText, { color: colors.textPrimary }]}
                    >
                      {currentUser.email}
                    </Text>
                  </View>
                ) : null}

                <Text style={[styles.message, { color: colors.textSecondary }]}>
                  {t('deleteAccount.warning')}
                </Text>

                <View style={styles.fieldWrap}>
                  <Text style={[styles.fieldLabel, { color: colors.textPrimary }]}>
                    {t('deleteAccount.passwordLabel')}
                  </Text>
                  <View
                    style={[
                      styles.inputBox,
                      {
                        borderColor: error
                          ? colors.dangerBorder
                          : colors.borderStrong,
                        backgroundColor: colors.canvas,
                      },
                    ]}
                  >
                    <Ionicons
                      name="lock-closed-outline"
                      size={17}
                      color={colors.textSecondary}
                    />
                    <TextInput
                      value={password}
                      onChangeText={(val) => {
                        setPassword(val);
                        if (error) setError(null);
                      }}
                      placeholder={t('deleteAccount.passwordPlaceholder')}
                      placeholderTextColor={colors.textTertiary}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      editable={!submitting}
                      style={[styles.input, { color: colors.textPrimary }]}
                    />
                    <Pressable
                      onPress={() => setShowPassword((v) => !v)}
                      hitSlop={HIT_SLOP}
                      accessibilityRole="button"
                      accessibilityLabel={
                        showPassword ? 'Hide password' : 'Show password'
                      }
                    >
                      <Ionicons
                        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={18}
                        color={colors.textSecondary}
                      />
                    </Pressable>
                  </View>
                </View>

                {error ? (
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
                      size={16}
                      color={colors.danger}
                    />
                    <Text style={[styles.errorText, { color: colors.danger }]}>
                      {error}
                    </Text>
                  </View>
                ) : null}

                <Pressable
                  onPress={() => {
                    void openPrivacyPolicy();
                  }}
                  hitSlop={HIT_SLOP}
                  style={styles.policyLinkRow}
                >
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={15}
                    color={colors.primary}
                  />
                  <Text style={[styles.policyLinkText, { color: colors.primary }]}>
                    {t('profile.privacyPolicy')}
                  </Text>
                </Pressable>

                <View style={styles.actions}>
                  <View style={styles.btnCell}>
                    <AnoshButton
                      label={t('common.cancel')}
                      variant="outline"
                      compact
                      disabled={submitting}
                      onPress={onClose}
                    />
                  </View>
                  <View style={styles.btnCell}>
                    <AnoshButton
                      label={t('deleteAccount.confirmBtn')}
                      variant="red"
                      compact
                      loading={submitting}
                      disabled={submitting || !password.trim()}
                      onPress={handleConfirmDelete}
                    />
                  </View>
                </View>
              </ScrollView>
            </Pressable>
          </View>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  centerWrap: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '90%',
  },
  dialog: {
    width: '100%',
    borderRadius: RADII.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  dialogContent: {
    padding: 22,
    alignItems: 'center',
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: {
    fontFamily: FONTS.displayBold,
    fontSize: 18.5,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
  },
  emailPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: 10,
    maxWidth: '100%',
  },
  emailPillText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 12.5,
  },
  message: {
    fontFamily: FONTS.body,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 16,
  },
  fieldWrap: {
    width: '100%',
    marginBottom: 12,
    gap: 6,
  },
  fieldLabel: {
    fontFamily: FONTS.bodySemi,
    fontSize: 13,
    fontWeight: '600',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.2,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    minHeight: 46,
    gap: 8,
  },
  input: {
    flex: 1,
    fontFamily: FONTS.body,
    fontSize: 14.5,
    paddingVertical: 10,
  },
  errorBanner: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: RADII.sm,
    padding: 10,
    marginBottom: 12,
  },
  errorText: {
    flex: 1,
    fontFamily: FONTS.bodySemi,
    fontSize: 12.5,
  },
  policyLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    marginBottom: 12,
  },
  policyLinkText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 13,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  btnCell: {
    flex: 1,
  },
});
