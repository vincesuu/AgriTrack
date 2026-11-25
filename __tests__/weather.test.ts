import { BOHOL_LOCATIONS } from '../src/constants/boholLocations';
import { BOHOL_MUNICIPALITY_COORDINATES } from '../src/constants/boholCoordinates';
import {
  getFarmWeather,
  getPhilippineDateString,
} from '../src/services/weatherService';
import { getWeatherConditionLabel } from '../src/utils/weather';

function getForecastDates(): string[] {
  const first = new Date(`${getPhilippineDateString()}T00:00:00Z`);
  return Array.from({ length: 5 }, (_, index) => {
    const date = new Date(first);
    date.setUTCDate(date.getUTCDate() + index);
    return date.toISOString().slice(0, 10);
  });
}

function makeOpenMeteoResponse() {
  const dates = getForecastDates();
  return {
    current: {
      time: `${dates[0]}T10:00`,
      temperature_2m: 29.4,
      apparent_temperature: 34.1,
      relative_humidity_2m: 78,
      precipitation: 0.2,
      weather_code: 2,
      wind_speed_10m: 11.5,
    },
    daily: {
      time: dates,
      sunrise: dates.map(date => `${date}T05:30`),
      sunset: dates.map(date => `${date}T17:30`),
      weather_code: [2, 61, 80, 3, 95],
      temperature_2m_max: [31, 31, 32, 30, 29],
      temperature_2m_min: [25, 25, 26, 24, 24],
      precipitation_probability_max: [null, 65, 50, 20, 70],
      precipitation_sum: [0, 3.4, 2.1, 0, 8],
      wind_speed_10m_max: [12, 18, 15, 11, 20],
    },
  };
}

afterEach(() => {
  jest.restoreAllMocks();
});

test('requests the Sierra Bullones forecast in Philippine time', async () => {
  const openMeteoResponse = makeOpenMeteoResponse();
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => openMeteoResponse,
  } as Response);

  await expect(
    getFarmWeather({ latitude: 9.8077, longitude: 124.2915 }),
  ).resolves.toEqual({
    current: {
      updatedAt: openMeteoResponse.current.time,
      temperature: 29.4,
      apparentTemperature: 34.1,
      relativeHumidity: 78,
      precipitation: 0.2,
      weatherCode: 2,
      windSpeed: 11.5,
    },
    daily: [
      {
        date: openMeteoResponse.daily.time[0],
        sunrise: openMeteoResponse.daily.sunrise[0],
        sunset: openMeteoResponse.daily.sunset[0],
        weatherCode: 2,
        maximumTemperature: 31,
        minimumTemperature: 25,
        maximumWindSpeed: 12,
        precipitationSum: 0,
        precipitationProbabilityMaximum: null,
      },
      {
        date: openMeteoResponse.daily.time[1],
        sunrise: openMeteoResponse.daily.sunrise[1],
        sunset: openMeteoResponse.daily.sunset[1],
        weatherCode: 61,
        maximumTemperature: 31,
        minimumTemperature: 25,
        maximumWindSpeed: 18,
        precipitationSum: 3.4,
        precipitationProbabilityMaximum: 65,
      },
      ...[2, 3, 4].map(index => ({
        date: openMeteoResponse.daily.time[index],
        sunrise: openMeteoResponse.daily.sunrise[index],
        sunset: openMeteoResponse.daily.sunset[index],
        weatherCode: openMeteoResponse.daily.weather_code[index],
        maximumTemperature: openMeteoResponse.daily.temperature_2m_max[index],
        minimumTemperature: openMeteoResponse.daily.temperature_2m_min[index],
        maximumWindSpeed: openMeteoResponse.daily.wind_speed_10m_max[index],
        precipitationSum: openMeteoResponse.daily.precipitation_sum[index],
        precipitationProbabilityMaximum:
          openMeteoResponse.daily.precipitation_probability_max[index],
      })),
    ],
  });

  const requestedUrl = String(fetchMock.mock.calls[0]?.[0]);
  const query = new URL(requestedUrl).searchParams;
  expect(query.get('timezone')).toBe('Asia/Manila');
  expect(query.get('forecast_days')).toBe('5');
  expect(query.get('latitude')).toBe('9.8077');
  expect(query.get('longitude')).toBe('124.2915');
  expect(query.get('current')).toBe(
    'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m',
  );
  expect(query.get('temperature_unit')).toBe('celsius');
  expect(query.get('wind_speed_unit')).toBe('kmh');
  expect(query.get('daily')).toBe(
    'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,sunrise,sunset',
  );
  expect(
    (await getFarmWeather({ latitude: 9.8077, longitude: 124.2915 })).daily,
  ).toHaveLength(5);
});

