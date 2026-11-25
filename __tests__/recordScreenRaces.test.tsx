import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { Alert, FlatList, StyleSheet, Text } from 'react-native';
import CropsScreen from '../src/screens/CropsScreen';
import ActivitiesScreen from '../src/screens/ActivitiesScreen';
import ProblemsScreen from '../src/screens/ProblemsScreen';
import { getFarms } from '../src/services/farmService';
import {
  getCrops,
  createCrop,
  updateCrop,
  deleteCrop,
} from '../src/services/cropService';
import {
  getActivities,
  createActivity,
  updateActivity,
  deleteActivity,
  getActivityQueueSummary,
} from '../src/services/activityService';
import {
  getCropProblems,
  createCropProblem,
  updateCropProblem,
  deleteCropProblem,
  getCropProblemQueueSummary,
} from '../src/services/cropProblemService';

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (effect: () => void) =>
    require('react').useEffect(effect, [effect]),
  useNavigation: () => ({ navigate: jest.fn() }),
}));
jest.mock('../src/services/farmService', () => ({ getFarms: jest.fn() }));
jest.mock('../src/services/supabase', () => ({
  supabase: { auth: { getSession: () => new Promise(() => undefined) } },
}));
jest.mock('../src/services/cropService', () => ({
  getCrops: jest.fn(),
  createCrop: jest.fn(),
  updateCrop: jest.fn(),
  deleteCrop: jest.fn(),
}));
jest.mock('../src/services/activityService', () => ({
  getActivities: jest.fn(),
  createActivity: jest.fn(),
  updateActivity: jest.fn(),
  deleteActivity: jest.fn(),
  getActivityQueueSummary: jest.fn(),
}));
jest.mock('../src/services/cropProblemService', () => ({
  getCropProblems: jest.fn(),
  createCropProblem: jest.fn(),
  updateCropProblem: jest.fn(),
  deleteCropProblem: jest.fn(),
  getCropProblemQueueSummary: jest.fn(),
}));
jest.mock('../src/services/offlineSyncService', () => ({
  syncPendingOperations: jest.fn().mockResolvedValue({}),
}));
jest.mock('../src/components/FarmSelector', () => {
  const { Pressable } = require('react-native');
  return ({
    onSelect,
    disabled,
  }: {
    onSelect: (id: string) => void;
    disabled: boolean;
  }) =>
    require('react').createElement(Pressable, {
      accessibilityLabel: 'Choose test farm',
      disabled,
      onPress: () => onSelect('farm-a'),
    });
});
jest.mock('../src/components/RequiredCropSelector', () => {
  const { Pressable } = require('react-native');
  return ({
    onSelect,
    disabled,
  }: {
    onSelect: (id: string) => void;
    disabled: boolean;
  }) =>
    require('react').createElement(Pressable, {
      accessibilityLabel: 'Choose test crop',
      disabled,
      onPress: () => onSelect('crop-a'),
    });
});

const common = {
  source: 'network' as const,
  cachedAt: null,
  pendingOperations: 0,
  failedOperations: 0,
};
const timestamps = {
  created_at: '2026-10-01T00:00:00Z',
  updated_at: '2026-10-01T00:00:00Z',
};
const farm = {
  ...timestamps,
  id: 'farm-a',
  owner_id: 'user-a',
  farm_name: 'Test farm',
  province: 'Bohol' as const,
  municipality: 'Carmen' as const,
  area_hectares: 2,
  primary_crop: 'Rice',
  latitude: null,
  longitude: null,
};
const crop = {
  ...timestamps,
  id: 'crop-a',
  farm_id: farm.id,
  crop_name: 'Rice',
  variety: null,
  planting_date: null,
  expected_harvest_date: null,
  notes: null,
  status: 'Growing' as const,
};
const activity = {
  ...timestamps,
  id: 'activity-a',
  farm_id: farm.id,
  crop_id: null,
  activity_type: 'Planting' as const,
  activity_date: '2026-10-01',
  notes: null,
};
const problem = {
  ...timestamps,
  id: 'problem-a',
  farm_id: farm.id,
  crop_id: crop.id,
  problem_type: 'Disease' as const,
  severity: 'Moderate' as const,
  observed_date: '2026-10-01',
  description: 'Pest-like symptoms',
  status: 'Open' as const,
};

