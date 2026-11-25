import PhotoBackground from './PhotoBackground';
import {
  StyleSheet,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { colors, radii } from '../constants/theme';

type AgriculturalThumbnailProps = {
  source: ImageSourcePropType;
  icon: LucideIcon;
  style?: StyleProp<ViewStyle>;
  iconSize?: number;
};

function AgriculturalThumbnail({
  source,
  icon: Icon,
  style,
  iconSize = 18,
}: AgriculturalThumbnailProps) {
  return (
    <PhotoBackground
      accessible={false}
      source={source}
      resizeMode="cover"
      style={[styles.frame, style]}
      imageStyle={styles.image}
    >
      <View pointerEvents="none" style={styles.photoShade} />
      <View pointerEvents="none" style={styles.iconBadge}>
        <Icon color={colors.forest} size={iconSize} strokeWidth={2} />
      </View>
    </PhotoBackground>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceMuted,
  },
  image: {
    borderRadius: radii.lg,
  },
  photoShade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(16,41,31,0.08)',
  },
  iconBadge: {
    position: 'absolute',
    left: 9,
    bottom: 9,
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.7)',
    borderRadius: radii.md,
    backgroundColor: 'rgba(247,242,230,0.94)',
  },
});

export default AgriculturalThumbnail;
