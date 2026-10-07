import { Pressable, StyleSheet, Text } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { colors, radii, spacing, typography } from '../constants/theme';
import FeatureIcon from './FeatureIcon';

type QuickActionButtonProps = {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
};

function QuickActionButton({ label, icon: Icon, onPress }: QuickActionButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
      <FeatureIcon icon={Icon} size={36} iconSize={19} />
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 62,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
  },
  pressed: {
    backgroundColor: colors.primarySoft,
  },
  label: {
    color: colors.text,
    fontSize: typography.caption,
    fontWeight: '700',
    lineHeight: 16,
    textAlign: 'center',
  },
});

export default QuickActionButton;
