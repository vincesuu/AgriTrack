import { BOHOL_LOCATIONS } from '../constants/boholLocations';
import type { BoholLocation } from '../types/bohol';
import { supabase } from './supabase';

export type FarmerProfile = {
  full_name: string | null;
  phone: string | null;
  municipality: BoholLocation | null;
  province: string;
};

export type UpdateFarmerProfileInput = {
  full_name: string;
  phone: string | null;
  municipality: BoholLocation;
};

async function getAuthenticatedUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    throw new Error('Please sign in again to manage your profile.');
  }
  return data.user.id;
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
  const userId = await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from('profiles')
    .select('full_name, phone, municipality, province')
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) {
    throw new Error(
      'Could not load your profile. Check your connection and try again.',
    );
  }

  return toFarmerProfile(data);
}

export async function updateFarmerProfile(
  input: UpdateFarmerProfileInput,
): Promise<FarmerProfile> {
  const userId = await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from('profiles')
    .update({
      full_name: input.full_name,
      phone: input.phone,
      municipality: input.municipality,
      province: 'Bohol',
    })
    .eq('id', userId)
    .select('full_name, phone, municipality, province')
    .single();

  if (error || !data) {
    throw new Error('Could not save your profile. Please check the details and try again.');
  }

  return toFarmerProfile(data);
}
