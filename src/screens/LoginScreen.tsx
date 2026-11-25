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
import AuthScreenLayout, { authStyles } from '../components/AuthScreenLayout';
import { colors, radii, spacing } from '../constants/theme';
import { login } from '../services/authService';

type LoginScreenProps = {
  onOpenRegister: () => void;
  onBackToEntry: () => void;
  onAuthenticated: () => void;
  initialError?: string | null;
};

function LoginScreen({
  onOpenRegister,
  onBackToEntry,
  onAuthenticated,
  initialError,
}: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submissionInProgress = useRef(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    initialError ?? null,
  );

  const handleLogin = async () => {
    if (submissionInProgress.current) {
      return;
    }
    if (!email.trim() || !password) {
      setErrorMessage('Enter your email address and password.');
      return;
    }

    submissionInProgress.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await login(email, password);
      onAuthenticated();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Unable to log in. Please try again.',
      );
    } finally {
      submissionInProgress.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <AuthScreenLayout
      busy={isSubmitting}
      title="Welcome back"
      subtitle="Good to see you again! Log in to access your AgriTrack farm records."
      prompt="New to AgriTrack?"
      actionLabel="Create an account"
      onAction={onOpenRegister}
      onBackToEntry={onBackToEntry}
      backgroundSource={require('../assets/auth/auth-login-bohol-rice-path.jpg')}
      hideFooter
    >
      <View style={styles.form}>
        <View className="flex-row items-center rounded-2xl border border-white/80 bg-white/75 px-3">
          <Mail color={colors.forest} size={19} strokeWidth={2} />
          <TextInput
            accessibilityLabel="Email address"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            editable={!isSubmitting}
            keyboardType="email-address"
            onChangeText={setEmail}
            placeholder="Enter your email address"
            placeholderTextColor={colors.textMuted}
            returnKeyType="next"
            className="min-h-[54px] flex-1 pl-2 text-sm text-text"
            style={authStyles.inlineInput}
            textContentType="emailAddress"
            value={email}
          />
        </View>

        <View
          className="mt-3 flex-row items-center rounded-2xl border border-white/80 bg-white/75 px-3"
          style={styles.passwordRow}
        >
          <LockKeyhole color={colors.forest} size={19} strokeWidth={2} />
          <TextInput
            accessibilityLabel="Password"
            autoCapitalize="none"
            autoComplete="password"
            editable={!isSubmitting}
            onChangeText={setPassword}
            onSubmitEditing={handleLogin}
            placeholder="Enter your password"
            placeholderTextColor={colors.textMuted}
            returnKeyType="go"
            secureTextEntry
            className="min-h-[54px] flex-1 pl-2 text-sm text-text"
            style={authStyles.inlineInput}
            textContentType="password"
            value={password}
          />
        </View>

        {errorMessage ? (
          <Text accessibilityRole="alert" style={authStyles.error}>
            {errorMessage}
          </Text>
        ) : null}

        <View testID="login-button-frame" style={styles.loginButtonFrame}>
          <Pressable
            cssInterop={false}
            accessibilityRole="button"
            accessibilityLabel="Log In"
            accessibilityState={{ disabled: isSubmitting }}
            disabled={isSubmitting}
            onPress={handleLogin}
            style={({ pressed }) => [
              styles.loginButton,
              pressed && !isSubmitting && authStyles.submitPressed,
              isSubmitting && authStyles.submitDisabled,
            ]}
          >
            {isSubmitting ? (
              <ActivityIndicator color={colors.surface} />
            ) : (
              <Text style={styles.loginButtonText}>Log In</Text>
            )}
          </Pressable>
        </View>

        <View style={styles.registerPrompt}>
          <Text className="text-sm text-white/85">New to AgriTrack?</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Create account"
            disabled={isSubmitting}
            accessibilityState={{ disabled: isSubmitting }}
            onPress={onOpenRegister}
            hitSlop={8}
            className="min-h-11 justify-center px-1"
          >
            <Text className="text-sm font-extrabold text-sage-bright underline">
              Create an account
            </Text>
          </Pressable>
        </View>
      </View>
    </AuthScreenLayout>
  );
}

const styles = StyleSheet.create({
  form: {
    width: '100%',
  },
  passwordRow: {
    marginBottom: 0,
  },
  loginButtonFrame: {
    width: '100%',
    height: 56,
    marginTop: 16,
    overflow: 'hidden',
    borderRadius: radii.lg,
    backgroundColor: colors.primary,
    flexShrink: 0,
  },
  loginButton: {
    width: '100%',
    height: 56,
    minHeight: 56,
    flex: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.primary,
  },
  loginButtonText: {
    width: '100%',
    color: colors.surface,
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 20,
    textAlign: 'center',
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  registerPrompt: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
});

export default LoginScreen;
