import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { ChevronRight, CloudSun, CircleUserRound, TriangleAlert } from 'lucide-react-native';
import ScreenLayout from '../components/ScreenLayout';
import { colors, radii, spacing, typography } from '../constants/theme';
import type { MoreNavigatorParamList } from '../navigation/types';

type MoreNavigation = BottomTabNavigationProp<
  MoreNavigatorParamList,
  'MoreHome'
>;

const destinations: Array<{
  route: keyof Omit<MoreNavigatorParamList, 'MoreHome'>;
  title: string;
  description: string;
  icon: typeof CloudSun;
}> = [
  {
    route: 'Weather',
    title: 'Weather',
    description: 'Local farm conditions and upcoming forecasts.',
    icon: CloudSun,
  },
  {
    route: 'Problems',
    title: 'Crop Problems',
    description: 'Track pests, diseases, deficiencies, and field issues.',
    icon: TriangleAlert,
  },
  {
    route: 'Profile',
    title: 'Profile',
    description: 'Your farmer information and account details.',
    icon: CircleUserRound,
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
      <View style={styles.sectionIntro}>
        <Text style={styles.sectionEyebrow}>EXPLORE AGRITRACK</Text>
        <Text style={styles.sectionTitle}>Your farm toolkit</Text>
      </View>
      <View style={styles.destinations}>
        {destinations.map(destination => (
          <Pressable
            key={destination.route}
            accessibilityRole="button"
            accessibilityLabel={`${destination.title}. ${destination.description}`}
            accessibilityHint={`Opens ${destination.title}`}
            onPress={() => navigation.navigate(destination.route)}
            style={({ pressed }) => [
              styles.row,
              pressed && styles.pressed,
            ]}>
            <View style={styles.iconContainer}>
              <destination.icon
                color={colors.primary}
                size={22}
                strokeWidth={1.9}
              />
            </View>
            <View style={styles.text}>
              <Text style={styles.title}>{destination.title}</Text>
              <Text style={styles.description}>
                {destination.description}
              </Text>
            </View>
            <ChevronRight
              color={colors.sageDark}
              size={20}
              style={styles.chevron}
            />
          </Pressable>
        ))}
      </View>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  sectionIntro: {
    marginBottom: spacing.md,
  },
  sectionEyebrow: {
    marginBottom: spacing.xs,
    color: colors.sageDark,
    fontSize: typography.caption,
    fontWeight: '700',
    letterSpacing: 1,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: typography.subtitle,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  destinations: {
    gap: spacing.md,
  },
  row: {
    minHeight: 100,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceGlass,
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 1,
  },
  pressed: {
    borderColor: 'rgba(40, 84, 60, 0.22)',
    backgroundColor: 'rgba(229, 238, 228, 0.94)',
  },
  text: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: spacing.md,
  },
  iconContainer: {
    width: 50,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(88, 116, 91, 0.18)',
    borderRadius: radii.lg,
    backgroundColor: 'rgba(220, 233, 216, 0.7)',
  },
  title: {
    color: colors.text,
    fontSize: typography.subtitle,
    fontWeight: '700',
  },
  description: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.small,
    lineHeight: 20,
  },
  chevron: {
    marginLeft: spacing.xs,
  },
});

export default MoreScreen;
