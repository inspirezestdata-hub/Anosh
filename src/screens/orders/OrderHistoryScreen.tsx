import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeScreen } from '../../components/SafeScreen';
import { Ionicons } from '@expo/vector-icons';
import { AnoshButton } from '../../components/AnoshButton';
import { AnoshLogo } from '../../components/AnoshLogo';
import { ConfirmModal } from '../../components/ConfirmModal';
import { GuestAuthCard } from '../../components/GuestAuthCard';
import { getGlassTabClearance } from '../../components/LiquidGlassTabBar';
import {
  FocusReveal,
  LivePulseDot,
  RevealView,
  triggerLayoutEase,
} from '../../components/Motion';
import { RiyalPrice } from '../../components/RiyalPrice';
import { useApp } from '../../context/AppContext';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { useLanguage } from '../../i18n/LanguageContext';
import { useAuthPrompt } from '../../navigation/AuthPromptContext';
import { useTheme } from '../../theme/ThemeContext';
import { FONTS, HIT_SLOP, RADII, SHADOWS } from '../../theme/tokens';
import { MainTabParamList, OrderStatus, RootStackParamList } from '../../types';
import {
  canCustomerCancelOrder,
  getOrderStatusLabel,
  hasAssignedDeliveryPartner,
  isActiveOrderStatus,
  isCancellationInReview,
  ORDER_STEPS,
} from '../../utils/orderLogic';
import {
  formatCurrency,
  formatDateShort,
  formatTimeShort,
} from '../../utils/validation';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'OrdersTab'>,
  NativeStackScreenProps<RootStackParamList>
>;

type SegmentTab = 'active' | 'history';
type HistoryFilter = 'all' | 'delivered' | 'rejected' | 'cancelled';

