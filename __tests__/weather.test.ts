import { BOHOL_LOCATIONS } from '../src/constants/boholLocations';
import { BOHOL_MUNICIPALITY_COORDINATES } from '../src/constants/boholCoordinates';
import { getFarmWeather } from '../src/services/weatherService';
import { getWeatherConditionLabel } from '../src/utils/weather';

const openMeteoResponse = {
  current: {
    temperature_2m: 29.4,
    apparent_temperature: 34.1,
    relative_humidity_2m: 78,
    precipitation: 0.2,
    weather_code: 2,
    wind_speed_10m: 11.5,
  },
  daily: {
    time: ['2026-10-04', '2026-10-05'],
    weather_code: [2, 61],
    temperature_2m_max: [31.2, 30.8],
    temperature_2m_min: [25.1, 24.9],
    precipitation_sum: [0, 3.4],
    precipitation_probability_max: [null, 65],
  },
};

afterEach(() => {
  jest.restoreAllMocks();
});

test('requests Open-Meteo in Philippine time and maps the forecast model', async () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => openMeteoResponse,
  } as Response);

  await expect(
    getFarmWeather({ latitude: 9.826, longitude: 124.2 }),
  ).resolves.toEqual({
    current: {
      temperature: 29.4,
      apparentTemperature: 34.1,
      relativeHumidity: 78,
      precipitation: 0.2,
      weatherCode: 2,
      windSpeed: 11.5,
    },
    daily: [
      {
        date: '2026-10-04',
        weatherCode: 2,
        maximumTemperature: 31.2,
        minimumTemperature: 25.1,
        precipitationSum: 0,
        precipitationProbabilityMaximum: null,
      },
      {
        date: '2026-10-05',
        weatherCode: 61,
        maximumTemperature: 30.8,
        minimumTemperature: 24.9,
        precipitationSum: 3.4,
        precipitationProbabilityMaximum: 65,
      },
    ],
  });

  const requestedUrl = String(fetchMock.mock.calls[0]?.[0]);
  expect(requestedUrl).toContain('timezone=Asia%2FManila');
  expect(requestedUrl).toContain('forecast_days=5');
  expect(requestedUrl).toContain('weather_code');
});

test('rejects unsuccessful and malformed weather responses', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: false,
    json: async () => ({}),
  } as Response);
  await expect(
    getFarmWeather({ latitude: 9.826, longitude: 124.2 }),
  ).rejects.toThrow('Weather service is temporarily unavailable.');

  jest.restoreAllMocks();
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ current: {}, daily: {} }),
  } as Response);
  await expect(
    getFarmWeather({ latitude: 9.826, longitude: 124.2 }),
  ).rejects.toThrow('Weather data is incomplete.');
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
  [95, 'Thunderstorm'],
  [1234, 'Unknown conditions'],
])('maps weather code %i to %s', (code, condition) => {
  expect(getWeatherConditionLabel(code)).toBe(condition);
});
