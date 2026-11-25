import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Bell from 'lucide-react-native/icons/bell';
import Check from 'lucide-react-native/icons/check';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import CircleUserRound from 'lucide-react-native/icons/circle-user-round';
import Languages from 'lucide-react-native/icons/languages';
import LogOut from 'lucide-react-native/icons/log-out';
import MapPin from 'lucide-react-native/icons/map-pin';
import Pencil from 'lucide-react-native/icons/pencil';
import Phone from 'lucide-react-native/icons/phone';
import UserRound from 'lucide-react-native/icons/user-round';
import type { LucideIcon } from 'lucide-react-native';
import BoholLocationPicker from '../components/BoholLocationPicker';
import ScreenLayout from '../components/ScreenLayout';
import SectionHeading from '../components/SectionHeading';
import FeatureIcon from '../components/FeatureIcon';
import { BOHOL_PROVINCE } from '../constants/boholLocations';
import { colors, radii, spacing, typography } from '../constants/theme';
import { logout } from '../services/authService';
import {
  getFarmerProfile,
  updateFarmerProfile,
  type FarmerProfile,
} from '../services/profileService';
import type { BoholLocation } from '../types/bohol';

type ProfileFormValues = {
  fullName: string;
  phone: string;
  municipality: BoholLocation | null;
};

function getInitials(fullName: string | null | undefined): string {
  const nameParts = fullName?.trim().split(/\s+/).filter(Boolean) ?? [];
  if (nameParts.length === 0) {
    return '?';
  }

  return nameParts.length === 1
    ? nameParts[0].slice(0, 1).toUpperCase()
    : `${nameParts[0][0]}${nameParts[nameParts.length - 1][0]}`.toUpperCase();
}

