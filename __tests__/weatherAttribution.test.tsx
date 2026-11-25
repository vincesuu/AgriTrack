import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { Alert, Linking, Text } from 'react-native';
import WeatherAttribution from '../src/components/WeatherAttribution';
const { readFileSync } = require('fs') as {
  readFileSync: (path: string, encoding: string) => string;
};

test('weather attribution opens the provider and data licence, with a useful browser failure state', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(<WeatherAttribution />);
  });
  const links = tree.root.findAllByType(Text);
  await act(async () => {
    links[0].props.onPress();
    links[1].props.onPress();
  });
  expect(open).toHaveBeenNthCalledWith(1, 'https://open-meteo.com/');
  expect(open).toHaveBeenNthCalledWith(
    2,
    'https://creativecommons.org/licenses/by/4.0/',
  );
  open.mockRejectedValueOnce(new Error('No browser'));
  await act(async () => links[0].props.onPress());
  expect(alert).toHaveBeenCalledWith('Could not open link', expect.any(String));
  await act(async () => tree.unmount());
  jest.restoreAllMocks();
});

test('the release APK assets receive the complete agricultural image credits', () => {
  expect(
    readFileSync('android/app/src/main/assets/PHOTO_CREDITS.txt', 'utf8'),
  ).toBe(readFileSync('src/assets/auth/CREDITS.txt', 'utf8'));
});
