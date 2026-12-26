import React, { ComponentRef, useMemo, useRef, useState } from 'react';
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
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { SafeScreen } from '../../components/SafeScreen';
import { GuestAuthCard } from '../../components/GuestAuthCard';
import { RevealView, triggerLayoutEase } from '../../components/Motion';
import { useApp } from '../../context/AppContext';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { useLanguage } from '../../i18n/LanguageContext';
import { useTheme } from '../../theme/ThemeContext';
import { FONTS, HIT_SLOP, RADII, SHADOWS } from '../../theme/tokens';
import { AddressLabel, RootStackParamList } from '../../types';
import {
  BAHRAIN_COUNTRY,
  BAHRAIN_POPULAR_AREAS,
  formatFlatNoLine,
  formatHouseBuildingLine,
  formatRoadStreetLine,
} from '../../utils/orderLogic';
import { validatePhone, validateRequired } from '../../utils/validation';

type Props = NativeStackScreenProps<RootStackParamList, 'AddressForm'>;

const LABEL_OPTIONS: {
  value: AddressLabel;
  display: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { value: 'Home', display: 'House', icon: 'home-outline' },
  { value: 'Office', display: 'Office', icon: 'business-outline' },
  { value: 'Other', display: 'Other', icon: 'navigate-outline' },
];