function ProfileScreen() {
  const [profile, setProfile] = useState<FarmerProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [formValues, setFormValues] = useState<ProfileFormValues>({
    fullName: '',
    phone: '',
    municipality: null,
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const saveInProgress = useRef(false);
  const profileLoadedRef = useRef(false);
  const loadAttempt = useRef(0);
  const signOutInProgress = useRef(false);

  const loadProfile = useCallback(
    async (isActive: () => boolean = () => true) => {
      const attempt = ++loadAttempt.current;
      const isCurrent = () => isActive() && attempt === loadAttempt.current;
      setIsLoading(!profileLoadedRef.current);
      setLoadError(null);
      try {
        const loadedProfile = await getFarmerProfile();
        if (isCurrent()) {
          profileLoadedRef.current = true;
          setProfile(loadedProfile);
        }
      } catch {
        if (isCurrent()) {
          setLoadError(
            'Could not load your profile. Check your connection and try again.',
          );
        }
      } finally {
        if (isCurrent()) {
          setIsLoading(false);
        }
      }
    },
    [],
  );

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      loadProfile(() => isActive);
      return () => {
        isActive = false;
        loadAttempt.current += 1;
      };
    }, [loadProfile]),
  );

  const openEditForm = () => {
    setFormValues({
      fullName: profile?.full_name ?? '',
      phone: profile?.phone ?? '',
      municipality: profile?.municipality ?? null,
    });
    setFormError(null);
    setIsEditing(true);
  };

  const updateFormValue = <K extends keyof ProfileFormValues>(
    key: K,
    value: ProfileFormValues[K],
  ) => {
    setFormValues(current => ({ ...current, [key]: value }));
    setFormError(null);
  };

  const handleSave = async () => {
    if (saveInProgress.current) {
      return;
    }

    const fullName = formValues.fullName.trim();
    if (!fullName) {
      setFormError('Enter your full name.');
      return;
    }
    if (!formValues.municipality) {
      setFormError('Choose your municipality or city in Bohol.');
      return;
    }

    saveInProgress.current = true;
    loadAttempt.current += 1;
    setIsLoading(false);
    setIsSaving(true);
    setFormError(null);
    try {
      const updatedProfile = await updateFarmerProfile({
        full_name: fullName,
        phone: formValues.phone.trim() || null,
        municipality: formValues.municipality,
      });
      setProfile(updatedProfile);
      setIsEditing(false);
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'Could not save your profile. Please try again.',
      );
    } finally {
      saveInProgress.current = false;
      setIsSaving(false);
    }
  };

  const handleSignOut = async () => {
    if (signOutInProgress.current || saveInProgress.current) {
      return;
    }
    signOutInProgress.current = true;
    setIsSigningOut(true);
    try {
      await logout();
    } catch (error) {
      Alert.alert(
        'Could not sign out',
        error instanceof Error ? error.message : 'Please try again.',
      );
    } finally {
      signOutInProgress.current = false;
      setIsSigningOut(false);
    }
  };

  return (
    <ScreenLayout
      variant="profile"
      title="Profile"
      subtitle="Your farmer identity and account details."
      keyboardShouldPersistTaps="handled"
    >
      {isLoading ? (
        <View style={styles.loadingCard}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.mutedText}>Loading your profile…</Text>
        </View>
      ) : loadError && !profile ? (
        <View style={styles.messageCard}>
          <Text accessibilityRole="alert" style={styles.error}>
            {loadError}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => loadProfile()}
            style={styles.retryButton}
          >
            <Text style={styles.buttonText}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <>
          {loadError ? (
            <View style={styles.messageCard}>
              <Text accessibilityRole="alert" style={styles.error}>
                {loadError}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Retry profile refresh"
                onPress={() => loadProfile()}
                style={styles.retryButton}
              >
                <Text style={styles.buttonText}>Try again</Text>
              </Pressable>
            </View>
          ) : null}
          <View style={styles.profileCard}>
            <View style={styles.profileSummary}>
              <View style={styles.avatar}>
                <View style={styles.avatarInner}>
                  <Text style={styles.avatarText}>
                    {getInitials(profile?.full_name)}
                  </Text>
                </View>
              </View>
              <View style={styles.profileSummaryText}>
                <Text style={styles.identityEyebrow}>FARMER PROFILE</Text>
                <Text style={styles.profileName}>
                  {profile?.full_name || 'Name not provided'}
                </Text>
              </View>
            </View>
            <View style={styles.profileCardFooter}>
              <View style={styles.heroLocation}>
                <MapPin color={colors.sageBright} size={15} strokeWidth={2} />
                <Text style={styles.profileLocation}>
                  {profile?.municipality
                    ? `${profile.municipality}, ${
                        profile.province || BOHOL_PROVINCE
                      }`
                    : 'Municipality not provided'}
                </Text>
              </View>
              <Pressable
                cssInterop={false}
                accessibilityRole="button"
                accessibilityLabel="Edit profile"
                accessibilityState={{ disabled: profile === null }}
                disabled={profile === null}
                onPress={openEditForm}
                style={({ pressed }) => [
                  styles.editButton,
                  pressed && styles.editButtonPressed,
                  profile === null && styles.disabled,
                ]}
              >
                <Pencil color={colors.primary} size={15} strokeWidth={2.1} />
                <Text style={styles.editButtonText}>Edit profile</Text>
              </Pressable>
            </View>
          </View>

          {!isEditing ? (
            <>
              <View style={styles.informationSection}>
                <SectionHeading title="Personal information" />
                <View className="rounded-[26px] border border-white/90 bg-white/80 px-5 shadow-sm">
                  <InformationRow
                    icon={UserRound}
                    label="Full name"
                    value={profile?.full_name || 'Not provided'}
                  />
                  <InformationRow
                    icon={Phone}
                    label="Phone"
                    value={profile?.phone || 'Not provided'}
                  />
                  <InformationRow
                    icon={MapPin}
                    label="Location"
                    value={
                      profile?.municipality
                        ? `${profile.municipality}, ${
                            profile.province || BOHOL_PROVINCE
                          }`
                        : 'Not provided'
                    }
                    isLast
                  />
                </View>
              </View>

              <View style={styles.preferencesSection}>
                <SectionHeading title="Preferences" />
                <View className="rounded-[26px] border border-white/90 bg-white/80 px-5 shadow-sm">
                  <View style={styles.preferenceRow}>
                    <View style={styles.preferenceLeading}>
                      <View style={styles.preferenceIcon}>
                        <Languages
                          color={colors.sageDark}
                          size={18}
                          strokeWidth={1.9}
                        />
                      </View>
                      <View>
                        <Text style={styles.optionTitle}>Language</Text>
                        <Text style={styles.preferenceValue}>English</Text>
                      </View>
                    </View>
                    <Text style={styles.comingSoon}>Coming soon</Text>
                  </View>
                  <View
                    style={[styles.preferenceRow, styles.lastPreferenceRow]}
                  >
                    <View style={styles.preferenceLeading}>
                      <View style={styles.preferenceIcon}>
                        <Bell
                          color={colors.sageDark}
                          size={18}
                          strokeWidth={1.9}
                        />
                      </View>
                      <Text style={styles.optionTitle}>Notifications</Text>
                    </View>
                    <Text style={styles.comingSoon}>Coming soon</Text>
                  </View>
                </View>
              </View>
            </>
          ) : null}
        </>
      )}

      {isEditing ? (
        <View className="mt-4 overflow-hidden rounded-[30px] border border-white/90 bg-white/85 p-5 shadow-md">
          <View className="-mx-5 -mt-5 mb-5 flex-row items-center gap-3 bg-forest p-5">
            <FeatureIcon icon={CircleUserRound} />
            <View style={styles.formHeadingText}>
              <Text className="text-base font-bold text-white">
                Edit profile
              </Text>
              <Text className="mt-1 text-xs leading-5 text-white/70">
                Keep your farmer information up to date.
              </Text>
            </View>
          </View>
          <View style={styles.fieldGroup}>
            <Text style={styles.groupTitle}>Personal details</Text>
            <Text style={styles.fieldLabel}>Full name *</Text>
            <TextInput
              accessibilityLabel="Full name, required"
              autoCapitalize="words"
              autoComplete="name"
              editable={!isSaving}
              onChangeText={value => updateFormValue('fullName', value)}
              placeholder="Your name"
              placeholderTextColor={colors.textMuted}
              className="mb-3 min-h-[52px] rounded-2xl border border-line bg-background px-4 text-sm text-text"
              textContentType="name"
              value={formValues.fullName}
            />

            <Text style={styles.fieldLabel}>Phone number</Text>
            <TextInput
              accessibilityLabel="Phone number"
              autoComplete="tel"
              editable={!isSaving}
              keyboardType="phone-pad"
              onChangeText={value => updateFormValue('phone', value)}
              placeholder="Optional"
              placeholderTextColor={colors.textMuted}
              className="mb-3 min-h-[52px] rounded-2xl border border-line bg-background px-4 text-sm text-text"
              textContentType="telephoneNumber"
              value={formValues.phone}
            />

            <Text style={styles.fieldLabel}>Municipality or city *</Text>
            <View style={styles.selector}>
              <BoholLocationPicker
                disabled={isSaving}
                variant="profile"
                selectedLocation={formValues.municipality}
                onSelect={municipality =>
                  updateFormValue('municipality', municipality)
                }
              />
            </View>
            <Text style={styles.provinceNote}>Province: {BOHOL_PROVINCE}</Text>
          </View>

          {formError ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {formError}
            </Text>
          ) : null}

          <View style={styles.formActions}>
            <Pressable
              cssInterop={false}
              accessibilityRole="button"
              accessibilityLabel="Cancel profile changes"
              disabled={isSaving}
              onPress={() => setIsEditing(false)}
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed && styles.secondaryPressed,
                isSaving && styles.disabled,
              ]}
            >
              <Text style={styles.buttonText}>Cancel</Text>
            </Pressable>
            <Pressable
              cssInterop={false}
              accessibilityRole="button"
              accessibilityLabel="Save profile changes"
              accessibilityState={{ disabled: isSaving }}
              disabled={isSaving}
              onPress={handleSave}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && !isSaving && styles.primaryPressed,
                isSaving && styles.disabled,
              ]}
            >
              {isSaving ? (
                <ActivityIndicator color={colors.surface} />
              ) : (
                <View style={styles.saveButtonContent}>
                  <Check color={colors.surface} size={17} strokeWidth={2.2} />
                  <Text style={styles.primaryButtonText}>Save changes</Text>
                </View>
              )}
            </Pressable>
          </View>
        </View>
      ) : null}

      <Pressable
        cssInterop={false}
        accessibilityRole="button"
        accessibilityLabel="Sign out"
        accessibilityState={{ disabled: isSigningOut || isSaving }}
        disabled={isSigningOut || isSaving}
        onPress={handleSignOut}
        style={({ pressed }) => [
          styles.signOutButton,
          pressed && !isSigningOut && styles.signOutPressed,
          (isSigningOut || isSaving) && styles.disabled,
        ]}
      >
        {isSigningOut ? (
          <ActivityIndicator color={colors.danger} />
        ) : (
          <>
            <LogOut color={colors.danger} size={17} strokeWidth={2} />
            <Text style={styles.signOutText}>Sign out</Text>
            <ChevronRight
              color={colors.textMuted}
              size={18}
              style={styles.signOutArrow}
            />
          </>
        )}
      </Pressable>
    </ScreenLayout>
  );
}

