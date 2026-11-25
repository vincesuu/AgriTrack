import type { PropsWithChildren } from 'react';
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ListRenderItem,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../constants/theme';

type ScreenLayoutProps<T> = PropsWithChildren<{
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
  data?: readonly T[];
  renderItem?: ListRenderItem<T>;
  keyboardShouldPersistTaps?: 'always' | 'never' | 'handled';
}>;

function ScreenLayout<T extends { id: string }>({
  title,
  subtitle,
  greeting,
  variant = 'standard',
  keyboardShouldPersistTaps,
  children,
  data,
  renderItem,
}: ScreenLayoutProps<T>) {
  const hasLightHeader = ['weather', 'activities', 'problems'].includes(variant);
  const eyebrow =
    greeting ??
    (variant === 'activities'
      ? 'FIELD JOURNAL'
      : variant === 'problems'
      ? 'CROP CARE'
      : variant === 'weather'
      ? 'FARM FORECAST'
      : undefined);
  const hasNavigationHeader = ['weather', 'problems', 'profile'].includes(
    variant,
  );

  const header = (
    <View
      className={renderItem ? 'bg-background' : 'flex-grow bg-background pb-10'}
    >
      <View
        className={
          hasLightHeader
            ? 'mx-5 mb-6 mt-5'
            : 'relative mx-5 mb-5 mt-4 overflow-hidden rounded-[26px] border border-white/15 bg-forest-deep px-5 pb-5 pt-4 shadow-md'
        }
      >
        <View className="relative">
          {eyebrow ? (
            <Text
              className={[
                'mb-1.5 text-[9px] font-extrabold tracking-[1.5px]',
                hasLightHeader ? 'text-sage' : 'text-sage-bright',
              ].join(' ')}
            >
              {eyebrow}
            </Text>
          ) : null}
          <Text
            className={[
              'font-extrabold tracking-tight',
              hasLightHeader
                ? 'text-[28px] text-forest-deep'
                : 'text-[25px] text-white',
            ].join(' ')}
          >
            {title}
          </Text>
          <Text
            className={[
              'mt-1 max-w-[320px] text-[13px] leading-[19px]',
              hasLightHeader ? 'text-muted' : 'text-white/75',
            ].join(' ')}
          >
            {subtitle}
          </Text>
        </View>
      </View>
      <View className="px-5">{children}</View>
    </View>
  );

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={hasNavigationHeader ? ['left', 'right'] : ['top', 'left', 'right']}
    >
      {renderItem ? (
        <FlatList
          data={data}
          keyExtractor={item => item.id}
          renderItem={info => (
            <View style={styles.record}>{renderItem(info)}</View>
          )}
          ListHeaderComponent={header}
          contentContainerStyle={styles.listContent}
          initialNumToRender={6}
          maxToRenderPerBatch={6}
          windowSize={7}
          keyboardShouldPersistTaps={keyboardShouldPersistTaps}
          showsVerticalScrollIndicator={false}
        />
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps={keyboardShouldPersistTaps}
          showsVerticalScrollIndicator={false}
        >
          {header}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  record: { marginHorizontal: 20, marginBottom: 12 },
  listContent: { flexGrow: 1, paddingBottom: 40 },
  content: {
    flexGrow: 1,
  },
});

export default ScreenLayout;
