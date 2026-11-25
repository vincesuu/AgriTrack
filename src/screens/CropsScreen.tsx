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
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import Leaf from 'lucide-react-native/icons/leaf';
import MapPin from 'lucide-react-native/icons/map-pin';
import NotebookPen from 'lucide-react-native/icons/notebook-pen';
import Plus from 'lucide-react-native/icons/plus';
import Sprout from 'lucide-react-native/icons/sprout';
import Wheat from 'lucide-react-native/icons/wheat';
import X from 'lucide-react-native/icons/x';
import type { LucideIcon } from 'lucide-react-native';
import TypeThumbnail from '../components/TypeThumbnail';
import EmptyState from '../components/EmptyState';
import FarmSelector from '../components/FarmSelector';
import CachedDataNotice from '../components/CachedDataNotice';
import SyncNotice from '../components/SyncNotice';
import IconActionButton from '../components/IconActionButton';
import { RecordListRow } from '../components/RecordList';
import ScreenLayout from '../components/ScreenLayout';
import SectionHeading from '../components/SectionHeading';
import FeatureIcon from '../components/FeatureIcon';
import StatusLabel from '../components/StatusLabel';
import {
  getCropImageCategory,
  getCropThumbnail,
} from '../constants/agriculturalImages';
import { colors, radii, spacing, typography } from '../constants/theme';
import { getFarms } from '../services/farmService';
import {
  createCrop,
  deleteCrop,
  getCrops,
  updateCrop,
} from '../services/cropService';
import { syncPendingOperations } from '../services/offlineSyncService';
import type { Crop, CropStatus, CreateCropInput } from '../types/crop';
import type { CropWithSyncStatus } from '../services/offlineQueueService';
import { supabase } from '../services/supabase';
import type { FarmRecord } from '../types/farm';
import type { RootTabParamList } from '../navigation/types';

const CROP_STATUSES: CropStatus[] = [
  'Planned',
  'Planted',
  'Growing',
  'Ready for Harvest',
  'Harvested',
];

type CropsNavigation = BottomTabNavigationProp<RootTabParamList, 'Crops'>;

type CropFormValues = {
  farmId: string | null;
  cropName: string;
  variety: string;
  plantingDate: string;
  expectedHarvestDate: string;
  status: CropStatus;
  notes: string;
};

const emptyForm: CropFormValues = {
  farmId: null,
  cropName: '',
  variety: '',
  plantingDate: '',
  expectedHarvestDate: '',
  status: 'Planned',
  notes: '',
};

function normalizeOptionalDate(value: string, label: string): string | null {
  const date = value.trim();
  if (!date) {
    return null;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(`${label} must use YYYY-MM-DD format.`);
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
    throw new Error(`${label} must be a valid calendar date.`);
  }

  return date;
}

