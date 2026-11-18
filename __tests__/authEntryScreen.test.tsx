import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import LoginScreen from '../src/screens/LoginScreen';
import AuthEntryScreen from '../src/screens/AuthEntryScreen';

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
    expect.arrayContaining([expect.objectContaining({ textAlign: 'center' })]),
  );
  expect(
    renderer.root.findByProps({ testID: 'login-button-frame' }).props.style,
  ).toEqual(
    expect.objectContaining({
      width: '100%',
      height: 56,
      marginTop: 18,
    }),
  );
  expect(
    renderer.root.findByProps({ accessibilityLabel: 'Create account' }),
  ).toBeTruthy();
  const emailInput = renderer.root.findByProps({
    accessibilityLabel: 'Email address',
  });
  expect(emailInput.props.style).toEqual(
    expect.arrayContaining([expect.objectContaining({ marginBottom: 14 })]),
  );
  const passwordInput = renderer.root.findByProps({
    accessibilityLabel: 'Password',
  });
  expect(passwordInput.props.style).toEqual(
    expect.arrayContaining([expect.objectContaining({ marginBottom: 0 })]),
  );
  ReactTestRenderer.act(() => renderer.unmount());
});