beforeEach(() => {
  jest.clearAllMocks();
  jest
    .mocked(getActivityQueueSummary)
    .mockResolvedValue({ pendingOperations: 0, failedOperations: 0 });
  jest
    .mocked(getCropProblemQueueSummary)
    .mockResolvedValue({ pendingOperations: 0, failedOperations: 0 });
  jest.mocked(getFarms).mockResolvedValue({ ...common, data: [farm] });
  jest.mocked(getCrops).mockImplementation(async options => {
    await options?.onCachedData?.({ ...common, source: 'cache', data: [crop] });
    return { ...common, data: [crop] };
  });
  jest.mocked(getActivities).mockResolvedValue({ ...common, data: [activity] });
  jest
    .mocked(getCropProblems)
    .mockResolvedValue({ ...common, data: [problem] });
});

const cases = [
  {
    Screen: CropsScreen,
    records: getCrops,
    record: crop,
    create: createCrop,
    update: updateCrop,
    remove: deleteCrop,
    edit: 'Edit Rice',
    deleteLabel: 'Delete Rice',
    saveEdit: 'Save crop changes',
    key: 'crop',
    add: 'Add crop',
    save: 'Save crop',
  },
  {
    Screen: ActivitiesScreen,
    records: getActivities,
    record: activity,
    create: createActivity,
    update: updateActivity,
    remove: deleteActivity,
    edit: 'Edit Planting activity',
    deleteLabel: 'Delete Planting activity',
    saveEdit: 'Save activity changes',
    key: 'activity',
    add: 'Add activity',
    save: 'Save activity',
  },
  {
    Screen: ProblemsScreen,
    records: getCropProblems,
    record: problem,
    create: createCropProblem,
    update: updateCropProblem,
    remove: deleteCropProblem,
    edit: 'Edit Disease report',
    deleteLabel: 'Delete Disease report',
    saveEdit: 'Save problem report changes',
    key: 'problem',
    add: 'Add problem report',
    save: 'Save problem report',
  },
] as const;

test.each(cases)(
  '$key stacks card titles and metadata on a narrow display with enlarged text',
  async ({ Screen, key }) => {
    const dimensions = jest
      .spyOn(require('react-native'), 'useWindowDimensions')
      .mockReturnValue({
        width: 320,
        height: 640,
        scale: 2.625,
        fontScale: 1.3,
      });
    let tree!: Renderer.ReactTestRenderer;
    try {
      await act(async () => {
        tree = Renderer.create(<Screen />);
      });
      expect(
        StyleSheet.flatten(
          tree.root.findByProps({ testID: `${key}-card-heading` }).props.style,
        ),
      ).toMatchObject({ flexDirection: 'column', alignItems: 'flex-start' });
    } finally {
      await act(async () => tree?.unmount());
      dimensions.mockRestore();
    }
  },
);

test.each(cases)(
  '$key records stay visible when farm lookup fails',
  async ({ Screen, record }) => {
    jest
      .mocked(getFarms)
      .mockRejectedValue(new Error('Farm lookup unavailable'));
    let tree!: Renderer.ReactTestRenderer;
    await act(async () => {
      tree = Renderer.create(<Screen />);
    });
    expect(tree.root.findByType(FlatList).props.data).toEqual([record]);
    expect(
      tree.root
        .findAllByType(Text)
        .some(
          node =>
            typeof node.props.children === 'string' &&
            node.props.children.includes('details could not load'),
        ),
    ).toBe(true);
    await act(async () => tree.unmount());
  },
);

test.each(cases)(
  '$key ignores duplicate saves and a late refresh cannot replace its saved record',
  async ({ Screen, records, record, create, key, add, save }) => {
    jest.mocked(getFarms).mockImplementation(async options => {
      await options?.onCachedData?.({
        ...common,
        source: 'cache',
        data: [farm],
      });
      return { ...common, data: [farm] };
    });
    let finishRead!: (value: unknown) => void;
    (records as jest.Mock).mockImplementation(({ onCachedData }) => {
      onCachedData({ ...common, source: 'cache', data: [record] });
      return new Promise(resolve => {
        finishRead = resolve;
      });
    });
    let finishSave!: (value: unknown) => void;
    (create as jest.Mock).mockReturnValue(
      new Promise(resolve => {
        finishSave = resolve;
      }),
    );
    let tree!: Renderer.ReactTestRenderer;
    await act(async () => {
      tree = Renderer.create(<Screen />);
    });
    await act(async () => {
      tree.root.findByProps({ accessibilityLabel: add }).props.onPress();
    });
    await act(async () => {
      if (key !== 'problem') {
        tree.root
          .findByProps({ accessibilityLabel: 'Choose test farm' })
          .props.onPress();
      }
      if (key === 'crop') {
        tree.root
          .findByProps({ accessibilityLabel: 'Crop name, required' })
          .props.onChangeText('Corn');
      }
      if (key === 'problem') {
        tree.root
          .findByProps({ accessibilityLabel: 'Choose test crop' })
          .props.onPress();
        tree.root
          .findByProps({ accessibilityLabel: 'Problem description, required' })
          .props.onChangeText('Observed symptoms');
      }
    });
    await act(async () => {
      const submit = tree.root.findByProps({ accessibilityLabel: save }).props
        .onPress;
      submit();
      submit();
    });
    expect(create).toHaveBeenCalledTimes(1);
    expect(
      tree.root.findByProps({ accessibilityLabel: 'Choose test farm' }).props
        .disabled,
    ).toBe(true);
    const saved = { ...record, id: 'new-record' };
    await act(async () => {
      finishSave({ [key]: saved, source: 'network' });
    });
    await act(async () => {
      finishRead({ ...common, data: [record] });
    });
    expect(tree.root.findByType(FlatList).props.data).toEqual(
      expect.arrayContaining([saved]),
    );
    await act(async () => tree.unmount());
  },
);

