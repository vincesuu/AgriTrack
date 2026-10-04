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
import { Sprout } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radii, spacing, typography } from '../constants/theme';

type AuthScreenLayoutProps = PropsWithChildren<{
  title: string;
  subtitle: string;
  prompt: string;
  actionLabel: string;
  onAction: () => void;
}>;

function AuthScreenLayout({
  title,
  subtitle,
  prompt,
  actionLabel,
  onAction,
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
          <View style={styles.branding}>
            <View style={styles.brandIcon}>
              <Sprout color={colors.sageBright} size={25} strokeWidth={1.9} />
            </View>
            <View style={styles.brandCopy}>
              <Text style={styles.brand}>AgriTrack</Text>
              <Text style={styles.brandLocation}>BOHOL · FARM MANAGEMENT</Text>
            </View>
          </View>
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
    paddingTop: spacing.xl,
    paddingBottom: spacing.section,
  },
  branding: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.md,
    marginBottom: spacing.xl,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    borderRadius: radii.lg,
    backgroundColor: colors.forest,
  },
  brandIcon: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(220, 233, 216, 0.22)',
    borderRadius: radii.md,
    backgroundColor: 'rgba(220, 233, 216, 0.12)',
  },
  brandCopy: {
    paddingRight: spacing.xs,
  },
  header: {
    marginBottom: spacing.xl,
  },
  brand: {
    color: colors.surface,
    fontSize: typography.subtitle,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  brandLocation: {
    marginTop: 2,
    color: colors.sageBright,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  title: {
    color: colors.text,
    fontSize: typography.title,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  subtitle: {
    marginTop: spacing.sm,
    color: colors.textMuted,
    fontSize: typography.body,
    lineHeight: 23,
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.xs,
    marginTop: spacing.xl,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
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
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceGlass,
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
    elevation: 2,
  },
  fieldGroup: {
    paddingTop: spacing.md,
    marginTop: spacing.xs,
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
  label: {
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
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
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
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xs,
    borderRadius: radii.lg,
    backgroundColor: colors.forest,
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
