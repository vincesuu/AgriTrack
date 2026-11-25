import { runSupabaseRequest } from './requestTimeout';
import { BOHOL_LOCATIONS } from '../constants/boholLocations';
import { supabase } from './supabase';
import { getLocalAuthenticatedUserId } from './farmService';

import {
  isFarmerProfile,
  type FarmerProfile,
  type UpdateFarmerProfileInput,
} from '../types/profile';
import {
  fetchResourceWithCache,
  getResourceRequestEpoch,
  updateCachedResource,
} from './cacheService';
import { enqueueProfileUpdate, getProfileQueue } from './offlineQueueService';
import { isNetworkFailure } from './networkErrors';
import { syncPendingOperations } from './offlineSyncService';

export type { FarmerProfile, UpdateFarmerProfileInput } from '../types/profile';

const PROFILE_COLUMNS = 'full_name, phone, municipality, province';

function saveProfileCache(userId: string, profile: FarmerProfile) {
  return updateCachedResource(
    userId,
    'profile',
    isFarmerProfile,
    () => profile,
    profile,
  );
}

async function getAuthenticatedUserId(): Promise<string> {
  return getLocalAuthenticatedUserId(
    'Please sign in again to manage your profile.',
  );
}

function toFarmerProfile(data: {
  full_name: unknown;
  phone: unknown;
  municipality: unknown;
  province: unknown;
}): FarmerProfile {
  return {
    full_name: typeof data.full_name === 'string' ? data.full_name : null,
    phone: typeof data.phone === 'string' ? data.phone : null,
    municipality:
      BOHOL_LOCATIONS.find(location => location === data.municipality) ?? null,
    province: typeof data.province === 'string' ? data.province : 'Bohol',
  };
}

export async function getFarmerProfile(): Promise<FarmerProfile> {
  const requestEpoch = getResourceRequestEpoch();
  const userId = await getAuthenticatedUserId();
  const pending = await getProfileQueue(userId);
  if (pending.length > 0) {
    // Return the durable local edit immediately; focus still retries sync.
    syncPendingOperations().catch(() => undefined);
    return pending[pending.length - 1].payload;
  }
  const result = await fetchResourceWithCache({
    userId,
    requestEpoch,
    resource: 'profile',
    isValidData: isFarmerProfile,
    fetchFresh: async () => {
      const { data, error } = await runSupabaseRequest(
        supabase
          .from('profiles')
          .select(PROFILE_COLUMNS)
          .eq('id', userId)
          .maybeSingle(),
      );
      if (error || !data) {
        throw new Error(
          'Could not load your profile. Check your connection and try again.',
        );
      }
      return toFarmerProfile(data);
    },
  });
  const latest = await getProfileQueue(userId);
  return latest.length > 0 ? latest[latest.length - 1].payload : result.data;
}

export async function updateFarmerProfile(
  input: UpdateFarmerProfileInput,
): Promise<FarmerProfile> {
  const userId = await getAuthenticatedUserId();
  const profile: FarmerProfile = {
    full_name: input.full_name,
    phone: input.phone,
    municipality: input.municipality,
    province: 'Bohol',
  };
  if ((await getProfileQueue(userId)).length > 0) {
    await enqueueProfileUpdate(userId, profile);
    await saveProfileCache(userId, profile);
    return profile;
  }
  try {
    const { data, error } = await runSupabaseRequest(
      supabase
        .from('profiles')
        .update(profile)
        .eq('id', userId)
        .select(PROFILE_COLUMNS)
        .single(),
    );
    if (error) {
      throw error;
    }
    if (!data) {
      throw new Error(
        'Could not save your profile. Please check the details and try again.',
      );
    }
    const savedProfile = toFarmerProfile(data);
    await saveProfileCache(userId, savedProfile);
    return savedProfile;
  } catch (error) {
    if (!isNetworkFailure(error)) {
      throw new Error(
        'Could not save your profile. Please check the details and try again.',
        { cause: error },
      );
    }
    await enqueueProfileUpdate(userId, profile);
    await saveProfileCache(userId, profile);
    return profile;
  }
}
