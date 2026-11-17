import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Crosshair,
  LandPlot,
  MapPin,
  Plus,
  Sprout,
  Tractor,
  X,
} from 'lucide-react-native';
import BoholLocationPicker from '../components/BoholLocationPicker';
import CachedDataNotice from '../components/CachedDataNotice';
import EmptyState from '../components/EmptyState';
import SyncNotice from '../components/SyncNotice';
import IconActionButton from '../components/IconActionButton';
import RecordList, { RecordListRow } from '../components/RecordList';
import ScreenLayout from '../components/ScreenLayout';
import SectionHeading from '../components/SectionHeading';
import StatusLabel from '../components/StatusLabel';
import FeatureIcon from '../components/FeatureIcon';
import {
  BOHOL_PROVINCE,
  COUNTRY_NAME,
} from '../constants/boholLocations';
import { colors, radii, spacing, typography } from '../constants/theme';
import type { BoholLocation } from '../types/bohol';
import type { CreateFarmInput, FarmRecord } from '../types/farm';
import { syncPendingOperations } from '../services/offlineSyncService';
import {
  createFarm,
  deleteFarm,
  getFarms,
  updateFarm,
} from '../services/farmService';
import { parseOptionalFarmCoordinates } from '../utils/coordinates';

type FarmFormValues = {
  farmName: string;
  municipality: BoholLocation | null;
  areaHectares: string;
  primaryCrop: string;
  latitude: string;
  longitude: string;
};

const emptyForm: FarmFormValues = {
  farmName: '',
  municipality: null,
  areaHectares: '',
  primaryCrop: '',
  latitude: '',
  longitude: '',
};

