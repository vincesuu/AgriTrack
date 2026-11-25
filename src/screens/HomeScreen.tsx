import WeatherAttribution from '../components/WeatherAttribution';
import PhotoBackground from '../components/PhotoBackground';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import ArrowRight from 'lucide-react-native/icons/arrow-right';
import Bug from 'lucide-react-native/icons/bug';
import ClipboardList from 'lucide-react-native/icons/clipboard-list';
import Cloud from 'lucide-react-native/icons/cloud';
import CloudOff from 'lucide-react-native/icons/cloud-off';
import CloudDrizzle from 'lucide-react-native/icons/cloud-drizzle';
import CloudLightning from 'lucide-react-native/icons/cloud-lightning';
import CloudRain from 'lucide-react-native/icons/cloud-rain';
import CloudUpload from 'lucide-react-native/icons/cloud-upload';
import Droplets from 'lucide-react-native/icons/droplets';
import Leaf from 'lucide-react-native/icons/leaf';
import Wind from 'lucide-react-native/icons/wind';
import CloudSun from 'lucide-react-native/icons/cloud-sun';
import MapIcon from 'lucide-react-native/icons/map';
import MapPin from 'lucide-react-native/icons/map-pin';
import RefreshCw from 'lucide-react-native/icons/refresh-cw';
import Shovel from 'lucide-react-native/icons/shovel';
import Sprout from 'lucide-react-native/icons/sprout';
import Sun from 'lucide-react-native/icons/sun';
import Tractor from 'lucide-react-native/icons/tractor';
import Wheat from 'lucide-react-native/icons/wheat';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import QuickActionButton from '../components/QuickActionButton';
import FeatureIcon from '../components/FeatureIcon';
import { colors, radii, spacing } from '../constants/theme';
import { getBoholCoordinates } from '../constants/boholCoordinates';
import type { LucideIcon } from 'lucide-react-native';
import { getActivities } from '../services/activityService';
import { getCrops } from '../services/cropService';
import { getCropProblems } from '../services/cropProblemService';
import { getFarms } from '../services/farmService';
import { getFarmWeather, type FarmWeather } from '../services/weatherService';
import type { RootTabParamList } from '../navigation/types';
import type { Activity } from '../types/activity';
import type { Crop } from '../types/crop';
import type { CropProblem } from '../types/cropProblem';
import type { FarmRecord } from '../types/farm';
import { getWeatherConditionLabel } from '../utils/weather';

type HomeNavigation = BottomTabNavigationProp<RootTabParamList, 'Home'>;

type DashboardData = {
  farms: FarmRecord[];
  crops: Crop[];
  activities: Activity[];
  cropProblems: CropProblem[];
};

function formatDate(date: string): string {
  const [year, month, day] = date.split('-');
  const monthNames = [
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
  ];

  return `${day} ${monthNames[Number(month) - 1]} ${year}`;
}

function getActivityPresentation(type: Activity['activity_type']): {
  icon: LucideIcon;
  tone: 'green' | 'earth' | 'amber';
} {
  switch (type) {
    case 'Land Preparation':
      return { icon: Shovel, tone: 'earth' };
    case 'Planting':
      return { icon: Sprout, tone: 'green' };
    case 'Watering':
      return { icon: Droplets, tone: 'green' };
    case 'Fertilizing':
      return { icon: Sprout, tone: 'green' };
    case 'Weeding':
      return { icon: Leaf, tone: 'green' };
    case 'Pest Control':
      return { icon: Bug, tone: 'amber' };
    case 'Harvesting':
      return { icon: Wheat, tone: 'earth' };
    case 'Other':
      return { icon: ClipboardList, tone: 'green' };
  }
}

type SyncCount = {
  pendingOperations: number;
  failedOperations: number;
};

type HomeSyncSummary = Record<
  'farms' | 'crops' | 'activities' | 'cropProblems',
  SyncCount
>;

const EMPTY_SYNC_COUNT: SyncCount = {
  pendingOperations: 0,
  failedOperations: 0,
};

