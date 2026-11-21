import { StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { colors, radii } from '../constants/theme';

type FeatureIconTone =
  | 'green'
  | 'earth'
  | 'amber'
  | 'danger'
  | 'inverse'
  | 'nav'
  | 'navActive';

type FeatureIconProps = {
  icon: LucideIcon;
  size?: number;
  iconSize?: number;
  tone?: FeatureIconTone;
  style?: StyleProp<ViewStyle>;
};

const toneStyles: Record<
  FeatureIconTone,
  { backgroundColor: string; borderColor: string; color: string }
> = {
  green: {
    backgroundColor: '#E8F1E6',
    borderColor: '#D9E6D6',
    color: colors.primary,
  },
  earth: {
    backgroundColor: '#F5F0E8',
    borderColor: '#EAE1D4',
    color: colors.earth,
  },
  amber: {
    backgroundColor: '#F8F1E2',
    borderColor: '#EEE3C9',
    color: colors.warning,
  },
  danger: {
    backgroundColor: '#F7EBE8',
    borderColor: '#EEDBD6',
    color: colors.danger,
  },
  inverse: {
    backgroundColor: colors.leaf,
    borderColor: colors.leaf,
    color: '#FFFFFF',
  },
  nav: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderColor: 'rgba(255,255,255,0.12)',
    color: 'rgba(255,255,255,0.75)',
  },
  navActive: {
    backgroundColor: '#B9D88B',
    borderColor: '#B9D88B',
    color: colors.forestDeep,
  },
};

function FeatureIcon({
  icon: Icon,
  size = 44,
  iconSize = 21,
  tone = 'green',
  style,
}: FeatureIconProps) {
  const palette = toneStyles[tone];

  return (
    <View
      accessible={false}
      style={[
        styles.container,
        {
          width: size,
          height: size,
          backgroundColor: palette.backgroundColor,
          borderColor: palette.borderColor,
          borderRadius: Math.min(radii.md, size / 3),
        },
        style,
      ]}
    >
      <Icon color={palette.color} size={iconSize} strokeWidth={1.9} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
});

export default FeatureIcon;
