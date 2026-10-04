import type { BoholLocation } from './bohol';

export type FarmRecord = {
  id: string;
  owner_id: string;
  farm_name: string;
  municipality: BoholLocation;
  province: string;
  area_hectares: number;
  primary_crop: string;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
  updated_at: string;
  syncStatus?: 'pending' | 'syncing' | 'failed';
};

export type FarmPreview = {
  id: string;
  name: string;
  location: BoholLocation;
  area: string;
  crop: string;
};

export type CreateFarmInput = {
  farm_name: string;
  municipality: BoholLocation;
  area_hectares: number;
  primary_crop: string;
  latitude: number | null;
  longitude: number | null;
};

export type UpdateFarmInput = CreateFarmInput;