function HomeScreen() {
  const navigation = useNavigation<HomeNavigation>();
  const [dashboard, setDashboard] = useState<DashboardData>({
    farms: [],
    crops: [],
    activities: [],
    cropProblems: [],
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshingDashboard, setIsRefreshingDashboard] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showingSavedData, setShowingSavedData] = useState(false);
  const [partialDataWarning, setPartialDataWarning] = useState(false);
  const [syncSummary, setSyncSummary] = useState<HomeSyncSummary>({
    farms: EMPTY_SYNC_COUNT,
    crops: EMPTY_SYNC_COUNT,
    activities: EMPTY_SYNC_COUNT,
    cropProblems: EMPTY_SYNC_COUNT,
  });
  const [loadedResources, setLoadedResources] = useState({
    farms: false,
    crops: false,
    activities: false,
    cropProblems: false,
  });
  const hasLoadedRef = useRef(false);
  const loadAttemptRef = useRef(0);

  const loadDashboard = useCallback(async (isScreenActive: () => boolean) => {
    const attempt = ++loadAttemptRef.current;
    const isActive = () =>
      isScreenActive() && attempt === loadAttemptRef.current;
    setIsLoading(!hasLoadedRef.current);
    setIsRefreshingDashboard(true);
    setLoadError(null);
    setShowingSavedData(false);
    setPartialDataWarning(false);
    let hasCachedData = false;
    let hasUsableData = false;

    try {
      const [farmsResult, cropsResult, activitiesResult, problemsResult] =
        await Promise.allSettled([
          getFarms({
            onCachedData: cached => {
              hasCachedData = true;
              hasUsableData = true;
              if (isActive()) {
                hasLoadedRef.current = true;
                setLoadedResources(current => ({ ...current, farms: true }));
                setDashboard(current => ({ ...current, farms: cached.data }));
                setSyncSummary(current => ({
                  ...current,
                  farms: {
                    pendingOperations: cached.pendingOperations,
                    failedOperations: cached.failedOperations,
                  },
                }));
                setShowingSavedData(true);
                setPartialDataWarning(true);
                setIsLoading(false);
              }
            },
          }).then(result => {
            hasCachedData = hasCachedData || result.source === 'cache';
            hasUsableData = true;
            if (isActive()) {
              hasLoadedRef.current = true;
              setLoadedResources(current => ({ ...current, farms: true }));
              setDashboard(current => ({ ...current, farms: result.data }));
              setSyncSummary(current => ({
                ...current,
                farms: {
                  pendingOperations: result.pendingOperations,
                  failedOperations: result.failedOperations,
                },
              }));
              setShowingSavedData(
                current => current || result.source === 'cache',
              );
              setPartialDataWarning(true);
              setIsLoading(false);
            }
            return result;
          }),
          getCrops({
            onCachedData: cached => {
              hasCachedData = true;
              hasUsableData = true;
              if (isActive()) {
                hasLoadedRef.current = true;
                setLoadedResources(current => ({ ...current, crops: true }));
                setDashboard(current => ({ ...current, crops: cached.data }));
                setSyncSummary(current => ({
                  ...current,
                  crops: {
                    pendingOperations: cached.pendingOperations,
                    failedOperations: cached.failedOperations,
                  },
                }));
                setShowingSavedData(true);
                setPartialDataWarning(true);
                setIsLoading(false);
              }
            },
          }).then(result => {
            hasCachedData = hasCachedData || result.source === 'cache';
            hasUsableData = true;
            if (isActive()) {
              hasLoadedRef.current = true;
              setLoadedResources(current => ({ ...current, crops: true }));
              setDashboard(current => ({ ...current, crops: result.data }));
              setSyncSummary(current => ({
                ...current,
                crops: {
                  pendingOperations: result.pendingOperations,
                  failedOperations: result.failedOperations,
                },
              }));
              setShowingSavedData(
                current => current || result.source === 'cache',
              );
              setPartialDataWarning(true);
              setIsLoading(false);
            }
            return result;
          }),
          getActivities({
            onCachedData: cached => {
              hasCachedData = true;
              hasUsableData = true;
              if (isActive()) {
                hasLoadedRef.current = true;
                setLoadedResources(current => ({
                  ...current,
                  activities: true,
                }));
                setDashboard(current => ({
                  ...current,
                  activities: cached.data,
                }));
                setSyncSummary(current => ({
                  ...current,
                  activities: {
                    pendingOperations: cached.pendingOperations,
                    failedOperations: cached.failedOperations,
                  },
                }));
                setShowingSavedData(true);
                setPartialDataWarning(true);
                setIsLoading(false);
              }
            },
          }).then(result => {
            hasCachedData = hasCachedData || result.source === 'cache';
            hasUsableData = true;
            if (isActive()) {
              hasLoadedRef.current = true;
              setLoadedResources(current => ({ ...current, activities: true }));
              setDashboard(current => ({
                ...current,
                activities: result.data,
              }));
              setSyncSummary(current => ({
                ...current,
                activities: {
                  pendingOperations: result.pendingOperations,
                  failedOperations: result.failedOperations,
                },
              }));
              setShowingSavedData(
                current => current || result.source === 'cache',
              );
              setPartialDataWarning(true);
              setIsLoading(false);
            }
            return result;
          }),
          getCropProblems({
            onCachedData: cached => {
              hasCachedData = true;
              hasUsableData = true;
              if (isActive()) {
                hasLoadedRef.current = true;
                setLoadedResources(current => ({
                  ...current,
                  cropProblems: true,
                }));
                setDashboard(current => ({
                  ...current,
                  cropProblems: cached.data,
                }));
                setSyncSummary(current => ({
                  ...current,
                  cropProblems: {
                    pendingOperations: cached.pendingOperations,
                    failedOperations: cached.failedOperations,
                  },
                }));
                setShowingSavedData(true);
                setPartialDataWarning(true);
                setIsLoading(false);
              }
            },
          }).then(result => {
            hasCachedData = hasCachedData || result.source === 'cache';
            hasUsableData = true;
            if (isActive()) {
              hasLoadedRef.current = true;
              setLoadedResources(current => ({
                ...current,
                cropProblems: true,
              }));
              setDashboard(current => ({
                ...current,
                cropProblems: result.data,
              }));
              setSyncSummary(current => ({
                ...current,
                cropProblems: {
                  pendingOperations: result.pendingOperations,
                  failedOperations: result.failedOperations,
                },
              }));
              setShowingSavedData(
                current => current || result.source === 'cache',
              );
              setPartialDataWarning(true);
              setIsLoading(false);
            }
            return result;
          }),
        ]);
      if (farmsResult.status === 'rejected') {
        throw farmsResult.reason;
      }

      const farms = farmsResult.value;
      const crops =
        cropsResult.status === 'fulfilled' ? cropsResult.value : null;
      const activities =
        activitiesResult.status === 'fulfilled' ? activitiesResult.value : null;
      const cropProblems =
        problemsResult.status === 'fulfilled' ? problemsResult.value : null;

      if (isActive()) {
        hasLoadedRef.current = true;
        setDashboard(current => ({
          farms: farms.data,
          crops: crops?.data ?? current.crops,
          activities: activities?.data ?? current.activities,
          cropProblems: cropProblems?.data ?? current.cropProblems,
        }));
        setSyncSummary(current => ({
          farms: {
            pendingOperations: farms.pendingOperations,
            failedOperations: farms.failedOperations,
          },
          crops: crops
            ? {
                pendingOperations: crops.pendingOperations,
                failedOperations: crops.failedOperations,
              }
            : current.crops,
          activities: activities
            ? {
                pendingOperations: activities.pendingOperations,
                failedOperations: activities.failedOperations,
              }
            : current.activities,
          cropProblems: cropProblems
            ? {
                pendingOperations: cropProblems.pendingOperations,
                failedOperations: cropProblems.failedOperations,
              }
            : current.cropProblems,
        }));
        setShowingSavedData(
          farms.source === 'cache' ||
            crops?.source === 'cache' ||
            activities?.source === 'cache' ||
            cropProblems?.source === 'cache',
        );
        setPartialDataWarning(!crops || !activities || !cropProblems);
      }
    } catch {
      if (isActive()) {
        if (hasCachedData || hasUsableData || hasLoadedRef.current) {
          setPartialDataWarning(true);
        } else {
          setLoadError(
            'Could not load your farm overview. Check your connection and try again.',
          );
        }
      }
    } finally {
      if (isActive()) {
        setIsLoading(false);
        setIsRefreshingDashboard(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      loadDashboard(() => isActive);

      return () => {
        isActive = false;
        loadAttemptRef.current += 1;
      };
    }, [loadDashboard]),
  );

  const farmNames = useMemo(
    () => new Map(dashboard.farms.map(farm => [farm.id, farm.farm_name])),
    [dashboard.farms],
  );
  const cropNames = useMemo(
    () => new Map(dashboard.crops.map(crop => [crop.id, crop.crop_name])),
    [dashboard.crops],
  );
  const pendingSyncCount = Object.values(syncSummary).reduce(
    (total, summary) => total + summary.pendingOperations,
    0,
  );
  const failedSyncCount = Object.values(syncSummary).reduce(
    (total, summary) => total + summary.failedOperations,
    0,
  );
  const syncStatus = failedSyncCount
    ? 'Some updates need a retry'
    : pendingSyncCount
    ? 'Waiting to sync'
    : showingSavedData
    ? 'Saved on this device'
    : loadError
    ? 'Refresh unavailable'
    : isLoading
    ? 'Updating your records'
    : partialDataWarning
    ? 'Some records need a refresh'
    : 'Records up to date';
  const locationLabel = dashboard.farms[0]
    ? `${dashboard.farms[0].municipality}, Bohol`
    : 'Your farms in Bohol';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <PhotoBackground
        source={require('../assets/auth/auth-entry-bohol-rice-fields.jpg')}
        resizeMode="cover"
        style={styles.background}
      >
        <View pointerEvents="none" style={styles.backgroundShade} />
        <View pointerEvents="none" style={styles.bottomGlow} />
        <ScrollView
          className="flex-1"
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.brandRow}>
            <View style={styles.brand}>
              <View style={styles.logoMark}>
                <Sprout color={colors.forestDeep} size={21} strokeWidth={2.2} />
              </View>
              <View style={styles.brandCopy}>
                <Text numberOfLines={1} style={styles.brandName}>
                  AgriTrack
                </Text>
                <Text numberOfLines={1} style={styles.brandCaption}>
                  BOHOL FARM JOURNAL
                </Text>
              </View>
            </View>
            <View
              accessibilityRole="text"
              accessibilityLabel={syncStatus}
              style={[
                styles.syncPill,
                failedSyncCount > 0 && styles.syncPillWarning,
              ]}
            >
              {failedSyncCount > 0 ? (
                <CloudOff color="#F1C98B" size={14} />
              ) : pendingSyncCount > 0 ? (
                <CloudUpload color="#D8E9BB" size={14} />
              ) : (
                <Cloud color="#D8E9BB" size={14} />
              )}
              <Text
                numberOfLines={1}
                style={[
                  styles.syncPillText,
                  failedSyncCount > 0 && styles.syncPillWarningText,
                ]}
              >
                {syncStatus}
              </Text>
            </View>
          </View>

          <View style={styles.greetingBlock}>
            <Text style={styles.greeting}>Maayong adlaw</Text>
            <View style={styles.locationLine}>
              <MapPin color="#D7E9B9" size={15} strokeWidth={2.2} />
              <Text numberOfLines={1} style={styles.locationText}>
                {locationLabel}
              </Text>
            </View>
          </View>

          <HomeWeatherSummary
            farm={dashboard.farms[0] ?? null}
            isFarmLoading={!loadedResources.farms && isRefreshingDashboard}
            hasFarmData={loadedResources.farms}
            onOpen={() => navigation.navigate('More', { screen: 'Weather' })}
          />

          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionEyebrow}>YOUR RECORDS</Text>
              <Text style={styles.sectionTitle}>Farm overview</Text>
            </View>
            <View style={styles.boholChip}>
              <Text style={styles.boholChipText}>BOHOL</Text>
            </View>
          </View>
          <View
            testID="home-overview"
            className="rounded-[25px] border border-white/20 bg-forest-deep/80 p-3.5"
            style={styles.overviewGrid}
          >
            <SummaryValue
              label="Farms"
              value={loadedResources.farms ? dashboard.farms.length : '—'}
              icon={Tractor}
            />
            <SummaryValue
              label="Crops"
              value={loadedResources.crops ? dashboard.crops.length : '—'}
              icon={Sprout}
            />
            <SummaryValue
              label="Activities"
              value={
                loadedResources.activities ? dashboard.activities.length : '—'
              }
              icon={ClipboardList}
            />
            <SummaryValue
              label="Crop problems"
              value={
                loadedResources.cropProblems
                  ? dashboard.cropProblems.length
                  : '—'
              }
              icon={Bug}
              alert={dashboard.cropProblems.some(
                problem => problem.status !== 'Resolved',
              )}
            />
          </View>

          {partialDataWarning ? (
            <View style={styles.partialNotice}>
              <Cloud color="#E6D1A8" size={14} />
              <Text style={styles.partialNoticeText}>
                Some records may need a refresh.
              </Text>
            </View>
          ) : null}
          {loadError ? (
            <View style={styles.errorPanel}>
              <Text accessibilityRole="alert" style={styles.errorText}>
                {loadError}
              </Text>
              <Pressable
                cssInterop={false}
                accessibilityRole="button"
                onPress={() => loadDashboard(() => true)}
                style={({ pressed }) => [
                  styles.retryButton,
                  pressed && styles.retryPressed,
                ]}
              >
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
            </View>
          ) : null}

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionEyebrow}>FIELD NOTES</Text>
                <Text style={styles.sectionTitle}>Recent activities</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="View all activities"
                onPress={() => navigation.navigate('Activities')}
                style={styles.sectionAction}
              >
                <ArrowRight color="#D8E9BB" size={18} />
              </Pressable>
            </View>
            {dashboard.activities.length === 0 ? (
              <View style={styles.emptyActivity}>
                <Text style={styles.emptyActivityText}>
                  {!loadedResources.activities
                    ? isRefreshingDashboard
                      ? 'Finding your latest field notes…'
                      : 'Activity records are unavailable. Reopen Home to retry.'
                    : 'No activities recorded yet.'}
                </Text>
              </View>
            ) : (
              <ScrollView
                horizontal
                testID="home-activity-rail"
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.activityScroller}
              >
                {dashboard.activities.slice(0, 6).map(activity => {
                  const cropName = activity.crop_id
                    ? cropNames.get(activity.crop_id)
                    : null;
                  const presentation = getActivityPresentation(
                    activity.activity_type,
                  );
                  const activityDetails = [
                    farmNames.get(activity.farm_id) ??
                      'Farm no longer available',
                    cropName ??
                      (activity.crop_id
                        ? 'Crop no longer available'
                        : 'General farm activity'),
                  ];
                  const ActivityIcon = presentation.icon;

                  return (
                    <View
                      key={activity.id}
                      accessible
                      accessibilityLabel={`${
                        activity.activity_type
                      }, ${formatDate(
                        activity.activity_date,
                      )}, ${activityDetails.join(', ')}`}
                      style={[
                        styles.activityCard,
                        presentation.tone === 'amber' && styles.activityAmber,
                        presentation.tone === 'earth' && styles.activityEarth,
                      ]}
                    >
                      <View style={styles.activityCardTop}>
                        <FeatureIcon
                          icon={ActivityIcon}
                          size={38}
                          iconSize={18}
                          tone={
                            presentation.tone === 'amber'
                              ? 'amber'
                              : presentation.tone === 'earth'
                              ? 'earth'
                              : 'green'
                          }
                        />
                        <Text style={styles.activityDate}>
                          {formatDate(activity.activity_date)}
                        </Text>
                      </View>
                      <Text numberOfLines={1} style={styles.activityType}>
                        {activity.activity_type}
                      </Text>
                      <Text numberOfLines={1} style={styles.activityContext}>
                        {activityDetails.join(' · ')}
                      </Text>
                      {activity.notes ? (
                        <Text numberOfLines={1} style={styles.activityNote}>
                          {activity.notes}
                        </Text>
                      ) : null}
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionEyebrow}>SHORTCUTS</Text>
                <Text style={styles.sectionTitle}>Quick actions</Text>
              </View>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.quickActions}
            >
              <QuickActionButton
                label="Farms"
                icon={Tractor}
                onPress={() => navigation.navigate('Farms')}
              />
              <QuickActionButton
                label="Crops"
                icon={Sprout}
                onPress={() => navigation.navigate('Crops')}
              />
              <QuickActionButton
                label="Activities"
                icon={ClipboardList}
                onPress={() => navigation.navigate('Activities')}
              />
              <QuickActionButton
                label="Weather"
                icon={CloudSun}
                onPress={() =>
                  navigation.navigate('More', { screen: 'Weather' })
                }
              />
              <QuickActionButton
                label="Farm Map"
                icon={MapIcon}
                onPress={() =>
                  navigation.navigate('More', { screen: 'FarmMap' })
                }
              />
            </ScrollView>
          </View>
        </ScrollView>
      </PhotoBackground>
    </SafeAreaView>
  );
}

function HomeWeatherSummary({
  farm,
  isFarmLoading,
  hasFarmData,
  onOpen,
}: {
  farm: FarmRecord | null;
  isFarmLoading: boolean;
  hasFarmData: boolean;
  onOpen: () => void;
}) {
  const [storedWeather, setStoredWeather] = useState<{
    key: string;
    data: FarmWeather;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const lastWeatherRefreshRef = useRef(0);
  const municipality = farm?.municipality;
  const coordinates = useMemo(
    () => (municipality ? getBoholCoordinates(municipality) : null),
    [municipality],
  );
  const requestKey =
    municipality && coordinates
      ? `${municipality.trim().toLowerCase()}|${coordinates.latitude}|${
          coordinates.longitude
        }`
      : null;
  const weather = storedWeather?.key === requestKey ? storedWeather.data : null;

  useEffect(() => {
    if (!requestKey || !coordinates) {
      setIsLoading(false);
      setError(null);
      return;
    }

    let isActive = true;
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);
    const maxAgeMs =
      lastWeatherRefreshRef.current === refreshVersion ? 5 * 60_000 : 0;
    lastWeatherRefreshRef.current = refreshVersion;
    getFarmWeather(coordinates, controller.signal, requestKey, maxAgeMs)
      .then(data => {
        if (isActive) {
          setStoredWeather({ key: requestKey, data });
        }
      })
      .catch(requestError => {
        if (isActive && !controller.signal.aborted) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Local weather could not be loaded.',
          );
        }
      })
      .finally(() => {
        if (isActive) {
          setIsLoading(false);
        }
      });

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [coordinates, refreshVersion, requestKey]);

  const condition = weather
    ? getWeatherConditionLabel(weather.current.weatherCode)
    : null;
  const WeatherIcon = getWeatherIcon(condition);
  const rainChance = weather?.daily[0]?.precipitationProbabilityMaximum;

  return (
    <View style={styles.weatherCard}>
      <View style={styles.weatherHeader}>
        <View style={styles.weatherHeaderLeft}>
          <View style={styles.weatherHeaderIcon}>
            <CloudSun color="#D8E9BB" size={18} strokeWidth={1.9} />
          </View>
          <View>
            <Text style={styles.weatherEyebrow}>FIELD WEATHER</Text>
            <Text numberOfLines={1} style={styles.weatherLocation}>
              {farm ? `${farm.municipality}, Bohol` : 'Bohol farm forecast'}
            </Text>
          </View>
        </View>
        <Pressable
          cssInterop={false}
          accessibilityRole="button"
          accessibilityLabel="Open local weather"
          onPress={onOpen}
          style={({ pressed }) => [
            styles.weatherOpenButton,
            pressed && styles.pressedSurface,
          ]}
        >
          <ArrowRight color="#E5F0D8" size={17} strokeWidth={2} />
        </Pressable>
      </View>

      <View style={styles.weatherMain}>
        <View style={styles.weatherReading}>
          {weather ? (
            <>
              <Text
                accessibilityLabel={`Current temperature ${Math.round(
                  weather.current.temperature,
                )} degrees Celsius`}
                style={styles.temperature}
              >
                {Math.round(weather.current.temperature)}°
                <Text style={styles.temperatureUnit}>C</Text>
              </Text>
              <Text style={styles.weatherCondition}>{condition}</Text>
              <Text style={styles.feelsLike}>
                Feels like {Math.round(weather.current.apparentTemperature)}°C
              </Text>
            </>
          ) : (
            <>
              <Text style={styles.weatherUnavailableTitle}>
                {farm
                  ? isLoading
                    ? 'Checking conditions'
                    : 'Weather update'
                  : isFarmLoading
                  ? 'Loading your farm'
                  : 'Your local forecast'}
              </Text>
              <Text style={styles.weatherUnavailableText}>
                {farm
                  ? error
                    ? 'Live conditions are unavailable right now.'
                    : 'Getting the latest local conditions…'
                  : isFarmLoading
                  ? 'Finding your Bohol farm records…'
                  : !hasFarmData
                  ? 'Farm records are unavailable. Reopen Home to retry.'
                  : 'Add a farm to see its local conditions.'}
              </Text>
            </>
          )}
        </View>
        <View style={styles.weatherIconWell}>
          <WeatherIcon color="#D8E9BB" size={42} strokeWidth={1.45} />
        </View>
      </View>

      {weather ? (
        <View style={styles.weatherMetrics}>
          <WeatherMetric
            icon={Droplets}
            label="Humidity"
            value={`${weather.current.relativeHumidity}%`}
          />
          <WeatherMetric
            icon={Wind}
            label="Wind"
            value={`${Math.round(weather.current.windSpeed)} km/h`}
          />
          <WeatherMetric
            icon={CloudRain}
            label="Rain chance"
            value={rainChance == null ? '—' : `${rainChance}%`}
            accent
          />
        </View>
      ) : null}

      {error && farm ? (
        <View style={styles.weatherErrorRow}>
          <CloudOff color="#E6D1A8" size={15} />
          <Text style={styles.weatherErrorText}>
            {weather
              ? 'Couldn’t refresh · showing last forecast'
              : 'Couldn’t load the forecast'}
          </Text>
          <Pressable
            cssInterop={false}
            accessibilityRole="button"
            accessibilityLabel="Retry local weather"
            onPress={() => setRefreshVersion(current => current + 1)}
            style={({ pressed }) => [
              styles.weatherRetry,
              pressed && styles.pressedSurface,
            ]}
          >
            <RefreshCw color="#E5F0D8" size={15} />
          </Pressable>
        </View>
      ) : null}

      <Pressable
        cssInterop={false}
        accessibilityRole="button"
        accessibilityLabel="View detailed weather"
        onPress={onOpen}
        style={({ pressed }) => [
          styles.weatherFooter,
          pressed && styles.pressedSurface,
        ]}
      >
        <Text style={styles.weatherFooterText}>OPEN FIVE-DAY FORECAST</Text>
        <ArrowRight color="#D8E9BB" size={14} />
      </Pressable>
      {weather ? <WeatherAttribution dark /> : null}
    </View>
  );
}

