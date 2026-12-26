import React, { useEffect, useMemo, useState } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeScreen } from '../../components/SafeScreen';
import { Ionicons } from '@expo/vector-icons';
import { AnoshButton } from '../../components/AnoshButton';
import { AnoshInput } from '../../components/AnoshInput';
import { GuestAuthCard } from '../../components/GuestAuthCard';
import { RevealView, triggerLayoutEase } from '../../components/Motion';
import { RiyalPrice } from '../../components/RiyalPrice';
import { useApp } from '../../context/AppContext';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { useLanguage } from '../../i18n/LanguageContext';
import { useTheme } from '../../theme/ThemeContext';
import { FONTS, HIT_SLOP, RADII, SHADOWS } from '../../theme/tokens';
import { DeliverySpeed, RootStackParamList } from '../../types';
import {
  calculateCartTotals,
  findVariation,
  formatBahrainAddressInline,
  formatBahrainAddressLines,
  validateMinimumOrder,
} from '../../utils/orderLogic';
import {
  formatCurrency,
  MIN_ORDER_AMOUNT,
  validateEmail,
  validatePhone,
  validateRequired,
} from '../../utils/validation';

type Props = NativeStackScreenProps<RootStackParamList, 'Checkout'>;

export const CheckoutScreen: React.FC<Props> = ({ navigation }) => {
  const { colors } = useTheme();
  const { t, getProductCopy, language } = useLanguage();
  const insets = useSafeAreaInsets();
  const {
    currentUser,
    addresses,
    defaultAddress,
    cart,
    isFirstOrderEligible,
    products,
    placeOrder,
  } = useApp();

  const [customerName, setCustomerName] = useState(
    currentUser?.fullName ?? '',
  );
  const [customerPhone, setCustomerPhone] = useState(currentUser?.phone ?? '');
  const [customerEmail, setCustomerEmail] = useState(currentUser?.email ?? '');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [deliverySpeed, setDeliverySpeed] = useState<DeliverySpeed>('standard');
  const [selectedAddressId, setSelectedAddressId] = useState<string>(
    defaultAddress?.id ?? '',
  );
  const [showAddressList, setShowAddressList] = useState(false);
  const [summaryExpanded, setSummaryExpanded] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const { refreshControl } = usePullToRefresh();

  useEffect(() => {
    if (!currentUser) return;
    setCustomerName((prev) => (prev.trim() ? prev : currentUser.fullName));
    setCustomerPhone((prev) => (prev.trim() ? prev : currentUser.phone));
    setCustomerEmail((prev) => (prev.trim() ? prev : currentUser.email));
  }, [currentUser]);

  useEffect(() => {
    if (!selectedAddressId && defaultAddress) {
      setSelectedAddressId(defaultAddress.id);
    } else if (
      selectedAddressId &&
      !addresses.some((a) => a.id === selectedAddressId)
    ) {
      setSelectedAddressId(defaultAddress?.id ?? addresses[0]?.id ?? '');
    }
  }, [addresses, defaultAddress, selectedAddressId]);

  const activeAddress =
    addresses.find((a) => a.id === selectedAddressId) ?? defaultAddress ?? null;
  const checkoutTotals = useMemo(
    () =>
      calculateCartTotals(
        cart,
        products,
        deliverySpeed,
        isFirstOrderEligible,
      ),
    [cart, products, deliverySpeed, isFirstOrderEligible],
  );
  const isBelowMinimum = checkoutTotals.subtotal < MIN_ORDER_AMOUNT;
  const remainingForMinimum = Math.max(
    0,
    Number((MIN_ORDER_AMOUNT - checkoutTotals.subtotal).toFixed(3)),
  );

  const [submitting, setSubmitting] = useState(false);

  const handlePlaceOrder = async () => {
    if (submitting) return;
    const minErr = validateMinimumOrder(checkoutTotals.subtotal);
    if (minErr) {
      setFormError(minErr);
      return;
    }
    const err =
      validateRequired(customerName, 'Customer name') ||
      validatePhone(customerPhone) ||
      validateEmail(customerEmail);
    if (err) {
      setFormError(err);
      return;
    }
    if (!selectedAddressId) {
      setFormError(
        'Please add or select a delivery address before placing your order.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await placeOrder({
        customerName,
        customerEmail,
        customerPhone,
        deliveryNotes,
        deliverySpeed,
        addressId: selectedAddressId,
      });

      if (!res.ok || !res.data) {
        setFormError(res.error ?? 'Could not place order.');
        return;
      }

      navigation.replace('OrderConfirmation', { orderId: res.data.id });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeScreen
      edges={['top']}
      style={[styles.safe, { backgroundColor: colors.surface }]}
    >
      {/* Stitch Checkout Top Bar */}
      <View
        style={[
          styles.topBar,
          SHADOWS.card,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <View style={styles.topLeft}>
          <Pressable
            onPress={() => navigation.goBack()}
            hitSlop={HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={({ pressed }) => [
              styles.backBtn,
              {
                backgroundColor: pressed
                  ? colors.surfaceMuted
                  : colors.surfaceBlueTint,
              },
            ]}
          >
            <Ionicons
              name="arrow-back"
              size={20}
              color={colors.textPrimary}
            />
          </Pressable>
          <Text style={[styles.topTitle, { color: colors.textPrimary }]}>
            {t('checkout.title')}
          </Text>
        </View>

        <View
          style={[styles.securePill, { backgroundColor: colors.primarySoft }]}
        >
          <Ionicons
            name="shield-checkmark"
            size={14}
            color={colors.primaryDark}
          />
          <Text style={[styles.secureText, { color: colors.onPrimaryFixed }]}>
            100% Secure
          </Text>
        </View>
      </View>

      {!currentUser ? (
        <ScrollView
          style={{ flex: 1, backgroundColor: colors.canvas }}
          contentContainerStyle={styles.emptyWrap}
          alwaysBounceVertical
          refreshControl={refreshControl}
        >
          <GuestAuthCard
            icon="bag-check-outline"
            title={t('guest.checkoutTitle')}
            message={t('guest.checkoutMsg')}
            redirectTo={{ screen: 'Checkout' }}
            onContinueBrowsing={() => navigation.goBack()}
          />
        </ScrollView>
      ) : cart.length === 0 ? (
        <ScrollView
          style={{ flex: 1, backgroundColor: colors.canvas }}
          contentContainerStyle={styles.emptyWrap}
          alwaysBounceVertical
          refreshControl={refreshControl}
        >
          <View
            style={[
              styles.card,
              SHADOWS.card,
              styles.emptyCard,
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
              <Ionicons name="cart-outline" size={34} color={colors.primary} />
            </View>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              {t('cart.emptyTitle')}
            </Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
              {t('cart.emptySub')}
            </Text>
            <AnoshButton
              label={t('cart.exploreProducts')}
              icon="water-outline"
              pill
              onPress={() =>
                navigation.navigate('MainTabs', { screen: 'CategoriesTab' })
              }
            />
          </View>
        </ScrollView>
      ) : (
        <KeyboardAvoidingView
          style={[styles.flex, { backgroundColor: colors.canvas }]}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={[
              styles.scroll,
              { paddingBottom: 112 + insets.bottom },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            alwaysBounceVertical
            refreshControl={refreshControl}
          >
            {isBelowMinimum ? (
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
                  color={colors.danger}
                />
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={[styles.errorText, { color: colors.danger }]}>
                    {t('cart.minOrderNotice', {
                      minimum: formatCurrency(MIN_ORDER_AMOUNT),
                      amount: formatCurrency(remainingForMinimum),
                    })}
                  </Text>
                  <AnoshButton
                    label={t('cart.addMoreItems')}
                    icon="add-circle-outline"
                    variant="outline"
                    compact
                    fullWidth={false}
                    onPress={() =>
                      navigation.navigate('MainTabs', {
                        screen: 'CategoriesTab',
                      })
                    }
                  />
                </View>
              </View>
            ) : null}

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
                  color={colors.danger}
                />
                <Text style={[styles.errorText, { color: colors.danger }]}>
                  {formError}
                </Text>
              </View>
            ) : null}

            {/* 1. Delivery Address Card */}
            <RevealView delay={20} distance={14}>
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
              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionTitleGroup}>
                  <View
                    style={[
                      styles.iconTile,
                      { backgroundColor: colors.primarySoft },
                    ]}
                  >
                    <Ionicons
                      name="location"
                      size={17}
                      color={colors.primaryDark}
                    />
                  </View>
                  <Text
                    style={[styles.sectionTitle, { color: colors.textPrimary }]}
                  >
                    {t('checkout.deliveryAddress')}
                  </Text>
                </View>

                <Pressable
                  onPress={() => {
                    if (addresses.length > 1) {
                      triggerLayoutEase();
                      setShowAddressList((prev) => !prev);
                    } else {
                      navigation.navigate('ManageAddresses', {
                        selectForCheckout: true,
                      });
                    }
                  }}
                  hitSlop={HIT_SLOP}
                  style={styles.changeBtn}
                >
                  <Text style={[styles.changeBtnText, { color: colors.primary }]}>
                    {showAddressList ? 'Done' : 'Change'}
                  </Text>
                </Pressable>
              </View>

              {activeAddress ? (
                <View
                  style={[
                    styles.addressBox,
                    { backgroundColor: colors.surfaceBlueTint },
                  ]}
                >
                  <View style={styles.addressTopRow}>
                    <Text
                      style={[
                        styles.addressRecipient,
                        { color: colors.textPrimary },
                      ]}
                    >
                      {activeAddress.recipientName}
                    </Text>
                    <View
                      style={[
                        styles.addressLabelPill,
                        { backgroundColor: colors.surface },
                      ]}
                    >
                      <Text
                        style={[
                          styles.addressLabelText,
                          { color: colors.primary },
                        ]}
                      >
                        {activeAddress.customLabel || activeAddress.label}
                      </Text>
                    </View>
                  </View>
                  <Text
                    style={[
                      styles.addressDetail,
                      { color: colors.textSecondary },
                    ]}
                  >
                    {activeAddress.phone}
                  </Text>
                  <Text
                    style={[
                      styles.addressDetail,
                      { color: colors.textSecondary },
                    ]}
                  >
                    {formatBahrainAddressLines(activeAddress, language).join(
                      '\n',
                    )}
                    {activeAddress.landmark
                      ? `\n${activeAddress.landmark}`
                      : ''}
                  </Text>
                </View>
              ) : (
                <AnoshButton
                  label={t('checkout.addAddressBtn')}
                  variant="soft"
                  icon="add-circle-outline"
                  onPress={() =>
                    navigation.navigate('ManageAddresses', {
                      selectForCheckout: true,
                    })
                  }
                />
              )}

              {showAddressList && addresses.length > 0 ? (
                <View style={styles.addressPickerList}>
                  {addresses.map((addr) => {
                    const isSelected = addr.id === selectedAddressId;
                    return (
                      <Pressable
                        key={addr.id}
                        onPress={() => {
                          setSelectedAddressId(addr.id);
                          setShowAddressList(false);
                          setFormError(null);
                        }}
                        style={[
                          styles.addressOptionRow,
                          {
                            backgroundColor: isSelected
                              ? colors.primarySoft
                              : colors.surface,
                            borderColor: isSelected
                              ? colors.primary
                              : colors.border,
                          },
                        ]}
                      >
                        <Ionicons
                          name={
                            isSelected ? 'checkmark-circle' : 'ellipse-outline'
                          }
                          size={19}
                          color={
                            isSelected ? colors.primary : colors.textTertiary
                          }
                        />
                        <View style={styles.addressOptionTextWrap}>
                          <Text
                            style={[
                              styles.addressOptionTitle,
                              { color: colors.textPrimary },
                            ]}
                          >
                            {addr.customLabel || addr.label} • {addr.recipientName}
                          </Text>
                          <Text
                            style={[
                              styles.addressOptionSub,
                              { color: colors.textSecondary },
                            ]}
                            numberOfLines={1}
                          >
                            {formatBahrainAddressInline(addr, language)}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                  <AnoshButton
                    label="Manage / Add New Address"
                    variant="ghost"
                    compact
                    icon="create-outline"
                    onPress={() =>
                      navigation.navigate('ManageAddresses', {
                        selectForCheckout: true,
                      })
                    }
                  />
                </View>
              ) : null}
              </View>

            {/* Customer Details */}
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
              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionTitleGroup}>
                  <View
                    style={[
                      styles.iconTile,
                      { backgroundColor: colors.primarySoft },
                    ]}
                  >
                    <Ionicons
                      name="person"
                      size={16}
                      color={colors.primaryDark}
                    />
                  </View>
                  <Text
                    style={[styles.sectionTitle, { color: colors.textPrimary }]}
                  >
                    {t('checkout.recipientInfo')}
                  </Text>
                </View>
              </View>

              <AnoshInput
                label={t('checkout.fullName')}
                value={customerName}
                onChangeText={(v) => {
                  setCustomerName(v);
                  setFormError(null);
                }}
                icon="person-outline"
              />
              <AnoshInput
                label={t('checkout.phone')}
                value={customerPhone}
                onChangeText={(v) => {
                  setCustomerPhone(v);
                  setFormError(null);
                }}
                keyboardType="phone-pad"
                icon="call-outline"
              />
              <AnoshInput
                label={t('checkout.email')}
                value={customerEmail}
                onChangeText={(v) => {
                  setCustomerEmail(v);
                  setFormError(null);
                }}
                keyboardType="email-address"
                autoCapitalize="none"
                icon="mail-outline"
              />
              <AnoshInput
                label={t('checkout.deliveryNotes')}
                value={deliveryNotes}
                onChangeText={setDeliveryNotes}
                placeholder={t('checkout.notesPlaceholder')}
                icon="chatbox-ellipses-outline"
              />
            </View>

            {/* 4. Delivery Speed Option */}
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
              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionTitleGroup}>
                  <View
                    style={[
                      styles.iconTile,
                      { backgroundColor: colors.primarySoft },
                    ]}
                  >
                    <Ionicons
                      name="flash-outline"
                      size={17}
                      color={colors.primaryDark}
                    />
                  </View>
                  <Text
                    style={[styles.sectionTitle, { color: colors.textPrimary }]}
                  >
                    {t('checkout.deliverySpeed')}
                  </Text>
                </View>
              </View>

              {(
                [
                  {
                    id: 'standard' as DeliverySpeed,
                    title: t('checkout.standardDeliveryTitle'),
                    sub: t('checkout.standardDeliverySub'),
                    price: t('checkout.standardDeliveryPrice'),
                    icon: 'time-outline' as const,
                    badge: null,
                  },
                  {
                    id: 'fast' as DeliverySpeed,
                    title: t('checkout.fastDeliveryTitle'),
                    sub: t('checkout.fastDeliverySub'),
                    price: t('checkout.fastDeliveryPrice'),
                    icon: 'flash' as const,
                    badge: t('checkout.fastDeliveryBadge'),
                  },
                ] as const
              ).map((option) => {
                const selected = deliverySpeed === option.id;
                return (
                  <Pressable
                    key={option.id}
                    onPress={() => {
                      triggerLayoutEase();
                      setDeliverySpeed(option.id);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    style={[
                      styles.speedOptionCard,
                      {
                        backgroundColor: selected
                          ? colors.primarySoft
                          : colors.surfaceBlueTint,
                        borderColor: selected ? colors.primary : colors.border,
                        borderWidth: selected ? 2 : 1,
                      },
                    ]}
                  >
                    <Ionicons
                      name={selected ? 'radio-button-on' : 'radio-button-off'}
                      size={20}
                      color={selected ? colors.primaryDark : colors.textTertiary}
                    />
                    <View style={styles.paymentTextWrap}>
                      <View style={styles.paymentTitleRow}>
                        <View style={styles.speedTitleGroup}>
                          <Text
                            style={[
                              styles.paymentTitle,
                              { color: colors.textPrimary },
                            ]}
                          >
                            {option.title}
                          </Text>
                          {option.badge ? (
                            <View
                              style={[
                                styles.speedBadge,
                                { backgroundColor: colors.primary },
                              ]}
                            >
                              <Ionicons name={option.icon} size={10} color="#FFFFFF" />
                              <Text style={styles.speedBadgeText}>
                                {option.badge}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        <Text
                          style={[
                            styles.speedPriceText,
                            {
                              color:
                                option.id === 'fast'
                                  ? colors.primaryDark
                                  : colors.success,
                            },
                          ]}
                        >
                          {option.price}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.paymentSub,
                          { color: colors.textSecondary },
                        ]}
                      >
                        {option.sub}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* 5. Payment Method (Cash on Delivery per requirements) */}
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
              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionTitleGroup}>
                  <View
                    style={[
                      styles.iconTile,
                      { backgroundColor: colors.primarySoft },
                    ]}
                  >
                    <Ionicons
                      name="cash-outline"
                      size={17}
                      color={colors.primaryDark}
                    />
                  </View>
                  <Text
                    style={[styles.sectionTitle, { color: colors.textPrimary }]}
                  >
                    {t('checkout.paymentMethod')}
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.paymentOptionSelected,
                  {
                    backgroundColor: colors.primarySoft,
                    borderColor: colors.primary,
                  },
                ]}
              >
                <Ionicons
                  name="checkmark-circle"
                  size={22}
                  color={colors.primaryDark}
                />
                <View style={styles.paymentTextWrap}>
                  <View style={styles.paymentTitleRow}>
                    <Text
                      style={[
                        styles.paymentTitle,
                        { color: colors.textPrimary },
                      ]}
                    >
                      {t('common.cod')}
                    </Text>
                    <Ionicons
                      name="car-outline"
                      size={18}
                      color={colors.primaryDark}
                    />
                  </View>
                  <Text
                    style={[styles.paymentSub, { color: colors.textSecondary }]}
                  >
                    {t('checkout.codDesc')}
                  </Text>
                </View>
              </View>
            </View>

            {/* 5. Collapsible Order Summary & Bill Breakdown */}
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
                <Pressable
                  onPress={() => {
                    triggerLayoutEase();
                    setSummaryExpanded((prev) => !prev);
                  }}
                accessibilityRole="button"
                accessibilityState={{ expanded: summaryExpanded }}
                style={styles.summaryHeaderBtn}
              >
                <View style={styles.sectionTitleGroup}>
                  <View
                    style={[
                      styles.iconTile,
                      { backgroundColor: colors.primarySoft },
                    ]}
                  >
                    <Ionicons
                      name="receipt-outline"
                      size={17}
                      color={colors.primaryDark}
                    />
                  </View>
                  <View>
                    <Text
                      style={[
                        styles.sectionTitle,
                        { color: colors.textPrimary },
                      ]}
                    >
                      Order Summary
                    </Text>
                    <Text
                      style={[
                        styles.summaryHeaderMeta,
                        { color: colors.textSecondary },
                      ]}
                    >
                      {checkoutTotals.itemCount} item
                      {checkoutTotals.itemCount === 1 ? '' : 's'} •{' '}
                      {formatCurrency(checkoutTotals.total)}
                    </Text>
                  </View>
                </View>
                <Ionicons
                  name={summaryExpanded ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color={colors.textSecondary}
                />
              </Pressable>

              {summaryExpanded ? (
                <View
                  style={[
                    styles.summaryExpandedWrap,
                    { borderTopColor: colors.border },
                  ]}
                >
                  {cart.map((item) => {
                    const product = products.find(
                      (p) => p.id === item.productId,
                    );
                    if (!product) {
                      return null;
                    }
                    const variation = findVariation(product, item.variationId);

                    return (
                      <View key={item.id} style={styles.summaryItemRow}>
                        <View
                          style={[
                            styles.summaryItemIconBox,
                            { backgroundColor: colors.surfaceBlueTint },
                          ]}
                        >
                          <Ionicons
                            name={
                              product.category.includes('water')
                                ? 'water'
                                : 'sparkles'
                            }
                            size={18}
                            color={
                              product.category.includes('water')
                                ? colors.primary
                                : colors.skyBlue
                            }
                          />
                        </View>
                        <View style={styles.summaryItemInfo}>
                          <Text
                            style={[
                              styles.summaryItemTitle,
                              { color: colors.textPrimary },
                            ]}
                            numberOfLines={1}
                          >
                            {getProductCopy(product).name}
                          </Text>
                          <Text
                            style={[
                              styles.summaryItemSub,
                              { color: colors.textSecondary },
                            ]}
                          >
                            {variation.sizeLabel} • Qty: {item.quantity}
                          </Text>
                        </View>
                        <RiyalPrice
                          amount={variation.price * item.quantity}
                          style={[
                            styles.summaryItemPrice,
                            { color: colors.textPrimary },
                          ]}
                        />
                      </View>
                    );
                  })}

                  <View
                    style={[
                      styles.billDivider,
                      { backgroundColor: colors.border },
                    ]}
                  />

                  <View style={styles.billRow}>
                    <Text
                      style={[
                        styles.billLabel,
                        { color: colors.textSecondary },
                      ]}
                    >
                      Item Total
                    </Text>
                    <RiyalPrice
                      amount={checkoutTotals.subtotal}
                      style={[styles.billVal, { color: colors.textPrimary }]}
                    />
                  </View>

                  <View style={styles.billRow}>
                    <Text
                      style={[
                        styles.billLabel,
                        { color: colors.textSecondary },
                      ]}
                    >
                      Delivery Fee
                      {deliverySpeed === 'fast' ? ' (Fast 4 hours)' : ' (Within 12h)'}
                    </Text>
                    {checkoutTotals.deliveryFee === 0 ? (
                      <Text
                        style={[styles.billVal, { color: colors.primary }]}
                      >
                        FREE
                      </Text>
                    ) : (
                      <RiyalPrice
                        amount={checkoutTotals.deliveryFee}
                        style={[styles.billVal, { color: colors.textPrimary }]}
                      />
                    )}
                  </View>

                  <View style={styles.billRow}>
                    <Text
                      style={[
                        styles.billLabel,
                        { color: colors.textSecondary },
                      ]}
                    >
                      Chilled Handling
                    </Text>
                    <RiyalPrice
                      amount={0}
                      style={[styles.billVal, { color: colors.textPrimary }]}
                    />
                  </View>

                  {checkoutTotals.firstOrderDiscount > 0 ? (
                    <View style={styles.billRow}>
                      <Text
                        style={[
                          styles.billLabel,
                          { color: colors.success, fontWeight: '700' },
                        ]}
                      >
                        {t('cart.firstOrderDiscount')}
                      </Text>
                      <RiyalPrice
                        amount={checkoutTotals.firstOrderDiscount}
                        prefix="-"
                        style={[styles.billVal, { color: colors.success }]}
                      />
                    </View>
                  ) : null}

                  <View
                    style={[
                      styles.billDivider,
                      { backgroundColor: colors.border },
                    ]}
                  />

                  <View style={styles.billRow}>
                    <Text
                      style={[
                        styles.totalPayLabel,
                        { color: colors.textPrimary },
                      ]}
                    >
                      {t('cart.total')}
                    </Text>
                    <RiyalPrice
                      amount={checkoutTotals.total}
                      style={[
                        styles.totalPayVal,
                        { color: colors.primaryDark },
                      ]}
                    />
                  </View>
                </View>
              ) : null}
            </View>
            </RevealView>
          </ScrollView>

          {/* Sticky Footer Bar */}
          <RevealView delay={100} distance={18} duration={280}>
            <View
              style={[
                styles.stickyFooter,
                SHADOWS.elevated,
                {
                  backgroundColor: colors.surface,
                  borderTopColor: colors.border,
                  paddingBottom: Math.max(insets.bottom, 12),
                },
              ]}
            >
            <View>
              <Text
                style={[styles.footerLabel, { color: colors.textSecondary }]}
              >
                {t('cart.total')}
              </Text>
              <RiyalPrice
                amount={checkoutTotals.total}
                style={[styles.footerTotal, { color: colors.textPrimary }]}
              />
            </View>

            <AnoshButton
              label={t('checkout.placeOrder')}
              loading={submitting}
              loadingLabel={t('checkout.placingOrder')}
              iconRight="arrow-forward"
              pill
              disabled={isBelowMinimum}
              fullWidth={false}
              onPress={handlePlaceOrder}
              style={styles.placeOrderBtn}
            />
          </View>
          </RevealView>
        </KeyboardAvoidingView>
      )}
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 20,
    letterSpacing: -0.3,
  },
  securePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  secureText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 11.5,
  },
  emptyWrap: {
    flexGrow: 1,
    padding: 20,
    justifyContent: 'center',
  },
  emptyCard: {
    alignItems: 'center',
    padding: 26,
    gap: 12,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptySub: {
    fontFamily: FONTS.body,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  scroll: {
    padding: 16,
    gap: 16,
  },
  errorBanner: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  errorText: {
    flex: 1,
    fontFamily: FONTS.bodySemi,
    fontSize: 13,
  },
  card: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconTile: {
    width: 34,
    height: 34,
    borderRadius: RADII.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 16.5,
  },
  changeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  changeBtnText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 13.5,
  },
  addressBox: {
    borderRadius: RADII.md,
    padding: 14,
    gap: 4,
  },
  addressTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  addressRecipient: {
    fontFamily: FONTS.displayBold,
    fontSize: 14.5,
  },
  addressLabelPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  addressLabelText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 11.5,
  },
  addressDetail: {
    fontFamily: FONTS.body,
    fontSize: 13.5,
    lineHeight: 19,
  },
  addressPickerList: {
    gap: 8,
    marginTop: 4,
  },
  addressOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  addressOptionTextWrap: {
    flex: 1,
    gap: 2,
  },
  addressOptionTitle: {
    fontFamily: FONTS.bodySemi,
    fontSize: 13,
  },
  addressOptionSub: {
    fontFamily: FONTS.body,
    fontSize: 12,
  },
  paymentOptionSelected: {
    borderRadius: RADII.md,
    borderWidth: 2,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  speedOptionCard: {
    borderRadius: RADII.md,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  speedTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexShrink: 1,
  },
  speedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADII.pill,
  },
  speedBadgeText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 10,
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  speedPriceText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 13.5,
    fontVariant: ['tabular-nums'],
  },
  paymentTextWrap: {
    flex: 1,
    gap: 3,
  },
  paymentTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  paymentTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 14.5,
  },
  paymentSub: {
    fontFamily: FONTS.body,
    fontSize: 12.5,
    lineHeight: 18,
  },
  summaryHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  summaryHeaderMeta: {
    fontFamily: FONTS.body,
    fontSize: 12.5,
    fontVariant: ['tabular-nums'],
  },
  summaryExpandedWrap: {
    borderTopWidth: 1,
    paddingTop: 12,
    gap: 11,
  },
  summaryItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  summaryItemIconBox: {
    width: 40,
    height: 40,
    borderRadius: RADII.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryItemInfo: {
    flex: 1,
    gap: 2,
  },
  summaryItemTitle: {
    fontFamily: FONTS.bodySemi,
    fontSize: 13.5,
  },
  summaryItemSub: {
    fontFamily: FONTS.body,
    fontSize: 12,
  },
  summaryItemPrice: {
    fontFamily: FONTS.bodyBold,
    fontSize: 13.5,
    fontVariant: ['tabular-nums'],
  },
  billDivider: {
    height: 1,
    marginVertical: 2,
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  billLabel: {
    fontFamily: FONTS.body,
    fontSize: 13.5,
  },
  billVal: {
    fontFamily: FONTS.bodySemi,
    fontSize: 13.5,
    fontVariant: ['tabular-nums'],
  },
  totalPayLabel: {
    fontFamily: FONTS.displayBold,
    fontSize: 15.5,
  },
  totalPayVal: {
    fontFamily: FONTS.displayExtra,
    fontSize: 18,
    fontVariant: ['tabular-nums'],
  },
  stickyFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  footerLabel: {
    fontFamily: FONTS.body,
    fontSize: 12,
  },
  footerTotal: {
    fontFamily: FONTS.displayExtra,
    fontSize: 21,
    fontVariant: ['tabular-nums'],
  },
  placeOrderBtn: {
    paddingHorizontal: 26,
    minWidth: 162,
  },
});
