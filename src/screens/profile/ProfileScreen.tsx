import React, { useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeScreen } from '../../components/SafeScreen';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { AnoshButton } from '../../components/AnoshButton';
import { AnoshLogo } from '../../components/AnoshLogo';
import { ConfirmModal } from '../../components/ConfirmModal';
import { DeleteAccountModal } from '../../components/DeleteAccountModal';
import { GuestAuthCard } from '../../components/GuestAuthCard';
import { LanguageSwitch } from '../../components/LanguageSwitch';
import { getGlassTabClearance } from '../../components/LiquidGlassTabBar';
import {
  FocusReveal,
  LivePulseDot,
  RevealView,
  triggerLayoutEase,
} from '../../components/Motion';
import { useApp } from '../../context/AppContext';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { useLanguage } from '../../i18n/LanguageContext';
import { useAuthPrompt } from '../../navigation/AuthPromptContext';
import { useTheme } from '../../theme/ThemeContext';
import { FONTS, HIT_SLOP, RADII, SHADOWS } from '../../theme/tokens';
import {
  DeliveryAddress,
  MainTabParamList,
  RootStackParamList,
} from '../../types';
import { IMAGE_REGISTRY } from '../../utils/imageRegistry';
import {
  formatStoreTelUrl,
  formatStoreWhatsAppDigits,
} from '../../utils/validation';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'ProfileTab'>,
  NativeStackScreenProps<RootStackParamList>
>;

