export type CropStatus =
  | 'Planned'
  | 'Planted'
  | 'Growing'
  | 'Ready for Harvest'
  | 'Harvested';

export type Crop = {
  id: string;
  farm_id: string;
  crop_name: string;
  variety: string | null;
  planting_date: string | null;
  expected_harvest_date: string | null;
  status: CropStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
  syncStatus?: 'pending' | 'syncing' | 'failed';
};

export type CreateCropInput = {
  farm_id: string;
  crop_name: string;
  variety: string | null;
  planting_date: string | null;
  expected_harvest_date: string | null;
  status: CropStatus;
  notes: string | null;
};

export type UpdateCropInput = CreateCropInput;
