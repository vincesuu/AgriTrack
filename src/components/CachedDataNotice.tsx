import { StyleSheet, Text, View } from 'react-native';
import Cloud from 'lucide-react-native/icons/cloud';
import { colors, radii, spacing, typography } from '../constants/theme';

function CachedDataNotice({
  visible,
  message = "Showing saved data; updates will retry when you're back online.",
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
      ]}
    >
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
    alignSelf: 'flex-start',
    maxWidth: '100%',
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.76)',
    borderRadius: radii.pill,
    backgroundColor: 'rgba(229,238,228,0.6)',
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
    flexShrink: 1,
    color: colors.primary,
    fontSize: typography.caption,
    fontWeight: '600',
    lineHeight: 18,
  },
});

export default CachedDataNotice;
