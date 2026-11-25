import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Alert } from 'react-native';
import FarmsScreen from '../src/screens/FarmsScreen';
import {
  createFarm,
  deleteFarm,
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
  syncPendingOperations: jest.fn().mockResolvedValue({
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
    getFarmScreen(renderer)
      .findByProps({ accessibilityLabel: 'Add farm' })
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
  jest.restoreAllMocks();
  jest.clearAllMocks();
  jest.mocked(getFarms).mockResolvedValue(freshFarms([]));
  const mutationResult: FarmMutationResult = {
    farm: existingFarm,
    source: 'network',
  };
  jest.mocked(createFarm).mockResolvedValue(mutationResult);
  jest.mocked(updateFarm).mockResolvedValue(mutationResult);
});

test('creates farms with null legacy coordinates', async () => {
  const renderer = await openCreateForm();
  await enterRequiredFarmDetails(renderer);
  await submitFarm(renderer);

  expect(createFarm).toHaveBeenCalledWith(
    expect.objectContaining({ latitude: null, longitude: null }),
  );
  await ReactTestRenderer.act(async () => renderer.unmount());
});

test('preserves existing farm coordinates when editing without coordinate inputs', async () => {
  const renderer = await openCreateForm([existingFarm]);
  const alertMock = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await ReactTestRenderer.act(async () => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Actions for Rice Farm' })
      .props.onPress();
  });
  const actions = alertMock.mock.calls[0][2];
  const editAction = actions?.find(action => action.text === 'Edit farm');
  expect(editAction?.onPress).toBeDefined();
  await ReactTestRenderer.act(async () => editAction?.onPress?.());
  await submitFarm(renderer, 'Save farm changes');

  expect(updateFarm).toHaveBeenCalledWith(
    existingFarm.id,
    expect.objectContaining({
      latitude: existingFarm.latitude,
      longitude: existingFarm.longitude,
    }),
    existingFarm,
  );
  expect(createFarm).not.toHaveBeenCalled();
  await ReactTestRenderer.act(async () => renderer.unmount());
});

test('opens selected farm record details from its card action', async () => {
  jest.mocked(getFarms).mockResolvedValue(freshFarms([existingFarm]));
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<FarmsScreen />);
  });

  await ReactTestRenderer.act(async () => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Open farm records for Rice Farm' })
      .props.onPress();
  });

  expect(
    renderer.root.findByProps({
      accessibilityLabel: 'Done viewing farm details',
    }),
  ).toBeDefined();
  expect(
    renderer.root.findByProps({ testID: 'farm-details-scroll' }),
  ).toBeTruthy();
  expect(
    renderer.root.findAllByProps({ accessibilityViewIsModal: true }).length,
  ).toBeGreaterThan(0);
  await ReactTestRenderer.act(async () => renderer.unmount());
});

test('rapid duplicate farm submissions create only one record', async () => {
  let finishSave!: (result: FarmMutationResult) => void;
  jest.mocked(createFarm).mockReturnValue(
    new Promise(resolve => {
      finishSave = resolve;
    }),
  );
  const renderer = await openCreateForm();
  await enterRequiredFarmDetails(renderer);
  await ReactTestRenderer.act(async () => {
    const submit = renderer.root.findByProps({
      accessibilityLabel: 'Save farm',
    }).props.onPress;
    submit();
    submit();
  });
  expect(createFarm).toHaveBeenCalledTimes(1);
  await ReactTestRenderer.act(async () => {
    finishSave({ farm: existingFarm, source: 'network' });
  });
  await ReactTestRenderer.act(async () => renderer.unmount());
});

test('offline farm create and edit close the form and release submitting', async () => {
  const result = {
    farm: { ...existingFarm, syncStatus: 'pending' as const },
    source: 'offline' as const,
  };
  jest.mocked(createFarm).mockResolvedValue(result);
  jest.mocked(updateFarm).mockResolvedValue(result);
  const renderer = await openCreateForm();
  await enterRequiredFarmDetails(renderer);
  await submitFarm(renderer);
  expect(
    renderer.root.findAllByProps({ accessibilityLabel: 'Save farm' }),
  ).toHaveLength(0);
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  await ReactTestRenderer.act(async () => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Actions for Rice Farm' })
      .props.onPress();
  });
  const edit = alert.mock.calls[0][2]?.find(
    button => button.text === 'Edit farm',
  )?.onPress;
  await ReactTestRenderer.act(async () => edit?.());
  await submitFarm(renderer, 'Save farm changes');
  expect(updateFarm).toHaveBeenCalledTimes(1);
  expect(
    renderer.root.findAllByProps({ accessibilityLabel: 'Save farm changes' }),
  ).toHaveLength(0);
  expect(
    renderer.root.findByProps({ accessibilityLabel: 'Add farm' }).props
      .disabled,
  ).not.toBe(true);
  await ReactTestRenderer.act(async () => renderer.unmount());
});

test('farm validation and save errors leave the form usable for retry', async () => {
  jest
    .mocked(createFarm)
    .mockRejectedValue(new Error('Device storage is full'));
  const renderer = await openCreateForm();
  await submitFarm(renderer);
  expect(createFarm).not.toHaveBeenCalled();
  expect(
    renderer.root.findByProps({ accessibilityLabel: 'Save farm' }).props
      .disabled,
  ).not.toBe(true);
  await enterRequiredFarmDetails(renderer);
  await submitFarm(renderer);
  await submitFarm(renderer);
  expect(createFarm).toHaveBeenCalledTimes(2);
  expect(
    renderer.root.findByProps({ accessibilityLabel: 'Save farm' }).props
      .disabled,
  ).not.toBe(true);
  await ReactTestRenderer.act(async () => renderer.unmount());
});

test('offline farm deletion finishes without awaiting a network refresh', async () => {
  jest.mocked(deleteFarm).mockResolvedValue({ source: 'offline' });
  jest.mocked(getFarms).mockResolvedValue(freshFarms([existingFarm]));
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<FarmsScreen />);
  });
  await ReactTestRenderer.act(async () => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Actions for Rice Farm' })
      .props.onPress();
  });
  const remove = alert.mock.calls[0][2]?.find(
    button => button.text === 'Delete farm',
  )?.onPress;
  await ReactTestRenderer.act(async () => remove?.());
  const confirm = alert.mock.calls[1][2]?.find(
    button => button.text === 'Delete',
  )?.onPress;
  jest.mocked(getFarms).mockReturnValue(new Promise(() => undefined));
  await ReactTestRenderer.act(async () => {
    await confirm?.();
  });
  expect(deleteFarm).toHaveBeenCalledWith(existingFarm.id);
  expect(getFarms).toHaveBeenLastCalledWith({ cacheOnly: true });
  expect(
    renderer.root.findByProps({ accessibilityLabel: 'Add farm' }).props
      .disabled,
  ).not.toBe(true);
  await ReactTestRenderer.act(async () => renderer.unmount());
});
