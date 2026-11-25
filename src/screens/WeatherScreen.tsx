import WeatherAttribution from '../components/WeatherAttribution';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Cloud from 'lucide-react-native/icons/cloud';
import CloudDrizzle from 'lucide-react-native/icons/cloud-drizzle';
import CloudLightning from 'lucide-react-native/icons/cloud-lightning';
import CloudRain from 'lucide-react-native/icons/cloud-rain';
import CloudSun from 'lucide-react-native/icons/cloud-sun';
import Droplets from 'lucide-react-native/icons/droplets';
import MapPin from 'lucide-react-native/icons/map-pin';
import RefreshCw from 'lucide-react-native/icons/refresh-cw';
import Sun from 'lucide-react-native/icons/sun';
import Thermometer from 'lucide-react-native/icons/thermometer';
import Wind from 'lucide-react-native/icons/wind';
import type { LucideIcon } from 'lucide-react-native';
import EmptyState from '../components/EmptyState';
import CachedDataNotice from '../components/CachedDataNotice';
import FarmSelector from '../components/FarmSelector';
import ScreenLayout from '../components/ScreenLayout';
import {
  getBoholCoordinates,
  type Coordinates,
} from '../constants/boholCoordinates';
import { colors, radii, spacing, typography } from '../constants/theme';
import { getFarms } from '../services/farmService';
import {
  getFarmWeather,
  getPhilippineDateString,
  type FarmWeather,
} from '../services/weatherService';
import type { FarmRecord } from '../types/farm';
import type {
  MoreNavigatorParamList,
  RootTabParamList,
} from '../navigation/types';
import { getWeatherConditionLabel } from '../utils/weather';

type WeatherNavigation = BottomTabNavigationProp<
  MoreNavigatorParamList,
  'Weather'
>;

type WeatherLocation = {
  coordinates: Coordinates;
  accuracyLabel: string;
};

type ActiveWeatherRequest = {
  id: number;
  key: string;
  refreshVersion: number;
  controller: AbortController;
};

type StoredWeather = {
  key: string;
  data: FarmWeather;
};

function resolveWeatherLocation(
  municipality: FarmRecord['municipality'],
): WeatherLocation | null {
  const coordinates = getBoholCoordinates(municipality);
  if (!coordinates) {
    return null;
  }
  return {
    coordinates,
    accuracyLabel: 'Municipality reference point',
  };
}

function formatTemperature(value: number): string {
  return `${Math.round(value)}°C`;
}

function formatDate(date: string): string {
  const localDate = new Date(`${date}T12:00:00+08:00`);
  const readableDate = new Intl.DateTimeFormat('en-PH', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'Asia/Manila',
  }).format(localDate);
  return date === getPhilippineDateString()
    ? `Today · ${readableDate}`
    : readableDate;
}

function formatUpdatedAt(value: string): string {
  const localDate = new Date(`${value}:00+08:00`);
  return new Intl.DateTimeFormat('en-PH', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Manila',
  }).format(localDate);
}

function getWeatherIcon(condition: string): LucideIcon {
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
    case 'Overcast':
    case 'Fog':
    default:
      return Cloud;
  }
}