export const AddressFormScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const {
    currentUser,
    defaultAddress,
    addresses,
    addAddress,
    updateAddress,
    showToast,
  } = useApp();
  const { refreshControl } = usePullToRefresh();

  const addressId = route.params?.addressId;
  const editingAddress = useMemo(
    () =>
      addressId ? addresses.find((a) => a.id === addressId) ?? null : null,
    [addressId, addresses],
  );

  const [label, setLabel] = useState<AddressLabel>(
    editingAddress?.label ?? 'Home',
  );
  const [flatNo, setFlatNo] = useState(
    editingAddress?.flatNo ?? '',
  );
  const [houseBuilding, setHouseBuilding] = useState(
    editingAddress?.houseBuilding ?? editingAddress?.houseNumber ?? '',
  );
  const [roadStreet, setRoadStreet] = useState(
    editingAddress?.roadStreet ?? editingAddress?.buildingStreet ?? '',
  );
  const [area, setArea] = useState(
    editingAddress?.area ??
      editingAddress?.city ??
      defaultAddress?.area ??
      defaultAddress?.city ??
      '',
  );

  const initialMatchesAccount = editingAddress
    ? Boolean(currentUser) &&
      editingAddress.recipientName === currentUser?.fullName &&
      editingAddress.phone === currentUser?.phone
    : Boolean(currentUser);

  const [useAccountDetails, setUseAccountDetails] = useState(
    initialMatchesAccount,
  );
  const [recipientName, setRecipientName] = useState(
    editingAddress?.recipientName ?? currentUser?.fullName ?? '',
  );
  const [phone, setPhone] = useState(
    editingAddress?.phone ?? currentUser?.phone ?? '',
  );
  const [saveAs, setSaveAs] = useState(
    editingAddress
      ? editingAddress.customLabel ??
          (editingAddress.label === 'Home' ? 'House' : editingAddress.label)
      : 'House',
  );

  const [photoUri, setPhotoUri] = useState<string | undefined>(
    editingAddress?.photoUri,
  );
  const [instructions, setInstructions] = useState(
    editingAddress?.landmark ?? '',
  );
  const [instructionsExpanded, setInstructionsExpanded] = useState(
    Boolean(editingAddress?.landmark),
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const reportError = (msg: string) => {
    setFormError(msg);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const handleSelectTag = (next: AddressLabel) => {
    triggerLayoutEase();
    setLabel(next);
    if (next === 'Home') {
      if (!saveAs || saveAs === 'Office' || saveAs === 'Other') {
        setSaveAs('House');
      }
    } else if (next === 'Office') {
      if (!saveAs || saveAs === 'House' || saveAs === 'Home' || saveAs === 'Other') {
        setSaveAs('Office');
      }
    } else {
      if (saveAs === 'House' || saveAs === 'Home' || saveAs === 'Office') {
        setSaveAs('');
      }
    }
  };

  const handlePickPhoto = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        showToast(
          'Permission Needed',
          'Allow photo library access to attach door photos.',
          'red',
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.7,
      });

      if (!result.canceled && result.assets[0]?.uri) {
        triggerLayoutEase();
        setPhotoUri(result.assets[0].uri);
      }
    } catch {
      showToast(
        'Upload Unavailable',
        'Could not open gallery on this device.',
        'red',
      );
    }
  };

  const resolvedRecipientName = useAccountDetails
    ? currentUser?.fullName ?? recipientName
    : recipientName;
  const resolvedPhone = useAccountDetails
    ? currentUser?.phone ?? phone
    : phone;

  const isFormReady =
    houseBuilding.trim().length > 0 &&
    roadStreet.trim().length > 0 &&
    area.trim().length > 0 &&
    resolvedRecipientName.trim().length > 0 &&
    resolvedPhone.trim().length > 0 &&
    saveAs.trim().length > 0;

  const handleSave = async () => {
    if (isSaving) return;

    const err =
      validateRequired(houseBuilding, 'House / Building') ||
      validateRequired(roadStreet, 'Road / Street') ||
      validateRequired(area, 'Area') ||
      validateRequired(resolvedRecipientName, 'Receiver name') ||
      validatePhone(resolvedPhone) ||
      validateRequired(saveAs, 'Save address as');

    if (err) {
      reportError(err);
      return;
    }

    setFormError(null);
    setIsSaving(true);

    const cleanFlatNo = flatNo.trim();
    const cleanHouseBuilding = houseBuilding.trim();
    const cleanRoadStreet = roadStreet.trim();
    const cleanArea = area.trim();

    const composedStreet = [
      formatFlatNoLine(cleanFlatNo),
      formatHouseBuildingLine(cleanHouseBuilding),
      formatRoadStreetLine(cleanRoadStreet),
    ]
      .filter(Boolean)
      .join(', ');

    const trimmedSaveAs = saveAs.trim();
    const customLabel =
      trimmedSaveAs &&
      trimmedSaveAs !== 'Home' &&
      trimmedSaveAs !== 'Office'
        ? trimmedSaveAs
        : undefined;

    try {
      const result = editingAddress
        ? await updateAddress(editingAddress.id, {
            label,
            customLabel,
            flatNo: cleanFlatNo || undefined,
            houseBuilding: cleanHouseBuilding,
            roadStreet: cleanRoadStreet,
            area: cleanArea,
            country: BAHRAIN_COUNTRY,
            houseNumber: cleanHouseBuilding,
            floorNumber: undefined,
            buildingStreet: cleanRoadStreet,
            recipientName: resolvedRecipientName.trim(),
            phone: resolvedPhone.trim(),
            street: composedStreet,
            landmark: instructions.trim() || undefined,
            photoUri,
            city: cleanArea,
            postalCode: '',
            isDefault: editingAddress.isDefault,
          })
        : await addAddress({
            label,
            customLabel,
            flatNo: cleanFlatNo || undefined,
            houseBuilding: cleanHouseBuilding,
            roadStreet: cleanRoadStreet,
            area: cleanArea,
            country: BAHRAIN_COUNTRY,
            houseNumber: cleanHouseBuilding,
            buildingStreet: cleanRoadStreet,
            recipientName: resolvedRecipientName.trim(),
            phone: resolvedPhone.trim(),
            street: composedStreet,
            landmark: instructions.trim() || undefined,
            photoUri,
            city: cleanArea,
            postalCode: '',
            isDefault: addresses.length === 0,
          });

      if (!result.ok) {
        reportError(
          result.error ?? 'Could not save address. Please try again.',
        );
        return;
      }

      navigation.goBack();
    } finally {
      setIsSaving(false);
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
        {editingAddress ? (
          <Text style={[styles.editHeaderTitle, { color: colors.textPrimary }]}>
            Edit Address
          </Text>
        ) : null}
      </View>

      {!currentUser ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          alwaysBounceVertical
          refreshControl={refreshControl}
          contentContainerStyle={styles.scrollContent}
        >
          <GuestAuthCard
            icon="location-outline"
            title={t('guest.addressTitle')}
            message={t('guest.addressMsg')}
            redirectTo={{
              screen: 'AddressForm',
              params: addressId ? { addressId } : undefined,
            }}
            onContinueBrowsing={() => navigation.goBack()}
          />
        </ScrollView>
      ) : (
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          alwaysBounceVertical
          refreshControl={refreshControl}
          contentContainerStyle={styles.scrollContent}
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

          {/* Section 1: Location Details */}
          <RevealView delay={25} distance={14}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Location Details
            </Text>
            <View
              style={[
                styles.sectionCard,
                SHADOWS.card,
                { backgroundColor: colors.surface },
              ]}
            >
            {/* Segmented Pill Bar: House | Office | Other */}
            <View
              style={[
                styles.segmentedTrack,
                { backgroundColor: colors.surfaceBlueTint },
              ]}
            >
              {LABEL_OPTIONS.map((item) => {
                const selected = label === item.value;
                return (
                  <Pressable
                    key={item.value}
                    onPress={() => handleSelectTag(item.value)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected }}
                    style={[
                      styles.segmentedBtn,
                      selected
                        ? { backgroundColor: colors.primary }
                        : undefined,
                    ]}
                  >
                    <Ionicons
                      name={item.icon}
                      size={15}
                      color={selected ? '#FFFFFF' : colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.segmentedText,
                        { color: selected ? '#FFFFFF' : colors.textPrimary },
                      ]}
                    >
                      {item.display}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                {t('address.flatNoLabel')}
              </Text>
              <TextInput
                value={flatNo}
                onChangeText={setFlatNo}
                placeholder={t('address.flatNoPlaceholder')}
                placeholderTextColor={colors.textTertiary}
                style={[
                  styles.outlinedInput,
                  {
                    color: colors.textPrimary,
                    borderColor: colors.borderStrong,
                    backgroundColor: colors.surface,
                  },
                ]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                {t('address.houseBuildingLabel')}
              </Text>
              <TextInput
                value={houseBuilding}
                onChangeText={setHouseBuilding}
                placeholder={t('address.houseBuildingPlaceholder')}
                placeholderTextColor={colors.textTertiary}
                style={[
                  styles.outlinedInput,
                  {
                    color: colors.textPrimary,
                    borderColor: colors.borderStrong,
                    backgroundColor: colors.surface,
                  },
                ]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                {t('address.roadStreetLabel')}
              </Text>
              <TextInput
                value={roadStreet}
                onChangeText={setRoadStreet}
                placeholder={t('address.roadStreetPlaceholder')}
                placeholderTextColor={colors.textTertiary}
                style={[
                  styles.outlinedInput,
                  {
                    color: colors.textPrimary,
                    borderColor: colors.borderStrong,
                    backgroundColor: colors.surface,
                  },
                ]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                {t('address.areaLabel')}
              </Text>
              <TextInput
                value={area}
                onChangeText={setArea}
                placeholder={t('address.areaPlaceholder')}
                placeholderTextColor={colors.textTertiary}
                style={[
                  styles.outlinedInput,
                  {
                    color: colors.textPrimary,
                    borderColor: colors.borderStrong,
                    backgroundColor: colors.surface,
                  },
                ]}
              />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.areaChipsRow}
              >
                {BAHRAIN_POPULAR_AREAS.map((areaName) => {
                  const selected =
                    area.trim().toLowerCase() === areaName.toLowerCase();
                  return (
                    <Pressable
                      key={areaName}
                      onPress={() => setArea(areaName)}
                      style={[
                        styles.areaChip,
                        {
                          backgroundColor: selected
                            ? colors.primarySoft
                            : colors.surfaceBlueTint,
                          borderColor: selected
                            ? colors.primary
                            : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.areaChipText,
                          {
                            color: selected
                              ? colors.primaryDark
                              : colors.textSecondary,
                          },
                        ]}
                      >
                        {areaName}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                {t('address.countryLabel')}
              </Text>
              <View
                style={[
                  styles.countryReadonlyBox,
                  {
                    backgroundColor: colors.surfaceBlueTint,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Ionicons
                  name="location"
                  size={17}
                  color={colors.primaryDark}
                />
                <Text
                  style={[
                    styles.countryReadonlyText,
                    { color: colors.textPrimary },
                  ]}
                >
                  {t('address.countryValue')}
                </Text>
              </View>
            </View>
          </View>

          {/* Section 2: Receiver Details */}
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            Receiver Details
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
                setUseAccountDetails((v) => !v);
              }}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: useAccountDetails }}
              style={styles.accountCheckboxRow}
            >
              <View
                style={[
                  styles.checkboxBox,
                  useAccountDetails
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
                {useAccountDetails ? (
                  <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                ) : null}
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={[styles.checkboxTitle, { color: colors.textPrimary }]}
                >
                  Use my account details
                </Text>
                <Text
                  style={[styles.checkboxSub, { color: colors.textSecondary }]}
                  numberOfLines={1}
                >
                  {currentUser?.fullName ?? 'Guest'},{' '}
                  {currentUser?.phone ?? 'Add phone below'}
                </Text>
              </View>
            </Pressable>

            {!useAccountDetails ? (
              <View style={styles.customReceiverWrap}>
                <TextInput
                  value={recipientName}
                  onChangeText={setRecipientName}
                  placeholder="Receiver Name *"
                  placeholderTextColor={colors.textTertiary}
                  style={[
                    styles.outlinedInput,
                    {
                      color: colors.textPrimary,
                      borderColor: colors.borderStrong,
                      backgroundColor: colors.surface,
                    },
                  ]}
                />
                <TextInput
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="Phone Number * (+973 3XXX XXXX)"
                  keyboardType="phone-pad"
                  placeholderTextColor={colors.textTertiary}
                  style={[
                    styles.outlinedInput,
                    {
                      color: colors.textPrimary,
                      borderColor: colors.borderStrong,
                      backgroundColor: colors.surface,
                    },
                  ]}
                />
              </View>
            ) : null}

            <TextInput
              value={saveAs}
              onChangeText={setSaveAs}
              placeholder="Save address as *"
              placeholderTextColor={colors.textTertiary}
              style={[
                styles.outlinedInput,
                {
                  color: colors.textPrimary,
                  borderColor: colors.borderStrong,
                  backgroundColor: colors.surface,
                },
              ]}
            />
          </View>

          {/* Section 3: Photos and Instructions */}
          <View style={styles.recommendedHeaderRow}>
            <Text
              style={[
                styles.sectionTitle,
                { color: colors.textPrimary, marginTop: 0, marginBottom: 0 },
              ]}
            >
              Photos and Instructions
            </Text>
            <View
              style={[
                styles.recommendedBadge,
                {
                  backgroundColor: colors.cyanLight,
                  borderColor: colors.primary,
                },
              ]}
            >
              <Text style={[styles.recommendedText, { color: colors.onCyan }]}>
                RECOMMENDED
              </Text>
            </View>
          </View>

          <Pressable
            onPress={handlePickPhoto}
            accessibilityRole="button"
            accessibilityLabel="Upload door or building photos"
            style={[
              styles.optionalRowCard,
              SHADOWS.card,
              { backgroundColor: colors.surface },
            ]}
          >
            <Text style={[styles.photoCopy, { color: colors.textSecondary }]}>
              {photoUri
                ? 'Door/building photo attached. Tap box to replace.'
                : 'Upload door/building photos to help us deliver faster and reduce extra calls'}
            </Text>

            {photoUri ? (
              <View style={styles.photoPreviewWrap}>
                <Image
                  source={{ uri: photoUri }}
                  style={styles.photoPreviewImg}
                  contentFit="cover"
                />
                <Pressable
                  onPress={(e) => {
                    e.stopPropagation();
                    triggerLayoutEase();
                    setPhotoUri(undefined);
                  }}
                  hitSlop={HIT_SLOP}
                  style={[
                    styles.removePhotoBtn,
                    { backgroundColor: colors.primaryDark },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Remove uploaded photo"
                >
                  <Ionicons name="close" size={12} color="#FFFFFF" />
                </Pressable>
              </View>
            ) : (
              <View
                style={[
                  styles.dashedUploadBox,
                  {
                    backgroundColor: colors.surfaceBlueTint,
                    borderColor: colors.primary,
                  },
                ]}
              >
                <Ionicons
                  name="image-outline"
                  size={22}
                  color={colors.primary}
                />
                <View
                  style={[
                    styles.uploadPlusBadge,
                    { backgroundColor: colors.primary },
                  ]}
                >
                  <Ionicons name="add" size={10} color="#FFFFFF" />
                </View>
              </View>
            )}
          </Pressable>

          <View
            style={[
              styles.instructionsCard,
              SHADOWS.card,
              { backgroundColor: colors.surface },
            ]}
          >
            <View style={styles.instructionsTopRow}>
              <Text
                style={[
                  styles.instructionsLabel,
                  { color: colors.textSecondary },
                ]}
                numberOfLines={2}
              >
                {instructions.trim() && !instructionsExpanded
                  ? instructions.trim()
                  : 'Instructions to reach location'}
              </Text>
              <Pressable
                onPress={() => {
                  triggerLayoutEase();
                  setInstructionsExpanded((v) => !v);
                }}
                hitSlop={HIT_SLOP}
                accessibilityRole="button"
              >
                <Text
                  style={[styles.addLinkText, { color: colors.primaryDark }]}
                >
                  {instructionsExpanded
                    ? 'Done'
                    : instructions.trim()
                    ? 'Edit'
                    : 'Add'}
                </Text>
              </Pressable>
            </View>

            {instructionsExpanded ? (
              <TextInput
                value={instructions}
                onChangeText={setInstructions}
                placeholder="e.g. Ring intercom 4B, leave jars at reception"
                placeholderTextColor={colors.textTertiary}
                multiline
                numberOfLines={2}
                style={[
                  styles.instructionsInput,
                  {
                    color: colors.textPrimary,
                    borderColor: colors.borderStrong,
                    backgroundColor: colors.surfaceBlueTint,
                  },
                ]}
              />
            ) : null}
          </View>
          </RevealView>
        </ScrollView>

        {/* Bottom Save Address Bar */}
        <RevealView delay={95} distance={16} duration={260}>
          <View
            style={[
              styles.footerBar,
              { backgroundColor: colors.canvas },
            ]}
          >
          <Pressable
            onPress={handleSave}
            disabled={isSaving}
            accessibilityRole="button"
            accessibilityLabel="Save Address"
            accessibilityState={{ disabled: isSaving, busy: isSaving }}
            style={({ pressed }) => [
              styles.saveBtn,
              {
                backgroundColor: isFormReady
                  ? colors.primary
                  : colors.surfaceMuted,
                opacity: isSaving ? 0.65 : pressed ? 0.9 : 1,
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
              {isSaving
                ? 'Saving...'
                : editingAddress
                ? 'Update Address'
                : 'Save Address'}
            </Text>
          </Pressable>
        </View>
        </RevealView>
      </KeyboardAvoidingView>
      )}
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
  editHeaderTitle: {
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
    gap: 12,
  },
  segmentedTrack: {
    flexDirection: 'row',
    borderRadius: RADII.pill,
    padding: 4,
    gap: 4,
  },
  segmentedBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 38,
    borderRadius: RADII.pill,
  },
  segmentedText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 13.5,
    fontWeight: '600',
  },
  outlinedInput: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    minHeight: 50,
    fontFamily: FONTS.body,
    fontSize: 14.5,
  },
  fieldGroup: {
    gap: 5,
  },
  fieldLabel: {
    fontFamily: FONTS.bodySemi,
    fontSize: 12.5,
    paddingHorizontal: 2,
  },
  areaChipsRow: {
    gap: 7,
    paddingTop: 4,
    paddingBottom: 2,
  },
  areaChip: {
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  areaChipText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 12,
  },
  countryReadonlyBox: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  countryReadonlyText: {
    fontFamily: FONTS.bodySemi,
    fontSize: 14.5,
  },
  accountCheckboxRow: {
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
  customReceiverWrap: {
    gap: 10,
  },
  recommendedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 18,
    marginBottom: 10,
  },
  recommendedBadge: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  recommendedText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 10,
    letterSpacing: 0.3,
  },
  optionalRowCard: {
    borderRadius: RADII.lg,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  photoCopy: {
    flex: 1,
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 18,
  },
  dashedUploadBox: {
    width: 56,
    height: 56,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  uploadPlusBadge: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    width: 14,
    height: 14,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoPreviewWrap: {
    width: 56,
    height: 56,
    borderRadius: RADII.md,
    overflow: 'visible',
    position: 'relative',
  },
  photoPreviewImg: {
    width: 56,
    height: 56,
    borderRadius: RADII.md,
  },
  removePhotoBtn: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 20,
    height: 20,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  instructionsCard: {
    borderRadius: RADII.lg,
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 10,
  },
  instructionsTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  instructionsLabel: {
    flex: 1,
    fontFamily: FONTS.body,
    fontSize: 13.5,
  },
  addLinkText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 14,
  },
  instructionsInput: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 72,
    fontFamily: FONTS.body,
    fontSize: 13.5,
    textAlignVertical: 'top',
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
});
