import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import LoginScreen from '../src/screens/LoginScreen';
import AuthEntryScreen from '../src/screens/AuthEntryScreen';
import RegisterScreen from '../src/screens/RegisterScreen';
import { StyleSheet } from 'react-native';

test('shows the Bohol welcome and direct Log In and Sign Up actions', () => {
  const onOpenLogin = jest.fn();
  const onOpenRegister = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(
      <AuthEntryScreen
        mode="welcome"
        onOpenLogin={onOpenLogin}
        onOpenRegister={onOpenRegister}
      />,
    );
  });

  expect(
    renderer.root.findAll(
      node => node.children.join('') === 'A better way to grow.',
    ),
  ).toHaveLength(1);
  expect(
    renderer.root.findAll(
      node => node.children.join('') === 'MADE FOR BOHOL FARMS',
    ),
  ).toHaveLength(1);
  expect(
    renderer.root.findAll(
      node => node.children.join('') === 'Log in to my farm records',
    ),
  ).toHaveLength(1);
  expect(
    renderer.root.findAll(
      node => node.children.join('') === 'Create my AgriTrack account',
    ),
  ).toHaveLength(1);

  for (const label of [
    'Log in to my farm records',
    'Create my AgriTrack account',
  ]) {
    const text = renderer.root.find(node => node.children.join('') === label);
    expect(StyleSheet.flatten(text.props.style)).toMatchObject({
      flexShrink: 1,
      textAlign: 'center',
    });
  }

  ReactTestRenderer.act(() => {
    renderer.root.findByProps({ accessibilityLabel: 'Log In' }).props.onPress();
    renderer.root
      .findByProps({ accessibilityLabel: 'Sign Up / Create account' })
      .props.onPress();
  });

  expect(onOpenLogin).toHaveBeenCalledTimes(1);
  expect(onOpenRegister).toHaveBeenCalledTimes(1);
  ReactTestRenderer.act(() => renderer.unmount());
});

test('login actions follow the password field with the required spacing', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(
      <LoginScreen
        onOpenRegister={() => undefined}
        onBackToEntry={() => undefined}
        onAuthenticated={() => undefined}
      />,
    );
  });

  const loginButton = renderer.root.findByProps({
    accessibilityLabel: 'Log In',
  });
  const buttonStyles = loginButton.props.style({ pressed: false });
  expect(
    StyleSheet.flatten(
      renderer.root.findByProps({
        accessibilityLabel: 'Back to sign in options',
      }).props.style,
    ).top,
  ).toBe(0);
  expect(buttonStyles).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        width: '100%',
        minHeight: 56,
        height: 56,
        alignSelf: 'stretch',
        justifyContent: 'center',
      }),
    ]),
  );
  expect(renderer.root.findByProps({ children: 'Log In' }).props.style).toEqual(
    expect.objectContaining({
      textAlign: 'center',
      textAlignVertical: 'center',
      includeFontPadding: false,
      lineHeight: 20,
    }),
  );
  expect(
    renderer.root.findByProps({ testID: 'login-button-frame' }).props.style,
  ).toEqual(
    expect.objectContaining({
      width: '100%',
      height: 56,
      marginTop: 16,
    }),
  );
  expect(
    renderer.root.findByProps({ accessibilityLabel: 'Create account' }),
  ).toBeTruthy();
  const emailInput = renderer.root.findByProps({
    accessibilityLabel: 'Email address',
  });
  expect(emailInput.props.style).toEqual(
    expect.objectContaining({ minHeight: 52, flex: 1 }),
  );
  const passwordInput = renderer.root.findByProps({
    accessibilityLabel: 'Password',
  });
  expect(passwordInput.props.style).toEqual(
    expect.objectContaining({ minHeight: 52, flex: 1 }),
  );
  ReactTestRenderer.act(() => renderer.unmount());
});

test('register screen keeps all required fields and account navigation visible', () => {
  const onOpenLogin = jest.fn();
  const onBackToEntry = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(
      <RegisterScreen
        onOpenLogin={onOpenLogin}
        onBackToEntry={onBackToEntry}
        onAuthenticated={() => undefined}
      />,
    );
  });

  for (const accessibilityLabel of [
    'Full name, required',
    'Phone number',
    'Choose a municipality or city in Bohol',
    'Email address, required',
    'Password, required',
    'Confirm password, required',
  ]) {
    expect(renderer.root.findByProps({ accessibilityLabel })).toBeTruthy();
  }

  ReactTestRenderer.act(() => {
    renderer.root
      .findByProps({ accessibilityLabel: 'Log in to AgriTrack' })
      .props.onPress();
    renderer.root
      .findByProps({ accessibilityLabel: 'Back to sign in options' })
      .props.onPress();
  });
  expect(onOpenLogin).toHaveBeenCalledTimes(1);
  expect(onBackToEntry).toHaveBeenCalledTimes(1);
  for (const label of [
    'FARMER DETAILS',
    'BOHOL MUNICIPALITY',
    'ACCOUNT SECURITY',
  ]) {
    const text = renderer.root.find(node => node.children.join('') === label);
    expect(text.props.className).toContain('text-sage-bright');
  }
  ReactTestRenderer.act(() => renderer.unmount());
});
