import type { Session } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getProfileQueue } from '../src/services/offlineQueueService';
import {
  getFarmerProfile,
  updateFarmerProfile,
} from '../src/services/profileService';
import { supabase } from '../src/services/supabase';

jest.mock('../src/services/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn() },
    from: jest.fn(),
  },
}));

const query = {
  select: jest.fn(),
  eq: jest.fn(),
  maybeSingle: jest.fn(),
  update: jest.fn(),
  single: jest.fn(),
};

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  query.update.mockReturnValue(query);
  jest.mocked(supabase.auth.getSession).mockResolvedValue({
    data: {
      session: {
        user: { id: 'authenticated-user' },
        access_token: 'saved-session',
      } as Session,
    },
    error: null,
  });
  jest.mocked(supabase.from).mockReturnValue(query as never);
});

test('falls back to the saved profile when a later read is offline', async () => {
  const profile = {
    full_name: 'Test farmer',
    phone: null,
    municipality: 'Carmen',
    province: 'Bohol',
  };
  query.maybeSingle.mockResolvedValueOnce({ data: profile, error: null });
  await getFarmerProfile();
  query.maybeSingle.mockRejectedValueOnce(
    new TypeError('Network request failed'),
  );
  await expect(getFarmerProfile()).resolves.toEqual(profile);
});

test('does not enqueue a profile rejected by server authorization', async () => {
  query.single.mockResolvedValue({
    data: null,
    error: { status: 403, code: '42501', message: 'permission denied' },
  });
  await expect(
    updateFarmerProfile({
      full_name: 'Test farmer',
      phone: null,
      municipality: 'Carmen',
    }),
  ).rejects.toThrow('Could not save your profile');
  await expect(getProfileQueue('authenticated-user')).resolves.toEqual([]);
});

test('reports a failed durable profile write instead of claiming local success', async () => {
  query.single.mockRejectedValueOnce(new TypeError('Network request failed'));
  const write = jest
    .spyOn(AsyncStorage, 'setItem')
    .mockRejectedValueOnce(new Error('Disk full'));
  try {
    await expect(
      updateFarmerProfile({
        full_name: 'Test farmer',
        phone: null,
        municipality: 'Carmen',
      }),
    ).rejects.toThrow('Could not save changes on this device');
    await expect(getProfileQueue('authenticated-user')).resolves.toEqual([]);
  } finally {
    write.mockRestore();
  }
});

test('loads profile fields scoped to the authenticated user', async () => {
  query.maybeSingle.mockResolvedValue({
    data: {
      full_name: 'Apolinario Farmer',
      phone: '09171234567',
      municipality: 'Carmen',
      province: 'Bohol',
    },
    error: null,
  });

  await expect(getFarmerProfile()).resolves.toEqual({
    full_name: 'Apolinario Farmer',
    phone: '09171234567',
    municipality: 'Carmen',
    province: 'Bohol',
  });
  expect(supabase.from).toHaveBeenCalledWith('profiles');
  expect(query.eq).toHaveBeenCalledWith('id', 'authenticated-user');
});

test('updates only the authenticated profile and keeps province as Bohol', async () => {
  query.single.mockResolvedValue({
    data: {
      full_name: 'Updated Farmer',
      phone: null,
      municipality: 'Ubay',
      province: 'Bohol',
    },
    error: null,
  });

  await expect(
    updateFarmerProfile({
      full_name: 'Updated Farmer',
      phone: null,
      municipality: 'Ubay',
    }),
  ).resolves.toEqual({
    full_name: 'Updated Farmer',
    phone: null,
    municipality: 'Ubay',
    province: 'Bohol',
  });
  expect(query.update).toHaveBeenCalledWith({
    full_name: 'Updated Farmer',
    phone: null,
    municipality: 'Ubay',
    province: 'Bohol',
  });
  expect(query.eq).toHaveBeenCalledWith('id', 'authenticated-user');
});
