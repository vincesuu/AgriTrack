import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Bug,
  ClipboardList,
  Cloud,
  CloudDrizzle,
  CloudLightning,
  CloudRain,
  Droplets,
  Leaf,
  ArrowRight,
  CloudSun,
  Map as MapIcon,
  MapPin,
  RefreshCw,
  Shovel,
  Sprout,
  Sun,
  Tractor,
  Wheat,
} from 'lucide-react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import CachedDataNotice from '../components/CachedDataNotice';
import EmptyState from '../components/EmptyState';
import { HomeCropCard, HomeFarmCard } from '../components/HomeOverviewCard';
import QuickActionButton from '../components/QuickActionButton';
import RecordList, { RecordListRow } from '../components/RecordList';
import ScreenLayout from '../components/ScreenLayout';
import SectionHeading from '../components/SectionHeading';
import StatusLabel from '../components/StatusLabel';
import { colors, radii, spacing, typography } from '../constants/theme';
import { getBoholCoordinates } from '../constants/boholCoordinates';
import type { LucideIcon } from 'lucide-react-native';
import { getActivities } from '../services/activityService';
import { getCrops } from '../services/cropService';
import { getFarms } from '../services/farmService';
import { getFarmWeather, type FarmWeather } from '../services/weatherService';
import type { RootTabParamList } from '../navigation/types';
import type { Activity } from '../types/activity';
import type { Crop } from '../types/crop';
import type { FarmRecord } from '../types/farm';
import { getWeatherConditionLabel } from '../utils/weather';

type HomeNavigation = BottomTabNavigationProp<RootTabParamList, 'Home'>;

type DashboardData = {
  farms: FarmRecord[];
  crops: Crop[];
  activities: Activity[];
};

function getFilipinoGreeting(): string {
  const hour = new Date().getHours();

  if (hour >= 5 && hour < 12) {
    return 'MAGANDANG UMAGA';
  }

  if (hour >= 12 && hour < 18) {
    return 'MAGANDANG HAPON';
  }

  return 'MAGANDANG GABI';
}

function calendarDayNumber(year: number, month: number, day: number): number {
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return Math.floor(date.getTime() / 86_400_000);
}

