import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CreateCropInput, Crop } from '../types/crop';
import type { CreateFarmInput, FarmRecord } from '../types/farm';
import type { Activity, CreateActivityInput } from '../types/activity';
import type { CreateCropProblemInput, CropProblem } from '../types/cropProblem';
import {
  isActivityRecordData,
  isCropRecordData,
  isCropProblemRecordData,
  isFarmRecordData,
} from '../utils/cacheValidators';
import { createUuidV4 } from '../utils/uuid';
import { withStorageLock } from './storageLock';
import { reconcileParentDeletionCache } from './parentDeletionCache';
import { isFarmerProfile, type FarmerProfile } from '../types/profile';

export type SyncState = 'pending' | 'syncing' | 'failed';
export type FarmSyncState = SyncState;

type OperationBase<
  Entity extends 'farm' | 'crop' | 'activity' | 'cropProblem' | 'profile',
> = {
  operationId: string;
  userId: string;
  entity: Entity;
  entityId: string;
  createdAt: string;
  retryCount: number;
  state: SyncState;
  lastError: string | null;
};

type FarmOperationBase = OperationBase<'farm'>;
type CropOperationBase = OperationBase<'crop'>;
type ActivityOperationBase = OperationBase<'activity'>;
type CropProblemOperationBase = OperationBase<'cropProblem'>;

export type FarmCreateOperation = FarmOperationBase & {
  operation: 'create';
  payload: FarmRecord;
};

export type FarmUpdateOperation = FarmOperationBase & {
  operation: 'update';
  payload: FarmRecord;
};

export type FarmDeleteOperation = FarmOperationBase & {
  operation: 'delete';
};

export type CropCreateOperation = CropOperationBase & {
  operation: 'create';
  payload: Crop;
};

export type CropUpdateOperation = CropOperationBase & {
  operation: 'update';
  payload: Crop;
};

export type CropDeleteOperation = CropOperationBase & {
  operation: 'delete';
};

export type ActivityCreateOperation = ActivityOperationBase & {
  operation: 'create';
  payload: Activity;
};

export type ActivityUpdateOperation = ActivityOperationBase & {
  operation: 'update';
  payload: Activity;
};

export type ActivityDeleteOperation = ActivityOperationBase & {
  operation: 'delete';
};

export type CropProblemCreateOperation = CropProblemOperationBase & {
  operation: 'create';
  payload: CropProblem;
};

export type CropProblemUpdateOperation = CropProblemOperationBase & {
  operation: 'update';
  payload: CropProblem;
};

export type CropProblemDeleteOperation = CropProblemOperationBase & {
  operation: 'delete';
};

export type FarmQueueOperation =
  | FarmCreateOperation
  | FarmUpdateOperation
  | FarmDeleteOperation;

export type CropQueueOperation =
  | CropCreateOperation
  | CropUpdateOperation
  | CropDeleteOperation;

export type ActivityQueueOperation =
  | ActivityCreateOperation
  | ActivityUpdateOperation
  | ActivityDeleteOperation;

export type CropProblemQueueOperation =
  | CropProblemCreateOperation
  | CropProblemUpdateOperation
  | CropProblemDeleteOperation;

export type OfflineQueueOperation =
  | FarmQueueOperation
  | CropQueueOperation
  | ActivityQueueOperation
  | CropProblemQueueOperation
  | ProfileUpdateOperation;

export type ProfileUpdateOperation = OperationBase<'profile'> & {
  operation: 'update';
  payload: FarmerProfile;
};

export type FarmWithSyncStatus = FarmRecord & {
  syncStatus?: FarmSyncState;
};

export type CropWithSyncStatus = Crop & {
  syncStatus?: SyncState;
};

export type ActivityWithSyncStatus = Activity & {
  syncStatus?: SyncState;
};

export type CropProblemWithSyncStatus = CropProblem & {
  syncStatus?: SyncState;
};

function queueKey(userId: string): string {
  return `agritrack:${encodeURIComponent(userId)}:offlineQueue`;
}

const activeQueueReads = new Map<string, Promise<OfflineQueueOperation[]>>();

function isFarmSyncState(value: unknown): value is SyncState {
  return value === 'pending' || value === 'syncing' || value === 'failed';
}

