import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Cloud,
  CloudDrizzle,
  CloudLightning,
  CloudRain,
  CloudSun,
  Droplets,
  MapPin,
  RefreshCw,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react-native';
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
import { getWeatherConditionLabel } from '../utils/weather';

type WeatherLocation = {
  coordinates: Coordinates;
  accuracyLabel: string;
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
    accuracyLabel: 'Approximate municipality-level location',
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
  const [farms, setFarms] = useState<FarmRecord[]>([]);
  const [selectedFarmId, setSelectedFarmId] = useState<string | null>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [isLoadingFarms, setIsLoadingFarms] = useState(true);
  const [farmLoadError, setFarmLoadError] = useState<string | null>(null);
  const [weather, setWeather] = useState<FarmWeather | null>(null);
  const [isLoadingWeather, setIsLoadingWeather] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [showingSavedFarms, setShowingSavedFarms] = useState(false);
  const hasLoadedFarmsRef = useRef(false);

  const loadFarms = useCallback(async (isActive: () => boolean) => {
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
                : (cached.data[0]?.id ?? null),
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
            : (loadedFarms[0]?.id ?? null),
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
      loadFarms(() => isActive);
      return () => {
        isActive = false;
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

  useEffect(() => {
    if (
      !isFocused ||
      isLoadingFarms ||
      farmLoadError ||
      !selectedFarmId ||
      !weatherLocation
    ) {
      setWeather(null);
      setIsLoadingWeather(false);
      setWeatherError(
        selectedFarmId && !weatherLocation
          ? 'This farm has no valid coordinates and its municipality could not be matched to a Bohol location.'
          : null,
      );
      return;
    }

    setWeather(null);
    setWeatherError(null);
    setIsLoadingWeather(true);
    const request = new AbortController();
    let isActive = true;

    getFarmWeather(weatherLocation.coordinates, request.signal)
      .then(result => {
        if (isActive) {
          setWeather(result);
        }
      })
      .catch(error => {
        if (isActive) {
          setWeatherError(
            error instanceof Error
              ? error.message
              : 'Weather could not be loaded. Check your internet connection and try again.',
          );
        }
      })
      .finally(() => {
        if (isActive) {
          setIsLoadingWeather(false);
        }
      });

    return () => {
      isActive = false;
      request.abort();
    };
  }, [
    farmLoadError,
    isFocused,
    isLoadingFarms,
    refreshVersion,
    selectedFarmId,
    weatherLocation,
  ]);

  const retryFarms = () => {
    loadFarms(() => true);
  };

  return (
    <ScreenLayout
      variant="weather"
      title="Weather"
      subtitle="Live conditions and a five-day outlook for your farm.">
      <CachedDataNotice
        visible={showingSavedFarms}
        message="Couldn't refresh farms — showing saved farm list"
        variant="prominent"
      />
      {isLoadingFarms ? (
        <View style={styles.loadingCard}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.mutedText}>Loading your farms…</Text>
        </View>
      ) : farmLoadError ? (
        <View style={styles.messageCard}>
          <Text accessibilityRole="alert" style={styles.errorText}>
            {farmLoadError}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={retryFarms}
            style={styles.actionButton}>
            <Text style={styles.actionText}>Try again</Text>
          </Pressable>
        </View>
      ) : farms.length === 0 ? (
        <View style={styles.emptyState}>
          <EmptyState
            title="No farms added yet"
            description="Create a farm first to see its current weather and forecast."
          />
        </View>
      ) : (
        <>
          <FarmSelector
            farms={farms}
            selectedFarmId={selectedFarmId}
            onSelect={setSelectedFarmId}
            variant="weather"
          />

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
              {isLoadingWeather ? (
                <View style={styles.loadingCard}>
                  <ActivityIndicator color={colors.primary} />
                  <Text style={styles.mutedText}>
                    Loading live weather for {selectedFarm.municipality}…
                  </Text>
                </View>
              ) : weatherError ? (
                <View style={styles.errorPanel}>
                  <View style={styles.errorIcon}>
                    <Cloud color={colors.danger} size={20} strokeWidth={1.9} />
                  </View>
                  <View style={styles.errorCopy}>
                    <Text style={styles.errorTitle}>Forecast didn’t update</Text>
                    <Text accessibilityRole="alert" style={styles.errorText}>
                      Check your connection, then try again.
                    </Text>
                    {__DEV__ ? (
                      <Text style={styles.technicalError}>{weatherError}</Text>
                    ) : null}
                  </View>
                  {weatherLocation ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Retry loading weather"
                      onPress={() =>
                        setRefreshVersion(current => current + 1)
                      }
                      style={({ pressed }) => [
                        styles.retryIconButton,
                        pressed && styles.actionPressed,
                      ]}>
                      <RefreshCw
                        color={colors.primary}
                        size={17}
                        strokeWidth={2}
                      />
                    </Pressable>
                  ) : null}
                </View>
              ) : weather ? (
                <>
                  <View style={styles.heroCard}>
                    <View pointerEvents="none" style={styles.heroGlow} />
                    <View pointerEvents="none" style={styles.heroOrb} />
                    <View style={styles.currentTop}>
                      <View style={styles.locationBlock}>
                        <View style={styles.liveLabel}>
                          <View style={styles.liveDot} />
                          <Text style={styles.heroEyebrow}>FIELD CONDITIONS</Text>
                        </View>
                        <Text style={styles.farmName} numberOfLines={1}>
                          {selectedFarm.farm_name}
                        </Text>
                        <Text style={styles.currentLocation}>
                          {selectedFarm.municipality}, Bohol
                        </Text>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Refresh weather"
                        accessibilityState={{ disabled: isLoadingWeather }}
                        disabled={isLoadingWeather}
                        onPress={() =>
                          setRefreshVersion(current => current + 1)
                        }
                        style={({ pressed }) => [
                          styles.refreshButton,
                          pressed && styles.refreshPressed,
                          isLoadingWeather && styles.disabled,
                        ]}>
                        <RefreshCw
                          color={colors.primary}
                          size={16}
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
                          style={styles.currentTemperature}>
                          {formatTemperature(weather.current.temperature)}
                        </Text>
                        <Text style={styles.heroCondition}>
                          {getWeatherConditionLabel(weather.current.weatherCode)}
                        </Text>
                        <Text style={styles.heroFeelsLike}>
                          Feels like{' '}
                          {formatTemperature(weather.current.apparentTemperature)}
                        </Text>
                      </View>
                      <View style={styles.heroWeatherIcon}>
                        {(() => {
                          const ConditionIcon = getWeatherIcon(
                            getWeatherConditionLabel(weather.current.weatherCode),
                          );
                          return (
                            <ConditionIcon
                              color={colors.primary}
                              size={76}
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
                          H {formatTemperature(weather.daily[0]?.maximumTemperature ?? weather.current.temperature)}
                          {'   '}
                          L {formatTemperature(weather.daily[0]?.minimumTemperature ?? weather.current.temperature)}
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
                          : `${weather.daily[0]?.precipitationProbabilityMaximum ?? '—'}%`
                      }
                      detail="Today"
                    />
                  </View>

                  <View style={styles.forecastSection}>
                    <View style={styles.forecastHeading}>
                      <View>
                        <Text style={styles.forecastTitle}>Five-day outlook</Text>
                        <Text style={styles.forecastSubtitle}>
                          Daily forecast · {selectedFarm.municipality}
                        </Text>
                      </View>
                    </View>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.forecastRail}>
                      {weather.daily.map((day, index) => (
                        <View
                          key={day.date}
                          accessible
                          accessibilityLabel={`Forecast day: ${formatDate(day.date)}`}
                          style={[
                            styles.forecastCard,
                            index === 0 && styles.todayForecastCard,
                          ]}>
                          <Text
                            style={[
                              styles.forecastDate,
                              index === 0 && styles.todayForecastText,
                            ]}>
                            {formatDate(day.date).split(' · ')[0]}
                          </Text>
                          <View
                            style={[
                              styles.forecastIcon,
                              index === 0 && styles.todayForecastIcon,
                            ]}>
                            {(() => {
                              const ForecastIcon = getWeatherIcon(
                                getWeatherConditionLabel(day.weatherCode),
                              );
                              return (
                                <ForecastIcon
                                  color={index === 0 ? colors.surface : colors.primary}
                                  size={25}
                                  strokeWidth={1.6}
                                />
                              );
                            })()}
                          </View>
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.forecastCondition,
                              index === 0 && styles.todayForecastText,
                            ]}>
                            {getWeatherConditionLabel(day.weatherCode)}
                          </Text>
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.temperatureRange,
                              index === 0 && styles.todayForecastText,
                            ]}>
                            {formatTemperature(day.maximumTemperature)}
                            <Text
                              style={[
                                styles.lowTemperature,
                                index === 0 && styles.todayForecastLow,
                              ]}>
                              {' '}{formatTemperature(day.minimumTemperature)}
                            </Text>
                          </Text>
                          <View
                            style={[
                              styles.rainChance,
                              index === 0 && styles.todayRainChance,
                            ]}>
                            <CloudRain
                              color={index === 0 ? colors.surface : colors.sageDark}
                              size={12}
                            />
                            <Text
                              style={[
                                styles.rainChanceText,
                                index === 0 && styles.todayForecastText,
                              ]}>
                              {day.precipitationProbabilityMaximum === null
                                ? '—'
                                : `${day.precipitationProbabilityMaximum}%`}
                            </Text>
                          </View>
                        </View>
                      ))}
                    </ScrollView>
                  </View>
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
    <View style={styles.metricCard}>
      <View style={styles.metricIcon}>
        <Icon color={colors.primary} size={17} strokeWidth={1.8} />
      </View>
      <View style={styles.metricCopy}>
        <Text style={styles.metricLabel}>{label}</Text>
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
  technicalError: {
    marginTop: 2,
    color: colors.textMuted,
    fontSize: 10,
    lineHeight: 14,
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
  heroCard: {
    position: 'relative',
    overflow: 'hidden',
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.88)',
    borderRadius: 26,
    backgroundColor: 'rgba(236,245,232,0.94)',
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 9 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 4,
  },
  heroGlow: {
    position: 'absolute',
    top: -88,
    right: -55,
    width: 230,
    height: 230,
    borderRadius: 115,
    backgroundColor: 'rgba(255,255,255,0.46)',
  },
  heroOrb: {
    position: 'absolute',
    right: 34,
    bottom: -50,
    width: 140,
    height: 140,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
    borderRadius: 70,
    backgroundColor: 'rgba(129,166,118,0.08)',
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
    backgroundColor: colors.primary,
  },
  heroCondition: {
    marginTop: spacing.xs,
    color: colors.forest,
    fontSize: 18,
    fontWeight: '700',
  },
  heroFeelsLike: {
    marginTop: 4,
    color: colors.textMuted,
    fontSize: typography.small,
  },
  heroWeatherIcon: {
    width: 94,
    height: 94,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.7)',
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.46)',
  },
  heroFooter: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(40,84,60,0.16)',
  },
  heroRangeLabel: {
    color: colors.sageDark,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  heroRangeValue: {
    marginTop: 4,
    color: colors.forest,
    fontSize: typography.small,
    fontWeight: '700',
  },
  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  metricCard: {
    width: '48%',
    minHeight: 92,
    flexGrow: 1,
    flexBasis: '43%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
    borderRadius: radii.xl,
    backgroundColor: 'rgba(255,252,247,0.78)',
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.055,
    shadowRadius: 9,
    elevation: 2,
  },
  metricIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: 'rgba(63,126,82,0.12)',
  },
  metricCopy: {
    flex: 1,
    minWidth: 0,
  },
  metricLabel: {
    color: colors.textMuted,
    fontSize: typography.caption,
  },
  metricValue: {
    marginTop: 2,
    color: colors.forest,
    fontSize: typography.subtitle,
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
  forecastRail: {
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    paddingRight: spacing.sm,
  },
  forecastCard: {
    width: 112,
    minHeight: 170,
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
    borderRadius: radii.xl,
    backgroundColor: 'rgba(255,252,247,0.82)',
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 9,
    elevation: 2,
  },
  todayForecastCard: {
    borderColor: 'rgba(45,105,66,0.88)',
    backgroundColor: colors.primary,
  },
  todayForecastText: {
    color: colors.surface,
  },
  forecastIcon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
    borderRadius: radii.lg,
    backgroundColor: 'rgba(63,126,82,0.1)',
  },
  todayForecastIcon: {
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  todayForecastLow: {
    color: 'rgba(255,255,255,0.72)',
  },
  rainChance: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: spacing.sm,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(63,126,82,0.1)',
  },
  todayRainChance: {
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  rainChanceText: {
    color: colors.sageDark,
    fontSize: typography.caption,
    fontWeight: '700',
  },
  section: {
    marginTop: spacing.xxl,
  },
  farmName: {
    marginTop: spacing.xs,
    color: colors.text,
    fontSize: typography.subtitle,
    fontWeight: '700',
    lineHeight: 24,
  },
  locationContext: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.78)',
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,252,247,0.62)',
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
    color: colors.sageDark,
    fontSize: typography.caption,
    fontWeight: '700',
    letterSpacing: 1,
  },
  currentCard: {
    marginTop: spacing.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
    borderRadius: radii.xl,
    backgroundColor: 'rgba(255,252,247,0.91)',
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 3,
  },
  currentTop: {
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
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.8)',
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.65)',
  },
  refreshPressed: {
    backgroundColor: 'rgba(255,255,255,0.9)',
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
    color: colors.text,
    fontSize: 58,
    lineHeight: 64,
    fontWeight: '700',
    letterSpacing: -2,
  },
  condition: {
    marginTop: spacing.xs,
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  feelsLike: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.small,
  },
  currentLocation: {
    marginTop: 2,
    color: colors.textMuted,
    fontSize: typography.caption,
  },
  updatedAt: {
    marginTop: spacing.md,
    color: colors.textMuted,
    fontSize: typography.caption,
    textAlign: 'right',
  },
  currentDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  weatherValue: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },
  valueLabel: {
    color: colors.textMuted,
    fontSize: typography.caption,
  },
  value: {
    color: colors.text,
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
  forecastRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 62,
    paddingVertical: spacing.xs,
  },
  forecastList: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.88)',
    borderRadius: radii.xl,
    backgroundColor: 'rgba(255,252,247,0.88)',
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 2,
  },
  forecastItem: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(40,84,60,0.12)',
  },
  forecastItemLast: {
    borderBottomWidth: 0,
  },
  forecastMain: {
    flex: 1,
    minWidth: 0,
  },
  forecastDate: {
    color: colors.text,
    fontSize: typography.small,
    fontWeight: '700',
  },
  forecastCondition: {
    marginTop: 2,
    color: colors.sageDark,
    fontSize: typography.caption,
    fontWeight: '600',
  },
  forecastRain: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.caption,
    lineHeight: 17,
  },
  forecastSun: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: 4,
  },
  sunTime: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  sunText: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  forecastValues: {
    maxWidth: 110,
    alignItems: 'flex-end',
  },
  temperatureRange: {
    color: colors.text,
    fontSize: typography.small,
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
