import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { StatusBar } from 'react-native';
import MainTabNavigator from '../src/navigation/MainTabNavigator';
import MoreNavigator from '../src/navigation/MoreNavigator';

let mockOnStateChange!: (state: unknown) => void;
const mockOptions: Record<string, unknown>[] = [];
jest.mock('@react-navigation/native', () => ({
  NavigationContainer: ({
    children,
    onStateChange,
  }: {
    children: React.ReactNode;
    onStateChange: typeof mockOnStateChange;
  }) => {
    mockOnStateChange = onStateChange;
    return children;
  },
  useNavigation: () => ({ navigate: jest.fn() }),
}));
jest.mock('@react-navigation/bottom-tabs', () => ({
  createBottomTabNavigator: () => ({
    Navigator: ({
      screenOptions,
      children,
    }: {
      screenOptions: Record<string, unknown>;
      children: React.ReactNode;
    }) => {
      mockOptions.push(screenOptions);
      return children;
    },
    Screen: () => null,
  }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 24, bottom: 24, left: 0, right: 0 }),
}));

test('status-bar icons follow the active tab surface and the floating bar clears keyboard and bottom inset', async () => {
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(<MainTabNavigator />);
  });
  expect(tree.root.findByType(StatusBar).props.barStyle).toBe('light-content');
  for (const [route, style] of [
    ['Crops', 'dark-content'],
    ['More', 'dark-content'],
    ['Farms', 'light-content'],
    ['Home', 'light-content'],
  ]) {
    await act(async () =>
      mockOnStateChange({ index: 0, routes: [{ name: route }] }),
    );
    expect(tree.root.findByType(StatusBar).props.barStyle).toBe(style);
  }
  expect(mockOptions[0]).toMatchObject({
    tabBarHideOnKeyboard: true,
    tabBarStyle: { marginBottom: 24 },
    tabBarItemStyle: { overflow: 'hidden', borderRadius: 15 },
  });
  await act(async () => tree.unmount());
});

test('the More header back control has a 44-point touch target', async () => {
  mockOptions.length = 0;
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(<MoreNavigator />);
  });
  const HeaderLeft = mockOptions[0].headerLeft as React.ComponentType;
  let header!: Renderer.ReactTestRenderer;
  await act(async () => {
    header = Renderer.create(<HeaderLeft />);
  });
  expect(
    header.root.findByProps({ accessibilityLabel: 'Back to More' }).props.style
      .minHeight,
  ).toBe(44);
  await act(async () => {
    header.unmount();
    tree.unmount();
  });
});
