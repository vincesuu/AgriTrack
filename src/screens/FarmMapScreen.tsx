import { useCallback, useMemo, useRef, useState } from 'react';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Crosshair from 'lucide-react-native/icons/crosshair';
import Layers from 'lucide-react-native/icons/layers';
import MapPin from 'lucide-react-native/icons/map-pin';
import Maximize from 'lucide-react-native/icons/maximize';
import Search from 'lucide-react-native/icons/search';
import Sprout from 'lucide-react-native/icons/sprout';
import Tractor from 'lucide-react-native/icons/tractor';
import X from 'lucide-react-native/icons/x';
import MapView, {
  Callout,
  Marker,
  PROVIDER_GOOGLE,
  type MapType,
  type Region,
} from 'react-native-maps';
import { colors, radii, spacing, typography } from '../constants/theme';
import { syncPendingOperations } from '../services/offlineSyncService';
import { getFarms } from '../services/farmService';
import type { FarmWithSyncStatus } from '../services/offlineQueueService';
import type {
  RootTabParamList,
  MoreNavigatorParamList,
} from '../navigation/types';
import {
  BOHOL_MAP_CENTER,
  filterFarmMapFarms,
  getFarmMapMarkers,
} from '../utils/farmMap';

type MapNavigation = BottomTabNavigationProp<MoreNavigatorParamList, 'FarmMap'>;

const BOHOL_MAP_REGION: Region = {
  ...BOHOL_MAP_CENTER,
  latitudeDelta: 1.15,
  longitudeDelta: 1.45,
};
const MAP_TYPES: MapType[] = ['standard', 'satellite', 'hybrid'];