test('rejects unsuccessful and malformed weather responses', async () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: false,
    status: 503,
    statusText: 'Service Unavailable',
    json: async () => ({}),
  } as Response);
  await expect(
    getFarmWeather({ latitude: 9.826, longitude: 124.2 }),
  ).rejects.toThrow('Weather service returned HTTP 503 Service Unavailable.');
  expect(fetchMock).toHaveBeenCalledTimes(1);

  jest.restoreAllMocks();
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ current: {}, daily: {} }),
  } as Response);
  await expect(
    getFarmWeather({ latitude: 9.826, longitude: 124.2 }),
  ).rejects.toThrow('Weather response field "current.time" is missing.');
});

test('rejects responses with fewer than five forecast days', async () => {
  const payload = makeOpenMeteoResponse();
  payload.daily.time.pop();
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => payload,
  } as Response);
  await expect(
    getFarmWeather({ latitude: 9.826, longitude: 124.2 }),
  ).rejects.toThrow('Weather response contains fewer than five forecast days.');
});

test('accepts longer forecasts and returns exactly the first five days', async () => {
  const payload = makeOpenMeteoResponse();
  const extraDate = '2030-01-01';
  payload.daily.time.push(extraDate);
  payload.daily.sunrise.push(`${extraDate}T05:30`);
  payload.daily.sunset.push(`${extraDate}T17:30`);
  payload.daily.weather_code.push(0);
  payload.daily.temperature_2m_max.push(30);
  payload.daily.temperature_2m_min.push(24);
  payload.daily.precipitation_probability_max.push(0);
  payload.daily.precipitation_sum.push(0);
  payload.daily.wind_speed_10m_max.push(10);
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => payload,
  } as Response);

  const result = await getFarmWeather({ latitude: 9.826, longitude: 124.2 });
  expect(result.daily).toHaveLength(5);
  expect(result.daily.map(day => day.date)).toEqual(
    payload.daily.time.slice(0, 5),
  );
});