export const OrderHistoryScreen: React.FC<Props> = ({ navigation }) => {
  const { colors } = useTheme();
  const { t, getOrderStatusText } = useLanguage();
  const { requireAuth } = useAuthPrompt();
  const insets = useSafeAreaInsets();
  const { currentUser, orders, unreadNotificationCount, wishlist, cancelOrder, reorder } = useApp();
  const { refreshControl } = usePullToRefresh();
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const activeOrders = useMemo(
    () => orders.filter((o) => isActiveOrderStatus(o.status)),
    [orders],
  );

  const pastOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === 'delivered' ||
          o.status === 'rejected' ||
          o.status === 'cancelled',
      ),
    [orders],
  );

  const [segment, setSegment] = useState<SegmentTab>(() =>
    activeOrders.length > 0 ? 'active' : 'history',
  );
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');

  const filteredHistory = useMemo(() => {
    if (historyFilter === 'all') {
      return pastOrders;
    }
    return pastOrders.filter((o) => o.status === historyFilter);
  }, [pastOrders, historyFilter]);

  const cancelTargetOrder = useMemo(
    () => orders.find((o) => o.id === cancelTargetId) ?? null,
    [cancelTargetId, orders],
  );

  const getStepIndex = (status: OrderStatus): number => {
    const idx = ORDER_STEPS.findIndex((s) => s.status === status);
    return idx === -1 ? 0 : idx;
  };

  const getStatusBadgeStyle = (status: OrderStatus) => {
    switch (status) {
      case 'cancelled':
      case 'rejected':
        return {
          bg: colors.dangerSoft,
          text: colors.danger,
          dot: colors.danger,
        };
      case 'delivered':
        return {
          bg: colors.successSoft,
          text: colors.success,
          dot: colors.success,
        };
      case 'on_the_way':
        return {
          bg: colors.cyanLight,
          text: colors.onCyan,
          dot: colors.primary,
        };
      default:
        return {
          bg: colors.primarySoft,
          text: colors.primaryDark,
          dot: colors.primary,
        };
    }
  };

  return (
    <SafeScreen
      edges={['top']}
      style={[styles.safe, { backgroundColor: colors.surface }]}
    >
      {/* Stitch Top Bar */}
      <View
        style={[
          styles.topBar,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <AnoshLogo size="sm" hideIcon />
        <View style={styles.topRightActions}>
          <Pressable
            onPress={() =>
              requireAuth(() => navigation.navigate('Wishlist'), {
                title: t('guest.wishlistTitle'),
                message: t('guest.wishlistMsg'),
                icon: 'heart-outline',
                redirectTo: { screen: 'Wishlist' },
              })
            }
            hitSlop={HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={`Wishlist (${wishlist.length})`}
            style={[
              styles.iconPillBtn,
              { backgroundColor: colors.surfaceBlueTint },
            ]}
          >
            <Ionicons
              name="heart-outline"
              size={20}
              color={colors.primaryDark}
            />
          </Pressable>
          <Pressable
            onPress={() =>
              requireAuth(() => navigation.navigate('Notifications'), {
                title: t('guest.notificationsTitle'),
                message: t('guest.notificationsMsg'),
                icon: 'notifications-outline',
                redirectTo: { screen: 'Notifications' },
              })
            }
            hitSlop={HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={`Order notifications (${unreadNotificationCount} unread)`}
            style={[
              styles.iconPillBtn,
              { backgroundColor: colors.surfaceBlueTint },
            ]}
          >
            <Ionicons
              name="notifications-outline"
              size={20}
              color={colors.primaryDark}
            />
            {unreadNotificationCount > 0 ? (
              <View
                style={[
                  styles.notifBadge,
                  { backgroundColor: colors.skyBlue },
                ]}
              >
                <Text style={[styles.notifBadgeText, { color: colors.onCyan }]}>
                  {unreadNotificationCount}
                </Text>
              </View>
            ) : null}
          </Pressable>
        </View>
      </View>

      <FocusReveal style={{ flex: 1, backgroundColor: colors.canvas }}>
        <ScrollView
          style={{ flex: 1, backgroundColor: colors.canvas }}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: getGlassTabClearance(insets.bottom) },
          ]}
          showsVerticalScrollIndicator={false}
          alwaysBounceVertical
          refreshControl={refreshControl}
        >
        {/* Page Heading */}
        <View style={styles.headingRow}>
          <View style={styles.headingTextWrap}>
            <Text style={[styles.pageTitle, { color: colors.textPrimary }]}>
              {t('orders.title')}
            </Text>
            <Text
              style={[styles.pageSubtitle, { color: colors.textSecondary }]}
            >
              {t('orders.emptySub')}
            </Text>
          </View>
        </View>

        {!currentUser ? (
          <GuestAuthCard
            icon="receipt-outline"
            title={t('guest.ordersTitle')}
            message={t('guest.ordersMsg')}
          />
        ) : (
        <>
        {/* Segmented Tabs: Active Orders | Order History */}
        <View
          style={[
            styles.segmentWrap,
            { backgroundColor: colors.surfaceBlueTint },
          ]}
        >
          <Pressable
            onPress={() => {
              triggerLayoutEase();
              setSegment('active');
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: segment === 'active' }}
            style={[
              styles.segmentTab,
              segment === 'active' && [
                styles.segmentTabActive,
                SHADOWS.card,
                { backgroundColor: colors.surface },
              ],
            ]}
          >
            <Text
              style={[
                styles.segmentLabel,
                {
                  color:
                    segment === 'active'
                      ? colors.primaryDark
                      : colors.textSecondary,
                },
              ]}
            >
              {t('orders.activeSection')}
            </Text>
            <View
              style={[
                styles.segmentCountPill,
                {
                  backgroundColor:
                    segment === 'active'
                      ? colors.primarySoft
                      : colors.surfaceMuted,
                },
              ]}
            >
              <Text
                style={[
                  styles.segmentCountText,
                  {
                    color:
                      segment === 'active'
                        ? colors.primaryDark
                        : colors.textSecondary,
                  },
                ]}
              >
                {activeOrders.length}
              </Text>
            </View>
          </Pressable>

          <Pressable
            onPress={() => {
              triggerLayoutEase();
              setSegment('history');
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: segment === 'history' }}
            style={[
              styles.segmentTab,
              segment === 'history' && [
                styles.segmentTabActive,
                SHADOWS.card,
                { backgroundColor: colors.surface },
              ],
            ]}
          >
            <Text
              style={[
                styles.segmentLabel,
                {
                  color:
                    segment === 'history'
                      ? colors.primaryDark
                      : colors.textSecondary,
                },
              ]}
            >
              {t('orders.pastSection')}
            </Text>
            <View
              style={[
                styles.segmentCountPill,
                {
                  backgroundColor:
                    segment === 'history'
                      ? colors.primarySoft
                      : colors.surfaceMuted,
                },
              ]}
            >
              <Text
                style={[
                  styles.segmentCountText,
                  {
                    color:
                      segment === 'history'
                        ? colors.primaryDark
                        : colors.textSecondary,
                  },
                ]}
              >
                {pastOrders.length}
              </Text>
            </View>
          </Pressable>
        </View>

        <RevealView triggerKey={`${segment}-${historyFilter}`} distance={10} duration={240}>
          {segment === 'active' ? (
          activeOrders.length === 0 ? (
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
                  styles.emptyIconCircle,
                  { backgroundColor: colors.surfaceBlueTint },
                ]}
              >
                <Ionicons
                  name="bicycle-outline"
                  size={34}
                  color={colors.primary}
                />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                {t('orders.emptyTitle')}
              </Text>
              <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                {t('orders.emptySub')}
              </Text>
              <AnoshButton
                label={t('orders.cta')}
                icon="water-outline"
                pill
                onPress={() =>
                  navigation.navigate('MainTabs', { screen: 'CategoriesTab' })
                }
              />
            </View>
          ) : (
            activeOrders.map((order) => {
              const stepIdx = getStepIndex(order.status);
              const badgeStyle = getStatusBadgeStyle(order.status);

              return (
                <View
                  key={order.id}
                  style={[
                    styles.activeOrderCard,
                    SHADOWS.card,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  {/* Card Top Row: Order # + Status Pill + ETA Box */}
                  <View style={styles.activeHeaderRow}>
                    <View style={styles.activeHeaderLeft}>
                      <View style={styles.orderIdRow}>
                        <Text
                          style={[
                            styles.orderIdText,
                            { color: colors.textPrimary },
                          ]}
                        >
                          #{order.orderNumber}
                        </Text>
                        <View
                          style={[
                            styles.statusPill,
                            { backgroundColor: badgeStyle.bg },
                          ]}
                        >
                          <LivePulseDot color={badgeStyle.dot} size={6} />
                          <Text
                            style={[
                              styles.statusPillText,
                              { color: badgeStyle.text },
                            ]}
                          >
                            {getOrderStatusText(
                              order.status,
                              getOrderStatusLabel(order.status),
                            )}
                          </Text>
                        </View>
                      </View>
                      <Text
                        style={[
                          styles.placedTimeText,
                          { color: colors.textSecondary },
                        ]}
                      >
                        Placed {formatDateShort(order.createdAt)} at{' '}
                        {formatTimeShort(order.createdAt)}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.etaBox,
                        { backgroundColor: colors.surfaceBlueTint },
                      ]}
                    >
                      <Text
                        style={[
                          styles.etaLabel,
                          { color: colors.textSecondary },
                        ]}
                      >
                        Estimated Arrival
                      </Text>
                      <Text
                        style={[styles.etaValue, { color: colors.primaryDark }]}
                      >
                        {order.estimatedDelivery}
                      </Text>
                    </View>
                  </View>

                  {/* Stepper */}
                  <View
                    style={[
                      styles.stepperContainer,
                      { backgroundColor: colors.surfaceBlueTint },
                    ]}
                  >
                    <View
                      style={[
                        styles.stepperConnectorTrack,
                        { backgroundColor: colors.borderStrong },
                      ]}
                    />
                    <View style={styles.stepperGrid}>
                      {ORDER_STEPS.map((step, i) => {
                        const completed = i < stepIdx || order.status === 'delivered';
                        const active = i === stepIdx;
                        const event = order.timeline.find(
                          (e) => e.status === step.status,
                        );

                        return (
                          <View key={step.status} style={styles.stepperCol}>
                            <View
                              style={[
                                styles.stepperCircle,
                                {
                                  backgroundColor:
                                    completed || active
                                      ? colors.primary
                                      : colors.surfaceMuted,
                                  borderColor: active
                                    ? colors.primarySoft
                                    : 'transparent',
                                  borderWidth: active ? 4 : 0,
                                },
                              ]}
                            >
                              <Ionicons
                                name={
                                  completed
                                    ? 'checkmark'
                                    : active
                                    ? 'car-outline'
                                    : 'cube-outline'
                                }
                                size={15}
                                color={
                                  completed || active
                                    ? colors.textOnPrimary
                                    : colors.textTertiary
                                }
                              />
                            </View>
                            <Text
                              style={[
                                styles.stepTitle,
                                {
                                  color: active
                                    ? colors.primaryDark
                                    : completed
                                    ? colors.textPrimary
                                    : colors.textTertiary,
                                },
                              ]}
                              numberOfLines={2}
                            >
                              {getOrderStatusText(step.status, step.shortLabel)}
                            </Text>
                            <Text
                              style={[
                                styles.stepTime,
                                {
                                  color: active
                                    ? colors.primary
                                    : colors.textSecondary,
                                },
                              ]}
                              numberOfLines={1}
                            >
                              {event ? formatTimeShort(event.timestamp) : '—'}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  </View>

                  {/* COD Summary & Track Action Row */}
                  <View
                    style={[
                      styles.courierBox,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.courierAvatar,
                        {
                          backgroundColor: colors.surfaceBlueTint,
                          alignItems: 'center',
                          justifyContent: 'center',
                        },
                      ]}
                    >
                      <Ionicons
                        name="car-outline"
                        size={20}
                        color={colors.primaryDark}
                      />
                    </View>
                    <View style={styles.courierInfo}>
                      <Text
                        style={[
                          styles.courierName,
                          { color: colors.textPrimary },
                        ]}
                      >
                        Cash on Delivery ({formatCurrency(order.total)})
                      </Text>
                      <Text
                        style={[
                          styles.courierMeta,
                          { color: colors.textSecondary },
                        ]}
                        numberOfLines={1}
                      >
                        {hasAssignedDeliveryPartner(order)
                          ? `${t('tracking.courier')}: ${order.courierName}${order.courierVehicle ? ` • ${order.courierVehicle}` : ''}`
                          : `${order.estimatedDelivery} • Cash or BenefitPay`}
                      </Text>
                    </View>
                  </View>

                  {/* Items Footer */}
                  <View style={styles.activeItemsSummary}>
                    <Text
                      style={[
                        styles.activeItemsText,
                        { color: colors.textSecondary },
                      ]}
                      numberOfLines={1}
                    >
                      {order.items
                        .map((i) => `${i.quantity}× ${i.productName}`)
                        .join(' • ')}
                    </Text>
                  </View>

                  {isCancellationInReview(order) ? (
                    <View
                      style={[
                        styles.cancelReviewBanner,
                        {
                          backgroundColor: '#FEF3C7',
                          borderColor: '#F59E0B',
                        },
                      ]}
                    >
                      <Ionicons
                        name="time-outline"
                        size={17}
                        color="#B45309"
                        accessible={false}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cancelReviewTitle}>
                          {t('orders.cancellationInReview')}
                        </Text>
                        <Text style={styles.cancelReviewSub}>
                          {t('orders.cancellationInReviewSub')}
                        </Text>
                      </View>
                    </View>
                  ) : null}

                  {/* Active Order Actions */}
                  <View style={styles.activeActionsRow}>
                    {/* Temporarily commented out: customer cancel option
                    {canCustomerCancelOrder(
                      order.status,
                      order.cancellationRequested,
                    ) ? (
                      <View style={styles.activeActionCell}>
                        <AnoshButton
                          label={t('tracking.cancelOrder')}
                          icon="close-circle-outline"
                          variant="softDanger"
                          compact
                          pill
                          onPress={() => setCancelTargetId(order.id)}
                        />
                      </View>
                    ) : null}
                    */}
                    <View style={styles.activeActionCell}>
                      <AnoshButton
                        label={t('orders.track')}
                        icon="navigate-outline"
                        compact
                        pill
                        onPress={() =>
                          navigation.navigate('OrderTracking', {
                            orderId: order.id,
                          })
                        }
                      />
                    </View>
                  </View>
                </View>
              );
            })
          )
        ) : (
          /* ORDER HISTORY TAB */
          <>
            <View style={styles.historyFilterRow}>
              {(
                [
                  { key: 'all', label: 'All History' },
                  { key: 'delivered', label: 'Delivered' },
                  { key: 'rejected', label: 'Rejected' },
                  { key: 'cancelled', label: 'Cancelled' },
                ] as const
              ).map((chip) => {
                const selected = historyFilter === chip.key;
                return (
                  <Pressable
                    key={chip.key}
                    onPress={() => {
                      triggerLayoutEase();
                      setHistoryFilter(chip.key);
                    }}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: selected
                          ? colors.primary
                          : colors.surface,
                        borderColor: selected
                          ? colors.primary
                          : colors.borderStrong,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        {
                          color: selected
                            ? colors.textOnPrimary
                            : colors.textSecondary,
                        },
                      ]}
                    >
                      {chip.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {filteredHistory.length === 0 ? (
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
                    styles.emptyIconCircle,
                    { backgroundColor: colors.surfaceBlueTint },
                  ]}
                >
                  <Ionicons
                    name="receipt-outline"
                    size={32}
                    color={colors.primary}
                  />
                </View>
                <Text
                  style={[styles.emptyTitle, { color: colors.textPrimary }]}
                >
                  No Past Orders Found
                </Text>
                <Text
                  style={[styles.emptySub, { color: colors.textSecondary }]}
                >
                  Completed, rejected, and cancelled orders will appear here for
                  easy reordering.
                </Text>
              </View>
            ) : (
              filteredHistory.map((order) => {
                const badgeStyle = getStatusBadgeStyle(order.status);
                return (
                  <View
                    key={order.id}
                    style={[
                      styles.historyCard,
                      SHADOWS.card,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View style={styles.historyTopRow}>
                      <View>
                        <Text
                          style={[
                            styles.orderIdText,
                            { color: colors.textPrimary },
                          ]}
                        >
                          #{order.orderNumber}
                        </Text>
                        <Text
                          style={[
                            styles.placedTimeText,
                            { color: colors.textSecondary },
                          ]}
                        >
                          {formatDateShort(order.createdAt)} •{' '}
                          {order.items.length} item
                          {order.items.length === 1 ? '' : 's'}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.statusPill,
                          { backgroundColor: badgeStyle.bg },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusPillText,
                            { color: badgeStyle.text },
                          ]}
                        >
                          {getOrderStatusText(
                            order.status,
                            getOrderStatusLabel(order.status),
                          )}
                        </Text>
                      </View>
                    </View>

                    <Text
                      style={[
                        styles.historyItems,
                        { color: colors.textSecondary },
                      ]}
                      numberOfLines={2}
                    >
                      {order.items
                        .map((i) => `${i.quantity}× ${i.productName}`)
                        .join(', ')}
                    </Text>

                    <View
                      style={[
                        styles.historyDivider,
                        { backgroundColor: colors.border },
                      ]}
                    />

                    <View style={styles.historyBottomRow}>
                      <View>
                        <Text
                          style={[
                            styles.etaLabel,
                            { color: colors.textTertiary },
                          ]}
                        >
                          {t('common.cod')}
                        </Text>
                        <RiyalPrice
                          amount={order.total}
                          style={[
                            styles.historyTotal,
                            { color: colors.textPrimary },
                          ]}
                        />
                      </View>

                      <View style={styles.historyActions}>
                        <AnoshButton
                          label={t('orders.details')}
                          variant="soft"
                          compact
                          fullWidth={false}
                          onPress={() =>
                            navigation.navigate('OrderTracking', {
                              orderId: order.id,
                            })
                          }
                        />
                        <AnoshButton
                          label={t('orders.reorder')}
                          icon="refresh-outline"
                          compact
                          fullWidth={false}
                          onPress={() => {
                            const res = reorder(order.id);
                            if (res.ok) {
                              navigation.navigate('MainTabs', {
                                screen: 'CartTab',
                              });
                            }
                          }}
                        />
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </>
        )}
        </RevealView>
        </>
        )}
      </ScrollView>
      </FocusReveal>

      {/* Temporarily commented out: customer cancel confirmation modal
      <ConfirmModal
        visible={Boolean(cancelTargetOrder)}
        title={t('tracking.cancelTitle')}
        message={t('tracking.cancelMsg', {
          orderNumber: cancelTargetOrder?.orderNumber ?? '',
        })}
        confirmLabel={t('tracking.cancelConfirm')}
        cancelLabel={t('common.cancel')}
        tone="red"
        icon="alert-circle-outline"
        loading={cancelling}
        onCancel={() => setCancelTargetId(null)}
        onConfirm={async () => {
          if (!cancelTargetOrder || cancelling) return;
          setCancelling(true);
          try {
            await cancelOrder(cancelTargetOrder.id);
          } finally {
            setCancelling(false);
            setCancelTargetId(null);
          }
        }}
      />
      */}
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconPillBtn: {
    width: 44,
    height: 44,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notifBadge: {
    position: 'absolute',
    top: 5,
    right: 5,
    minWidth: 17,
    height: 17,
    borderRadius: RADII.pill,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBadgeText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 10,
    fontVariant: ['tabular-nums'],
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 16,
  },
  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headingTextWrap: { gap: 2 },
  pageTitle: {
    fontFamily: FONTS.displayExtra,
    fontSize: 25,
    letterSpacing: -0.4,
  },
  pageSubtitle: {
    fontFamily: FONTS.body,
    fontSize: 13.5,
  },
  segmentWrap: {
    flexDirection: 'row',
    padding: 5,
    borderRadius: RADII.md,
    gap: 6,
  },
  segmentTab: {
    flex: 1,
    minHeight: 46,
    borderRadius: RADII.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  segmentTabActive: {},
  segmentLabel: {
    fontFamily: FONTS.bodySemi,
    fontSize: 13.5,
  },
  segmentCountPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.pill,
  },
  segmentCountText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
  },
  emptyCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 12,
    marginTop: 10,
  },
  emptyIconCircle: {
    width: 74,
    height: 74,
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
  activeOrderCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  activeHeaderRow: {
    gap: 10,
  },
  activeHeaderLeft: { gap: 4 },
  orderIdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  orderIdText: {
    fontFamily: FONTS.displayBold,
    fontSize: 16.5,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusPillText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 11.5,
  },
  placedTimeText: {
    fontFamily: FONTS.body,
    fontSize: 12.5,
  },
  etaBox: {
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  etaLabel: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 12,
  },
  etaValue: {
    fontFamily: FONTS.displayBold,
    fontSize: 13.5,
  },
  stepperContainer: {
    borderRadius: RADII.md,
    paddingVertical: 14,
    paddingHorizontal: 10,
    position: 'relative',
  },
  stepperConnectorTrack: {
    position: 'absolute',
    top: 31,
    left: 40,
    right: 40,
    height: 2,
  },
  stepperGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  stepperCol: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
  },
  stepperCircle: {
    width: 34,
    height: 34,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepTitle: {
    fontFamily: FONTS.bodySemi,
    fontSize: 11,
    textAlign: 'center',
  },
  stepTime: {
    fontFamily: FONTS.body,
    fontSize: 10.5,
    textAlign: 'center',
  },
  courierBox: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  courierAvatar: {
    width: 44,
    height: 44,
    borderRadius: RADII.pill,
  },
  courierInfo: {
    flex: 1,
    gap: 2,
  },
  courierName: {
    fontFamily: FONTS.displayBold,
    fontSize: 14,
  },
  courierMeta: {
    fontFamily: FONTS.body,
    fontSize: 11.5,
  },
  activeItemsSummary: {
    paddingTop: 2,
  },
  activeItemsText: {
    fontFamily: FONTS.body,
    fontSize: 12.5,
  },
  activeActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 2,
  },
  cancelReviewBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  cancelReviewTitle: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12.5,
    color: '#92400E',
  },
  cancelReviewSub: {
    fontFamily: FONTS.body,
    fontSize: 11.5,
    color: '#B45309',
    marginTop: 1,
  },
  activeActionCell: {
    flex: 1,
  },
  historyFilterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  filterChipText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 12.5,
  },
  historyCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 15,
    gap: 10,
  },
  historyTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  historyItems: {
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 19,
  },
  historyDivider: {
    height: 1,
  },
  historyBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  historyTotal: {
    fontFamily: FONTS.displayExtra,
    fontSize: 17.5,
    fontVariant: ['tabular-nums'],
  },
  historyActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
