import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { cssInterop } from 'react-native-css-interop';
import IconActionButton from '../src/components/IconActionButton';
import { colors } from '../src/constants/theme';

// Jest normally skips core interop registration. Enable it to exercise the
// same NativeWind wrapping as the device, where callbacks can lose styles.
cssInterop(Pressable, { className: 'style' });

it('preserves native button layout and pressed styles with NativeWind enabled', async () => {
  const onPress = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <IconActionButton action="edit" label="Edit crop" onPress={onPress} />,
    );
  });
  try {
    const button = renderer.root.findAll(
      node =>
        node.props.accessibilityLabel === 'Edit crop' &&
        typeof node.props.style === 'function',
    )[0];
    expect(button).toBeDefined();
    const nativeStyle = button.props.style;
    expect(typeof nativeStyle).toBe('function');
    expect(StyleSheet.flatten(nativeStyle({ pressed: false }))).toMatchObject({
      flexDirection: 'row',
      minHeight: 44,
      backgroundColor: colors.surface,
    });
    expect(StyleSheet.flatten(nativeStyle({ pressed: true }))).toMatchObject({
      backgroundColor: colors.primarySoft,
    });
    button.props.onPress();
    expect(onPress).toHaveBeenCalledTimes(1);
  } finally {
    await act(async () => renderer.unmount());
  }
});
