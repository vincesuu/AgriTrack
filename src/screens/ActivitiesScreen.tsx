import { useCallback, useMemo, useRef, useState } from 'react';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import {
  ActivityIndicator,
  useWindowDimensions,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Bug from 'lucide-react-native/icons/bug';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import ClipboardList from 'lucide-react-native/icons/clipboard-list';
import Droplets from 'lucide-react-native/icons/droplets';
import Leaf from 'lucide-react-native/icons/leaf';
import MapPin from 'lucide-react-native/icons/map-pin';
import NotebookPen from 'lucide-react-native/icons/notebook-pen';
import Plus from 'lucide-react-native/icons/plus';
import Shovel from 'lucide-react-native/icons/shovel';
import Sprout from 'lucide-react-native/icons/sprout';
import Wheat from 'lucide-react-native/icons/wheat';
import X from 'lucide-react-native/icons/x';
import type { LucideIcon } from 'lucide-react-native';
import TypeThumbnail from '../components/TypeThumbnail';
import ActivityCropSelector from '../components/ActivityCropSelector';
import CachedDataNotice from '../components/CachedDataNotice';
import EmptyState from '../components/EmptyState';
import FarmSelector from '../components/FarmSelector';
import IconActionButton from '../components/IconActionButton';
import { RecordListRow } from '../components/RecordList';
import ScreenLayout from '../components/ScreenLayout';
import FeatureIcon from '../components/FeatureIcon';
import StatusLabel from '../components/StatusLabel';
import SyncNotice from '../components/SyncNotice';
import { getActivityThumbnail } from '../constants/agriculturalImages';
import type { ActivityWithSyncStatus } from '../services/offlineQueueService';
import { colors, radii, spacing, typography } from '../constants/theme';
import { getCrops } from '../services/cropService';
import { getFarms } from '../services/farmService';
import {
  createActivity,
  deleteActivity,
  getActivities,
  getActivityQueueSummary,
  updateActivity,
} from '../services/activityService';
import { syncPendingOperations } from '../services/offlineSyncService';
import type { ActivityType, CreateActivityInput } from '../types/activity';
import type { Crop } from '../types/crop';
import type { FarmRecord } from '../types/farm';
import type { RootTabParamList } from '../navigation/types';

const ACTIVITY_TYPES: ActivityType[] = [
  'Land Preparation',
  'Planting',
  'Watering',
  'Fertilizing',
  'Weeding',
  'Pest Control',
  'Harvesting',
  'Other',
];

type ActivitiesNavigation = BottomTabNavigationProp<
  RootTabParamList,
  'Activities'
>;

type ActivityFormValues = {
  farmId: string | null;
  cropId: string | null;
  activityType: ActivityType;
  activityDate: string;
  notes: string;
};

function getLocalDateString(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function makeEmptyForm(): ActivityFormValues {
  return {
    farmId: null,
    cropId: null,
    activityType: 'Land Preparation',
    activityDate: getLocalDateString(),
    notes: '',
  };
}

function normalizeActivityDate(value: string): string {
  const date = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error('Activity date must use YYYY-MM-DD format.');
  }

  const [year, month, day] = date.split('-').map(Number);
  const parsedDate = new Date(0);
  parsedDate.setUTCHours(0, 0, 0, 0);
  parsedDate.setUTCFullYear(year, month - 1, day);

  if (
    year < 1 ||
    parsedDate.getUTCFullYear() !== year ||
    parsedDate.getUTCMonth() !== month - 1 ||
    parsedDate.getUTCDate() !== day
  ) {
    throw new Error('Enter a valid calendar date.');
  }

  return date;
}

function getValidatedInput(
  values: ActivityFormValues,
  crops: Crop[],
): CreateActivityInput {
  if (!values.farmId) {
    throw new Error('Choose a farm for this activity.');
  }
  if (!ACTIVITY_TYPES.includes(values.activityType)) {
    throw new Error('Choose a valid activity type.');
  }
  if (
    values.cropId &&
    !crops.some(
      crop => crop.id === values.cropId && crop.farm_id === values.farmId,
    )
  ) {
    throw new Error('Choose a crop that belongs to the selected farm.');
  }

  return {
    farm_id: values.farmId,
    crop_id: values.cropId,
    activity_type: values.activityType,
    activity_date: normalizeActivityDate(values.activityDate),
    notes: values.notes.trim() || null,
  };
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

const activityIcons: Record<ActivityType, LucideIcon> = {
  'Land Preparation': Shovel,
  Planting: Sprout,
  Watering: Droplets,
  Fertilizing: Sprout,
  Weeding: Leaf,
  'Pest Control': Bug,
  Harvesting: Wheat,
  Other: ClipboardList,
};

function getActivityVisual(type: ActivityType): {
  background: string;
  foreground: string;
  label: string;
} {
  if (type === 'Harvesting') {
    return { background: '#E7D6A8', foreground: '#665632', label: 'Harvest' };
  }
  if (type === 'Watering') {
    return { background: '#CFE1DF', foreground: '#315A59', label: 'Water' };
  }
  if (type === 'Pest Control' || type === 'Weeding') {
    return { background: '#E1D4B8', foreground: '#68583A', label: type };
  }
  if (type === 'Land Preparation') {
    return { background: '#CDBE9D', foreground: '#594936', label: 'Prepare' };
  }
  if (type === 'Planting') {
    return { background: '#CFE2C6', foreground: '#315840', label: 'Plant' };
  }
  if (type === 'Fertilizing') {
    return { background: '#DCE8B9', foreground: '#52612F', label: 'Feed' };
  }
  return { background: '#D7DFC7', foreground: '#405841', label: 'Activity' };
}

function formatActivityDate(value: string): string {
  const [year, month, day] = value.split('-');
  const monthNumber = Number(month);
  const dayNumber = Number(day);
  const monthName = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ][monthNumber - 1];

  return monthName && dayNumber > 0
    ? `${monthName} ${dayNumber}, ${year}`
    : value;
}

function ActivityScreen() {
  const { width, fontScale } = useWindowDimensions();
  const compactCards = width < 380 || fontScale > 1.2;
  const navigation = useNavigation<ActivitiesNavigation>();
  const [activities, setActivities] = useState<ActivityWithSyncStatus[]>([]);
  const [farms, setFarms] = useState<FarmRecord[]>([]);
  const [crops, setCrops] = useState<Crop[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingActivityId, setEditingActivityId] = useState<string | null>(
    null,
  );
  const [formValues, setFormValues] =
    useState<ActivityFormValues>(makeEmptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingActivityId, setDeletingActivityId] = useState<string | null>(
    null,
  );
  const [showingSavedData, setShowingSavedData] = useState(false);
  const [pendingOperations, setPendingOperations] = useState(0);
  const [failedOperations, setFailedOperations] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);
  const loadAttemptRef = useRef(0);
  const mutationInProgress = useRef(false);
  const isMutationInProgress = isSaving || deletingActivityId !== null;

  const loadData = useCallback(async (shouldSync = true) => {
    if (mutationInProgress.current) {
      return;
    }
    const loadAttempt = ++loadAttemptRef.current;
    const isCurrent = () => loadAttempt === loadAttemptRef.current;
    let showedCachedActivities = false;
    setIsLoading(!hasLoadedRef.current);
    setLoadError(null);
    setShowingSavedData(false);
    setSyncNotice(null);

    let beforeNetwork: Promise<unknown> | undefined;
    if (shouldSync) {
      setIsSyncing(true);
      beforeNetwork = syncPendingOperations()
        .catch(error => {
          if (isCurrent()) {
            setSyncNotice(
              `Could not sync yet: ${getErrorMessage(
                error,
                'Saved activity changes remain on this device.',
              )}`,
            );
          }
        })
        .finally(() => {
          if (isCurrent()) {
            setIsSyncing(false);
          }
        });
    }

    try {
      const [farmsRead, cropsRead, recordsRead] = await Promise.allSettled([
        getFarms({
          beforeNetwork,
          onCachedData: cached => {
            if (!isCurrent()) {
              return;
            }
            setFarms(cached.data);
            setShowingSavedData(true);
          },
        }),
        getCrops({
          beforeNetwork,
          onCachedData: cached => {
            if (!isCurrent()) {
              return;
            }
            setCrops(cached.data);
            setShowingSavedData(true);
          },
        }),
        getActivities({
          beforeNetwork,
          onCachedData: cached => {
            if (!isCurrent()) {
              return;
            }
            showedCachedActivities = true;
            hasLoadedRef.current = true;
            setActivities(cached.data);
            setPendingOperations(cached.pendingOperations);
            setFailedOperations(cached.failedOperations);
            setShowingSavedData(true);
            setIsLoading(false);
          },
        }),
      ]);
      if (!isCurrent()) {
        return;
      }
      if (recordsRead.status === 'rejected') {
        throw recordsRead.reason;
      }
      const loadedActivities = recordsRead.value;
      const loadedFarms =
        farmsRead.status === 'fulfilled' ? farmsRead.value : null;
      const loadedCrops =
        cropsRead.status === 'fulfilled' ? cropsRead.value : null;
      if (
        (!loadedFarms || !loadedCrops) &&
        loadedActivities.data.length === 0
      ) {
        throw new Error(
          'Could not load farm or crop details. Please try again.',
        );
      }
      if (!loadedFarms || !loadedCrops) {
        setSyncNotice(
          'Some farm or crop details could not load. Reopen this screen to retry.',
        );
      }
      hasLoadedRef.current = true;
      if (loadedFarms) {
        setFarms(loadedFarms.data);
      }
      if (loadedCrops) {
        setCrops(loadedCrops.data);
      }
      setActivities(loadedActivities.data);
      setPendingOperations(loadedActivities.pendingOperations);
      setFailedOperations(loadedActivities.failedOperations);
      setShowingSavedData(
        loadedFarms?.source === 'cache' ||
          loadedCrops?.source === 'cache' ||
          loadedActivities.source === 'cache',
      );
    } catch (error) {
      if (!isCurrent()) {
        return;
      }
      if (showedCachedActivities || hasLoadedRef.current) {
        setShowingSavedData(true);
        setSyncNotice(
          'Could not refresh activities. Showing saved activity data.',
        );
      } else {
        setLoadError(getErrorMessage(error, 'Could not load farm activities.'));
      }
    } finally {
      if (isCurrent()) {
        setIsLoading(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
      return () => {
        loadAttemptRef.current += 1;
      };
    }, [loadData]),
  );

  const updateFormValue = <K extends keyof ActivityFormValues>(
    key: K,
    value: ActivityFormValues[K],
  ) => {
    setFormValues(current => ({ ...current, [key]: value }));
    setFormError(null);
  };

  const selectFarm = (farmId: string) => {
    setFormValues(current => ({
      ...current,
      farmId,
      cropId: current.farmId === farmId ? current.cropId : null,
    }));
    setFormError(null);
  };

  const openCreateForm = () => {
    setFormValues(makeEmptyForm());
    setEditingActivityId(null);
    setFormError(null);
    setActionError(null);
    setIsFormOpen(true);
  };

  const openEditForm = (activity: ActivityWithSyncStatus) => {
    setFormValues({
      farmId: activity.farm_id,
      cropId:
        activity.crop_id &&
        crops.some(
          crop =>
            crop.id === activity.crop_id && crop.farm_id === activity.farm_id,
        )
          ? activity.crop_id
          : null,
      activityType: activity.activity_type,
      activityDate: activity.activity_date,
      notes: activity.notes ?? '',
    });
    setEditingActivityId(activity.id);
    setFormError(null);
    setActionError(null);
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingActivityId(null);
    setFormValues(makeEmptyForm());
    setFormError(null);
  };

  const sortActivities = (items: ActivityWithSyncStatus[]) =>
    [...items].sort(
      (first, second) =>
        second.activity_date.localeCompare(first.activity_date) ||
        second.created_at.localeCompare(first.created_at),
    );

  const refreshQueueSummary = async () => {
    const attempt = loadAttemptRef.current;
    try {
      const queueSummary = await getActivityQueueSummary();
      if (attempt !== loadAttemptRef.current) {
        return;
      }
      setPendingOperations(queueSummary.pendingOperations);
      setFailedOperations(queueSummary.failedOperations);
    } catch (error) {
      if (attempt !== loadAttemptRef.current) {
        return;
      }
      setSyncNotice(
        `Activity changes were saved, but sync status could not be refreshed: ${getErrorMessage(
          error,
          'Please reload this screen.',
        )}`,
      );
    }
  };

  const handleSave = async () => {
    if (mutationInProgress.current) {
      return;
    }
    let input: CreateActivityInput;
    try {
      input = getValidatedInput(formValues, crops);
    } catch (error) {
      setFormError(
        getErrorMessage(error, 'Check the activity details and try again.'),
      );
      return;
    }

    mutationInProgress.current = true;
    loadAttemptRef.current += 1;
    setIsLoading(false);
    setIsSyncing(false);
    setIsSaving(true);
    setFormError(null);
    setActionError(null);

    try {
      if (editingActivityId) {
        const currentActivity = activities.find(
          activity => activity.id === editingActivityId,
        );
        if (!currentActivity) {
          setFormError(
            'This activity is no longer available. Reload and try again.',
          );
          return;
        }
        const result = await updateActivity(
          editingActivityId,
          input,
          currentActivity,
        );
        setActivities(current =>
          sortActivities(
            current.map(activity =>
              activity.id === result.activity.id ? result.activity : activity,
            ),
          ),
        );
      } else {
        const result = await createActivity(input);
        setActivities(current => sortActivities([result.activity, ...current]));
      }
      refreshQueueSummary();
      closeForm();
    } catch (error) {
      setFormError(getErrorMessage(error, 'Could not save the activity.'));
    } finally {
      mutationInProgress.current = false;
      setIsSaving(false);
    }
  };

  const handleDelete = async (activityId: string) => {
    if (mutationInProgress.current) {
      return;
    }
    mutationInProgress.current = true;
    loadAttemptRef.current += 1;
    setIsLoading(false);
    setIsSyncing(false);
    setDeletingActivityId(activityId);
    setActionError(null);

    try {
      await deleteActivity(activityId);
      setActivities(current =>
        current.filter(activity => activity.id !== activityId),
      );
      refreshQueueSummary();
    } catch (error) {
      setActionError(getErrorMessage(error, 'Could not delete the activity.'));
    } finally {
      mutationInProgress.current = false;
      setDeletingActivityId(null);
    }
  };

  const confirmDelete = (activity: ActivityWithSyncStatus) => {
    Alert.alert(
      'Delete activity?',
      'This will permanently delete this activity record.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => handleDelete(activity.id),
        },
      ],
      { cancelable: true },
    );
  };

  const farmNames = useMemo(
    () => new Map(farms.map(farm => [farm.id, farm.farm_name])),
    [farms],
  );
  const cropNames = useMemo(
    () => new Map(crops.map(crop => [crop.id, crop.crop_name])),
    [crops],
  );
  const cropsForSelectedFarm = useMemo(
    () => crops.filter(crop => crop.farm_id === formValues.farmId),
    [crops, formValues.farmId],
  );

  return (
    <ScreenLayout
      variant="activities"
      title="Activities"
      subtitle="A thoughtful log of the work happening across your farms."
      data={!isLoading && !loadError ? activities : []}
      renderItem={({ item: activity, index }) => {
        const cropName = activity.crop_id
          ? cropNames.get(activity.crop_id)
          : null;
        const ActivityIcon = activityIcons[activity.activity_type];
        const activityVisual = getActivityVisual(activity.activity_type);

        return (
          <RecordListRow
            key={activity.id}
            isLast={index === activities.length - 1}
            variant="activity"
          >
            <View style={styles.logEntry}>
              <TypeThumbnail
                icon={ActivityIcon}
                label={activityVisual.label}
                source={getActivityThumbnail(activity.activity_type)}
                background={activityVisual.background}
                foreground={activityVisual.foreground}
                variant="landscape"
                imageFocus={
                  activity.activity_type === 'Watering' ? 'bottom' : 'center'
                }
              />
              <View style={styles.activityContent}>
                <View
                  testID="activity-card-heading"
                  style={[
                    styles.activityHeading,
                    (compactCards || !!activity.syncStatus) &&
                      styles.stackedHeading,
                  ]}
                >
                  <Text
                    style={[
                      styles.activityType,
                      (compactCards || !!activity.syncStatus) &&
                        styles.stackedTitle,
                    ]}
                  >
                    {activity.activity_type}
                  </Text>
                  <View
                    style={[
                      styles.dateBlock,
                      (compactCards || !!activity.syncStatus) &&
                        styles.stackedDate,
                    ]}
                  >
                    <Text style={styles.dateText}>
                      {formatActivityDate(activity.activity_date)}
                    </Text>
                    {activity.syncStatus ? (
                      <StatusLabel
                        label={
                          activity.syncStatus === 'failed'
                            ? 'Sync failed'
                            : activity.syncStatus === 'syncing'
                            ? 'Syncing'
                            : 'Pending sync'
                        }
                        tone={
                          activity.syncStatus === 'failed' ? 'amber' : 'green'
                        }
                      />
                    ) : null}
                  </View>
                </View>
                <View style={styles.contextRows}>
                  <View style={styles.contextRow}>
                    <MapPin
                      color={colors.sageDark}
                      size={14}
                      strokeWidth={2}
                    />
                    <Text style={styles.contextText}>
                      {farmNames.get(activity.farm_id) ??
                        'Farm no longer available'}
                    </Text>
                  </View>
                  <View style={styles.contextRow}>
                    <Sprout
                      color={colors.sageDark}
                      size={14}
                      strokeWidth={2}
                    />
                    <Text
                      style={[
                        styles.contextText,
                        !activity.crop_id && styles.generalActivityText,
                      ]}
                    >
                      {cropName ??
                        (activity.crop_id
                          ? 'Crop no longer available'
                          : 'General farm activity')}
                    </Text>
                  </View>
                </View>
                {activity.notes ? (
                  <Text numberOfLines={3} style={styles.notesPreview}>
                    {activity.notes}
                  </Text>
                ) : null}
                <View style={styles.activityActions}>
                  <IconActionButton
                    label={`Edit ${activity.activity_type} activity`}
                    action="edit"
                    variant="quiet"
                    disabled={isMutationInProgress}
                    onPress={() => openEditForm(activity)}
                  />
                  <IconActionButton
                    label={`Delete ${activity.activity_type} activity`}
                    action="delete"
                    variant="quiet"
                    disabled={isMutationInProgress}
                    loading={deletingActivityId === activity.id}
                    onPress={() => confirmDelete(activity)}
                  />
                </View>
              </View>
            </View>
          </RecordListRow>
        );
      }}
      keyboardShouldPersistTaps="handled"
    >
      <CachedDataNotice visible={showingSavedData} />
      <SyncNotice
        itemLabel="activity"
        pendingCount={pendingOperations}
        failedCount={failedOperations}
        isSyncing={isSyncing}
        onSync={() => loadData(true)}
        variant="prominent"
      />
      {syncNotice ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {syncNotice}
        </Text>
      ) : null}
      <View style={styles.sectionHeading}>
        <View style={styles.collectionHeading}>
          <Text style={styles.collectionTitle}>Activity log</Text>
          <View style={styles.countSummary}>
            {isLoading && activities.length === 0 ? (
              <Text style={styles.countLabel}>Loading entries</Text>
            ) : (
              <>
                <Text style={styles.countValue}>{activities.length}</Text>
                <Text style={styles.countLabel}>
                  {activities.length === 1
                    ? 'recorded entry'
                    : 'recorded entries'}
                </Text>
              </>
            )}
          </View>
        </View>
        <Pressable
          cssInterop={false}
          accessibilityRole="button"
          accessibilityLabel={
            isFormOpen ? 'Cancel activity form' : 'Add activity'
          }
          accessibilityState={{
            disabled: isMutationInProgress || farms.length === 0,
          }}
          disabled={isMutationInProgress || farms.length === 0}
          onPress={isFormOpen ? closeForm : openCreateForm}
          style={({ pressed }) => [
            styles.outlineButton,
            isFormOpen && styles.cancelButton,
            pressed && styles.outlinePressed,
            (isMutationInProgress || farms.length === 0) && styles.disabled,
          ]}
        >
          {isFormOpen ? (
            <X
              color={colors.text}
              size={17}
              strokeWidth={2.2}
              style={styles.buttonIcon}
            />
          ) : (
            <Plus
              color={colors.surface}
              size={18}
              strokeWidth={2.3}
              style={styles.buttonIcon}
            />
          )}
          <Text
            style={[
              styles.outlineButtonText,
              !isFormOpen && styles.primaryButtonText,
            ]}
          >
            {isFormOpen ? 'Cancel' : 'Add activity'}
          </Text>
        </Pressable>
      </View>

      {actionError ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {actionError}
        </Text>
      ) : null}

      {isFormOpen ? (
        <View className="mb-6 overflow-hidden rounded-[24px] border border-line/60 bg-surface p-5">
          <View className="-mx-5 -mt-5 mb-5 flex-row items-center gap-3 bg-primary-soft/60 p-5">
            <FeatureIcon icon={ClipboardList} />
            <View style={styles.formHeadingText}>
              <Text className="text-base font-bold text-forest">
                {editingActivityId ? 'Edit activity' : 'Log farm activity'}
              </Text>
              <Text className="mt-1 text-xs leading-5 text-muted">
                Keep a clear record of the work completed.
              </Text>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.groupTitle}>Where and what</Text>
            <Text style={styles.fieldLabel}>Farm *</Text>
            <View style={styles.selector}>
              <FarmSelector
                disabled={isMutationInProgress}
                farms={farms}
                selectedFarmId={formValues.farmId}
                onSelect={selectFarm}
                variant="activity"
              />
            </View>

            <View style={styles.cropFieldHeading}>
              <Text style={styles.fieldLabel}>Crop</Text>
              <Text style={styles.optionalLabel}>Optional</Text>
            </View>
            {formValues.farmId ? (
              <ActivityCropSelector
                disabled={isMutationInProgress}
                crops={cropsForSelectedFarm}
                selectedCropId={formValues.cropId}
                onSelect={cropId => updateFormValue('cropId', cropId)}
                variant="activity"
              />
            ) : (
              <Text style={styles.helperText}>
                Select a farm to choose one of its crops. Leaving Crop empty
                records general work for the whole farm.
              </Text>
            )}
            <Text style={styles.generalActivityHint}>
              Crop is optional. Leave it unselected to record general work for
              the farm.
            </Text>
          </View>

          <View style={styles.fieldGroup}>
            <View style={styles.groupHeading}>
              <Sprout color={colors.sageDark} size={17} strokeWidth={2} />
              <Text style={styles.groupTitle}>Work details</Text>
            </View>
            <Text style={styles.fieldLabel}>Activity type *</Text>
            <View style={styles.typeOptions}>
              {ACTIVITY_TYPES.map(activityType => {
                const selected = formValues.activityType === activityType;
                const ActivityIcon = activityIcons[activityType];

                return (
                  <Pressable
                    cssInterop={false}
                    key={activityType}
                    accessibilityRole="button"
                    accessibilityLabel={`Activity type ${activityType}`}
                    accessibilityState={{
                      selected,
                      disabled: isMutationInProgress,
                    }}
                    disabled={isMutationInProgress}
                    onPress={() =>
                      updateFormValue('activityType', activityType)
                    }
                    style={({ pressed }) => [
                      styles.typeOption,
                      selected && styles.typeSelected,
                      pressed && styles.typePressed,
                      isMutationInProgress && styles.disabled,
                    ]}
                  >
                    <ActivityIcon
                      color={selected ? colors.sageBright : colors.sageDark}
                      size={16}
                      strokeWidth={1.9}
                    />
                    <Text
                      style={[
                        styles.typeText,
                        selected && styles.typeTextSelected,
                      ]}
                    >
                      {activityType}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.dateGroup}>
              <View style={styles.dateHeading}>
                <CalendarDays
                  color={colors.sageDark}
                  size={17}
                  strokeWidth={2}
                />
                <Text style={styles.fieldLabel}>Activity date *</Text>
              </View>
              <TextInput
                accessibilityLabel="Activity date, required, YYYY-MM-DD"
                editable={!isMutationInProgress}
                onChangeText={value => updateFormValue('activityDate', value)}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.textMuted}
                returnKeyType="next"
                className="mb-3 min-h-[52px] rounded-2xl border border-line bg-background px-4 text-sm text-text"
                value={formValues.activityDate}
              />
              <Text style={styles.dateHint}>
                Use year-month-day (YYYY-MM-DD).
              </Text>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <View style={styles.notesHeading}>
              <NotebookPen color={colors.sageDark} size={17} strokeWidth={2} />
              <Text style={styles.groupTitle}>Field notes</Text>
              <Text style={styles.optionalLabel}>Optional</Text>
            </View>
            <TextInput
              accessibilityLabel="Activity notes, optional"
              editable={!isMutationInProgress}
              multiline
              onChangeText={value => updateFormValue('notes', value)}
              placeholder="Add observations or details about this work"
              placeholderTextColor={colors.textMuted}
              className="min-h-[96px] rounded-2xl border border-line bg-background px-4 pt-3 text-sm text-text"
              style={styles.notesInput}
              textAlignVertical="top"
              value={formValues.notes}
            />
          </View>

          {formError ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {formError}
            </Text>
          ) : null}

          <Pressable
            cssInterop={false}
            accessibilityRole="button"
            accessibilityLabel={
              editingActivityId ? 'Save activity changes' : 'Save activity'
            }
            accessibilityState={{ disabled: isMutationInProgress }}
            disabled={isMutationInProgress}
            onPress={handleSave}
            style={({ pressed }) => [
              styles.saveButton,
              pressed && !isMutationInProgress && styles.savePressed,
              isMutationInProgress && styles.disabled,
            ]}
          >
            {isSaving ? (
              <ActivityIndicator color={colors.surface} />
            ) : (
              <Text style={styles.saveText}>
                {editingActivityId ? 'Save changes' : 'Save activity'}
              </Text>
            )}
          </Pressable>
        </View>
      ) : null}

      {isLoading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.loadingText}>Loading activities…</Text>
        </View>
      ) : loadError ? (
        <View style={styles.errorContainer}>
          <Text accessibilityRole="alert" style={styles.error}>
            {loadError}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => loadData()}
            style={styles.retryButton}
          >
            <Text style={styles.outlineButtonText}>Try again</Text>
          </Pressable>
        </View>
      ) : farms.length === 0 && activities.length === 0 ? (
        <View style={styles.emptyState}>
          <EmptyState
            title="Add a farm before recording activities"
            description="Create a farm in the Farms tab first. You can then record farm-wide work or link it to one of that farm's crops."
            actionLabel="Go to Farms"
            onAction={() => navigation.navigate('Farms')}
          />
        </View>
      ) : activities.length === 0 ? (
        <View style={styles.emptyState}>
          <EmptyState
            title="No activities recorded yet"
            description="Add an activity to keep a clear record of work on your farms."
            actionLabel="Add an activity"
            onAction={openCreateForm}
          />
        </View>
      ) : null}
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  stackedHeading: { flexDirection: 'column', alignItems: 'flex-start', gap: 4 },
  stackedTitle: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 'auto',
    alignSelf: 'stretch',
  },
  stackedDate: { alignItems: 'flex-start' },

  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  collectionHeading: {
    flex: 1,
  },
  collectionTitle: {
    color: colors.forest,
    fontSize: typography.body,
    fontWeight: '700',
  },
  countSummary: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  countValue: {
    color: colors.primary,
    fontSize: typography.caption,
    fontWeight: '700',
  },
  countLabel: {
    flexShrink: 1,
    color: colors.textMuted,
    fontSize: typography.caption,
  },
  outlineButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 9,
    elevation: 2,
  },
  buttonIcon: {
    marginRight: spacing.xs,
  },
  cancelButton: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    shadowOpacity: 0,
    elevation: 0,
  },
  outlinePressed: {
    backgroundColor: colors.primaryDark,
  },
  outlineButtonText: {
    color: colors.primary,
    fontSize: typography.small,
    fontWeight: '700',
  },
  primaryButtonText: {
    color: colors.surface,
  },
  disabled: {
    opacity: 0.6,
  },
  form: {
    marginBottom: spacing.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.xl,
    backgroundColor: colors.surface,
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 1,
  },
  formHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  formHeadingText: {
    flex: 1,
  },
  formTitle: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  formSubtitle: {
    marginTop: 3,
    color: colors.textMuted,
    fontSize: typography.caption,
    lineHeight: 18,
  },
  fieldGroup: {
    paddingTop: spacing.md,
    marginTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  groupHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  groupTitle: {
    marginBottom: spacing.md,
    color: colors.sageDark,
    fontSize: typography.caption,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  fieldLabel: {
    marginBottom: spacing.xs,
    color: colors.text,
    fontSize: typography.small,
    fontWeight: '600',
  },
  selector: {
    marginBottom: spacing.md,
  },
  cropFieldHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  optionalLabel: {
    marginBottom: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.caption,
  },
  helperText: {
    marginBottom: spacing.sm,
    color: colors.textMuted,
    fontSize: typography.caption,
    lineHeight: 19,
  },
  generalActivityHint: {
    marginTop: spacing.xs,
    color: colors.sageDark,
    fontSize: typography.caption,
    lineHeight: 18,
  },
  typeOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  typeOption: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
  },
  typeSelected: {
    borderColor: colors.forest,
    backgroundColor: colors.forest,
    elevation: 1,
  },
  typePressed: {
    backgroundColor: colors.surfaceMuted,
  },
  typeText: {
    color: colors.textMuted,
    fontSize: typography.caption,
    fontWeight: '600',
  },
  typeTextSelected: {
    color: colors.surface,
    fontWeight: '700',
  },
  dateGroup: {
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: '#F7F9F5',
  },
  dateHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  input: {
    minHeight: 52,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: '#F8F9F6',
    color: colors.text,
    fontSize: typography.small,
  },
  dateHint: {
    marginTop: -spacing.md,
    marginBottom: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.caption,
  },
  notesHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  notesInput: {
    minHeight: 96,
    paddingTop: spacing.md,
    marginTop: spacing.sm,
    marginBottom: 0,
  },
  error: {
    marginBottom: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(140, 81, 71, 0.16)',
    borderRadius: radii.md,
    backgroundColor: 'rgba(242, 236, 227, 0.72)',
    color: colors.danger,
    fontSize: typography.small,
    lineHeight: 20,
  },
  errorContainer: {
    padding: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(140, 81, 71, 0.16)',
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
  },
  saveButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  savePressed: {
    backgroundColor: colors.primaryDark,
  },
  saveText: {
    color: colors.surface,
    fontSize: typography.small,
    fontWeight: '700',
  },
  loading: {
    alignItems: 'center',
    paddingVertical: spacing.section,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.xl,
    backgroundColor: colors.surface,
  },
  loadingText: {
    marginTop: spacing.sm,
    color: colors.textMuted,
    fontSize: typography.small,
  },
  retryButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    marginTop: spacing.sm,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
  },
  emptyState: {
    paddingTop: spacing.xs,
  },
  logEntry: {
    alignItems: 'stretch',
  },
  activityThumbnail: {
    width: 82,
    height: 96,
    flexShrink: 0,
  },
  activityContent: {
    minWidth: 0,
    padding: spacing.lg,
  },
  activityHeading: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  activityType: {
    flex: 1,
    color: colors.forestDeep,
    fontSize: typography.subtitle,
    fontWeight: '700',
    lineHeight: 24,
  },
  dateBlock: {
    flexShrink: 0,
    alignItems: 'flex-end',
  },
  dateText: {
    color: colors.textMuted,
    fontSize: typography.caption,
    fontWeight: '500',
    lineHeight: 20,
  },
  contextRows: {
    gap: 6,
    marginTop: spacing.sm,
  },
  contextRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  contextText: {
    flex: 1,
    color: colors.textMuted,
    fontSize: typography.caption,
    fontWeight: '500',
    lineHeight: 18,
  },
  generalActivityText: {
    color: colors.textMuted,
    fontWeight: '500',
  },
  notesPreview: {
    marginTop: spacing.md,
    color: colors.text,
    fontSize: typography.small,
    lineHeight: 20,
  },
  activityActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});

export default ActivityScreen;
