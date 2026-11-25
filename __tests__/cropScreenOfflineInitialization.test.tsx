import React from 'react';
import { FlatList } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ReactTestRenderer, { act } from 'react-test-renderer';
import CropsScreen from '../src/screens/CropsScreen';
import TypeThumbnail from '../src/components/TypeThumbnail';
import { syncPendingOperations } from '../src/services/offlineSyncService';
import { supabase } from '../src/services/supabase';
import type { Crop } from '../src/types/crop';
import type { FarmRecord } from '../src/types/farm';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useFocusEffect: (effect: () => void | (() => void)) =>
    require('react').useEffect(effect, [effect]),
  useNavigation: () => ({ navigate: jest.fn() }),
}));

jest.mock('../src/services/offlineSyncService', () => ({
  syncPendingOperations: jest.fn().mockResolvedValue({
    synced: 0,
    pending: 0,
    failed: 0,
  }),
}));

jest.mock('../src/services/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn(), getUser: jest.fn() },
    from: jest.fn(),
  },
}));

beforeEach(() => {
  jest.clearAllMocks();
});

const farm: FarmRecord = {
  id: '0ddf88d8-9d25-45c4-b48a-41f0a48b76c0',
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

const crop: Crop = {
  id: 'ec2e2ec0-885e-4abc-8de6-21062c7af799',
  farm_id: farm.id,
  crop_name: 'Rice',
  variety: null,
  planting_date: null,
  expected_harvest_date: null,
  status: 'Growing',
  notes: null,
  created_at: '2026-10-01T00:00:00.000Z',
  updated_at: '2026-10-01T00:00:00.000Z',
};

function createOfflineQuery() {
  const query = {
    select: jest.fn(),
    order: jest.fn(),
  };
  query.select.mockReturnValue(query);
  query.order.mockRejectedValue(new TypeError('Network request failed'));
  return query;
}

it('keeps a large cached crop collection virtualized', async () => {
  await AsyncStorage.clear();
  await AsyncStorage.setItem(
    'agritrack:user-a:farms',
    JSON.stringify({
      data: [farm],
      cachedAt: '2026-10-01T00:00:00.000Z',
    }),
  );
  const crops = Array.from({ length: 100 }, (_, index) => ({
    ...crop,
    id: `crop-${index}`,
    crop_name: `Rice ${index}`,
  }));
  await AsyncStorage.setItem(
    'agritrack:user-a:crops',
    JSON.stringify({
      data: crops,
      cachedAt: '2026-10-01T00:00:00.000Z',
    }),
  );
  jest.mocked(supabase.auth.getSession).mockResolvedValue({
    data: {
      session: { user: { id: 'user-a' }, access_token: 'session-access-token' },
    },
    error: null,
  } as never);
  jest.mocked(supabase.from).mockReturnValue(createOfflineQuery() as never);
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(<CropsScreen />);
  });
  try {
    expect(renderer.root.findByType(FlatList).props.data).toHaveLength(100);
    const mounted = renderer.root.findAllByType(TypeThumbnail).length;
    expect(mounted).toBeGreaterThan(0);
    expect(mounted).toBeLessThanOrEqual(6);
  } finally {
    await act(async () => renderer.unmount());
  }
});

it('loads cached farms and crops without a false sign-in error during simultaneous offline initialization', async () => {
  await AsyncStorage.clear();
  await AsyncStorage.setItem(
    'agritrack:user-a:farms',
    JSON.stringify({ data: [farm], cachedAt: '2026-10-01T00:00:00.000Z' }),
  );
  await AsyncStorage.setItem(
    'agritrack:user-a:crops',
    JSON.stringify({ data: [crop], cachedAt: '2026-10-01T00:00:00.000Z' }),
  );

  let sessionReadCount = 0;
  jest.mocked(supabase.auth.getSession).mockImplementation(async () => {
    sessionReadCount += 1;
    if (sessionReadCount === 1) {
      return {
        data: {
          session: {
            user: { id: 'user-a' },
            access_token: 'persisted-access-token',
          },
        },
        error: null,
      } as never;
    }
    return { data: { session: null }, error: null } as never;
  });

  const farmQuery = createOfflineQuery();
  const cropQuery = createOfflineQuery();
  jest
    .mocked(supabase.from)
    .mockImplementation(
      (table: string) => (table === 'farms' ? farmQuery : cropQuery) as never,
    );

  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(<CropsScreen />);
    await new Promise<void>(resolve => setTimeout(resolve, 0));
  });

  expect(sessionReadCount).toBe(1);
  expect(
    renderer!.root.findAllByProps({
      children: 'Please sign in again to manage crops.',
    }),
  ).toHaveLength(0);
  expect(renderer!.root.findByProps({ children: 'Rice' })).toBeTruthy();

  await act(async () => {
    renderer!.root
      .findByProps({ accessibilityLabel: 'Add crop' })
      .props.onPress();
  });
  expect(
    renderer!.root.findByProps({ accessibilityLabel: 'Choose a farm' }),
  ).toBeTruthy();
  await act(async () => {
    renderer!.root
      .findByProps({ accessibilityLabel: 'Choose a farm' })
      .props.onPress();
  });
  expect(
    renderer!.root.findByProps({
      accessibilityLabel: 'Rice Farm, Carmen',
    }),
  ).toBeTruthy();
  expect(
    renderer!.root.findAllByProps({
      children: 'Please sign in again to manage crops.',
    }),
  ).toHaveLength(0);

  await act(async () => {
    renderer!.unmount();
  });
});

it('shows cached crops while focus sync and the remote refresh are still pending', async () => {
  await AsyncStorage.clear();
  await AsyncStorage.setItem(
    'agritrack:user-a:farms',
    JSON.stringify({ data: [farm], cachedAt: '2026-10-01T00:00:00.000Z' }),
  );
  await AsyncStorage.setItem(
    'agritrack:user-a:crops',
    JSON.stringify({ data: [crop], cachedAt: '2026-10-01T00:00:00.000Z' }),
  );
  jest
    .mocked(syncPendingOperations)
    .mockReturnValue(new Promise(() => undefined));
  jest.mocked(supabase.auth.getSession).mockResolvedValue({
    data: {
      session: {
        user: { id: 'user-a' },
        access_token: 'persisted-access-token',
      },
    },
    error: null,
  } as never);

  let renderer: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(<CropsScreen />);
    await new Promise<void>(resolve => setTimeout(resolve, 0));
  });

  expect(renderer!.root.findByProps({ children: 'Rice' })).toBeTruthy();
  expect(
    renderer!.root.findAllByProps({ children: 'Loading crops…' }),
  ).toHaveLength(0);
  expect(supabase.from).not.toHaveBeenCalled();

  await act(async () => {
    renderer!.unmount();
  });
});
