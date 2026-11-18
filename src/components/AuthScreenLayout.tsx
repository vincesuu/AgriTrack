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
  hideFooter?: boolean;
}>;

function AuthScreenLayout({
  title,
  subtitle,
  prompt,
  actionLabel,
  onAction,
  onBackToEntry,
  hideFooter = false,
  children,
}: AuthScreenLayoutProps) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={[
            styles.content,
            hideFooter && styles.flowContent,
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={
            Platform.OS === 'ios' ? 'interactive' : 'on-drag'
          }
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.mainContent}>
            <View className="relative overflow-hidden rounded-[30px] border border-white/10 bg-forest-deep p-4 shadow-xl">
              <View
                pointerEvents="none"
                className="absolute -right-10 -top-14 h-40 w-40 rounded-full border border-white/10 bg-white/5"
              />
              <View className="relative flex-row items-center justify-between">
                <View className="flex-row items-center gap-3">
                  <View className="h-10 w-10 items-center justify-center rounded-2xl border border-white/15 bg-white/10">
                    <Sprout
                      color={colors.sageBright}
                      size={22}
                      strokeWidth={2}
                    />
                  </View>
                  <View>
                    <Text className="text-lg font-extrabold tracking-tight text-white">
                      AgriTrack
                    </Text>
                    <Text className="mt-0.5 text-[9px] font-extrabold tracking-[1.2px] text-sage-bright">
                      BOHOL FARM MANAGEMENT
                    </Text>
                  </View>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Back to sign in options"
                  onPress={onBackToEntry}
                  hitSlop={8}
                  className="h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/10"
                >
                  <ChevronLeft color={colors.surface} size={22} />
                </Pressable>
              </View>

              <View className="relative mt-3 overflow-hidden rounded-[22px] border border-white/20">
                <FarmIllustration variant="auth" />
                <View
                  pointerEvents="none"
                  className="absolute inset-0 bg-forest/10"
                />
              </View>

              <View className="relative mt-4">
                <Text className="text-[10px] font-extrabold tracking-[1.5px] text-sage-bright">
                  YOUR FARM, IN FOCUS
                </Text>
                <Text className="mt-1 text-[27px] font-extrabold leading-9 tracking-tight text-white">
                  {title}
                </Text>
                <Text className="mt-1 text-sm leading-5 text-white/70">
                  {subtitle}
                </Text>
              </View>
            </View>

            <View className="mt-4">{children}</View>
          </View>

          {!hideFooter ? (
            <View className="flex-row flex-wrap items-center justify-center gap-1 rounded-2xl border border-line bg-surface px-4 py-3">
              <Text className="text-sm text-muted">{prompt}</Text>
              <Pressable
                accessibilityRole="button"
                onPress={onAction}
                hitSlop={8}
                className="min-h-11 justify-center px-1"
              >
                <Text className="text-sm font-extrabold text-primary">
                  {actionLabel}
                </Text>
              </Pressable>
            </View>
          ) : null}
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
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  mainContent: {
    flexShrink: 0,
  },
  flowContent: {
    justifyContent: 'flex-start',
  },
});

export const authStyles = StyleSheet.create({
  form: {
    paddingVertical: spacing.xs,
  },
  loginCard: {
    alignItems: 'stretch',
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.xl,
    backgroundColor: colors.surface,
  },
  fieldGroup: {
    alignItems: 'stretch',
    marginTop: spacing.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.xl,
    backgroundColor: colors.surface,
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 1,
  },
  groupTitle: {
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
    minHeight: 56,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceMuted,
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
    width: '100%',
    minHeight: 56,
    height: 56,
    flexShrink: 0,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.primary,
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 3,
  },
  submitPressed: {
    backgroundColor: colors.primaryDark,
  },
  submitDisabled: {
    opacity: 0.65,
  },
  submitText: {
    color: colors.surface,
    fontSize: typography.body,
    fontWeight: '800',
  },
});

export default AuthScreenLayout;
