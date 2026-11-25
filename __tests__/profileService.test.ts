import type { Session } from '@supabase/supabase-js';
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

beforeEach(() => {
  jest.clearAllMocks();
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
