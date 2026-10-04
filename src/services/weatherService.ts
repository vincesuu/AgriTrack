import type { Coordinates } from '../constants/boholCoordinates';

export type CurrentWeather = {
  temperature: number;
  apparentTemperature: number;
  relativeHumidity: number;
  precipitation: number;
  weatherCode: number;
  windSpeed: number;
};

export type DailyForecast = {
  date: string;
  weatherCode: number;
  maximumTemperature: number;
  minimumTemperature: number;
  precipitationSum: number;
  precipitationProbabilityMaximum: number | null;
};

export type FarmWeather = {
  current: CurrentWeather;
  daily: DailyForecast[];
};

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null;
}

function getNumber(record: UnknownRecord, key: string): number {
  const value = record[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error('Weather data is incomplete. Please try again.');
  }
  return value;
}

function getNumberArray(
  record: UnknownRecord,
  key: string,
): number[] {
  const value = record[key];
  if (!Array.isArray(value)) {
    throw new Error('Weather data is incomplete. Please try again.');
  }
  return value.map(item => {
    if (typeof item !== 'number' || !Number.isFinite(item)) {
      throw new Error('Weather data is incomplete. Please try again.');
    }
    return item;
  });
}

function getNullableNumberArray(
  record: UnknownRecord,
  key: string,
): Array<number | null> {
  const value = record[key];
  if (!Array.isArray(value)) {
    throw new Error('Weather data is incomplete. Please try again.');
  }
  return value.map(item => {
    if (item === null) {
      return null;
    }
    if (typeof item !== 'number' || !Number.isFinite(item)) {
      throw new Error('Weather data is incomplete. Please try again.');
    }
    return item;
  });
}

function getDateArray(record: UnknownRecord, key: string): string[] {
  const value = record[key];
  if (
    !Array.isArray(value) ||
    !value.every(
      item => typeof item === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item),
    )
  ) {
    throw new Error('Weather data is incomplete. Please try again.');
  }
  return value;
}

function parseWeatherResponse(value: unknown): FarmWeather {
  if (!isRecord(value) || !isRecord(value.current) || !isRecord(value.daily)) {
    throw new Error('Weather data is incomplete. Please try again.');
  }

  const current = value.current;
  const currentWeather: CurrentWeather = {
    temperature: getNumber(current, 'temperature_2m'),
    apparentTemperature: getNumber(current, 'apparent_temperature'),
    relativeHumidity: getNumber(current, 'relative_humidity_2m'),
    precipitation: getNumber(current, 'precipitation'),
    weatherCode: getNumber(current, 'weather_code'),
    windSpeed: getNumber(current, 'wind_speed_10m'),
  };

  const daily = value.daily;
  const dates = getDateArray(daily, 'time');
  const weatherCodes = getNumberArray(daily, 'weather_code');
  const maximumTemperatures = getNumberArray(daily, 'temperature_2m_max');
  const minimumTemperatures = getNumberArray(daily, 'temperature_2m_min');
  const precipitationSums = getNumberArray(daily, 'precipitation_sum');
  const precipitationProbabilities = getNullableNumberArray(
    daily,
    'precipitation_probability_max',
  );

  const arrays = [
    weatherCodes,
    maximumTemperatures,
    minimumTemperatures,
    precipitationSums,
    precipitationProbabilities,
  ];
  if (
    dates.length === 0 ||
    arrays.some(values => values.length !== dates.length)
  ) {
    throw new Error('Weather data is incomplete. Please try again.');
  }

  const dailyForecast: DailyForecast[] = dates.map((date, index) => {
    const weatherCode = weatherCodes[index];
    const maximumTemperature = maximumTemperatures[index];
    const minimumTemperature = minimumTemperatures[index];
    const precipitationSum = precipitationSums[index];
    const precipitationProbabilityMaximum = precipitationProbabilities[index];
    if (
      weatherCode === undefined ||
      maximumTemperature === undefined ||
      minimumTemperature === undefined ||
      precipitationSum === undefined ||
      precipitationProbabilityMaximum === undefined
    ) {
      throw new Error('Weather data is incomplete. Please try again.');
    }
    return {
      date,
      weatherCode,
      maximumTemperature,
      minimumTemperature,
      precipitationSum,
      precipitationProbabilityMaximum,
    };
  });

  return { current: currentWeather, daily: dailyForecast };
}

function isValidCoordinate(coordinate: Coordinates): boolean {
  return (
    Number.isFinite(coordinate.latitude) &&
    coordinate.latitude >= -90 &&
    coordinate.latitude <= 90 &&
    Number.isFinite(coordinate.longitude) &&
    coordinate.longitude >= -180 &&
    coordinate.longitude <= 180
  );
}

export async function getFarmWeather(
  coordinates: Coordinates,
): Promise<FarmWeather> {
  if (!isValidCoordinate(coordinates)) {
    throw new Error('A valid farm location is required to load weather.');
  }

  const query = new URLSearchParams({
    latitude: String(coordinates.latitude),
    longitude: String(coordinates.longitude),
    current:
      'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m',
    daily:
      'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max',
    forecast_days: '5',
    timezone: 'Asia/Manila',
  });

  let response: Response;
  try {
    response = await fetch(
      `https://api.open-meteo.com/v1/forecast?${query.toString()}`,
    );
  } catch {
    throw new Error(
      'Weather could not be loaded. Check your internet connection and try again.',
    );
  }

  if (!response.ok) {
    throw new Error(
      'Weather service is temporarily unavailable. Please try again.',
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('Weather data could not be read. Please try again.');
  }

  return parseWeatherResponse(payload);
}
