import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ArrowRight, MapPin, Sprout } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import FarmIllustration from '../components/FarmIllustration';
import { colors, spacing } from '../constants/theme';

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
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View className="gap-4">
          <View className="relative overflow-hidden rounded-[32px] border border-white/10 bg-forest-deep p-4 shadow-xl">
            <View
              pointerEvents="none"
              className="absolute -right-12 -top-14 h-44 w-44 rounded-full border border-white/10 bg-white/5"
            />
            <View
              pointerEvents="none"
              className="absolute -bottom-16 -left-12 h-36 w-36 rounded-full border border-sage-bright/10 bg-sage-bright/5"
            />

            <View className="relative flex-row items-center gap-3">
              <View className="h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10">
                <Sprout color={colors.sageBright} size={24} strokeWidth={2.1} />
              </View>
              <View>
                <Text className="text-xl font-extrabold tracking-tight text-white">
                  AgriTrack
                </Text>
                <Text className="mt-0.5 text-[9px] font-extrabold tracking-[1.4px] text-sage-bright">
                  MADE FOR BOHOL FARMS
                </Text>
              </View>
            </View>

            <View className="relative mt-4 overflow-hidden rounded-[24px] border border-white/20">
              <FarmIllustration variant="entry" />
              <View
                pointerEvents="none"
                className="absolute inset-0 bg-forest/10"
              />
              <View className="absolute bottom-3 left-3 flex-row items-center gap-2 rounded-full border border-white/25 bg-forest-deep/80 px-3 py-2">
                <MapPin color={colors.sageBright} size={13} />
                <Text className="text-[10px] font-bold tracking-wide text-white">
                  BOHOL · PHILIPPINES
                </Text>
              </View>
            </View>

            <View className="relative mt-4">
              <Text className="mb-2 text-[10px] font-extrabold tracking-[1.6px] text-sage-bright">
                {isWelcome ? 'GROW WITH CONFIDENCE' : 'YOUR FARM, IN FOCUS'}
              </Text>
              <Text className="text-[32px] font-extrabold leading-[38px] tracking-tight text-white">
                {isWelcome ? 'A better way to grow.' : 'Welcome to AgriTrack'}
              </Text>
              <Text className="mt-2 text-sm leading-5 text-white/70">
                {isWelcome
                  ? 'Simple farm management for the people growing Bohol.'
                  : 'Manage your farm with tools made for local growers.'}
              </Text>
            </View>
          </View>

          {initialError ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {initialError}
            </Text>
          ) : null}

          <View className="gap-3">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Log In"
              onPress={onOpenLogin}
              className="min-h-[58px] flex-row items-center justify-center gap-2 rounded-[18px] bg-primary shadow-md"
              style={({ pressed }) => pressed && styles.buttonPressed}
            >
              <Text className="text-base font-extrabold text-white">
                Log In
              </Text>
              <ArrowRight color={colors.surface} size={18} strokeWidth={2.3} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Sign Up / Create account"
              onPress={onOpenRegister}
              className="min-h-[58px] flex-row items-center justify-center gap-2 rounded-[18px] border border-primary/25 bg-surface shadow-sm"
              style={({ pressed }) => pressed && styles.secondaryPressed}
            >
              <View className="items-center">
                <Text className="text-base font-extrabold text-forest">
                  Sign Up
                </Text>
                <Text className="text-[10px] font-semibold tracking-wide text-muted">
                  CREATE ACCOUNT
                </Text>
              </View>
              <ArrowRight color={colors.primary} size={18} strokeWidth={2.2} />
            </Pressable>
          </View>
        </View>

        <Text className="pt-3 text-center text-xs font-medium text-muted">
          Thoughtfully made for local farmers
        </Text>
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
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  buttonPressed: {
    backgroundColor: colors.primaryDark,
  },
  secondaryPressed: {
    backgroundColor: colors.primarySoft,
  },
  error: {
    padding: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(140, 81, 71, 0.18)',
    borderRadius: 16,
    backgroundColor: '#F8F1EA',
    color: colors.danger,
    fontSize: 14,
    lineHeight: 21,
  },
});

export default AuthEntryScreen;
