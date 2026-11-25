import PhotoBackground from './PhotoBackground';
import { StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { radii } from '../constants/theme';

type TypeThumbnailProps = {
  icon: LucideIcon;
  label: string;
  source?: ImageSourcePropType;
  background?: string;
  foreground: string;
  size?: number;
  variant?: 'thumbnail' | 'landscape';
  imageFocus?: 'center' | 'bottom';
};

function TypeThumbnail({
  icon: Icon,
  label,
  source,
  background,
  foreground,
  size = 82,
  variant = 'thumbnail',
  imageFocus = 'center',
}: TypeThumbnailProps) {
  if (variant === 'landscape') {
    return (
      <View style={styles.landscapeInset}>
        <PhotoBackground
          accessible
          accessibilityLabel={`${label} ${source ? 'photo' : 'illustration'}`}
          fallbackAccessibilityLabel={`${label} illustration`}
          source={source}
          style={[styles.landscape, { backgroundColor: background ?? '#DCE8D3' }]}
          imageStyle={
            imageFocus === 'bottom' ? styles.bottomFocusedImage : undefined
          }
        >
          {!source ? <Icon color={foreground} size={54} strokeWidth={1.3} /> : null}
          <View style={styles.category}>
            <Icon color={foreground} size={14} strokeWidth={1.8} />
            <Text style={[styles.categoryText, { color: foreground }]}>
              {label}
            </Text>
          </View>
        </PhotoBackground>
      </View>
    );
  }
  return (
    <PhotoBackground
      accessible
      accessibilityLabel={`${label} ${source ? 'photo' : 'illustration'}`}
      fallbackAccessibilityLabel={`${label} illustration`}
      source={source}
      resizeMode="cover"
      style={[
        styles.frame,
        {
          width: size,
          minHeight: size,
          backgroundColor: background ?? '#DCE8D3',
        },
      ]}
      imageStyle={styles.image}
    >
      <View pointerEvents="none" style={styles.shade} />
      <View style={[styles.iconPlate, { borderColor: `${foreground}30` }]}>
        <Icon color={foreground} size={32} strokeWidth={1.9} />
      </View>
      <Text numberOfLines={1} style={[styles.label, { color: foreground }]}>
        {label}
      </Text>
    </PhotoBackground>
  );
}

const styles = StyleSheet.create({
  landscapeInset: { margin: 10, marginBottom: 0 },
  landscape: {
    width: '100%',
    aspectRatio: 2.6,
    borderRadius: 18,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomFocusedImage: { top: undefined, bottom: 0, height: '200%' },
  category: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.94)',
    maxWidth: '80%',
  },
  categoryText: {
    flexShrink: 1,
    fontSize: 10,
    fontWeight: '700',
  },
  frame: {
    paddingVertical: 4,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.52)',
    borderRadius: radii.lg,
  },
  image: {
    borderRadius: radii.lg,
  },
  shade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(16,41,31,0.18)',
  },
  iconPlate: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.72)',
  },
  label: {
    paddingHorizontal: 3,
    paddingVertical: 2,
    borderRadius: 5,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.92)',
    width: '88%',
    marginTop: 5,
    textAlign: 'center',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
});

export default TypeThumbnail;