test('reports network failures with the underlying reason', async () => {
  const fetchMock = jest
    .spyOn(globalThis, 'fetch')
    .mockRejectedValue(new TypeError('Network request failed'));
  await expect(
    getFarmWeather({ latitude: 9.826, longitude: 124.2 }),
  ).rejects.toThrow('Network request failed: Network request failed.');
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test('retries one transient network failure and returns five forecast days', async () => {
  const fetchMock = jest
    .spyOn(globalThis, 'fetch')
    .mockRejectedValueOnce(new TypeError('Network request failed'))
    .mockResolvedValueOnce({
      ok: true,
      json: async () => makeOpenMeteoResponse(),
    } as Response);

  const result = await getFarmWeather(
    { latitude: 9.826, longitude: 124.2 },
    undefined,
    'carmen|9.826|124.2',
  );

  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(result.daily).toHaveLength(5);
});

test('deduplicates simultaneous requests for the same location key', async () => {
  const payload = makeOpenMeteoResponse();
  let resolveResponse!: (response: Response) => void;
  const responsePromise = new Promise<Response>(resolve => {
    resolveResponse = resolve;
  });
  const fetchMock = jest
    .spyOn(globalThis, 'fetch')
    .mockReturnValue(responsePromise);
  const coordinates = { latitude: 9.826, longitude: 124.2 };
  const requestKey = 'carmen|9.826|124.2';
  const firstRequest = getFarmWeather(coordinates, undefined, requestKey);
  const secondRequest = getFarmWeather(coordinates, undefined, requestKey);

  expect(fetchMock).toHaveBeenCalledTimes(1);
  resolveResponse({
    ok: true,
    json: async () => payload,
  } as Response);
  const results = await Promise.all([firstRequest, secondRequest]);

  expect(results[0].daily).toHaveLength(5);
  expect(results[1]).toBe(results[0]);
});

test('cancelling one subscriber does not abort another screen sharing weather', async () => {
  let complete!: (response: Response) => void;
  let sharedSignal!: AbortSignal;
  jest.spyOn(globalThis, 'fetch').mockImplementation((_, options) => {
    sharedSignal = options!.signal as AbortSignal;
    return new Promise(resolve => {
      complete = resolve;
    });
  });
  const first = new AbortController();
  const second = new AbortController();
  const coordinates = { latitude: 9.826, longitude: 124.2 };
  const home = getFarmWeather(coordinates, first.signal, 'shared-screen');
  const weather = getFarmWeather(coordinates, second.signal, 'shared-screen');
  const cancelled = home.catch(error => error);
  first.abort();
  await expect(cancelled).resolves.toMatchObject({ name: 'AbortError' });

  expect(sharedSignal.aborted).toBe(false);
  complete({ ok: true, json: async () => makeOpenMeteoResponse() } as Response);
  expect((await weather).daily).toHaveLength(5);
});

test('aborts network work when the last weather subscriber leaves', async () => {
  let sharedSignal!: AbortSignal;
  jest.spyOn(globalThis, 'fetch').mockImplementation((_, options) => {
    sharedSignal = options!.signal as AbortSignal;
    return new Promise((resolveUnused, reject) => {
      sharedSignal.addEventListener(
        'abort',
        () => reject(new Error('Aborted')),
        { once: true },
      );
    });
  });
  const caller = new AbortController();
  const result = getFarmWeather(
    { latitude: 9.826, longitude: 124.2 },
    caller.signal,
    'last-subscriber',
  );
  const cancelled = result.catch(error => error);
  caller.abort();
  await expect(cancelled).resolves.toMatchObject({
    name: 'AbortError',
  });

  expect(sharedSignal.aborted).toBe(true);
});

test('reuses recent weather, supports explicit refresh, and expires after five minutes', async () => {
  jest.useFakeTimers({ now: new Date('2026-11-24T04:00:00Z') });
  try {
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockImplementation(
      async () =>
        ({
          ok: true,
          json: async () => makeOpenMeteoResponse(),
        } as Response),
    );
    const coordinates = { latitude: 9.826, longitude: 124.2 };
    const first = await getFarmWeather(
      coordinates,
      undefined,
      'cache-expiry',
      300000,
    );
    expect(
      await getFarmWeather(coordinates, undefined, 'cache-expiry', 300000),
    ).toBe(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await getFarmWeather(coordinates, undefined, 'cache-expiry', 0);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    jest.advanceTimersByTime(300001);
    await getFarmWeather(coordinates, undefined, 'cache-expiry', 300000);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  } finally {
    jest.useRealTimers();
  }
});

test('keeps the request timeout active while reading the response body', async () => {
  jest.useFakeTimers();
  try {
    jest.spyOn(globalThis, 'fetch').mockImplementation(
      async (_, options) =>
        ({
          ok: true,
          json: () =>
            new Promise((resolveUnused, reject) => {
              options!.signal!.addEventListener(
                'abort',
                () => reject(new Error('Aborted')),
                { once: true },
              );
            }),
        } as Response),
    );
    const request = getFarmWeather(
      { latitude: 9.826, longitude: 124.2 },
      undefined,
      'body-timeout',
    );
    const timedOut = request.catch(error => error);
    await jest.advanceTimersByTimeAsync(15000);
    await expect(timedOut).resolves.toMatchObject({
      message: expect.stringContaining('Weather request timed out'),
    });
    expect(jest.getTimerCount()).toBe(0);
  } finally {
    jest.useRealTimers();
  }
});

test('uses the Sierra Bullones municipality coordinates', () => {
  expect(BOHOL_MUNICIPALITY_COORDINATES['Sierra Bullones']).toEqual({
    latitude: 9.8077,
    longitude: 124.2915,
  });
});

test('provides approximate coordinates for every supported Bohol location', () => {
  expect(Object.keys(BOHOL_MUNICIPALITY_COORDINATES).sort()).toEqual(
    [...BOHOL_LOCATIONS].sort(),
  );
  for (const coordinates of Object.values(BOHOL_MUNICIPALITY_COORDINATES)) {
    expect(coordinates.latitude).toBeGreaterThanOrEqual(-90);
    expect(coordinates.latitude).toBeLessThanOrEqual(90);
    expect(coordinates.longitude).toBeGreaterThanOrEqual(-180);
    expect(coordinates.longitude).toBeLessThanOrEqual(180);
  }
});

test.each([
  [0, 'Clear'],
  [2, 'Partly cloudy'],
  [45, 'Fog'],
  [53, 'Drizzle'],
  [65, 'Rain'],
  [80, 'Showers'],
  [95, 'Thunderstorm'],
  [1234, 'Unknown conditions'],
])('maps weather code %i to %s', (code, condition) => {
  expect(getWeatherConditionLabel(code)).toBe(condition);
});
