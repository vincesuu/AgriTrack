import { useState, type PropsWithChildren } from 'react';
import {
  Image,
  StyleSheet,
  View,
  type ImageResizeMode,
  type ImageSourcePropType,
  type ImageStyle,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

type PhotoBackgroundProps = PropsWithChildren<{
  source?: ImageSourcePropType;
  resizeMode?: ImageResizeMode;
  style?: StyleProp<ViewStyle>;
  imageStyle?: StyleProp<ImageStyle>;
  accessible?: boolean;
  accessibilityLabel?: string;
  fallbackAccessibilityLabel?: string;
}>;

export default function PhotoBackground({
  source,
  resizeMode = 'cover',
  style,
  imageStyle,
  children,
  accessible,
  accessibilityLabel,
  fallbackAccessibilityLabel,
}: PhotoBackgroundProps) {
  const frameStyle = StyleSheet.flatten(style);
  const [failedSource, setFailedSource] = useState<ImageSourcePropType>();
  return (
    <View
      style={style}
      accessible={accessible}
      accessibilityLabel={
        failedSource === source
          ? fallbackAccessibilityLabel ?? accessibilityLabel
          : accessibilityLabel
      }
    >
      {source && failedSource !== source ? (
        <Image
          source={source}
          resizeMode={resizeMode}
          accessible={false}
          pointerEvents="none"
          onError={() => setFailedSource(source)}
          style={[
            styles.photo,
            { width: frameStyle?.width, height: frameStyle?.height },
            imageStyle,
          ]}
        />
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  photo: { ...StyleSheet.absoluteFill },
});
