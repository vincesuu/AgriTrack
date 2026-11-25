import PhotoBackground from './PhotoBackground';
import type { PropsWithChildren } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import Sprout from 'lucide-react-native/icons/sprout';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radii, spacing, typography } from '../constants/theme';

type AuthScreenLayoutProps = PropsWithChildren<{
  title: string;
  subtitle: string;
  prompt: string;
  actionLabel: string;
  onAction: () => void;
  onBackToEntry: () => void;
  backgroundSource: ImageSourcePropType;
  hideFooter?: boolean;
  busy?: boolean;
}>;

function AuthScreenLayout({
  title,
  subtitle,
  prompt,
  actionLabel,
  onAction,
  onBackToEntry,
  backgroundSource,
  hideFooter = false,
  busy = false,
  children,
}: AuthScreenLayoutProps) {
  return (
    <PhotoBackground
      source={backgroundSource}
      resizeMode="cover"
      style={styles.background}
      imageStyle={styles.backgroundImage}
    >
      <View pointerEvents="none" style={styles.scrim} />
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            className="flex-1"
            contentContainerStyle={[
              styles.content,
              hideFooter ? styles.loginContent : styles.registerContent,
            ]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={
              Platform.OS === 'ios' ? 'interactive' : 'on-drag'
            }
            showsVerticalScrollIndicator={false}
          >
            <View
              style={[
                styles.page,
                hideFooter ? styles.loginPage : styles.registerPage,
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back to sign in options"
                onPress={onBackToEntry}
                disabled={busy}
                accessibilityState={{ disabled: busy }}
                hitSlop={8}
                className="h-11 w-11 items-center justify-center rounded-full border border-white/70 bg-cream/85"
                style={[
                  styles.backButton,
                  hideFooter && styles.loginBackButton,
                ]}
              >
                <ChevronLeft color={colors.forest} size={22} />
              </Pressable>

              <View
                className="rounded-[28px] border border-white/20 bg-forest-deep/90 px-5 pb-5 shadow-xl"
                style={[
                  styles.card,
                  hideFooter ? styles.loginCard : styles.registerCard,
                ]}
              >
                <View style={styles.logoBadge}>
                  <Sprout color={colors.primary} size={28} strokeWidth={2.2} />
                </View>
                <Text
                  className="text-center text-[26px] font-extrabold tracking-tight text-white"
                  style={styles.title}
                >
                  {title}
                </Text>
                <Text
                  className="mt-1 text-center text-sm leading-5 text-white/75"
                  style={styles.subtitle}
                >
                  {subtitle}
                </Text>

                <View style={styles.formContent}>{children}</View>
                {!hideFooter ? (
                  <View style={styles.footer}>
                    <View style={styles.divider}>
                      <View style={styles.dividerLine} />
                      <Sprout color={colors.leaf} size={17} strokeWidth={2.2} />
                      <View style={styles.dividerLine} />
                    </View>
                    <View style={styles.footerPrompt}>
                      <Text className="text-sm text-white/85">{prompt}</Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={actionLabel}
                        onPress={onAction}
                        disabled={busy}
                        accessibilityState={{ disabled: busy }}
                        hitSlop={8}
                        className="min-h-11 justify-center px-1"
                      >
                        <Text className="text-sm font-extrabold text-sage-bright underline">
                          {actionLabel}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}
              </View>
              <Text className="mt-3 text-center text-[9px] font-medium text-white/75">
                Field photos by Øyvind Holmstad · CC BY-SA 4.0
              </Text>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </PhotoBackground>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
    backgroundColor: colors.forest,
  },
  backgroundImage: {
    opacity: 1,
  },
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(13, 35, 24, 0.42)',
  },
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  flex: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  loginContent: {
    justifyContent: 'flex-start',
  },
  registerContent: {
    justifyContent: 'flex-start',
  },
  page: {
    flexGrow: 1,
  },
  loginPage: {
    paddingTop: 78,
  },
  registerPage: {
    paddingTop: 52,
  },
  backButton: {
    zIndex: 2,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.72)',
    backgroundColor: 'rgba(247,242,230,0.88)',
  },
  loginBackButton: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  card: {
    width: '100%',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.76)',
    borderRadius: 28,
    backgroundColor: 'rgba(16,41,31,0.91)',
    shadowColor: colors.forestDeep,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 8,
  },
  loginCard: {
    paddingTop: 48,
  },
  registerCard: {
    marginTop: spacing.lg,
    paddingTop: 46,
  },
  logoBadge: {
    position: 'absolute',
    top: -29,
    left: '50%',
    width: 58,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -29,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.86)',
    borderRadius: radii.pill,
    backgroundColor: colors.cream,
  },
  title: {
    color: colors.surface,
    fontSize: 26,
    fontWeight: '800',
    lineHeight: 32,
  },
  subtitle: {
    color: 'rgba(255,255,255,0.76)',
    fontSize: typography.small,
    lineHeight: 20,
  },
  formContent: {
    marginTop: spacing.lg,
  },
  footer: {
    marginTop: spacing.sm,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
  },
  dividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.24)',
  },
  footerPrompt: {
    alignItems: 'center',
    marginTop: spacing.xs,
  },
});

export const authStyles = StyleSheet.create({
  form: {
    width: '100%',
  },
  inputRow: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.88)',
    borderRadius: radii.lg,
    backgroundColor: 'rgba(255,255,255,0.73)',
  },
  inlineInput: {
    flex: 1,
    minHeight: 52,
    paddingVertical: 0,
    color: colors.text,
    fontSize: typography.small,
  },
  error: {
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(140, 81, 71, 0.24)',
    borderRadius: radii.md,
    backgroundColor: 'rgba(255,248,241,0.94)',
    color: colors.danger,
    fontSize: typography.small,
    lineHeight: 21,
  },
  confirmation: {
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(66, 107, 67, 0.24)',
    borderRadius: radii.md,
    backgroundColor: 'rgba(239,247,233,0.94)',
    color: colors.success,
    fontSize: typography.small,
    lineHeight: 21,
  },
  submitButton: {
    width: '100%',
    height: 56,
    minHeight: 56,
    flexShrink: 0,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.primary,
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 9,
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
    textAlign: 'center',
    textAlignVertical: 'center',
    includeFontPadding: false,
    lineHeight: 20,
  },
});

export default AuthScreenLayout;