test('an explicit disease report keeps its disease label even when its description mentions pests', async () => {
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(<ProblemsScreen />);
  });
  expect(
    tree.root.findAllByProps({ accessibilityLabel: 'Disease photo' }).length,
  ).toBeGreaterThan(0);
  expect(
    tree.root.findAllByProps({ accessibilityLabel: 'Pests photo' }),
  ).toHaveLength(0);
  await act(async () => tree.unmount());
});

async function fillCreate(tree: Renderer.ReactTestRenderer, key: string) {
  await act(async () => {
    if (key !== 'problem') {
      tree.root
        .findByProps({ accessibilityLabel: 'Choose test farm' })
        .props.onPress();
    }
    if (key === 'crop') {
      tree.root
        .findByProps({ accessibilityLabel: 'Crop name, required' })
        .props.onChangeText('Corn');
    }
    if (key === 'problem') {
      tree.root
        .findByProps({ accessibilityLabel: 'Choose test crop' })
        .props.onPress();
      tree.root
        .findByProps({ accessibilityLabel: 'Problem description, required' })
        .props.onChangeText('Observed symptoms');
    }
  });
}

test.each(cases)(
  '$key validation returns without leaving the form busy, even if auth diagnostics would stall',
  async ({ Screen, key, record, create, add, save }) => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    (create as jest.Mock).mockResolvedValue({
      [key]: { ...record, id: 'validated-new-record' },
      source: 'offline',
    });
    let tree!: Renderer.ReactTestRenderer;
    try {
      await act(async () => {
        tree = Renderer.create(<Screen />);
      });
      await act(async () => {
        tree.root.findByProps({ accessibilityLabel: add }).props.onPress();
      });
      await act(async () => {
        await tree.root
          .findByProps({ accessibilityLabel: save })
          .props.onPress();
      });
      expect(create).not.toHaveBeenCalled();
      expect(
        tree.root.findByProps({ accessibilityLabel: save }).props.disabled,
      ).not.toBe(true);
      await fillCreate(tree, key);
      await act(async () => {
        await tree.root
          .findByProps({ accessibilityLabel: save })
          .props.onPress();
      });
      expect(create).toHaveBeenCalledTimes(1);
      expect(
        tree.root.findAllByProps({ accessibilityLabel: save }),
      ).toHaveLength(0);
    } finally {
      await act(async () => tree?.unmount());
      warn.mockRestore();
    }
  },
);

test.each(cases)(
  '$key offline create/edit closes the form and clears submitting even when queue-summary refresh stalls',
  async ({
    Screen,
    key,
    record,
    create,
    update,
    add,
    save,
    edit,
    saveEdit,
  }) => {
    jest
      .mocked(getActivityQueueSummary)
      .mockReturnValue(new Promise(() => undefined));
    jest
      .mocked(getCropProblemQueueSummary)
      .mockReturnValue(new Promise(() => undefined));
    (create as jest.Mock).mockResolvedValue({
      [key]: { ...record, id: 'new-record', syncStatus: 'pending' },
      source: 'offline',
    });
    (update as jest.Mock).mockResolvedValue({
      [key]: { ...record, syncStatus: 'pending' },
      source: 'offline',
    });
    let tree!: Renderer.ReactTestRenderer;
    await act(async () => {
      tree = Renderer.create(<Screen />);
    });
    await act(async () => {
      tree.root.findByProps({ accessibilityLabel: add }).props.onPress();
    });
    await fillCreate(tree, key);
    await act(async () => {
      await tree.root.findByProps({ accessibilityLabel: save }).props.onPress();
    });
    expect(tree.root.findAllByProps({ accessibilityLabel: save })).toHaveLength(
      0,
    );
    expect(
      tree.root.findByProps({ accessibilityLabel: add }).props.disabled,
    ).not.toBe(true);
    await act(async () => {
      tree.root.findAllByProps({ accessibilityLabel: edit })[0].props.onPress();
    });
    await act(async () => {
      await tree.root
        .findByProps({ accessibilityLabel: saveEdit })
        .props.onPress();
    });
    expect(update).toHaveBeenCalledTimes(1);
    expect(
      tree.root.findAllByProps({ accessibilityLabel: saveEdit }),
    ).toHaveLength(0);
    expect(
      tree.root.findByProps({ accessibilityLabel: add }).props.disabled,
    ).not.toBe(true);
    await act(async () => tree.unmount());
  },
);

