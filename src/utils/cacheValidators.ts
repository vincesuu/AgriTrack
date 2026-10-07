import { BOHOL_LOCATIONS } from '../constants/boholLocations';
import type { Activity, ActivityType } from '../types/activity';
import type { Crop, CropStatus } from '../types/crop';
import type {
  CropProblem,
  CropProblemSeverity,
  CropProblemStatus,
  CropProblemType,
} from '../types/cropProblem';
import type { FarmRecord } from '../types/farm';

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isNullableString(value: unknown): value is string | null {
  return value === null || isString(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || isFiniteNumber(value);
}

function isOneOf<T extends string>(
  value: unknown,
  values: readonly T[],
): value is T {
  return typeof value === 'string' && values.some(item => item === value);
}

const cropStatuses: readonly CropStatus[] = [
  'Planned',
  'Planted',
  'Growing',
  'Ready for Harvest',
  'Harvested',
];

const activityTypes: readonly ActivityType[] = [
  'Land Preparation',
  'Planting',
  'Watering',
  'Fertilizing',
  'Weeding',
  'Pest Control',
  'Harvesting',
  'Other',
];

const problemTypes: readonly CropProblemType[] = [
  'Pest',
  'Disease',
  'Nutrient Deficiency',
  'Weed',
  'Weather Damage',
  'Water Issue',
  'Other',
];

const problemSeverities: readonly CropProblemSeverity[] = [
  'Low',
  'Moderate',
  'High',
  'Critical',
];

const problemStatuses: readonly CropProblemStatus[] = [
  'Open',
  'Monitoring',
  'Resolved',
];

export function isFarmRecordData(value: unknown): value is FarmRecord {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.owner_id) &&
    isString(value.farm_name) &&
    isOneOf(value.municipality, BOHOL_LOCATIONS) &&
    isString(value.province) &&
    isFiniteNumber(value.area_hectares) &&
    isString(value.primary_crop) &&
    isNullableNumber(value.latitude) &&
    isNullableNumber(value.longitude) &&
    isString(value.created_at) &&
    isString(value.updated_at) &&
    (!('syncStatus' in value) ||
      value.syncStatus === 'pending' ||
      value.syncStatus === 'syncing' ||
      value.syncStatus === 'failed')
  );
}

export function isCropRecordData(value: unknown): value is Crop {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.farm_id) &&
    isString(value.crop_name) &&
    isNullableString(value.variety) &&
    isNullableString(value.planting_date) &&
    isNullableString(value.expected_harvest_date) &&
    isOneOf(value.status, cropStatuses) &&
    isNullableString(value.notes) &&
    isString(value.created_at) &&
    isString(value.updated_at) &&
    (!('syncStatus' in value) ||
      value.syncStatus === 'pending' ||
      value.syncStatus === 'syncing' ||
      value.syncStatus === 'failed')
  );
}

export function isActivityRecordData(value: unknown): value is Activity {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.farm_id) &&
    isNullableString(value.crop_id) &&
    isOneOf(value.activity_type, activityTypes) &&
    isString(value.activity_date) &&
    isNullableString(value.notes) &&
    isString(value.created_at) &&
    isString(value.updated_at) &&
    (!('syncStatus' in value) ||
      value.syncStatus === 'pending' ||
      value.syncStatus === 'syncing' ||
      value.syncStatus === 'failed')
  );
}

export function isCropProblemRecordData(value: unknown): value is CropProblem {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.farm_id) &&
    isString(value.crop_id) &&
    isOneOf(value.problem_type, problemTypes) &&
    isOneOf(value.severity, problemSeverities) &&
    isString(value.observed_date) &&
    isString(value.description) &&
    isOneOf(value.status, problemStatuses) &&
    isString(value.created_at) &&
    isString(value.updated_at) &&
    (!('syncStatus' in value) ||
      value.syncStatus === 'pending' ||
      value.syncStatus === 'syncing' ||
      value.syncStatus === 'failed')
  );
}

function isArrayOf<T>(
  value: unknown,
  isItem: (item: unknown) => item is T,
): value is T[] {
  return Array.isArray(value) && value.every(isItem);
}

export const isFarmArray = (value: unknown): value is FarmRecord[] =>
  isArrayOf(value, isFarmRecordData);

export const isCropArray = (value: unknown): value is Crop[] =>
  isArrayOf(value, isCropRecordData);

export const isActivityArray = (value: unknown): value is Activity[] =>
  isArrayOf(value, isActivityRecordData);

export const isCropProblemArray = (value: unknown): value is CropProblem[] =>
  isArrayOf(value, isCropProblemRecordData);
