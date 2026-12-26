import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { SafeScreen } from '../../components/SafeScreen';
import { AnoshButton } from '../../components/AnoshButton';
import { ConfirmModal } from '../../components/ConfirmModal';
import { GuestAuthCard } from '../../components/GuestAuthCard';
import { RevealView, triggerLayoutEase } from '../../components/Motion';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useApp } from '../../context/AppContext';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { useLanguage } from '../../i18n/LanguageContext';
import { useTheme } from '../../theme/ThemeContext';
import { FONTS, HIT_SLOP, RADII, SHADOWS } from '../../theme/tokens';
import { DeliveryAddress, RootStackParamList } from '../../types';
import {
  formatBahrainAddressInline,
  formatBahrainAddressLines,
} from '../../utils/orderLogic';

type Props = NativeStackScreenProps<RootStackParamList, 'ManageAddresses'>;

export const ManageAddressesScreen: React.FC<Props> = ({
  navigation,
  route,
}) => {
  const { colors } = useTheme();
  const { t, language } = useLanguage();
  const {
    currentUser,
    addresses,
    deleteAddress,
    setDefaultAddress,
  } = useApp();

  const selectForCheckout = route.params?.selectForCheckout ?? false;
  const [deleteTarget, setDeleteTarget] = useState<DeliveryAddress | null>(
    null,
  );
  const { refreshControl } = usePullToRefresh();

  return (
    <SafeScreen style={[styles.safe, { backgroundColor: colors.surface }]}>
      <ScreenHeader
        title="Delivery Addresses"
        subtitle={
          selectForCheckout
            ? 'Select a drop-off address for checkout'
            : 'Manage home, office & drop-off points'
        }
        onBack={() => navigation.goBack()}
        rightElement={
          currentUser ? (
            <Pressable
              onPress={() => navigation.navigate('AddressForm')}
              hitSlop={HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel="Add new delivery address"
              style={[styles.addTopBtn, { backgroundColor: colors.primary }]}
            >
              <Ionicons name="add" size={20} color="#FFFFFF" />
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
        {!currentUser ? (
          <GuestAuthCard
            icon="location-outline"
            title={t('guest.addressTitle')}
            message={t('guest.addressMsg')}
            redirectTo={{
              screen: 'ManageAddresses',
              params: { selectForCheckout },
            }}
            onContinueBrowsing={() => navigation.goBack()}
          />
        ) : addresses.length === 0 ? (
          <RevealView delay={35} distance={14} scaleFrom={0.98}>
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
                name="location-outline"
                size={34}
                color={colors.primary}
              />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
              No Saved Addresses
            </Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
              Add your home or office drop-off point for fast 25-minute chilled
              water and beverage delivery.
            </Text>
            <AnoshButton
              label="Add Delivery Address"
              icon="add-circle-outline"
              pill
              onPress={() => navigation.navigate('AddressForm')}
            />
          </View>
          </RevealView>
        ) : (
          <>
            {addresses.map((addr, idx) => {
              const tagTitle = addr.customLabel || addr.label;
              return (
                <RevealView
                  key={addr.id}
                  delay={Math.min(idx, 6) * 50}
                  distance={14}
                  scaleFrom={0.98}
                >
                  <View
                    style={[
                      styles.addrCard,
                      SHADOWS.card,
                      {
                        backgroundColor: colors.surface,
                        borderColor: addr.isDefault
                          ? colors.primary
                          : colors.border,
                        borderWidth: addr.isDefault ? 1.5 : 1,
                      },
                    ]}
                  >
                  <View style={styles.addrTopRow}>
                    <View style={styles.labelGroup}>
                      <View
                        style={[
                          styles.addrIconBox,
                          { backgroundColor: colors.surfaceBlueTint },
                        ]}
                      >
                        <Ionicons
                          name={
                            addr.label === 'Office'
                              ? 'business-outline'
                              : addr.label === 'Home'
                              ? 'home-outline'
                              : 'navigate-outline'
                          }
                          size={17}
                          color={colors.primaryDark}
                        />
                      </View>
                      <Text
                        style={[styles.addrLabel, { color: colors.textPrimary }]}
                      >
                        {tagTitle}
                      </Text>
                      {addr.isDefault ? (
                        <View
                          style={[
                            styles.defaultPill,
                            { backgroundColor: colors.primarySoft },
                          ]}
                        >
                          <Text
                            style={[
                              styles.defaultPillText,
                              { color: colors.primaryDark },
                            ]}
                          >
                            Default
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    <Pressable
                      onPress={() =>
                        navigation.navigate('AddressForm', {
                          addressId: addr.id,
                        })
                      }
                      hitSlop={HIT_SLOP}
                      accessibilityRole="button"
                      accessibilityLabel={`Edit ${tagTitle} address`}
                      style={[
                        styles.iconMiniBtn,
                        { backgroundColor: colors.surfaceBlueTint },
                      ]}
                    >
                      <Ionicons
                        name="create-outline"
                        size={18}
                        color={colors.primaryDark}
                      />
                    </Pressable>
                  </View>

                  <Text
                    style={[styles.recipient, { color: colors.textPrimary }]}
                  >
                    {addr.recipientName} • {addr.phone}
                  </Text>
                  <Text
                    style={[styles.streetText, { color: colors.textSecondary }]}
                  >
                    {formatBahrainAddressLines(addr, language).join('\n')}
                    {addr.landmark ? `\n${addr.landmark}` : ''}
                  </Text>

                  <View style={styles.cardActionsRow}>
                    {selectForCheckout ? (
                      <AnoshButton
                        label="Deliver Here"
                        icon="checkmark-circle-outline"
                        compact
                        fullWidth={false}
                        pill
                        onPress={() => {
                          setDefaultAddress(addr.id);
                          navigation.goBack();
                        }}
                      />
                    ) : !addr.isDefault ? (
                      <AnoshButton
                        label="Set Default"
                        variant="soft"
                        compact
                        fullWidth={false}
                        onPress={() => {
                          triggerLayoutEase();
                          setDefaultAddress(addr.id);
                        }}
                      />
                    ) : null}

                    <AnoshButton
                      label="Delete"
                      variant="softDanger"
                      icon="trash-outline"
                      compact
                      fullWidth={false}
                      onPress={() => setDeleteTarget(addr)}
                    />
                  </View>
                  </View>
                </RevealView>
              );
            })}

            <AnoshButton
              label="Add New Address"
              variant="soft"
              icon="add-circle-outline"
              pill
              onPress={() => navigation.navigate('AddressForm')}
            />
          </>
        )}
      </ScrollView>

      <ConfirmModal
        visible={Boolean(deleteTarget)}
        title="Delete Address?"
        message={`Remove ${deleteTarget?.customLabel || deleteTarget?.label || ''} (${formatBahrainAddressInline(deleteTarget, language)}) from your saved delivery addresses?`}
        confirmLabel="Delete Address"
        tone="red"
        icon="trash-outline"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteAddress(deleteTarget.id);
          }
          setDeleteTarget(null);
        }}
      />
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  addTopBtn: {
    width: 40,
    height: 40,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { padding: 16, paddingBottom: 36, gap: 13 },
  emptyCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 12,
    marginTop: 20,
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
  },
  addrCard: {
    borderRadius: RADII.lg,
    padding: 15,
    gap: 8,
  },
  addrTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  labelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addrIconBox: {
    width: 34,
    height: 34,
    borderRadius: RADII.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addrLabel: {
    fontFamily: FONTS.displayBold,
    fontSize: 15.5,
  },
  defaultPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  defaultPillText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 11,
  },
  iconMiniBtn: {
    width: 36,
    height: 36,
    borderRadius: RADII.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recipient: {
    fontFamily: FONTS.bodySemi,
    fontSize: 13.5,
  },
  streetText: {
    fontFamily: FONTS.body,
    fontSize: 13.5,
    lineHeight: 19,
  },
  cardActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 4,
  },
});
