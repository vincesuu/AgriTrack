import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import LockKeyhole from 'lucide-react-native/icons/lock-keyhole';
import Mail from 'lucide-react-native/icons/mail';
import MapPin from 'lucide-react-native/icons/map-pin';
import Phone from 'lucide-react-native/icons/phone';
import UserRound from 'lucide-react-native/icons/user-round';
import AuthScreenLayout, { authStyles } from '../components/AuthScreenLayout';
import BoholLocationPicker from '../components/BoholLocationPicker';
import { colors, spacing } from '../constants/theme';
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
  const submissionInProgress = useRef(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(
    null,
  );

  const handleRegister = async () => {
    if (submissionInProgress.current) {
      return;
    }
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

    submissionInProgress.current = true;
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
      submissionInProgress.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <AuthScreenLayout
      busy={isSubmitting}
      title="Create your account"
      subtitle="Let’s set up your AgriTrack account so you can manage your farm in Bohol."
      prompt="Already have an account?"
      actionLabel="Log in to AgriTrack"
      onAction={onOpenLogin}
      onBackToEntry={onBackToEntry}
      backgroundSource={require('../assets/auth/auth-register-bohol-rice-fields.jpg')}
    >
      <View style={styles.form}>
        <Text className="mb-2 text-[10px] font-extrabold tracking-[1.3px] text-sage-bright">
          FARMER DETAILS
        </Text>
        <View className="flex-row items-center rounded-2xl border border-white/80 bg-white/75 px-3">
          <UserRound color={colors.forest} size={19} strokeWidth={2} />
          <TextInput
            accessibilityLabel="Full name, required"
            autoCapitalize="words"
            autoComplete="name"
            editable={!isSubmitting}
            onChangeText={setFullName}
            placeholder="Your full name"
            placeholderTextColor={colors.textMuted}
            className="min-h-[54px] flex-1 pl-2 text-sm text-text"
            style={authStyles.inlineInput}
            textContentType="name"
            value={fullName}
          />
        </View>
        <View className="mt-2 flex-row items-center rounded-2xl border border-white/80 bg-white/75 px-3">
          <Phone color={colors.forest} size={19} strokeWidth={2} />
          <TextInput
            accessibilityLabel="Phone number"
            autoComplete="tel"
            editable={!isSubmitting}
            keyboardType="phone-pad"
            onChangeText={setPhone}
            placeholder="Your phone number (optional)"
            placeholderTextColor={colors.textMuted}
            className="min-h-[54px] flex-1 pl-2 text-sm text-text"
            style={authStyles.inlineInput}
            textContentType="telephoneNumber"
            value={phone}
          />
        </View>

        <View style={styles.locationBlock}>
          <View className="mb-1 flex-row items-center gap-2">
            <MapPin color={colors.sageBright} size={16} strokeWidth={2.2} />
            <Text className="text-[10px] font-extrabold tracking-[1.3px] text-sage-bright">
              BOHOL MUNICIPALITY
            </Text>
          </View>
          <BoholLocationPicker
            disabled={isSubmitting}
            variant="auth"
            selectedLocation={municipality}
            onSelect={setMunicipality}
          />
        </View>

        <Text className="mb-2 mt-1 text-[10px] font-extrabold tracking-[1.3px] text-sage-bright">
          ACCOUNT SECURITY
        </Text>
        <View className="flex-row items-center rounded-2xl border border-white/80 bg-white/75 px-3">
          <Mail color={colors.forest} size={19} strokeWidth={2} />
          <TextInput
            accessibilityLabel="Email address, required"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            editable={!isSubmitting}
            keyboardType="email-address"
            onChangeText={setEmail}
            placeholder="Your email address"
            placeholderTextColor={colors.textMuted}
            className="min-h-[54px] flex-1 pl-2 text-sm text-text"
            style={authStyles.inlineInput}
            textContentType="emailAddress"
            value={email}
          />
        </View>
        <View className="mt-2 flex-row items-center rounded-2xl border border-white/80 bg-white/75 px-3">
          <LockKeyhole color={colors.forest} size={19} strokeWidth={2} />
          <TextInput
            accessibilityLabel="Password, required"
            autoCapitalize="none"
            autoComplete="new-password"
            editable={!isSubmitting}
            onChangeText={setPassword}
            placeholder="Create a password"
            placeholderTextColor={colors.textMuted}
            secureTextEntry
            className="min-h-[54px] flex-1 pl-2 text-sm text-text"
            style={authStyles.inlineInput}
            textContentType="newPassword"
            value={password}
          />
        </View>
        <View className="mt-2 flex-row items-center rounded-2xl border border-white/80 bg-white/75 px-3">
          <LockKeyhole color={colors.forest} size={19} strokeWidth={2} />
          <TextInput
            accessibilityLabel="Confirm password, required"
            autoCapitalize="none"
            autoComplete="new-password"
            editable={!isSubmitting}
            onChangeText={setConfirmPassword}
            onSubmitEditing={handleRegister}
            placeholder="Confirm your password"
            placeholderTextColor={colors.textMuted}
            returnKeyType="go"
            secureTextEntry
            className="min-h-[54px] flex-1 pl-2 text-sm text-text"
            style={authStyles.inlineInput}
            textContentType="newPassword"
            value={confirmPassword}
          />
        </View>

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
          cssInterop={false}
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
            <Text style={authStyles.submitText}>Create Account</Text>
          )}
        </Pressable>
      </View>
    </AuthScreenLayout>
  );
}

const styles = StyleSheet.create({
  form: {
    width: '100%',
  },
  locationBlock: {
    marginTop: spacing.sm,
  },
});

export default RegisterScreen;
