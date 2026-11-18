import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import WeatherScreen from '../src/screens/WeatherScreen';
import { getFarms } from '../src/services/farmService';
import {
  getFarmWeather,
  getPhilippineDateString,
} from '../src/services/weatherService';
import type { FarmRecord } from '../src/types/farm';

jest.mock('@react-navigation/native', () => {
  const { useEffect } = require('react');
  return {
    useFocusEffect: (callback: () => (() => void) | void) =>
      useEffect(callback, [callback]),
  };
});

jest.mock('../src/services/farmService', () => ({
  getFarms: jest.fn(),
}));

jest.mock('../src/services/weatherService', () => {
  const actual = jest.requireActual('../src/services/weatherService');
  return {
    ...actual,
    getFarmWeather: jest.fn(),
  };
});

jest.mock('../src/components/ScreenLayout', () => {
  const ReactModule = require('react');
  const { View } = require('react-native');
  return function MockScreenLayout({
    children,
  }: {
    children: React.ReactNode;
  }) {
    return ReactModule.createElement(View, null, children);
  };
});

jest.mock('../src/components/FarmSelector', () => {
  const ReactModule = require('react');
  const { Pressable, Text: NativeText, View } = require('react-native');
  return function MockFarmSelector({
    farms,
    onSelect,
    selectedFarmId,
  }: {
    farms: FarmRecord[];
    onSelect: (id: string) => void;
    selectedFarmId: string | null;
  }) {
    return ReactModule.createElement(
      View,
      null,
      farms.map(farm =>
        ReactModule.createElement(
          Pressable,
          {
            key: farm.id,
            accessibilityRole: 'button',
            accessibilityLabel: `Select farm: ${farm.farm_name}`,
            accessibilityState: { selected: farm.id === selectedFarmId },
            onPress: () => onSelect(farm.id),
          },
          ReactModule.createElement(NativeText, null, farm.farm_name),
        ),
      ),
    );
  };
});

jest.mock('../src/components/CachedDataNotice', () => () => null);
jest.mock('../src/components/FeatureIcon', () => {
  const ReactModule = require('react');
  const { View } = require('react-native');
  return function MockFeatureIcon() {
    return ReactModule.createElement(View);
  };
});

const carmenFarm: FarmRecord = {
  id: 'farm-carmen',
  owner_id: 'owner-1',
  farm_name: 'Carmen Rice Farm',
  municipality: 'Carmen',
  province: 'Bohol',
  area_hectares: 2,
  primary_crop: 'Rice',
  latitude: 9.1,
  longitude: 121.2,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const panglaoFarm: FarmRecord = {
  ...carmenFarm,
  id: 'farm-panglao',
  farm_name: 'Panglao Cacao Farm',
  municipality: 'Panglao',
  primary_crop: 'Cacao',
};

function makeWeather(temperature: number) {
  const start = new Date(`${getPhilippineDateString()}T00:00:00Z`);
  const dates = Array.from({ length: 5 }, (_, index) => {
    const date = new Date(start);
    date.setUTCDate(date.getUTCDate() + index);
    return date.toISOString().slice(0, 10);
  });
  return {
    current: {
      updatedAt: `${dates[0]}T10:00`,
      temperature,
      apparentTemperature: temperature + 3,
      relativeHumidity: 78,
      precipitation: 0.2,
      weatherCode: 2,
      windSpeed: 10,
    },
    daily: dates.map(date => ({
      date,
      sunrise: `${date}T05:30`,
      sunset: `${date}T17:30`,
      weatherCode: 2,
      maximumTemperature: temperature + 2,
      minimumTemperature: temperature - 3,
      maximumWindSpeed: 15,
      precipitationSum: 0,
      precipitationProbabilityMaximum: 10,
    })),
  };
}

function makeFarmReadResult(farms: FarmRecord[]) {
  return {
    data: farms,
    source: 'network' as const,
    cachedAt: null,
    pendingOperations: 0,
    failedOperations: 0,
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

async function renderWeatherScreen(farms: FarmRecord[] = [carmenFarm]) {
  jest.mocked(getFarms).mockResolvedValue(makeFarmReadResult(farms));
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<WeatherScreen />);
    await Promise.resolve();
    await Promise.resolve();
    await new Promise<void>(resolve => setImmediate(() => resolve()));
  });
  return renderer;
}

function findText(
  renderer: ReactTestRenderer.ReactTestRenderer,
  text: string,
) {
  return renderer.root.findAll(
    node => node.children.join('').includes(text),
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(getFarms).mockResolvedValue(makeFarmReadResult([carmenFarm]));
});

