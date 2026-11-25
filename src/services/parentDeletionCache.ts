import { updateCachedResourceStrict } from './cacheService';
import {
  isActivityArray,
  isCropArray,
  isCropProblemArray,
  isFarmArray,
} from '../utils/cacheValidators';

// Mirror the database foreign keys before acknowledging a parent deletion.
// Failure must retain its queue entry so cleanup can be retried safely.
export async function reconcileParentDeletionCache(
  userId: string,
  entity: 'farm' | 'crop',
  id: string,
): Promise<void> {
  if (entity === 'farm') {
    await updateCachedResourceStrict(userId, 'crops', isCropArray, [], rows =>
      rows.filter(row => row.farm_id !== id),
    );
    await updateCachedResourceStrict(
      userId,
      'activities',
      isActivityArray,
      [],
      rows => rows.filter(row => row.farm_id !== id),
    );
    await updateCachedResourceStrict(
      userId,
      'crop-problems',
      isCropProblemArray,
      [],
      rows => rows.filter(row => row.farm_id !== id),
    );
    await updateCachedResourceStrict(userId, 'farms', isFarmArray, [], rows =>
      rows.filter(row => row.id !== id),
    );
  } else {
    await updateCachedResourceStrict(
      userId,
      'crop-problems',
      isCropProblemArray,
      [],
      rows => rows.filter(row => row.crop_id !== id),
    );
    await updateCachedResourceStrict(
      userId,
      'activities',
      isActivityArray,
      [],
      rows =>
        rows.map(row => (row.crop_id === id ? { ...row, crop_id: null } : row)),
    );
    await updateCachedResourceStrict(userId, 'crops', isCropArray, [], rows =>
      rows.filter(row => row.id !== id),
    );
  }
}
