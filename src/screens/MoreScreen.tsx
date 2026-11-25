import { Pressable, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import Bug from 'lucide-react-native/icons/bug';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import CloudSun from 'lucide-react-native/icons/cloud-sun';
import CircleUserRound from 'lucide-react-native/icons/circle-user-round';
import MapPin from 'lucide-react-native/icons/map-pin';
import ScreenLayout from '../components/ScreenLayout';
import FeatureIcon from '../components/FeatureIcon';
import { colors } from '../constants/theme';
import type { MoreNavigatorParamList } from '../navigation/types';
import type { LucideIcon } from 'lucide-react-native';

type MoreNavigation = BottomTabNavigationProp<
  MoreNavigatorParamList,
  'MoreHome'
>;

const destinations: Array<{
  route: keyof Omit<MoreNavigatorParamList, 'MoreHome'>;
  title: string;
  description: string;
  icon: LucideIcon;
  tone: 'green' | 'amber' | 'danger' | 'earth';
  layout: 'wide' | 'half';
  appearance: 'dark' | 'sage' | 'earth' | 'cream';
}> = [
  {
    route: 'FarmMap',
    title: 'Farm Map',
    description: 'Explore farm locations across Bohol.',
    icon: MapPin,
    tone: 'green',
    layout: 'wide',
    appearance: 'dark',
  },
  {
    route: 'Weather',
    title: 'Weather',
    description: 'Local farm conditions and upcoming forecasts.',
    icon: CloudSun,
    tone: 'amber',
    layout: 'half',
    appearance: 'sage',
  },
  {
    route: 'Problems',
    title: 'Crop Problems',
    description: 'Track pests, diseases, deficiencies, and field issues.',
    icon: Bug,
    tone: 'danger',
    layout: 'half',
    appearance: 'earth',
  },
  {
    route: 'Profile',
    title: 'Profile',
    description: 'Your farmer information and account details.',
    icon: CircleUserRound,
    tone: 'earth',
    layout: 'wide',
    appearance: 'cream',
  },
];

function MoreScreen() {
  const navigation = useNavigation<MoreNavigation>();

  return (
    <ScreenLayout
      variant="more"
      greeting="YOUR FARM COMPANION"
      title="More"
      subtitle="Useful tools for conditions in the field, crop health, and your account."
      keyboardShouldPersistTaps="handled"
    >
      <View className="flex-row flex-wrap justify-between gap-y-3">
        {destinations.map(destination => (
          <Pressable
            key={destination.route}
            accessibilityRole="button"
            accessibilityLabel={`${destination.title}. ${destination.description}`}
            accessibilityHint={`Opens ${destination.title}`}
            onPress={() => navigation.navigate(destination.route)}
            className={[
              'active:opacity-90 relative overflow-hidden border px-4 py-4 shadow-sm',
              destination.layout === 'wide'
                ? 'min-h-[106px] w-full flex-row items-center rounded-[24px]'
                : 'min-h-[156px] w-[48.5%] items-start rounded-[22px]',
              destination.appearance === 'dark'
                ? 'border-forest bg-forest'
                : destination.appearance === 'sage'
                ? 'border-sage bg-primary-soft'
                : destination.appearance === 'earth'
                ? 'border-earth-light bg-earth-light'
                : 'border-line bg-surface-muted',
            ].join(' ')}
          >
            <FeatureIcon
              icon={destination.icon}
              size={destination.layout === 'wide' ? 46 : 42}
              iconSize={22}
              tone={destination.tone}
            />
            <View
              className={[
                'min-w-0 flex-1',
                destination.layout === 'wide' ? 'px-3' : 'mt-3',
              ].join(' ')}
            >
              <Text
                className={[
                  'text-base font-extrabold tracking-tight',
                  destination.appearance === 'dark'
                    ? 'text-white'
                    : 'text-forest',
                ].join(' ')}
              >
                {destination.title}
              </Text>
              <Text
                className={[
                  'mt-1 text-xs leading-[17px]',
                  destination.appearance === 'dark'
                    ? 'text-white/75'
                    : 'text-muted',
                ].join(' ')}
              >
                {destination.description}
              </Text>
            </View>
            <View
              className={[
                'h-8 w-8 items-center justify-center rounded-full',
                destination.appearance === 'dark'
                  ? 'border border-white/15 bg-white/10'
                  : 'border border-white/80 bg-white/70',
                destination.layout === 'half' ? 'absolute right-3 top-3' : '',
              ].join(' ')}
            >
              <ChevronRight
                color={
                  destination.appearance === 'dark'
                    ? colors.sageBright
                    : colors.primary
                }
                size={17}
              />
            </View>
          </Pressable>
        ))}
      </View>
    </ScreenLayout>
  );
}

export default MoreScreen;
