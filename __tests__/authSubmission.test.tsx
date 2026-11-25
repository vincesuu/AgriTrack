import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import LoginScreen from '../src/screens/LoginScreen';
import RegisterScreen from '../src/screens/RegisterScreen';
import BoholLocationPicker from '../src/components/BoholLocationPicker';
import { login, register } from '../src/services/authService';

jest.mock('../src/services/authService', () => ({
  login: jest.fn(),
  register: jest.fn(),
}));
test.each(['login', 'register'] as const)(
  '%s prevents duplicate requests and disables navigation and selectors during submission',
  async mode => {
    let complete!: (value: unknown) => void;
    const request = mode === 'login' ? login : register;
    (request as jest.Mock).mockReturnValue(
      new Promise(resolve => {
        complete = resolve;
      }),
    );
    const authenticated = jest.fn();
    let tree!: Renderer.ReactTestRenderer;
    await act(async () => {
      tree = Renderer.create(
        mode === 'login' ? (
          <LoginScreen
            onAuthenticated={authenticated}
            onOpenRegister={jest.fn()}
            onBackToEntry={jest.fn()}
          />
        ) : (
          <RegisterScreen
            onAuthenticated={authenticated}
            onOpenLogin={jest.fn()}
            onBackToEntry={jest.fn()}
          />
        ),
      );
    });
    await act(async () => {
      const fill = (label: string, value: string) =>
        tree.root
          .findByProps({ accessibilityLabel: label })
          .props.onChangeText(value);
      if (mode === 'login') {
        fill('Email address', 'farmer@example.com');
        fill('Password', 'example-password');
      } else {
        fill('Full name, required', 'Test Farmer');
        fill('Email address, required', 'farmer@example.com');
        fill('Password, required', 'example-password');
        fill('Confirm password, required', 'example-password');
        tree.root.findByType(BoholLocationPicker).props.onSelect('Carmen');
      }
    });
    await act(async () => {
      const submit = tree.root.findByProps({
        accessibilityLabel: mode === 'login' ? 'Log In' : 'Create account',
      }).props.onPress;
      submit();
      submit();
    });
    expect(request).toHaveBeenCalledTimes(1);
    expect(
      tree.root.findByProps({ accessibilityLabel: 'Back to sign in options' })
        .props.disabled,
    ).toBe(true);
    if (mode === 'register') {
      expect(tree.root.findByType(BoholLocationPicker).props.disabled).toBe(
        true,
      );
    } else {
      expect(
        tree.root.findByProps({ accessibilityLabel: 'Create account' }).props
          .disabled,
      ).toBe(true);
    }
    await act(async () => complete({ confirmationRequired: false }));
    expect(authenticated).toHaveBeenCalledTimes(1);
    await act(async () => tree.unmount());
  },
);
