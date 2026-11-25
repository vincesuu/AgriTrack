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
import CloudSun from 'lucide-react-native/icons/cloud-sun';
import Droplets from 'lucide-react-native/icons/droplets';
import Leaf from 'lucide-react-native/icons/leaf';
import MapPin from 'lucide-react-native/icons/map-pin';
import NotebookPen from 'lucide-react-native/icons/notebook-pen';
import Plus from 'lucide-react-native/icons/plus';
import Sprout from 'lucide-react-native/icons/sprout';
import TriangleAlert from 'lucide-react-native/icons/triangle-alert';
import X from 'lucide-react-native/icons/x';
import type { LucideIcon } from 'lucide-react-native';
import TypeThumbnail from '../components/TypeThumbnail';
import EmptyState from '../components/EmptyState';
import FarmSelector from '../components/FarmSelector';
import IconActionButton from '../components/IconActionButton';
import { RecordListRow } from '../components/RecordList';
import RequiredCropSelector from '../components/RequiredCropSelector';
import CachedDataNotice from '../components/CachedDataNotice';
import SyncNotice from '../components/SyncNotice';
import ScreenLayout from '../components/ScreenLayout';
import FeatureIcon from '../components/FeatureIcon';
import StatusLabel from '../components/StatusLabel';
import { getProblemThumbnail } from '../constants/agriculturalImages';
import { colors, radii, spacing, typography } from '../constants/theme';
import { getCrops } from '../services/cropService';
import { getFarms } from '../services/farmService';
import {
  createCropProblem,
  deleteCropProblem,
  getCropProblemQueueSummary,
  getCropProblems,
  updateCropProblem,
} from '../services/cropProblemService';
import { syncPendingOperations } from '../services/offlineSyncService';
import type { CropProblemWithSyncStatus } from '../services/offlineQueueService';
import type { Crop } from '../types/crop';
import type { FarmRecord } from '../types/farm';
import type {
  MoreNavigatorParamList,
  RootTabParamList,
} from '../navigation/types';
import type {
  CreateCropProblemInput,
  CropProblemSeverity,
  CropProblemStatus,
  CropProblemType,
} from '../types/cropProblem';

const PROBLEM_TYPES: CropProblemType[] = [
  'Pest',
  'Disease',
  'Nutrient Deficiency',
  'Weed',
  'Weather Damage',
  'Water Issue',
  'Other',
];

const SEVERITIES: CropProblemSeverity[] = [
  'Low',
  'Moderate',
  'High',
  'Critical',
];

type ProblemsNavigation = BottomTabNavigationProp<
  MoreNavigatorParamList,
  'Problems'
>;

const STATUSES: CropProblemStatus[] = ['Open', 'Monitoring', 'Resolved'];
const STATUS_FILTERS: Array<'All' | CropProblemStatus> = ['All', ...STATUSES];

type ProblemFormValues = {
  farmId: string | null;
  cropId: string | null;
  problemType: CropProblemType;
  severity: CropProblemSeverity;
  observedDate: string;
  description: string;
  status: CropProblemStatus;
};

function getLocalDateString(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function makeEmptyForm(farmId: string | null): ProblemFormValues {
  return {
    farmId,
    cropId: null,
    problemType: 'Other',
    severity: 'Moderate',
    observedDate: getLocalDateString(),
    description: '',
    status: 'Open',
  };
}

function validateObservedDate(value: string): string {
  const date = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error('Observed date must use YYYY-MM-DD format.');
  }

  const [year, month, day] = date.split('-').map(Number);
  const parsed = new Date(0);
  parsed.setUTCHours(0, 0, 0, 0);
  parsed.setUTCFullYear(year, month - 1, day);
  if (
    year < 1 ||
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw new Error('Enter a valid observed date.');
  }

  return date;
}