function WeatherScreen() {
  const navigation = useNavigation<WeatherNavigation>();
  const [farms, setFarms] = useState<FarmRecord[]>([]);
  const [selectedFarmId, setSelectedFarmId] = useState<string | null>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [focusEpoch, setFocusEpoch] = useState(0);
  const [isLoadingFarms, setIsLoadingFarms] = useState(true);
  const [farmLoadError, setFarmLoadError] = useState<string | null>(null);
  const [storedWeather, setStoredWeather] = useState<StoredWeather | null>(
    null,
  );
  const [isLoadingWeather, setIsLoadingWeather] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [showingSavedFarms, setShowingSavedFarms] = useState(false);
  const hasLoadedFarmsRef = useRef(false);
  const farmLoadAttemptRef = useRef(0);
  const weatherRequestRef = useRef<ActiveWeatherRequest | null>(null);
  const latestWeatherRequestRef = useRef<{
    key: string | null;
    refreshVersion: number;
  }>({ key: null, refreshVersion: 0 });
  const lastStartedRequestRef = useRef<{
    key: string;
    refreshVersion: number;
    focusEpoch: number;
  } | null>(null);
  const requestIdRef = useRef(0);
  const unmountAbortTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const loadFarms = useCallback(async (isScreenActive: () => boolean) => {
    const attempt = ++farmLoadAttemptRef.current;
    const isActive = () =>
      isScreenActive() && attempt === farmLoadAttemptRef.current;
    setIsLoadingFarms(!hasLoadedFarmsRef.current);
    setFarmLoadError(null);
    setShowingSavedFarms(false);
    try {
      const farmResult = await getFarms({
        onCachedData: cached => {
          if (isActive()) {
            hasLoadedFarmsRef.current = true;
            setFarms(cached.data);
            setShowingSavedFarms(true);
            setSelectedFarmId(current =>
              cached.data.some(farm => farm.id === current)
                ? current
                : cached.data[0]?.id ?? null,
            );
            setIsLoadingFarms(false);
          }
        },
      });
      const loadedFarms = farmResult.data;
      if (isActive()) {
        hasLoadedFarmsRef.current = true;
        setFarms(loadedFarms);
        setShowingSavedFarms(farmResult.source === 'cache');
        setSelectedFarmId(current =>
          loadedFarms.some(farm => farm.id === current)
            ? current
            : loadedFarms[0]?.id ?? null,
        );
      }
    } catch {
      if (isActive()) {
        setFarmLoadError(
          'Your farms could not be loaded. Check your connection and try again.',
        );
      }
    } finally {
      if (isActive()) {
        setIsLoadingFarms(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      setIsFocused(true);
      setFocusEpoch(current => current + 1);
      loadFarms(() => isActive);
      return () => {
        isActive = false;
        farmLoadAttemptRef.current += 1;
        setIsFocused(false);
      };
    }, [loadFarms]),
  );

  const selectedFarm = useMemo(
    () => farms.find(farm => farm.id === selectedFarmId) ?? null,
    [farms, selectedFarmId],
  );
  const selectedFarmMunicipality = selectedFarm?.municipality;
  const weatherLocation = useMemo(
    () =>
      selectedFarmMunicipality !== undefined
        ? resolveWeatherLocation(selectedFarmMunicipality)
        : null,
    [selectedFarmMunicipality],
  );
  const weatherRequestKey =
    selectedFarm && weatherLocation
      ? `${selectedFarm.municipality.trim().toLowerCase()}|${
          weatherLocation.coordinates.latitude
        }|${weatherLocation.coordinates.longitude}`
      : null;
  const weather =
    storedWeather?.key === weatherRequestKey ? storedWeather.data : null;
  latestWeatherRequestRef.current = {
    key: weatherRequestKey,
    refreshVersion,
  };

  const abortWeatherRequest = useCallback((request: ActiveWeatherRequest) => {
    if (request.controller.signal.aborted) {
      return;
    }
    request.controller.abort();
    if (weatherRequestRef.current?.id === request.id) {
      weatherRequestRef.current = null;
    }
  }, []);

  const cancelObsoleteWeatherRequest = useCallback(() => {
    const request = weatherRequestRef.current;
    const latestRequest = latestWeatherRequestRef.current;
    if (
      request &&
      (request.key !== latestRequest.key ||
        request.refreshVersion !== latestRequest.refreshVersion)
    ) {
      abortWeatherRequest(request);
    }
  }, [abortWeatherRequest]);

  useEffect(() => {
    if (!isFocused) {
      return cancelObsoleteWeatherRequest;
    }

    if (
      isLoadingFarms ||
      farmLoadError ||
      !selectedFarmId ||
      !weatherLocation ||
      !weatherRequestKey
    ) {
      setIsLoadingWeather(false);
      setWeatherError(
        selectedFarmId && !weatherLocation
          ? 'This farm has no valid coordinates and its municipality could not be matched to a Bohol location.'
          : null,
      );
      return cancelObsoleteWeatherRequest;
    }

    const currentRequest = weatherRequestRef.current;
    if (
      currentRequest &&
      currentRequest.key === weatherRequestKey &&
      currentRequest.refreshVersion === refreshVersion &&
      !currentRequest.controller.signal.aborted
    ) {
      setIsLoadingWeather(true);
      return cancelObsoleteWeatherRequest;
    }

    if (currentRequest) {
      abortWeatherRequest(currentRequest);
    }

    const lastStartedRequest = lastStartedRequestRef.current;
    if (
      lastStartedRequest?.key === weatherRequestKey &&
      lastStartedRequest.refreshVersion === refreshVersion &&
      lastStartedRequest.focusEpoch === focusEpoch
    ) {
      return cancelObsoleteWeatherRequest;
    }

    lastStartedRequestRef.current = {
      key: weatherRequestKey,
      refreshVersion,
      focusEpoch,
    };
    setWeatherError(null);
    setIsLoadingWeather(true);
    const request: ActiveWeatherRequest = {
      id: ++requestIdRef.current,
      key: weatherRequestKey,
      refreshVersion,
      controller: new AbortController(),
    };
    weatherRequestRef.current = request;

    getFarmWeather(
      weatherLocation.coordinates,
      request.controller.signal,
      weatherRequestKey,
      refreshVersion === 0 ||
        lastStartedRequest?.refreshVersion === refreshVersion
        ? 5 * 60_000
        : 0,
    )
      .then(result => {
        if (
          weatherRequestRef.current?.id === request.id &&
          latestWeatherRequestRef.current.key === request.key &&
          !unmountAbortTimerRef.current
        ) {
          setStoredWeather({ key: request.key, data: result });
        }
      })
      .catch(error => {
        if (
          weatherRequestRef.current?.id === request.id &&
          latestWeatherRequestRef.current.key === request.key &&
          !request.controller.signal.aborted &&
          !unmountAbortTimerRef.current
        ) {
          setWeatherError(
            error instanceof Error
              ? error.message
              : 'Weather could not be loaded. Check your internet connection and try again.',
          );
        }
      })
      .finally(() => {
        if (weatherRequestRef.current?.id === request.id) {
          weatherRequestRef.current = null;
          if (!unmountAbortTimerRef.current) {
            setIsLoadingWeather(false);
          }
        }
      });

    return cancelObsoleteWeatherRequest;
  }, [
    abortWeatherRequest,
    cancelObsoleteWeatherRequest,
    farmLoadError,
    focusEpoch,
    isFocused,
    isLoadingFarms,
    refreshVersion,
    selectedFarmId,
    weatherLocation,
    weatherRequestKey,
  ]);

  useEffect(() => {
    if (unmountAbortTimerRef.current) {
      clearTimeout(unmountAbortTimerRef.current);
      unmountAbortTimerRef.current = null;
    }
    return () => {
      const request = weatherRequestRef.current;
      if (!request) {
        return;
      }
      unmountAbortTimerRef.current = setTimeout(() => {
        unmountAbortTimerRef.current = null;
        if (weatherRequestRef.current?.id === request.id) {
          abortWeatherRequest(request);
        }
      }, 100);
    };
  }, [abortWeatherRequest]);

  const retryFarms = () => {
    loadFarms(() => true);
  };

  const weatherErrorPanel = weatherError ? (
    <View style={styles.errorPanel}>
      <View style={styles.errorIcon}>
        <Cloud color={colors.danger} size={20} strokeWidth={1.9} />
      </View>
      <View style={styles.errorCopy}>
        <Text style={styles.errorTitle}>Forecast didn’t update</Text>
        <Text accessibilityRole="alert" style={styles.errorText}>
          Check your connection, then try again.
        </Text>
      </View>
      {weatherLocation ? (
        <Pressable
          cssInterop={false}
          accessibilityRole="button"
          accessibilityLabel="Retry loading weather"
          onPress={() => setRefreshVersion(current => current + 1)}
          style={({ pressed }) => [
            styles.retryIconButton,
            pressed && styles.actionPressed,
          ]}
        >
          <RefreshCw color={colors.primary} size={17} strokeWidth={2} />
        </Pressable>
      ) : null}
    </View>
  ) : null;
  const farmOfflineNotice = (
    <CachedDataNotice
      visible={showingSavedFarms}
      message="Couldn't refresh farms — showing saved farm list"
    />
  );

  return (
    <ScreenLayout
      variant="weather"
      title="Weather"
      subtitle="Live conditions and a five-day outlook for your farm."
    >
      {isLoadingFarms ? (
        <>
          <View style={styles.loadingCard}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.mutedText}>Loading your farms…</Text>
          </View>
          {farmOfflineNotice}
        </>
      ) : farmLoadError ? (
        <>
          <View style={styles.messageCard}>
            <Text accessibilityRole="alert" style={styles.errorText}>
              {farmLoadError}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={retryFarms}
              style={styles.actionButton}
            >
              <Text style={styles.actionText}>Try again</Text>
            </Pressable>
          </View>
          {farmOfflineNotice}
        </>
      ) : farms.length === 0 ? (
        <>
          <View style={styles.emptyState}>
            <EmptyState
              title="No farms added yet"
              description="Create a farm first to see its current weather and forecast."
              actionLabel="Go to Farms"
              onAction={() =>
                navigation
                  .getParent<BottomTabNavigationProp<RootTabParamList>>()
                  ?.navigate('Farms')
              }
            />
          </View>
          {farmOfflineNotice}
        </>
      ) : (
        <>
          <FarmSelector
            farms={farms}
            selectedFarmId={selectedFarmId}
            onSelect={setSelectedFarmId}
            variant="weather"
          />
          {farmOfflineNotice}

          {selectedFarm ? (
            <>
              <View style={styles.locationContext}>
                <View style={styles.locationPin}>
                  <MapPin color={colors.primary} size={17} />
                </View>
                <View style={styles.locationContextText}>
                  <Text style={styles.locationContextTitle}>
                    {selectedFarm.municipality}, Bohol
                  </Text>
                  <Text style={styles.locationContextAccuracy}>
                    {weatherLocation?.accuracyLabel ??
                      'Location accuracy unavailable'}
                  </Text>
                </View>
              </View>
              {isLoadingWeather && !weather ? (
                <View style={styles.loadingCard}>
                  <ActivityIndicator color={colors.primary} />
                  <Text style={styles.mutedText}>
                    Loading live weather for {selectedFarm.municipality}…
                  </Text>
                </View>
              ) : null}
              {weatherError && !weather ? weatherErrorPanel : null}
              {weather ? (
                <>
                  {weatherErrorPanel}
                  <View style={styles.currentCard}>
                    <View pointerEvents="none" style={styles.heroGlow} />
                    <View pointerEvents="none" style={styles.heroOrb} />
                    <View style={styles.currentTop}>
                      <View style={styles.locationBlock}>
                        <View style={styles.liveLabel}>
                          <View style={styles.liveDot} />
                          <Text style={styles.heroEyebrow}>
                            FIELD CONDITIONS
                          </Text>
                        </View>
                        <Text style={styles.farmName} numberOfLines={1}>
                          {selectedFarm.farm_name}
                        </Text>
                        <Text style={styles.currentLocation}>
                          {selectedFarm.municipality}, Bohol
                        </Text>
                      </View>
                      <Pressable
                        cssInterop={false}
                        accessibilityRole="button"
                        accessibilityLabel="Refresh weather"
                        accessibilityState={{ disabled: isLoadingWeather }}
                        disabled={isLoadingWeather}
                        hitSlop={4}
                        onPress={() =>
                          setRefreshVersion(current => current + 1)
                        }
                        style={({ pressed }) => [
                          styles.refreshButton,
                          pressed && styles.refreshPressed,
                          isLoadingWeather && styles.disabled,
                        ]}
                      >
                        <RefreshCw
                          color={colors.primary}
                          size={18}
                          strokeWidth={2}
                        />
                      </Pressable>
                    </View>

                    <View style={styles.currentHeadline}>
                      <View style={styles.currentCondition}>
                        <Text
                          adjustsFontSizeToFit
                          minimumFontScale={0.75}
                          numberOfLines={1}
                          style={styles.currentTemperature}
                        >
                          {formatTemperature(weather.current.temperature)}
                        </Text>
                        <Text style={styles.heroCondition}>
                          {getWeatherConditionLabel(
                            weather.current.weatherCode,
                          )}
                        </Text>
                        <Text style={styles.heroFeelsLike}>
                          Feels like{' '}
                          {formatTemperature(
                            weather.current.apparentTemperature,
                          )}
                        </Text>
                      </View>
                      <View style={styles.heroWeatherIcon}>
                        {(() => {
                          const ConditionIcon = getWeatherIcon(
                            getWeatherConditionLabel(
                              weather.current.weatherCode,
                            ),
                          );
                          return (
                            <ConditionIcon
                              color={colors.sageBright}
                              size={68}
                              strokeWidth={1.5}
                            />
                          );
                        })()}
                      </View>
                    </View>
                    <View style={styles.heroFooter}>
                      <View>
                        <Text style={styles.heroRangeLabel}>TODAY’S RANGE</Text>
                        <Text style={styles.heroRangeValue}>
                          H{' '}
                          {formatTemperature(
                            weather.daily[0]?.maximumTemperature ??
                              weather.current.temperature,
                          )}
                          {'   '}L{' '}
                          {formatTemperature(
                            weather.daily[0]?.minimumTemperature ??
                              weather.current.temperature,
                          )}
                        </Text>
                      </View>
                      <Text style={styles.updatedAt}>
                        {formatUpdatedAt(weather.current.updatedAt)} PHT
                      </Text>
                    </View>
                  </View>

                  <View style={styles.metricGrid}>
                    <WeatherMetric
                      icon={Droplets}
                      label="Humidity"
                      value={`${weather.current.relativeHumidity}%`}
                      detail="Relative"
                    />
                    <WeatherMetric
                      icon={Wind}
                      label="Wind"
                      value={`${Math.round(weather.current.windSpeed)} km/h`}
                      detail="Current"
                    />
                    <WeatherMetric
                      icon={Thermometer}
                      label="Precipitation"
                      value={`${weather.current.precipitation} mm`}
                      detail="Right now"
                    />
                    <WeatherMetric
                      icon={CloudRain}
                      label="Rain chance"
                      value={
                        weather.daily[0]?.precipitationProbabilityMaximum ===
                        null
                          ? '—'
                          : `${
                              weather.daily[0]
                                ?.precipitationProbabilityMaximum ?? '—'
                            }%`
                      }
                      detail="Today"
                    />
                  </View>

                  <View style={styles.forecastSection}>
                    <View style={styles.forecastHeading}>
                      <View>
                        <Text style={styles.forecastTitle}>
                          Five-day outlook
                        </Text>
                        <Text style={styles.forecastSubtitle}>
                          Daily forecast · {selectedFarm.municipality}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.forecastList}>
                      {weather.daily.slice(0, 5).map((day, index) => (
                        <View
                          key={day.date}
                          accessible
                          accessibilityLabel={`Forecast day: ${formatDate(
                            day.date,
                          )}`}
                          testID={`weather-forecast-row-${index + 1}`}
                          className="min-h-[72px] flex-row items-center gap-3 px-4 py-3"
                          style={[
                            index === 0 && styles.todayForecastRow,
                            index < Math.min(weather.daily.length, 5) - 1 &&
                              styles.forecastRowDivider,
                          ]}
                        >
                          <View style={styles.forecastIcon}>
                            {(() => {
                              const ForecastIcon = getWeatherIcon(
                                getWeatherConditionLabel(day.weatherCode),
                              );
                              return (
                                <ForecastIcon
                                  color={colors.primary}
                                  size={21}
                                  strokeWidth={1.7}
                                />
                              );
                            })()}
                          </View>
                          <View style={styles.forecastDay}>
                            <Text
                              numberOfLines={1}
                              style={[
                                styles.forecastDate,
                                index === 0 && styles.todayForecastText,
                              ]}
                            >
                              {formatDate(day.date)}
                            </Text>
                            <Text
                              numberOfLines={1}
                              style={[
                                styles.forecastCondition,
                                index === 0 && styles.todayForecastCondition,
                              ]}
                            >
                              {getWeatherConditionLabel(day.weatherCode)}
                            </Text>
                          </View>
                          <View style={styles.forecastValues}>
                            <Text
                              style={[
                                styles.temperatureRange,
                                index === 0 && styles.todayForecastText,
                              ]}
                            >
                              <Text style={styles.highTemperature}>
                                {formatTemperature(day.maximumTemperature)}
                              </Text>
                              <Text style={styles.lowTemperature}>
                                {' / '}
                                {formatTemperature(day.minimumTemperature)}
                              </Text>
                            </Text>
                            <View style={styles.forecastRain}>
                              <CloudRain color={colors.sageDark} size={12} />
                              <Text style={styles.forecastRainText}>
                                {day.precipitationProbabilityMaximum === null
                                  ? '—'
                                  : `${day.precipitationProbabilityMaximum}%`}
                              </Text>
                            </View>
                          </View>
                        </View>
                      ))}
                    </View>
                  </View>
                  <WeatherAttribution />
                </>
              ) : null}
            </>
          ) : null}
        </>
      )}
    </ScreenLayout>
  );
}