function getLocalToday(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getDaysSinceDate(date: string, today: string): number {
  const [year, month, day] = date.split('-').map(Number);
  const [todayYear, todayMonth, todayDay] = today.split('-').map(Number);

  return (
    calendarDayNumber(todayYear, todayMonth, todayDay) -
    calendarDayNumber(year, month, day)
  );
}

function isHarvestAttention(
  crop: Crop,
  today: string,
): crop is Crop & { expected_harvest_date: string } {
  return (
    crop.expected_harvest_date !== null &&
    crop.expected_harvest_date <= today &&
    crop.status !== 'Harvested'
  );
}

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

function HomeScreen() {
  const navigation = useNavigation<HomeNavigation>();
  const [greeting, setGreeting] = useState(getFilipinoGreeting);
  const [dashboard, setDashboard] = useState<DashboardData>({
    farms: [],
    crops: [],
    activities: [],
  });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showingSavedData, setShowingSavedData] = useState(false);
  const [partialDataWarning, setPartialDataWarning] = useState(false);
  const hasLoadedRef = useRef(false);

  const loadDashboard = useCallback(async (isActive: () => boolean) => {
    setIsLoading(!hasLoadedRef.current);
    setLoadError(null);
    setShowingSavedData(false);
    setPartialDataWarning(false);
    let hasCachedData = false;
    let hasUsableData = false;

    try {
      const [farmsResult, cropsResult, activitiesResult] =
        await Promise.allSettled([
          getFarms({
            onCachedData: cached => {
              hasCachedData = true;
              hasUsableData = true;
              if (isActive()) {
                hasLoadedRef.current = true;
                setDashboard(current => ({ ...current, farms: cached.data }));
                setShowingSavedData(true);
                setPartialDataWarning(true);
                setIsLoading(false);
              }
            },
          }).then(result => {
            hasCachedData =
              hasCachedData || result.source === 'cache';
            hasUsableData = true;
            if (isActive()) {
              hasLoadedRef.current = true;
              setDashboard(current => ({ ...current, farms: result.data }));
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
                setDashboard(current => ({ ...current, crops: cached.data }));
                setShowingSavedData(true);
                setPartialDataWarning(true);
                setIsLoading(false);
              }
            },
          }).then(result => {
            hasCachedData =
              hasCachedData || result.source === 'cache';
            hasUsableData = true;
            if (isActive()) {
              hasLoadedRef.current = true;
              setDashboard(current => ({ ...current, crops: result.data }));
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
                setDashboard(current => ({
                  ...current,
                  activities: cached.data,
                }));
                setShowingSavedData(true);
                setPartialDataWarning(true);
                setIsLoading(false);
              }
            },
          }).then(result => {
            hasCachedData =
              hasCachedData || result.source === 'cache';
            hasUsableData = true;
            if (isActive()) {
              hasLoadedRef.current = true;
              setDashboard(current => ({
                ...current,
                activities: result.data,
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

      if (isActive()) {
        hasLoadedRef.current = true;
        setDashboard({
          farms: farms.data,
          crops: crops?.data ?? [],
          activities: activities?.data ?? [],
        });
        setShowingSavedData(
          farms.source === 'cache' ||
            crops?.source === 'cache' ||
            activities?.source === 'cache',
        );
        setPartialDataWarning(!crops || !activities);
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
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      setGreeting(getFilipinoGreeting());
      loadDashboard(() => isActive);

      return () => {
        isActive = false;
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
  const today = getLocalToday();
  const cropSummary = useMemo(
    () => {
      const summary = {
        planned: 0,
        growing: 0,
        ready: 0,
        harvestAttention: [] as Array<
          Crop & { expected_harvest_date: string }
        >,
      };
      for (const crop of dashboard.crops) {
        if (crop.status === 'Planned') {
          summary.planned += 1;
        } else if (crop.status === 'Growing') {
          summary.growing += 1;
        } else if (crop.status === 'Ready for Harvest') {
          summary.ready += 1;
        }
        if (isHarvestAttention(crop, today)) {
          summary.harvestAttention.push(crop);
        }
      }
      return summary;
    },
    [dashboard.crops, today],
  );
  const farmOverview = dashboard.farms[0];

  return (
    <ScreenLayout
      variant="home"
      greeting={greeting}
      title="Welcome back"
      subtitle="Here’s what’s happening across your farm.">
      <CachedDataNotice
        visible={showingSavedData || partialDataWarning}
        message={
          partialDataWarning
            ? 'Some farm, crop, or activity counts may be incomplete until they can be refreshed.'
            : undefined
        }
      />
      {isLoading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.loadingText}>Loading your farm overview…</Text>
        </View>
      ) : loadError ? (
        <View style={styles.errorContainer}>
          <Text accessibilityRole="alert" style={styles.errorText}>
            {loadError}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => loadDashboard(() => true)}
            style={({ pressed }) => [
              styles.retryButton,
              pressed && styles.retryPressed,
            ]}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <HomeWeatherSummary
            farm={dashboard.farms[0] ?? null}
            onOpen={() => navigation.navigate('More', { screen: 'Weather' })}
          />
          <View className="mb-6 overflow-hidden rounded-[26px] border border-white/40 bg-forest p-5 shadow-lg">
            <View
              pointerEvents="none"
              className="absolute -right-10 -top-12 h-36 w-36 rounded-full bg-white/5"
            />
            <View
              pointerEvents="none"
              className="absolute -bottom-12 right-20 h-28 w-28 rounded-full border border-white/10 bg-white/5"
            />
            <Text className="text-[10px] font-bold tracking-[1.5px] text-sage-bright">
              FARM RECORDS
            </Text>
            <View className="mt-3 flex-row items-center gap-3">
              <View className="min-w-0 flex-1">
                <Text
                  numberOfLines={1}
                  className="text-xl font-bold tracking-tight text-white">
                  {farmOverview?.farm_name ?? 'Your farm workspace'}
                </Text>
                <View className="mt-1 flex-row items-center gap-1">
                  <MapPin color="#C7DDBD" size={14} strokeWidth={2} />
                  <Text numberOfLines={1} className="text-sm text-white/75">
                    {farmOverview
                      ? `${farmOverview.municipality}, Bohol`
                      : 'Add a farm to organize your records'}
                  </Text>
                </View>
              </View>
              <View className="h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-white/10">
                <Tractor color="#E4EEDB" size={23} strokeWidth={1.8} />
              </View>
            </View>
            {farmOverview ? (
              <View className="mt-4 flex-row items-center border-t border-white/15 pt-3">
                <View className="flex-1">
                  <Text className="text-[9px] font-bold tracking-wider text-white/60">
                    PRIMARY CROP
                  </Text>
                  <View className="mt-1 flex-row items-center gap-1.5">
                    <Sprout color="#C7DDBD" size={14} strokeWidth={2} />
                    <Text
                      numberOfLines={1}
                      className="text-sm font-semibold text-white">
                      {farmOverview.primary_crop}
                    </Text>
                  </View>
                </View>
                <View className="mr-3 h-8 w-px bg-white/20" />
                <View className="min-w-[74px]">
                  <Text className="text-[9px] font-bold tracking-wider text-white/60">
                    AREA
                  </Text>
                  <Text className="mt-1 text-sm font-semibold text-white">
                    {farmOverview.area_hectares} ha
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Open farm records"
                  onPress={() => navigation.navigate('Farms')}
                  className="ml-3 h-9 w-9 items-center justify-center rounded-full bg-white/10">
                  <ArrowRight color="#E4EEDB" size={17} />
                </Pressable>
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add your first farm"
                onPress={() => navigation.navigate('Farms')}
                className="mt-4 min-h-10 flex-row items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3">
                <Text className="text-sm font-semibold text-white">
                  Add your first farm
                </Text>
                <ArrowRight color="#E4EEDB" size={16} />
              </Pressable>
            )}
          </View>
          <SectionHeading title="Your overview" detail="A quick look at your farm records" />
          <View
            className="rounded-[28px] bg-forest p-3"
            style={styles.summaryGrid}>
            <SummaryValue
              label="Farms"
              value={dashboard.farms.length}
              icon={Tractor}
            />
            <SummaryValue
              label="Crops"
              value={dashboard.crops.length}
              icon={Sprout}
            />
            <SummaryValue
              label="Activities"
              value={dashboard.activities.length}
              icon={ClipboardList}
            />
          </View>
          <View style={styles.cropSummary}>
            <CropCount label="Planned" value=            {cropSummary.planned} tone="sage" />
            <CropCount label="Growing" value=            {cropSummary.growing} tone="green" />
            <CropCount
              label="Ready for harvest"
              value=              {cropSummary.ready}
              tone="earth"
            />
          </View>

          <View style={styles.section}>
            <SectionHeading title="Quick actions" detail="Keep your records moving" />
            <View className="flex-row flex-wrap gap-2">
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
            </View>
          </View>

          {dashboard.farms.length === 0 ? (
            <View style={styles.section}>
              <EmptyState
                title="No farms added yet"
                description="Create your first farm from the Farms tab to start keeping your records here."
              />
            </View>
          ) : (
            <View style={styles.section}>
              <SectionHeading
                title="Farm overview"
                detail={
                  dashboard.farms.length > 3
                    ? `Showing 3 of ${dashboard.farms.length} farms`
                    : undefined
                }
              />
              <View style={styles.cardGrid}>
                {dashboard.farms.slice(0, 3).map(farm => (
                  <HomeFarmCard key={farm.id} farm={farm} />
                ))}
              </View>
              {dashboard.farms.length > 3 ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => navigation.navigate('Farms')}
                  style={styles.viewAllButton}>
                  <Text style={styles.viewAllText}>View all farms</Text>
                </Pressable>
              ) : null}
            </View>
          )}

          {dashboard.crops.length > 0 ? (
            <View style={styles.section}>
              <SectionHeading
                title="Crop overview"
                detail={
                  dashboard.crops.length > 4
                    ? `Showing 4 of ${dashboard.crops.length} crops`
                    : undefined
                }
              />
              <View style={styles.cardGrid}>
                {dashboard.crops.slice(0, 4).map(crop => (
                  <HomeCropCard
                    key={crop.id}
                    crop={crop}
                    farmName={
                      farmNames.get(crop.farm_id) ?? 'Farm no longer available'
                    }
                    expectedHarvest={
                      crop.expected_harvest_date
                        ? `Harvest expected ${formatDate(crop.expected_harvest_date)}`
                        : 'Harvest date not set'
                    }
                  />
                ))}
              </View>
              {dashboard.crops.length > 4 ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => navigation.navigate('Crops')}
                  style={styles.viewAllButton}>
                  <Text style={styles.viewAllText}>View all crops</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {cropSummary.harvestAttention.length > 0 ? (
            <View style={styles.section}>
              <SectionHeading title="Harvest attention" />
              <RecordList>
                {cropSummary.harvestAttention.slice(0, 4).map((crop, index) => {
                  const daysOverdue = getDaysSinceDate(
                    crop.expected_harvest_date,
                    today,
                  );
                  const dueLabel =
                    daysOverdue === 0
                      ? 'Expected today'
                      : `Expected ${daysOverdue} ${
                          daysOverdue === 1 ? 'day' : 'days'
                        } ago`;

                  return (
                    <RecordListRow
                      key={crop.id}
                      isLast={
                        index ===
                        Math.min(cropSummary.harvestAttention.length, 4) - 1
                      }>
                      <View style={styles.attentionRow}>
                        <View style={styles.attentionText}>
                          <Text style={styles.cropName}>{crop.crop_name}</Text>
                          <Text style={styles.farmLocation}>
                            {farmNames.get(crop.farm_id) ??
                              'Farm no longer available'}
                          </Text>
                        </View>
                        <StatusLabel label={dueLabel} tone="amber" />
                      </View>
                    </RecordListRow>
                  );
                })}
              </RecordList>
            </View>
          ) : null}

          <View style={styles.section}>
            <SectionHeading
              title="Recent activities"
              detail="A quick look at work logged on your farms"
            />
            {dashboard.activities.length === 0 ? (
              <Text style={styles.emptyText}>
                No activities recorded yet.
              </Text>
            ) : (
              <ScrollView
                horizontal
                testID="home-activity-rail"
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.activityScroller}>
                {dashboard.activities.slice(0, 5).map(activity => {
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
                    activity.notes,
                  ].filter((value): value is string => Boolean(value));

                  const ActivityIcon = presentation.icon;

                  return (
                    <View
                      key={activity.id}
                      accessible
                      accessibilityLabel={`${activity.activity_type}, ${formatDate(activity.activity_date)}, ${activityDetails.join(', ')}`}
                      className="min-h-[164px] w-[258px] overflow-hidden rounded-[26px] border border-white/90 bg-white/85 p-4 shadow-sm">
                      <View className="mb-3 flex-row items-center justify-between">
                        <View className="h-10 w-10 items-center justify-center rounded-2xl bg-primary-soft">
                          <ActivityIcon
                            color={colors.primary}
                            size={19}
                            strokeWidth={1.9}
                          />
                        </View>
                        <Text className="rounded-full bg-background px-3 py-1.5 text-[10px] font-bold text-muted">
                          {formatDate(activity.activity_date)}
                        </Text>
                      </View>
                      <Text
                        numberOfLines={1}
                        className="text-base font-bold text-forest">
                        {activity.activity_type}
                      </Text>
                      <Text
                        numberOfLines={2}
                        className="mt-1 flex-1 text-xs leading-5 text-muted">
                        {activityDetails.join(' · ')}
                      </Text>
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </>
      )}
    </ScreenLayout>
  );
}

function HomeWeatherSummary({
  farm,
  onOpen,
}: {
  farm: FarmRecord | null;
  onOpen: () => void;
}) {
  const [storedWeather, setStoredWeather] = useState<{
    key: string;
    data: FarmWeather;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const municipality = farm?.municipality;
  const coordinates = useMemo(
    () => (municipality ? getBoholCoordinates(municipality) : null),
    [municipality],
  );
  const requestKey =
    municipality && coordinates
      ? `${municipality.trim().toLowerCase()}|${coordinates.latitude}|${coordinates.longitude}`
      : null;
  const weather =
    storedWeather?.key === requestKey ? storedWeather.data : null;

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
    getFarmWeather(coordinates, controller.signal, requestKey)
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
  const WeatherIcon =
    condition === 'Clear'
      ? Sun
      : condition === 'Drizzle'
        ? CloudDrizzle
        : condition === 'Rain' || condition === 'Showers'
          ? CloudRain
          : condition === 'Thunderstorm'
            ? CloudLightning
            : condition === 'Partly cloudy'
              ? CloudSun
              : Cloud;

  return (
    <View className="relative mb-5 overflow-hidden rounded-[28px] border border-white/15 bg-forest-light p-4 shadow-md">
      <View
        pointerEvents="none"
        className="absolute -right-7 -top-12 h-36 w-36 rounded-full border border-white/10 bg-white/5"
      />
      <View className="relative">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <View className="h-9 w-9 items-center justify-center rounded-2xl border border-white/15 bg-white/10">
              <CloudSun color="#D9E8CB" size={18} strokeWidth={1.8} />
            </View>
            <View>
              <Text className="text-[9px] font-bold tracking-[1.4px] text-sage-bright">
                LOCAL CONDITIONS
              </Text>
              <Text className="mt-0.5 text-xs font-semibold text-white/75">
                {farm ? `${farm.municipality}, Bohol` : 'Your farm'}
              </Text>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open local weather"
            onPress={onOpen}
            className="h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/10">
            <ArrowRight color="#E4EEDB" size={17} />
          </Pressable>
        </View>

        <View className="mt-4 flex-row items-center justify-between">
          <View className="flex-1 pr-3">
            {weather ? (
              <>
                <Text
                  accessibilityLabel={`Current temperature ${Math.round(weather.current.temperature)} degrees Celsius`}
                  className="text-[36px] font-bold leading-[42px] tracking-tight text-white">
                  {Math.round(weather.current.temperature)}°
                </Text>
                <Text className="mt-0.5 text-sm font-semibold text-white">
                  {condition}
                </Text>
                <Text className="mt-1 text-[11px] text-white/65">
                  Feels like {Math.round(weather.current.apparentTemperature)}°C
                </Text>
              </>
            ) : (
              <>
                <Text className="text-base font-bold text-white">
                  {farm ? (isLoading ? 'Checking conditions' : 'Weather update') : 'Your farm weather'}
                </Text>
                <Text className="mt-1 text-xs leading-5 text-white/70">
                  {farm
                    ? error
                      ? 'Live conditions are unavailable right now.'
                      : 'Getting the latest local conditions…'
                    : 'Add a farm to see local weather here.'}
                </Text>
              </>
            )}
          </View>
          <View className="h-[68px] w-[68px] items-center justify-center rounded-[24px] border border-white/15 bg-white/10">
            <WeatherIcon color="#D9E8CB" size={34} strokeWidth={1.5} />
          </View>
        </View>

        {error && farm ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Retry local weather"
            onPress={() => setRefreshVersion(current => current + 1)}
            className="mt-3 self-start flex-row items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-2">
            <RefreshCw color="#E4EEDB" size={13} />
            <Text className="text-xs font-semibold text-white">Retry</Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="View detailed weather"
          onPress={onOpen}
          className="mt-3 flex-row items-center gap-1 border-t border-white/15 pt-3">
          <Text className="text-[10px] font-bold tracking-wide text-sage-bright">
            VIEW FARM FORECAST
          </Text>
          <ArrowRight color="#C7DDBD" size={13} />
        </Pressable>
      </View>
    </View>
  );
}

function SummaryValue({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: LucideIcon;
}) {
  return (
    <View className="min-h-[108px] flex-1 items-center justify-center rounded-[22px] border border-white/10 bg-white/10 px-2 py-3">
      <View className="mb-1 h-8 w-8 items-center justify-center rounded-full bg-white/10">
        <Icon color="#D9E8CB" size={17} strokeWidth={2} />
      </View>
      <Text className="text-2xl font-extrabold tracking-tight text-white">
        {value}
      </Text>
      <Text className="mt-0.5 text-xs font-semibold text-white/65">{label}</Text>
    </View>
  );
}

function CropCount({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: 'sage' | 'green' | 'earth';
}) {
  return (
    <View className="flex-row items-center gap-1.5 rounded-full border border-line bg-white/85 px-2.5 py-2">
      <View style={[styles.cropDot, styles[`${tone}Dot`]]} />
      <Text className="text-[11px] text-muted">{label}</Text>
      <Text className="text-[11px] font-bold text-text">{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: {
    alignItems: 'center',
    paddingVertical: spacing.section,
  },
  loadingText: {
    marginTop: spacing.md,
    color: colors.textMuted,
    fontSize: typography.small,
  },
  errorContainer: {
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
  },
  errorText: {
    color: colors.danger,
    fontSize: typography.small,
    lineHeight: 21,
  },
  retryButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    marginTop: spacing.md,
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radii.md,
  },
  retryPressed: {
    backgroundColor: colors.primarySoft,
  },
  retryText: {
    color: colors.primary,
    fontSize: typography.small,
    fontWeight: '700',
  },
  summaryGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  activityScroller: {
    gap: spacing.md,
    paddingHorizontal: spacing.xs,
    paddingBottom: spacing.xs,
  },
  summaryValue: {
    flex: 1,
    alignItems: 'center',
    minHeight: 108,
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.035,
    shadowRadius: 8,
    elevation: 1,
  },
  summaryIcon: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
  },
  summaryNumber: {
    color: colors.text,
    fontSize: 23,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  summaryLabel: {
    marginTop: 2,
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  cropSummary: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  cropCount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
  },
  cropDot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill,
  },
  sageDot: {
    backgroundColor: colors.sageBright,
  },
  greenDot: {
    backgroundColor: '#8BBE8F',
  },
  earthDot: {
    backgroundColor: '#D6B58D',
  },
  cropCountLabel: {
    color: colors.textMuted,
    fontSize: 11,
  },
  cropCountValue: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '700',
  },
  section: {
    marginTop: spacing.xxl,
  },
  farmLocation: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.small,
    lineHeight: 20,
  },
  cardGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.md,
  },
  viewAllButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
  },
  viewAllText: {
    color: colors.primary,
    fontSize: typography.small,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  attentionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  attentionText: {
    flex: 1,
  },
  cropName: {
    color: colors.text,
    fontSize: typography.small,
    fontWeight: '700',
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: typography.small,
    lineHeight: 20,
  },
});

export default HomeScreen;
