import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { Image, StyleSheet, Text } from 'react-native';
import { Sprout } from 'lucide-react-native';
import {
  getActivityThumbnail,
  getCropThumbnail,
  getProblemThumbnail,
} from '../src/constants/agriculturalImages';
import TypeThumbnail from '../src/components/TypeThumbnail';
import PhotoBackground from '../src/components/PhotoBackground';
import ScreenLayout from '../src/components/ScreenLayout';
import { SafeAreaView } from 'react-native-safe-area-context';

test.each(['unidentified crop', 'experimental crop', 'unknown'])(
  '%s uses an illustration instead of an unrelated crop photo',
  crop => {
    expect(getCropThumbnail(crop)).toBeUndefined();
  },
);

test.each([
  ['palay', 'rice'],
  ['mais', 'corn'],
  ['saging', 'banana'],
  ['niyog', 'coconut'],
])('local crop name %s uses its crop photo', (alias, crop) => {
  expect(getCropThumbnail(alias)).toEqual(getCropThumbnail(crop));
  expect(getCropThumbnail(alias)).toBeDefined();
});

test('activity and problem fallbacks do not use farm photos or override explicit types', () => {
  expect(getActivityThumbnail('Other')).toBeUndefined();
  expect(getProblemThumbnail('Other', 'Unidentified damage')).toBeUndefined();
  expect(
    getProblemThumbnail('Weather Damage', 'pest damage after storm'),
  ).toBeUndefined();
  expect(getProblemThumbnail('Disease', 'Pest-like damage')).toEqual(
    require('../src/assets/agricultural/crop-disease.jpg'),
  );
  expect(getActivityThumbnail('Watering')).toEqual(
    require('../src/assets/agricultural/watering-plants.jpg'),
  );
});

test('a failed photo retains the illustration and switches its accessible description', async () => {
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(
      <TypeThumbnail
        icon={Sprout}
        label="Corn"
        source={12}
        foreground="#28543C"
      />,
    );
  });
  const frame = tree.root.findByType(PhotoBackground);
  expect(StyleSheet.flatten(frame.props.style)).toMatchObject({
    minHeight: 82,
  });
  expect(StyleSheet.flatten(frame.props.style).height).toBeUndefined();
  const caption = tree.root.findByType(Text);
  expect(StyleSheet.flatten(caption.props.style).backgroundColor).toBe(
    'rgba(255,255,255,0.92)',
  );
  await act(async () => {
    tree.root.findByType(Image).props.onError();
  });
  expect(tree.root.findAllByType(Image)).toHaveLength(0);
  expect(
    tree.root.findAllByProps({ accessibilityLabel: 'Corn illustration' })
      .length,
  ).toBeGreaterThan(0);
  expect(tree.root.findByType(Text).props.children).toBe('Corn');
  await act(async () => tree.unmount());
});

test.each(['weather', 'problems', 'profile'] as const)(
  '%s does not add a second top safe area below its navigation header',
  async variant => {
    let tree!: Renderer.ReactTestRenderer;
    await act(async () => {
      tree = Renderer.create(
        <ScreenLayout variant={variant} title="Records" subtitle="Details" />,
      );
    });
    expect(tree.root.findByType(SafeAreaView).props.edges).toEqual([
      'left',
      'right',
    ]);
    await act(async () => tree.unmount());
  },
);

test.each([undefined, 12])(
  'landscape record imagery retains its category when a photo is absent or fails (%s)',
  async source => {
    let tree!: Renderer.ReactTestRenderer;
    await act(async () => {
      tree = Renderer.create(
        <TypeThumbnail
          icon={Sprout}
          label="Planting"
          variant="landscape"
          source={source}
          foreground="#28543C"
        />,
      );
    });
    if (source) {
      expect(
        tree.root.findAllByProps({ accessibilityLabel: 'Planting photo' }).length,
      ).toBeGreaterThan(0);
      await act(async () => tree.root.findByType(Image).props.onError());
    }
    expect(tree.root.findAllByType(Image)).toHaveLength(0);
    expect(
      tree.root.findAllByProps({ accessibilityLabel: 'Planting illustration' })
        .length,
    ).toBeGreaterThan(0);
    expect(tree.root.findByType(Text).props.children).toBe('Planting');
    await act(async () => tree.unmount());
  },
);

test('photo frames preserve explicit dimensions beneath padded content', async () => {
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(
      <PhotoBackground
        source={3}
        style={{ width: 82, height: 90, padding: 8 }}
      />,
    );
  });
  expect(
    StyleSheet.flatten(tree.root.findByType(Image).props.style),
  ).toMatchObject({ width: 82, height: 90 });
  await act(async () => tree.unmount());
});
