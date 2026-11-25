import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import ProfileScreen from '../src/screens/ProfileScreen';
import {
  getFarmerProfile,
  updateFarmerProfile,
} from '../src/services/profileService';
import { logout } from '../src/services/authService';

let mockFocus!: () => (() => void) | void;
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (effect: () => void) => {
    mockFocus = effect;
    require('react').useEffect(effect, [effect]);
  },
}));
jest.mock('../src/services/profileService', () => ({
  getFarmerProfile: jest.fn(),
  updateFarmerProfile: jest.fn(),
}));
jest.mock('../src/services/authService', () => ({ logout: jest.fn() }));
const profile = {
  full_name: 'Original Farmer',
  phone: null,
  municipality: 'Carmen' as const,
  province: 'Bohol',
};
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(getFarmerProfile).mockResolvedValue(profile);
});

test('a late profile refresh cannot overwrite a completed save', async () => {
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(<ProfileScreen />);
  });
  let finishRefresh!: (value: typeof profile) => void;
  jest.mocked(getFarmerProfile).mockReturnValue(
    new Promise(resolve => {
      finishRefresh = resolve;
    }),
  );
  await act(async () => {
    mockFocus();
  });
  await act(async () => {
    tree.root
      .findByProps({ accessibilityLabel: 'Edit profile' })
      .props.onPress();
  });
  await act(async () => {
    tree.root
      .findByProps({ accessibilityLabel: 'Full name, required' })
      .props.onChangeText('Updated Farmer');
  });
  jest
    .mocked(updateFarmerProfile)
    .mockResolvedValue({ ...profile, full_name: 'Updated Farmer' });
  await act(async () => {
    await tree.root
      .findByProps({ accessibilityLabel: 'Save profile changes' })
      .props.onPress();
  });
  await act(async () => finishRefresh(profile));
  expect(
    tree.root.findAllByProps({ children: 'Updated Farmer' }).length,
  ).toBeGreaterThan(0);
  expect(
    tree.root.findAllByProps({ children: 'Original Farmer' }),
  ).toHaveLength(0);
  await act(async () => tree.unmount());
});

test('refresh failure retains the profile and exposes a retry action', async () => {
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(<ProfileScreen />);
  });
  jest.mocked(getFarmerProfile).mockRejectedValue(new Error('Offline'));
  await act(async () => {
    mockFocus();
  });
  expect(
    tree.root.findAllByProps({ children: 'Original Farmer' }).length,
  ).toBeGreaterThan(0);
  expect(
    tree.root.findByProps({ accessibilityLabel: 'Retry profile refresh' }),
  ).toBeTruthy();
  await act(async () => tree.unmount());
});

test('rapid sign-out taps send one request', async () => {
  let finish!: () => void;
  jest.mocked(logout).mockReturnValue(
    new Promise(resolve => {
      finish = resolve;
    }),
  );
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(<ProfileScreen />);
  });
  await act(async () => {
    const signOut = tree.root.findByProps({ accessibilityLabel: 'Sign out' })
      .props.onPress;
    signOut();
    signOut();
  });
  expect(logout).toHaveBeenCalledTimes(1);
  await act(async () => finish());
  await act(async () => tree.unmount());
});

test('a local profile save closes editing and validation/errors release submitting for retry', async () => {
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(<ProfileScreen />);
  });
  await act(async () => {
    tree.root
      .findByProps({ accessibilityLabel: 'Edit profile' })
      .props.onPress();
  });
  const changeName = async (name: string) =>
    act(async () => {
      tree.root
        .findByProps({ accessibilityLabel: 'Full name, required' })
        .props.onChangeText(name);
    });
  const save = async () =>
    act(async () => {
      await tree.root
        .findByProps({ accessibilityLabel: 'Save profile changes' })
        .props.onPress();
    });
  await changeName('');
  await save();
  expect(updateFarmerProfile).not.toHaveBeenCalled();
  expect(
    tree.root.findByProps({ accessibilityLabel: 'Save profile changes' }).props
      .disabled,
  ).not.toBe(true);
  await changeName('Offline farmer');
  jest
    .mocked(updateFarmerProfile)
    .mockRejectedValueOnce(new Error('Device storage is full'));
  await save();
  expect(
    tree.root.findByProps({ accessibilityLabel: 'Save profile changes' }).props
      .disabled,
  ).not.toBe(true);
  jest
    .mocked(updateFarmerProfile)
    .mockResolvedValue({ ...profile, full_name: 'Offline farmer' });
  await save();
  expect(updateFarmerProfile).toHaveBeenCalledTimes(2);
  expect(
    tree.root.findAllByProps({ accessibilityLabel: 'Save profile changes' }),
  ).toHaveLength(0);
  expect(
    tree.root.findByProps({ accessibilityLabel: 'Edit profile' }).props
      .disabled,
  ).not.toBe(true);
  await act(async () => tree.unmount());
});
