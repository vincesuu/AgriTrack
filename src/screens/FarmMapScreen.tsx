import { useCallback, useMemo, useRef, useState } from 'react';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Crosshair,
  Layers,
  MapPin,
  Maximize,
  Search,
  Sprout,
  Tractor,
  X,
} from 'lucide-react-native';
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
              <Search color={colors.sageBright} size={17} />
            </View>
            <TextInput
              accessibilityLabel="Search farms by name, municipality, or crop"
              onChangeText={setSearch}
              placeholder="Search farm, town, or crop"
              placeholderTextColor="rgba(255,255,255,0.68)"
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
              >
                <X color="rgba(255,255,255,0.72)" size={18} />
              </Pressable>
            ) : null}
          </View>
          <View style={styles.mapMetaRow}>
            <View style={styles.approximateBadge}>
              <MapPin color={colors.sageBright} size={13} />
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

        <View pointerEvents="box-none" style={styles.mapControls}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Fit all visible farms"
            onPress={handleFitAll}
            style={styles.controlButton}
          >
            <Maximize color={colors.sageBright} size={20} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Center map on Bohol"
            onPress={handleRecenter}
            style={styles.controlButton}
          >
            <Crosshair color={colors.sageBright} size={20} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Map type: ${mapType}. Tap to switch`}
            onPress={cycleMapType}
            style={styles.mapTypeButton}
          >
            <Layers color={colors.sageBright} size={18} />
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
            <View style={styles.detailCard}>
              <View style={styles.detailHeader}>
                <View style={styles.detailIcon}>
                  <Tractor color={colors.sageBright} size={20} />
                </View>
                <View style={styles.detailTitleGroup}>
                  <Text style={styles.detailName} numberOfLines={1}>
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
                  <X color="rgba(255,255,255,0.78)" size={18} />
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
                    <Sprout color={colors.sageBright} size={15} />
                    <Text style={styles.statValue} numberOfLines={1}>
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
    backgroundColor: colors.forest,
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
    borderColor: 'rgba(255,255,255,0.18)',
    borderRadius: radii.pill,
    backgroundColor: 'rgba(16,41,31,0.94)',
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.09,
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
    paddingHorizontal: 2,
  },
  searchBar: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    borderRadius: 22,
    backgroundColor: 'rgba(16,41,31,0.94)',
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.11,
    shadowRadius: 9,
    elevation: 3,
  },
  searchIcon: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  searchInput: {
    flex: 1,
    minHeight: 44,
    color: colors.surface,
    fontSize: typography.small,
  },
  approximateBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    borderRadius: radii.pill,
    backgroundColor: 'rgba(16,41,31,0.9)',
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 5,
    elevation: 2,
  },
  approximateText: {
    color: colors.sageBright,
    fontSize: 10,
    fontWeight: '600',
  },
  mapControls: {
    position: 'absolute',
    zIndex: 4,
    elevation: 4,
    top: '43%',
    right: 12,
    gap: 9,
  },
  controlButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    borderRadius: 16,
    backgroundColor: 'rgba(16,41,31,0.94)',
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 7,
    elevation: 3,
  },
  mapTypeButton: {
    minWidth: 44,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    borderRadius: radii.md,
    backgroundColor: 'rgba(16,41,31,0.94)',
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 4,
  },
  mapTypeText: {
    color: colors.sageBright,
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
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    borderRadius: 28,
    backgroundColor: 'rgba(16,41,31,0.93)',
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.13,
    shadowRadius: 12,
    elevation: 6,
  },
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
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  detailTitleGroup: {
    flex: 1,
    minWidth: 0,
  },
  detailName: {
    color: colors.surface,
    fontSize: typography.body,
    fontWeight: '800',
  },
  detailLocation: {
    marginTop: 2,
    color: 'rgba(255,255,255,0.68)',
    fontSize: typography.caption,
  },
  detailReference: {
    marginTop: 2,
    color: colors.sageBright,
    fontSize: 10,
    fontWeight: '600',
  },
  closeButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  detailStats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.18)',
  },
  stat: {
    flex: 1,
    minWidth: 0,
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    height: 34,
    marginHorizontal: spacing.sm,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  statLabel: {
    color: 'rgba(255,255,255,0.58)',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  statValue: {
    marginTop: 3,
    color: colors.surface,
    fontSize: typography.body,
    fontWeight: '700',
  },
  cropValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  openRecordsButton: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
    borderRadius: 13,
    backgroundColor: colors.leaf,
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
    color: colors.surface,
    fontSize: typography.body,
    fontWeight: '800',
  },
  emptyDescription: {
    marginTop: spacing.xs,
    color: 'rgba(255,255,255,0.7)',
    fontSize: typography.small,
    lineHeight: 20,
  },
});

export default FarmMapScreen;
