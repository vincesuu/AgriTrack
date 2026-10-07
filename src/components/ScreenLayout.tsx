import type { PropsWithChildren } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, typography } from '../constants/theme';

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

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        showsVerticalScrollIndicator={false}>
        <View
          style={[
            styles.header,
            isHome && styles.homeHeader,
          ]}>
          {greeting ? (
            <Text
              style={[
                styles.greeting,
                isHome && styles.homeGreeting,
              ]}>
              {greeting}
            </Text>
          ) : null}
          <Text
            style={[
              styles.title,
              isHome && styles.homeTitle,
            ]}>
            {title}
          </Text>
          <Text
            style={[
              styles.subtitle,
              isHome && styles.homeSubtitle,
            ]}>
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
    marginBottom: spacing.xl,
    paddingHorizontal: spacing.xs,
    paddingTop: spacing.sm,
  },
  greeting: {
    marginBottom: spacing.xs,
    color: colors.primary,
    fontSize: typography.small,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  homeGreeting: {
    color: colors.sageDark,
    fontSize: typography.caption,
    letterSpacing: 0.8,
  },
  title: {
    color: colors.text,
    fontSize: typography.title,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  homeTitle: {
    maxWidth: 300,
    color: colors.text,
    fontSize: 30,
    fontWeight: '800',
    lineHeight: 36,
    letterSpacing: -0.8,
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
    color: colors.textMuted,
  },
});

export default ScreenLayout;
