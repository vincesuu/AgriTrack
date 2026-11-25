import { NavigationContainer } from '@react-navigation/native';
import { useState } from 'react';
import { StatusBar } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import ActivitiesScreen from '../screens/ActivitiesScreen';
import CropsScreen from '../screens/CropsScreen';
import FarmsScreen from '../screens/FarmsScreen';
import HomeScreen from '../screens/HomeScreen';
import MoreNavigator from './MoreNavigator';
import ClipboardList from 'lucide-react-native/icons/clipboard-list';
import Ellipsis from 'lucide-react-native/icons/ellipsis';
import House from 'lucide-react-native/icons/house';
import Sprout from 'lucide-react-native/icons/sprout';
import Tractor from 'lucide-react-native/icons/tractor';
import type { LucideIcon } from 'lucide-react-native';
import { colors, spacing } from '../constants/theme';
import type { RootTabParamList } from './types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const Tab = createBottomTabNavigator<RootTabParamList>();

type TabIconProps = {
  color: string;
  size: number;
  focused: boolean;
};

function TabIcon({
  icon: Icon,
  color,
  focused,
}: TabIconProps & { icon: LucideIcon }) {
  return <Icon color={color} size={20} strokeWidth={focused ? 2.4 : 2} />;
}

function HomeTabIcon(props: TabIconProps) {
  return <TabIcon {...props} icon={House} />;
}

function FarmsTabIcon(props: TabIconProps) {
  return <TabIcon {...props} icon={Tractor} />;
}

function CropsTabIcon(props: TabIconProps) {
  return <TabIcon {...props} icon={Sprout} />;
}

function ActivitiesTabIcon(props: TabIconProps) {
  return <TabIcon {...props} icon={ClipboardList} />;
}

function MoreTabIcon(props: TabIconProps) {
  return <TabIcon {...props} icon={Ellipsis} />;
}

function MainTabNavigator() {
  const insets = useSafeAreaInsets();
  const [statusBarStyle, setStatusBarStyle] = useState<
    'light-content' | 'dark-content'
  >('light-content');

  return (
    <NavigationContainer
      onStateChange={state => {
        const route = state?.routes[state.index ?? 0]?.name;
        setStatusBarStyle(
          route === 'Home' || route === 'Farms'
            ? 'light-content'
            : 'dark-content',
        );
      }}
    >
      <StatusBar barStyle={statusBarStyle} />
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarShowLabel: true,
          tabBarHideOnKeyboard: true,
          tabBarActiveTintColor: colors.forestDeep,
          tabBarInactiveTintColor: 'rgba(255,255,255,0.68)',
          tabBarStyle: {
            height: 64,
            marginHorizontal: spacing.lg,
            marginBottom: Math.max(insets.bottom, spacing.sm),
            paddingHorizontal: spacing.xs,
            paddingTop: spacing.xs,
            paddingBottom: spacing.xs,
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.16)',
            borderRadius: 22,
            backgroundColor: colors.forestDeep,
            elevation: 9,
            shadowColor: colors.forestDeep,
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.24,
            shadowRadius: 10,
          },
          tabBarItemStyle: {
            overflow: 'hidden',
            flex: 1,
            marginHorizontal: 2,
            marginVertical: 1,
            borderRadius: 15,
          },
          tabBarActiveBackgroundColor: '#B9D88B',
          tabBarIconStyle: { marginTop: 0 },
          tabBarLabelStyle: {
            marginBottom: 0,
            fontSize: 9,
            fontWeight: '700',
            lineHeight: 11,
          },
          tabBarLabelPosition: 'below-icon',
        }}
      >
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
