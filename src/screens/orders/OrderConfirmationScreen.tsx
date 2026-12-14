import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeScreen } from '../../components/SafeScreen';
import { Ionicons } from '@expo/vector-icons';
import { AnoshButton } from '../../components/AnoshButton';
import {
  FloatingBob,
  RevealView,
  SpringPop,
} from '../../components/Motion';
import { RiyalPrice } from '../../components/RiyalPrice';
import { useApp } from '../../context/AppContext';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { useLanguage } from '../../i18n/LanguageContext';
import { useTheme } from '../../theme/ThemeContext';
import { FONTS, RADII, SHADOWS } from '../../theme/tokens';
import { RootStackParamList } from '../../types';

type Props = NativeStackScreenProps<RootStackParamList, 'OrderConfirmation'>;

export const OrderConfirmationScreen: React.FC<Props> = ({
  navigation,
  route,
}) => {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const { orders } = useApp();
  const { refreshControl } = usePullToRefresh();

  const order = orders.find((o) => o.id === route.params.orderId);

  if (!order) {
    return (
      <SafeScreen style={[styles.safe, { backgroundColor: colors.canvas }]}>
        <ScrollView
          contentContainerStyle={styles.center}
          alwaysBounceVertical
          refreshControl={refreshControl}
        >
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            Order Recorded
          </Text>
          <AnoshButton
            label={t('confirm.goHome')}
            pill
            onPress={() => navigation.popToTop()}
          />
        </ScrollView>
      </SafeScreen>
    );
  }

  return (
    <SafeScreen style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        alwaysBounceVertical
        refreshControl={refreshControl}
      >
        {/* Stitch Ocean Blue Confirmation Hero */}
        <RevealView delay={20} distance={14} scaleFrom={0.96} duration={340}>
          <View
            style={[
              styles.heroCard,
              SHADOWS.elevated,
              { backgroundColor: colors.primaryDark },
            ]}
          >
          <FloatingBob amplitude={4} duration={2600}>
            <SpringPop initialPop>
              <View style={styles.checkRing}>
                <Ionicons
                  name="checkmark-circle"
                  size={54}
                  color="#FFFFFF"
                  accessible={false}
                />
              </View>
            </SpringPop>
          </FloatingBob>
          <View
            style={[styles.badge, { backgroundColor: colors.cyanLight }]}
          >
            <Text style={[styles.badgeText, { color: colors.onCyan }]}>
              {t('confirm.title')}
            </Text>
          </View>
          <Text style={styles.heroTitle}>{t('confirm.heroTitle')}</Text>
          <Text style={styles.heroSub}>
            {t('confirm.heroSub', { orderNumber: order.orderNumber })}
          </Text>
        </View>
        </RevealView>

        {/* Key Delivery Info */}
        <RevealView delay={100} distance={14} duration={320}>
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
          <View style={styles.metaRow}>
            <View
              style={[
                styles.metaIconBox,
                { backgroundColor: colors.cyanLight },
              ]}
            >
              <Ionicons name="time" size={18} color={colors.primaryDark} />
            </View>
            <View style={styles.metaTextWrap}>
              <Text
                style={[styles.metaLabel, { color: colors.textSecondary }]}
              >
                Estimated Arrival
              </Text>
              <Text style={[styles.metaVal, { color: colors.textPrimary }]}>
                {order.estimatedDelivery}
              </Text>
            </View>
          </View>

          <View
            style={[styles.divider, { backgroundColor: colors.border }]}
          />

          <View style={styles.metaRow}>
            <View
              style={[
                styles.metaIconBox,
                { backgroundColor: colors.primarySoft },
              ]}
            >
              <Ionicons
                name="cash-outline"
                size={18}
                color={colors.primaryDark}
              />
            </View>
            <View style={styles.metaTextWrap}>
              <Text
                style={[styles.metaLabel, { color: colors.textSecondary }]}
              >
                Cash on Delivery (Pay with cash or BenefitPay)
              </Text>
              <RiyalPrice
                amount={order.total}
                suffix=" due at doorstep"
                style={[styles.metaVal, { color: colors.primaryDark }]}
              />
            </View>
          </View>

          <View
            style={[styles.divider, { backgroundColor: colors.border }]}
          />

          <View style={styles.metaRow}>
            <View
              style={[
                styles.metaIconBox,
                { backgroundColor: colors.surfaceBlueTint },
              ]}
            >
              <Ionicons name="location" size={18} color={colors.primary} />
            </View>
            <View style={styles.metaTextWrap}>
              <Text
                style={[styles.metaLabel, { color: colors.textSecondary }]}
              >
                Delivery Address ({order.address.label})
              </Text>
              <Text style={[styles.metaVal, { color: colors.textPrimary }]}>
                {order.address.street}, {order.address.city}{' '}
                {order.address.postalCode}
              </Text>
            </View>
          </View>
        </View>

        {/* Ordered Items */}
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
            Ordered Items ({order.items.length})
          </Text>
          {order.items.map((item) => (
            <View
              key={`${item.productId}-${item.variationId}`}
              style={styles.itemRow}
            >
              <Text
                style={[styles.itemName, { color: colors.textPrimary }]}
                numberOfLines={1}
              >
                {item.quantity}× {item.productName} ({item.sizeLabel})
              </Text>
              <RiyalPrice
                amount={item.unitPrice * item.quantity}
                style={[styles.itemPrice, { color: colors.textPrimary }]}
              />
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          <AnoshButton
            label={t('confirm.trackBtn')}
            icon="navigate-outline"
            pill
            onPress={() =>
              navigation.replace('OrderTracking', { orderId: order.id })
            }
          />
          <AnoshButton
            label={t('confirm.continueBtn')}
            variant="soft"
            icon="home-outline"
            pill
            onPress={() =>
              navigation.navigate('MainTabs', { screen: 'HomeTab' })
            }
          />
        </View>
        </RevealView>
      </ScrollView>
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: {
    flexGrow: 1,
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  title: {
    fontFamily: FONTS.displayBold,
    fontSize: 20,
  },
  scroll: {
    padding: 16,
    paddingBottom: 36,
    gap: 16,
  },
  heroCard: {
    borderRadius: RADII.xl,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  checkRing: {
    width: 78,
    height: 78,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  badgeText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 11,
    letterSpacing: 0.7,
  },
  heroTitle: {
    fontFamily: FONTS.displayExtra,
    fontSize: 24,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  heroSub: {
    fontFamily: FONTS.body,
    fontSize: 14,
    lineHeight: 20,
    color: '#FFE4E6',
    textAlign: 'center',
  },
  boldWhite: {
    fontFamily: FONTS.bodyBold,
    color: '#FFFFFF',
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
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  metaIconBox: {
    width: 40,
    height: 40,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaTextWrap: {
    flex: 1,
    gap: 2,
  },
  metaLabel: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 12,
  },
  metaVal: {
    fontFamily: FONTS.bodyBold,
    fontSize: 14,
  },
  divider: {
    height: 1,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  itemName: {
    flex: 1,
    fontFamily: FONTS.bodyMedium,
    fontSize: 13.5,
  },
  itemPrice: {
    fontFamily: FONTS.bodyBold,
    fontSize: 13.5,
    fontVariant: ['tabular-nums'],
  },
  actions: {
    gap: 10,
  },
});