function getValidatedInput(values: FarmFormValues): CreateFarmInput {
  const farmName = values.farmName.trim();
  const primaryCrop = values.primaryCrop.trim();

  if (!farmName) {
    throw new Error('Enter a farm name.');
  }
  if (!values.municipality) {
    throw new Error('Choose a municipality or city in Bohol.');
  }
  if (!values.areaHectares.trim()) {
    throw new Error('Enter the farm area in hectares.');
  }

  const areaHectares = Number(values.areaHectares.trim());
  if (!Number.isFinite(areaHectares) || areaHectares <= 0) {
    throw new Error('Area must be a number greater than zero.');
  }
  if (!primaryCrop) {
    throw new Error('Enter the primary crop.');
  }

  const coordinates = parseOptionalFarmCoordinates(
    values.latitude,
    values.longitude,
  );

  return {
    farm_name: farmName,
    municipality: values.municipality,
    area_hectares: areaHectares,
    primary_crop: primaryCrop,
    latitude: coordinates?.latitude ?? null,
    longitude: coordinates?.longitude ?? null,
  };
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function FarmsScreen() {
  const [farms, setFarms] = useState<FarmRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formValues, setFormValues] = useState<FarmFormValues>(emptyForm);
  const [editingFarmId, setEditingFarmId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingFarmId, setDeletingFarmId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showingSavedData, setShowingSavedData] = useState(false);
  const [pendingOperations, setPendingOperations] = useState(0);
  const [failedOperations, setFailedOperations] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);
  const loadAttemptRef = useRef(0);

  const loadFarms = useCallback(async (shouldSync = true) => {
    const loadAttempt = ++loadAttemptRef.current;
    const isCurrent = () => loadAttempt === loadAttemptRef.current;
    setIsLoading(!hasLoadedRef.current);
    setLoadError(null);
    setShowingSavedData(false);
    setSyncNotice(null);

    let beforeNetwork: Promise<unknown> | undefined;
    if (shouldSync) {
      setIsSyncing(true);
      beforeNetwork = syncPendingOperations()
        .catch(() => {
          if (isCurrent()) {
            setSyncNotice(
              'Could not sync yet. Saved farm changes remain on this device.',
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
      const result = await getFarms({
        beforeNetwork,
        onCachedData: cached => {
          if (!isCurrent()) {
            return;
          }
          hasLoadedRef.current = true;
          setFarms(cached.data);
          setShowingSavedData(true);
          setPendingOperations(cached.pendingOperations);
          setFailedOperations(cached.failedOperations);
          setIsLoading(false);
        },
      });
      if (!isCurrent()) {
        return;
      }
      hasLoadedRef.current = true;
      setFarms(result.data);
      setShowingSavedData(result.source === 'cache');
      setPendingOperations(result.pendingOperations);
      setFailedOperations(result.failedOperations);
      if (result.pendingOperations === 0) {
        setSyncNotice(null);
      }
    } catch (error) {
      if (!isCurrent()) {
        return;
      }
      if (hasLoadedRef.current) {
        setShowingSavedData(true);
        setSyncNotice('Could not refresh farms. Showing the saved farm list.');
      } else {
        setLoadError(getErrorMessage(error, 'Could not load your farms.'));
      }
    } finally {
      if (isCurrent()) {
        setIsLoading(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadFarms();
      return () => {
        loadAttemptRef.current += 1;
      };
    }, [loadFarms]),
  );

  const updateFormValue = <K extends keyof FarmFormValues>(
    key: K,
    value: FarmFormValues[K],
  ) => {
    setFormValues(current => ({ ...current, [key]: value }));
    setFormError(null);
  };

  const openNewFarmForm = () => {
    setFormValues(emptyForm);
    setEditingFarmId(null);
    setFormError(null);
    setActionError(null);
    setSaveNotice(null);
    setIsFormOpen(true);
  };

  const openEditFarmForm = (farm: FarmRecord) => {
    setFormValues({
      farmName: farm.farm_name,
      municipality: farm.municipality,
      areaHectares: String(farm.area_hectares),
      primaryCrop: farm.primary_crop,
      latitude: farm.latitude === null ? '' : String(farm.latitude),
      longitude: farm.longitude === null ? '' : String(farm.longitude),
    });
    setEditingFarmId(farm.id);
    setFormError(null);
    setActionError(null);
    setSaveNotice(null);
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingFarmId(null);
    setFormValues(emptyForm);
    setFormError(null);
  };

  const handleSaveFarm = async () => {
    let input: CreateFarmInput;
    try {
      input = getValidatedInput(formValues);
    } catch (error) {
      setFormError(
        getErrorMessage(error, 'Check the farm details and try again.'),
      );
      return;
    }

    setIsSaving(true);
    setFormError(null);
    setActionError(null);
    setSaveNotice(null);

    try {
      if (editingFarmId) {
        const farmToUpdate = farms.find(farm => farm.id === editingFarmId);
        if (!farmToUpdate) {
          throw new Error('This farm is no longer available. Refresh and try again.');
        }
        const result = await updateFarm(editingFarmId, input, farmToUpdate);
        setFarms(current =>
          current.map(farm =>
            farm.id === result.farm.id ? result.farm : farm,
          ),
        );
        setSaveNotice(
          result.source === 'offline'
            ? 'Saved on this device. It will sync when you are back online.'
            : null,
        );
        if (result.source === 'offline') {
          setPendingOperations(current =>
            farmToUpdate.syncStatus ? current : current + 1,
          );
        }
      } else {
        const result = await createFarm(input);
        setFarms(current =>
          [result.farm, ...current]
            .filter(
              (farm, index, list) =>
                list.findIndex(candidate => candidate.id === farm.id) === index,
            )
            .sort((a, b) => b.created_at.localeCompare(a.created_at)),
        );
        setSaveNotice(
          result.source === 'offline'
            ? 'Saved on this device. It will sync when you are back online.'
            : null,
        );
        if (result.source === 'offline') {
          setPendingOperations(current => current + 1);
        }
      }

      closeForm();
    } catch (error) {
      setFormError(getErrorMessage(error, 'Could not save the farm.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteFarm = async (farmId: string) => {
    setDeletingFarmId(farmId);
    setActionError(null);

    try {
      const result = await deleteFarm(farmId);
      setFarms(current => current.filter(farm => farm.id !== farmId));
      if (result.source === 'offline') {
        setSaveNotice('Farm deletion saved on this device and pending sync.');
      } else if (result.source === 'cancelled-create') {
        setSaveNotice('Unsynced farm removed from this device.');
      }
      await loadFarms(false);
    } catch (error) {
      setActionError(getErrorMessage(error, 'Could not delete the farm.'));
    } finally {
      setDeletingFarmId(null);
    }
  };

  const confirmDeleteFarm = (farm: FarmRecord) => {
    Alert.alert(
      'Delete farm?',
      'This will permanently delete this farm.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => handleDeleteFarm(farm.id),
        },
      ],
      { cancelable: true },
    );
  };

  return (
    <ScreenLayout
      variant="farms"
      title="Farms"
      subtitle={`Keep your fields organized across ${BOHOL_PROVINCE}, ${COUNTRY_NAME}.`}
    >
      <CachedDataNotice visible={showingSavedData} variant="prominent" />
      <SyncNotice
        pendingCount={pendingOperations}
        failedCount={failedOperations}
        isSyncing={isSyncing}
        onSync={() => loadFarms(true)}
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
          <SectionHeading title="Your farms" />
          <View style={styles.countSummary}>
            {isLoading && farms.length === 0 ? (
              <Text style={styles.countLabel}>Loading farm records</Text>
            ) : (
              <>
                <Text style={styles.countValue}>{farms.length}</Text>
                <Text style={styles.countLabel}>
                  {farms.length === 1 ? 'farm on record' : 'farms on record'}
                </Text>
              </>
            )}
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isFormOpen ? 'Cancel farm form' : 'Add farm'}
          accessibilityState={{ disabled: isSaving }}
          disabled={isSaving}
          onPress={isFormOpen ? closeForm : openNewFarmForm}
          style={({ pressed }) => [
            styles.addButton,
            isFormOpen && styles.cancelButton,
            pressed && styles.addButtonPressed,
            isSaving && styles.disabled,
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
              styles.addButtonText,
              isFormOpen && styles.cancelButtonText,
            ]}>
            {isFormOpen ? 'Cancel' : 'Add farm'}
          </Text>
        </Pressable>
      </View>

      {actionError ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {actionError}
        </Text>
      ) : null}

      {isFormOpen ? (
        <View style={styles.form}>
          <View style={styles.formHeader}>
            <FeatureIcon icon={Tractor} />
            <View style={styles.formHeadingText}>
              <Text style={styles.formTitle}>
                {editingFarmId ? 'Edit farm details' : 'Set up a farm'}
              </Text>
              <Text style={styles.formSubtitle}>
                Add the essentials for your farm record.
              </Text>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.groupTitle}>Farm details</Text>
            <Text style={styles.fieldLabel}>Farm name *</Text>
            <TextInput
              accessibilityLabel="Farm name, required"
              editable={!isSaving}
              onChangeText={value => updateFormValue('farmName', value)}
              placeholder="Enter a farm name"
              placeholderTextColor={colors.textMuted}
              returnKeyType="next"
              style={styles.input}
              value={formValues.farmName}
            />

            <Text style={styles.fieldLabel}>Municipality or city *</Text>
            <View style={styles.picker}>
              <BoholLocationPicker
                selectedLocation={formValues.municipality}
                onSelect={value => updateFormValue('municipality', value)}
                variant="farm"
              />
            </View>

            <Text style={styles.fieldLabel}>Area in hectares *</Text>
            <View style={styles.areaInputContainer}>
              <TextInput
                accessibilityLabel="Area in hectares, required"
                editable={!isSaving}
                keyboardType="decimal-pad"
                onChangeText={value => updateFormValue('areaHectares', value)}
                placeholder="For example, 2.5"
                placeholderTextColor={colors.textMuted}
                returnKeyType="next"
                style={[styles.input, styles.areaInput]}
                value={formValues.areaHectares}
              />
              <Text style={styles.areaUnit}>ha</Text>
            </View>

            <Text style={styles.fieldLabel}>Primary crop *</Text>
            <TextInput
              accessibilityLabel="Primary crop, required"
              editable={!isSaving}
              onChangeText={value => updateFormValue('primaryCrop', value)}
              placeholder="For example, palay"
              placeholderTextColor={colors.textMuted}
              returnKeyType="next"
              style={styles.input}
              value={formValues.primaryCrop}
            />
          </View>

          <View style={styles.coordinatesPanel}>
            <View style={styles.coordinatesHeading}>
              <View style={styles.coordinatesIcon}>
                <Crosshair color={colors.sageDark} size={17} strokeWidth={2} />
              </View>
              <View style={styles.coordinatesHeadingText}>
                <Text style={styles.coordinatesTitle}>Precise location</Text>
                <Text style={styles.coordinatesHint}>
                  Optional · helps improve local weather accuracy
                </Text>
              </View>
            </View>
            <View style={styles.coordinateRow}>
              <View style={styles.coordinateField}>
                <Text style={styles.coordinateLabel}>Latitude</Text>
                <TextInput
                  accessibilityLabel="Latitude, optional"
                  editable={!isSaving}
                  keyboardType="numbers-and-punctuation"
                  onChangeText={value => updateFormValue('latitude', value)}
                  placeholder="-90 to 90"
                  placeholderTextColor={colors.textMuted}
                  returnKeyType="next"
                  style={[styles.input, styles.coordinateInput]}
                  value={formValues.latitude}
                />
              </View>
              <View style={styles.coordinateField}>
                <Text style={styles.coordinateLabel}>Longitude</Text>
                <TextInput
                  accessibilityLabel="Longitude, optional"
                  editable={!isSaving}
                  keyboardType="numbers-and-punctuation"
                  onChangeText={value => updateFormValue('longitude', value)}
                  placeholder="-180 to 180"
                  placeholderTextColor={colors.textMuted}
                  returnKeyType="done"
                  style={[styles.input, styles.coordinateInput]}
                  value={formValues.longitude}
                />
              </View>
            </View>
          </View>

          {formError ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {formError}
            </Text>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              editingFarmId ? 'Save farm changes' : 'Save farm'
            }
            accessibilityState={{ disabled: isSaving }}
            disabled={isSaving}
            onPress={handleSaveFarm}
            style={({ pressed }) => [
              styles.saveButton,
              pressed && !isSaving && styles.saveButtonPressed,
              isSaving && styles.disabled,
            ]}
          >
            {isSaving ? (
              <ActivityIndicator color={colors.surface} />
            ) : (
              <Text style={styles.saveButtonText}>
                {editingFarmId ? 'Save changes' : 'Save farm'}
              </Text>
            )}
          </Pressable>
        </View>
      ) : null}

      {isLoading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.loadingText}>Loading farms…</Text>
        </View>
      ) : loadError ? (
        <View>
          <Text accessibilityRole="alert" style={styles.error}>
            {loadError}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => loadFarms()}
            style={styles.retryButton}
          >
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : farms.length === 0 ? (
        <View style={styles.emptyState}>
          <EmptyState
            title="No farms added yet"
            description="Add your first farm and choose its municipality or city in Bohol."
          />
        </View>
      ) : (
        <RecordList variant="cards">
          {farms.map((farm, index) => (
            <RecordListRow
              key={farm.id}
              isLast={index === farms.length - 1}
              variant="card">
              <View style={styles.farmHeading}>
                <FeatureIcon
                  icon={Tractor}
                  size={42}
                  iconSize={22}
                />
                <Text style={styles.farmName}>{farm.farm_name}</Text>
                <View style={styles.areaSummary}>
                  <LandPlot color={colors.earth} size={15} strokeWidth={2} />
                  <Text style={styles.area}>{farm.area_hectares}</Text>
                  <Text style={styles.areaUnitCard}>ha</Text>
                </View>
              </View>
              {farm.syncStatus ? (
                <StatusLabel
                  label={
                    farm.syncStatus === 'failed'
                      ? 'Sync failed'
                      : farm.syncStatus === 'syncing'
                        ? 'Syncing'
                        : 'Pending sync'
                  }
                  tone={farm.syncStatus === 'failed' ? 'amber' : 'green'}
                />
              ) : null}
              <View style={styles.locationRow}>
                <MapPin color={colors.sageDark} size={16} strokeWidth={2} />
                <Text style={styles.location}>
                  {farm.municipality}, Bohol
                </Text>
              </View>
              <View style={styles.cropRow}>
                <Sprout color={colors.earth} size={17} strokeWidth={2} />
                <Text style={styles.cropLabel}>Primary crop</Text>
                <Text style={styles.cropValue}>{farm.primary_crop}</Text>
              </View>
              <View style={styles.farmActions}>
                <IconActionButton
                  label={`Edit ${farm.farm_name}`}
                  action="edit"
                  variant="farm"
                  disabled={isSaving || deletingFarmId !== null}
                  onPress={() => openEditFarmForm(farm)}
                />
                <IconActionButton
                  label={`Delete ${farm.farm_name}`}
                  action="delete"
                  variant="farm"
                  disabled={isSaving || deletingFarmId !== null}
                  loading={deletingFarmId === farm.id}
                  onPress={() => confirmDeleteFarm(farm)}
                />
              </View>
            </RecordListRow>
          ))}
        </RecordList>
      )}
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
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
  addButton: {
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
  addButtonPressed: {
    backgroundColor: colors.primaryDark,
  },
  addButtonText: {
    color: colors.surface,
    fontSize: typography.small,
    fontWeight: '700',
  },
  cancelButtonText: {
    color: colors.text,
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
  picker: {
    marginBottom: spacing.lg,
  },
  areaInputContainer: {
    position: 'relative',
  },
  areaInput: {
    paddingRight: 58,
  },
  areaUnit: {
    position: 'absolute',
    top: 16,
    right: spacing.md,
    color: colors.textMuted,
    fontSize: typography.small,
    fontWeight: '700',
  },
  coordinatesPanel: {
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: '#F7F9F5',
  },
  coordinatesHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  coordinatesIcon: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
  },
  coordinatesHeadingText: {
    flex: 1,
  },
  coordinatesTitle: {
    color: colors.text,
    fontSize: typography.small,
    fontWeight: '700',
  },
  coordinatesHint: {
    marginTop: 2,
    color: colors.textMuted,
    fontSize: typography.caption,
    lineHeight: 17,
  },
  coordinateRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  coordinateField: {
    flex: 1,
    minWidth: 110,
  },
  coordinateLabel: {
    marginBottom: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.caption,
    fontWeight: '600',
  },
  coordinateInput: {
    minHeight: 46,
    marginBottom: 0,
    paddingHorizontal: spacing.sm,
    borderColor: colors.border,
    borderRadius: radii.md,
    fontSize: typography.caption,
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
  saveButtonPressed: {
    backgroundColor: colors.primaryDark,
  },
  saveButtonText: {
    color: colors.surface,
    fontSize: typography.small,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.6,
  },
  error: {
    marginBottom: spacing.md,
    padding: spacing.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(140, 81, 71, 0.16)',
    borderRadius: radii.md,
    backgroundColor: 'rgba(242, 236, 227, 0.72)',
    color: colors.danger,
    fontSize: typography.small,
    lineHeight: 20,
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
    borderColor: colors.border,
    marginTop: spacing.sm,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
  },
  retryText: {
    color: colors.primary,
    fontSize: typography.small,
    fontWeight: '700',
  },
  farmHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  farmName: {
    flex: 1,
    flexShrink: 1,
    color: colors.text,
    fontSize: typography.subtitle,
    fontWeight: '700',
    lineHeight: 25,
    letterSpacing: -0.25,
  },
  areaSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexShrink: 0,
    paddingLeft: spacing.xs,
  },
  area: {
    color: colors.earth,
    fontSize: typography.body,
    fontWeight: '700',
  },
  areaUnitCard: {
    color: colors.textMuted,
    fontSize: typography.caption,
    fontWeight: '600',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  location: {
    flex: 1,
    color: colors.textMuted,
    fontSize: typography.small,
    lineHeight: 20,
  },
  cropRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  cropLabel: {
    color: colors.textMuted,
    fontSize: typography.caption,
    fontWeight: '600',
  },
  cropValue: {
    flex: 1,
    color: colors.text,
    fontSize: typography.small,
    fontWeight: '700',
    textAlign: 'right',
  },
  farmActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  emptyState: {
    paddingTop: spacing.xs,
  },
});

export default FarmsScreen;
