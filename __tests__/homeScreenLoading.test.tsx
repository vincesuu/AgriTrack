import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import HomeScreen from '../src/screens/HomeScreen';
import { getActivities } from '../src/services/activityService';
import { getCrops } from '../src/services/cropService';
import { getCropProblems } from '../src/services/cropProblemService';
import { getFarms } from '../src/services/farmService';
import {
  getFarmWeather,
  type FarmWeather,
} from '../src/services/weatherService';
import type { Activity } from '../src/types/activity';
import type { CropProblem } from '../src/types/cropProblem';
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

jest.mock('../src/services/cropProblemService', () => ({
  getCropProblems: jest.fn(),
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

const weather: FarmWeather = {
  current: {
    updatedAt: '2026-11-18T10:00',
    temperature: 30,
    apparentTemperature: 33,
    relativeHumidity: 80,
    precipitation: 0,
    weatherCode: 2,
    windSpeed: 18,
  },
  daily: [
    {
      date: '2026-11-18',
      sunrise: '2026-11-18T05:30',
      sunset: '2026-11-18T17:30',
      weatherCode: 2,
      maximumTemperature: 32,
      minimumTemperature: 26,
      maximumWindSpeed: 20,
      precipitationSum: 0,
      precipitationProbabilityMaximum: 35,
    },
  ],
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
  jest.mocked(getCropProblems).mockReturnValue(new Promise(() => undefined));
  jest.mocked(getActivities).mockReturnValue(new Promise(() => undefined));
  jest.mocked(getFarmWeather).mockReturnValue(new Promise(() => undefined));
});

it('clears the home loading state when farms arrive before other dashboard requests', async () => {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(<HomeScreen />);
    await new Promise<void>(resolve => setTimeout(resolve, 0));
  });

  expect(renderer!.root.findByProps({ testID: 'home-overview' })).toBeTruthy();
  expect(
    renderer!.root.findAllByProps({
      children: 'Finding your latest field notes…',
    }).length,
  ).toBeGreaterThan(0);
  expect(
    renderer!.root.findByProps({ accessibilityLabel: 'Farms: 1' }),
  ).toBeTruthy();
  expect(
    renderer!.root.findByProps({ accessibilityLabel: 'Crops: —' }),
  ).toBeTruthy();
  expect(
    renderer!.root.findByProps({ accessibilityLabel: 'Activities: —' }),
  ).toBeTruthy();
  expect(
    renderer!.root.findByProps({ accessibilityLabel: 'Crop problems: —' }),
  ).toBeTruthy();
  expect(
    renderer!.root.findAllByProps({
      children: 'Loading your farm overview…',
    }),
  ).toHaveLength(0);
  expect(
    renderer!.root.findAllByProps({ children: 'Carmen, Bohol' }).length,
  ).toBeGreaterThan(0);
  expect(getFarmWeather).toHaveBeenCalledWith(
    { latitude: 9.826, longitude: 124.2 },
    expect.any(AbortSignal),
    'carmen|9.826|124.2',
    300000,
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

it('shows real farm, crop, activity, problem, and weather values', async () => {
  const problem: CropProblem = {
    id: 'problem-a',
    farm_id: farm.id,
    crop_id: 'crop-a',
    problem_type: 'Pest',
    severity: 'Moderate',
    observed_date: '2026-11-18',
    description: 'Observed pest damage',
    status: 'Open',
    created_at: '2026-11-18T00:00:00.000Z',
    updated_at: '2026-11-18T00:00:00.000Z',
  };
  const readResult = {
    source: 'network' as const,
    cachedAt: null,
    pendingOperations: 0,
    failedOperations: 0,
  };
  jest.mocked(getCrops).mockResolvedValue({ ...readResult, data: [] });
  jest.mocked(getActivities).mockResolvedValue({ ...readResult, data: [] });
  jest
    .mocked(getCropProblems)
    .mockResolvedValue({ ...readResult, data: [problem] });
  jest.mocked(getFarmWeather).mockResolvedValue(weather);

  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(<HomeScreen />);
    await new Promise<void>(resolve => setTimeout(resolve, 0));
  });

  expect(
    renderer!.root.findByProps({ accessibilityLabel: 'Farms: 1' }),
  ).toBeTruthy();
  expect(
    renderer!.root.findByProps({ accessibilityLabel: 'Crops: 0' }),
  ).toBeTruthy();
  expect(
    renderer!.root.findByProps({ accessibilityLabel: 'Activities: 0' }),
  ).toBeTruthy();
  expect(
    renderer!.root.findByProps({ accessibilityLabel: 'Crop problems: 1' }),
  ).toBeTruthy();
  expect(
    renderer!.root.findByProps({
      accessibilityLabel: 'Current temperature 30 degrees Celsius',
    }),
  ).toBeTruthy();
  expect(renderer!.root.findAllByProps({ children: '80%' })).not.toHaveLength(
    0,
  );
  expect(
    renderer!.root.findAllByProps({ children: '18 km/h' }),
  ).not.toHaveLength(0);
  expect(renderer!.root.findAllByProps({ children: '35%' })).not.toHaveLength(
    0,
  );
  await act(async () => renderer!.unmount());
});
