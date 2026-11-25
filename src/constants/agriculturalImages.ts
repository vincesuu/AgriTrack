import type { ImageSourcePropType } from 'react-native';

const boholFieldThumbnails = [
  require('../assets/agricultural/auth-entry-bohol-rice-fields-thumb.jpg'),
  require('../assets/agricultural/auth-login-bohol-rice-path-thumb.jpg'),
  require('../assets/agricultural/auth-register-bohol-rice-fields-thumb.jpg'),
] as const;

export function getBoholFieldThumbnail(index: number): ImageSourcePropType {
  return boholFieldThumbnails[index % boholFieldThumbnails.length];
}

const agriculturalThumbnails = {
  rice: boholFieldThumbnails[0],
  corn: require('../assets/agricultural/corn-field.jpg'),
  banana: require('../assets/agricultural/banana-plantation.jpg'),
  coconut: require('../assets/agricultural/coconut-trees.jpg'),
  landPreparation: require('../assets/agricultural/land-preparation.jpg'),
  planting: require('../assets/agricultural/planting-rice.jpg'),
  watering: require('../assets/agricultural/watering-plants.jpg'),
  fertilizer: require('../assets/agricultural/fertilizer.jpg'),
  harvesting: require('../assets/agricultural/harvesting-rice.jpg'),
  weeds: require('../assets/agricultural/crop-weeds.jpg'),
  pests: require('../assets/agricultural/crop-pests.jpg'),
  disease: require('../assets/agricultural/crop-disease.jpg'),
} as const;

const cropThumbnails = {
  rice: agriculturalThumbnails.rice,
  corn: agriculturalThumbnails.corn,
  banana: agriculturalThumbnails.banana,
  coconut: agriculturalThumbnails.coconut,
  mango: require('../assets/agricultural/crop-mango.jpg'),
  tomato: require('../assets/agricultural/crop-tomato.jpg'),
  chili: require('../assets/agricultural/crop-chili.jpg'),
  blackPepper: require('../assets/agricultural/crop-black-pepper.jpg'),
  vegetables: require('../assets/agricultural/crop-vegetables.jpg'),
  rootCrops: require('../assets/agricultural/crop-root-crops.jpg'),
  papaya: require('../assets/agricultural/crop-papaya.jpg'),
  guava: require('../assets/agricultural/crop-guava.jpg'),
  pineapple: require('../assets/agricultural/crop-pineapple.jpg'),
  oats: require('../assets/agricultural/crop-oats.jpg'),
  sorghum: require('../assets/agricultural/crop-sorghum.jpg'),
  wheat: require('../assets/agricultural/crop-wheat.jpg'),
  barley: require('../assets/agricultural/crop-barley.jpg'),
  eggplant: require('../assets/agricultural/crop-eggplant.jpg'),
  okra: require('../assets/agricultural/crop-okra.jpg'),
  squash: require('../assets/agricultural/crop-squash.jpg'),
  beans: require('../assets/agricultural/crop-beans.jpg'),
  cassava: require('../assets/agricultural/crop-cassava.jpg'),
  sweetPotato: require('../assets/agricultural/crop-sweet-potato.jpg'),
  taro: require('../assets/agricultural/crop-taro.jpg'),
  potato: require('../assets/agricultural/crop-potato.jpg'),
  carrot: require('../assets/agricultural/crop-carrot.jpg'),
  cabbage: require('../assets/agricultural/crop-cabbage.jpg'),
  onion: require('../assets/agricultural/crop-onion.jpg'),
  garlic: require('../assets/agricultural/crop-garlic.jpg'),
  peanut: require('../assets/agricultural/crop-peanut.jpg'),
  mungBean: require('../assets/agricultural/crop-mung-bean.jpg'),
  coffee: require('../assets/agricultural/crop-coffee.jpg'),
  cacao: require('../assets/agricultural/crop-cacao.jpg'),
  sugarcane: require('../assets/agricultural/crop-sugarcane.jpg'),
} as const;

export type CropImageCategory = keyof typeof cropThumbnails;