function getWeatherIcon(condition: string | null): LucideIcon {
  switch (condition) {
    case 'Clear':
      return Sun;
    case 'Partly cloudy':
      return CloudSun;
    case 'Drizzle':
      return CloudDrizzle;
    case 'Showers':
    case 'Rain':
      return CloudRain;
    case 'Thunderstorm':
      return CloudLightning;
    default:
      return Cloud;
  }
}

function WeatherMetric({
  icon: Icon,
  label,
  value,
  accent = false,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <View style={styles.weatherMetric}>
      <View style={styles.weatherMetricLabel}>
        <Icon
          color={accent ? '#F0C77F' : '#D8E9BB'}
          size={13}
          strokeWidth={2}
        />
        <Text style={styles.weatherMetricLabelText}>{label}</Text>
      </View>
      <Text style={[styles.weatherMetricValue, accent && styles.rainValue]}>
        {value}
      </Text>
    </View>
  );
}
function SummaryValue({
  label,
  value,
  icon: Icon,
  alert = false,
}: {
  label: string;
  value: number | string;
  icon: LucideIcon;
  alert?: boolean;
}) {
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={[styles.summaryValue, alert && styles.summaryAlert]}
    >
      <View style={[styles.summaryIcon, alert && styles.summaryAlertIcon]}>
        <Icon color={alert ? '#E6B36F' : '#D8E9BB'} size={16} strokeWidth={2} />
      </View>
      <View style={styles.summaryCopy}>
        <Text numberOfLines={1} style={styles.summaryLabel}>
          {label}
        </Text>
        <Text style={[styles.summaryNumber, alert && styles.summaryAlertText]}>
          {value}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.forestDeep,
  },
  background: {
    flex: 1,
  },
  backgroundShade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(7, 27, 19, 0.76)',
  },
  bottomGlow: {
    position: 'absolute',
    right: -100,
    bottom: -180,
    width: 360,
    height: 360,
    borderRadius: 180,
    backgroundColor: 'rgba(80, 125, 53, 0.18)',
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexShrink: 1,
  },
  brandCopy: {
    flexShrink: 1,
  },
  logoMark: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    backgroundColor: '#B9D88B',
  },
  brandName: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  brandCaption: {
    marginTop: 1,
    color: 'rgba(230,239,218,0.68)',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  syncPill: {
    minHeight: 32,
    maxWidth: '50%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    borderRadius: radii.pill,
    backgroundColor: 'rgba(9,31,22,0.75)',
  },
  syncPillWarning: {
    borderColor: 'rgba(240,199,127,0.35)',
    backgroundColor: 'rgba(70,48,28,0.72)',
  },
  syncPillText: {
    flexShrink: 1,
    color: '#E4EEDB',
    fontSize: 9,
    fontWeight: '700',
  },
  syncPillWarningText: {
    color: '#F1C98B',
  },
  greetingBlock: {
    marginTop: 20,
    marginBottom: 15,
  },
  greeting: {
    color: '#FFFFFF',
    fontSize: 27,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  locationLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  locationText: {
    color: 'rgba(237,242,230,0.78)',
    fontSize: 12,
    fontWeight: '600',
  },
  weatherCard: {
    marginBottom: 21,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    borderRadius: 25,
    backgroundColor: 'rgba(14,43,30,0.82)',
    shadowColor: '#06160F',
    shadowOffset: { width: 0, height: 9 },
    shadowOpacity: 0.28,
    shadowRadius: 17,
    elevation: 8,
  },
  weatherHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  weatherHeaderLeft: {
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  weatherHeaderIcon: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.17)',
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.09)',
  },
  weatherEyebrow: {
    color: '#D8E9BB',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.15,
  },
  weatherLocation: {
    maxWidth: 220,
    marginTop: 2,
    color: 'rgba(255,255,255,0.72)',
    fontSize: 11,
    fontWeight: '600',
  },
  weatherOpenButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.09)',
  },
  weatherMain: {
    minHeight: 86,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 7,
  },
  weatherReading: {
    minWidth: 0,
    flex: 1,
    paddingRight: spacing.sm,
  },
  temperature: {
    color: '#FFFFFF',
    fontSize: 39,
    fontWeight: '800',
    lineHeight: 45,
    letterSpacing: -1,
  },
  temperatureUnit: {
    color: '#D8E9BB',
    fontSize: 21,
    fontWeight: '700',
  },
  weatherCondition: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  feelsLike: {
    marginTop: 2,
    color: 'rgba(255,255,255,0.61)',
    fontSize: 10,
  },
  weatherUnavailableTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  weatherUnavailableText: {
    maxWidth: 235,
    marginTop: 4,
    color: 'rgba(255,255,255,0.69)',
    fontSize: 11,
    lineHeight: 16,
  },
  weatherIconWell: {
    width: 59,
    height: 59,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.17)',
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.085)',
  },
  weatherMetrics: {
    flexDirection: 'row',
    gap: 7,
    marginTop: 8,
  },
  weatherMetric: {
    minWidth: 0,
    flex: 1,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.075)',
  },
  weatherMetricLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  weatherMetricLabelText: {
    flexShrink: 1,
    color: 'rgba(255,255,255,0.69)',
    fontSize: 9,
    fontWeight: '600',
  },
  weatherMetricValue: {
    marginTop: 4,
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  rainValue: {
    color: '#F0C77F',
  },
  weatherRetry: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.09)',
  },
  weatherErrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 8,
  },
  weatherErrorText: {
    flex: 1,
    color: '#E6D1A8',
    fontSize: 10,
    lineHeight: 14,
  },
  weatherFooter: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 7,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.14)',
  },
  weatherFooterText: {
    color: '#D8E9BB',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.85,
  },
  pressedSurface: {
    opacity: 0.78,
  },
  section: {
    marginTop: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 11,
  },
  sectionEyebrow: {
    color: '#D3E5B8',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 1.25,
  },
  sectionTitle: {
    marginTop: 2,
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.25,
  },
  boholChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  boholChipText: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 1,
  },
  overviewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  summaryValue: {
    width: '48%',
    minHeight: 62,
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.13)',
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.085)',
  },
  summaryAlert: {
    borderColor: 'rgba(240,199,127,0.38)',
    backgroundColor: 'rgba(125,82,42,0.24)',
  },
  summaryIcon: {
    width: 31,
    height: 31,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  summaryAlertIcon: {
    backgroundColor: 'rgba(240,199,127,0.13)',
  },
  summaryCopy: {
    minWidth: 0,
    flex: 1,
  },
  summaryLabel: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: 9,
    fontWeight: '600',
  },
  summaryNumber: {
    marginTop: 1,
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 23,
  },
  summaryAlertText: {
    color: '#F0C77F',
  },
  partialNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingHorizontal: 9,
    paddingVertical: 6,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: 'rgba(230,209,168,0.22)',
    borderRadius: radii.pill,
    backgroundColor: 'rgba(83,64,37,0.52)',
  },
  partialNoticeText: {
    color: '#E6D1A8',
    fontSize: 10,
    fontWeight: '600',
  },
  errorPanel: {
    marginTop: 10,
    padding: 13,
    borderWidth: 1,
    borderColor: 'rgba(225,160,131,0.36)',
    borderRadius: 18,
    backgroundColor: 'rgba(84,42,34,0.64)',
  },
  errorText: {
    color: '#F5D1C0',
    fontSize: 12,
    lineHeight: 18,
  },
  retryButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    marginTop: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.09)',
  },
  retryPressed: {
    opacity: 0.78,
  },
  retryText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  activityScroller: {
    gap: 10,
    paddingRight: spacing.xs,
    paddingBottom: 4,
  },
  activityCard: {
    width: 234,
    minHeight: 130,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.19)',
    borderRadius: 21,
    backgroundColor: 'rgba(13,42,29,0.83)',
    shadowColor: '#071A12',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.2,
    shadowRadius: 9,
    elevation: 3,
  },
  activityAmber: {
    borderColor: 'rgba(240,199,127,0.34)',
    backgroundColor: 'rgba(71,52,32,0.88)',
  },
  activityEarth: {
    borderColor: 'rgba(208,188,153,0.28)',
    backgroundColor: 'rgba(46,45,32,0.87)',
  },
  activityCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  activityDate: {
    color: 'rgba(255,255,255,0.67)',
    fontSize: 9,
    fontWeight: '700',
  },
  activityType: {
    marginTop: 9,
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  activityContext: {
    marginTop: 3,
    color: 'rgba(255,255,255,0.73)',
    fontSize: 10,
  },
  activityNote: {
    marginTop: 4,
    color: 'rgba(222,232,213,0.58)',
    fontSize: 10,
  },
  emptyActivity: {
    paddingHorizontal: 13,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    borderRadius: 18,
    backgroundColor: 'rgba(13,42,29,0.72)',
  },
  emptyActivityText: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 12,
  },
  sectionAction: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.09)',
  },
  quickActions: {
    gap: 8,
    paddingRight: spacing.xs,
    paddingBottom: 4,
  },
});

export default HomeScreen;
