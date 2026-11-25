import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Pencil from 'lucide-react-native/icons/pencil';
import Trash2 from 'lucide-react-native/icons/trash';
import { colors, radii, spacing, typography } from '../constants/theme';

type IconActionButtonProps = {
  label: string;
  action: 'edit' | 'delete';
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'default' | 'farm' | 'quiet';
};

function IconActionButton({
  label,
  action,
  onPress,
  disabled = false,
  loading = false,
  variant = 'default',
}: IconActionButtonProps) {
  const isDestructive = action === 'delete';
  const Icon = isDestructive ? Trash2 : Pencil;

  return (
    <Pressable
      cssInterop={false}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === 'farm' && styles.farmButton,
        isDestructive && styles.destructive,
        variant === 'farm' && isDestructive && styles.farmDestructive,
        variant === 'quiet' && styles.quietButton,
        pressed && (isDestructive ? styles.destructivePressed : styles.pressed),
        disabled && styles.disabled,
      ]}>
      {loading ? (
        <ActivityIndicator
          color={isDestructive ? colors.danger : colors.primary}
          size="small"
        />
      ) : (
        <View
          style={[
            styles.iconContainer,
            isDestructive && styles.destructiveIconContainer,
            variant === 'quiet' && styles.quietIcon,
          ]}>
          <Icon
            color={isDestructive ? colors.danger : colors.primary}
            size={14}
            strokeWidth={2}
          />
        </View>
      )}
      <Text style={[styles.label, isDestructive && styles.destructiveLabel]}>
        {action === 'edit' ? 'Edit' : 'Delete'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  quietButton: {
    minWidth: 72,
    paddingHorizontal: spacing.sm,
    borderColor: 'transparent',
    borderRadius: radii.pill,
    backgroundColor: 'transparent',
  },
  quietIcon: { backgroundColor: 'transparent', width: 18 },
  button: {
    minWidth: 76,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
  },
  destructive: {
    borderColor: colors.border,
  },
  iconContainer: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    backgroundColor: colors.primarySoft,
  },
  destructiveIconContainer: {
    backgroundColor: colors.earthSoft,
  },
  farmButton: {
    minWidth: 88,
    borderColor: colors.glassBorder,
    borderRadius: radii.lg,
    backgroundColor: colors.primarySoft,
  },
  farmDestructive: {
    backgroundColor: colors.earthSoft,
  },
  pressed: {
    backgroundColor: colors.primarySoft,
  },
  destructivePressed: {
    backgroundColor: colors.earthSoft,
  },
  label: {
    color: colors.primary,
    fontSize: typography.caption,
    fontWeight: '700',
  },
  destructiveLabel: {
    color: colors.danger,
  },
  disabled: {
    opacity: 0.55,
  },
});

export default IconActionButton;