export const ProfileScreen: React.FC<Props> = ({ navigation }) => {
  const { colors, isDark, toggleThemeMode } = useTheme();
  const { t } = useLanguage();
  const { requireAuth } = useAuthPrompt();
  const insets = useSafeAreaInsets();
  const {
    currentUser,
    storeContact,
    addresses,
    wishlist,
    unreadNotificationCount,
    updateProfile,
    deleteAddress,
    setDefaultAddress,
    logout,
    openPrivacyPolicy,
  } = useApp();

  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [deleteAccountModalOpen, setDeleteAccountModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeliveryAddress | null>(null);
  const [expandedAddressId, setExpandedAddressId] = useState<string | null>(
    null,
  );
  const { refreshControl } = usePullToRefresh();

  const selectedAddress =
    addresses.find((a) => a.id === expandedAddressId) ?? null;

  return (
    <SafeScreen
      edges={['top']}
      style={[styles.safe, { backgroundColor: colors.surface }]}
    >
      {/* Stitch Top Bar */}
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
        <AnoshLogo size="sm" hideIcon />
        <View style={styles.topActions}>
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
            accessibilityLabel="Wishlist"
            style={styles.topIconBtn}
          >
            <Ionicons
              name={wishlist.length > 0 ? 'heart' : 'heart-outline'}
              size={22}
              color={wishlist.length > 0 ? colors.danger : colors.primaryDark}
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
            accessibilityLabel="Order notifications"
            style={styles.topIconBtn}
          >
            <Ionicons
              name="notifications-outline"
              size={22}
              color={colors.primaryDark}
            />
            {unreadNotificationCount > 0 ? (
              <View style={{ position: 'absolute', top: 6, right: 6 }}>
                <LivePulseDot color={colors.cyanSoft} size={7} />
              </View>
            ) : null}
          </Pressable>
        </View>
      </View>

      <FocusReveal style={{ flex: 1, backgroundColor: colors.canvas }}>
        <ScrollView
          style={{ flex: 1, backgroundColor: colors.canvas }}
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: getGlassTabClearance(insets.bottom) },
          ]}
          showsVerticalScrollIndicator={false}
          alwaysBounceVertical
          refreshControl={refreshControl}
        >
        {!currentUser ? (
          <GuestAuthCard
            icon="person-circle-outline"
            title={t('guest.profileTitle')}
            message={t('guest.profileMsg')}
          />
        ) : (
        <>
          {/* User Profile Header Card (Stitch 08_profile_addresses) */}
          <RevealView delay={0} distance={12} duration={280}>
            <View
              style={[
                styles.profileCard,
                SHADOWS.card,
                { backgroundColor: colors.surface },
              ]}
            >
          <View style={styles.profileRow}>
            <View style={styles.avatarWrap}>
              <Image
                source={IMAGE_REGISTRY['profile-avatar']}
                style={styles.avatarImg}
                contentFit="cover"
              />
              <View
                style={[
                  styles.verifiedBadge,
                  {
                    backgroundColor: colors.primary,
                    borderColor: colors.surface,
                  },
                ]}
              >
                <Ionicons name="checkmark" size={12} color="#FFFFFF" />
              </View>
            </View>
            <View style={styles.userInfo}>
              <Text style={[styles.userName, { color: colors.textPrimary }]}>
                {currentUser.fullName}
              </Text>
              <Text
                style={[styles.userEmail, { color: colors.textSecondary }]}
                numberOfLines={1}
              >
                {currentUser.email}
              </Text>
              <Text style={[styles.userPhone, { color: colors.primaryDark }]}>
                {currentUser.phone}
              </Text>
            </View>
          </View>

          <AnoshButton
            label={t('profile.editProfile')}
            icon="create-outline"
            variant="soft"
            pill
            compact
            onPress={() => navigation.navigate('EditProfile')}
          />
            </View>
          </RevealView>

        {currentUser.mustChangePassword ? (
          <View
            style={[
              styles.profileCard,
              SHADOWS.card,
              {
                backgroundColor: colors.dangerSoft,
                borderWidth: 1,
                borderColor: colors.dangerBorder,
                gap: 10,
              },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="key-outline" size={20} color={colors.danger} />
              <Text
                style={{
                  fontFamily: FONTS.displayBold,
                  fontSize: 15,
                  color: colors.danger,
                  flex: 1,
                }}
              >
                {t('profile.tempPasswordTitle')}
              </Text>
            </View>
            <Text
              style={{
                fontFamily: FONTS.body,
                fontSize: 13,
                color: colors.textPrimary,
                lineHeight: 18,
              }}
            >
              {t('profile.tempPasswordSub')}
            </Text>
            <AnoshButton
              label={t('profile.updatePasswordCta')}
              icon="lock-closed-outline"
              compact
              onPress={() =>
                navigation.navigate('EditProfile', { focusPassword: true })
              }
            />
          </View>
        ) : null}

        {/* Saved Delivery Addresses Section */}
        <View style={styles.addressHeader}>
          <View style={styles.addressHeaderLeft}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              {t('profile.savedAddresses')}
            </Text>
            <Text style={[styles.sectionSub, { color: colors.textSecondary }]}>
              {t('profile.addrHint')}
            </Text>
          </View>
          <AnoshButton
            label={t('profile.addAddressBtn')}
            compact
            pill
            fullWidth={false}
            onPress={() => navigation.navigate('AddressForm')}
          />
        </View>

        {addresses.length === 0 ? (
          <View
            style={[
              styles.emptyAddrCard,
              SHADOWS.card,
              { backgroundColor: colors.surface },
            ]}
          >
            <Text style={[styles.emptyAddrText, { color: colors.textSecondary }]}>
              {t('profile.emptyAddr')}
            </Text>
            <AnoshButton
              label={t('checkout.addAddressBtn')}
              compact
              onPress={() => navigation.navigate('AddressForm')}
            />
          </View>
        ) : (
          <View style={styles.addrList}>
            <View style={styles.addrTagRow}>
              {addresses.map((addr) => {
                const isSelected = expandedAddressId === addr.id;
                const iconName =
                  addr.label === 'Home'
                    ? 'home-outline'
                    : addr.label === 'Office'
                    ? 'business-outline'
                    : 'location-outline';
                return (
                  <Pressable
                    key={addr.id}
                    onPress={() => {
                      triggerLayoutEase();
                      setExpandedAddressId((prev) =>
                        prev === addr.id ? null : addr.id,
                      );
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: isSelected }}
                    accessibilityLabel={`${addr.customLabel || addr.label} address tag${addr.isDefault ? ', default' : ''}`}
                    style={({ pressed }) => [
                      styles.addrTagChip,
                      SHADOWS.card,
                      {
                        backgroundColor: isSelected
                          ? colors.primary
                          : colors.surface,
                        borderColor: isSelected
                          ? colors.primary
                          : colors.borderStrong,
                        opacity: pressed ? 0.9 : 1,
                      },
                    ]}
                  >
                    <Ionicons
                      name={iconName}
                      size={16}
                      color={isSelected ? '#FFFFFF' : colors.primaryDark}
                    />
                    <Text
                      style={[
                        styles.addrTagText,
                        { color: isSelected ? '#FFFFFF' : colors.textPrimary },
                      ]}
                    >
                      {addr.customLabel || addr.label}
                    </Text>
                    {addr.isDefault ? (
                      <View
                        style={[
                          styles.addrTagDefaultDot,
                          {
                            backgroundColor: isSelected
                              ? colors.cyanSoft
                              : colors.primary,
                          },
                        ]}
                      />
                    ) : null}
                    <Ionicons
                      name={isSelected ? 'chevron-up' : 'chevron-down'}
                      size={14}
                      color={isSelected ? '#FFFFFF' : colors.textSecondary}
                    />
                  </Pressable>
                );
              })}
            </View>

            {selectedAddress ? (
              <View
                style={[
                  styles.addrCard,
                  SHADOWS.card,
                  { backgroundColor: colors.surface },
                ]}
              >
                <View style={styles.addrTopRow}>
                  <View style={styles.addrTitleCluster}>
                    <View
                      style={[
                        styles.addrIconBox,
                        { backgroundColor: colors.surfaceBlueTint },
                      ]}
                    >
                      <Ionicons
                        name={
                          selectedAddress.label === 'Home'
                            ? 'home-outline'
                            : selectedAddress.label === 'Office'
                            ? 'business-outline'
                            : 'location-outline'
                        }
                        size={20}
                        color={colors.primaryDark}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.labelRow}>
                        <Text
                          style={[
                            styles.addrLabel,
                            { color: colors.textPrimary },
                          ]}
                        >
                          {selectedAddress.customLabel || selectedAddress.label}
                        </Text>
                        {selectedAddress.isDefault ? (
                          <View
                            style={[
                              styles.defaultBadge,
                              { backgroundColor: colors.cyanLight },
                            ]}
                          >
                            <Text
                              style={[
                                styles.defaultBadgeText,
                                { color: colors.onCyan },
                              ]}
                            >
                              {t('common.default')}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text
                        style={[
                          styles.addrRecipient,
                          { color: colors.textSecondary },
                        ]}
                      >
                        {selectedAddress.recipientName} •{' '}
                        {selectedAddress.phone}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.addrActions}>
                    <Pressable
                      onPress={() =>
                        navigation.navigate('AddressForm', {
                          addressId: selectedAddress.id,
                        })
                      }
                      hitSlop={HIT_SLOP}
                      accessibilityRole="button"
                      accessibilityLabel={`Edit ${selectedAddress.label} address`}
                      style={styles.addrActionIcon}
                    >
                      <Ionicons
                        name="create-outline"
                        size={19}
                        color={colors.textSecondary}
                      />
                    </Pressable>
                    <Pressable
                      onPress={() => setDeleteTarget(selectedAddress)}
                      hitSlop={HIT_SLOP}
                      accessibilityRole="button"
                      accessibilityLabel={`Delete ${selectedAddress.label} address`}
                      style={styles.addrActionIcon}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={19}
                        color={colors.textSecondary}
                      />
                    </Pressable>
                  </View>
                </View>

                <Text style={[styles.addrStreet, { color: colors.textPrimary }]}>
                  {selectedAddress.street}
                </Text>
                <Text
                  style={[styles.addrCity, { color: colors.textSecondary }]}
                >
                  {selectedAddress.city}, {selectedAddress.postalCode}
                </Text>
                {selectedAddress.landmark ? (
                  <Text
                    style={[styles.addrNote, { color: colors.textSecondary }]}
                  >
                    {t('profile.notePrefix', { note: selectedAddress.landmark })}
                  </Text>
                ) : null}

                {!selectedAddress.isDefault ? (
                  <Pressable
                    onPress={() => {
                      triggerLayoutEase();
                      setDefaultAddress(selectedAddress.id);
                    }}
                    style={[
                      styles.setDefaultLink,
                      { borderTopColor: colors.border },
                    ]}
                  >
                    <Text
                      style={[
                        styles.setDefaultText,
                        { color: colors.primaryDark },
                      ]}
                    >
                      {t('profile.setDefault')}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>
        )}
        </>
        )}

        {/* Account Settings List */}
        <Text
          style={[
            styles.sectionTitle,
            { color: colors.textPrimary, marginTop: 10, marginBottom: 10 },
          ]}
        >
          {t('profile.accountSettings')}
        </Text>
        <View
          style={[
            styles.settingsCard,
            SHADOWS.card,
            { backgroundColor: colors.surface },
          ]}
        >
          <View
            style={[styles.settingRow, { borderBottomColor: colors.surfaceBlueTint }]}
          >
            <View
              style={[
                styles.settingIconBox,
                { backgroundColor: colors.surfaceBlueTint },
              ]}
            >
              <Ionicons
                name="globe-outline"
                size={20}
                color={colors.primaryDark}
              />
            </View>
            <View style={styles.settingBody}>
              <Text style={[styles.settingTitle, { color: colors.textPrimary }]}>
                {t('profile.language')}
              </Text>
              <Text
                style={[styles.settingSub, { color: colors.textSecondary }]}
              >
                {t('profile.languageSub')}
              </Text>
            </View>
            <LanguageSwitch variant="segmented" />
          </View>

          {currentUser ? (
          <View
            style={[styles.settingRow, { borderBottomColor: colors.surfaceBlueTint }]}
          >
            <View
              style={[
                styles.settingIconBox,
                { backgroundColor: colors.surfaceBlueTint },
              ]}
            >
              <Ionicons
                name="notifications-outline"
                size={20}
                color={colors.primaryDark}
              />
            </View>
            <View style={styles.settingBody}>
              <Text style={[styles.settingTitle, { color: colors.textPrimary }]}>
                {t('profile.notifications')}
              </Text>
              <Text
                style={[styles.settingSub, { color: colors.textSecondary }]}
              >
                {t('profile.notificationsSub')}
              </Text>
            </View>
            <Switch
              value={currentUser.notificationsEnabled}
              onValueChange={(val) => {
                updateProfile({
                  fullName: currentUser.fullName,
                  email: currentUser.email,
                  phone: currentUser.phone,
                  notificationsEnabled: val,
                });
              }}
              trackColor={{ false: colors.borderStrong, true: colors.primary }}
              thumbColor="#FFFFFF"
              accessibilityLabel={t('profile.notifications')}
            />
          </View>
          ) : null}

          {!currentUser ? (
          <Pressable
            onPress={() =>
              requireAuth(() => navigation.navigate('ManageAddresses'), {
                title: t('guest.addressTitle'),
                message: t('guest.addressMsg'),
                icon: 'location-outline',
                redirectTo: { screen: 'ManageAddresses' },
              })
            }
            style={[styles.settingRow, { borderBottomColor: colors.surfaceBlueTint }]}
          >
            <View
              style={[
                styles.settingIconBox,
                { backgroundColor: colors.surfaceBlueTint },
              ]}
            >
              <Ionicons
                name="location-outline"
                size={20}
                color={colors.primaryDark}
              />
            </View>
            <View style={styles.settingBody}>
              <Text style={[styles.settingTitle, { color: colors.textPrimary }]}>
                {t('profile.savedAddresses')}
              </Text>
              <Text
                style={[styles.settingSub, { color: colors.textSecondary }]}
              >
                {t('guest.addressTitle')}
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.textSecondary}
            />
          </Pressable>
          ) : null}

          <Pressable
            onPress={() =>
              requireAuth(() => navigation.navigate('Wishlist'), {
                title: t('guest.wishlistTitle'),
                message: t('guest.wishlistMsg'),
                icon: 'heart-outline',
                redirectTo: { screen: 'Wishlist' },
              })
            }
            style={[styles.settingRow, { borderBottomColor: colors.surfaceBlueTint }]}
          >
            <View
              style={[
                styles.settingIconBox,
                { backgroundColor: colors.surfaceBlueTint },
              ]}
            >
              <Ionicons
                name="heart-outline"
                size={20}
                color={colors.primaryDark}
              />
            </View>
            <View style={styles.settingBody}>
              <Text style={[styles.settingTitle, { color: colors.textPrimary }]}>
                {t('profile.wishlist')}
              </Text>
              <Text
                style={[styles.settingSub, { color: colors.textSecondary }]}
              >
                {currentUser
                  ? wishlist.length === 1
                    ? t('wishlist.savedCount_one')
                    : t('wishlist.savedCount_many', { count: wishlist.length })
                  : t('guest.wishlistTitle')}
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.textSecondary}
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
            style={[styles.settingRow, { borderBottomColor: colors.surfaceBlueTint }]}
          >
            <View
              style={[
                styles.settingIconBox,
                { backgroundColor: colors.surfaceBlueTint },
              ]}
            >
              <Ionicons
                name="chatbox-ellipses-outline"
                size={20}
                color={colors.primaryDark}
              />
            </View>
            <View style={styles.settingBody}>
              <Text style={[styles.settingTitle, { color: colors.textPrimary }]}>
                {t('profile.inbox')}
              </Text>
              <Text
                style={[styles.settingSub, { color: colors.textSecondary }]}
              >
                {currentUser && unreadNotificationCount > 0
                  ? unreadNotificationCount === 1
                    ? t('notifications.unread_one')
                    : t('notifications.unread_many', {
                        count: unreadNotificationCount,
                      })
                  : t('profile.inboxEmptySub')}
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.textSecondary}
            />
          </Pressable>

          {currentUser ? (
          <Pressable
            onPress={() => navigation.navigate('EditProfile')}
            style={[styles.settingRow, { borderBottomColor: colors.surfaceBlueTint }]}
          >
            <View
              style={[
                styles.settingIconBox,
                { backgroundColor: colors.surfaceBlueTint },
              ]}
            >
              <Ionicons
                name="lock-closed-outline"
                size={20}
                color={colors.primaryDark}
              />
            </View>
            <View style={styles.settingBody}>
              <Text style={[styles.settingTitle, { color: colors.textPrimary }]}>
                {t('profile.security')}
              </Text>
              <Text
                style={[styles.settingSub, { color: colors.textSecondary }]}
              >
                {t('profile.securitySub')}
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.textSecondary}
            />
          </Pressable>
          ) : null}

          <View style={[styles.settingRow, { borderBottomColor: colors.surfaceBlueTint }]}>
            <View
              style={[
                styles.settingIconBox,
                { backgroundColor: colors.surfaceBlueTint },
              ]}
            >
              <Ionicons
                name={isDark ? 'moon' : 'sunny-outline'}
                size={20}
                color={colors.primaryDark}
              />
            </View>
            <View style={styles.settingBody}>
              <Text style={[styles.settingTitle, { color: colors.textPrimary }]}>
                {t('profile.darkMode')}
              </Text>
              <Text
                style={[styles.settingSub, { color: colors.textSecondary }]}
              >
                {t('profile.darkModeSub')}
              </Text>
            </View>
            <Switch
              value={isDark}
              onValueChange={toggleThemeMode}
              trackColor={{ false: colors.borderStrong, true: colors.primary }}
              thumbColor="#FFFFFF"
              accessibilityLabel={t('profile.darkMode')}
            />
          </View>

          <Pressable
            onPress={() => {
              void openPrivacyPolicy();
            }}
            style={[
              styles.settingRow,
              currentUser
                ? { borderBottomColor: colors.surfaceBlueTint }
                : { borderBottomWidth: 0 },
            ]}
          >
            <View
              style={[
                styles.settingIconBox,
                { backgroundColor: colors.surfaceBlueTint },
              ]}
            >
              <Ionicons
                name="shield-checkmark-outline"
                size={20}
                color={colors.primaryDark}
              />
            </View>
            <View style={styles.settingBody}>
              <Text style={[styles.settingTitle, { color: colors.textPrimary }]}>
                {t('profile.privacyPolicy')}
              </Text>
              <Text
                style={[styles.settingSub, { color: colors.textSecondary }]}
              >
                {t('profile.privacyPolicySub')}
              </Text>
            </View>
            <Ionicons
              name="open-outline"
              size={18}
              color={colors.textSecondary}
            />
          </Pressable>

          {currentUser ? (
          <Pressable
            onPress={() => setDeleteAccountModalOpen(true)}
            style={[styles.settingRow, { borderBottomWidth: 0 }]}
          >
            <View
              style={[
                styles.settingIconBox,
                { backgroundColor: colors.dangerSoft },
              ]}
            >
              <Ionicons
                name="trash-outline"
                size={20}
                color={colors.danger}
              />
            </View>
            <View style={styles.settingBody}>
              <Text style={[styles.settingTitle, { color: colors.danger }]}>
                {t('profile.deleteAccount')}
              </Text>
              <Text
                style={[styles.settingSub, { color: colors.textSecondary }]}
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
          ) : null}
        </View>

        {/* Anosh Trading Store & Contact Details */}
        <Text
          style={[
            styles.sectionTitle,
            { color: colors.textPrimary, marginTop: 2, marginBottom: 10 },
          ]}
        >
          {t('profile.storeInfoTitle')}
        </Text>
        <View
          style={[
            styles.storeCard,
            SHADOWS.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.storeHeaderRow}>
            <View
              style={[
                styles.storeIconBox,
                { backgroundColor: colors.primarySoft },
              ]}
            >
              <Ionicons
                name="storefront-outline"
                size={21}
                color={colors.primaryDark}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.storeName, { color: colors.textPrimary }]}>
                {t('profile.storeName')}
              </Text>
              <Text
                style={[styles.storeCountry, { color: colors.textSecondary }]}
              >
                {t('profile.storeCountry')}
              </Text>
            </View>
          </View>

          <Text style={[styles.storeAboutText, { color: colors.textSecondary }]}>
            {t('profile.storeAbout')}
          </Text>

          <View
            style={[
              styles.storeDetailsBox,
              {
                backgroundColor: colors.surfaceBlueTint,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.storeDetailRow}>
              <Ionicons
                name="location-outline"
                size={17}
                color={colors.primaryDark}
                style={{ marginTop: 1 }}
              />
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  style={[styles.storeDetailText, { color: colors.textPrimary }]}
                >
                  {t('profile.storeAddrLine1')}
                </Text>
                <Text
                  style={[styles.storeDetailSub, { color: colors.textSecondary }]}
                >
                  {t('profile.storeAddrLine2')}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.storeDetailDivider,
                { backgroundColor: colors.border },
              ]}
            />

            <View style={styles.storeDetailRow}>
              <Ionicons
                name="call-outline"
                size={17}
                color={colors.primaryDark}
                style={{ marginTop: 1 }}
              />
              <Text
                style={[styles.storeDetailText, { color: colors.textPrimary }]}
              >
                {storeContact.callNumber === storeContact.whatsappNumber
                  ? t('profile.storePhoneLabel', {
                      phone: storeContact.callNumber,
                    })
                  : t('profile.storeCallAndWhatsappLabel', {
                      call: storeContact.callNumber,
                      whatsapp: storeContact.whatsappNumber,
                    })}
              </Text>
            </View>
          </View>

          <View style={styles.storeActionRow}>
            <Pressable
              onPress={() => {
                Linking.openURL(
                  formatStoreTelUrl(storeContact.callNumber),
                ).catch(() => {});
              }}
              accessibilityRole="button"
              accessibilityLabel={t('profile.callAction', {
                phone: storeContact.callNumber,
              })}
              style={({ pressed }) => [
                styles.storeActionBtn,
                {
                  backgroundColor: colors.surfaceBlueTint,
                  borderColor: colors.primary,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Ionicons
                name="call-outline"
                size={16}
                color={colors.primaryDark}
              />
              <Text
                numberOfLines={1}
                style={[
                  styles.storeActionText,
                  { color: colors.primaryDark },
                ]}
              >
                {t('profile.callAction', { phone: storeContact.callNumber })}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                const digits = formatStoreWhatsAppDigits(
                  storeContact.whatsappNumber,
                );
                Linking.openURL(`https://wa.me/${digits}`).catch(() => {});
              }}
              accessibilityRole="button"
              accessibilityLabel={`${t('profile.whatsappAction')} ${storeContact.whatsappNumber}`}
              style={({ pressed }) => [
                styles.storeActionBtn,
                {
                  backgroundColor: isDark ? '#14532D' : '#DCFCE7',
                  borderColor: isDark ? '#15803D' : '#86EFAC',
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Ionicons
                name="logo-whatsapp"
                size={16}
                color={isDark ? '#BBF7D0' : '#166534'}
              />
              <Text
                numberOfLines={1}
                style={[
                  styles.storeActionText,
                  { color: isDark ? '#BBF7D0' : '#166534' },
                ]}
              >
                {storeContact.callNumber === storeContact.whatsappNumber
                  ? t('profile.whatsappAction')
                  : `${t('profile.whatsappAction')} ${storeContact.whatsappNumber}`}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Prominent Soft-Blush Secure Logout Button */}
        {currentUser ? (
        <View style={styles.logoutWrap}>
          <AnoshButton
            label={t('profile.logout')}
            icon="log-out-outline"
            variant="softDanger"
            onPress={() => setLogoutModalOpen(true)}
          />
        </View>
        ) : null}
        </ScrollView>
      </FocusReveal>

      <ConfirmModal
        visible={logoutModalOpen}
        title={t('profile.logoutTitle')}
        message={t('profile.logoutMsg')}
        confirmLabel={t('profile.logoutConfirm')}
        cancelLabel={t('profile.staySignedIn')}
        tone="red"
        icon="log-out-outline"
        onConfirm={() => {
          setLogoutModalOpen(false);
          logout();
        }}
        onCancel={() => setLogoutModalOpen(false)}
      />

      <ConfirmModal
        visible={Boolean(deleteTarget)}
        title={t('profile.deleteAddrTitle')}
        message={
          deleteTarget
            ? t('profile.deleteAddrMsg', {
                label: deleteTarget.label,
                street: deleteTarget.street,
              })
            : ''
        }
        confirmLabel={t('profile.delete')}
        tone="red"
        icon="trash-outline"
        onConfirm={() => {
          if (deleteTarget) {
            deleteAddress(deleteTarget.id);
            if (expandedAddressId === deleteTarget.id) {
              setExpandedAddressId(null);
            }
          }
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <DeleteAccountModal
        visible={deleteAccountModalOpen}
        onClose={() => setDeleteAccountModalOpen(false)}
      />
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
    height: 60,
    borderBottomWidth: 1,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  topIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  topBadgeDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 99,
  },
  scroll: {
    padding: 16,
    paddingBottom: 32,
  },
  profileCard: {
    borderRadius: RADII.lg,
    padding: 18,
    gap: 16,
    marginBottom: 22,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarWrap: {
    position: 'relative',
  },
  avatarImg: {
    width: 72,
    height: 72,
    borderRadius: 99,
  },
  verifiedBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 24,
    height: 24,
    borderRadius: 99,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontFamily: FONTS.displayBold,
    fontSize: 20,
    fontWeight: '700',
  },
  userEmail: {
    fontFamily: FONTS.body,
    fontSize: 13.5,
    marginTop: 2,
  },
  userPhone: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 13.5,
    fontWeight: '500',
    marginTop: 2,
  },
  addressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
  },
  addressHeaderLeft: {
    flex: 1,
  },
  sectionTitle: {
    fontFamily: FONTS.displaySemi,
    fontSize: 18,
    fontWeight: '700',
  },
  sectionSub: {
    fontFamily: FONTS.body,
    fontSize: 12.5,
    marginTop: 2,
  },
  emptyAddrCard: {
    borderRadius: RADII.lg,
    padding: 18,
    gap: 12,
    marginBottom: 14,
  },
  emptyAddrText: {
    fontFamily: FONTS.body,
    fontSize: 13.5,
    lineHeight: 19,
  },
  addrList: {
    gap: 12,
    marginBottom: 14,
  },
  addrTagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  addrTagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    minHeight: 42,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  addrTagText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 13.5,
    fontWeight: '600',
  },
  addrTagDefaultDot: {
    width: 6,
    height: 6,
    borderRadius: 99,
  },
  addrCard: {
    borderRadius: RADII.lg,
    padding: 16,
  },
  addrTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },
  addrTitleCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  addrIconBox: {
    width: 40,
    height: 40,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addrLabel: {
    fontFamily: FONTS.bodySemi,
    fontSize: 15.5,
    fontWeight: '600',
  },
  defaultBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.pill,
  },
  defaultBadgeText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 11,
    fontWeight: '600',
  },
  addrRecipient: {
    fontFamily: FONTS.body,
    fontSize: 12,
    marginTop: 1,
  },
  addrActions: {
    flexDirection: 'row',
    gap: 4,
  },
  addrActionIcon: {
    width: 36,
    height: 36,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addrStreet: {
    fontFamily: FONTS.body,
    fontSize: 14,
    lineHeight: 20,
  },
  addrCity: {
    fontFamily: FONTS.body,
    fontSize: 12.5,
    marginTop: 2,
  },
  addrNote: {
    fontFamily: FONTS.body,
    fontSize: 12,
    marginTop: 4,
  },
  setDefaultLink: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  setDefaultText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 12.5,
    fontWeight: '600',
  },
  settingsCard: {
    borderRadius: RADII.lg,
    overflow: 'hidden',
    marginBottom: 18,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 62,
    gap: 12,
    borderBottomWidth: 1,
  },
  settingIconBox: {
    width: 40,
    height: 40,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingBody: {
    flex: 1,
  },
  settingTitle: {
    fontFamily: FONTS.bodySemi,
    fontSize: 14,
    fontWeight: '600',
  },
  settingSub: {
    fontFamily: FONTS.body,
    fontSize: 12,
    marginTop: 1,
  },
  storeCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 16,
    gap: 12,
    marginBottom: 18,
  },
  storeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  storeIconBox: {
    width: 42,
    height: 42,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeName: {
    fontFamily: FONTS.displaySemi,
    fontSize: 16,
    fontWeight: '700',
  },
  storeCountry: {
    fontFamily: FONTS.body,
    fontSize: 12.5,
    marginTop: 1,
  },
  storeAboutText: {
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 19.5,
  },
  storeDetailsBox: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  storeDetailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  storeDetailDivider: {
    height: 1,
  },
  storeDetailText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 19,
  },
  storeDetailSub: {
    fontFamily: FONTS.body,
    fontSize: 12.5,
    lineHeight: 18,
  },
  storeActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  storeActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    borderRadius: RADII.pill,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  storeActionText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 13,
    fontWeight: '600',
  },
  logoutWrap: {
    marginTop: 2,
  },
});