function isQueueOperation(
  value: unknown,
  userId: string,
): value is OfflineQueueOperation {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const operation = value as Record<string, unknown>;
  if (
    operation.userId !== userId ||
    (operation.entity !== 'farm' &&
      operation.entity !== 'crop' &&
      operation.entity !== 'activity' &&
      operation.entity !== 'cropProblem' &&
      operation.entity !== 'profile') ||
    typeof operation.operationId !== 'string' ||
    typeof operation.entityId !== 'string' ||
    typeof operation.createdAt !== 'string' ||
    !Number.isFinite(Date.parse(operation.createdAt)) ||
    !Number.isInteger(operation.retryCount) ||
    (operation.retryCount as number) < 0 ||
    !isFarmSyncState(operation.state) ||
    !(operation.lastError === null || typeof operation.lastError === 'string')
  ) {
    return false;
  }

  if (operation.entity === 'profile') {
    return (
      operation.operation === 'update' &&
      operation.entityId === userId &&
      isFarmerProfile(operation.payload)
    );
  }
  if (operation.entity === 'farm') {
    if (operation.operation === 'create' || operation.operation === 'update') {
      return (
        isFarmRecordData(operation.payload) &&
        operation.payload.id === operation.entityId &&
        operation.payload.owner_id === userId
      );
    }
    return operation.operation === 'delete';
  }

  if (operation.entity === 'crop') {
    if (operation.operation === 'create' || operation.operation === 'update') {
      return (
        isCropRecordData(operation.payload) &&
        operation.payload.id === operation.entityId
      );
    }
    return operation.operation === 'delete';
  }

  if (operation.entity === 'activity') {
    if (operation.operation === 'create' || operation.operation === 'update') {
      return (
        isActivityRecordData(operation.payload) &&
        operation.payload.id === operation.entityId
      );
    }
    return operation.operation === 'delete';
  }

  if (operation.operation === 'create' || operation.operation === 'update') {
    return (
      isCropProblemRecordData(operation.payload) &&
      operation.payload.id === operation.entityId
    );
  }
  return operation.operation === 'delete';
}

async function readQueueFromStorage(
  userId: string,
): Promise<OfflineQueueOperation[]> {
  let serialized: string | null;
  try {
    serialized = await AsyncStorage.getItem(queueKey(userId));
  } catch (error) {
    throw new Error('Could not read saved changes from this device.', {
      cause: error,
    });
  }
  if (serialized === null) {
    return [];
  }

  let value: unknown;
  try {
    value = JSON.parse(serialized);
  } catch (error) {
    throw new Error(
      'Saved changes could not be read. Keep this account signed in and try again.',
      { cause: error },
    );
  }
  if (
    !Array.isArray(value) ||
    !value.every(operation => isQueueOperation(operation, userId))
  ) {
    throw new Error(
      'Saved changes are invalid and were kept on this device. Contact support before clearing app data.',
    );
  }
  return value.map(operation =>
    operation.state === 'syncing'
      ? {
          ...operation,
          state: 'pending',
          lastError: null,
          // Older installs marked syncing before recording an attempt count.
          retryCount: Math.max(1, operation.retryCount),
        }
      : operation,
  );
}

function readQueue(userId: string): Promise<OfflineQueueOperation[]> {
  const key = queueKey(userId);
  const activeRead = activeQueueReads.get(key);
  if (activeRead) {
    return activeRead;
  }

  const pendingRead = readQueueFromStorage(userId);
  activeQueueReads.set(key, pendingRead);
  pendingRead.then(
    () => {
      if (activeQueueReads.get(key) === pendingRead) {
        activeQueueReads.delete(key);
      }
    },
    () => {
      if (activeQueueReads.get(key) === pendingRead) {
        activeQueueReads.delete(key);
      }
    },
  );
  return pendingRead;
}

async function writeQueue(
  userId: string,
  operations: OfflineQueueOperation[],
): Promise<void> {
  const key = queueKey(userId);
  activeQueueReads.delete(key);
  try {
    if (operations.length === 0) {
      await AsyncStorage.removeItem(key);
    } else {
      await AsyncStorage.setItem(key, JSON.stringify(operations));
    }
    activeQueueReads.delete(key);
  } catch (error) {
    throw new Error('Could not save changes on this device.', {
      cause: error,
    });
  }
}

function createOperationBase<
  Entity extends 'farm' | 'crop' | 'activity' | 'cropProblem' | 'profile',
>(userId: string, entity: Entity, entityId: string): OperationBase<Entity> {
  return {
    operationId: createUuidV4(),
    userId,
    entity,
    entityId,
    createdAt: new Date().toISOString(),
    retryCount: 0,
    state: 'pending',
    lastError: null,
  };
}

