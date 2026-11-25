import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { Image } from 'react-native';
import { Sprout } from 'lucide-react-native';
import {
  getCropImageCategory,
  getCropThumbnail,
} from '../src/constants/agriculturalImages';
import TypeThumbnail from '../src/components/TypeThumbnail';

const { createHash } = require('crypto');
const { readFileSync } = require('fs');
const path = require('path');

// These filenames also verify that the photo depicts the intended crop,
// rather than merely giving each crop a different but unrelated image.
const supportedCrops = [
  ['rice', 'rice', 'auth-entry-bohol-rice-fields-thumb.jpg'],
  ['corn', 'corn', 'corn-field.jpg'],
  ['banana', 'banana', 'banana-plantation.jpg'],
  ['coconut', 'coconut', 'coconut-trees.jpg'],
  ['mango', 'mango', 'crop-mango.jpg'],
  ['tomato', 'tomato', 'crop-tomato.jpg'],
  ['chili', 'chili', 'crop-chili.jpg'],
  ['black pepper', 'blackPepper', 'crop-black-pepper.jpg'],
  ['vegetables', 'vegetables', 'crop-vegetables.jpg'],
  ['root crops', 'rootCrops', 'crop-root-crops.jpg'],
  ['papaya', 'papaya', 'crop-papaya.jpg'],
  ['guava', 'guava', 'crop-guava.jpg'],
  ['pineapple', 'pineapple', 'crop-pineapple.jpg'],
  ['oats', 'oats', 'crop-oats.jpg'],
  ['sorghum', 'sorghum', 'crop-sorghum.jpg'],
  ['wheat', 'wheat', 'crop-wheat.jpg'],
  ['barley', 'barley', 'crop-barley.jpg'],
  ['eggplant', 'eggplant', 'crop-eggplant.jpg'],
  ['okra', 'okra', 'crop-okra.jpg'],
  ['squash', 'squash', 'crop-squash.jpg'],
  ['beans', 'beans', 'crop-beans.jpg'],
  ['cassava', 'cassava', 'crop-cassava.jpg'],
  ['sweet potato', 'sweetPotato', 'crop-sweet-potato.jpg'],
  ['taro', 'taro', 'crop-taro.jpg'],
  ['potato', 'potato', 'crop-potato.jpg'],
  ['carrot', 'carrot', 'crop-carrot.jpg'],
  ['cabbage', 'cabbage', 'crop-cabbage.jpg'],
  ['onion', 'onion', 'crop-onion.jpg'],
  ['garlic', 'garlic', 'crop-garlic.jpg'],
  ['peanut', 'peanut', 'crop-peanut.jpg'],
  ['mung bean', 'mungBean', 'crop-mung-bean.jpg'],
  ['coffee', 'coffee', 'crop-coffee.jpg'],
  ['cacao', 'cacao', 'crop-cacao.jpg'],
  ['sugarcane', 'sugarcane', 'crop-sugarcane.jpg'],
] as const;

function assetUri(crop: string): string {
  // React Native's Jest transformer identifies each bundled asset by filename.
  return (getCropThumbnail(crop) as unknown as { testUri: string }).testUri;
}

test.each(supportedCrops)(
  '%s uses its own bundled photo',
  (name, category, file) => {
    expect(getCropImageCategory(name)).toBe(category);
    expect(assetUri(name)).toMatch(
      new RegExp(`/${file.replace(/\./g, '\\.')}$`),
    );
  },
);

test('every supported crop category resolves to a distinct image and distinct JPEG content', () => {
  const sources = supportedCrops.map(([name]) => assetUri(name));
  expect(new Set(sources).size).toBe(supportedCrops.length);
  const hashes = supportedCrops.map(([, , filename]) => {
    const bytes = readFileSync(
      path.join('src/assets/agricultural', filename),
    );
    expect([bytes[0], bytes[1]]).toEqual([0xff, 0xd8]);
    return createHash('sha256').update(bytes).digest('hex');
  });
  expect(new Set(hashes).size).toBe(supportedCrops.length);
});

