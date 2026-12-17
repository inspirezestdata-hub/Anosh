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
  const [houseNumber, setHouseNumber] = useState(
    editingAddress?.houseNumber ?? '',
  );
  const [floorNumber, setFloorNumber] = useState(
    editingAddress?.floorNumber ?? '',
  );
  const [buildingStreet, setBuildingStreet] = useState(
    editingAddress?.buildingStreet ?? editingAddress?.street ?? '',
  );
  const [areaLocality, setAreaLocality] = useState(
    editingAddress
      ? ''
      : defaultAddress?.buildingStreet ?? 'East Riffa',
  );
  const [city, setCity] = useState(
    editingAddress?.city ?? defaultAddress?.city ?? 'Riffa',
  );
  const [postalCode, setPostalCode] = useState(
    editingAddress?.postalCode ?? defaultAddress?.postalCode ?? '905',
  );
  const [editingLocality, setEditingLocality] = useState(false);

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
    houseNumber.trim().length > 0 &&
    floorNumber.trim().length > 0 &&
    city.trim().length > 0 &&
    postalCode.trim().length > 0 &&
    resolvedRecipientName.trim().length > 0 &&
    resolvedPhone.trim().length > 0 &&
    saveAs.trim().length > 0;

  const handleSave = async () => {
    if (isSaving) return;

    const err =
      validateRequired(houseNumber, 'House / Flat Number') ||
      validateRequired(floorNumber, 'Floor Number') ||
      validateRequired(city, 'City') ||
      validateRequired(postalCode, 'Block / Postal code') ||
      validateRequired(resolvedRecipientName, 'Receiver name') ||
      validatePhone(resolvedPhone) ||
      validateRequired(saveAs, 'Save address as');

    if (err) {
      reportError(err);
      return;
    }

    setFormError(null);
    setIsSaving(true);

    const formattedParts = [
      houseNumber.trim(),
      `Floor ${floorNumber.trim()}`,
      buildingStreet.trim(),
      areaLocality.trim(),
    ].filter(Boolean);
    const composedStreet = formattedParts.join(', ');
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
            houseNumber: houseNumber.trim(),
            floorNumber: floorNumber.trim(),
            buildingStreet: buildingStreet.trim() || undefined,
            recipientName: resolvedRecipientName.trim(),
            phone: resolvedPhone.trim(),
            street: composedStreet,
            landmark: instructions.trim() || undefined,
            photoUri,
            city: city.trim(),
            postalCode: postalCode.trim(),
            isDefault: editingAddress.isDefault,
          })
        : await addAddress({
            label,
            customLabel,
            houseNumber: houseNumber.trim(),
            floorNumber: floorNumber.trim(),
            buildingStreet: buildingStreet.trim() || undefined,
            recipientName: resolvedRecipientName.trim(),
            phone: resolvedPhone.trim(),
            street: composedStreet,
            landmark: instructions.trim() || undefined,
            photoUri,
            city: city.trim(),
            postalCode: postalCode.trim(),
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

  const formattedLocalitySummary = [
    areaLocality.trim(),
    city.trim(),
    postalCode.trim(),
  ]
    .filter(Boolean)
    .join(', ');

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

            <TextInput
              value={houseNumber}
              onChangeText={setHouseNumber}
              placeholder="House / Flat Number *"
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
              value={floorNumber}
              onChangeText={setFloorNumber}
              placeholder="Floor Number *"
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
              value={buildingStreet}
              onChangeText={setBuildingStreet}
              placeholder="Building / Street (Recommended)"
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

            {/* Area / Locality Box + Map Thumbnail Edit Button */}
            <View style={styles.localityRow}>
              <Pressable
                onPress={() => {
                  triggerLayoutEase();
                  setEditingLocality((v) => !v);
                }}
                accessibilityRole="button"
                accessibilityLabel="Edit Area and Locality"
                style={[
                  styles.localityBox,
                  {
                    borderColor: editingLocality
                      ? colors.primary
                      : colors.borderStrong,
                    backgroundColor: colors.surface,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.notchedLabel,
                    {
                      backgroundColor: colors.surface,
                      color: colors.textSecondary,
                    },
                  ]}
                >
                  Area/Locality
                </Text>
                <Text
                  style={[
                    styles.localityValue,
                    { color: colors.textSecondary },
                  ]}
                  numberOfLines={2}
                >
                  {formattedLocalitySummary || 'Tap Edit to set area & city'}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  triggerLayoutEase();
                  setEditingLocality((v) => !v);
                }}
                accessibilityRole="button"
                accessibilityLabel="Edit locality on map"
                style={[
                  styles.mapEditCard,
                  {
                    backgroundColor: colors.surfaceBlueTint,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View
                  pointerEvents="none"
                  style={[styles.mapLineH, { backgroundColor: colors.border }]}
                />
                <View
                  pointerEvents="none"
                  style={[styles.mapLineV, { backgroundColor: colors.border }]}
                />
                <Ionicons name="location" size={22} color={colors.primary} />
                <Text style={[styles.mapEditLabel, { color: colors.primaryDark }]}>
                  {editingLocality ? 'Done' : 'Edit'}
                </Text>
              </Pressable>
            </View>

            {editingLocality ? (
              <View style={styles.localityExpanded}>
                <TextInput
                  value={areaLocality}
                  onChangeText={setAreaLocality}
                  placeholder="Area / Neighborhood (e.g. East Riffa, Seef)"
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
                <View style={styles.twoColRow}>
                  <TextInput
                    value={city}
                    onChangeText={setCity}
                    placeholder="City * (e.g. Riffa, Manama)"
                    placeholderTextColor={colors.textTertiary}
                    style={[
                      styles.outlinedInput,
                      styles.twoColHalf,
                      {
                        color: colors.textPrimary,
                        borderColor: colors.borderStrong,
                        backgroundColor: colors.surface,
                      },
                    ]}
                  />
                  <TextInput
                    value={postalCode}
                    onChangeText={setPostalCode}
                    placeholder="Block / Postal Code * (e.g. 905)"
                    keyboardType="number-pad"
                    placeholderTextColor={colors.textTertiary}
                    style={[
                      styles.outlinedInput,
                      styles.twoColHalf,
                      {
                        color: colors.textPrimary,
                        borderColor: colors.borderStrong,
                        backgroundColor: colors.surface,
                      },
                    ]}
                  />
                </View>
              </View>
            ) : null}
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
  localityRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 10,
    marginTop: 4,
  },
  localityBox: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    justifyContent: 'center',
    position: 'relative',
    minHeight: 68,
  },
  notchedLabel: {
    position: 'absolute',
    top: -9,
    left: 11,
    paddingHorizontal: 5,
    fontFamily: FONTS.body,
    fontSize: 12,
  },
  localityValue: {
    fontFamily: FONTS.body,
    fontSize: 13.5,
    lineHeight: 19,
  },
  mapEditCard: {
    width: 80,
    minHeight: 68,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    overflow: 'hidden',
    position: 'relative',
  },
  mapLineH: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    height: 1,
    opacity: 0.7,
    transform: [{ rotate: '-10deg' }],
  },
  mapLineV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '48%',
    width: 1,
    opacity: 0.7,
    transform: [{ rotate: '12deg' }],
  },
  mapEditLabel: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12,
  },
  localityExpanded: {
    gap: 10,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
  },
  twoColHalf: {
    flex: 1,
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