test('shows loading while weather is pending and requests the selected municipality coordinates', async () => {
  const request = deferred<ReturnType<typeof makeWeather>>();
  jest.mocked(getFarmWeather).mockReturnValue(request.promise);
  const renderer = await renderWeatherScreen();

  expect(findText(renderer, 'Loading live weather for Carmen')).toHaveLength(1);
  expect(getFarmWeather).toHaveBeenCalledWith(
    { latitude: 9.826, longitude: 124.2 },
    expect.any(AbortSignal),
  );
  expect(getFarmWeather).not.toHaveBeenCalledWith(
    { latitude: carmenFarm.latitude, longitude: carmenFarm.longitude },
    expect.anything(),
  );

  await ReactTestRenderer.act(async () => {
    request.resolve(makeWeather(29));
    await request.promise;
  });
  await ReactTestRenderer.act(async () => renderer.unmount());
});

test('shows an API error and retry starts a fresh weather request', async () => {
  jest
    .mocked(getFarmWeather)
    .mockRejectedValueOnce(new Error('Weather service unavailable.'))
    .mockResolvedValueOnce(makeWeather(29));
  const renderer = await renderWeatherScreen();

  expect(findText(renderer, 'Forecast didn’t update')).toHaveLength(1);
  expect(findText(renderer, 'Weather service unavailable.')).toHaveLength(1);
  await ReactTestRenderer.act(async () => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Retry loading weather' })
      .props.onPress();
    await Promise.resolve();
    await new Promise<void>(resolve => setImmediate(() => resolve()));
  });

  expect(getFarmWeather).toHaveBeenCalledTimes(2);
  expect(findText(renderer, '29°C')).toHaveLength(1);
  await ReactTestRenderer.act(async () => renderer.unmount());
});

test('changing farms requests new municipality coordinates and stale responses cannot replace them', async () => {
  const carmenRequest = deferred<ReturnType<typeof makeWeather>>();
  const panglaoRequest = deferred<ReturnType<typeof makeWeather>>();
  jest
    .mocked(getFarmWeather)
    .mockReturnValueOnce(carmenRequest.promise)
    .mockReturnValueOnce(panglaoRequest.promise);
  const renderer = await renderWeatherScreen([carmenFarm, panglaoFarm]);

  await ReactTestRenderer.act(async () => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Select farm: Panglao Cacao Farm' })
      .props.onPress();
  });

  expect(getFarmWeather).toHaveBeenNthCalledWith(
    2,
    { latitude: 9.58, longitude: 123.75 },
    expect.any(AbortSignal),
  );

  await ReactTestRenderer.act(async () => {
    panglaoRequest.resolve(makeWeather(33));
    await panglaoRequest.promise;
    await new Promise<void>(resolve => setImmediate(() => resolve()));
  });
  await ReactTestRenderer.act(async () => {
    carmenRequest.resolve(makeWeather(18));
    await carmenRequest.promise;
    await new Promise<void>(resolve => setImmediate(() => resolve()));
  });

  expect(findText(renderer, '33°C')).toHaveLength(1);
  expect(findText(renderer, '18°C')).toHaveLength(0);
  expect(findText(renderer, 'Panglao Cacao Farm')).not.toHaveLength(0);
  const forecastLabels = renderer.root
    .findAll(
      node =>
        typeof node.props.accessibilityLabel === 'string' &&
        node.props.accessibilityLabel.startsWith('Forecast day:'),
    )
    .map(node => String(node.props.accessibilityLabel));
  expect(new Set(forecastLabels).size).toBe(5);
  const forecastRowIds = renderer.root
    .findAll(
      node =>
        typeof node.props.testID === 'string' &&
        node.props.testID.startsWith('weather-forecast-row-'),
    )
    .map(node => String(node.props.testID));
  expect(new Set(forecastRowIds).size).toBe(5);
  expect(findText(renderer, 'Today')).not.toHaveLength(0);
  await ReactTestRenderer.act(async () => renderer.unmount());
});

test('shows an empty state and does not request weather when there are no farms', async () => {
  jest.mocked(getFarmWeather).mockResolvedValue(makeWeather(29));
  const renderer = await renderWeatherScreen([]);
  expect(findText(renderer, 'No farms added yet')).toHaveLength(1);
  expect(getFarmWeather).not.toHaveBeenCalled();
  await ReactTestRenderer.act(async () => renderer.unmount());
});
