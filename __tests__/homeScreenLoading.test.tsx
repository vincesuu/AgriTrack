import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import HomeScreen from '../src/screens/HomeScreen';
import { getActivities } from '../src/services/activityService';
import { getCrops } from '../src/services/cropService';
import { getFarms } from '../src/services/farmService';
import { getFarmWeather } from '../src/services/weatherService';
import type { Activity } from '../src/types/activity';
import type { FarmRecord } from '../src/types/farm';

const mockNavigate = jest.fn();

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (effect: () => void | (() => void)) =>
    require('react').useEffect(effect, [effect]),
  useNavigation: () => ({ navigate: mockNavigate }),
}));

jest.mock('../src/services/activityService', () => ({
  getActivities: jest.fn(),
}));

jest.mock('../src/services/cropService', () => ({
  getCrops: jest.fn(),
}));

jest.mock('../src/services/farmService', () => ({
  getFarms: jest.fn(),
}));

jest.mock('../src/services/weatherService', () => {
  const actual = jest.requireActual('../src/services/weatherService');
  return {
    ...actual,
    getFarmWeather: jest.fn(),
  };
});

const farm: FarmRecord = {
  id: 'farm-a',
  owner_id: 'user-a',
  farm_name: 'Rice Farm',
  municipality: 'Carmen',
  province: 'Bohol',
  area_hectares: 2,
  primary_crop: 'Rice',
  latitude: 9.826,
  longitude: 124.2,
  created_at: '2026-10-01T00:00:00.000Z',
  updated_at: '2026-10-01T00:00:00.000Z',
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(getFarms).mockResolvedValue({
    data: [farm],
    source: 'network',
    cachedAt: '2026-10-01T00:00:00.000Z',
    pendingOperations: 0,
    failedOperations: 0,
  });
  jest.mocked(getCrops).mockReturnValue(new Promise(() => undefined));
  jest.mocked(getActivities).mockReturnValue(new Promise(() => undefined));
  jest.mocked(getFarmWeather).mockReturnValue(new Promise(() => undefined));
});

it('clears the home loading state when farms arrive before other dashboard requests', async () => {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(<HomeScreen />);
    await new Promise<void>(resolve => setTimeout(resolve, 0));
  });

  expect(renderer!.root.findByProps({ children: 'Your overview' })).toBeTruthy();
  expect(
    renderer!.root.findAllByProps({
      children: 'Loading your farm overview…',
    }),
  ).toHaveLength(0);
  expect(
    renderer!.root.findAllByProps({ children: 'Rice Farm' }).length,
  ).toBeGreaterThan(0);
  expect(getFarmWeather).toHaveBeenCalledWith(
    { latitude: 9.826, longitude: 124.2 },
    expect.any(AbortSignal),
    'carmen|9.826|124.2',
  );

  await act(async () => {
    renderer!.unmount();
  });
});

it('opens weather and the farm map from Home quick actions', async () => {
  mockNavigate.mockClear();
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(<HomeScreen />);
    await new Promise<void>(resolve => setTimeout(resolve, 0));
  });

  await act(async () => {
    renderer!.root
      .findByProps({ accessibilityLabel: 'Weather' })
      .props.onPress();
    renderer!.root
      .findByProps({ accessibilityLabel: 'Farm Map' })
      .props.onPress();
  });

  expect(mockNavigate).toHaveBeenNthCalledWith(1, 'More', {
    screen: 'Weather',
  });
  expect(mockNavigate).toHaveBeenNthCalledWith(2, 'More', {
    screen: 'FarmMap',
  });

  await act(async () => renderer!.unmount());
});

it('shows recent activities in a horizontal card rail', async () => {
  const activity: Activity = {
    id: 'activity-a',
    farm_id: farm.id,
    crop_id: null,
    activity_type: 'Planting',
    activity_date: '2026-11-18',
    notes: 'Field preparation complete',
    created_at: '2026-11-18T00:00:00.000Z',
    updated_at: '2026-11-18T00:00:00.000Z',
  };
  jest.mocked(getActivities).mockResolvedValue({
    data: [activity],
    source: 'network',
    cachedAt: null,
    pendingOperations: 0,
    failedOperations: 0,
  });
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(<HomeScreen />);
    await new Promise<void>(resolve => setTimeout(resolve, 0));
  });

  expect(
    renderer!.root.findByProps({
      testID: 'home-activity-rail',
      horizontal: true,
    }),
  ).toBeTruthy();
  expect(
    renderer!.root.findAllByProps({ children: 'Planting' }).length,
  ).toBeGreaterThan(0);
  await act(async () => renderer!.unmount());
});
