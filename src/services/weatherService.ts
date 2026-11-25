import type { Coordinates } from '../constants/boholCoordinates';

export type CurrentWeather = {
  updatedAt: string;
  temperature: number;
  apparentTemperature: number;
  relativeHumidity: number;
  precipitation: number;
  weatherCode: number;
  windSpeed: number;
};

export type DailyForecast = {
  date: string;
  sunrise: string;
  sunset: string;
  weatherCode: number;
  maximumTemperature: number;
  minimumTemperature: number;
  maximumWindSpeed: number;
  precipitationSum: number;
  precipitationProbabilityMaximum: number | null;
};

export type FarmWeather = {
  current: CurrentWeather;
  daily: DailyForecast[];
};

type UnknownRecord = Record<string, unknown>;

const WEATHER_REQUEST_TIMEOUT_MS = 15_000;
const WEATHER_RETRY_DELAY_MS = 500;

type InFlightWeatherRequest = {
  promise: Promise<FarmWeather>;
  controller: AbortController;
  subscribers: number;
};

const recentWeather = new Map<string, { data: FarmWeather; savedAt: number }>();

const inFlightWeatherRequests = new Map<string, InFlightWeatherRequest>();

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null;
}

function getNumber(record: UnknownRecord, key: string): number {
  const value = record[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Weather response field "${key}" is missing or invalid.`);
  }
  return value;
}

function getNumberArray(record: UnknownRecord, key: string): number[] {
  const value = record[key];
  if (!Array.isArray(value)) {
    throw new Error(`Weather response field "${key}" is missing or invalid.`);
  }
  return value.slice(0, 5).map(item => {
    if (typeof item !== 'number' || !Number.isFinite(item)) {
      throw new Error(`Weather response field "${key}" contains invalid data.`);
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
    throw new Error(`Weather response field "${key}" is missing or invalid.`);
  }
  return value.slice(0, 5).map(item => {
    if (item === null) {
      return null;
    }
    if (typeof item !== 'number' || !Number.isFinite(item)) {
      throw new Error(`Weather response field "${key}" contains invalid data.`);
    }
    return item;
  });
}

function getDateArray(record: UnknownRecord, key: string): string[] {
  const value = record[key];
  if (
    !Array.isArray(value) ||
    !value
      .slice(0, 5)
      .every(item => typeof item === 'string' && item.length > 0)
  ) {
    throw new Error(`Weather response field "${key}" is missing or invalid.`);
  }
  return value;
}

function getStringArray(record: UnknownRecord, key: string): string[] {
  const value = record[key];
  if (
    !Array.isArray(value) ||
    !value
      .slice(0, 5)
      .every(item => typeof item === 'string' && item.length > 0)
  ) {
    throw new Error(`Weather response field "${key}" is missing or invalid.`);
  }
  return value;
}

export function getPhilippineDateString(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find(value => value.type === type)?.value;
  const year = part('year');
  const month = part('month');
  const day = part('day');
  if (!year || !month || !day) {
    throw new Error('Could not determine the Philippine date.');
  }
  return `${year}-${month}-${day}`;
}

function parseWeatherResponse(value: unknown): FarmWeather {
  if (!isRecord(value) || !isRecord(value.current) || !isRecord(value.daily)) {
    throw new Error('Weather response is missing current or daily data.');
  }

  const current = value.current;
  const updatedAt = current.time;
  if (typeof updatedAt !== 'string' || updatedAt.length === 0) {
    throw new Error('Weather response field "current.time" is missing.');
  }
  const currentWeather: CurrentWeather = {
    updatedAt,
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
  const maximumWindSpeeds = getNumberArray(daily, 'wind_speed_10m_max');
  const precipitationSums = getNumberArray(daily, 'precipitation_sum');
  const sunrises = getStringArray(daily, 'sunrise');
  const sunsets = getStringArray(daily, 'sunset');
  const precipitationProbabilities = getNullableNumberArray(
    daily,
    'precipitation_probability_max',
  );

  const arrays: ReadonlyArray<readonly unknown[]> = [
    weatherCodes,
    maximumTemperatures,
    minimumTemperatures,
    maximumWindSpeeds,
    precipitationSums,
    sunrises,
    sunsets,
    precipitationProbabilities,
  ];
  if (dates.length < 5) {
    throw new Error('Weather response contains fewer than five forecast days.');
  }
  if (arrays.some(values => values.length < 5)) {
    throw new Error('Weather response contains incomplete forecast arrays.');
  }

  const dailyForecast: DailyForecast[] = dates
    .slice(0, 5)
    .map((date, index) => {
      const weatherCode = weatherCodes[index];
      const maximumTemperature = maximumTemperatures[index];
      const minimumTemperature = minimumTemperatures[index];
      const maximumWindSpeed = maximumWindSpeeds[index];
      const precipitationSum = precipitationSums[index];
      const precipitationProbabilityMaximum = precipitationProbabilities[index];
      const sunrise = sunrises[index];
      const sunset = sunsets[index];
      if (
        weatherCode === undefined ||
        maximumTemperature === undefined ||
        minimumTemperature === undefined ||
        maximumWindSpeed === undefined ||
        precipitationSum === undefined ||
        precipitationProbabilityMaximum === undefined ||
        sunrise === undefined ||
        sunset === undefined
      ) {
        throw new Error(
          `Weather response contains invalid forecast data at day ${
            index + 1
          }.`,
        );
      }
      return {
        date,
        sunrise,
        sunset,
        weatherCode,
        maximumTemperature,
        minimumTemperature,
        maximumWindSpeed,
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

function isTransientNetworkError(error: unknown): error is TypeError {
  return (
    error instanceof TypeError &&
    /^Network request failed\b/i.test(error.message)
  );
}

function createAbortError(): Error {
  const error = new Error('Weather request was aborted.');
  error.name = 'AbortError';
  return error;
}

function waitBeforeRetry(signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(createAbortError());
  }

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', handleAbort);
      resolve();
    }, WEATHER_RETRY_DELAY_MS);

    const handleAbort = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', handleAbort);
      reject(createAbortError());
    };

    signal?.addEventListener('abort', handleAbort, { once: true });
  });
}

async function fetchFarmWeather(
  coordinates: Coordinates,
  signal: AbortSignal | undefined,
): Promise<FarmWeather> {
  const query = new URLSearchParams({
    latitude: String(coordinates.latitude),
    longitude: String(coordinates.longitude),
    current:
      'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m',
    daily:
      'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,sunrise,sunset',
    forecast_days: '5',
    timezone: 'Asia/Manila',
    temperature_unit: 'celsius',
    wind_speed_unit: 'kmh',
  });
  const url = `https://api.open-meteo.com/v1/forecast?${query.toString()}`;

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    if (signal?.aborted) {
      throw createAbortError();
    }

    const controller = new AbortController();
    let timedOut = false;
    const abortFromCaller = () => {
      controller.abort();
    };
    signal?.addEventListener('abort', abortFromCaller, { once: true });
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, WEATHER_REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) {
        throw new Error(
          `Weather service returned HTTP ${response.status}${
            response.statusText ? ` ${response.statusText}` : ''
          }.`,
        );
      }
      let payload: unknown;
      try {
        payload = await response.json();
      } catch (error) {
        if (controller.signal.aborted) {
          throw error;
        }
        throw new Error(
          `Weather response JSON could not be parsed${
            error instanceof Error ? `: ${error.message}` : ''
          }.`,
        );
      }
      return parseWeatherResponse(payload);
    } catch (error) {
      if (signal?.aborted) {
        throw error;
      }
      if (timedOut) {
        const timeoutError = new Error(
          'Weather request timed out. Check your connection and try again.',
        );
        throw timeoutError;
      }
      if (isTransientNetworkError(error) && attempt === 1) {
        await waitBeforeRetry(signal);
        continue;
      }
      if (error instanceof TypeError) {
        throw new Error(
          `Network request failed${
            error.message ? `: ${error.message}` : ''
          }. Check your internet connection and try again.`,
        );
      }
      throw error;
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', abortFromCaller);
    }
  }

  throw new Error('Weather request failed after one retry.');
}

