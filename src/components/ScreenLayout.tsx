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
  const isWeather = variant === 'weather';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-grow bg-background pb-10">
          <View
            className={
              isWeather
                ? 'mx-5 mb-3 mt-4'
                : 'relative mx-5 mb-5 mt-4 overflow-hidden rounded-[26px] border border-white/15 bg-forest-deep px-5 pb-5 pt-4 shadow-md'
            }
          >
            <View className="relative">
              {greeting ? (
                <Text
                  className={[
                    'mb-1.5 text-[9px] font-extrabold tracking-[1.5px]',
                    isWeather ? 'text-sage' : 'text-sage-bright',
                  ].join(' ')}
                >
                  {greeting}
                </Text>
              ) : null}
              <Text
                className={[
                  'font-extrabold tracking-tight',
                  isWeather
                    ? 'text-[22px] text-forest-deep'
                    : 'text-[25px] text-white',
                ].join(' ')}
              >
                {title}
              </Text>
              <Text
                className={[
                  'mt-1 max-w-[320px] text-[13px] leading-[19px]',
                  isWeather ? 'text-muted' : 'text-white/75',
                ].join(' ')}
              >
                {subtitle}
              </Text>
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
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
  },
});

export default ScreenLayout;
