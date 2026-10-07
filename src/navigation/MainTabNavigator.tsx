import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import ActivitiesScreen from '../screens/ActivitiesScreen';
import CropsScreen from '../screens/CropsScreen';
import FarmsScreen from '../screens/FarmsScreen';
import HomeScreen from '../screens/HomeScreen';
import MoreNavigator from './MoreNavigator';
import {
  ClipboardList,
  LayoutGrid,
  House,
  Sprout,
  Tractor,
} from 'lucide-react-native';
import { colors, spacing } from '../constants/theme';
import type { RootTabParamList } from './types';
import FeatureIcon from '../components/FeatureIcon';

const Tab = createBottomTabNavigator<RootTabParamList>();

type TabIconProps = {
  color: string;
  size: number;
  focused: boolean;
};

function HomeTabIcon({ focused }: TabIconProps) {
  return (
    <FeatureIcon
      icon={House}
      size={44}
      iconSize={22}
      tone={focused ? 'inverse' : 'green'}
    />
  );
}

function FarmsTabIcon({ focused }: TabIconProps) {
  return (
    <FeatureIcon
      icon={Tractor}
      size={44}
      iconSize={22}
      tone={focused ? 'inverse' : 'green'}
    />
  );
}

function CropsTabIcon({ focused }: TabIconProps) {
  return (
    <FeatureIcon
      icon={Sprout}
      size={44}
      iconSize={22}
      tone={focused ? 'inverse' : 'green'}
    />
  );
}

function ActivitiesTabIcon({ focused }: TabIconProps) {
  return (
    <FeatureIcon
      icon={ClipboardList}
      size={44}
      iconSize={22}
      tone={focused ? 'inverse' : 'green'}
    />
  );
}

function MoreTabIcon({ focused }: TabIconProps) {
  return (
    <FeatureIcon
      icon={LayoutGrid}
      size={44}
      iconSize={21}
      tone={focused ? 'inverse' : 'green'}
    />
  );
}

function MainTabNavigator() {
  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarShowLabel: true,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarStyle: {
            minHeight: 68,
            marginHorizontal: spacing.md,
            marginBottom: spacing.sm,
            paddingHorizontal: spacing.sm,
            paddingTop: spacing.xs,
            paddingBottom: spacing.xs,
            borderWidth: 1,
            borderTopWidth: 1,
            borderColor: colors.border,
            borderRadius: 20,
            backgroundColor: colors.surface,
            elevation: 5,
            shadowColor: colors.forest,
            shadowOffset: { width: 0, height: 3 },
            shadowOpacity: 0.07,
            shadowRadius: 9,
          },
          tabBarItemStyle: {
            flex: 1,
            marginHorizontal: 1,
            marginVertical: 2,
            borderRadius: 14,
          },
          tabBarActiveBackgroundColor: 'transparent',
          tabBarIconStyle: { marginTop: 1 },
          tabBarLabelStyle: {
            marginBottom: 1,
            fontSize: 10,
            fontWeight: '600',
          },
          tabBarLabelPosition: 'below-icon',
        }}>
        <Tab.Screen
          name="Home"
          component={HomeScreen}
          options={{
            tabBarAccessibilityLabel: 'Home',
            tabBarIcon: HomeTabIcon,
          }}
        />
        <Tab.Screen
          name="Farms"
          component={FarmsScreen}
          options={{
            tabBarAccessibilityLabel: 'Farms',
            tabBarIcon: FarmsTabIcon,
          }}
        />
        <Tab.Screen
          name="Crops"
          component={CropsScreen}
          options={{
            tabBarAccessibilityLabel: 'Crops',
            tabBarIcon: CropsTabIcon,
          }}
        />
        <Tab.Screen
          name="Activities"
          component={ActivitiesScreen}
          options={{
            tabBarAccessibilityLabel: 'Activities',
            tabBarIcon: ActivitiesTabIcon,
          }}
        />
        <Tab.Screen
          name="More"
          component={MoreNavigator}
          options={{
            tabBarAccessibilityLabel: 'More',
            tabBarIcon: MoreTabIcon,
          }}
        />
      </Tab.Navigator>
    </NavigationContainer>
  );
}

export default MainTabNavigator;
