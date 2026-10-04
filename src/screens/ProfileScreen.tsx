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
import {
  Bell,
  Check,
  ChevronRight,
  CircleUserRound,
  Languages,
  LogOut,
  MapPin,
  Pencil,
  Phone,
  UserRound,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import BoholLocationPicker from '../components/BoholLocationPicker';
import ScreenLayout from '../components/ScreenLayout';
import SectionHeading from '../components/SectionHeading';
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

  const loadProfile = useCallback(async (isActive: () => boolean = () => true) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const loadedProfile = await getFarmerProfile();
      if (isActive()) {
        setProfile(loadedProfile);
      }
    } catch {
      if (isActive()) {
        setLoadError(
          'Could not load your profile. Check your connection and try again.',
        );
      }
    } finally {
      if (isActive()) {
        setIsLoading(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      loadProfile(() => isActive);
      return () => {
        isActive = false;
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
    setIsSigningOut(true);
    try {
      await logout();
    } catch (error) {
      Alert.alert(
        'Could not sign out',
        error instanceof Error ? error.message : 'Please try again.',
      );
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <ScreenLayout
      variant="profile"
      title="Profile"
      subtitle="Your farmer identity and account details."
      keyboardShouldPersistTaps="handled">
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
            style={styles.retryButton}>
            <Text style={styles.buttonText}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <>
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
                    ? `${profile.municipality}, ${profile.province || BOHOL_PROVINCE}`
                    : 'Municipality not provided'}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Edit profile"
                accessibilityState={{ disabled: profile === null }}
                disabled={profile === null}
                onPress={openEditForm}
                style={({ pressed }) => [
                  styles.editButton,
                  pressed && styles.editButtonPressed,
                  profile === null && styles.disabled,
                ]}>
                <Pencil color={colors.surface} size={15} strokeWidth={2.1} />
                <Text style={styles.editButtonText}>Edit profile</Text>
              </Pressable>
            </View>
          </View>

          {!isEditing ? (
            <>
              <View style={styles.informationSection}>
                <SectionHeading title="Personal information" />
                <View style={styles.informationCard}>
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
                        ? `${profile.municipality}, ${profile.province || BOHOL_PROVINCE}`
                        : 'Not provided'
                    }
                    isLast
                  />
                </View>
              </View>

              <View style={styles.preferencesSection}>
                <SectionHeading title="Preferences" />
                <View style={styles.preferencesCard}>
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
                  <View style={[styles.preferenceRow, styles.lastPreferenceRow]}>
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
        <View style={styles.form}>
          <View style={styles.formHeader}>
            <View style={styles.formIcon}>
              <CircleUserRound
                color={colors.primary}
                size={20}
                strokeWidth={2}
              />
            </View>
            <View style={styles.formHeadingText}>
              <Text style={styles.formTitle}>Edit profile</Text>
              <Text style={styles.formSubtitle}>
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
              style={styles.input}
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
              style={styles.input}
              textContentType="telephoneNumber"
              value={formValues.phone}
            />

            <Text style={styles.fieldLabel}>Municipality or city *</Text>
            <View style={styles.selector}>
              <BoholLocationPicker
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
              accessibilityRole="button"
              accessibilityLabel="Cancel profile changes"
              disabled={isSaving}
              onPress={() => setIsEditing(false)}
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed && styles.secondaryPressed,
                isSaving && styles.disabled,
              ]}>
              <Text style={styles.buttonText}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Save profile changes"
              accessibilityState={{ disabled: isSaving }}
              disabled={isSaving}
              onPress={handleSave}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && !isSaving && styles.primaryPressed,
                isSaving && styles.disabled,
              ]}>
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
        accessibilityRole="button"
        accessibilityLabel="Sign out"
        accessibilityState={{ disabled: isSigningOut || isSaving }}
        disabled={isSigningOut || isSaving}
        onPress={handleSignOut}
        style={({ pressed }) => [
          styles.signOutButton,
          pressed && !isSigningOut && styles.signOutPressed,
          (isSigningOut || isSaving) && styles.disabled,
        ]}>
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
    borderColor: colors.glassBorder,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceGlass,
  },
  mutedText: {
    color: colors.textMuted,
    fontSize: typography.small,
  },
  profileCard: {
    position: 'relative',
    overflow: 'hidden',
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: radii.xl,
    backgroundColor: colors.forest,
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 9 },
    shadowOpacity: 0.14,
    shadowRadius: 17,
    elevation: 4,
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
    borderColor: 'rgba(220, 233, 216, 0.32)',
    backgroundColor: 'rgba(220, 233, 216, 0.12)',
  },
  avatarInner: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: 'rgba(220, 233, 216, 0.18)',
  },
  avatarText: {
    color: colors.sageBright,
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
    color: colors.surface,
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
    borderTopColor: 'rgba(255, 255, 255, 0.2)',
  },
  editButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: radii.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  editButtonPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  editButtonText: {
    color: colors.surface,
    fontSize: typography.caption,
    fontWeight: '700',
  },
  informationSection: {
    marginTop: spacing.xl,
  },
  informationCard: {
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceGlass,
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
    borderColor: colors.glassBorder,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceGlass,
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
    borderColor: colors.glassBorder,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceGlass,
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 2,
  },
  formHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  formIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.lg,
    backgroundColor: colors.sage,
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
    minHeight: 50,
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: radii.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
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
    backgroundColor: colors.forest,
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
    backgroundColor: colors.surfaceGlass,
  },
  retryButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    marginTop: spacing.sm,
    borderColor: colors.glassBorder,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceGlass,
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
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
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