export function createLocalFarm(
  userId: string,
  input: CreateFarmInput,
): FarmRecord {
  const now = new Date().toISOString();
  return {
    id: createUuidV4(),
    owner_id: userId,
    farm_name: input.farm_name,
    municipality: input.municipality,
    province: 'Bohol',
    area_hectares: input.area_hectares,
    primary_crop: input.primary_crop,
    latitude: input.latitude,
    longitude: input.longitude,
    created_at: now,
    updated_at: now,
  };
}

export function createLocalCrop(input: CreateCropInput): Crop {
  const now = new Date().toISOString();
  return {
    id: createUuidV4(),
    ...input,
    created_at: now,
    updated_at: now,
  };
}

export function createLocalActivity(input: CreateActivityInput): Activity {
  const now = new Date().toISOString();
  return {
    id: createUuidV4(),
    ...input,
    created_at: now,
    updated_at: now,
  };
}

export function createLocalCropProblem(
  input: CreateCropProblemInput,
): CropProblem {
  const now = new Date().toISOString();
  return {
    id: createUuidV4(),
    ...input,
    created_at: now,
    updated_at: now,
  };
}

export async function getFarmQueue(
  userId: string,
): Promise<FarmQueueOperation[]> {
  return (await readQueue(userId)).filter(
    (operation): operation is FarmQueueOperation => operation.entity === 'farm',
  );
}

export async function getCropQueue(
  userId: string,
): Promise<CropQueueOperation[]> {
  return (await readQueue(userId)).filter(
    (operation): operation is CropQueueOperation => operation.entity === 'crop',
  );
}

export async function getActivityQueue(
  userId: string,
): Promise<ActivityQueueOperation[]> {
  return (await readQueue(userId)).filter(
    (operation): operation is ActivityQueueOperation =>
      operation.entity === 'activity',
  );
}

export async function getCropProblemQueue(
  userId: string,
): Promise<CropProblemQueueOperation[]> {
  return (await readQueue(userId)).filter(
    (operation): operation is CropProblemQueueOperation =>
      operation.entity === 'cropProblem',
  );
}

export async function getOfflineQueue(
  userId: string,
): Promise<OfflineQueueOperation[]> {
  return readQueue(userId);
}

export async function getProfileQueue(
  userId: string,
): Promise<ProfileUpdateOperation[]> {
  return (await readQueue(userId)).filter(
    (operation): operation is ProfileUpdateOperation =>
      operation.entity === 'profile',
  );
}

export function enqueueProfileUpdate(
  userId: string,
  profile: FarmerProfile,
): Promise<void> {
  return withStorageLock(queueKey(userId), async () => {
    const operations = await readQueue(userId);
    const previous = operations.find(
      operation => operation.entity === 'profile',
    );
    await writeQueue(userId, [
      ...operations.filter(operation => operation.entity !== 'profile'),
      {
        ...createOperationBase(userId, 'profile', userId),
        retryCount: previous?.retryCount ?? 0,
        operation: 'update',
        payload: profile,
      },
    ]);
  });
}

export async function enqueueFarmCreate(
  userId: string,
  farm: FarmRecord,
  attempted = false,
): Promise<void> {
  return withStorageLock(queueKey(userId), async () => {
    if (farm.owner_id !== userId) {
      throw new Error('Cannot queue a farm for a different signed-in account.');
    }
    const operations = await readQueue(userId);
    const remaining = operations.filter(
      operation =>
        operation.entity !== 'farm' || operation.entityId !== farm.id,
    );
    const base = createOperationBase(userId, 'farm', farm.id);
    const createOperation: FarmCreateOperation = {
      ...base,
      retryCount: attempted ? 1 : 0,
      operation: 'create',
      payload: farm,
    };
    await writeQueue(userId, [...remaining, createOperation]);
  });
}

