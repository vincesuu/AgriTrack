import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import HomeScreen from '../src/screens/HomeScreen';
import { getActivities } from '../src/services/activityService';
import { getCrops } from '../src/services/cropService';
import { getFarms } from '../src/services/farmService';
import type { FarmRecord } from '../src/types/farm';

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (effect: () => void | (() => void)) =>
    require('react').useEffect(effect, [effect]),
  useNavigation: () => ({ navigate: jest.fn() }),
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
  expect(renderer!.root.findByProps({ children: 'Rice Farm' })).toBeTruthy();

  await act(async () => {
    renderer!.unmount();
  });
});
