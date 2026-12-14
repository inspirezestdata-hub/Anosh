import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeScreen } from '../../components/SafeScreen';
import { Ionicons } from '@expo/vector-icons';
import { AnoshButton } from '../../components/AnoshButton';
import {
  AnimatedPressable,
  LivePulseDot,
  RevealView,
  triggerLayoutEase,
} from '../../components/Motion';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useApp } from '../../context/AppContext';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { useLanguage } from '../../i18n/LanguageContext';
import { useTheme } from '../../theme/ThemeContext';
import { FONTS, RADII, SHADOWS } from '../../theme/tokens';
import { OrderStatus, RootStackParamList } from '../../types';
import { formatDateShort, formatTimeShort } from '../../utils/validation';

type Props = NativeStackScreenProps<RootStackParamList, 'Notifications'>;

export const NotificationsScreen: React.FC<Props> = ({ navigation }) => {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const {
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useApp();
  const { refreshControl } = usePullToRefresh();

  const getNotifIcon = (status: OrderStatus): keyof typeof Ionicons.glyphMap => {
    switch (status) {
      case 'cancelled':
      case 'rejected':
        return 'close-circle';
      case 'delivered':
        return 'checkmark-circle';
      case 'on_the_way':
        return 'car';
      case 'processing':
        return 'cube';
      case 'accepted':
        return 'checkmark-done-circle';
      case 'pending':
      default:
        return 'time';
    }
  };

  return (
    <SafeScreen style={[styles.safe, { backgroundColor: colors.surface }]}>
      <ScreenHeader
        title={t('notifications.title')}
        subtitle={
          unreadNotificationCount > 0
            ? unreadNotificationCount === 1
              ? t('notifications.unread_one')
              : t('notifications.unread_many', {
                  count: unreadNotificationCount,
                })
            : t('notifications.allCaughtUp')
        }
        onBack={() => navigation.goBack()}
        rightElement={
          unreadNotificationCount > 0 ? (
            <Pressable
              onPress={() => {
                triggerLayoutEase();
                markAllNotificationsRead();
              }}
              style={[
                styles.markAllBtn,
                { backgroundColor: colors.surfaceBlueTint },
              ]}
            >
              <Text style={[styles.markAll, { color: colors.primaryDark }]}>
                {t('notifications.markAllRead')}
              </Text>
            </Pressable>
          ) : undefined
        }
      />

      <ScrollView
        style={{ flex: 1, backgroundColor: colors.canvas }}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        alwaysBounceVertical
        refreshControl={refreshControl}
      >
        {notifications.length === 0 ? (
          <RevealView delay={40} distance={14} scaleFrom={0.98}>
            <View
              style={[
                styles.emptyCard,
                SHADOWS.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
            <View
              style={[
                styles.emptyIcon,
                { backgroundColor: colors.surfaceBlueTint },
              ]}
            >
              <Ionicons
                name="notifications-outline"
                size={34}
                color={colors.primary}
              />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
              {t('notifications.emptyTitle')}
            </Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
              {t('notifications.emptySub')}
            </Text>
            <AnoshButton
              label={t('home.exploreCatalog')}
              icon="water-outline"
              pill
              onPress={() =>
                navigation.navigate('MainTabs', { screen: 'CategoriesTab' })
              }
            />
          </View>
          </RevealView>
        ) : (
          notifications.map((notif, idx) => {
            const isCancelled =
              notif.status === 'cancelled' || notif.status === 'rejected';
            return (
              <RevealView
                key={notif.id}
                delay={Math.min(idx, 6) * 45}
                distance={12}
              >
                <AnimatedPressable
                  scaleTo={0.98}
                  onPress={() => {
                    triggerLayoutEase();
                    markNotificationRead(notif.id);
                    navigation.navigate('OrderTracking', {
                      orderId: notif.orderId,
                    });
                  }}
                  style={[
                    styles.notifCard,
                    SHADOWS.card,
                    {
                      backgroundColor: notif.read
                        ? colors.surface
                        : colors.surfaceBlueTint,
                      borderColor: notif.read
                        ? colors.border
                        : colors.primary,
                    },
                  ]}
                >
                <View
                  style={[
                    styles.notifIconBox,
                    {
                      backgroundColor: isCancelled
                        ? colors.dangerSoft
                        : notif.read
                        ? colors.surfaceBlueTint
                        : colors.primarySoft,
                    },
                  ]}
                >
                  <Ionicons
                    name={getNotifIcon(notif.status)}
                    size={20}
                    color={
                      isCancelled ? colors.danger : colors.primaryDark
                    }
                  />
                </View>

                <View style={styles.notifBody}>
                  <View style={styles.notifTitleRow}>
                    <Text
                      style={[
                        styles.notifTitle,
                        { color: colors.textPrimary },
                      ]}
                      numberOfLines={1}
                    >
                      {notif.title}
                    </Text>
                    {!notif.read ? (
                      <LivePulseDot color={colors.skyBlue} size={7} />
                    ) : null}
                  </View>
                  <Text
                    style={[
                      styles.notifMessage,
                      { color: colors.textSecondary },
                    ]}
                  >
                    {notif.message}
                  </Text>
                  <Text
                    style={[
                      styles.notifTimestamp,
                      { color: colors.textTertiary },
                    ]}
                  >
                    {formatDateShort(notif.createdAt)} at{' '}
                    {formatTimeShort(notif.createdAt)} • #{notif.orderNumber}
                  </Text>
                </View>

                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={colors.textTertiary}
                />
                </AnimatedPressable>
              </RevealView>
            );
          })
        )}
        </ScrollView>
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  markAllBtn: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADII.pill,
  },
  markAll: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
  },
  scroll: {
    padding: 16,
    paddingBottom: 32,
    gap: 12,
  },
  emptyCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 12,
    marginTop: 24,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 19,
  },
  emptySub: {
    fontFamily: FONTS.body,
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 4,
  },
  notifCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  notifIconBox: {
    width: 44,
    height: 44,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBody: {
    flex: 1,
    gap: 3,
  },
  notifTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  notifTitle: {
    flex: 1,
    fontFamily: FONTS.displayBold,
    fontSize: 14.5,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  notifMessage: {
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 18,
  },
  notifTimestamp: {
    fontFamily: FONTS.body,
    fontSize: 11.5,
    marginTop: 2,
  },
});
