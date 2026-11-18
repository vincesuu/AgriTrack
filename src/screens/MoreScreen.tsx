import { Pressable, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import {
  Bug,
  ChevronRight,
  CloudSun,
  CircleUserRound,
  MapPin,
} from 'lucide-react-native';
import ScreenLayout from '../components/ScreenLayout';
import FeatureIcon from '../components/FeatureIcon';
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
}> = [
  {
    route: 'FarmMap',
    title: 'Farm Map',
    description: 'Explore farm locations across Bohol.',
    icon: MapPin,
    tone: 'green',
  },
  {
    route: 'Weather',
    title: 'Weather',
    description: 'Local farm conditions and upcoming forecasts.',
    icon: CloudSun,
    tone: 'amber',
  },
  {
    route: 'Problems',
    title: 'Crop Problems',
    description: 'Track pests, diseases, deficiencies, and field issues.',
    icon: Bug,
    tone: 'danger',
  },
  {
    route: 'Profile',
    title: 'Profile',
    description: 'Your farmer information and account details.',
    icon: CircleUserRound,
    tone: 'earth',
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
      keyboardShouldPersistTaps="handled">
      <View className="mb-5 mt-1">
      <Text className="mb-2 text-[10px] font-extrabold tracking-[1.7px] text-sage">
          FIELD TOOLKIT
        </Text>
        <Text className="text-xl font-bold tracking-tight text-forest">
          Tools for your farm
        </Text>
        <Text className="mt-1 text-sm leading-5 text-muted">
          Local insight and essential account tools, all in one place.
        </Text>
      </View>
      <View className="gap-3">
        {destinations.map(destination => (
          <Pressable
            key={destination.route}
            accessibilityRole="button"
            accessibilityLabel={`${destination.title}. ${destination.description}`}
            accessibilityHint={`Opens ${destination.title}`}
            onPress={() => navigation.navigate(destination.route)}
            className="min-h-[96px] flex-row items-center rounded-[26px] border border-white/15 bg-forest-light px-4 py-4 shadow-md"
            style={({ pressed }) =>
              pressed
                ? {
                    borderColor: 'rgba(199,221,189,0.45)',
                    backgroundColor: '#1D4934',
                  }
                : undefined
            }>
            <FeatureIcon
              icon={destination.icon}
              size={48}
              iconSize={22}
              tone={destination.tone}
            />
            <View className="min-w-0 flex-1 px-3">
              <Text className="text-base font-bold text-white">
                {destination.title}
              </Text>
              <Text className="mt-1 text-sm leading-5 text-white/70">
                {destination.description}
              </Text>
            </View>
            <View className="h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/10">
              <ChevronRight color="#D9E8CB" size={18} />
            </View>
          </Pressable>
        ))}
      </View>
    </ScreenLayout>
  );
}

export default MoreScreen;