export async function enqueueFarmUpdate(
  userId: string,
  farm: FarmRecord,
): Promise<void> {
  return withStorageLock(queueKey(userId), async () => {
    if (farm.owner_id !== userId) {
      throw new Error('Cannot queue a farm for a different signed-in account.');
    }
    const operations = await readQueue(userId);
    const createOperation = operations.find(
      (operation): operation is FarmCreateOperation =>
        operation.entity === 'farm' &&
        operation.entityId === farm.id &&
        operation.operation === 'create',
    );
    if (createOperation) {
      const updatedCreate: FarmCreateOperation = {
        ...createOperation,
        operationId: createUuidV4(),
        payload: farm,
        lastError: null,
        state: 'pending',
      };
      await writeQueue(userId, [
        ...operations.filter(
          operation =>
            operation.entity !== 'farm' || operation.entityId !== farm.id,
        ),
        updatedCreate,
      ]);
      return;
    }

    const previousUpdate = operations.find(
      (operation): operation is FarmUpdateOperation =>
        operation.entity === 'farm' &&
        operation.entityId === farm.id &&
        operation.operation === 'update',
    );
    const updateOperation: FarmUpdateOperation = previousUpdate
      ? {
          ...previousUpdate,
          operationId: createUuidV4(),
          payload: farm,
          state: 'pending',
          lastError: null,
        }
      : {
          ...createOperationBase(userId, 'farm', farm.id),
          operation: 'update',
          payload: farm,
        };
    await writeQueue(userId, [
      ...operations.filter(
        operation =>
          operation.entity !== 'farm' ||
          operation.entityId !== farm.id ||
          operation.operation !== 'update',
      ),
      updateOperation,
    ]);
  });
}

export async function enqueueFarmDelete(
  userId: string,
  farmId: string,
  confirmedRemoteDelete = false,
): Promise<'cancelled-create' | 'queued-delete'> {
  return withStorageLock(queueKey(userId), async () => {
    let saved = await readQueue(userId);
    if (
      confirmedRemoteDelete &&
      !saved.some(
        operation =>
          operation.entity === 'farm' &&
          operation.entityId === farmId &&
          operation.operation === 'delete',
      )
    ) {
      saved = [
        ...saved.filter(
          operation =>
            operation.entity !== 'farm' || operation.entityId !== farmId,
        ),
        { ...createOperationBase(userId, 'farm', farmId), operation: 'delete' },
      ];
      await writeQueue(userId, saved);
    }
    await reconcileParentDeletionCache(userId, 'farm', farmId);
    const operations = saved.filter(
      operation =>
        operation.entity === 'farm' ||
        operation.entity === 'profile' ||
        operation.operation === 'delete' ||
        operation.payload.farm_id !== farmId,
    );
    const hasCreate = operations.some(
      operation =>
        operation.entity === 'farm' &&
        operation.entityId === farmId &&
        operation.operation === 'create' &&
        operation.retryCount === 0,
    );
    if (hasCreate) {
      await writeQueue(
        userId,
        operations.filter(
          operation =>
            operation.entity !== 'farm' || operation.entityId !== farmId,
        ),
      );
      return 'cancelled-create';
    }

    const remaining = operations.filter(
      operation =>
        operation.entity !== 'farm' ||
        operation.entityId !== farmId ||
        (operation.operation !== 'update' && operation.operation !== 'create'),
    );
    const previousDelete = remaining.find(
      operation =>
        operation.entity === 'farm' &&
        operation.entityId === farmId &&
        operation.operation === 'delete',
    );
    if (previousDelete) {
      await writeQueue(userId, remaining);
      return 'queued-delete';
    }
    await writeQueue(userId, [
      ...remaining,
      {
        ...createOperationBase(userId, 'farm', farmId),
        operation: 'delete',
      },
    ]);
    return 'queued-delete';
  });
}

function assertParentsNotDeleted(
  operations: OfflineQueueOperation[],
  farmId: string,
  cropId?: string | null,
): void {
  if (
    operations.some(
      operation =>
        operation.operation === 'delete' &&
        ((operation.entity === 'farm' && operation.entityId === farmId) ||
          (operation.entity === 'crop' && operation.entityId === cropId)),
    )
  ) {
    throw new Error(
      'The selected farm or crop has a pending deletion. Choose an available record.',
    );
  }
}

export async function enqueueCropCreate(
  userId: string,
  crop: Crop,
  attempted = false,
): Promise<void> {
  return withStorageLock(queueKey(userId), async () => {
    const operations = await readQueue(userId);
    assertParentsNotDeleted(operations, crop.farm_id);
    const remaining = operations.filter(
      operation =>
        operation.entity !== 'crop' || operation.entityId !== crop.id,
    );
    await writeQueue(userId, [
      ...remaining,
      {
        ...createOperationBase(userId, 'crop', crop.id),
        retryCount: attempted ? 1 : 0,
        operation: 'create',
        payload: crop,
      },
    ]);
  });
}