const cropAliases: Record<CropImageCategory, readonly string[]> = {
  rice: ['rice', 'palay', 'bigas'],
  corn: ['corn', 'maize', 'mais'],
  banana: ['banana', 'bananas', 'saging', 'saba', 'lakatan', 'latundan'],
  coconut: ['coconut', 'coconuts', 'niyog', 'lubi'],
  mango: ['mango', 'mangoes', 'mangos', 'mangga'],
  tomato: ['tomato', 'tomatoes', 'kamatis'],
  chili: [
    'chili',
    'chilli',
    'chilies',
    'chillies',
    'pepper',
    'peppers',
    'capsicum',
    'sili',
    'siling labuyo',
    'siling haba',
    'bell pepper',
    'atsal',
  ],
  blackPepper: [
    'black pepper',
    'black peppers',
    'peppercorn',
    'peppercorns',
    'paminta',
  ],
  vegetables: [
    'vegetable',
    'vegetables',
    'veggies',
    'gulay',
    'utan',
    'leafy greens',
  ],
  rootCrops: [
    'root crop',
    'root crops',
    'root vegetable',
    'root vegetables',
    'tubers',
    'lamang lupa',
  ],
  papaya: ['papaya', 'papayas', 'kapayas'],
  guava: ['guava', 'guavas', 'bayabas'],
  pineapple: ['pineapple', 'pineapples', 'pinya', 'pina'],
  oats: ['oat', 'oats', 'avena sativa'],
  sorghum: ['sorghum', 'sorgo'],
  wheat: ['wheat', 'trigo'],
  barley: ['barley'],
  eggplant: ['eggplant', 'eggplants', 'aubergine', 'talong'],
  okra: [
    'okra',
    'lady finger',
    'lady fingers',
    'ladys finger',
    'lady s finger',
  ],
  squash: ['squash', 'squashes', 'pumpkin', 'pumpkins', 'kalabasa'],
  beans: [
    'bean',
    'beans',
    'green bean',
    'green beans',
    'string bean',
    'string beans',
    'yardlong bean',
    'yardlong beans',
    'sitaw',
  ],
  cassava: [
    'cassava',
    'yuca',
    'tapioca',
    'kamoteng kahoy',
    'kamote kahoy',
    'balanghoy',
  ],
  sweetPotato: [
    'sweet potato',
    'sweet potatoes',
    'sweetpotato',
    'sweetpotatoes',
    'kamote',
    'camote',
  ],
  taro: ['taro', 'gabi', 'colocasia'],
  potato: ['potato', 'potatoes', 'patatas'],
  carrot: ['carrot', 'carrots', 'karot'],
  cabbage: ['cabbage', 'cabbages', 'repolyo'],
  onion: ['onion', 'onions', 'sibuyas'],
  garlic: ['garlic', 'bawang'],
  peanut: ['peanut', 'peanuts', 'groundnut', 'groundnuts', 'mani'],
  mungBean: [
    'mung bean',
    'mung beans',
    'mungbean',
    'mungbeans',
    'monggo',
    'munggo',
  ],
  coffee: [
    'coffee',
    'coffee bean',
    'coffee beans',
    'kape',
    'arabica',
    'robusta',
  ],
  cacao: [
    'cacao',
    'cocoa',
    'cacao bean',
    'cacao beans',
    'cocoa bean',
    'cocoa beans',
    'kakaw',
  ],
  sugarcane: ['sugarcane', 'sugar cane', 'tubo'],
};

function normalizeCropName(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const cropAliasEntries = (Object.keys(cropAliases) as CropImageCategory[])
  .flatMap(category =>
    cropAliases[category].map(alias => ({
      category,
      alias,
      generic: category === 'vegetables' || category === 'rootCrops',
    })),
  )
  .sort((left, right) => {
    // Specific names precede broad groups; longer aliases resolve overlapping
    // names such as sweet potato/potato and mung bean/bean consistently.
    return (
      Number(left.generic) - Number(right.generic) ||
      right.alias.length - left.alias.length
    );
  });

const exactCropAliases = new Map(
  cropAliasEntries.map(({ category, alias }) => [alias, category]),
);

export function getCropImageCategory(
  name: string,
): CropImageCategory | undefined {
  const normalized = normalizeCropName(name);
  const exact = exactCropAliases.get(normalized);
  if (exact) {
    return exact;
  }
  const words = ` ${normalized} `;
  return cropAliasEntries.find(({ alias }) => words.includes(` ${alias} `))
    ?.category;
}

export function getCropThumbnail(
  name: string,
): ImageSourcePropType | undefined {
  const category = getCropImageCategory(name);
  // All unsupported names share the existing generic illustration fallback.
  return category ? cropThumbnails[category] : undefined;
}

export function getActivityThumbnail(
  activityType: string,
): ImageSourcePropType | undefined {
  const normalized = activityType.toLowerCase();
  if (normalized.includes('land preparation')) {
    return agriculturalThumbnails.landPreparation;
  }
  if (normalized.includes('plant')) {
    return agriculturalThumbnails.planting;
  }
  if (normalized.includes('water')) {
    return agriculturalThumbnails.watering;
  }
  if (normalized.includes('fertil')) {
    return agriculturalThumbnails.fertilizer;
  }
  if (normalized.includes('weed')) {
    return agriculturalThumbnails.weeds;
  }
  if (normalized.includes('pest')) {
    return agriculturalThumbnails.pests;
  }
  if (normalized.includes('harvest')) {
    return agriculturalThumbnails.harvesting;
  }
  return undefined;
}

export function getProblemThumbnail(
  problemType: string,
  description: string,
): ImageSourcePropType | undefined {
  const type = problemType.trim().toLowerCase();
  const byType: Record<string, ImageSourcePropType | undefined> = {
    pest: agriculturalThumbnails.pests,
    weed: agriculturalThumbnails.weeds,
    disease: agriculturalThumbnails.disease,
    'nutrient deficiency': agriculturalThumbnails.fertilizer,
    'water issue': agriculturalThumbnails.watering,
    'weather damage': undefined,
  };
  if (Object.prototype.hasOwnProperty.call(byType, type)) {
    return byType[type];
  }
  const normalized = description.toLowerCase();
  if (/pest|insect|worm|bug|weevil/.test(normalized)) {
    return agriculturalThumbnails.pests;
  }
  if (/weed|kawatan/.test(normalized)) {
    return agriculturalThumbnails.weeds;
  }
  if (/disease|rot|blight|curl|leaf spot/.test(normalized)) {
    return agriculturalThumbnails.disease;
  }
  if (/nutrient|yellow|deficiency|fertilizer/.test(normalized)) {
    return agriculturalThumbnails.fertilizer;
  }
  if (/water|drought|wilt|dry/.test(normalized)) {
    return agriculturalThumbnails.watering;
  }
  if (/weather|flood|storm|wind/.test(normalized)) {
    return undefined;
  }
  return undefined;
}
