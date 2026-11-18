import { StyleSheet, Text, View } from 'react-native';
import { Cloud } from 'lucide-react-native';
import { colors, radii, spacing, typography } from '../constants/theme';

function CachedDataNotice({
  visible,
  message = "Couldn't refresh — showing saved data",
  variant = 'default',
}: {
  visible: boolean;
  message?: string;
  variant?: 'default' | 'prominent';
}) {
  if (!visible) {
    return null;
  }

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.container,
        variant === 'prominent' && styles.prominentContainer,
      ]}>
      {variant === 'prominent' ? (
        <View style={styles.iconContainer}>
          <Cloud color={colors.primary} size={18} strokeWidth={2} />
        </View>
      ) : null}
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'flex-start',
    marginBottom: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.84)',
    borderRadius: radii.lg,
    backgroundColor: 'rgba(255,255,255,0.62)',
  },
  prominentContainer: {
    width: '100%',
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
    borderRadius: radii.lg,
    backgroundColor: 'rgba(229,238,228,0.78)',
  },
  iconContainer: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: colors.surface,
  },
  text: {
    color: colors.primary,
    fontSize: typography.caption,
    fontWeight: '600',
    lineHeight: 18,
  },
});

export default CachedDataNotice;
