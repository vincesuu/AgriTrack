import type { PropsWithChildren } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radii, spacing, typography } from '../constants/theme';

type ScreenLayoutProps = PropsWithChildren<{
  title: string;
  subtitle: string;
  greeting?: string;
  variant?:
    | 'standard'
    | 'home'
    | 'farms'
    | 'crops'
    | 'activities'
    | 'more'
    | 'weather'
    | 'problems'
    | 'profile';
  keyboardShouldPersistTaps?: 'always' | 'never' | 'handled';
}>;

function ScreenLayout({
  title,
  subtitle,
  greeting,
  variant = 'standard',
  keyboardShouldPersistTaps,
  children,
}: ScreenLayoutProps) {
  const isHome = variant === 'home';
  const isFarmHero = variant === 'farms';
  const isCropHero = variant === 'crops';
  const isActivityHero = variant === 'activities';
  const isMoreHero = variant === 'more';
  const isWeatherHero = variant === 'weather';
  const isProblemsHero = variant === 'problems';
  const isProfileHero = variant === 'profile';
  const isDarkHero =
    isHome ||
    isFarmHero ||
    isCropHero ||
    isActivityHero ||
    isMoreHero ||
    isWeatherHero ||
    isProblemsHero ||
    isProfileHero;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        showsVerticalScrollIndicator={false}>
        <View style={[styles.header, isDarkHero && styles.homeHeader]}>
          {isDarkHero ? (
            <>
              <View pointerEvents="none" style={styles.heroOrb} />
              <View pointerEvents="none" style={styles.heroGlow} />
            </>
          ) : null}
          {greeting ? (
            <Text style={[styles.greeting, isDarkHero && styles.homeGreeting]}>
              {greeting}
            </Text>
          ) : null}
          <Text style={[styles.title, isDarkHero && styles.homeTitle]}>
            {title}
          </Text>
          <Text style={[styles.subtitle, isDarkHero && styles.homeSubtitle]}>
            {subtitle}
          </Text>
        </View>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  header: {
    marginBottom: spacing.xxl,
  },
  homeHeader: {
    position: 'relative',
    overflow: 'hidden',
    marginBottom: spacing.xxl,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: radii.xl,
    backgroundColor: colors.forest,
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 4,
  },
  heroOrb: {
    position: 'absolute',
    top: -66,
    right: -42,
    width: 190,
    height: 190,
    borderWidth: 1,
    borderColor: 'rgba(220, 233, 216, 0.16)',
    borderRadius: 95,
  },
  heroGlow: {
    position: 'absolute',
    right: 22,
    bottom: -75,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: 'rgba(91, 131, 91, 0.24)',
  },
  greeting: {
    marginBottom: spacing.xs,
    color: colors.primary,
    fontSize: typography.small,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  homeGreeting: {
    color: colors.sageBright,
    fontSize: typography.caption,
    letterSpacing: 1.2,
  },
  title: {
    color: colors.text,
    fontSize: typography.title,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  homeTitle: {
    maxWidth: 300,
    color: colors.surface,
    fontSize: typography.display,
    lineHeight: 42,
    letterSpacing: -1,
  },
  subtitle: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.body,
    lineHeight: 23,
  },
  homeSubtitle: {
    maxWidth: 310,
    marginTop: spacing.sm,
    color: 'rgba(255, 255, 255, 0.78)',
  },
});

export default ScreenLayout;
