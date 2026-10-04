export type CropProblemType =
  | 'Pest'
  | 'Disease'
  | 'Nutrient Deficiency'
  | 'Weed'
  | 'Weather Damage'
  | 'Water Issue'
  | 'Other';

export type CropProblemSeverity = 'Low' | 'Moderate' | 'High' | 'Critical';

export type CropProblemStatus = 'Open' | 'Monitoring' | 'Resolved';

export type CropProblem = {
  id: string;
  farm_id: string;
  crop_id: string;
  problem_type: CropProblemType;
  severity: CropProblemSeverity;
  observed_date: string;
  description: string;
  status: CropProblemStatus;
  created_at: string;
  updated_at: string;
};

export type CreateCropProblemInput = {
  farm_id: string;
  crop_id: string;
  problem_type: CropProblemType;
  severity: CropProblemSeverity;
  observed_date: string;
  description: string;
  status: CropProblemStatus;
};

export type UpdateCropProblemInput = CreateCropProblemInput;
