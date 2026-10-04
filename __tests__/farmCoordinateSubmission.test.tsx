import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import FarmsScreen from '../src/screens/FarmsScreen';
import {
  createFarm,
  getFarms,
  updateFarm,
} from '../src/services/farmService';
import type { FarmRecord } from '../src/types/farm';
import type {
  FarmMutationResult,
  FarmReadResult,
} from '../src/services/farmService';

jest.mock('@react-navigation/native', () => {
  const { useEffect } = require('react');
  return {
    useFocusEffect: (callback: () => (() => void) | void) =>
      useEffect(callback, [callback]),
  };
});

jest.mock('../src/services/farmService', () => ({
  createFarm: jest.fn(),
  deleteFarm: jest.fn(),
  getFarms: jest.fn(),
  updateFarm: jest.fn(),
}));

jest.mock('../src/services/offlineSyncService', () => ({
  syncPendingFarmOperations: jest.fn().mockResolvedValue({
    synced: 0,
    pending: 0,
    failed: 0,
  }),
}));

jest.mock('../src/components/BoholLocationPicker', () => {
  const ReactModule = require('react');
  const { Pressable, Text } = require('react-native');
  return function MockBoholLocationPicker({
    onSelect,
  }: {
    onSelect: (location: 'Carmen') => void;
  }) {
    return ReactModule.createElement(
      Pressable,
      {
        accessibilityRole: 'button',
        accessibilityLabel: 'Choose Carmen',
        onPress: () => onSelect('Carmen'),
      },
      ReactModule.createElement(Text, null, 'Choose Carmen'),
    );
  };
});

const existingFarm: FarmRecord = {
  id: 'farm-1',
  owner_id: 'owner-1',
  farm_name: 'Rice Farm',
  municipality: 'Carmen',
  province: 'Bohol',
  area_hectares: 2,
  primary_crop: 'Rice',
  latitude: 9.826,
  longitude: 124.2,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

function freshFarms(farms: FarmRecord[]): FarmReadResult {
  return {
    data: farms,
    source: 'network',
    cachedAt: '2026-10-04T00:00:00.000Z',
    pendingOperations: 0,
    failedOperations: 0,
  };
}

function getFarmScreen(renderer: ReactTestRenderer.ReactTestRenderer) {
  return renderer.root.findByType(FarmsScreen);
}

async function openCreateForm(
  farms: FarmRecord[] = [],
): Promise<ReactTestRenderer.ReactTestRenderer> {
  jest.mocked(getFarms).mockResolvedValue(freshFarms(farms));
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<FarmsScreen />);
  });
  await ReactTestRenderer.act(async () => {
    getFarmScreen(renderer).findByProps({ accessibilityLabel: 'Add farm' })
      .props.onPress();
  });
  return renderer;
}

async function enterRequiredFarmDetails(
  renderer: ReactTestRenderer.ReactTestRenderer,
): Promise<void> {
  await ReactTestRenderer.act(async () => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Farm name, required' })
      .props.onChangeText('Test farm');
    renderer.root
      .findByProps({ accessibilityLabel: 'Area in hectares, required' })
      .props.onChangeText('2');
    renderer.root
      .findByProps({ accessibilityLabel: 'Primary crop, required' })
      .props.onChangeText('Rice');
    renderer.root
      .findByProps({ accessibilityLabel: 'Choose Carmen' })
      .props.onPress();
  });
}

async function enterCoordinates(
  renderer: ReactTestRenderer.ReactTestRenderer,
  latitude: string,
  longitude: string,
): Promise<void> {
  await ReactTestRenderer.act(async () => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Latitude, optional' })
      .props.onChangeText(latitude);
    renderer.root
      .findByProps({ accessibilityLabel: 'Longitude, optional' })
      .props.onChangeText(longitude);
  });
}

async function submitFarm(
  renderer: ReactTestRenderer.ReactTestRenderer,
  label = 'Save farm',
): Promise<void> {
  await ReactTestRenderer.act(async () => {
    await renderer.root
      .findByProps({ accessibilityLabel: label })
      .props.onPress();
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(getFarms).mockResolvedValue(freshFarms([]));
  const mutationResult: FarmMutationResult = {
    farm: existingFarm,
    source: 'network',
  };
  jest.mocked(createFarm).mockResolvedValue(mutationResult);
  jest.mocked(updateFarm).mockResolvedValue(mutationResult);
});

test.each([
  ['', '124.200', 'Enter both latitude and longitude, or leave both blank.'],
  ['9.826', '', 'Enter both latitude and longitude, or leave both blank.'],
  ['north', '124.200', 'Latitude must be a number from -90 to 90.'],
  ['91', '124.200', 'Latitude must be a number from -90 to 90.'],
  ['-9', '124.200', 'Farm coordinates must be within Bohol.'],
])(
  'blocks invalid create submissions for coordinates %s, %s',
  async (latitude, longitude, expectedError) => {
    const renderer = await openCreateForm();
    await enterRequiredFarmDetails(renderer);
    await enterCoordinates(renderer, latitude, longitude);
    await submitFarm(renderer);

    expect(createFarm).not.toHaveBeenCalled();
    expect(updateFarm).not.toHaveBeenCalled();
    expect(
      renderer.root
        .findAll(node => node.props.accessibilityRole === 'alert')
        .some(node => node.children.join('') === expectedError),
    ).toBe(true);

    await ReactTestRenderer.act(async () => renderer.unmount());
  },
);

test('allows a create submission when both coordinates are blank', async () => {
  const renderer = await openCreateForm();
  await enterRequiredFarmDetails(renderer);
  await submitFarm(renderer);

  expect(createFarm).toHaveBeenCalledWith(
    expect.objectContaining({ latitude: null, longitude: null }),
  );
  await ReactTestRenderer.act(async () => renderer.unmount());
});

test('passes validated Bohol coordinates to the create operation', async () => {
  const renderer = await openCreateForm();
  await enterRequiredFarmDetails(renderer);
  await enterCoordinates(renderer, '9.826', '124.200');
  await submitFarm(renderer);

  expect(createFarm).toHaveBeenCalledWith(
    expect.objectContaining({ latitude: 9.826, longitude: 124.2 }),
  );
  await ReactTestRenderer.act(async () => renderer.unmount());
});

test('blocks invalid edit submissions before updateFarm is called', async () => {
  const renderer = await openCreateForm([existingFarm]);
  await ReactTestRenderer.act(async () => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Edit Rice Farm' })
      .props.onPress();
  });
  await enterCoordinates(renderer, '', '124.200');
  await submitFarm(renderer, 'Save farm changes');

  expect(updateFarm).not.toHaveBeenCalled();
  expect(createFarm).not.toHaveBeenCalled();
  expect(
    renderer.root
      .findAll(node => node.props.accessibilityRole === 'alert')
      .some(
        node =>
          node.children.join('') ===
          'Enter both latitude and longitude, or leave both blank.',
      ),
  ).toBe(true);

  await ReactTestRenderer.act(async () => renderer.unmount());
});
