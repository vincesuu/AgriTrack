import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import AuthScreenLayout, { authStyles } from '../components/AuthScreenLayout';
import { colors } from '../constants/theme';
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
  const [errorMessage, setErrorMessage] = useState<string | null>(initialError ?? null);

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
      actionLabel="Create an account"
      onAction={onOpenRegister}
      onBackToEntry={onBackToEntry}>
      <View style={authStyles.form}>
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
          style={authStyles.input}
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
          style={authStyles.input}
          textContentType="password"
          value={password}
        />

        {errorMessage ? (
          <Text accessibilityRole="alert" style={authStyles.error}>
            {errorMessage}
          </Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: isSubmitting }}
          disabled={isSubmitting}
          onPress={handleLogin}
          style={({ pressed }) => [
            authStyles.submitButton,
            pressed && !isSubmitting && authStyles.submitPressed,
            isSubmitting && authStyles.submitDisabled,
          ]}>
          {isSubmitting ? (
            <ActivityIndicator color={colors.surface} />
          ) : (
            <Text style={authStyles.submitText}>Sign in</Text>
          )}
        </Pressable>
      </View>
    </AuthScreenLayout>
  );
}

export default LoginScreen;
