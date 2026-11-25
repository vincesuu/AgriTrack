import { Pressable, StyleSheet, Text } from 'react-native';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import ProblemsScreen from '../screens/ProblemsScreen';
import ProfileScreen from '../screens/ProfileScreen';
import WeatherScreen from '../screens/WeatherScreen';
import FarmMapScreen from '../screens/FarmMapScreen';
import MoreScreen from '../screens/MoreScreen';
import { colors, spacing, typography } from '../constants/theme';
import type { MoreNavigatorParamList } from './types';

const MoreNavigatorTab = createBottomTabNavigator<MoreNavigatorParamList>();

function MoreBackButton() {
  const navigation =
    useNavigation<BottomTabNavigationProp<MoreNavigatorParamList>>();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back to More"
      hitSlop={8}
      onPress={() => navigation.navigate('MoreHome')}
      style={styles.backButton}
    >
      <ChevronLeft color={colors.primary} size={18} strokeWidth={2.2} />
      <Text style={styles.backText}>More</Text>
    </Pressable>
  );
}

function MoreNavigator() {
  return (
    <MoreNavigatorTab.Navigator
      initialRouteName="MoreHome"
      screenOptions={{
        tabBarStyle: { display: 'none' },
        headerShown: false,
        headerStyle: { backgroundColor: colors.surface },
        headerShadowVisible: false,
        headerTintColor: colors.primary,
        headerTitleStyle: {
          color: colors.text,
          fontSize: typography.subtitle,
          fontWeight: '700',
        },
        headerLeft: MoreBackButton,
      }}
    >
      <MoreNavigatorTab.Screen
        name="MoreHome"
        component={MoreScreen}
        options={{ headerShown: false }}
      />
      <MoreNavigatorTab.Screen
        name="FarmMap"
        component={FarmMapScreen}
        options={{ headerShown: true, title: 'Farm Map' }}
      />
      <MoreNavigatorTab.Screen
        name="Weather"
        component={WeatherScreen}
        options={{ headerShown: true, title: 'Weather' }}
      />
      <MoreNavigatorTab.Screen
        name="Problems"
        component={ProblemsScreen}
        options={{ headerShown: true, title: 'Crop Problems' }}
      />
      <MoreNavigatorTab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ headerShown: true, title: 'Profile' }}
      />
    </MoreNavigatorTab.Navigator>
  );
}

const styles = StyleSheet.create({
  backButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingRight: spacing.md,
  },
  backText: {
    color: colors.primary,
    fontSize: typography.small,
    fontWeight: '700',
  },
});

export default MoreNavigator;
