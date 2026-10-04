import { supabase } from './supabase';
import { fetchResourceWithCache } from './cacheService';
import type { ResourceData } from './cacheService';
import { isActivityArray } from '../utils/cacheValidators';
import type {
  Activity,
  CreateActivityInput,
  UpdateActivityInput,
} from '../types/activity';

const ACTIVITY_COLUMNS =
  'id, farm_id, crop_id, activity_type, activity_date, notes, created_at, updated_at';

async function requireAuthenticatedUser(): Promise<void> {
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    throw new Error('Please sign in again to manage activities.');
  }
}

async function getCachedUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.user) {
    throw new Error('Please sign in again to manage activities.');
  }
  return data.session.user.id;
}

export async function getActivities(): Promise<ResourceData<Activity[]>> {
  const userId = await getCachedUserId();
  return fetchResourceWithCache({
    userId,
    resource: 'activities',
    isValidData: isActivityArray,
    fetchFresh: async () => {
      const { data, error } = await supabase
        .from('activities')
        .select(ACTIVITY_COLUMNS)
        .order('activity_date', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) {
        throw new Error(
          'Could not load activities. Check your connection and try again.',
        );
      }

      return data;
    },
  });
}

export async function createActivity(
  input: CreateActivityInput,
): Promise<Activity> {
  await requireAuthenticatedUser();

  const { data, error } = await supabase
    .from('activities')
    .insert({
      farm_id: input.farm_id,
      crop_id: input.crop_id,
      activity_type: input.activity_type,
      activity_date: input.activity_date,
      notes: input.notes,
    })
    .select(ACTIVITY_COLUMNS)
    .single();

  if (error) {
    throw new Error(
      'Could not save the activity. Check the details and try again.',
    );
  }

  return data as Activity;
}

export async function updateActivity(
  id: string,
  input: UpdateActivityInput,
): Promise<Activity> {
  await requireAuthenticatedUser();

  const { data, error } = await supabase
    .from('activities')
    .update({
      farm_id: input.farm_id,
      crop_id: input.crop_id,
      activity_type: input.activity_type,
      activity_date: input.activity_date,
      notes: input.notes,
    })
    .eq('id', id)
    .select(ACTIVITY_COLUMNS)
    .single();

  if (error) {
    throw new Error(
      'Could not update the activity. Check the details and try again.',
    );
  }

  return data as Activity;
}

export async function deleteActivity(id: string): Promise<void> {
  await requireAuthenticatedUser();

  const { error } = await supabase
    .from('activities')
    .delete()
    .eq('id', id)
    .select('id')
    .single();

  if (error) {
    throw new Error('Could not delete the activity. Please try again.');
  }
}
