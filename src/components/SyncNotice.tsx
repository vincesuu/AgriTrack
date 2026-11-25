import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import CloudOff from 'lucide-react-native/icons/cloud-off';
import CloudUpload from 'lucide-react-native/icons/cloud-upload';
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
      ]}
    >
      {variant === 'prominent' ? (
        <View
          style={[
            styles.iconContainer,
            hasFailure && styles.failedIconContainer,
          ]}
        >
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
            ? 'Updating your records…'
            : hasFailure
            ? 'Some updates need another try'
            : 'Waiting to sync'}
        </Text>
        {pendingCount > 0 || hasFailure ? (
          <Text style={styles.detail}>
            Saved on this device. Updates sync when you’re back online.
          </Text>
        ) : null}
      </View>
      <Pressable
        cssInterop={false}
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
        ]}
      >
        {isSyncing ? (
          <ActivityIndicator color={colors.primary} size="small" />
        ) : (
          <Text style={styles.buttonText}>
            {hasFailure ? 'Try again' : 'Sync now'}
          </Text>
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
    borderColor: 'rgba(255,255,255,0.84)',
    borderRadius: radii.lg,
    backgroundColor: 'rgba(229,238,228,0.76)',
  },
  prominentContainer: {
    minHeight: 56,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderColor: 'rgba(255,255,255,0.9)',
    borderRadius: radii.lg,
    backgroundColor: 'rgba(229,238,228,0.64)',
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
    backgroundColor: colors.surface,
  },
  failedIconContainer: {
    backgroundColor: colors.surface,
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
    minHeight: 44,
    minWidth: 82,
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
