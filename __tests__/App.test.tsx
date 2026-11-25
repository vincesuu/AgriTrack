import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import App from '../App';
import {
  getCurrentSession,
  subscribeToAuthChanges,
  stopAuthAutoRefresh,
} from '../src/services/authService';
import LoginScreen from '../src/screens/LoginScreen';

const mockMounted = jest.fn();
const mockUnmounted = jest.fn();
const mockUnsubscribe = jest.fn();
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('../src/services/authService', () => ({
  getCurrentSession: jest.fn(),
  subscribeToAuthChanges: jest.fn(),
  startAuthAutoRefresh: jest.fn(),
  stopAuthAutoRefresh: jest.fn(),
}));
jest.mock('../src/navigation/MainTabNavigator', () => ({
  __esModule: true,
  default: () => {
    require('react').useEffect(() => {
      mockMounted();
      return mockUnmounted;
    }, []);
    return require('react').createElement(
      require('react-native').Text,
      null,
      'Authenticated navigator',
    );
  },
}));

const session = (id: string) =>
  ({ user: { id }, access_token: 'test-session' } as Session);
let authChange!: (event: AuthChangeEvent, next: Session | null) => void;
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(getCurrentSession).mockResolvedValue(session('user-a'));
  jest.mocked(subscribeToAuthChanges).mockImplementation(callback => {
    authChange = callback;
    return { unsubscribe: mockUnsubscribe } as never;
  });
});

test('replaces the complete navigator when the authenticated account changes', async () => {
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(<App />);
  });
  expect(mockMounted).toHaveBeenCalledTimes(1);
  await act(async () => authChange('SIGNED_IN', session('user-b')));
  expect(mockMounted).toHaveBeenCalledTimes(2);
  expect(mockUnmounted).toHaveBeenCalledTimes(1);
  await act(async () => authChange('TOKEN_REFRESHED', session('user-b')));
  expect(mockMounted).toHaveBeenCalledTimes(2);
  await act(async () => tree.unmount());
  expect(mockUnsubscribe).toHaveBeenCalledTimes(1);
  expect(stopAuthAutoRefresh).toHaveBeenCalledTimes(1);
});

test('a late bootstrap session cannot restore an account after sign-out', async () => {
  let finish!: (value: Session | null) => void;
  jest.mocked(getCurrentSession).mockReturnValue(
    new Promise(resolve => {
      finish = resolve;
    }),
  );
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(<App />);
  });
  await act(async () => {
    authChange('SIGNED_OUT', null);
    finish(session('old-user'));
  });
  expect(mockMounted).not.toHaveBeenCalled();
  await act(async () => tree.unmount());
});

test('a late login session read cannot undo a subsequent sign-out', async () => {
  jest.mocked(getCurrentSession).mockResolvedValueOnce(null);
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(<App />);
  });
  await act(async () => {
    tree.root.findByProps({ accessibilityLabel: 'Log In' }).props.onPress();
  });
  let finish!: (value: Session | null) => void;
  jest.mocked(getCurrentSession).mockReturnValue(
    new Promise(resolve => {
      finish = resolve;
    }),
  );
  await act(async () => {
    tree.root.findByType(LoginScreen).props.onAuthenticated();
  });
  await act(async () => {
    authChange('SIGNED_OUT', null);
    finish(session('old-user'));
  });
  expect(mockMounted).not.toHaveBeenCalled();
  await act(async () => tree.unmount());
});
