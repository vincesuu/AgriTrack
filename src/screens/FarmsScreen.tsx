import PhotoBackground from '../components/PhotoBackground';
import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  Pressable,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import ArrowRight from 'lucide-react-native/icons/arrow-right';
import Ellipsis from 'lucide-react-native/icons/ellipsis';
import Leaf from 'lucide-react-native/icons/leaf';
import LandPlot from 'lucide-react-native/icons/land-plot';
import MapPin from 'lucide-react-native/icons/map-pin';
import Plus from 'lucide-react-native/icons/plus';
import Sprout from 'lucide-react-native/icons/sprout';
import Tractor from 'lucide-react-native/icons/tractor';
import X from 'lucide-react-native/icons/x';
import Wheat from 'lucide-react-native/icons/wheat';
import type { LucideIcon } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AgriculturalThumbnail from '../components/AgriculturalThumbnail';
import BoholLocationPicker from '../components/BoholLocationPicker';
import CachedDataNotice from '../components/CachedDataNotice';
import EmptyState from '../components/EmptyState';
import SyncNotice from '../components/SyncNotice';
import StatusLabel from '../components/StatusLabel';
import FeatureIcon from '../components/FeatureIcon';
import { getBoholFieldThumbnail } from '../constants/agriculturalImages';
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

type FarmFormValues = {
  farmName: string;
  municipality: BoholLocation | null;
  areaHectares: string;
  primaryCrop: string;
};

const emptyForm: FarmFormValues = {
  farmName: '',
  municipality: null,
  areaHectares: '',
  primaryCrop: '',
};

type CropVisual = {
  icon: LucideIcon;
  backgroundColor: string;
  iconColor: string;
  labelColor: string;
};

function getCropVisual(crop: string): CropVisual {
  const normalizedCrop = crop.trim().toLowerCase();
  if (/rice|palay|corn|maize|wheat/.test(normalizedCrop)) {
    return {
      icon: Wheat,
      backgroundColor: '#E8E9D7',
      iconColor: '#59643A',
      labelColor: '#53603A',
    };
  }
  if (/banana|coconut|cacao|cocoa|coffee/.test(normalizedCrop)) {
    return {
      icon: Leaf,
      backgroundColor: '#DDE9D9',
      iconColor: colors.primary,
      labelColor: colors.primary,
    };
  }
  return {
    icon: Sprout,
    backgroundColor: '#E3EDE0',
    iconColor: colors.primary,
    labelColor: colors.primary,
  };
}

