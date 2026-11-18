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
  const [errorMessage, setErrorMessage] = useState<string | null>(
    initialError ?? null,
  );

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setErrorMessage('Enter your email address and password.');
      return;
    }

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
      setIsSubmitting(false);
    }
  };

  return (
    <AuthScreenLayout
      title="Welcome back"
      subtitle="Sign in to stay connected with your farm in Bohol."
      prompt="New to AgriTrack?"
      actionLabel="Create account"
      onAction={onOpenRegister}
      onBackToEntry={onBackToEntry}
      hideFooter
    >
      <View
        className="rounded-[24px] border border-line bg-surface shadow-sm"
        style={authStyles.loginCard}
      >
        <Text style={authStyles.label}>Email address</Text>
        <TextInput
          accessibilityLabel="Email address"
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          editable={!isSubmitting}
          keyboardType="email-address"
          onChangeText={setEmail}
          placeholder="name@example.com"
          placeholderTextColor={colors.textMuted}
          returnKeyType="next"
          className="min-h-14 rounded-2xl border border-line bg-surface-muted px-4 text-text"
          style={[authStyles.input, styles.emailInput]}
          textContentType="emailAddress"
          value={email}
        />

        <Text style={authStyles.label}>Password</Text>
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
          className="min-h-14 rounded-2xl border border-line bg-surface-muted px-4 text-text"
          style={[authStyles.input, styles.passwordInput]}
          textContentType="password"
          value={password}
        />

        {errorMessage ? (
          <Text accessibilityRole="alert" style={authStyles.error}>
            {errorMessage}
          </Text>
        ) : null}

        <View testID="login-button-frame" style={styles.loginButtonFrame}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Log In"
            accessibilityState={{ disabled: isSubmitting }}
            disabled={isSubmitting}
            onPress={handleLogin}
            style={({ pressed }) => [
              styles.loginButton,
              pressed && !isSubmitting && styles.loginButtonPressed,
              isSubmitting && styles.loginButtonDisabled,
            ]}
          >
            {isSubmitting ? (
              <ActivityIndicator color={colors.surface} />
            ) : (
              <Text style={[authStyles.submitText, styles.loginButtonText]}>
                Log In
              </Text>
            )}
          </Pressable>
        </View>
        <View style={styles.registerPrompt}>
          <Text className="text-sm text-muted">New to AgriTrack?</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Create account"
            onPress={onOpenRegister}
            hitSlop={8}
            style={styles.registerAction}
          >
            <Text className="text-sm font-extrabold text-primary">
              Create account
            </Text>
          </Pressable>
        </View>
      </View>
    </AuthScreenLayout>
  );
}

const styles = StyleSheet.create({
  emailInput: {
    marginBottom: 14,
  },
  passwordInput: {
    marginBottom: 0,
  },
  loginButtonFrame: {
    width: '100%',
    height: 56,
    marginTop: 18,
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
  loginButtonPressed: {
    backgroundColor: colors.primaryDark,
  },
  loginButtonDisabled: {
    opacity: 0.65,
  },
  loginButtonText: {
    width: '100%',
    alignSelf: 'center',
    textAlign: 'center',
  },
  registerPrompt: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    marginTop: 14,
  },
  registerAction: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
});

export default LoginScreen;