function InformationRow({
  icon: Icon,
  label,
  value,
  isLast = false,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  isLast?: boolean;
}) {
  return (
    <View style={[styles.informationRow, !isLast && styles.informationDivider]}>
      <View style={styles.informationIcon}>
        <Icon color={colors.sageDark} size={17} strokeWidth={1.9} />
      </View>
      <View style={styles.informationText}>
        <Text style={styles.informationLabel}>{label}</Text>
        <Text style={styles.informationValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  loadingCard: {
    minHeight: 110,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.xl,
    backgroundColor: colors.surface,
  },
  mutedText: {
    color: colors.textMuted,
    fontSize: typography.small,
  },
  profileCard: {
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    borderRadius: 28,
    backgroundColor: 'rgba(16,41,31,0.96)',
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 3,
  },
  profileSummary: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 70,
    height: 70,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  avatarInner: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.94)',
  },
  avatarText: {
    color: colors.primary,
    fontSize: typography.title,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  profileSummaryText: {
    flex: 1,
    marginLeft: spacing.md,
    minWidth: 0,
  },
  identityEyebrow: {
    marginBottom: spacing.xs,
    color: colors.sageBright,
    fontSize: typography.caption,
    fontWeight: '700',
    letterSpacing: 1,
  },
  profileName: {
    color: colors.surface,
    fontSize: typography.title,
    fontWeight: '700',
    lineHeight: 34,
  },
  profileLocation: {
    flex: 1,
    color: 'rgba(255,255,255,0.78)',
    fontSize: typography.small,
    fontWeight: '600',
    lineHeight: 20,
  },
  heroLocation: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  profileCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.18)',
  },
  editButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: radii.lg,
    backgroundColor: colors.sageBright,
  },
  editButtonPressed: {
    backgroundColor: colors.sage,
  },
  editButtonText: {
    color: colors.primary,
    fontSize: typography.caption,
    fontWeight: '700',
  },
  informationSection: {
    marginTop: spacing.xl,
  },
  informationCard: {
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.xl,
    backgroundColor: colors.surface,
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 1,
  },
  informationRow: {
    minHeight: 70,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  informationDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  informationLabel: {
    color: colors.textMuted,
    fontSize: typography.caption,
    fontWeight: '600',
  },
  informationValue: {
    marginTop: spacing.xs,
    color: colors.text,
    fontSize: typography.small,
    fontWeight: '600',
    lineHeight: 20,
  },
  informationIcon: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
  },
  informationText: {
    flex: 1,
    minWidth: 0,
  },
  preferencesSection: {
    marginTop: spacing.xl,
  },
  preferencesCard: {
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.xl,
    backgroundColor: colors.surface,
  },
  preferenceRow: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  lastPreferenceRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  preferenceLeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  preferenceIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: colors.surfaceMuted,
  },
  optionTitle: {
    color: colors.text,
    fontSize: typography.small,
    fontWeight: '700',
  },
  preferenceValue: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.caption,
  },
  comingSoon: {
    color: colors.textMuted,
    fontSize: typography.caption,
    fontWeight: '600',
  },
  form: {
    marginTop: spacing.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.xl,
    backgroundColor: colors.surface,
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 1,
  },
  formHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  formHeadingText: {
    flex: 1,
  },
  formTitle: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  formSubtitle: {
    marginTop: 3,
    color: colors.textMuted,
    fontSize: typography.caption,
    lineHeight: 18,
  },
  fieldGroup: {
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  groupTitle: {
    marginBottom: spacing.md,
    color: colors.sageDark,
    fontSize: typography.caption,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  fieldLabel: {
    marginBottom: spacing.xs,
    color: colors.text,
    fontSize: typography.small,
    fontWeight: '600',
  },
  input: {
    minHeight: 52,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: '#F8F9F6',
    color: colors.text,
    fontSize: typography.small,
  },
  selector: {
    marginBottom: spacing.sm,
  },
  provinceNote: {
    marginBottom: spacing.md,
    color: colors.textMuted,
    fontSize: typography.caption,
  },
  error: {
    marginBottom: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(140, 81, 71, 0.16)',
    borderRadius: radii.md,
    backgroundColor: 'rgba(242, 236, 227, 0.72)',
    color: colors.danger,
    fontSize: typography.small,
    lineHeight: 20,
  },
  formActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  secondaryButton: {
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
  },
  secondaryPressed: {
    backgroundColor: colors.primarySoft,
  },
  primaryButton: {
    minWidth: 145,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.primary,
  },
  primaryPressed: {
    backgroundColor: colors.primaryDark,
  },
  buttonText: {
    color: colors.primary,
    fontSize: typography.small,
    fontWeight: '700',
  },
  primaryButtonText: {
    color: colors.surface,
    fontSize: typography.small,
    fontWeight: '700',
  },
  saveButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  messageCard: {
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: 'rgba(140, 81, 71, 0.16)',
    borderRadius: radii.xl,
    backgroundColor: colors.surface,
  },
  retryButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    marginTop: spacing.sm,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
  },
  signOutButton: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.xxl,
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: 'rgba(140, 81, 71, 0.18)',
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
  },
  signOutPressed: {
    backgroundColor: colors.earthSoft,
  },
  signOutArrow: {
    marginLeft: 'auto',
  },
  signOutText: {
    color: colors.danger,
    fontSize: typography.small,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.6,
  },
});

export default ProfileScreen;