export async function enqueueCropUpdate(
  userId: string,
  crop: Crop,
): Promise<void> {
  return withStorageLock(queueKey(userId), async () => {
    const operations = await readQueue(userId);
    assertParentsNotDeleted(operations, crop.farm_id);
    const createOperation = operations.find(
      (operation): operation is CropCreateOperation =>
        operation.entity === 'crop' &&
        operation.entityId === crop.id &&
        operation.operation === 'create',
    );
    if (createOperation) {
      await writeQueue(userId, [
        ...operations.filter(
          operation =>
            operation.entity !== 'crop' || operation.entityId !== crop.id,
        ),
        {
          ...createOperation,
          operationId: createUuidV4(),
          payload: crop,
          state: 'pending',
          lastError: null,
        },
      ]);
      return;
    }

    const previousUpdate = operations.find(
      (operation): operation is CropUpdateOperation =>
        operation.entity === 'crop' &&
        operation.entityId === crop.id &&
        operation.operation === 'update',
    );
    const updateOperation: CropUpdateOperation = previousUpdate
      ? {
          ...previousUpdate,
          operationId: createUuidV4(),
          payload: crop,
          state: 'pending',
          lastError: null,
        }
      : {
          ...createOperationBase(userId, 'crop', crop.id),
          operation: 'update',
          payload: crop,
        };
    await writeQueue(userId, [
      ...operations.filter(
        operation =>
          operation.entity !== 'crop' ||
          operation.entityId !== crop.id ||
          operation.operation !== 'update',
      ),
      updateOperation,
    ]);
  });
}

export async function enqueueCropDelete(
  userId: string,
  cropId: string,
  confirmedRemoteDelete = false,
): Promise<'cancelled-create' | 'queued-delete'> {
  return withStorageLock(queueKey(userId), async () => {
    let saved = await readQueue(userId);
    if (
      confirmedRemoteDelete &&
      !saved.some(
        operation =>
          operation.entity === 'crop' &&
          operation.entityId === cropId &&
          operation.operation === 'delete',
      )
    ) {
      saved = [
        ...saved.filter(
          operation =>
            operation.entity !== 'crop' || operation.entityId !== cropId,
        ),
        { ...createOperationBase(userId, 'crop', cropId), operation: 'delete' },
      ];
      await writeQueue(userId, saved);
    }
    await reconcileParentDeletionCache(userId, 'crop', cropId);
    const operations: OfflineQueueOperation[] = saved
      .filter(
        operation =>
          operation.entity !== 'cropProblem' ||
          operation.operation === 'delete' ||
          operation.payload.crop_id !== cropId,
      )
      .map(operation =>
        operation.entity === 'activity' &&
        operation.operation !== 'delete' &&
        operation.payload.crop_id === cropId
          ? {
              ...operation,
              operationId: createUuidV4(),
              state: 'pending' as const,
              lastError: null,
              payload: { ...operation.payload, crop_id: null },
            }
          : operation,
      );
    const hasCreate = operations.some(
      operation =>
        operation.entity === 'crop' &&
        operation.entityId === cropId &&
        operation.operation === 'create' &&
        operation.retryCount === 0,
    );
    if (hasCreate) {
      await writeQueue(
        userId,
        operations.filter(
          operation =>
            operation.entity !== 'crop' || operation.entityId !== cropId,
        ),
      );
      return 'cancelled-create';
    }

    const remaining = operations.filter(
      operation =>
        operation.entity !== 'crop' ||
        operation.entityId !== cropId ||
        (operation.operation !== 'update' && operation.operation !== 'create'),
    );
    if (
      remaining.some(
        operation =>
          operation.entity === 'crop' &&
          operation.entityId === cropId &&
          operation.operation === 'delete',
      )
    ) {
      await writeQueue(userId, remaining);
      return 'queued-delete';
    }
    await writeQueue(userId, [
      ...remaining,
      {
        ...createOperationBase(userId, 'crop', cropId),
        operation: 'delete',
      },
    ]);
    return 'queued-delete';
  });
}

export async function enqueueActivityCreate(
  userId: string,
  activity: Activity,
  attempted = false,
): Promise<void> {
  return withStorageLock(queueKey(userId), async () => {
    const operations = await readQueue(userId);
    assertParentsNotDeleted(operations, activity.farm_id, activity.crop_id);
    await writeQueue(userId, [
      ...operations.filter(
        operation =>
          operation.entity !== 'activity' || operation.entityId !== activity.id,
      ),
      {
        ...createOperationBase(userId, 'activity', activity.id),
        retryCount: attempted ? 1 : 0,
        operation: 'create',
        payload: activity,
      },
    ]);
  });
}