function getValidatedInput(
  values: ProblemFormValues,
  farms: FarmRecord[],
  crops: Crop[],
): CreateCropProblemInput {
  if (!values.farmId || !farms.some(farm => farm.id === values.farmId)) {
    throw new Error('Choose a farm for this problem report.');
  }
  if (
    !values.cropId ||
    !crops.some(
      crop => crop.id === values.cropId && crop.farm_id === values.farmId,
    )
  ) {
    throw new Error('Choose a crop that belongs to the selected farm.');
  }
  if (!PROBLEM_TYPES.includes(values.problemType)) {
    throw new Error('Choose a problem type.');
  }
  if (!SEVERITIES.includes(values.severity)) {
    throw new Error('Choose a severity.');
  }
  if (!STATUSES.includes(values.status)) {
    throw new Error('Choose a report status.');
  }

  const description = values.description.trim();
  if (!description) {
    throw new Error('Enter a description of the crop problem.');
  }

  return {
    farm_id: values.farmId,
    crop_id: values.cropId,
    problem_type: values.problemType,
    severity: values.severity,
    observed_date: validateObservedDate(values.observedDate),
    description,
    status: values.status,
  };
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function formatDate(date: string): string {
  const [year, month, day] = date.split('-');
  return `${day}/${month}/${year}`;
}

function sortProblems(
  problems: CropProblemWithSyncStatus[],
): CropProblemWithSyncStatus[] {
  return [...problems].sort(
    (first, second) =>
      second.observed_date.localeCompare(first.observed_date) ||
      second.created_at.localeCompare(first.created_at),
  );
}

const problemIcons: Record<CropProblemType, LucideIcon> = {
  Pest: Bug,
  Disease: TriangleAlert,
  'Nutrient Deficiency': Leaf,
  Weed: Sprout,
  'Weather Damage': CloudSun,
  'Water Issue': Droplets,
  Other: ClipboardList,
};

function getProblemVisual(
  type: CropProblemType,
  description: string,
): { icon: LucideIcon; label: string; background: string; foreground: string } {
  const detail = type === 'Other' ? description.toLowerCase() : '';
  if (detail.includes('insect') || detail.includes('pest') || type === 'Pest') {
    return {
      icon: Bug,
      label: detail.includes('insect') ? 'Insects' : 'Pests',
      background: '#E8D5B7',
      foreground: '#70583B',
    };
  }
  if (detail.includes('weed') || type === 'Weed') {
    return {
      icon: Sprout,
      label: 'Weeds',
      background: '#CFE2C6',
      foreground: '#3E5E43',
    };
  }
  if (
    detail.includes('disease') ||
    detail.includes('rot') ||
    detail.includes('blight') ||
    type === 'Disease'
  ) {
    return {
      icon: TriangleAlert,
      label: 'Disease',
      background: '#E8C3A8',
      foreground: '#7A503A',
    };
  }
  if (
    detail.includes('wilt') ||
    detail.includes('dry') ||
    type === 'Water Issue'
  ) {
    return {
      icon: Droplets,
      label: detail.includes('wilt') ? 'Wilting' : 'Water',
      background: '#CFE1DF',
      foreground: '#315A59',
    };
  }
  if (detail.includes('nutrient') || type === 'Nutrient Deficiency') {
    return {
      icon: Leaf,
      label: 'Nutrients',
      background: '#DFDDAF',
      foreground: '#626139',
    };
  }
  if (type === 'Weather Damage') {
    return {
      icon: CloudSun,
      label: 'Weather',
      background: '#CFE0DE',
      foreground: '#4A6260',
    };
  }
  return {
    icon: problemIcons[type],
    label: type === 'Other' ? 'Field issue' : type,
    background: '#E2D9C4',
    foreground: '#685947',
  };
}

function ProblemsScreen() {
  const { width, fontScale } = useWindowDimensions();
  const compactCards = width < 380 || fontScale > 1.2;
  const navigation = useNavigation<ProblemsNavigation>();
  const [farms, setFarms] = useState<FarmRecord[]>([]);
  const [crops, setCrops] = useState<Crop[]>([]);
  const [problems, setProblems] = useState<CropProblemWithSyncStatus[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProblemId, setEditingProblemId] = useState<string | null>(null);
  const [formValues, setFormValues] = useState<ProblemFormValues>(
    makeEmptyForm(null),
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingProblemId, setDeletingProblemId] = useState<string | null>(
    null,
  );
  const [statusFilter, setStatusFilter] =
    useState<(typeof STATUS_FILTERS)[number]>('All');
  const [showingSavedData, setShowingSavedData] = useState(false);
  const [pendingOperations, setPendingOperations] = useState(0);
  const [failedOperations, setFailedOperations] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);
  const loadAttemptRef = useRef(0);
  const mutationInProgress = useRef(false);
  const isMutationInProgress = isSaving || deletingProblemId !== null;

  const loadData = useCallback(
    async (isScreenActive: () => boolean = () => true, shouldSync = true) => {
      if (mutationInProgress.current) {
        return;
      }
      const attempt = ++loadAttemptRef.current;
      const isActive = () =>
        isScreenActive() && attempt === loadAttemptRef.current;
      let showedCachedProblems = false;
      setIsLoading(!hasLoadedRef.current);
      setLoadError(null);
      setShowingSavedData(false);
      setSyncNotice(null);
      let beforeNetwork: Promise<unknown> | undefined;
      if (shouldSync) {
        setIsSyncing(true);
        beforeNetwork = syncPendingOperations()
          .catch(error => {
            if (isActive()) {
              setSyncNotice(
                `Could not sync yet: ${getErrorMessage(
                  error,
                  'Saved crop problem changes remain on this device.',
                )}`,
              );
            }
          })
          .finally(() => {
            if (isActive()) {
              setIsSyncing(false);
            }
          });
      }

      try {
        const [farmsRead, cropsRead, recordsRead] = await Promise.allSettled([
          getFarms({
            beforeNetwork,
            onCachedData: cached => {
              if (isActive()) {
                setFarms(cached.data);
                setShowingSavedData(true);
              }
            },
          }),
          getCrops({
            beforeNetwork,
            onCachedData: cached => {
              if (isActive()) {
                setCrops(cached.data);
                setShowingSavedData(true);
              }
            },
          }),
          getCropProblems({
            beforeNetwork,
            onCachedData: cached => {
              if (isActive()) {
                showedCachedProblems = true;
                hasLoadedRef.current = true;
                setProblems(sortProblems(cached.data));
                setPendingOperations(cached.pendingOperations);
                setFailedOperations(cached.failedOperations);
                setShowingSavedData(true);
                setIsLoading(false);
              }
            },
          }),
        ]);
        if (isActive()) {
          if (recordsRead.status === 'rejected') {
            throw recordsRead.reason;
          }
          const loadedProblems = recordsRead.value;
          const loadedFarms =
            farmsRead.status === 'fulfilled' ? farmsRead.value : null;
          const loadedCrops =
            cropsRead.status === 'fulfilled' ? cropsRead.value : null;
          if (
            (!loadedFarms || !loadedCrops) &&
            loadedProblems.data.length === 0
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
          setProblems(sortProblems(loadedProblems.data));
          setPendingOperations(loadedProblems.pendingOperations);
          setFailedOperations(loadedProblems.failedOperations);
          setShowingSavedData(
            loadedFarms?.source === 'cache' ||
              loadedCrops?.source === 'cache' ||
              loadedProblems.source === 'cache',
          );
        }
      } catch (error) {
        if (isActive()) {
          if (showedCachedProblems || hasLoadedRef.current) {
            setShowingSavedData(true);
            setSyncNotice(
              'Could not refresh crop problems. Showing saved reports.',
            );
          } else {
            setLoadError(
              getErrorMessage(
                error,
                'Could not load crop problem reports. Check your connection and try again.',
              ),
            );
          }
        }
      } finally {
        if (isActive()) {
          setIsLoading(false);
        }
      }
    },
    [],
  );

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      loadData(() => isActive);
      return () => {
        isActive = false;
        loadAttemptRef.current += 1;
      };
    }, [loadData]),
  );

  const updateFormValue = <K extends keyof ProblemFormValues>(
    key: K,
    value: ProblemFormValues[K],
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
    setFormValues(makeEmptyForm(farms[0]?.id ?? null));
    setEditingProblemId(null);
    setFormError(null);
    setActionError(null);
    setIsFormOpen(true);
  };

  const openEditForm = (problem: CropProblemWithSyncStatus) => {
    setFormValues({
      farmId: problem.farm_id,
      cropId: crops.some(
        crop => crop.id === problem.crop_id && crop.farm_id === problem.farm_id,
      )
        ? problem.crop_id
        : null,
      problemType: problem.problem_type,
      severity: problem.severity,
      observedDate: problem.observed_date,
      description: problem.description,
      status: problem.status,
    });
    setEditingProblemId(problem.id);
    setFormError(null);
    setActionError(null);
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingProblemId(null);
    setFormValues(makeEmptyForm(farms[0]?.id ?? null));
    setFormError(null);
  };

  const refreshQueueSummary = async () => {
    const attempt = loadAttemptRef.current;
    try {
      const summary = await getCropProblemQueueSummary();
      if (attempt !== loadAttemptRef.current) {
        return;
      }
      setPendingOperations(summary.pendingOperations);
      setFailedOperations(summary.failedOperations);
    } catch (error) {
      if (attempt !== loadAttemptRef.current) {
        return;
      }
      setSyncNotice(
        `Crop problem changes were saved, but sync status could not be refreshed: ${getErrorMessage(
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
    let input: CreateCropProblemInput;
    try {
      input = getValidatedInput(formValues, farms, crops);
    } catch (error) {
      setFormError(
        getErrorMessage(error, 'Check the report details and try again.'),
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
      if (editingProblemId) {
        const currentProblem = problems.find(
          problem => problem.id === editingProblemId,
        );
        if (!currentProblem) {
          setFormError(
            'This crop problem is no longer available. Reload and try again.',
          );
          return;
        }
        const result = await updateCropProblem(
          editingProblemId,
          input,
          currentProblem,
        );
        setProblems(current =>
          sortProblems(
            current.map(problem =>
              problem.id === result.problem.id ? result.problem : problem,
            ),
          ),
        );
      } else {
        const result = await createCropProblem(input);
        setProblems(current => sortProblems([result.problem, ...current]));
      }
      refreshQueueSummary();
      closeForm();
    } catch (error) {
      setFormError(
        getErrorMessage(error, 'Could not save the crop problem report.'),
      );
    } finally {
      mutationInProgress.current = false;
      setIsSaving(false);
    }
  };

  const handleDelete = async (problemId: string) => {
    if (mutationInProgress.current) {
      return;
    }
    mutationInProgress.current = true;
    loadAttemptRef.current += 1;
    setIsLoading(false);
    setIsSyncing(false);
    setDeletingProblemId(problemId);
    setActionError(null);
    try {
      await deleteCropProblem(problemId);
      setProblems(current =>
        current.filter(problem => problem.id !== problemId),
      );
      refreshQueueSummary();
    } catch (error) {
      setActionError(
        getErrorMessage(error, 'Could not delete the crop problem report.'),
      );
    } finally {
      mutationInProgress.current = false;
      setDeletingProblemId(null);
    }
  };

  const confirmDelete = (problem: CropProblemWithSyncStatus) => {
    Alert.alert(
      'Delete problem report?',
      'This will permanently delete this crop problem report.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => handleDelete(problem.id),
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
  const cropsForSelectedFarm = crops.filter(
    crop => crop.farm_id === formValues.farmId,
  );
  const visibleProblems = useMemo(
    () =>
      problems.filter(
        problem => statusFilter === 'All' || problem.status === statusFilter,
      ),
    [problems, statusFilter],
  );
  const statusCounts = {
    All: problems.length,
    Open: problems.filter(problem => problem.status === 'Open').length,
    Monitoring: problems.filter(problem => problem.status === 'Monitoring')
      .length,
    Resolved: problems.filter(problem => problem.status === 'Resolved').length,
  };

  return (
    <ScreenLayout
      variant="problems"
      title="Crop problems"
      subtitle="Monitor field concerns and keep each crop’s report in view."
      data={!isLoading && !loadError ? visibleProblems : []}
      renderItem={({ item: problem, index }) => {
        const problemVisual = getProblemVisual(
          problem.problem_type,
          problem.description,
        );
        return (
          <RecordListRow
            key={problem.id}
            isLast={index === visibleProblems.length - 1}
            variant="problem"
          >
            <View style={styles.reportCard}>
              <TypeThumbnail
                icon={problemVisual.icon}
                label={problemVisual.label}
                source={getProblemThumbnail(
                  problem.problem_type,
                  problem.description,
                )}
                background={problemVisual.background}
                foreground={problemVisual.foreground}
                variant="landscape"
                imageFocus={
                  problem.problem_type === 'Water Issue' ? 'bottom' : 'center'
                }
              />
              <View style={styles.reportContent}>
                <View
                  testID="problem-card-heading"
                  style={[
                    styles.reportHeading,
                    (compactCards || !!problem.syncStatus) &&
                      styles.stackedHeading,
                  ]}
                >
                  <Text
                    style={[
                      styles.problemType,
                      (compactCards || !!problem.syncStatus) &&
                        styles.stackedTitle,
                    ]}
                  >
                    {problem.problem_type}
                  </Text>
                  <Text style={styles.dateText}>
                    {formatDate(problem.observed_date)}
                  </Text>
                  {problem.syncStatus ? (
                    <StatusLabel
                      label={
                        problem.syncStatus === 'failed'
                          ? 'Sync failed'
                          : problem.syncStatus === 'syncing'
                          ? 'Syncing'
                          : 'Pending sync'
                      }
                      tone={problem.syncStatus === 'failed' ? 'amber' : 'green'}
                    />
                  ) : null}
                </View>
                <View style={styles.contextRows}>
                  <View style={styles.contextRow}>
                    <MapPin color={colors.sageDark} size={14} strokeWidth={2} />
                    <Text style={styles.details}>
                      {farmNames.get(problem.farm_id) ?? 'Farm unavailable'}
                    </Text>
                  </View>
                  <View style={styles.contextRow}>
                    <Sprout color={colors.sageDark} size={14} strokeWidth={2} />
                    <Text style={styles.cropContext}>
                      {cropNames.get(problem.crop_id) ?? 'Crop unavailable'}
                    </Text>
                  </View>
                </View>
                <View style={styles.labels}>
                  <StatusLabel label={problem.severity} variant="problem" />
                  <StatusLabel label={problem.status} variant="problem" />
                </View>
                <Text numberOfLines={4} style={styles.description}>
                  {problem.description}
                </Text>
                <View style={styles.rowActions}>
                  <IconActionButton
                    label={`Edit ${problem.problem_type} report`}
                    action="edit"
                    variant="quiet"
                    disabled={isMutationInProgress}
                    onPress={() => openEditForm(problem)}
                  />
                  <IconActionButton
                    label={`Delete ${problem.problem_type} report`}
                    action="delete"
                    variant="quiet"
                    disabled={isMutationInProgress}
                    loading={deletingProblemId === problem.id}
                    onPress={() => confirmDelete(problem)}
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
        itemLabel="crop problem"
        pendingCount={pendingOperations}
        failedCount={failedOperations}
        isSyncing={isSyncing}
        onSync={() => loadData(() => true)}
        variant="prominent"
      />
      {syncNotice ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {syncNotice}
        </Text>
      ) : null}
      <View style={styles.sectionHeading}>
        <View style={styles.collectionHeading}>
          <Text style={styles.collectionTitle}>Field reports</Text>
          <View style={styles.countSummary}>
            {isLoading && problems.length === 0 ? (
              <Text style={styles.countLabel}>Loading reports</Text>
            ) : (
              <>
                <Text style={styles.countValue}>{problems.length}</Text>
                <Text style={styles.countLabel}>
                  {problems.length === 1 ? 'report on file' : 'reports on file'}
                </Text>
              </>
            )}
          </View>
        </View>
        <Pressable
          cssInterop={false}
          accessibilityRole="button"
          accessibilityLabel={
            isFormOpen ? 'Cancel problem form' : 'Add problem report'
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
            {isFormOpen ? 'Cancel' : 'Add report'}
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
            <FeatureIcon icon={Bug} />
            <View style={styles.formHeadingText}>
              <Text className="text-base font-bold text-forest">
                {editingProblemId ? 'Edit field report' : 'Report a problem'}
              </Text>
              <Text className="mt-1 text-xs leading-5 text-muted">
                Capture what you observed and where it affects a crop.
              </Text>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <View style={styles.groupHeading}>
              <MapPin color={colors.sageDark} size={17} strokeWidth={2} />
              <Text style={styles.groupTitle}>Location & crop</Text>
            </View>
            <Text style={styles.fieldLabel}>Farm *</Text>
            <View style={styles.selector}>
              <FarmSelector
                disabled={isMutationInProgress}
                farms={farms}
                selectedFarmId={formValues.farmId}
                onSelect={selectFarm}
                variant="problem"
              />
            </View>

            <View style={styles.cropFieldHeading}>
              <Text style={styles.fieldLabel}>Affected crop *</Text>
              <Text style={styles.requiredLabel}>Required</Text>
            </View>
            {formValues.farmId ? (
              <RequiredCropSelector
                disabled={isMutationInProgress}
                crops={cropsForSelectedFarm}
                selectedCropId={formValues.cropId}
                onSelect={cropId => updateFormValue('cropId', cropId)}
                variant="problem"
              />
            ) : (
              <Text style={styles.helperText}>
                Choose a farm first. You can then select one of its crops.
              </Text>
            )}
            <Text style={styles.guidance}>
              Crop problem reports must be linked to a crop on this farm.
            </Text>
          </View>

          <View style={styles.fieldGroup}>
            <View style={styles.groupHeading}>
              <Bug color={colors.sageDark} size={17} strokeWidth={2} />
              <Text style={styles.groupTitle}>Problem details</Text>
            </View>
            <Text style={styles.fieldLabel}>Problem type *</Text>
            <OptionButtons
              accessibilityPrefix="Problem type"
              disabled={isMutationInProgress}
              options={PROBLEM_TYPES}
              selected={formValues.problemType}
              onSelect={problemType =>
                updateFormValue('problemType', problemType)
              }
              variant="type"
              iconForOption={problemType => problemIcons[problemType]}
            />

            <Text style={styles.fieldLabel}>Severity *</Text>
            <OptionButtons
              accessibilityPrefix="Severity"
              disabled={isMutationInProgress}
              options={SEVERITIES}
              selected={formValues.severity}
              onSelect={severity => updateFormValue('severity', severity)}
              variant="severity"
            />
          </View>

          <View style={styles.fieldGroup}>
            <View style={styles.groupHeading}>
              <CalendarDays color={colors.sageDark} size={17} strokeWidth={2} />
              <Text style={styles.groupTitle}>Observation</Text>
            </View>
            <Text style={styles.fieldLabel}>Observed date *</Text>
            <TextInput
              accessibilityLabel="Observed date, required, YYYY-MM-DD"
              editable={!isMutationInProgress}
              onChangeText={value => updateFormValue('observedDate', value)}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.textMuted}
              returnKeyType="next"
              className="mb-3 min-h-[52px] rounded-2xl border border-line bg-background px-4 text-sm text-text"
              value={formValues.observedDate}
            />
            <Text style={styles.dateHint}>
              Use year-month-day (YYYY-MM-DD).
            </Text>

            <View style={styles.notesHeading}>
              <NotebookPen color={colors.sageDark} size={17} strokeWidth={2} />
              <Text style={styles.fieldLabel}>Description *</Text>
            </View>
            <TextInput
              accessibilityLabel="Problem description, required"
              editable={!isMutationInProgress}
              multiline
              onChangeText={value => updateFormValue('description', value)}
              placeholder="Describe what you observed in the field"
              placeholderTextColor={colors.textMuted}
              className="min-h-[112px] rounded-2xl border border-line bg-background px-4 pt-3 text-sm text-text"
              style={styles.descriptionInput}
              textAlignVertical="top"
              value={formValues.description}
            />
          </View>

          <View style={styles.fieldGroup}>
            <View style={styles.groupHeading}>
              <ClipboardList
                color={colors.sageDark}
                size={17}
                strokeWidth={2}
              />
              <Text style={styles.groupTitle}>Report status</Text>
            </View>
            <OptionButtons
              accessibilityPrefix="Report status"
              disabled={isMutationInProgress}
              options={STATUSES}
              selected={formValues.status}
              onSelect={status => updateFormValue('status', status)}
              variant="status"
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
              editingProblemId
                ? 'Save problem report changes'
                : 'Save problem report'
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
                {editingProblemId ? 'Save changes' : 'Save report'}
              </Text>
            )}
          </Pressable>
        </View>
      ) : null}

      {isLoading ? (
        <View style={styles.loadingCard}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.loadingText}>Loading problem reports…</Text>
        </View>
      ) : loadError ? (
        <View style={styles.messageCard}>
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
      ) : farms.length === 0 && problems.length === 0 ? (
        <View style={styles.emptyState}>
          <EmptyState
            title="Add a farm before reporting crop problems"
            description="Create a farm and add a crop before creating a crop problem report."
            actionLabel="Go to Farms"
            onAction={() =>
              navigation
                .getParent<BottomTabNavigationProp<RootTabParamList>>()
                ?.navigate('Farms')
            }
          />
        </View>
      ) : problems.length === 0 ? (
        <View style={styles.emptyState}>
          <EmptyState
            title="No problem reports yet"
            description="Record what you’ve noticed in the field and link it to an affected crop."
            actionLabel="Add a field report"
            onAction={openCreateForm}
          />
        </View>
      ) : (
        <>
          <View style={styles.filterHeader}>
            <Text style={styles.filterEyebrow}>REPORT STATUS</Text>
            <Text style={styles.visibleCount}>
              {visibleProblems.length} shown
            </Text>
          </View>
          <View style={styles.filterOptions}>
            {STATUS_FILTERS.map(filter => (
              <Pressable
                cssInterop={false}
                key={filter}
                accessibilityRole="button"
                accessibilityLabel={`Filter reports ${filter}`}
                accessibilityState={{ selected: statusFilter === filter }}
                onPress={() => setStatusFilter(filter)}
                style={({ pressed }) => [
                  styles.filterOption,
                  statusFilter === filter && styles.filterSelected,
                  pressed && styles.outlinePressed,
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    statusFilter === filter && styles.filterTextSelected,
                  ]}
                >
                  {filter}
                </Text>
                <Text
                  style={[
                    styles.filterCount,
                    statusFilter === filter && styles.filterCountSelected,
                  ]}
                >
                  {statusCounts[filter]}
                </Text>
              </Pressable>
            ))}
          </View>

          {visibleProblems.length === 0 ? (
            <EmptyState
              title={`No ${statusFilter.toLowerCase()} reports`}
              description="Choose another status filter to see your reports."
            />
          ) : null}
        </>
      )}
    </ScreenLayout>
  );
}

type OptionButtonsProps<T extends string> = {
  accessibilityPrefix: string;
  disabled: boolean;
  options: T[];
  selected: T;
  onSelect: (value: T) => void;
  variant?: 'type' | 'severity' | 'status';
  iconForOption?: (option: T) => LucideIcon | undefined;
};

function OptionButtons<T extends string>({
  accessibilityPrefix,
  disabled,
  options,
  selected,
  onSelect,
  variant,
  iconForOption,
}: OptionButtonsProps<T>) {
  return (
    <View style={styles.optionButtons}>
      {options.map(option => {
        const isSelected = selected === option;
        const OptionIcon = iconForOption?.(option);
        return (
          <Pressable
            cssInterop={false}
            key={option}
            accessibilityRole="button"
            accessibilityLabel={`${accessibilityPrefix} ${option}`}
            accessibilityState={{ selected: isSelected, disabled }}
            disabled={disabled}
            onPress={() => onSelect(option)}
            style={({ pressed }) => [
              styles.optionButton,
              isSelected && variant !== 'severity' && styles.optionSelected,
              isSelected &&
                variant === 'severity' &&
                option === 'High' &&
                styles.highSelected,
              isSelected &&
                variant === 'severity' &&
                option === 'Critical' &&
                styles.criticalSelected,
              isSelected &&
                variant === 'severity' &&
                option === 'Moderate' &&
                styles.moderateSelected,
              isSelected &&
                variant === 'severity' &&
                option === 'Low' &&
                styles.lowSelected,
              variant === 'type' && styles.typeOptionButton,
              variant === 'status' && styles.statusOptionButton,
              pressed && styles.optionPressed,
              disabled && styles.disabled,
            ]}
          >
            {OptionIcon ? (
              <OptionIcon
                color={
                  isSelected && variant !== 'severity'
                    ? colors.sageBright
                    : isSelected
                    ? colors.primary
                    : colors.sageDark
                }
                size={16}
                strokeWidth={1.9}
              />
            ) : null}
            <Text
              style={[
                styles.optionText,
                isSelected &&
                  variant !== 'severity' &&
                  styles.optionTextSelected,
                isSelected &&
                  variant === 'severity' &&
                  option === 'Critical' &&
                  styles.criticalTextSelected,
                isSelected &&
                  variant === 'severity' &&
                  option === 'High' &&
                  styles.highTextSelected,
              ]}
            >
              {option}
            </Text>
          </Pressable>
        );
      })}
    </View>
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
  requiredLabel: {
    marginBottom: spacing.xs,
    color: colors.sageDark,
    fontSize: typography.caption,
    fontWeight: '700',
  },
  helperText: {
    marginBottom: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.caption,
    lineHeight: 19,
  },
  guidance: {
    marginTop: spacing.xs,
    color: colors.sageDark,
    fontSize: typography.caption,
    lineHeight: 18,
  },
  optionButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  optionButton: {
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
  typeOptionButton: {
    paddingHorizontal: spacing.md,
  },
  optionSelected: {
    borderColor: 'rgba(40, 84, 60, 0.35)',
    backgroundColor: colors.primarySoft,
    elevation: 1,
  },
  lowSelected: {
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  moderateSelected: {
    borderColor: 'rgba(134, 103, 71, 0.3)',
    backgroundColor: colors.earthSoft,
  },
  highSelected: {
    borderColor: 'rgba(147, 107, 50, 0.32)',
    backgroundColor: colors.warningSoft,
  },
  criticalSelected: {
    borderColor: 'rgba(140, 81, 71, 0.32)',
    backgroundColor: '#F3E5E2',
  },
  highTextSelected: {
    color: colors.warning,
  },
  criticalTextSelected: {
    color: colors.danger,
  },
  statusOptionButton: {
    minWidth: 95,
  },
  optionPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  optionText: {
    color: colors.textMuted,
    fontSize: typography.caption,
    fontWeight: '600',
  },
  optionTextSelected: {
    color: colors.primary,
    fontWeight: '700',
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
  descriptionInput: {
    minHeight: 112,
    paddingTop: spacing.md,
    marginTop: spacing.sm,
    marginBottom: 0,
  },
  notesHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  dateHint: {
    marginTop: -spacing.md,
    marginBottom: spacing.sm,
    color: colors.textMuted,
    fontSize: typography.caption,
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
  loadingCard: {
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
  messageCard: {
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.xl,
    backgroundColor: colors.surface,
  },
  emptyState: {
    paddingTop: spacing.xs,
  },
  filterHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  filterEyebrow: {
    color: colors.sageDark,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  filterTitle: {
    color: colors.text,
    fontSize: typography.small,
    fontWeight: '700',
  },
  visibleCount: {
    color: colors.textMuted,
    fontSize: typography.caption,
  },
  filterOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  filterOption: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
  },
  filterSelected: {
    backgroundColor: colors.forest,
  },
  filterText: {
    color: colors.textMuted,
    fontSize: typography.caption,
    fontWeight: '600',
  },
  filterTextSelected: {
    color: colors.surface,
    fontWeight: '700',
  },
  filterCount: {
    minWidth: 20,
    color: colors.textMuted,
    fontSize: typography.caption,
    textAlign: 'center',
  },
  filterCountSelected: {
    color: colors.sageBright,
    fontWeight: '700',
  },
  reportCard: {
    alignItems: 'stretch',
  },
  reportContent: {
    minWidth: 0,
    padding: spacing.lg,
  },
  reportHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  problemType: {
    flex: 1,
    color: colors.forestDeep,
    fontSize: typography.subtitle,
    fontWeight: '700',
    lineHeight: 24,
  },
  dateText: {
    color: colors.textMuted,
    fontSize: typography.caption,
    fontWeight: '500',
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
  labels: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  details: {
    flex: 1,
    color: colors.textMuted,
    fontSize: typography.caption,
    lineHeight: 18,
    fontWeight: '500',
  },
  cropContext: {
    flex: 1,
    color: colors.textMuted,
    fontSize: typography.caption,
    lineHeight: 18,
    fontWeight: '500',
  },
  description: {
    marginTop: spacing.md,
    color: colors.text,
    fontSize: typography.small,
    lineHeight: 21,
  },
  rowActions: {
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

export default ProblemsScreen;
