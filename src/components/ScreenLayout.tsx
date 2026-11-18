import type { PropsWithChildren } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../constants/theme';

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
        className="flex-1"
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        showsVerticalScrollIndicator={false}>
        <View className="flex-grow bg-background pb-10">
          <View
            className={
              isHome
                ? 'relative -mx-5 mb-6 overflow-hidden rounded-b-[34px] bg-forest px-5 pb-7 pt-6'
                : 'relative mx-5 mb-6 mt-3 overflow-hidden rounded-[28px] border border-white/10 bg-forest px-5 py-5'
            }>
            <View
              pointerEvents="none"
              className="absolute -right-10 -top-14 h-44 w-44 rounded-full border border-white/10 bg-white/5"
            />
            <View
              pointerEvents="none"
              className="absolute -bottom-16 right-20 h-32 w-32 rounded-full border border-sage-bright/10 bg-sage-bright/5"
            />
            <View className={isHome ? 'relative px-1 pt-2' : 'relative'}>
              {greeting ? (
                <Text className="mb-2 text-[10px] font-bold tracking-[1.8px] text-sage-bright">
                  {greeting}
                </Text>
              ) : null}
              <Text
                className={
                  isHome
                    ? 'text-[32px] font-extrabold tracking-tight text-white'
                    : 'text-[28px] font-bold tracking-tight text-white'
                }>
                {title}
              </Text>
              <Text
                className={
                  isHome
                    ? 'mt-2 max-w-[310px] text-sm leading-6 text-white/70'
                    : 'mt-1 text-sm leading-5 text-white/70'
                }>
                {subtitle}
              </Text>
              <View className="mt-4 flex-row items-center gap-2">
                <View className="h-1 w-8 rounded-full bg-sage-bright" />
                <Text className="text-[9px] font-bold tracking-[1.4px] text-white/55">
                  BOHOL · FARM MANAGEMENT
                </Text>
              </View>
            </View>
          </View>
          <View className="px-5">{children}</View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.forest,
  },
  content: {
    flexGrow: 1,
  },
});

export default ScreenLayout;
