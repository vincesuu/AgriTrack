import type { ImageSourcePropType } from 'react-native';

const boholFieldThumbnails = [
  require('../assets/auth/auth-entry-bohol-rice-fields.jpg'),
  require('../assets/auth/auth-login-bohol-rice-path.jpg'),
  require('../assets/auth/auth-register-bohol-rice-fields.jpg'),
] as const;

export function getBoholFieldThumbnail(index: number): ImageSourcePropType {
  return boholFieldThumbnails[index % boholFieldThumbnails.length];
}
