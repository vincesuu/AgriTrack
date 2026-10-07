import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Sprout } from 'lucide-react-native';
import FarmIllustration from '../components/FarmIllustration';
import { colors, radii, spacing, typography } from '../constants/theme';

type AuthEntryScreenProps = {
  mode: 'welcome' | 'choice';
  onGetStarted: () => void;
  onOpenLogin: () => void;
  onOpenRegister: () => void;
  initialError?: string | null;
};

function AuthEntryScreen({
  mode,
  onGetStarted,
  onOpenLogin,
  onOpenRegister,
  initialError,
}: AuthEntryScreenProps) {
  const isWelcome = mode === 'welcome';

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        <View style={styles.branding}>
          <View style={styles.brandIcon}>
            <Sprout color={colors.surface} size={24} strokeWidth={2.1} />
          </View>
          <View>
            <Text style={styles.brand}>AgriTrack</Text>
            <Text style={styles.brandLocation}>MADE FOR BOHOL FARMS</Text>
          </View>
        </View>

        <FarmIllustration variant={isWelcome ? 'hero' : 'compact'} />

        <View style={styles.copy}>
          <Text style={styles.eyebrow}>
            {isWelcome ? 'GROW WITH CONFIDENCE' : 'YOUR FARM, IN FOCUS'}
          </Text>
          <Text style={styles.title}>
            {isWelcome
              ? 'A better way to grow.'
              : 'Welcome to AgriTrack'}
          </Text>
          <Text style={styles.subtitle}>
            {isWelcome
              ? 'Simple farm management for the people growing Bohol.'
              : 'Choose how you would like to continue.'}
          </Text>
        </View>

        {initialError ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {initialError}
          </Text>
        ) : null}

        {isWelcome ? (
          <Pressable
            accessibilityRole="button"
            onPress={onGetStarted}
            style={({ pressed }) => [
              styles.primaryButton,
              pressed && styles.buttonPressed,
            ]}>
            <Text style={styles.primaryButtonText}>Get Started</Text>
          </Pressable>
        ) : (
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={onOpenLogin}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && styles.buttonPressed,
              ]}>
              <Text style={styles.primaryButtonText}>Sign In</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={onOpenRegister}
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed && styles.secondaryPressed,
              ]}>
              <Text style={styles.secondaryButtonText}>Create Account</Text>
            </Pressable>
          </View>
        )}

        <Text style={styles.footer}>Thoughtfully made for local farmers</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  branding: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  brandIcon: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: colors.primary,
  },
  brand: {
    color: colors.text,
    fontSize: typography.subtitle,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  brandLocation: {
    marginTop: 3,
    color: colors.sageDark,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  copy: {
    marginTop: spacing.xxl,
    marginBottom: spacing.xxl,
  },
  eyebrow: {
    marginBottom: spacing.sm,
    color: colors.sageDark,
    fontSize: typography.caption,
    fontWeight: '800',
    letterSpacing: 1.3,
  },
  title: {
    color: colors.text,
    fontSize: typography.display,
    fontWeight: '800',
    letterSpacing: -1.2,
    lineHeight: 42,
  },
  subtitle: {
    marginTop: spacing.md,
    color: colors.textMuted,
    fontSize: typography.body,
    lineHeight: 24,
  },
  actions: {
    gap: spacing.md,
  },
  primaryButton: {
    minHeight: 58,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: '#17652D',
  },
  buttonPressed: {
    backgroundColor: colors.primaryDark,
  },
  primaryButtonText: {
    color: colors.surface,
    fontSize: typography.body,
    fontWeight: '700',
  },
  secondaryButton: {
    minHeight: 58,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
  },
  secondaryPressed: {
    backgroundColor: colors.primarySoft,
  },
  secondaryButtonText: {
    color: colors.primary,
    fontSize: typography.body,
    fontWeight: '700',
  },
  footer: {
    marginTop: 'auto',
    paddingTop: spacing.xxl,
    color: colors.textMuted,
    fontSize: typography.caption,
    textAlign: 'center',
  },
  error: {
    marginBottom: spacing.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(140, 81, 71, 0.18)',
    borderRadius: radii.md,
    backgroundColor: '#F8F1EA',
    color: colors.danger,
    fontSize: typography.small,
    lineHeight: 21,
  },
});

export default AuthEntryScreen;
