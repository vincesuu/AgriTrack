import PhotoBackground from '../components/PhotoBackground';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import LogIn from 'lucide-react-native/icons/log-in';
import Sprout from 'lucide-react-native/icons/sprout';
import UserRoundPlus from 'lucide-react-native/icons/user-round-plus';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radii, spacing } from '../constants/theme';

type AuthEntryScreenProps = {
  mode: 'welcome' | 'choice';
  onOpenLogin: () => void;
  onOpenRegister: () => void;
  initialError?: string | null;
};

function AuthEntryScreen({
  mode,
  onOpenLogin,
  onOpenRegister,
  initialError,
}: AuthEntryScreenProps) {
  const isWelcome = mode === 'welcome';

  return (
    <PhotoBackground
      source={require('../assets/auth/auth-entry-bohol-rice-fields.jpg')}
      resizeMode="cover"
      style={styles.background}
    >
      <View pointerEvents="none" style={styles.scrim} />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          className="flex-1"
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.main}>
            <View style={styles.brand}>
              <View style={styles.brandMark}>
                <Sprout color={colors.cream} size={38} strokeWidth={2.1} />
              </View>
              <Text className="mt-2 text-[38px] font-extrabold tracking-tight text-white">
                AgriTrack
              </Text>
              <Text className="mt-1 text-[10px] font-extrabold tracking-[2px] text-cream">
                MADE FOR BOHOL FARMS
              </Text>
            </View>

            <View style={styles.message}>
              <Text className="text-center text-[28px] font-extrabold leading-9 tracking-tight text-white">
                {isWelcome
                  ? 'A better way to grow.'
                  : 'Welcome back to your farm'}
              </Text>
              <Text className="mt-3 text-center text-base leading-6 text-white">
                Smarter farm records for Bohol’s farmers.
              </Text>
              <Text className="mt-2 text-center text-sm leading-5 text-white/90">
                Track your crops, plan your harvest, and grow a more productive
                farm.
              </Text>
            </View>

            {initialError ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {initialError}
              </Text>
            ) : null}
          </View>

          <View style={styles.actions}>
            <Pressable
              cssInterop={false}
              accessibilityRole="button"
              accessibilityLabel="Log In"
              onPress={onOpenLogin}
              style={({ pressed }) => [
                styles.loginButton,
                pressed && styles.primaryPressed,
              ]}
            >
              <LogIn color={colors.surface} size={20} strokeWidth={2.4} />
              <Text
                style={styles.actionText}
                className="text-base font-extrabold text-white"
              >
                Log in to my farm records
              </Text>
            </Pressable>
            <Pressable
              cssInterop={false}
              accessibilityRole="button"
              accessibilityLabel="Sign Up / Create account"
              onPress={onOpenRegister}
              style={({ pressed }) => [
                styles.registerButton,
                pressed && styles.secondaryPressed,
              ]}
            >
              <UserRoundPlus
                color={colors.forest}
                size={21}
                strokeWidth={2.2}
              />
              <Text
                style={styles.actionText}
                className="text-base font-extrabold text-forest"
              >
                Create my AgriTrack account
              </Text>
            </Pressable>
            <Text className="pt-1 text-center text-[9px] font-medium text-white/75">
              Photo by Øyvind Holmstad · CC BY-SA 4.0
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </PhotoBackground>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
    backgroundColor: colors.forest,
  },
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(11, 34, 22, 0.30)',
  },
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  content: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
  main: {
    alignItems: 'center',
  },
  brand: {
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  brandMark: {
    width: 72,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.65)',
    borderRadius: radii.xl,
    backgroundColor: 'rgba(24,62,41,0.55)',
  },
  message: {
    width: '100%',
    marginTop: 34,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.38)',
    borderRadius: 24,
    backgroundColor: 'rgba(16,41,31,0.62)',
    shadowColor: colors.forestDeep,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 14,
    elevation: 3,
  },
  actions: {
    gap: spacing.md,
    marginTop: spacing.xl,
  },
  loginButton: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.45)',
    borderRadius: radii.xl,
    backgroundColor: colors.primaryDark,
    shadowColor: colors.forestDeep,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.24,
    shadowRadius: 10,
    elevation: 5,
  },
  registerButton: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.84)',
    borderRadius: radii.xl,
    backgroundColor: 'rgba(247,242,230,0.94)',
  },
  actionText: {
    flexShrink: 1,
    textAlign: 'center',
  },
  primaryPressed: {
    backgroundColor: colors.forestDeep,
  },
  secondaryPressed: {
    backgroundColor: colors.sage,
  },
  error: {
    width: '100%',
    marginTop: spacing.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.48)',
    borderRadius: radii.lg,
    backgroundColor: 'rgba(255,248,241,0.94)',
    color: colors.danger,
    fontSize: 14,
    lineHeight: 21,
  },
});

export default AuthEntryScreen;