export async function enqueueActivityUpdate(
  userId: string,
  activity: Activity,
): Promise<void> {
  return withStorageLock(queueKey(userId), async () => {
    const operations = await readQueue(userId);
    assertParentsNotDeleted(operations, activity.farm_id, activity.crop_id);
    const createOperation = operations.find(
      (operation): operation is ActivityCreateOperation =>
        operation.entity === 'activity' &&
        operation.entityId === activity.id &&
        operation.operation === 'create',
    );
    if (createOperation) {
      await writeQueue(userId, [
        ...operations.filter(
          operation =>
            operation.entity !== 'activity' ||
            operation.entityId !== activity.id,
        ),
        {
          ...createOperation,
          operationId: createUuidV4(),
          payload: activity,
          state: 'pending',
          lastError: null,
        },
      ]);
      return;
    }

    const previousUpdate = operations.find(
      (operation): operation is ActivityUpdateOperation =>
        operation.entity === 'activity' &&
        operation.entityId === activity.id &&
        operation.operation === 'update',
    );
    const updateOperation: ActivityUpdateOperation = previousUpdate
      ? {
          ...previousUpdate,
          operationId: createUuidV4(),
          payload: activity,
          state: 'pending',
          lastError: null,
        }
      : {
          ...createOperationBase(userId, 'activity', activity.id),
          operation: 'update',
          payload: activity,
        };
    await writeQueue(userId, [
      ...operations.filter(
        operation =>
          operation.entity !== 'activity' ||
          operation.entityId !== activity.id ||
          operation.operation !== 'update',
      ),
      updateOperation,
    ]);
  });
}

export async function enqueueActivityDelete(
  userId: string,
  activityId: string,
): Promise<'cancelled-create' | 'queued-delete'> {
  return withStorageLock(queueKey(userId), async () => {
    const operations = await readQueue(userId);
    const hasCreate = operations.some(
      operation =>
        operation.entity === 'activity' &&
        operation.entityId === activityId &&
        operation.operation === 'create' &&
        operation.retryCount === 0,
    );
    if (hasCreate) {
      await writeQueue(
        userId,
        operations.filter(
          operation =>
            operation.entity !== 'activity' ||
            operation.entityId !== activityId,
        ),
      );
      return 'cancelled-create';
    }

    const remaining = operations.filter(
      operation =>
        operation.entity !== 'activity' ||
        operation.entityId !== activityId ||
        (operation.operation !== 'update' && operation.operation !== 'create'),
    );
    if (
      remaining.some(
        operation =>
          operation.entity === 'activity' &&
          operation.entityId === activityId &&
          operation.operation === 'delete',
      )
    ) {
      return 'queued-delete';
    }
    await writeQueue(userId, [
      ...remaining,
      {
        ...createOperationBase(userId, 'activity', activityId),
        operation: 'delete',
      },
    ]);
    return 'queued-delete';
  });
}

export async function enqueueCropProblemCreate(
  userId: string,
  problem: CropProblem,
  attempted = false,
): Promise<void> {
  return withStorageLock(queueKey(userId), async () => {
    const operations = await readQueue(userId);
    assertParentsNotDeleted(operations, problem.farm_id, problem.crop_id);
    await writeQueue(userId, [
      ...operations.filter(
        operation =>
          operation.entity !== 'cropProblem' ||
          operation.entityId !== problem.id,
      ),
      {
        ...createOperationBase(userId, 'cropProblem', problem.id),
        retryCount: attempted ? 1 : 0,
        operation: 'create',
        payload: problem,
      },
    ]);
  });
}

export async function enqueueCropProblemUpdate(
  userId: string,
  problem: CropProblem,
): Promise<void> {
  return withStorageLock(queueKey(userId), async () => {
    const operations = await readQueue(userId);
    assertParentsNotDeleted(operations, problem.farm_id, problem.crop_id);
    const createOperation = operations.find(
      (operation): operation is CropProblemCreateOperation =>
        operation.entity === 'cropProblem' &&
        operation.entityId === problem.id &&
        operation.operation === 'create',
    );
    if (createOperation) {
      await writeQueue(userId, [
        ...operations.filter(
          operation =>
            operation.entity !== 'cropProblem' ||
            operation.entityId !== problem.id,
        ),
        {
          ...createOperation,
          operationId: createUuidV4(),
          payload: problem,
          state: 'pending',
          lastError: null,
        },
      ]);
      return;
    }

    const previousUpdate = operations.find(
      (operation): operation is CropProblemUpdateOperation =>
        operation.entity === 'cropProblem' &&
        operation.entityId === problem.id &&
        operation.operation === 'update',
    );
    const updateOperation: CropProblemUpdateOperation = previousUpdate
      ? {
          ...previousUpdate,
          operationId: createUuidV4(),
          payload: problem,
          state: 'pending',
          lastError: null,
        }
      : {
          ...createOperationBase(userId, 'cropProblem', problem.id),
          operation: 'update',
          payload: problem,
        };
    await writeQueue(userId, [
      ...operations.filter(
        operation =>
          operation.entity !== 'cropProblem' ||
          operation.entityId !== problem.id ||
          operation.operation !== 'update',
      ),
      updateOperation,
    ]);
  });
}

