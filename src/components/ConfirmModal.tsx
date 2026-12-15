import React, { useEffect, useRef } from 'react';
import { Animated, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { RADII, SHADOWS } from '../theme/tokens';
import { AnoshButton } from './AnoshButton';

interface ConfirmModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'blue' | 'red';
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'red',
  icon = 'alert-circle-outline',
  loading = false,
  onConfirm,
  onCancel,
}) => {
  const { colors } = useTheme();
  const accent = tone === 'red' ? colors.danger : colors.primary;
  const soft = tone === 'red' ? colors.dangerSoft : colors.primarySoft;
  const popAnim = useRef(new Animated.Value(0.88)).current;

  useEffect(() => {
    if (visible) {
      popAnim.setValue(0.88);
      Animated.spring(popAnim, {
        toValue: 1,
        speed: 22,
        bounciness: 8,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, popAnim]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!loading) onCancel();
      }}
    >
      <Pressable
        style={[styles.overlay, { backgroundColor: colors.scrim }]}
        onPress={() => {
          if (!loading) onCancel();
        }}
        accessibilityRole="button"
        accessibilityLabel="Close dialog"
      >
        <Animated.View style={{ width: '100%', maxWidth: 400, transform: [{ scale: popAnim }] }}>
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
          <View style={[styles.iconCircle, { backgroundColor: soft }]}>
            <Ionicons name={icon} size={28} color={accent} accessible={false} />
          </View>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            {title}
          </Text>
          <Text style={[styles.message, { color: colors.textSecondary }]}>
            {message}
          </Text>
          <View style={styles.actions}>
            <View style={styles.btnCell}>
              <AnoshButton
                label={cancelLabel}
                variant="outline"
                compact
                disabled={loading}
                onPress={onCancel}
              />
            </View>
            <View style={styles.btnCell}>
              <AnoshButton
                label={confirmLabel}
                variant={tone === 'red' ? 'red' : 'primary'}
                compact
                loading={loading}
                disabled={loading}
                onPress={onConfirm}
              />
            </View>
          </View>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  dialog: {
    width: '100%',
    maxWidth: 400,
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 22,
    alignItems: 'center',
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 6,
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 20,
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
