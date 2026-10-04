import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { CloudOff, CloudUpload } from 'lucide-react-native';
import { colors, radii, spacing, typography } from '../constants/theme';

type SyncNoticeProps = {
  pendingCount: number;
  failedCount: number;
  isSyncing: boolean;
  onSync: () => void;
  itemLabel?: string;
  variant?: 'default' | 'prominent';
};

function SyncNotice({
  pendingCount,
  failedCount,
  isSyncing,
  onSync,
  itemLabel = 'farm',
  variant = 'default',
}: SyncNoticeProps) {
  if (pendingCount === 0 && failedCount === 0 && !isSyncing) {
    return null;
  }

  const hasFailure = failedCount > 0;
  return (
    <View
      style={[
        styles.container,
        variant === 'prominent' && styles.prominentContainer,
        hasFailure && styles.failed,
      ]}>
      {variant === 'prominent' ? (
        <View
          style={[
            styles.iconContainer,
            hasFailure && styles.failedIconContainer,
          ]}>
          {hasFailure ? (
            <CloudOff color={colors.warning} size={19} strokeWidth={2} />
          ) : (
            <CloudUpload color={colors.primary} size={19} strokeWidth={2} />
          )}
        </View>
      ) : null}
      <View style={styles.message}>
        <Text style={[styles.title, hasFailure && styles.failedText]}>
          {isSyncing
            ? `Syncing ${itemLabel} changes…`
            : hasFailure
              ? `${failedCount} ${itemLabel} change${failedCount === 1 ? '' : 's'} need attention`
              : `${pendingCount} ${itemLabel} change${pendingCount === 1 ? '' : 's'} pending sync`}
        </Text>
        {!isSyncing && pendingCount > 0 ? (
          <Text style={styles.detail}>Saved on this device</Text>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Sync ${itemLabel} changes`}
        accessibilityState={{ disabled: isSyncing }}
        disabled={isSyncing}
        onPress={onSync}
        style={({ pressed }) => [
          styles.button,
          variant === 'prominent' && styles.prominentButton,
          pressed && !isSyncing && styles.pressed,
          isSyncing && styles.disabled,
        ]}>
        {isSyncing ? (
          <ActivityIndicator color={colors.primary} size="small" />
        ) : (
          <Text style={styles.buttonText}>{hasFailure ? 'Retry' : 'Sync now'}</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
  },
  prominentContainer: {
    minHeight: 70,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderColor: colors.glassBorder,
    borderRadius: radii.lg,
    backgroundColor: 'rgba(229, 238, 228, 0.92)',
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 1,
  },
  failed: {
    borderColor: colors.warningSoft,
    backgroundColor: colors.warningSoft,
  },
  iconContainer: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
  },
  failedIconContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.68)',
  },
  message: {
    flex: 1,
  },
  title: {
    color: colors.primary,
    fontSize: typography.caption,
    fontWeight: '700',
  },
  failedText: {
    color: colors.warning,
  },
  detail: {
    marginTop: 2,
    color: colors.textMuted,
    fontSize: typography.caption,
  },
  button: {
    minHeight: 36,
    minWidth: 68,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
  },
  prominentButton: {
    minHeight: 44,
    minWidth: 86,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(40, 84, 60, 0.12)',
  },
  buttonText: {
    color: colors.primary,
    fontSize: typography.caption,
    fontWeight: '700',
  },
  pressed: {
    backgroundColor: colors.border,
  },
  disabled: {
    opacity: 0.6,
  },
});

export default SyncNotice;
