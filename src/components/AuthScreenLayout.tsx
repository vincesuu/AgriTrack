import type { PropsWithChildren } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ChevronLeft, Sprout } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radii, spacing, typography } from '../constants/theme';
import FarmIllustration from './FarmIllustration';

type AuthScreenLayoutProps = PropsWithChildren<{
  title: string;
  subtitle: string;
  prompt: string;
  actionLabel: string;
  onAction: () => void;
  onBackToEntry: () => void;
}>;

function AuthScreenLayout({
  title,
  subtitle,
  prompt,
  actionLabel,
  onAction,
  onBackToEntry,
  children,
}: AuthScreenLayoutProps) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.topBar}>
            <View style={styles.branding}>
              <View style={styles.brandIcon}>
                <Sprout color={colors.surface} size={23} strokeWidth={2} />
              </View>
              <View style={styles.brandCopy}>
                <Text style={styles.brand}>AgriTrack</Text>
                <Text style={styles.brandLocation}>BOHOL FARM MANAGEMENT</Text>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back to sign in options"
              onPress={onBackToEntry}
              hitSlop={8}
              style={styles.backButton}>
              <ChevronLeft color={colors.primary} size={22} />
            </Pressable>
          </View>
          <FarmIllustration variant="compact" />
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </View>
          {children}
          <View style={styles.footer}>
            <Text style={styles.prompt}>{prompt}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={onAction}
              hitSlop={8}>
              <Text style={styles.action}>{actionLabel}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  branding: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  brandIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: colors.primary,
  },
  backButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
  },
  brandCopy: {
    paddingRight: spacing.xs,
  },
  header: {
    marginTop: spacing.xl,
    marginBottom: spacing.lg,
  },
  brand: {
    color: colors.text,
    fontSize: typography.subtitle,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  brandLocation: {
    marginTop: 2,
    color: colors.sageDark,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  title: {
    color: colors.text,
    fontSize: 27,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  subtitle: {
    marginTop: spacing.sm,
    color: colors.textMuted,
    fontSize: typography.body,
    lineHeight: 22,
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.xs,
    marginTop: spacing.xl,
    paddingTop: spacing.md,
  },
  prompt: {
    color: colors.textMuted,
    fontSize: typography.small,
  },
  action: {
    color: colors.primary,
    fontSize: typography.small,
    fontWeight: '700',
  },
});

export const authStyles = StyleSheet.create({
  form: {
    paddingVertical: spacing.xs,
  },
  fieldGroup: {
    paddingTop: spacing.md,
    marginTop: spacing.xs,
  },
  groupTitle: {
    marginBottom: spacing.sm,
    color: colors.sageDark,
    fontSize: typography.caption,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  label: {
    marginBottom: spacing.xs,
    color: colors.text,
    fontSize: typography.small,
    fontWeight: '600',
  },
  input: {
    minHeight: 54,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: '#E5EAE3',
    borderRadius: radii.md,
    backgroundColor: '#F6F8F5',
    color: colors.text,
    fontSize: typography.small,
  },
  error: {
    marginBottom: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(140, 81, 71, 0.18)',
    borderRadius: radii.md,
    backgroundColor: 'rgba(242, 236, 227, 0.82)',
    color: colors.danger,
    fontSize: typography.small,
    lineHeight: 21,
  },
  confirmation: {
    marginBottom: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(66, 107, 67, 0.18)',
    borderRadius: radii.md,
    backgroundColor: 'rgba(229, 238, 228, 0.86)',
    color: colors.success,
    fontSize: typography.small,
    lineHeight: 21,
  },
  submitButton: {
    minHeight: 58,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: '#17652D',
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 9,
    elevation: 2,
  },
  submitPressed: {
    backgroundColor: colors.primaryDark,
  },
  submitDisabled: {
    opacity: 0.65,
  },
  submitText: {
    color: colors.surface,
    fontSize: typography.small,
    fontWeight: '700',
  },
});

export default AuthScreenLayout;