export async function enqueueCropProblemDelete(
  userId: string,
  problemId: string,
): Promise<'cancelled-create' | 'queued-delete'> {
  return withStorageLock(queueKey(userId), async () => {
    const operations = await readQueue(userId);
    const hasCreate = operations.some(
      operation =>
        operation.entity === 'cropProblem' &&
        operation.entityId === problemId &&
        operation.operation === 'create' &&
        operation.retryCount === 0,
    );
    if (hasCreate) {
      await writeQueue(
        userId,
        operations.filter(
          operation =>
            operation.entity !== 'cropProblem' ||
            operation.entityId !== problemId,
        ),
      );
      return 'cancelled-create';
    }

    const remaining = operations.filter(
      operation =>
        operation.entity !== 'cropProblem' ||
        operation.entityId !== problemId ||
        (operation.operation !== 'update' && operation.operation !== 'create'),
    );
    if (
      remaining.some(
        operation =>
          operation.entity === 'cropProblem' &&
          operation.entityId === problemId &&
          operation.operation === 'delete',
      )
    ) {
      return 'queued-delete';
    }
    await writeQueue(userId, [
      ...remaining,
      {
        ...createOperationBase(userId, 'cropProblem', problemId),
        operation: 'delete',
      },
    ]);
    return 'queued-delete';
  });
}

function getDeletedParentIds(
  operations: OfflineQueueOperation[],
  entity: 'farm' | 'crop',
): Set<string> {
  return new Set(
    operations
      .filter(
        operation =>
          operation.entity === entity && operation.operation === 'delete',
      )
      .map(operation => operation.entityId),
  );
}

export function mergeFarmQueue(
  farms: FarmRecord[],
  operations: FarmQueueOperation[],
): FarmWithSyncStatus[] {
  const merged = new Map<string, FarmWithSyncStatus>(
    farms.map(farm => [farm.id, farm]),
  );
  for (const operation of operations) {
    if (operation.operation === 'delete') {
      merged.delete(operation.entityId);
      continue;
    }
    merged.set(operation.entityId, {
      ...operation.payload,
      syncStatus: operation.state,
    });
  }
  return [...merged.values()].sort(
    (first, second) =>
      second.created_at.localeCompare(first.created_at) ||
      first.id.localeCompare(second.id),
  );
}

export function mergeCropQueue(
  crops: Crop[],
  operations: CropQueueOperation[],
  parents: OfflineQueueOperation[] = [],
): CropWithSyncStatus[] {
  const merged = new Map<string, CropWithSyncStatus>(
    crops.map(crop => [crop.id, crop]),
  );
  for (const operation of operations) {
    if (operation.operation === 'delete') {
      merged.delete(operation.entityId);
      continue;
    }
    merged.set(operation.entityId, {
      ...operation.payload,
      syncStatus: operation.state,
    });
  }
  const deletedFarms = getDeletedParentIds(parents, 'farm');
  return [...merged.values()]
    .filter(crop => !deletedFarms.has(crop.farm_id))
    .sort(
      (first, second) =>
        second.created_at.localeCompare(first.created_at) ||
        first.id.localeCompare(second.id),
    );
}

export function mergeActivityQueue(
  activities: Activity[],
  operations: ActivityQueueOperation[],
  parents: OfflineQueueOperation[] = [],
): ActivityWithSyncStatus[] {
  const merged = new Map<string, ActivityWithSyncStatus>(
    activities.map(activity => [activity.id, activity]),
  );
  for (const operation of operations) {
    if (operation.operation === 'delete') {
      merged.delete(operation.entityId);
      continue;
    }
    merged.set(operation.entityId, {
      ...operation.payload,
      syncStatus: operation.state,
    });
  }
  const deletedFarms = getDeletedParentIds(parents, 'farm');
  const deletedCrops = getDeletedParentIds(parents, 'crop');
  return [...merged.values()]
    .filter(activity => !deletedFarms.has(activity.farm_id))
    .map(activity =>
      activity.crop_id && deletedCrops.has(activity.crop_id)
        ? { ...activity, crop_id: null }
        : activity,
    )
    .sort(
      (first, second) =>
        second.activity_date.localeCompare(first.activity_date) ||
        second.created_at.localeCompare(first.created_at),
    );
}

