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
      tone={focused ? 'inverse' : 'nav'}
    />
  );
}

function FarmsTabIcon({ focused }: TabIconProps) {
  return (
    <FeatureIcon
      icon={Tractor}
      size={44}
      iconSize={22}
      tone={focused ? 'inverse' : 'nav'}
    />
  );
}

function CropsTabIcon({ focused }: TabIconProps) {
  return (
    <FeatureIcon
      icon={Sprout}
      size={44}
      iconSize={22}
      tone={focused ? 'inverse' : 'nav'}
    />
  );
}

function ActivitiesTabIcon({ focused }: TabIconProps) {
  return (
    <FeatureIcon
      icon={ClipboardList}
      size={44}
      iconSize={22}
      tone={focused ? 'inverse' : 'nav'}
    />
  );
}

function MoreTabIcon({ focused }: TabIconProps) {
  return (
    <FeatureIcon
      icon={LayoutGrid}
      size={44}
      iconSize={21}
      tone={focused ? 'inverse' : 'nav'}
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
          tabBarActiveTintColor: colors.sageBright,
          tabBarInactiveTintColor: 'rgba(255,255,255,0.68)',
          tabBarStyle: {
            minHeight: 76,
            marginHorizontal: spacing.md,
            marginBottom: spacing.sm,
            paddingHorizontal: spacing.sm,
            paddingTop: spacing.xs,
            paddingBottom: spacing.sm,
            borderWidth: 1,
            borderTopWidth: 1,
            borderColor: 'rgba(255,255,255,0.16)',
            borderRadius: 26,
            backgroundColor: colors.forestDeep,
            elevation: 12,
            shadowColor: colors.forestDeep,
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.25,
            shadowRadius: 16,
          },
          tabBarItemStyle: {
            flex: 1,
            marginHorizontal: 1,
            marginVertical: 3,
            borderRadius: 18,
          },
          tabBarActiveBackgroundColor: 'rgba(255,255,255,0.08)',
          tabBarIconStyle: { marginTop: 1 },
          tabBarLabelStyle: {
            marginBottom: 1,
            fontSize: 10,
            fontWeight: '700',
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
