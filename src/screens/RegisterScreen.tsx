import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import AuthScreenLayout, { authStyles } from '../components/AuthScreenLayout';
import BoholLocationPicker from '../components/BoholLocationPicker';
import { MapPin, ShieldCheck, Sprout } from 'lucide-react-native';
import { colors, spacing, typography } from '../constants/theme';
import type { BoholLocation } from '../types/bohol';
import { register } from '../services/authService';

type RegisterScreenProps = {
  onOpenLogin: () => void;
  onBackToEntry: () => void;
  onAuthenticated: () => void;
};

function RegisterScreen({
  onOpenLogin,
  onBackToEntry,
  onAuthenticated,
}: RegisterScreenProps) {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [municipality, setMunicipality] = useState<BoholLocation | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(
    null,
  );

  const handleRegister = async () => {
    if (!fullName.trim() || !email.trim() || !password || !municipality) {
      setErrorMessage(
        'Enter your name, email, password, and Bohol municipality to continue.',
      );
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setConfirmationMessage(null);

    try {
      const result = await register({
        fullName,
        phone,
        municipality,
        email,
        password,
      });

      if (result.confirmationRequired) {
        setConfirmationMessage(
          'Check your email to confirm your account. After confirmation, sign in to finish setting up your profile.',
        );
      } else {
        onAuthenticated();
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Unable to create your account. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthScreenLayout
      title="Create your account"
      subtitle="Set up your AgriTrack account for your farm in Bohol."
      prompt="Already have an account?"
      actionLabel="Log In"
      onAction={onOpenLogin}
      onBackToEntry={onBackToEntry}
    >
      <View style={authStyles.form}>
        <View style={authStyles.fieldGroup}>
          <View style={styles.sectionHeading}>
            <Sprout color={colors.sageDark} size={17} strokeWidth={2} />
            <Text style={authStyles.groupTitle}>Farmer details</Text>
          </View>
          <Text style={authStyles.label}>Full name *</Text>
          <TextInput
            accessibilityLabel="Full name, required"
            autoCapitalize="words"
            autoComplete="name"
            editable={!isSubmitting}
            onChangeText={setFullName}
            placeholder="Your name"
            placeholderTextColor={colors.textMuted}
            className="min-h-14 rounded-2xl border border-line bg-surface-muted px-4 text-text"
            style={authStyles.input}
            textContentType="name"
            value={fullName}
          />

          <Text style={authStyles.label}>Phone number</Text>
          <TextInput
            accessibilityLabel="Phone number"
            autoComplete="tel"
            editable={!isSubmitting}
            keyboardType="phone-pad"
            onChangeText={setPhone}
            placeholder="Optional"
            placeholderTextColor={colors.textMuted}
            className="min-h-14 rounded-2xl border border-line bg-surface-muted px-4 text-text"
            style={authStyles.input}
            textContentType="telephoneNumber"
            value={phone}
          />
        </View>

        <View style={authStyles.fieldGroup}>
          <View style={styles.sectionHeading}>
            <MapPin color={colors.sageDark} size={17} strokeWidth={2} />
            <Text style={authStyles.groupTitle}>Bohol location</Text>
          </View>
          <BoholLocationPicker
            variant="auth"
            selectedLocation={municipality}
            onSelect={setMunicipality}
          />
          <Text style={styles.locationHint}>
            Choose your municipality or city in Bohol.
          </Text>
        </View>

        <View style={authStyles.fieldGroup}>
          <View style={styles.sectionHeading}>
            <ShieldCheck color={colors.sageDark} size={17} strokeWidth={2} />
            <Text style={authStyles.groupTitle}>Account security</Text>
          </View>
          <Text style={authStyles.label}>Email address *</Text>
          <TextInput
            accessibilityLabel="Email address, required"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            editable={!isSubmitting}
            keyboardType="email-address"
            onChangeText={setEmail}
            placeholder="name@example.com"
            placeholderTextColor={colors.textMuted}
            className="min-h-14 rounded-2xl border border-line bg-surface-muted px-4 text-text"
            style={authStyles.input}
            textContentType="emailAddress"
            value={email}
          />

          <Text style={authStyles.label}>Password *</Text>
          <TextInput
            accessibilityLabel="Password, required"
            autoCapitalize="none"
            autoComplete="new-password"
            editable={!isSubmitting}
            onChangeText={setPassword}
            placeholder="At least 6 characters"
            placeholderTextColor={colors.textMuted}
            secureTextEntry
            className="min-h-14 rounded-2xl border border-line bg-surface-muted px-4 text-text"
            style={authStyles.input}
            textContentType="newPassword"
            value={password}
          />

          <Text style={authStyles.label}>Confirm password *</Text>
          <TextInput
            accessibilityLabel="Confirm password, required"
            autoCapitalize="none"
            autoComplete="new-password"
            editable={!isSubmitting}
            onChangeText={setConfirmPassword}
            onSubmitEditing={handleRegister}
            placeholder="Re-enter your password"
            placeholderTextColor={colors.textMuted}
            returnKeyType="go"
            secureTextEntry
            className="min-h-14 rounded-2xl border border-line bg-surface-muted px-4 text-text"
            style={authStyles.input}
            textContentType="newPassword"
            value={confirmPassword}
          />

          {errorMessage ? (
            <Text accessibilityRole="alert" style={authStyles.error}>
              {errorMessage}
            </Text>
          ) : null}
          {confirmationMessage ? (
            <Text accessibilityRole="alert" style={authStyles.confirmation}>
              {confirmationMessage}
            </Text>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Create account"
            accessibilityState={{ disabled: isSubmitting }}
            disabled={isSubmitting}
            onPress={handleRegister}
            style={({ pressed }) => [
              authStyles.submitButton,
              pressed && !isSubmitting && authStyles.submitPressed,
              isSubmitting && authStyles.submitDisabled,
            ]}
          >
            {isSubmitting ? (
              <ActivityIndicator color={colors.surface} />
            ) : (
              <Text style={authStyles.submitText}>Create account</Text>
            )}
          </Pressable>
        </View>
      </View>
    </AuthScreenLayout>
  );
}

const styles = StyleSheet.create({
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  locationHint: {
    marginTop: spacing.sm,
    marginBottom: spacing.md,
    color: colors.textMuted,
    fontSize: typography.caption,
    lineHeight: 18,
  },
});

export default RegisterScreen;
