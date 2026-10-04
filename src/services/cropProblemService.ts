import { supabase } from './supabase';
import { fetchResourceWithCache } from './cacheService';
import type { ResourceData } from './cacheService';
import { isCropProblemArray } from '../utils/cacheValidators';
import type {
  CreateCropProblemInput,
  CropProblem,
  UpdateCropProblemInput,
} from '../types/cropProblem';

const CROP_PROBLEM_COLUMNS =
  'id, farm_id, crop_id, problem_type, severity, observed_date, description, status, created_at, updated_at';

async function requireAuthenticatedUser(): Promise<void> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    throw new Error('Please sign in again to manage crop problem reports.');
  }
}

async function getCachedUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.user) {
    throw new Error('Please sign in again to manage crop problem reports.');
  }
  return data.session.user.id;
}

export async function getCropProblems(): Promise<ResourceData<CropProblem[]>> {
  const userId = await getCachedUserId();
  return fetchResourceWithCache({
    userId,
    resource: 'crop-problems',
    isValidData: isCropProblemArray,
    fetchFresh: async () => {
      const { data, error } = await supabase
        .from('crop_problems')
        .select(CROP_PROBLEM_COLUMNS)
        .order('observed_date', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) {
        throw new Error(
          'Could not load crop problem reports. Check your connection and try again.',
        );
      }

      return data;
    },
  });
}

export async function createCropProblem(
  input: CreateCropProblemInput,
): Promise<CropProblem> {
  await requireAuthenticatedUser();

  const { data, error } = await supabase
    .from('crop_problems')
    .insert({
      farm_id: input.farm_id,
      crop_id: input.crop_id,
      problem_type: input.problem_type,
      severity: input.severity,
      observed_date: input.observed_date,
      description: input.description,
      status: input.status,
    })
    .select(CROP_PROBLEM_COLUMNS)
    .single();

  if (error) {
    throw new Error(
      'Could not save the crop problem report. Check the details and try again.',
    );
  }

  return data as CropProblem;
}

export async function updateCropProblem(
  id: string,
  input: UpdateCropProblemInput,
): Promise<CropProblem> {
  await requireAuthenticatedUser();

  const { data, error } = await supabase
    .from('crop_problems')
    .update({
      farm_id: input.farm_id,
      crop_id: input.crop_id,
      problem_type: input.problem_type,
      severity: input.severity,
      observed_date: input.observed_date,
      description: input.description,
      status: input.status,
    })
    .eq('id', id)
    .select(CROP_PROBLEM_COLUMNS)
    .single();

  if (error) {
    throw new Error(
      'Could not update the crop problem report. Check the details and try again.',
    );
  }

  return data as CropProblem;
}

export async function deleteCropProblem(id: string): Promise<void> {
  await requireAuthenticatedUser();

  const { error } = await supabase
    .from('crop_problems')
    .delete()
    .eq('id', id)
    .select('id')
    .single();

  if (error) {
    throw new Error('Could not delete the crop problem report. Please try again.');
  }
}
