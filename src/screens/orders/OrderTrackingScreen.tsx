import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeScreen } from '../../components/SafeScreen';
import { Ionicons } from '@expo/vector-icons';
import { AnoshButton } from '../../components/AnoshButton';
import { ConfirmModal } from '../../components/ConfirmModal';
import {
  LivePulseDot,
  RevealView,
  triggerLayoutEase,
} from '../../components/Motion';
import { RiyalPrice } from '../../components/RiyalPrice';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useApp } from '../../context/AppContext';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { useLanguage } from '../../i18n/LanguageContext';
import { useTheme } from '../../theme/ThemeContext';
import { FONTS, RADII, SHADOWS } from '../../theme/tokens';
import { RootStackParamList } from '../../types';
import {
  canCustomerCancelOrder,
  formatBahrainAddressLines,
  getOrderStatusLabel,
  hasAssignedDeliveryPartner,
  isCancellationInReview,
  ORDER_STEPS,
} from '../../utils/orderLogic';
import {
  formatDateShort,
  formatStoreTelUrl,
  formatTimeShort,
} from '../../utils/validation';

type Props = NativeStackScreenProps<RootStackParamList, 'OrderTracking'>;

export const OrderTrackingScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors } = useTheme();
  const { t, getOrderStatusText, language } = useLanguage();
  const { orders, cancelOrder, reorder } = useApp();
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const { refreshControl } = usePullToRefresh();

  const order = orders.find((o) => o.id === route.params.orderId);

  if (!order) {
    return (
      <SafeScreen style={[styles.safe, { backgroundColor: colors.surface }]}>
        <ScreenHeader
          title={t('tracking.title')}
          onBack={() => navigation.goBack()}
        />
        <ScrollView
          style={{ flex: 1, backgroundColor: colors.canvas }}
          contentContainerStyle={styles.missing}
          alwaysBounceVertical
          refreshControl={refreshControl}
        >
          <Text style={[styles.missingText, { color: colors.textSecondary }]}>
            Order details not found.
          </Text>
        </ScrollView>
      </SafeScreen>
    );
  }

  const canCancel = canCustomerCancelOrder(
    order.status,
    order.cancellationRequested,
  );
  const isInReview = isCancellationInReview(order);
  const isRejected = order.status === 'rejected';
  const isCancelled = order.status === 'cancelled';
  const isFailed = isCancelled || isRejected;
  const rawStepIndex = ORDER_STEPS.findIndex(
    (s) => s.status === order.status,
  );
  const activeStepIndex = rawStepIndex === -1 ? 0 : rawStepIndex;

  return (
    <SafeScreen style={[styles.safe, { backgroundColor: colors.surface }]}>
      <ScreenHeader
        title={`#${order.orderNumber}`}
        subtitle={t('orders.placedOn', {
          date: formatDateShort(order.createdAt),
        })}
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        style={{ flex: 1, backgroundColor: colors.canvas }}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        alwaysBounceVertical
        refreshControl={refreshControl}
      >
        {/* Live Ocean Hero Card */}
        <RevealView delay={20} distance={14} scaleFrom={0.97} duration={320}>
          <View
            style={[
              styles.heroCard,
              SHADOWS.elevated,
              { backgroundColor: colors.primaryDark },
            ]}
          >
            <View style={styles.heroTopRow}>
              <View
                style={[
                  styles.heroBadge,
                  {
                    backgroundColor: isFailed
                      ? colors.dangerSoft
                      : colors.cyanLight,
                  },
                ]}
              >
                {!isFailed && order.status !== 'delivered' ? (
                  <LivePulseDot color={colors.primaryDark} size={6} />
                ) : (
                  <View
                    style={[
                      styles.heroDot,
                      {
                        backgroundColor: isFailed
                          ? colors.danger
                          : colors.primaryDark,
                      },
                    ]}
                  />
                )}
              <Text
                style={[
                  styles.heroBadgeText,
                  {
                    color: isFailed ? colors.danger : colors.onCyan,
                  },
                ]}
              >
                {getOrderStatusText(
                  order.status,
                  getOrderStatusLabel(order.status),
                )}
              </Text>
            </View>
            <Text style={styles.heroCodTag}>Cash on Delivery</Text>
          </View>

          <Text style={styles.heroTitle}>
            {order.status === 'delivered'
              ? 'Order Delivered'
              : isRejected
              ? 'Order Rejected'
              : isCancelled
              ? 'Order Cancelled'
              : 'Estimated Arrival'}
          </Text>
          <Text style={styles.heroEta}>
            {isRejected
              ? 'Your order was rejected by Anosh Dispatch.'
              : order.estimatedDelivery}
          </Text>
        </View>

        {isInReview ? (
          <View
            style={[
              styles.card,
              SHADOWS.card,
              {
                backgroundColor: '#FEF3C7',
                borderColor: '#F59E0B',
                flexDirection: 'row',
                alignItems: 'center',
              },
            ]}
          >
            <Ionicons
              name="time-outline"
              size={22}
              color="#B45309"
              accessible={false}
            />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.cardTitle, { color: '#92400E', fontSize: 14.5 }]}>
                {t('orders.cancellationInReview')}
              </Text>
              <Text style={{ fontFamily: FONTS.body, fontSize: 12.5, color: '#B45309' }}>
                {t('orders.cancellationInReviewSub')}
              </Text>
            </View>
          </View>
        ) : null}
        {/* Temporarily commented out: customer cancel option
        ) : canCancel ? (
          <AnoshButton
            label={t('tracking.cancelOrder')}
            variant="softDanger"
            icon="close-circle-outline"
            pill
            onPress={() => setCancelModalOpen(true)}
          />
        ) : null}
        */}

        {/* Assigned Delivery Partner Card */}
        {hasAssignedDeliveryPartner(order) && !isFailed ? (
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
            <View style={styles.courierRow}>
              <View
                style={[
                  styles.courierIconBox,
                  { backgroundColor: colors.surfaceBlueTint },
                ]}
              >
                <Ionicons
                  name="bicycle-outline"
                  size={20}
                  color={colors.primaryDark}
                  accessible={false}
                />
              </View>
              <View style={styles.courierDetails}>
                <Text
                  style={[styles.courierLabel, { color: colors.textTertiary }]}
                >
                  {t('tracking.courier')}
                </Text>
                <Text
                  style={[styles.courierName, { color: colors.textPrimary }]}
                  numberOfLines={1}
                >
                  {order.courierName}
                </Text>
                <Text
                  style={[styles.courierSub, { color: colors.textSecondary }]}
                  numberOfLines={1}
                >
                  {[order.courierVehicle, order.courierPhone]
                    .filter(Boolean)
                    .join(' • ')}
                </Text>
              </View>
              {order.courierPhone ? (
                <Pressable
                  onPress={() => {
                    const url = formatStoreTelUrl(order.courierPhone);
                    if (url) {
                      Linking.openURL(url).catch(() => {});
                    }
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${t('tracking.callCourier')} ${order.courierName}`}
                  style={({ pressed }) => [
                    styles.courierCallBtn,
                    {
                      backgroundColor: colors.primary,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <Ionicons
                    name="call-outline"
                    size={15}
                    color={colors.textOnPrimary}
                  />
                  <Text
                    style={[
                      styles.courierCallText,
                      { color: colors.textOnPrimary },
                    ]}
                  >
                    {t('tracking.callCourier')}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        ) : null}

        {/* Horizontal Stepper */}
        {!isFailed ? (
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
            <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
              Live Progress
            </Text>
            <View
              style={[
                styles.stepperBox,
                { backgroundColor: colors.surfaceBlueTint },
              ]}
            >
              <View
                style={[
                  styles.stepperLine,
                  { backgroundColor: colors.borderStrong },
                ]}
              />
              <View style={styles.stepperRow}>
                {ORDER_STEPS.map((step, i) => {
                  const done =
                    i < activeStepIndex || order.status === 'delivered';
                  const current =
                    i === activeStepIndex && order.status !== 'delivered';
                  const event = order.timeline.find(
                    (e) => e.status === step.status,
                  );

                  return (
                    <View key={step.status} style={styles.stepItem}>
                      <View
                        style={[
                          styles.stepCircle,
                          {
                            backgroundColor:
                              done || current
                                ? colors.primary
                                : colors.surfaceMuted,
                            borderColor: current
                              ? colors.primarySoft
                              : 'transparent',
                            borderWidth: current ? 4 : 0,
                          },
                        ]}
                      >
                        <Ionicons
                          name={
                            done
                              ? 'checkmark'
                              : current
                              ? 'car-outline'
                              : 'ellipse'
                          }
                          size={done || current ? 15 : 8}
                          color={
                            done || current
                              ? colors.textOnPrimary
                              : colors.textTertiary
                          }
                        />
                      </View>
                      <Text
                        style={[
                          styles.stepLabel,
                          {
                            color: current
                              ? colors.primaryDark
                              : done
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
                            color: current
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
          </View>
        ) : null}

        {/* Detailed Event Timeline */}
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
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
            Tracking Updates
          </Text>
          <View style={styles.timelineList}>
            {order.timeline.map((event, idx) => {
              const isLast = idx === order.timeline.length - 1;
              return (
                <View key={`${event.status}-${idx}`} style={styles.timelineRow}>
                  <View style={styles.timelineLeft}>
                    <View
                      style={[
                        styles.timelineDot,
                        {
                          backgroundColor:
                            event.status === 'cancelled' ||
                            event.status === 'rejected'
                              ? colors.danger
                              : colors.primary,
                        },
                      ]}
                    />
                    {!isLast ? (
                      <View
                        style={[
                          styles.timelineLine,
                          { backgroundColor: colors.borderStrong },
                        ]}
                      />
                    ) : null}
                  </View>
                  <View style={styles.timelineContent}>
                    <View style={styles.timelineHeader}>
                      <Text
                        style={[
                          styles.timelineTitle,
                          { color: colors.textPrimary },
                        ]}
                      >
                        {event.title}
                      </Text>
                      <Text
                        style={[
                          styles.timelineTime,
                          { color: colors.textTertiary },
                        ]}
                      >
                        {formatTimeShort(event.timestamp)}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.timelineDesc,
                        { color: colors.textSecondary },
                      ]}
                    >
                      {event.description}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Address & Items Summary */}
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
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
            Delivery Address & Items
          </Text>
          <View
            style={[
              styles.addressBox,
              { backgroundColor: colors.surfaceBlueTint },
            ]}
          >
            <Text style={[styles.addrName, { color: colors.textPrimary }]}>
              {order.address.recipientName} ({order.address.label})
            </Text>
            <Text style={[styles.addrLine, { color: colors.textSecondary }]}>
              {formatBahrainAddressLines(order.address, language).join('\n')}
              {order.address.landmark ? `\n${order.address.landmark}` : ''}
            </Text>
            <Text style={[styles.addrLine, { color: colors.textSecondary }]}>
              Phone: {order.customerPhone}
            </Text>
          </View>

          <View style={styles.itemsList}>
            {order.items.map((item) => (
              <View
                key={`${item.productId}-${item.variationId}`}
                style={styles.itemRow}
              >
                <View style={styles.itemInfo}>
                  <Text
                    style={[styles.itemName, { color: colors.textPrimary }]}
                  >
                    {item.quantity}× {item.productName}
                  </Text>
                  <Text
                    style={[styles.itemSub, { color: colors.textSecondary }]}
                  >
                    {item.sizeLabel} • {item.brand}
                  </Text>
                </View>
                <RiyalPrice
                  amount={item.unitPrice * item.quantity}
                  style={[styles.itemPrice, { color: colors.textPrimary }]}
                />
              </View>
            ))}
          </View>

          <View
            style={[styles.billDivider, { backgroundColor: colors.border }]}
          />

          {(order.firstOrderDiscount ?? 0) > 0 ? (
            <View style={[styles.totalRow, { marginBottom: 6 }]}>
              <Text style={[styles.itemSub, { color: colors.success, fontWeight: '700' }]}>
                {t('cart.firstOrderDiscount')}
              </Text>
              <RiyalPrice
                amount={order.firstOrderDiscount ?? 0}
                prefix="-"
                style={[styles.itemPrice, { color: colors.success }]}
              />
            </View>
          ) : null}

          <View style={styles.totalRow}>
            <Text style={[styles.totalLabel, { color: colors.textPrimary }]}>
              Total (Cash on Delivery)
            </Text>
            <RiyalPrice
              amount={order.total}
              style={[styles.totalValue, { color: colors.primaryDark }]}
            />
          </View>
        </View>

        {/* Actions */}
        {!canCancel ? (
          <AnoshButton
            label={t('tracking.reorderAll')}
            icon="refresh-outline"
            pill
            onPress={() => {
              const res = reorder(order.id);
              if (res.ok) {
                navigation.navigate('MainTabs', { screen: 'CartTab' });
              }
            }}
          />
        ) : null}
        </RevealView>
      </ScrollView>

      {/* Temporarily commented out: customer cancel confirmation modal
      <ConfirmModal
        visible={cancelModalOpen}
        title={t('tracking.cancelTitle')}
        message={t('tracking.cancelMsg', { orderNumber: order.orderNumber })}
        confirmLabel={t('tracking.cancelConfirm')}
        cancelLabel={t('common.cancel')}
        tone="red"
        icon="alert-circle-outline"
        loading={cancelling}
        onCancel={() => setCancelModalOpen(false)}
        onConfirm={async () => {
          if (cancelling) return;
          setCancelling(true);
          try {
            await cancelOrder(order.id);
          } finally {
            setCancelling(false);
            setCancelModalOpen(false);
          }
        }}
      />
      */}
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  missing: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  missingText: { fontFamily: FONTS.body, fontSize: 15 },
  scroll: { padding: 16, paddingBottom: 36, gap: 15 },
  heroCard: {
    borderRadius: RADII.xl,
    padding: 20,
    gap: 8,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  heroDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  heroBadgeText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
  },
  heroCodTag: {
    fontFamily: FONTS.bodySemi,
    fontSize: 12,
    color: '#BAE6FD',
  },
  heroTitle: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 13,
    color: '#FFE4E6',
    marginTop: 6,
  },
  heroEta: {
    fontFamily: FONTS.displayExtra,
    fontSize: 22,
    color: '#FFFFFF',
  },
  heroBtnWrap: {
    marginTop: 8,
  },
  card: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  cardTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 16,
  },
  courierRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  courierIconBox: {
    width: 42,
    height: 42,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  courierDetails: {
    flex: 1,
    gap: 2,
  },
  courierLabel: {
    fontFamily: FONTS.bodySemi,
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  courierName: {
    fontFamily: FONTS.displayBold,
    fontSize: 15,
  },
  courierSub: {
    fontFamily: FONTS.body,
    fontSize: 12.5,
  },
  courierCallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: RADII.pill,
  },
  courierCallText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12.5,
  },
  stepperBox: {
    borderRadius: RADII.md,
    paddingVertical: 14,
    paddingHorizontal: 10,
    position: 'relative',
  },
  stepperLine: {
    position: 'absolute',
    top: 31,
    left: 38,
    right: 38,
    height: 2,
  },
  stepperRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  stepItem: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
  },
  stepCircle: {
    width: 34,
    height: 34,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLabel: {
    fontFamily: FONTS.bodySemi,
    fontSize: 11,
    textAlign: 'center',
  },
  stepTime: {
    fontFamily: FONTS.body,
    fontSize: 10.5,
  },
  timelineList: {
    gap: 12,
  },
  timelineRow: {
    flexDirection: 'row',
    gap: 12,
  },
  timelineLeft: {
    alignItems: 'center',
    width: 16,
  },
  timelineDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    marginTop: 4,
  },
  timelineLine: {
    width: 2,
    flex: 1,
    marginTop: 4,
    minHeight: 20,
  },
  timelineContent: {
    flex: 1,
    gap: 3,
    paddingBottom: 6,
  },
  timelineHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  timelineTitle: {
    fontFamily: FONTS.bodyBold,
    fontSize: 14,
  },
  timelineTime: {
    fontFamily: FONTS.body,
    fontSize: 12,
  },
  timelineDesc: {
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 18,
  },
  addressBox: {
    borderRadius: RADII.md,
    padding: 13,
    gap: 3,
  },
  addrName: {
    fontFamily: FONTS.displayBold,
    fontSize: 14,
  },
  addrLine: {
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 18,
  },
  itemsList: {
    gap: 10,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  itemInfo: {
    flex: 1,
    gap: 2,
  },
  itemName: {
    fontFamily: FONTS.bodySemi,
    fontSize: 13.5,
  },
  itemSub: {
    fontFamily: FONTS.body,
    fontSize: 12,
  },
  itemPrice: {
    fontFamily: FONTS.bodyBold,
    fontSize: 13.5,
    fontVariant: ['tabular-nums'],
  },
  billDivider: {
    height: 1,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    fontFamily: FONTS.displayBold,
    fontSize: 15,
  },
  totalValue: {
    fontFamily: FONTS.displayExtra,
    fontSize: 19,
    fontVariant: ['tabular-nums'],
  },
});
