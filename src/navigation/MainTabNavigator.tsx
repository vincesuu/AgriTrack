import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import ActivitiesScreen from '../screens/ActivitiesScreen';
import CropsScreen from '../screens/CropsScreen';
import FarmsScreen from '../screens/FarmsScreen';
import HomeScreen from '../screens/HomeScreen';
import MoreNavigator from './MoreNavigator';
import {
  ClipboardList,
  House,
  Layers3,
  Sprout,
  Ellipsis,
} from 'lucide-react-native';
import { colors, spacing } from '../constants/theme';
import type { RootTabParamList } from './types';

const Tab = createBottomTabNavigator<RootTabParamList>();

type TabIconProps = {
  color: string;
  size: number;
};

function HomeTabIcon({ color, size }: TabIconProps) {
  return <House color={color} size={size + 3} strokeWidth={2.2} />;
}

function FarmsTabIcon({ color, size }: TabIconProps) {
  return <Layers3 color={color} size={size + 3} strokeWidth={2.2} />;
}

function CropsTabIcon({ color, size }: TabIconProps) {
  return <Sprout color={color} size={size + 3} strokeWidth={2.2} />;
}

function ActivitiesTabIcon({ color, size }: TabIconProps) {
  return <ClipboardList color={color} size={size + 3} strokeWidth={2.2} />;
}

function MoreTabIcon({ color, size }: TabIconProps) {
  return <Ellipsis color={color} size={size + 3} strokeWidth={2.2} />;
}

function MainTabNavigator() {
  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarShowLabel: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarStyle: {
            minHeight: 64,
            marginHorizontal: spacing.md,
            marginBottom: spacing.sm,
            paddingHorizontal: spacing.xs,
            paddingTop: 3,
            paddingBottom: 3,
            borderWidth: 1,
            borderTopWidth: 1,
            borderColor: colors.glassBorder,
            borderRadius: 22,
            backgroundColor: 'rgba(255, 255, 255, 0.94)',
            elevation: 10,
            shadowColor: colors.forest,
            shadowOffset: { width: 0, height: 5 },
            shadowOpacity: 0.1,
            shadowRadius: 16,
          },
          tabBarItemStyle: {
            flex: 1,
            marginHorizontal: 2,
            marginVertical: 3,
            borderRadius: 16,
          },
          tabBarActiveBackgroundColor: colors.primarySoft,
          tabBarIconStyle: { marginTop: 0 },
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