function getValidatedInput(values: CropFormValues): CreateCropInput {
  const cropName = values.cropName.trim();

  if (!values.farmId) {
    throw new Error('Choose a farm for this crop.');
  }
  if (!cropName) {
    throw new Error('Enter a crop name.');
  }
  if (!CROP_STATUSES.includes(values.status)) {
    throw new Error('Choose a valid crop status.');
  }

  const plantingDate = normalizeOptionalDate(
    values.plantingDate,
    'Planting date',
  );
  const expectedHarvestDate = normalizeOptionalDate(
    values.expectedHarvestDate,
    'Expected harvest date',
  );

  if (
    plantingDate &&
    expectedHarvestDate &&
    expectedHarvestDate < plantingDate
  ) {
    throw new Error(
      'Expected harvest date cannot be before the planting date.',
    );
  }

  return {
    farm_id: values.farmId,
    crop_name: cropName,
    variety: values.variety.trim() || null,
    planting_date: plantingDate,
    expected_harvest_date: expectedHarvestDate,
    status: values.status,
    notes: values.notes.trim() || null,
  };
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function getStatusTone(status: CropStatus): 'green' | 'earth' | 'amber' {
  if (status === 'Ready for Harvest') {
    return 'amber';
  }
  if (status === 'Planned' || status === 'Harvested') {
    return 'earth';
  }
  return 'green';
}

function getCropVisual(name: string): {
  icon: LucideIcon;
  label: string;
  background: string;
  foreground: string;
} {
  const category = getCropImageCategory(name);
  if (
    category &&
    ['rice', 'corn', 'wheat', 'oats', 'barley', 'sorghum'].includes(category)
  ) {
    return {
      icon: Wheat,
      label: 'Grain crop',
      background: '#E9DDAF',
      foreground: '#5E5532',
    };
  }
  if (category && ['mango', 'banana', 'coconut'].includes(category)) {
    return {
      icon: Leaf,
      label: 'Tree / fruit',
      background: '#CFE2C6',
      foreground: '#315840',
    };
  }
  return {
    icon: Sprout,
    label: 'Farm crop',
    background: '#D9E7C8',
    foreground: '#28543C',
  };
}

function formatDate(date: string | null): string | null {
  if (!date) {
    return null;
  }

  const [year, month, day] = date.split('-');
  return `${day}/${month}/${year}`;
}

type CropReadSource = 'network' | 'cache' | 'unavailable';

type CropReadSources = {
  farms: CropReadSource;
  crops: CropReadSource;
};

class CropScreenOperationError extends Error {
  constructor(
    readonly operationLabel: string,
    readonly originalError: unknown,
  ) {
    super(getErrorMessage(originalError, 'Could not load crops and farms.'));
    this.name = 'CropScreenOperationError';
  }
}

function getDiagnosticError(error: unknown): {
  name: string;
  message: string;
} {
  const name = error instanceof Error ? error.name : typeof error;
  const rawMessage = getErrorMessage(error, String(error));
  const message = rawMessage
    .replace(/\bBearer\s+[^\s,]+/gi, 'Bearer [redacted]')
    .replace(
      /(access[_-]?token|refresh[_-]?token|api[_-]?key|authorization)(["'=:\s]+)[^&\s,"']+/gi,
      '$1$2[redacted]',
    )
    .replace(
      /\beyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\b/g,
      '[redacted]',
    );
  return { name, message };
}

async function logCropScreenError(
  operationLabel: string,
  error: unknown,
  sources: CropReadSources,
): Promise<void> {
  if (!__DEV__) {
    return;
  }
  const diagnosticError = getDiagnosticError(error);
  try {
    const { data, error: sessionError } = await supabase.auth.getSession();
    console.warn(
      '[CropsScreen diagnostic]',
      JSON.stringify({
        operationLabel,
        errorName: diagnosticError.name,
        errorMessage: diagnosticError.message,
        sessionExists: Boolean(data.session),
        sessionUserIdExists: Boolean(data.session?.user?.id),
        accessTokenExists: Boolean(data.session?.access_token),
        sessionReadError: sessionError
          ? getDiagnosticError(sessionError)
          : null,
        farmReadSource: sources.farms,
        cropReadSource: sources.crops,
      }),
    );
  } catch (sessionDiagnosticError) {
    console.warn(
      '[CropsScreen diagnostic]',
      JSON.stringify({
        operationLabel,
        errorName: diagnosticError.name,
        errorMessage: diagnosticError.message,
        sessionExists: 'unavailable',
        sessionUserIdExists: 'unavailable',
        accessTokenExists: 'unavailable',
        sessionDiagnosticError: getDiagnosticError(sessionDiagnosticError),
        farmReadSource: sources.farms,
        cropReadSource: sources.crops,
      }),
    );
  }
}

function CropsScreen() {
  const { width, fontScale } = useWindowDimensions();
  const compactCards = width < 380 || fontScale > 1.2;
  const navigation = useNavigation<CropsNavigation>();
  const [crops, setCrops] = useState<CropWithSyncStatus[]>([]);
  const [farms, setFarms] = useState<FarmRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCropId, setEditingCropId] = useState<string | null>(null);
  const [formValues, setFormValues] = useState<CropFormValues>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingCropId, setDeletingCropId] = useState<string | null>(null);
  const [showingSavedData, setShowingSavedData] = useState(false);
  const [pendingOperations, setPendingOperations] = useState(0);
  const [failedOperations, setFailedOperations] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const loadAttemptRef = useRef(0);
  const mutationInProgress = useRef(false);
  const hasLoadedRef = useRef(false);
  const readSourcesRef = useRef<CropReadSources>({
    farms: 'unavailable',
    crops: 'unavailable',
  });
  const isMutationInProgress = isSaving || deletingCropId !== null;

  const loadData = useCallback(async (shouldSync = true) => {
    if (mutationInProgress.current) {
      return;
    }
    const loadAttempt = ++loadAttemptRef.current;
    const readSources: CropReadSources = {
      farms: 'unavailable',
      crops: 'unavailable',
    };
    let showedCachedCrops = false;
    setIsLoading(!hasLoadedRef.current);
    setLoadError(null);
    setShowingSavedData(false);
    setSyncNotice(null);

    let beforeNetwork: Promise<unknown> | undefined;
    if (shouldSync) {
      setIsSyncing(true);
      beforeNetwork = syncPendingOperations()
        .catch(async error => {
          if (loadAttempt !== loadAttemptRef.current) {
            return;
          }
          await logCropScreenError(
            'syncPendingOperations',
            error,
            readSourcesRef.current,
          );
          if (loadAttempt === loadAttemptRef.current) {
            setSyncNotice(
              'Could not sync yet. Saved crop changes remain on this device.',
            );
          }
        })
        .finally(() => {
          if (loadAttempt === loadAttemptRef.current) {
            setIsSyncing(false);
          }
        });
    }

    try {
      const [farmsRead, cropsRead] = await Promise.allSettled([
        getFarms({
          beforeNetwork,
          onCachedData: cached => {
            if (loadAttempt !== loadAttemptRef.current) {
              return;
            }
            readSources.farms = 'cache';
            readSourcesRef.current = readSources;
            setFarms(cached.data);
            setShowingSavedData(true);
          },
        })
          .then(result => {
            readSources.farms = result.source;
            return result;
          })
          .catch(error => {
            throw new CropScreenOperationError('load:getFarms', error);
          }),
        getCrops({
          beforeNetwork,
          onCachedData: cached => {
            if (loadAttempt !== loadAttemptRef.current) {
              return;
            }
            readSources.crops = 'cache';
            readSourcesRef.current = readSources;
            showedCachedCrops = true;
            hasLoadedRef.current = true;
            setCrops(cached.data);
            setPendingOperations(cached.pendingOperations);
            setFailedOperations(cached.failedOperations);
            setShowingSavedData(true);
            setIsLoading(false);
          },
        })
          .then(result => {
            readSources.crops = result.source;
            return result;
          })
          .catch(error => {
            throw new CropScreenOperationError('load:getCrops', error);
          }),
      ]);
      if (loadAttempt !== loadAttemptRef.current) {
        return;
      }
      if (cropsRead.status === 'rejected') {
        throw cropsRead.reason;
      }
      const loadedCrops = cropsRead.value;
      const loadedFarms =
        farmsRead.status === 'fulfilled' ? farmsRead.value : null;
      if (!loadedFarms && loadedCrops.data.length === 0) {
        throw new Error('Could not load farm details. Please try again.');
      }
      if (!loadedFarms) {
        setSyncNotice(
          'Some farm details could not load. Reopen this screen to retry.',
        );
      }
      readSourcesRef.current = readSources;
      hasLoadedRef.current = true;
      if (loadedFarms) {
        setFarms(loadedFarms.data);
      }
      setCrops(loadedCrops.data);
      setLoadError(null);
      setShowingSavedData(
        loadedFarms?.source === 'cache' || loadedCrops.source === 'cache',
      );
      setPendingOperations(loadedCrops.pendingOperations);
      setFailedOperations(loadedCrops.failedOperations);
      if (
        loadedFarms &&
        loadedCrops.pendingOperations === 0 &&
        loadedCrops.failedOperations === 0
      ) {
        setSyncNotice(null);
      }
    } catch (error) {
      const operationError =
        error instanceof CropScreenOperationError ? error : null;
      const originalError = operationError?.originalError ?? error;
      await logCropScreenError(
        operationError?.operationLabel ?? 'load:refresh',
        originalError,
        readSources,
      );
      if (loadAttempt === loadAttemptRef.current) {
        if (showedCachedCrops || hasLoadedRef.current) {
          setShowingSavedData(true);
          setSyncNotice('Could not refresh crops. Showing saved crop data.');
        } else {
          setLoadError(
            getErrorMessage(error, 'Could not load crops and farms.'),
          );
        }
      }
    } finally {
      if (loadAttempt === loadAttemptRef.current) {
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

  const updateFormValue = <K extends keyof CropFormValues>(
    key: K,
    value: CropFormValues[K],
  ) => {
    setFormValues(current => ({ ...current, [key]: value }));
    setFormError(null);
  };

  const openCreateForm = () => {
    setFormValues(emptyForm);
    setEditingCropId(null);
    setFormError(null);
    setActionError(null);
    setSaveNotice(null);
    setIsFormOpen(true);
  };

  const openEditForm = (crop: Crop) => {
    setFormValues({
      farmId: crop.farm_id,
      cropName: crop.crop_name,
      variety: crop.variety ?? '',
      plantingDate: crop.planting_date ?? '',
      expectedHarvestDate: crop.expected_harvest_date ?? '',
      status: crop.status,
      notes: crop.notes ?? '',
    });
    setEditingCropId(crop.id);
    setFormError(null);
    setActionError(null);
    setSaveNotice(null);
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingCropId(null);
    setFormValues(emptyForm);
    setFormError(null);
  };

  const handleSave = async () => {
    if (mutationInProgress.current) {
      return;
    }
    let input: CreateCropInput;
    try {
      input = getValidatedInput(formValues);
    } catch (error) {
      await logCropScreenError('validation', error, {
        ...readSourcesRef.current,
      });
      setFormError(
        getErrorMessage(error, 'Check the crop details and try again.'),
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
      if (editingCropId) {
        const currentCrop = crops.find(crop => crop.id === editingCropId);
        if (!currentCrop) {
          throw new Error(
            'This crop is no longer available. Refresh and try again.',
          );
        }
        const result = await updateCrop(editingCropId, input, currentCrop);
        setCrops(current =>
          current.map(crop =>
            crop.id === result.crop.id ? result.crop : crop,
          ),
        );
        setSaveNotice(
          result.source === 'offline'
            ? 'Saved on this device. It will sync when you are back online.'
            : null,
        );
        if (result.source === 'offline') {
          setPendingOperations(count =>
            currentCrop.syncStatus ? count : count + 1,
          );
        } else if (currentCrop.syncStatus) {
          setPendingOperations(count => Math.max(0, count - 1));
        }
      } else {
        const result = await createCrop(input);
        setCrops(current =>
          [result.crop, ...current].sort((a, b) =>
            b.created_at.localeCompare(a.created_at),
          ),
        );
        setSaveNotice(
          result.source === 'offline'
            ? 'Saved on this device. It will sync when you are back online.'
            : null,
        );
        if (result.source === 'offline') {
          setPendingOperations(count => count + 1);
        }
      }
      closeForm();
    } catch (error) {
      await logCropScreenError(
        editingCropId ? 'updateCrop' : 'createCrop',
        error,
        readSourcesRef.current,
      );
      setFormError(getErrorMessage(error, 'Could not save the crop.'));
    } finally {
      mutationInProgress.current = false;
      setIsSaving(false);
    }
  };

  const handleDelete = async (cropId: string) => {
    if (mutationInProgress.current) {
      return;
    }
    mutationInProgress.current = true;
    loadAttemptRef.current += 1;
    setIsLoading(false);
    setIsSyncing(false);
    const cropToDelete = crops.find(crop => crop.id === cropId);
    setDeletingCropId(cropId);
    setActionError(null);

    try {
      const result = await deleteCrop(cropId);
      setCrops(current => current.filter(crop => crop.id !== cropId));
      if (result.source === 'offline') {
        setSaveNotice('Crop deletion saved on this device and pending sync.');
        setPendingOperations(count =>
          cropToDelete?.syncStatus ? count : count + 1,
        );
      } else if (result.source === 'cancelled-create') {
        setSaveNotice('Unsynced crop removed from this device.');
        setPendingOperations(count => Math.max(0, count - 1));
      } else if (cropToDelete?.syncStatus) {
        setPendingOperations(count => Math.max(0, count - 1));
      }
    } catch (error) {
      await logCropScreenError('deleteCrop', error, {
        ...readSourcesRef.current,
      });
      setActionError(getErrorMessage(error, 'Could not delete the crop.'));
    } finally {
      mutationInProgress.current = false;
      setDeletingCropId(null);
    }
  };

  const confirmDelete = (crop: Crop) => {
    Alert.alert(
      'Delete crop?',
      'This will permanently delete this crop record.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => handleDelete(crop.id),
        },
      ],
      { cancelable: true },
    );
  };

  const farmNames = useMemo(
    () => new Map(farms.map(farm => [farm.id, farm.farm_name])),
    [farms],
  );

  return (
    <ScreenLayout
      variant="crops"
      title="Crops"
      subtitle="Track crop plans and progress across your farms."
      data={!isLoading && !loadError ? crops : []}
      renderItem={({ item: crop, index }) => {
        const cropVisual = getCropVisual(crop.crop_name);
        return (
          <RecordListRow
            key={crop.id}
            isLast={index === crops.length - 1}
            variant="crop"
          >
            <View style={styles.cropEntry}>
              <TypeThumbnail
                icon={cropVisual.icon}
                label={cropVisual.label}
                source={getCropThumbnail(crop.crop_name)}
                background={cropVisual.background}
                foreground={cropVisual.foreground}
                size={82}
              />
              <View style={styles.cropCardBody}>
                <View
                  testID="crop-card-heading"
                  style={[
                    styles.cropHeading,
                    (compactCards || !!crop.syncStatus) &&
                      styles.stackedHeading,
                  ]}
                >
                  <View
                    style={[
                      styles.cropTitleBlock,
                      (compactCards || !!crop.syncStatus) &&
                        styles.stackedTitle,
                    ]}
                  >
                    <Text style={styles.cropName}>{crop.crop_name}</Text>
                    {crop.variety ? (
                      <Text style={styles.variety}>{crop.variety}</Text>
                    ) : null}
                  </View>
                  <StatusLabel
                    label={crop.status}
                    tone={getStatusTone(crop.status)}
                    variant="crop"
                  />
                </View>
                <View style={styles.farmRow}>
                  <MapPin color={colors.sageDark} size={15} strokeWidth={2} />
                  <Text style={styles.farmName}>
                    {farmNames.get(crop.farm_id) ?? 'Farm details unavailable'}
                  </Text>
                </View>
                {crop.syncStatus ? (
                  <View style={styles.syncStatus}>
                    <StatusLabel
                      label={
                        crop.syncStatus === 'failed'
                          ? 'Sync failed'
                          : crop.syncStatus === 'syncing'
                          ? 'Syncing'
                          : 'Pending sync'
                      }
                      tone={crop.syncStatus === 'failed' ? 'amber' : 'green'}
                    />
                  </View>
                ) : null}
                {crop.planting_date || crop.expected_harvest_date ? (
                  <View style={styles.timeline}>
                    {crop.planting_date ? (
                      <View style={styles.timelineItem}>
                        <Text style={styles.timelineLabel}>Planted</Text>
                        <Text style={styles.dateText}>
                          {formatDate(crop.planting_date)}
                        </Text>
                      </View>
                    ) : null}
                    {crop.planting_date && crop.expected_harvest_date ? (
                      <View style={styles.timelineDivider} />
                    ) : null}
                    {crop.expected_harvest_date ? (
                      <View style={styles.timelineItem}>
                        <Text style={styles.timelineLabel}>
                          Expected harvest
                        </Text>
                        <Text style={styles.dateText}>
                          {formatDate(crop.expected_harvest_date)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}
                {crop.notes ? (
                  <Text style={styles.notes}>{crop.notes}</Text>
                ) : null}
                <View style={styles.cropActions}>
                  <IconActionButton
                    label={`Edit ${crop.crop_name}`}
                    action="edit"
                    variant="farm"
                    disabled={isMutationInProgress}
                    onPress={() => openEditForm(crop)}
                  />
                  <IconActionButton
                    label={`Delete ${crop.crop_name}`}
                    action="delete"
                    variant="farm"
                    disabled={isMutationInProgress}
                    loading={deletingCropId === crop.id}
                    onPress={() => confirmDelete(crop)}
                  />
                </View>
              </View>
            </View>
          </RecordListRow>
        );
      }}
      keyboardShouldPersistTaps="handled"
    >
      <CachedDataNotice visible={showingSavedData} variant="prominent" />
      <SyncNotice
        itemLabel="crop"
        pendingCount={pendingOperations}
        failedCount={failedOperations}
        isSyncing={isSyncing}
        onSync={() => loadData(true)}
        variant="prominent"
      />
      {saveNotice ? (
        <CachedDataNotice visible message={saveNotice} variant="prominent" />
      ) : null}
      {syncNotice ? (
        <CachedDataNotice visible message={syncNotice} variant="prominent" />
      ) : null}
      <View style={styles.sectionHeading}>
        <View style={styles.collectionHeading}>
          <SectionHeading title="Your crops" />
          <View style={styles.countSummary}>
            {isLoading && crops.length === 0 ? (
              <Text style={styles.countLabel}>Loading crop records</Text>
            ) : (
              <>
                <Text style={styles.countValue}>{crops.length}</Text>
                <Text style={styles.countLabel}>
                  {crops.length === 1 ? 'crop on record' : 'crops on record'}
                </Text>
              </>
            )}
          </View>
        </View>
        <Pressable
          cssInterop={false}
          accessibilityRole="button"
          accessibilityLabel={isFormOpen ? 'Cancel crop form' : 'Add crop'}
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
            {isFormOpen ? 'Cancel' : 'Add crop'}
          </Text>
        </Pressable>
      </View>

      {actionError ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {actionError}
        </Text>
      ) : null}

      {isFormOpen ? (
        <View className="mb-6 overflow-hidden rounded-[30px] border border-white/90 bg-white/85 p-5 shadow-md">
          <View className="-mx-5 -mt-5 mb-5 flex-row items-center gap-3 bg-forest p-5">
            <FeatureIcon icon={Sprout} />
            <View style={styles.formHeadingText}>
              <Text className="text-base font-bold text-white">
                {editingCropId ? 'Edit crop details' : 'Add a crop'}
              </Text>
              <Text className="mt-1 text-xs leading-5 text-white/70">
                Record its farm, growing stage and key dates.
              </Text>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.groupTitle}>Crop details</Text>
            <Text style={styles.fieldLabel}>Farm *</Text>
            <View style={styles.selector}>
              <FarmSelector
                disabled={isMutationInProgress}
                farms={farms}
                selectedFarmId={formValues.farmId}
                onSelect={farmId => updateFormValue('farmId', farmId)}
                variant="crop"
              />
            </View>

            <Text style={styles.fieldLabel}>Crop name *</Text>
            <TextInput
              accessibilityLabel="Crop name, required"
              editable={!isMutationInProgress}
              onChangeText={value => updateFormValue('cropName', value)}
              placeholder="For example, palay"
              placeholderTextColor={colors.textMuted}
              returnKeyType="next"
              className="mb-3 min-h-[52px] rounded-2xl border border-line bg-background px-4 text-sm text-text"
              value={formValues.cropName}
            />

            <Text style={styles.fieldLabel}>Variety</Text>
            <TextInput
              accessibilityLabel="Crop variety, optional"
              editable={!isMutationInProgress}
              onChangeText={value => updateFormValue('variety', value)}
              placeholder="Optional"
              placeholderTextColor={colors.textMuted}
              returnKeyType="next"
              className="mb-3 min-h-[52px] rounded-2xl border border-line bg-background px-4 text-sm text-text"
              value={formValues.variety}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.groupTitle}>Growing progress</Text>
            <Text style={styles.fieldLabel}>Status *</Text>
            <View style={styles.statusOptions}>
              {CROP_STATUSES.map(status => {
                const selected = formValues.status === status;

                return (
                  <Pressable
                    cssInterop={false}
                    key={status}
                    accessibilityRole="button"
                    accessibilityLabel={`Status ${status}`}
                    accessibilityState={{
                      selected,
                      disabled: isMutationInProgress,
                    }}
                    disabled={isMutationInProgress}
                    onPress={() => updateFormValue('status', status)}
                    style={({ pressed }) => [
                      styles.statusOption,
                      selected && styles.statusSelected,
                      pressed && styles.statusPressed,
                      isMutationInProgress && styles.disabled,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        selected && styles.statusTextSelected,
                      ]}
                    >
                      {status}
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
                <Text style={styles.dateGroupTitle}>Crop timeline</Text>
              </View>
              <Text style={styles.dateHint}>
                Enter dates as year-month-day (YYYY-MM-DD).
              </Text>
              <Text style={styles.fieldLabel}>Planting date</Text>
              <TextInput
                accessibilityLabel="Planting date, optional, YYYY-MM-DD"
                editable={!isMutationInProgress}
                onChangeText={value => updateFormValue('plantingDate', value)}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.textMuted}
                returnKeyType="next"
                className="mb-3 min-h-[52px] rounded-2xl border border-line bg-background px-4 text-sm text-text"
                value={formValues.plantingDate}
              />

              <Text style={styles.fieldLabel}>Expected harvest date</Text>
              <TextInput
                accessibilityLabel="Expected harvest date, optional, YYYY-MM-DD"
                editable={!isMutationInProgress}
                onChangeText={value =>
                  updateFormValue('expectedHarvestDate', value)
                }
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.textMuted}
                returnKeyType="next"
                className="mb-3 min-h-[52px] rounded-2xl border border-line bg-background px-4 text-sm text-text"
                style={styles.lastFieldInput}
                value={formValues.expectedHarvestDate}
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <View style={styles.notesHeading}>
              <NotebookPen color={colors.sageDark} size={17} strokeWidth={2} />
              <Text style={styles.groupTitle}>Notes</Text>
              <Text style={styles.optionalLabel}>Optional</Text>
            </View>
            <TextInput
              accessibilityLabel="Crop notes, optional"
              editable={!isMutationInProgress}
              multiline
              onChangeText={value => updateFormValue('notes', value)}
              placeholder="Add useful details about this crop"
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
              editingCropId ? 'Save crop changes' : 'Save crop'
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
                {editingCropId ? 'Save changes' : 'Save crop'}
              </Text>
            )}
          </Pressable>
        </View>
      ) : null}

      {isLoading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.loadingText}>Loading crops…</Text>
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
      ) : farms.length === 0 && crops.length === 0 ? (
        <View style={styles.emptyState}>
          <EmptyState
            title="Add a farm before adding crops"
            description="Create a farm in the Farms tab first. You can then assign crops to that farm."
            actionLabel="Go to Farms"
            onAction={() => navigation.navigate('Farms')}
          />
        </View>
      ) : crops.length === 0 ? (
        <View style={styles.emptyState}>
          <EmptyState
            title="No crops added yet"
            description="Add a crop to start tracking planting plans and progress."
            actionLabel="Add a crop"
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
  countSummary: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.xs,
    marginTop: -spacing.sm,
  },
  countValue: {
    color: colors.primary,
    fontSize: typography.subtitle,
    fontWeight: '700',
  },
  countLabel: {
    color: colors.textMuted,
    fontSize: typography.caption,
  },
  outlineButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.lg,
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
  selector: {
    marginBottom: spacing.lg,
  },
  statusOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  statusOption: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
  },
  statusSelected: {
    borderColor: colors.forest,
    backgroundColor: colors.forest,
    elevation: 1,
  },
  statusPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  statusText: {
    color: colors.textMuted,
    fontSize: typography.caption,
    fontWeight: '600',
  },
  statusTextSelected: {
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
  dateGroupTitle: {
    color: colors.text,
    fontSize: typography.small,
    fontWeight: '700',
  },
  dateHint: {
    marginTop: spacing.xs,
    marginBottom: spacing.md,
    color: colors.textMuted,
    fontSize: typography.caption,
    lineHeight: 18,
  },
  lastFieldInput: {
    marginBottom: 0,
  },
  notesHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  optionalLabel: {
    marginLeft: 'auto',
    color: colors.textMuted,
    fontSize: typography.caption,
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
  cropHeading: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  cropEntry: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  cropCardBody: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },
  syncStatus: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
  },
  cropTitleBlock: {
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  cropName: {
    color: colors.forestDeep,
    fontSize: 19,
    fontWeight: '800',
    lineHeight: 24,
    letterSpacing: -0.3,
  },
  variety: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.small,
  },
  farmRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
  },
  farmName: {
    flex: 1,
    color: colors.primary,
    fontSize: typography.small,
    fontWeight: '600',
    lineHeight: 20,
  },
  timeline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceMuted,
  },
  timelineItem: {
    flex: 1,
  },
  timelineDivider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    backgroundColor: colors.border,
  },
  timelineLabel: {
    color: colors.textMuted,
    fontSize: typography.caption,
    fontWeight: '600',
  },
  dateText: {
    marginTop: 3,
    color: colors.text,
    fontSize: typography.small,
    fontWeight: '700',
    lineHeight: 20,
  },
  notes: {
    marginTop: spacing.sm,
    color: colors.text,
    fontSize: typography.small,
    lineHeight: 20,
  },
  cropActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
});

export default CropsScreen;