export function mergeCropProblemQueue(
  problems: CropProblem[],
  operations: CropProblemQueueOperation[],
  parents: OfflineQueueOperation[] = [],
): CropProblemWithSyncStatus[] {
  const merged = new Map<string, CropProblemWithSyncStatus>(
    problems.map(problem => [problem.id, problem]),
  );
  for (const operation of operations) {
    if (operation.operation === 'delete') {
      merged.delete(operation.entityId);
      continue;
    }
    merged.set(operation.entityId, {
      ...operation.payload,
      syncStatus: operation.state,
    });
  }
  const deletedFarms = getDeletedParentIds(parents, 'farm');
  const deletedCrops = getDeletedParentIds(parents, 'crop');
  return [...merged.values()]
    .filter(
      problem =>
        !deletedFarms.has(problem.farm_id) &&
        !deletedCrops.has(problem.crop_id),
    )
    .sort(
      (first, second) =>
        second.observed_date.localeCompare(first.observed_date) ||
        second.created_at.localeCompare(first.created_at),
    );
}

export function getCropSyncStateMap(
  operations: CropQueueOperation[],
): Map<string, SyncState> {
  return new Map(
    operations.map(operation => [operation.entityId, operation.state]),
  );
}

export async function setOfflineOperationState(
  userId: string,
  operationId: string,
  state: SyncState,
  lastError: string | null,
  incrementRetry = false,
): Promise<boolean> {
  return withStorageLock(queueKey(userId), async () => {
    const operations = await readQueue(userId);
    if (!operations.some(operation => operation.operationId === operationId)) {
      return false;
    }
    await writeQueue(
      userId,
      operations.map(operation =>
        operation.operationId === operationId
          ? {
              ...operation,
              state,
              lastError,
              retryCount:
                operation.retryCount +
                (incrementRetry || state === 'syncing' ? 1 : 0),
            }
          : operation,
      ),
    );
    return true;
  });
}

export function getFarmSyncStateMap(
  operations: FarmQueueOperation[],
): Map<string, FarmSyncState> {
  return new Map(
    operations.map(operation => [operation.entityId, operation.state]),
  );
}

export async function setFarmOperationState(
  userId: string,
  operationId: string,
  state: FarmSyncState,
  lastError: string | null,
  incrementRetry = false,
): Promise<boolean> {
  return setOfflineOperationState(
    userId,
    operationId,
    state,
    lastError,
    incrementRetry,
  );
}

export async function removeOfflineOperation(
  userId: string,
  operationId: string,
): Promise<void> {
  return withStorageLock(queueKey(userId), async () => {
    const operations = await readQueue(userId);
    await writeQueue(
      userId,
      operations.filter(operation => operation.operationId !== operationId),
    );
  });
}

export async function removeFarmOperation(
  userId: string,
  operationId: string,
): Promise<void> {
  return removeOfflineOperation(userId, operationId);
}

export async function removeFarmOperationsForEntity(
  userId: string,
  entityId: string,
): Promise<void> {
  return withStorageLock(queueKey(userId), async () => {
    const operations = await readQueue(userId);
    await writeQueue(
      userId,
      operations.filter(
        operation =>
          operation.entity !== 'farm' || operation.entityId !== entityId,
      ),
    );
  });
}

export async function removeCropOperationsForEntity(
  userId: string,
  entityId: string,
): Promise<void> {
  return withStorageLock(queueKey(userId), async () => {
    const operations = await readQueue(userId);
    await writeQueue(
      userId,
      operations.filter(
        operation =>
          operation.entity !== 'crop' || operation.entityId !== entityId,
      ),
    );
  });
}

export async function removeActivityOperationsForEntity(
  userId: string,
  entityId: string,
): Promise<void> {
  return withStorageLock(queueKey(userId), async () => {
    const operations = await readQueue(userId);
    await writeQueue(
      userId,
      operations.filter(
        operation =>
          operation.entity !== 'activity' || operation.entityId !== entityId,
      ),
    );
  });
}

export async function removeCropProblemOperationsForEntity(
  userId: string,
  entityId: string,
): Promise<void> {
  return withStorageLock(queueKey(userId), async () => {
    const operations = await readQueue(userId);
    await writeQueue(
      userId,
      operations.filter(
        operation =>
          operation.entity !== 'cropProblem' || operation.entityId !== entityId,
      ),
    );
  });
}
