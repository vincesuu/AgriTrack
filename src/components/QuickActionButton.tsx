import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { colors, radii, spacing, typography } from '../constants/theme';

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
      <View style={styles.markContainer}>
        <Icon color={colors.primary} size={19} strokeWidth={2} />
      </View>
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 72,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceGlass,
    shadowColor: colors.primaryDark,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  pressed: {
    backgroundColor: colors.sage,
  },
  markContainer: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
    borderRadius: radii.lg,
    backgroundColor: colors.sage,
  },
  label: {
    color: colors.text,
    fontSize: typography.small,
    fontWeight: '700',
    lineHeight: 19,
    textAlign: 'center',
  },
});

export default QuickActionButton;