function FarmCropVisual({ crop }: { crop: string }) {
  const visual = getCropVisual(crop);
  const CropIcon = visual.icon;

  return (
    <View
      style={[styles.cropVisual, { backgroundColor: visual.backgroundColor }]}
    >
      <CropIcon color={visual.iconColor} size={30} strokeWidth={1.8} />
      <Text
        numberOfLines={1}
        style={[styles.cropVisualLabel, { color: visual.labelColor }]}
      >
        {crop}
      </Text>
    </View>
  );
}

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

  return {
    farm_name: farmName,
    municipality: values.municipality,
    area_hectares: areaHectares,
    primary_crop: primaryCrop,
    latitude: null,
    longitude: null,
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
  const [viewingFarm, setViewingFarm] = useState<FarmRecord | null>(null);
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
  const mutationInProgress = useRef(false);

  const loadFarms = useCallback(async (shouldSync = true) => {
    if (mutationInProgress.current) {
      return;
    }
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
    if (mutationInProgress.current) {
      return;
    }
    let input: CreateFarmInput;
    try {
      input = getValidatedInput(formValues);
    } catch (error) {
      setFormError(
        getErrorMessage(error, 'Check the farm details and try again.'),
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
    setSaveNotice(null);

    try {
      if (editingFarmId) {
        const farmToUpdate = farms.find(farm => farm.id === editingFarmId);
        if (!farmToUpdate) {
          throw new Error(
            'This farm is no longer available. Refresh and try again.',
          );
        }
        const result = await updateFarm(
          editingFarmId,
          {
            ...input,
            latitude: farmToUpdate.latitude,
            longitude: farmToUpdate.longitude,
          },
          farmToUpdate,
        );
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
      mutationInProgress.current = false;
      setIsSaving(false);
    }
  };

  const handleDeleteFarm = async (farmId: string) => {
    if (mutationInProgress.current) {
      return;
    }
    mutationInProgress.current = true;
    loadAttemptRef.current += 1;
    setIsLoading(false);
    setIsSyncing(false);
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
      const attempt = loadAttemptRef.current;
      // Re-read only local queue/cache state; a delete must not await a refresh.
      getFarms({ cacheOnly: true }).then(
        summary => {
          if (attempt !== loadAttemptRef.current) {
            return;
          }
          setPendingOperations(summary.pendingOperations);
          setFailedOperations(summary.failedOperations);
        },
        () => undefined,
      );
    } catch (error) {
      setActionError(getErrorMessage(error, 'Could not delete the farm.'));
    } finally {
      mutationInProgress.current = false;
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

  const openFarmActions = (farm: FarmRecord) => {
    Alert.alert('Farm actions', farm.farm_name, [
      {
        text: 'Edit farm',
        onPress: () => openEditFarmForm(farm),
      },
      {
        text: 'Delete farm',
        style: 'destructive',
        onPress: () => confirmDeleteFarm(farm),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <FlatList
        data={!isLoading && !loadError ? farms : []}
        keyExtractor={farm => farm.id}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={7}
        renderItem={({ item: farm, index }) => {
          const cropVisual = getCropVisual(farm.primary_crop);
          const CropIcon = cropVisual.icon;

          return (
            <View key={farm.id} style={[styles.farmCard, styles.listRecord]}>
              <View style={styles.farmCardTop}>
                <AgriculturalThumbnail
                  source={getBoholFieldThumbnail(index)}
                  icon={CropIcon}
                  iconSize={20}
                  style={styles.cropVisual}
                />
                <View style={styles.farmInfo}>
                  <Text numberOfLines={2} style={styles.farmName}>
                    {farm.farm_name}
                  </Text>
                  <View style={styles.farmMeta}>
                    <MapPin color={colors.sageDark} size={13} strokeWidth={2} />
                    <Text numberOfLines={1} style={styles.location}>
                      {farm.municipality}, {farm.province}
                    </Text>
                    <View style={styles.metaDot} />
                    <Text numberOfLines={1} style={styles.area}>
                      {farm.area_hectares} ha
                    </Text>
                  </View>
                  <View style={styles.cropChipRow}>
                    <View style={styles.cropChip}>
                      <CropIcon
                        color={cropVisual.iconColor}
                        size={14}
                        strokeWidth={2}
                      />
                      <Text numberOfLines={1} style={styles.cropChipText}>
                        {farm.primary_crop}
                      </Text>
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
                  </View>
                </View>
                <Pressable
                  cssInterop={false}
                  accessibilityRole="button"
                  accessibilityLabel={`Actions for ${farm.farm_name}`}
                  accessibilityHint="Edit or delete this farm"
                  accessibilityState={{
                    disabled: isSaving || deletingFarmId !== null,
                  }}
                  disabled={isSaving || deletingFarmId !== null}
                  onPress={() => openFarmActions(farm)}
                  style={({ pressed }) => [
                    styles.overflowButton,
                    pressed && styles.overflowButtonPressed,
                    (isSaving || deletingFarmId !== null) && styles.disabled,
                  ]}
                >
                  {deletingFarmId === farm.id ? (
                    <ActivityIndicator color={colors.primary} size="small" />
                  ) : (
                    <Ellipsis
                      color={colors.forest}
                      size={21}
                      strokeWidth={2.2}
                    />
                  )}
                </Pressable>
              </View>
              <Pressable
                cssInterop={false}
                accessibilityRole="button"
                accessibilityLabel={`Open farm records for ${farm.farm_name}`}
                accessibilityHint="View this farm's details"
                onPress={() => setViewingFarm(farm)}
                style={({ pressed }) => [
                  styles.openRecordsButton,
                  pressed && styles.openRecordsPressed,
                ]}
              >
                <Text style={styles.openRecordsText}>Open farm records</Text>
                <ArrowRight
                  color={colors.surface}
                  size={17}
                  strokeWidth={2.2}
                />
              </Pressable>
            </View>
          );
        }}
        ListHeaderComponent={
          <>
            <PhotoBackground
              source={require('../assets/auth/auth-entry-bohol-rice-fields.jpg')}
              resizeMode="cover"
              style={styles.hero}
              imageStyle={styles.heroImage}
            >
              <View pointerEvents="none" style={styles.heroScrim} />
              <View style={styles.heroContent}>
                <View style={styles.heroBrand}>
                  <View style={styles.heroMark}>
                    <Sprout
                      color={colors.forestDeep}
                      size={19}
                      strokeWidth={2.2}
                    />
                  </View>
                  <Text style={styles.heroEyebrow}>BOHOL FARM JOURNAL</Text>
                </View>
                <View style={styles.heroHeading}>
                  <View style={styles.heroCopy}>
                    <Text style={styles.heroTitle}>My Farms</Text>
                    <Text style={styles.heroCount}>
                      {isLoading && !hasLoadedRef.current
                        ? 'Loading your farms'
                        : `${farms.length} ${
                            farms.length === 1 ? 'farm' : 'farms'
                          } on record`}
                    </Text>
                  </View>
                  <Pressable
                    cssInterop={false}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isFormOpen ? 'Cancel farm form' : 'Add farm'
                    }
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
                      <X color={colors.forest} size={17} strokeWidth={2.2} />
                    ) : (
                      <Plus
                        color={colors.forestDeep}
                        size={18}
                        strokeWidth={2.4}
                      />
                    )}
                    <Text
                      style={[
                        styles.addButtonText,
                        isFormOpen && styles.cancelButtonText,
                      ]}
                    >
                      {isFormOpen ? 'Cancel' : 'Add Farm'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            </PhotoBackground>
            <View style={styles.screenContent}>
              <CachedDataNotice
                visible={showingSavedData}
                variant="prominent"
              />
              <SyncNotice
                pendingCount={pendingOperations}
                failedCount={failedOperations}
                isSyncing={isSyncing}
                onSync={() => loadFarms(true)}
                variant="prominent"
              />
              {saveNotice ? (
                <CachedDataNotice
                  visible
                  message={saveNotice}
                  variant="prominent"
                />
              ) : null}
              {syncNotice ? (
                <CachedDataNotice
                  visible
                  message={syncNotice}
                  variant="prominent"
                />
              ) : null}
              {actionError ? (
                <Text accessibilityRole="alert" style={styles.error}>
                  {actionError}
                </Text>
              ) : null}

              {isFormOpen ? (
                <View className="mb-6 overflow-hidden rounded-[30px] border border-white/90 bg-white/85 p-5 shadow-md">
                  <View className="-mx-5 -mt-5 mb-5 flex-row items-center gap-3 bg-forest p-5">
                    <FeatureIcon icon={Tractor} />
                    <View style={styles.formHeadingText}>
                      <Text className="text-base font-bold text-white">
                        {editingFarmId ? 'Edit farm details' : 'Set up a farm'}
                      </Text>
                      <Text className="mt-1 text-xs leading-5 text-white/70">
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
                      className="mb-3 min-h-[52px] rounded-2xl border border-line bg-background px-4 text-sm text-text"
                      value={formValues.farmName}
                    />

                    <Text style={styles.fieldLabel}>
                      Municipality or city *
                    </Text>
                    <View style={styles.picker}>
                      <BoholLocationPicker
                        disabled={isSaving || deletingFarmId !== null}
                        selectedLocation={formValues.municipality}
                        onSelect={value =>
                          updateFormValue('municipality', value)
                        }
                        variant="farm"
                      />
                    </View>

                    <Text style={styles.fieldLabel}>Area in hectares *</Text>
                    <View style={styles.areaInputContainer}>
                      <TextInput
                        accessibilityLabel="Area in hectares, required"
                        editable={!isSaving}
                        keyboardType="decimal-pad"
                        onChangeText={value =>
                          updateFormValue('areaHectares', value)
                        }
                        placeholder="For example, 2.5"
                        placeholderTextColor={colors.textMuted}
                        returnKeyType="next"
                        className="mb-3 min-h-[52px] rounded-2xl border border-line bg-background px-4 pr-14 text-sm text-text"
                        style={styles.areaInput}
                        value={formValues.areaHectares}
                      />
                      <Text style={styles.areaUnit}>ha</Text>
                    </View>

                    <Text style={styles.fieldLabel}>Primary crop *</Text>
                    <TextInput
                      accessibilityLabel="Primary crop, required"
                      editable={!isSaving}
                      onChangeText={value =>
                        updateFormValue('primaryCrop', value)
                      }
                      placeholder="For example, palay"
                      placeholderTextColor={colors.textMuted}
                      returnKeyType="next"
                      className="mb-3 min-h-[52px] rounded-2xl border border-line bg-background px-4 text-sm text-text"
                      value={formValues.primaryCrop}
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
                    title="No farms yet"
                    description="Add your first farm and choose its municipality in Bohol."
                    actionLabel="Add a farm"
                    onAction={openNewFarmForm}
                  />
                </View>
              ) : null}
            </View>
          </>
        }
        className="flex-1"
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      />
      <Modal
        animationType="slide"
        onRequestClose={() => setViewingFarm(null)}
        transparent
        visible={viewingFarm !== null}
      >
        <View style={styles.detailModal}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close farm details"
            onPress={() => setViewingFarm(null)}
            style={styles.detailBackdrop}
          />
          {viewingFarm ? (
            <SafeAreaView
              edges={['bottom']}
              style={styles.detailSheet}
              accessibilityViewIsModal
            >
              <ScrollView
                testID="farm-details-scroll"
                contentContainerStyle={styles.detailContent}
                bounces={false}
              >
                <View style={styles.sheetHandle} />
                <View style={styles.sheetEyebrowRow}>
                  <Text style={styles.sheetEyebrow}>FARM RECORD DETAILS</Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Close farm details"
                    onPress={() => setViewingFarm(null)}
                    style={styles.detailCloseButton}
                  >
                    <X color={colors.primary} size={18} />
                  </Pressable>
                </View>
                <Text style={styles.detailName}>{viewingFarm.farm_name}</Text>
                <View style={styles.detailFact}>
                  <FeatureIcon icon={MapPin} size={42} iconSize={19} />
                  <View style={styles.detailFactCopy}>
                    <Text style={styles.detailFactLabel}>Municipality</Text>
                    <Text style={styles.detailFactValue}>
                      {viewingFarm.municipality}, {viewingFarm.province}
                    </Text>
                  </View>
                </View>
                <View style={styles.detailFact}>
                  <FeatureIcon
                    icon={LandPlot}
                    tone="earth"
                    size={42}
                    iconSize={19}
                  />
                  <View style={styles.detailFactCopy}>
                    <Text style={styles.detailFactLabel}>Farm area</Text>
                    <Text style={styles.detailFactValue}>
                      {viewingFarm.area_hectares} ha
                    </Text>
                  </View>
                </View>
                <View style={styles.detailFact}>
                  <FarmCropVisual crop={viewingFarm.primary_crop} />
                  <View style={styles.detailFactCopy}>
                    <Text style={styles.detailFactLabel}>Primary crop</Text>
                    <Text style={styles.detailFactValue}>
                      {viewingFarm.primary_crop}
                    </Text>
                  </View>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Done viewing farm details"
                  onPress={() => setViewingFarm(null)}
                  style={styles.detailDoneButton}
                >
                  <Text style={styles.detailDoneText}>Done</Text>
                </Pressable>
              </ScrollView>
            </SafeAreaView>
          ) : null}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.forestDeep,
  },
  listRecord: { marginHorizontal: spacing.lg, marginBottom: 12 },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 100,
    backgroundColor: colors.background,
  },
  hero: {
    height: 204,
    overflow: 'hidden',
    backgroundColor: colors.forestDeep,
  },
  heroImage: {
    opacity: 1,
  },
  heroScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(8,31,21,0.64)',
  },
  heroContent: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  heroBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  heroMark: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: colors.sageBright,
  },
  heroEyebrow: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  heroHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  heroCopy: {
    flex: 1,
    minWidth: 0,
  },
  heroTitle: {
    color: colors.surface,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.7,
    lineHeight: 38,
  },
  heroCount: {
    marginTop: 3,
    color: 'rgba(255,255,255,0.78)',
    fontSize: typography.small,
    fontWeight: '600',
  },
  screenContent: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  addButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.sageBright,
    shadowColor: colors.forestDeep,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 7,
    elevation: 3,
  },
  cancelButton: {
    backgroundColor: colors.surface,
  },
  addButtonPressed: {
    backgroundColor: colors.sage,
  },
  addButtonText: {
    color: colors.forestDeep,
    fontSize: typography.small,
    fontWeight: '700',
  },
  cancelButtonText: {
    color: colors.forestDeep,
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
  farmCard: {
    padding: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(40,84,60,0.12)',
    borderRadius: radii.xl,
    backgroundColor: 'rgba(255,254,250,0.94)',
    shadowColor: colors.forestDeep,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 2,
  },
  farmCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  cropVisual: {
    width: 84,
    height: 84,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    borderRadius: 18,
  },
  cropVisualLabel: {
    maxWidth: 68,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.3,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  farmInfo: {
    flex: 1,
    minWidth: 0,
    paddingTop: 1,
  },
  farmName: {
    color: colors.forestDeep,
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 21,
  },
  farmMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 5,
  },
  metaDot: {
    width: 3,
    height: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.sageDark,
  },
  location: {
    flex: 1,
    minWidth: 0,
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  area: {
    flexShrink: 0,
    color: colors.earth,
    fontSize: 11,
    fontWeight: '700',
  },
  cropChipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  cropChip: {
    minHeight: 28,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: 'rgba(40,84,60,0.1)',
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
  },
  cropChipText: {
    flex: 1,
    flexShrink: 1,
    color: colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  overflowButton: {
    width: 40,
    height: 40,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: colors.surfaceMuted,
  },
  overflowButtonPressed: {
    backgroundColor: colors.sage,
  },
  openRecordsButton: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.primary,
  },
  openRecordsPressed: {
    backgroundColor: colors.primaryDark,
  },
  openRecordsText: {
    color: colors.surface,
    fontSize: typography.small,
    fontWeight: '700',
  },
  detailModal: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  detailBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(8,27,19,0.62)',
  },
  detailSheet: {
    maxHeight: '85%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  detailContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: colors.surface,
  },
  sheetHandle: {
    width: 38,
    height: 4,
    alignSelf: 'center',
    marginBottom: spacing.sm,
    borderRadius: radii.pill,
    backgroundColor: colors.border,
  },
  sheetEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetEyebrow: {
    color: colors.sageDark,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  detailCloseButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
  },
  detailName: {
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
    color: colors.forestDeep,
    fontSize: 24,
    fontWeight: '800',
    lineHeight: 30,
  },
  detailFact: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  detailFactCopy: {
    flex: 1,
    minWidth: 0,
  },
  detailFactLabel: {
    color: colors.textMuted,
    fontSize: typography.caption,
  },
  detailFactValue: {
    marginTop: 2,
    color: colors.text,
    fontSize: typography.small,
    fontWeight: '700',
  },
  detailDoneButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.forestDeep,
  },
  detailDoneText: {
    color: colors.surface,
    fontSize: typography.small,
    fontWeight: '700',
  },
  emptyState: {
    paddingTop: spacing.xs,
  },
});

export default FarmsScreen;
