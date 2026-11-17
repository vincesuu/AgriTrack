import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  ActivityIndicator,
  Pressable,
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
import RecordList, { RecordListRow } from '../components/RecordList';
import ScreenLayout from '../components/ScreenLayout';
import SectionHeading from '../components/SectionHeading';
import FeatureIcon from '../components/FeatureIcon';
import {
  getBoholCoordinates,
  type Coordinates,
} from '../constants/boholCoordinates';
import { colors, radii, spacing, typography } from '../constants/theme';
import { getFarms } from '../services/farmService';
import {
  getFarmWeather,
  type FarmWeather,
} from '../services/weatherService';
import type { FarmRecord } from '../types/farm';
import { getWeatherConditionLabel } from '../utils/weather';

type WeatherLocation = {
  coordinates: Coordinates;
  accuracyLabel: string;
};

function resolveWeatherLocation(
  farm: Pick<FarmRecord, 'latitude' | 'longitude' | 'municipality'>,
): WeatherLocation | null {
  const { latitude, longitude } = farm;
  if (
    typeof latitude === 'number' &&
    Number.isFinite(latitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    typeof longitude === 'number' &&
    Number.isFinite(longitude) &&
    longitude >= -180 &&
    longitude <= 180
  ) {
    return {
      coordinates: { latitude, longitude },
      accuracyLabel: 'Using saved farm coordinates',
    };
  }

  const coordinates = getBoholCoordinates(farm.municipality);
  if (!coordinates) {
    return null;
  }
  return {
    coordinates,
    accuracyLabel: `Using approximate location for ${farm.municipality}, Bohol`,
  };
}

function formatTemperature(value: number): string {
  return `${Math.round(value)}°C`;
}

function formatDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  const localDate = new Date(year, month - 1, day);
  return new Intl.DateTimeFormat('en-PH', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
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
    case 'Rain':
      return CloudRain;
    case 'Thunderstorm':
      return CloudLightning;
    case 'Overcast':
    case 'Fog':
    case 'Snow':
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
  const selectedFarmLatitude = selectedFarm?.latitude;
  const selectedFarmLongitude = selectedFarm?.longitude;
  const selectedFarmMunicipality = selectedFarm?.municipality;
  const weatherLocation = useMemo(
    () =>
      selectedFarmLatitude !== undefined &&
      selectedFarmLongitude !== undefined &&
      selectedFarmMunicipality !== undefined
        ? resolveWeatherLocation({
            latitude: selectedFarmLatitude,
            longitude: selectedFarmLongitude,
            municipality: selectedFarmMunicipality,
          })
        : null,
    [selectedFarmLatitude, selectedFarmLongitude, selectedFarmMunicipality],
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

    let isActive = true;
    setWeather(null);
    setWeatherError(null);
    setIsLoadingWeather(true);

    getFarmWeather(weatherLocation.coordinates)
      .then(result => {
        if (isActive) {
          setWeather(result);
        }
      })
      .catch(() => {
        if (isActive) {
          setWeatherError(
            'Weather could not be loaded. Check your internet connection and try again.',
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
                <FeatureIcon icon={MapPin} size={38} iconSize={17} />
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
                <View style={styles.messageCard}>
                  <View style={styles.errorHeading}>
                    <Cloud color={colors.danger} size={20} strokeWidth={1.9} />
                    <Text style={styles.errorTitle}>Weather unavailable</Text>
                  </View>
                  <Text accessibilityRole="alert" style={styles.errorText}>
                    {weatherError}
                  </Text>
                  {weatherLocation ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Retry loading weather"
                      onPress={() =>
                        setRefreshVersion(current => current + 1)
                      }
                      style={({ pressed }) => [
                        styles.actionButton,
                        pressed && styles.actionPressed,
                      ]}>
                      <RefreshCw
                        color={colors.primary}
                        size={16}
                        strokeWidth={2}
                      />
                      <Text style={styles.actionText}>Try again</Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : weather ? (
                <>
                  <View style={styles.currentCard}>
                    <View style={styles.currentTop}>
                      <View style={styles.locationBlock}>
                        <Text style={styles.heroEyebrow}>CURRENT CONDITIONS</Text>
                        <Text style={styles.farmName}>
                          {selectedFarm.farm_name}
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
                          color={colors.surface}
                          size={17}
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
                        <Text style={styles.condition}>
                          {getWeatherConditionLabel(weather.current.weatherCode)}
                        </Text>
                        <Text style={styles.feelsLike}>
                          Feels like{' '}
                          {formatTemperature(weather.current.apparentTemperature)}
                        </Text>
                      </View>
                      {(() => {
                        const ConditionIcon = getWeatherIcon(
                          getWeatherConditionLabel(weather.current.weatherCode),
                        );
                        return (
                          <FeatureIcon
                            icon={ConditionIcon}
                            size={76}
                            iconSize={54}
                          />
                        );
                      })()}
                    </View>
                    <View style={styles.currentDetails}>
                      <WeatherValue
                        icon={Droplets}
                        label="Humidity"
                        value={`${weather.current.relativeHumidity}%`}
                      />
                      <WeatherValue
                        icon={Thermometer}
                        label="Rain"
                        value={`${weather.current.precipitation} mm`}
                      />
                      <WeatherValue
                        icon={Wind}
                        label="Wind"
                        value={`${weather.current.windSpeed} km/h`}
                      />
                    </View>
                  </View>

                  <View style={styles.section}>
                    <View style={styles.forecastHeading}>
                      <View>
                        <SectionHeading title="5-day forecast" />
                        <Text style={styles.forecastSubtitle}>
                          Daily outlook for {selectedFarm.municipality}
                        </Text>
                      </View>
                    </View>
                    <RecordList variant="glass">
                      {weather.daily.map((day, index) => (
                        <RecordListRow
                          key={day.date}
                          isLast={index === weather.daily.length - 1}>
                          <View style={styles.forecastRow}>
                            {(() => {
                              const ForecastIcon = getWeatherIcon(
                                getWeatherConditionLabel(day.weatherCode),
                              );
                              return (
                                <FeatureIcon
                                  icon={ForecastIcon}
                                  size={40}
                                  iconSize={20}
                                />
                              );
                            })()}
                            <View style={styles.forecastMain}>
                              <Text style={styles.forecastDate}>
                                {formatDate(day.date)}
                              </Text>
                              <Text
                                numberOfLines={1}
                                style={styles.forecastCondition}>
                                {getWeatherConditionLabel(day.weatherCode)}
                              </Text>
                              <Text style={styles.forecastRain}>
                                {day.precipitationSum} mm rain
                                {day.precipitationProbabilityMaximum === null
                                  ? ''
                                  : ` · ${day.precipitationProbabilityMaximum}% chance`}
                              </Text>
                            </View>
                            <View style={styles.forecastValues}>
                              <Text
                                numberOfLines={1}
                                style={styles.temperatureRange}>
                                <Text style={styles.highTemperature}>
                                  {formatTemperature(day.maximumTemperature)}
                                </Text>
                                <Text style={styles.lowTemperature}>
                                  {'  '}{formatTemperature(day.minimumTemperature)}
                                </Text>
                              </Text>
                            </View>
                          </View>
                        </RecordListRow>
                      ))}
                    </RecordList>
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

function WeatherValue({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Droplets;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.weatherValue}>
      <FeatureIcon icon={Icon} size={30} iconSize={15} />
      <Text style={styles.valueLabel}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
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
    gap: spacing.md,
    marginTop: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
  },
  locationContextText: {
    flex: 1,
    minWidth: 0,
  },
  locationContextTitle: {
    color: colors.text,
    fontSize: typography.small,
    fontWeight: '700',
  },
  locationContextAccuracy: {
    marginTop: 2,
    color: colors.textMuted,
    fontSize: typography.caption,
    lineHeight: 17,
  },
  heroEyebrow: {
    color: colors.sageDark,
    fontSize: typography.caption,
    fontWeight: '700',
    letterSpacing: 1,
  },
  currentCard: {
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.xl,
    backgroundColor: colors.surface,
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 1,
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
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
  },
  refreshPressed: {
    backgroundColor: colors.primaryDark,
  },
  currentHeadline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  currentCondition: {
    flex: 1,
    minWidth: 0,
  },
  currentTemperature: {
    color: colors.text,
    fontSize: 64,
    lineHeight: 72,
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
  currentDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.lg,
    paddingTop: spacing.md,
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
    minHeight: 52,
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
    minHeight: 130,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.xl,
    backgroundColor: colors.surface,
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
    borderColor: 'rgba(140, 81, 71, 0.16)',
    borderRadius: radii.xl,
    backgroundColor: colors.surface,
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
