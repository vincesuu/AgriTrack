export type ActivityType =
  | 'Land Preparation'
  | 'Planting'
  | 'Watering'
  | 'Fertilizing'
  | 'Weeding'
  | 'Pest Control'
  | 'Harvesting'
  | 'Other';

export type Activity = {
  id: string;
  farm_id: string;
  crop_id: string | null;
  activity_type: ActivityType;
  activity_date: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type CreateActivityInput = {
  farm_id: string;
  crop_id: string | null;
  activity_type: ActivityType;
  activity_date: string;
  notes: string | null;
};

export type UpdateActivityInput = CreateActivityInput;
