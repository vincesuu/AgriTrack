import { BOHOL_LOCATIONS } from '../constants/boholLocations';
import type { BoholLocation } from './bohol';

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

export function isFarmerProfile(value: unknown): value is FarmerProfile {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const profile = value as Record<string, unknown>;
  return (
    (profile.full_name === null || typeof profile.full_name === 'string') &&
    (profile.phone === null || typeof profile.phone === 'string') &&
    (profile.municipality === null ||
      BOHOL_LOCATIONS.some(location => location === profile.municipality)) &&
    typeof profile.province === 'string'
  );
}