test.each([
  ['palay', 'rice'],
  ['mais', 'corn'],
  ['maize', 'corn'],
  ['saging', 'banana'],
  ['lakatan', 'banana'],
  ['niyog', 'coconut'],
  ['lubi', 'coconut'],
  ['mangga', 'mango'],
  ['mangoes', 'mango'],
  ['kamatis', 'tomato'],
  ['tomatoes', 'tomato'],
  ['pepper', 'chili'],
  ['bell pepper', 'chili'],
  ['sili', 'chili'],
  ['siling-labuyo', 'chili'],
  ['paminta', 'black pepper'],
  ['gulay', 'vegetables'],
  ['utan', 'vegetables'],
  ['mixed vegetables', 'vegetables'],
  ['lamang-lupa', 'root crops'],
  ['kapayas', 'papaya'],
  ['bayabas', 'guava'],
  ['piña', 'pineapple'],
  ['pinya', 'pineapple'],
  ['oat', 'oats'],
  ['sorgo', 'sorghum'],
  ['trigo', 'wheat'],
  ['talong', 'eggplant'],
  ['lady’s finger', 'okra'],
  ['kalabasa', 'squash'],
  ['sitaw', 'beans'],
  ['balanghoy', 'cassava'],
  ['kamoteng-kahoy', 'cassava'],
  ['camote', 'sweet potato'],
  ['gabi', 'taro'],
  ['patatas', 'potato'],
  ['karot', 'carrot'],
  ['repolyo', 'cabbage'],
  ['sibuyas', 'onion'],
  ['bawang', 'garlic'],
  ['mani', 'peanut'],
  ['monggo', 'mung bean'],
  ['kape', 'coffee'],
  ['kakaw', 'cacao'],
  ['tubo', 'sugarcane'],
])(
  '%s is an alias for %s, not a separate or unrelated photo',
  (alias, crop) => {
    expect(getCropThumbnail(alias)).toEqual(getCropThumbnail(crop));
    expect(getCropThumbnail(alias)).toBeDefined();
  },
);

test.each([
  ['  MANGGA  ', 'mango'],
  ['ＰＡＬＡＹ', 'rice'],
  ['Organic\u00a0CORN (yellow)', 'corn'],
  ['offline corn', 'corn'],
  ['OATS', 'oats'],
  ['Sweet_Potato', 'sweet potato'],
  ['SILING / LABUYO', 'chili'],
  ['root crops - cassava', 'cassava'],
  ['vegetables: tomatoes', 'tomato'],
  ['Kamote kahoy (root crop)', 'cassava'],
  ['Sweet potatoes (root crops)', 'sweet potato'],
  ['Mung beans', 'mung bean'],
  ['Coffee beans', 'coffee'],
  ['Cocoa beans', 'cacao'],
  ['Black pepper seedlings', 'black pepper'],
])('normalization and specificity resolve %s to %s', (name, crop) => {
  expect(getCropThumbnail(name)).toEqual(getCropThumbnail(crop));
  expect(getCropThumbnail(name)).toBeDefined();
});

test.each([
  '',
  '   ',
  'unknown',
  'unidentified crop',
  'cornflower',
  'peppermint',
  'price',
  'ricegrass',
  'mangosteen',
  'coconutty',
])('%s uses the single generic fallback instead of a substring match', name => {
  expect(getCropImageCategory(name)).toBeUndefined();
  expect(getCropThumbnail(name)).toBeUndefined();
});

test('the same thumbnail instance updates its image and recovers from a previous crop photo error', async () => {
  let tree!: Renderer.ReactTestRenderer;
  const thumbnail = (name: string) => (
    <TypeThumbnail
      icon={Sprout}
      label="Farm crop"
      source={getCropThumbnail(name)}
      foreground="#28543C"
    />
  );
  await act(async () => {
    tree = Renderer.create(thumbnail('corn'));
  });
  expect(tree.root.findByType(Image).props.source).toEqual(
    getCropThumbnail('corn'),
  );
  await act(async () => tree.root.findByType(Image).props.onError());
  expect(tree.root.findAllByType(Image)).toHaveLength(0);
  await act(async () => tree.update(thumbnail('mangga')));
  expect(tree.root.findByType(Image).props.source).toEqual(
    getCropThumbnail('mango'),
  );
  await act(async () => tree.update(thumbnail('tomato')));
  expect(tree.root.findByType(Image).props.source).toEqual(
    getCropThumbnail('tomato'),
  );
  await act(async () => tree.update(thumbnail('unknown')));
  expect(tree.root.findAllByType(Image)).toHaveLength(0);
  await act(async () => tree.unmount());
});