// Each consumer owns its cancellation; leaving Home must not cancel Weather.
function subscribeToWeather(
  request: InFlightWeatherRequest,
  signal?: AbortSignal,
): Promise<FarmWeather> {
  request.subscribers += 1;
  return new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      settled = true;
      signal?.removeEventListener('abort', handleAbort);
      request.subscribers -= 1;
    };
    const handleAbort = () => {
      if (settled) {
        return;
      }
      cleanup();
      reject(createAbortError());
      if (request.subscribers === 0) {
        request.controller.abort();
      }
    };
    signal?.addEventListener('abort', handleAbort, { once: true });
    request.promise.then(
      data => {
        if (!settled) {
          cleanup();
          resolve(data);
        }
      },
      error => {
        if (!settled) {
          cleanup();
          reject(error);
        }
      },
    );
    if (signal?.aborted) {
      handleAbort();
    }
  });
}

export function getFarmWeather(
  coordinates: Coordinates,
  signal?: AbortSignal,
  requestKey = `${coordinates.latitude}|${coordinates.longitude}`,
  maxAgeMs = 0,
): Promise<FarmWeather> {
  if (!isValidCoordinate(coordinates)) {
    return Promise.reject(
      new Error('A valid farm location is required to load weather.'),
    );
  }
  if (signal?.aborted) {
    return Promise.reject(createAbortError());
  }

  // Coordinates also protect against accidental reuse of a caller's label.
  const key = `${requestKey}|${coordinates.latitude}|${coordinates.longitude}`;
  const cached = recentWeather.get(key);
  if (
    cached &&
    Date.now() - cached.savedAt < maxAgeMs &&
    cached.data.daily[0]?.date === getPhilippineDateString()
  ) {
    return Promise.resolve(cached.data);
  }
  let request = inFlightWeatherRequests.get(key);
  if (!request || request.controller.signal.aborted) {
    const controller = new AbortController();
    const promise = fetchFarmWeather(coordinates, controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          recentWeather.delete(key);
          recentWeather.set(key, { data, savedAt: Date.now() });
          if (recentWeather.size > 12) {
            recentWeather.delete(recentWeather.keys().next().value!);
          }
        }
        return data;
      })
      .finally(() => {
        if (inFlightWeatherRequests.get(key)?.promise === promise) {
          inFlightWeatherRequests.delete(key);
        }
      });
    request = { promise, controller, subscribers: 0 };
    inFlightWeatherRequests.set(key, request);
  }
  return subscribeToWeather(request, signal);
}