function FarmMapScreen() {
  const { height, fontScale } = useWindowDimensions();
  const compactMap = height < 700 || fontScale > 1.2;
  const navigation = useNavigation<MapNavigation>();
  const [farms, setFarms] = useState<FarmWithSyncStatus[]>([]);
  const [selectedFarmId, setSelectedFarmId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [mapType, setMapType] = useState<MapType>('standard');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [showingSavedData, setShowingSavedData] = useState(false);
  const hasLoadedRef = useRef(false);
  const loadAttemptRef = useRef(0);
  const mapRef = useRef<MapView | null>(null);

  const loadFarms = useCallback(async (isActive: () => boolean) => {
    const attempt = ++loadAttemptRef.current;
    const isCurrent = () => isActive() && attempt === loadAttemptRef.current;
    setIsLoading(!hasLoadedRef.current);
    setLoadError(null);
    setSyncNotice(null);

    const beforeNetwork = syncPendingOperations().catch(() => {
      if (isCurrent()) {
        setSyncNotice(
          'Saved changes will sync when a connection is available.',
        );
      }
    });

    try {
      const result = await getFarms({
        beforeNetwork,
        onCachedData: cached => {
          if (isCurrent()) {
            hasLoadedRef.current = true;
            setFarms(cached.data);
            setShowingSavedData(true);
            setIsLoading(false);
          }
        },
      });
      if (isCurrent()) {
        hasLoadedRef.current = true;
        setFarms(result.data);
        setShowingSavedData(result.source === 'cache');
      }
    } catch (error) {
      if (isCurrent()) {
        if (hasLoadedRef.current) {
          setShowingSavedData(true);
          setSyncNotice('Could not refresh farms. Showing saved farm data.');
        } else {
          setLoadError(
            error instanceof Error
              ? error.message
              : 'Could not load farms. Check your connection and try again.',
          );
        }
      }
    } finally {
      if (isCurrent()) {
        setIsLoading(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      loadFarms(() => isActive);
      return () => {
        isActive = false;
        loadAttemptRef.current += 1;
      };
    }, [loadFarms]),
  );

  const visibleFarms = useMemo(
    () => filterFarmMapFarms(farms, search),
    [farms, search],
  );
  const markers = useMemo(
    () => getFarmMapMarkers(visibleFarms),
    [visibleFarms],
  );
  const selectedFarm =
    visibleFarms.find(farm => farm.id === selectedFarmId) ?? null;

  const handleFitAll = () => {
    if (markers.length === 1) {
      mapRef.current?.animateToRegion(
        {
          ...markers[0].coordinate,
          latitudeDelta: 0.12,
          longitudeDelta: 0.16,
        },
        350,
      );
      return;
    }
    if (markers.length > 1) {
      mapRef.current?.fitToCoordinates(
        markers.map(marker => marker.coordinate),
        {
          edgePadding: { top: 180, right: 76, bottom: 250, left: 32 },
          animated: true,
        },
      );
    }
  };

  const handleRecenter = () => {
    mapRef.current?.animateToRegion(BOHOL_MAP_REGION, 350);
    setSelectedFarmId(null);
  };

  const cycleMapType = () => {
    setMapType(current => {
      const currentIndex = MAP_TYPES.indexOf(current);
      return MAP_TYPES[(currentIndex + 1) % MAP_TYPES.length];
    });
  };

  const openFarmRecords = () => {
    navigation
      .getParent<BottomTabNavigationProp<RootTabParamList>>()
      ?.navigate('Farms');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
      <View style={styles.map}>
        <MapView
          ref={mapRef}
          accessibilityLabel="Interactive Bohol farm map"
          initialRegion={BOHOL_MAP_REGION}
          mapType={mapType}
          mapPadding={{
            top: 132,
            right: 68,
            bottom: selectedFarm ? 220 : 144,
            left: 12,
          }}
          provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
          rotateEnabled
          scrollEnabled
          showsCompass={false}
          showsPointsOfInterests={false}
          showsBuildings={false}
          style={StyleSheet.absoluteFill}
          toolbarEnabled={false}
          zoomEnabled
        >
          {markers.map(marker => {
            const selected = marker.farm.id === selectedFarmId;
            return (
              <Marker
                key={marker.farm.id}
                accessibilityLabel={`${marker.farm.farm_name}, ${marker.farm.municipality}`}
                coordinate={marker.coordinate}
                anchor={{ x: 0.5, y: 0.5 }}
                description={`${
                  marker.municipalityCount > 1
                    ? `${marker.municipalityCount} farms near `
                    : ''
                }${
                  marker.farm.municipality
                }, Bohol · Municipality reference point`}
                identifier={marker.farm.id}
                title={marker.farm.farm_name}
                tracksViewChanges={false}
                onPress={() => setSelectedFarmId(marker.farm.id)}
              >
                <View
                  style={[
                    styles.markerHalo,
                    selected && styles.markerHaloSelected,
                  ]}
                >
                  <View
                    style={[
                      styles.markerCore,
                      selected && styles.markerCoreSelected,
                    ]}
                  >
                    <MapPin
                      color={colors.surface}
                      size={selected ? 19 : 16}
                      strokeWidth={2.2}
                    />
                  </View>
                </View>
                <Callout tooltip>
                  <View style={styles.markerCallout}>
                    <Text style={styles.calloutTitle} numberOfLines={1}>
                      {marker.farm.farm_name}
                    </Text>
                    <Text style={styles.calloutSubtitle}>
                      {marker.farm.municipality}, Bohol · Municipality reference
                      point
                    </Text>
                    {marker.municipalityCount > 1 ? (
                      <Text style={styles.calloutCount}>
                        {marker.municipalityCount} farms in this municipality
                      </Text>
                    ) : null}
                  </View>
                </Callout>
              </Marker>
            );
          })}
        </MapView>

        <View pointerEvents="box-none" style={styles.topOverlay}>
          <View style={styles.searchBar}>
            <View style={styles.searchIcon}>
              <Search color={colors.primary} size={17} />
            </View>
            <TextInput
              accessibilityLabel="Search farms by name, municipality, or crop"
              onChangeText={setSearch}
              placeholder="Search farm, town, or crop"
              placeholderTextColor={colors.textMuted}
              returnKeyType="search"
              style={styles.searchInput}
              value={search}
            />
            {search.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear farm map search"
                hitSlop={8}
                onPress={() => setSearch('')}
                style={styles.clearSearch}
              >
                <X color={colors.textMuted} size={18} />
              </Pressable>
            ) : null}
          </View>
          <View style={styles.mapMetaRow}>
            <View style={styles.approximateBadge}>
              <MapPin color={colors.primary} size={13} />
              <Text style={styles.approximateText}>
                Municipality reference point
              </Text>
            </View>
            <View style={styles.farmCount}>
              <Tractor color={colors.sageBright} size={14} />
              <Text style={styles.farmCountText}>
                {visibleFarms.length}{' '}
                {visibleFarms.length === 1 ? 'farm' : 'farms'}
              </Text>
            </View>
          </View>
        </View>

        <View
          pointerEvents="box-none"
          style={[styles.mapControls, compactMap && styles.compactMapControls]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Fit all visible farms"
            onPress={handleFitAll}
            style={styles.controlButton}
          >
            <Maximize color={colors.primary} size={20} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Center map on Bohol"
            onPress={handleRecenter}
            style={styles.controlButton}
          >
            <Crosshair color={colors.primary} size={20} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Map type: ${mapType}. Tap to switch`}
            onPress={cycleMapType}
            style={styles.mapTypeButton}
          >
            <Layers color={colors.primary} size={18} />
            <Text style={styles.mapTypeText}>
              {mapType === 'standard'
                ? 'Map'
                : mapType === 'satellite'
                ? 'Sat'
                : 'Hybrid'}
            </Text>
          </Pressable>
        </View>

        <View pointerEvents="box-none" style={styles.bottomOverlay}>
          {syncNotice ? (
            <View style={styles.notice}>
              <Text style={styles.noticeText}>{syncNotice}</Text>
            </View>
          ) : showingSavedData ? (
            <View style={styles.notice}>
              <Text style={styles.noticeText}>Showing saved farm data</Text>
            </View>
          ) : null}
          {isLoading ? (
            <View style={styles.statusCard}>
              <ActivityIndicator color={colors.primary} />
              <Text style={styles.statusTitle}>Loading farm locations</Text>
            </View>
          ) : loadError ? (
            <View style={styles.statusCard}>
              <Text accessibilityRole="alert" style={styles.statusTitle}>
                {loadError}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => loadFarms(() => true)}
                style={styles.retryButton}
              >
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
            </View>
          ) : selectedFarm ? (
            <ScrollView
              style={[
                styles.detailViewport,
                { maxHeight: height * (compactMap ? 0.22 : 0.5) },
              ]}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={compactMap}
              persistentScrollbar={compactMap}
            >
              <View style={styles.detailCard}>
                <View style={styles.detailHeader}>
                  <View style={styles.detailIcon}>
                    <Tractor color={colors.primary} size={20} />
                  </View>
                  <View style={styles.detailTitleGroup}>
                    <Text style={styles.detailName}>
                      {selectedFarm.farm_name}
                    </Text>
                    <Text style={styles.detailLocation}>
                      {selectedFarm.municipality}, Bohol
                    </Text>
                    <Text style={styles.detailReference}>
                      Municipality reference point
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Close farm details"
                    hitSlop={8}
                    onPress={() => setSelectedFarmId(null)}
                    style={styles.closeButton}
                  >
                    <X color={colors.textMuted} size={18} />
                  </Pressable>
                </View>
                <View style={styles.detailStats}>
                  <View style={styles.stat}>
                    <Text style={styles.statLabel}>FARM AREA</Text>
                    <Text style={styles.statValue}>
                      {selectedFarm.area_hectares} ha
                    </Text>
                  </View>
                  <View style={styles.statDivider} />
                  <View style={styles.stat}>
                    <Text style={styles.statLabel}>PRIMARY CROP</Text>
                    <View style={styles.cropValueRow}>
                      <Sprout color={colors.sageDark} size={15} />
                      <Text style={[styles.statValue, styles.cropValue]}>
                        {selectedFarm.primary_crop}
                      </Text>
                    </View>
                  </View>
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={openFarmRecords}
                  style={styles.openRecordsButton}
                >
                  <Text style={styles.openRecordsText}>Open farm records</Text>
                </Pressable>
              </View>
            </ScrollView>
          ) : (
            <View style={styles.detailCard}>
              <Text style={styles.emptyTitle}>
                {visibleFarms.length === 0
                  ? search
                    ? 'No matching farms'
                    : 'No farms to map yet'
                  : 'Explore your farms'}
              </Text>
              <Text style={styles.emptyDescription}>
                {visibleFarms.length === 0
                  ? search
                    ? 'Try another farm name, municipality, or crop.'
                    : 'Add a farm to see its municipality reference point on the map.'
                  : 'Select a marker to see farm details. Drag to explore Bohol.'}
              </Text>
              {visibleFarms.length === 0 && !isLoading && !loadError ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={openFarmRecords}
                  style={styles.openRecordsButton}
                >
                  <Text style={styles.openRecordsText}>Open farm records</Text>
                </Pressable>
              ) : null}
            </View>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  map: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#E8ECE5',
  },
  topOverlay: {
    position: 'absolute',
    zIndex: 3,
    elevation: 3,
    top: spacing.md,
    left: spacing.md,
    right: spacing.md,
    gap: spacing.xs,
  },
  farmCount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  farmCountText: {
    color: colors.surface,
    fontSize: 11,
    fontWeight: '700',
  },
  mapMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: 2,
  },
  searchBar: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    backgroundColor: colors.surface,
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 9,
    elevation: 3,
  },
  searchIcon: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
  },
  searchInput: {
    flex: 1,
    minHeight: 44,
    color: colors.text,
    fontSize: typography.small,
  },
  approximateBadge: {
    flexShrink: 1,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 2,
  },
  approximateText: {
    flexShrink: 1,
    color: colors.primary,
    fontSize: 10,
    fontWeight: '600',
  },
  mapControls: {
    position: 'absolute',
    zIndex: 4,
    elevation: 4,
    top: '43%',
    right: 12,
    gap: 4,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 22,
    backgroundColor: colors.surface,
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  compactMapControls: { flexDirection: 'row', top: '40%' },
  controlButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  mapTypeButton: {
    minWidth: 44,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 5,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
  },
  mapTypeText: {
    color: colors.primary,
    fontSize: 9,
    fontWeight: '700',
  },
  markerCallout: {
    minWidth: 170,
    maxWidth: 240,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
    borderRadius: 16,
    backgroundColor: 'rgba(255,252,247,0.9)',
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  calloutTitle: {
    color: colors.text,
    fontSize: typography.small,
    fontWeight: '700',
  },
  calloutSubtitle: {
    marginTop: 2,
    color: colors.textMuted,
    fontSize: 11,
  },
  calloutCount: {
    marginTop: 4,
    color: colors.primary,
    fontSize: 10,
    fontWeight: '700',
  },
  markerHalo: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: 'rgba(40,84,60,0.12)',
  },
  markerHaloSelected: {
    width: 52,
    height: 52,
    backgroundColor: 'rgba(40,84,60,0.22)',
  },
  markerCore: {
    width: 29,
    height: 29,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.surface,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
    shadowColor: colors.forestDeep,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  markerCoreSelected: {
    width: 35,
    height: 35,
    backgroundColor: colors.leaf,
    shadowOpacity: 0.42,
    shadowRadius: 7,
    elevation: 7,
  },
  bottomOverlay: {
    position: 'absolute',
    zIndex: 5,
    elevation: 5,
    left: 14,
    right: 14,
    bottom: 20,
    gap: 7,
  },
  notice: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.8)',
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,252,247,0.86)',
  },
  noticeText: {
    color: colors.sageDark,
    fontSize: typography.caption,
    fontWeight: '600',
  },
  detailCard: {
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 24,
    backgroundColor: colors.surface,
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  detailViewport: { borderRadius: 24, overflow: 'hidden' },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  detailIcon: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    backgroundColor: colors.primarySoft,
  },
  detailTitleGroup: {
    flex: 1,
    minWidth: 0,
  },
  detailName: {
    color: colors.forestDeep,
    fontSize: typography.body,
    fontWeight: '800',
  },
  detailLocation: {
    marginTop: 2,
    color: colors.textMuted,
    fontSize: typography.caption,
  },
  detailReference: {
    marginTop: 2,
    color: colors.sageDark,
    fontSize: 10,
    fontWeight: '600',
  },
  closeButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
  },
  detailStats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: 16,
    backgroundColor: colors.surfaceMuted,
  },
  stat: {
    flex: 1,
    minWidth: 0,
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    height: 34,
    marginHorizontal: spacing.sm,
    backgroundColor: colors.border,
  },
  statLabel: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  statValue: {
    marginTop: 3,
    color: colors.forest,
    fontSize: typography.body,
    fontWeight: '700',
  },
  cropValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cropValue: { flexShrink: 1 },
  clearSearch: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  openRecordsButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
  },
  openRecordsText: {
    color: '#FFFFFF',
    fontSize: typography.small,
    fontWeight: '700',
  },
  statusCard: {
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: radii.xl,
    backgroundColor: 'rgba(255,252,247,0.92)',
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 8,
  },
  statusTitle: {
    color: colors.text,
    fontSize: typography.small,
    fontWeight: '700',
    textAlign: 'center',
  },
  retryButton: {
    minWidth: 140,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: colors.primary,
  },
  retryText: {
    color: colors.surface,
    fontSize: typography.small,
    fontWeight: '700',
  },
  emptyTitle: {
    color: colors.forestDeep,
    fontSize: typography.body,
    fontWeight: '800',
  },
  emptyDescription: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.small,
    lineHeight: 20,
  },
});

export default FarmMapScreen;