function WeatherMetric({
  icon: Icon,
  label,
  value,
  detail,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <View style={styles.metric}>
      <View style={styles.metricHeading}>
        <Icon color={colors.primary} size={17} strokeWidth={1.8} />
        <Text style={styles.metricLabel}>{label}</Text>
      </View>
      <View style={styles.metricCopy}>
        <Text style={styles.metricValue}>{value}</Text>
        <Text style={styles.metricDetail}>{detail}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  locationPin: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: 'rgba(63,126,82,0.12)',
  },
  errorPanel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(140,81,71,0.18)',
    borderRadius: radii.xl,
    backgroundColor: 'rgba(255,251,246,0.92)',
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  errorIcon: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: 'rgba(140,81,71,0.1)',
  },
  errorCopy: {
    flex: 1,
    gap: 3,
  },
  retryIconButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(63,126,82,0.2)',
    borderRadius: radii.pill,
    backgroundColor: 'rgba(63,126,82,0.1)',
  },
  heroGlow: {
    position: 'absolute',
    top: -88,
    right: -55,
    width: 230,
    height: 230,
    borderRadius: 115,
    backgroundColor: 'rgba(78,139,84,0.22)',
  },
  heroOrb: {
    position: 'absolute',
    right: 34,
    bottom: -50,
    width: 140,
    height: 140,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    borderRadius: 70,
    backgroundColor: 'rgba(78,139,84,0.08)',
  },
  liveLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.leaf,
  },
  heroCondition: {
    marginTop: spacing.xs,
    color: colors.surface,
    fontSize: typography.body,
    fontWeight: '600',
  },
  heroFeelsLike: {
    marginTop: 4,
    color: 'rgba(255,255,255,0.72)',
    fontSize: typography.caption,
  },
  heroWeatherIcon: {
    width: 80,
    height: 80,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroFooter: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.16)',
  },
  heroRangeLabel: {
    color: colors.sageBright,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  heroRangeValue: {
    marginTop: 4,
    color: colors.surface,
    fontSize: typography.small,
    fontWeight: '700',
  },
  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.md,
    rowGap: spacing.lg,
    marginTop: spacing.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.xl,
    backgroundColor: colors.surface,
  },
  metric: {
    flexGrow: 1,
    flexBasis: '43%',
    minWidth: 0,
    gap: spacing.xs,
  },
  metricHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metricCopy: {
    flex: 1,
    minWidth: 0,
  },
  metricLabel: {
    flexShrink: 1,
    color: colors.textMuted,
    fontSize: typography.caption,
  },
  metricValue: {
    marginTop: 2,
    color: colors.forest,
    fontSize: 22,
    fontWeight: '700',
  },
  metricDetail: {
    marginTop: 1,
    color: colors.textMuted,
    fontSize: 10,
  },
  forecastSection: {
    marginTop: spacing.xl,
  },
  forecastTitle: {
    color: colors.forest,
    fontSize: typography.subtitle,
    fontWeight: '700',
  },
  forecastList: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.xl,
    backgroundColor: colors.surface,
  },
  forecastRowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(40,84,60,0.14)',
  },
  todayForecastRow: {
    backgroundColor: 'rgba(63,126,82,0.04)',
  },
  todayForecastText: {
    color: colors.forest,
  },
  forecastIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: 'rgba(63,126,82,0.1)',
  },
  forecastDay: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  todayForecastCondition: {
    color: colors.sageDark,
  },
  forecastRain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  forecastRainText: {
    color: colors.sageDark,
    fontSize: 11,
    fontWeight: '700',
  },
  section: {
    marginTop: spacing.xxl,
  },
  farmName: {
    marginTop: spacing.xs,
    color: colors.surface,
    fontSize: typography.body,
    fontWeight: '700',
    lineHeight: 24,
  },
  locationContext: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
    paddingVertical: 6,
  },
  locationContextText: {
    flex: 1,
    minWidth: 0,
  },
  locationContextTitle: {
    color: colors.text,
    fontSize: typography.caption,
    fontWeight: '700',
  },
  locationContextAccuracy: {
    color: colors.textMuted,
    fontSize: 10,
  },
  heroEyebrow: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
  },
  currentCard: {
    position: 'relative',
    overflow: 'hidden',
    marginTop: spacing.md,
    padding: spacing.xl,
    borderRadius: 26,
    backgroundColor: colors.primary,
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  currentTop: {
    position: 'relative',
    zIndex: 2,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  locationBlock: {
    flex: 1,
    minWidth: 0,
  },
  refreshButton: {
    position: 'relative',
    zIndex: 4,
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.7)',
    borderRadius: 24,
    backgroundColor: 'rgba(249,247,239,0.96)',
  },
  refreshPressed: {
    backgroundColor: colors.sageBright,
  },
  currentHeadline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  currentCondition: {
    flex: 1,
    minWidth: 0,
  },
  currentTemperature: {
    color: colors.surface,
    fontSize: 52,
    lineHeight: 58,
    fontWeight: '700',
    letterSpacing: -2,
  },
  condition: {
    marginTop: spacing.xs,
    color: colors.surface,
    fontSize: typography.body,
    fontWeight: '700',
  },
  feelsLike: {
    marginTop: spacing.xs,
    color: 'rgba(255,255,255,0.7)',
    fontSize: typography.small,
  },
  currentLocation: {
    marginTop: 2,
    color: 'rgba(255,255,255,0.68)',
    fontSize: typography.caption,
  },
  updatedAt: {
    flexShrink: 1,
    color: 'rgba(255,255,255,0.62)',
    fontSize: 11,
  },
  currentDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.16)',
  },
  weatherValue: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },
  valueLabel: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: typography.caption,
  },
  value: {
    color: colors.surface,
    fontSize: typography.small,
    fontWeight: '700',
  },
  forecastHeading: {
    marginBottom: spacing.md,
  },
  forecastSubtitle: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.caption,
  },
  forecastDate: {
    color: colors.text,
    fontSize: typography.caption,
    fontWeight: '700',
  },
  forecastCondition: {
    color: colors.sageDark,
    fontSize: 11,
    fontWeight: '600',
  },
  forecastValues: {
    width: 104,
    alignItems: 'flex-end',
  },
  temperatureRange: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  highTemperature: {
    color: colors.text,
    fontWeight: '700',
  },
  lowTemperature: {
    color: colors.textMuted,
    fontWeight: '500',
  },
  loadingCard: {
    minHeight: 96,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    marginTop: spacing.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.88)',
    borderRadius: radii.xl,
    backgroundColor: 'rgba(255,252,247,0.88)',
  },
  mutedText: {
    flexShrink: 1,
    color: colors.textMuted,
    fontSize: typography.small,
    lineHeight: 20,
  },
  messageCard: {
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: 'rgba(140, 81, 71, 0.2)',
    borderRadius: radii.xl,
    backgroundColor: 'rgba(255,252,247,0.92)',
  },
  errorHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  errorTitle: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  errorText: {
    color: colors.danger,
    fontSize: typography.small,
    lineHeight: 21,
  },
  actionButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.primarySoft,
  },
  actionText: {
    color: colors.primary,
    fontSize: typography.caption,
    fontWeight: '700',
  },
  actionPressed: {
    backgroundColor: colors.sage,
  },
  disabled: {
    opacity: 0.6,
  },
  emptyState: {
    paddingTop: spacing.xs,
  },
});

export default WeatherScreen;