test.each(cases)(
  '$key save failure clears the submitting guard and permits retry',
  async ({ Screen, key, create, add, save }) => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    (create as jest.Mock).mockRejectedValue(
      new Error('Device storage is full'),
    );
    let tree!: Renderer.ReactTestRenderer;
    try {
      await act(async () => {
        tree = Renderer.create(<Screen />);
      });
      await act(async () => {
        tree.root.findByProps({ accessibilityLabel: add }).props.onPress();
      });
      await fillCreate(tree, key);
      for (let attempt = 0; attempt < 2; attempt += 1) {
        await act(async () => {
          await tree.root
            .findByProps({ accessibilityLabel: save })
            .props.onPress();
        });
        expect(
          tree.root.findByProps({ accessibilityLabel: save }).props.disabled,
        ).not.toBe(true);
      }
      expect(create).toHaveBeenCalledTimes(2);
      expect(
        tree.root.findAllByProps({ children: 'Device storage is full' }).length,
      ).toBeGreaterThan(0);
    } finally {
      await act(async () => tree?.unmount());
      warn.mockRestore();
    }
  },
);

test.each(cases)(
  '$key offline delete completes and clears loading without waiting for queue-summary refresh',
  async ({ Screen, record, remove, deleteLabel, add }) => {
    jest
      .mocked(getActivityQueueSummary)
      .mockReturnValue(new Promise(() => undefined));
    jest
      .mocked(getCropProblemQueueSummary)
      .mockReturnValue(new Promise(() => undefined));
    (remove as jest.Mock).mockResolvedValue({ source: 'offline' });
    const alert = jest
      .spyOn(Alert, 'alert')
      .mockImplementation(() => undefined);
    let tree!: Renderer.ReactTestRenderer;
    try {
      await act(async () => {
        tree = Renderer.create(<Screen />);
      });
      await act(async () => {
        tree.root
          .findByProps({ accessibilityLabel: deleteLabel })
          .props.onPress();
      });
      const confirm = alert.mock.calls[0][2]?.find(
        button => button.text === 'Delete',
      )?.onPress;
      expect(confirm).toBeDefined();
      await act(async () => {
        await confirm!();
      });
      expect(remove).toHaveBeenCalledWith(record.id);
      expect(tree.root.findByType(FlatList).props.data).toHaveLength(0);
      expect(
        tree.root.findByProps({ accessibilityLabel: add }).props.disabled,
      ).not.toBe(true);
    } finally {
      await act(async () => tree?.unmount());
      alert.mockRestore();
    }
  },
);

test.each(cases)(
  '$key deletion errors clear busy state and permit retry',
  async ({ Screen, remove, deleteLabel }) => {
    (remove as jest.Mock).mockRejectedValue(
      new Error('Device storage is full'),
    );
    const alert = jest
      .spyOn(Alert, 'alert')
      .mockImplementation(() => undefined);
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    let tree!: Renderer.ReactTestRenderer;
    try {
      await act(async () => {
        tree = Renderer.create(<Screen />);
      });
      for (let attempt = 0; attempt < 2; attempt += 1) {
        await act(async () => {
          tree.root
            .findByProps({ accessibilityLabel: deleteLabel })
            .props.onPress();
        });
        const confirm = alert.mock.calls[attempt][2]?.find(
          button => button.text === 'Delete',
        )?.onPress;
        expect(confirm).toBeDefined();
        await act(async () => {
          await confirm!();
        });
        expect(
          tree.root.findByProps({ accessibilityLabel: deleteLabel }).props
            .disabled,
        ).not.toBe(true);
      }
      expect(remove).toHaveBeenCalledTimes(2);
    } finally {
      await act(async () => tree?.unmount());
      alert.mockRestore();
      warn.mockRestore();
    }
  },
);
