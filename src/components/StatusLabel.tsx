import { StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing, typography } from '../constants/theme';

type StatusLabelProps = {
  label: string;
  tone?: 'green' | 'earth' | 'amber' | 'danger';
  variant?: 'default' | 'crop' | 'problem';
};

const toneStyles = {
  green: {
    backgroundColor: colors.primarySoft,
    color: colors.primary,
  },
  earth: {
    backgroundColor: colors.earthSoft,
    color: colors.earth,
  },
  amber: {
    backgroundColor: colors.warningSoft,
    color: colors.warning,
  },
  danger: {
    backgroundColor: '#F3E5E2',
    color: colors.danger,
  },
  planned: {
    backgroundColor: colors.earthSoft,
    color: colors.earth,
  },
  planted: {
    backgroundColor: colors.primarySoft,
    color: colors.primary,
  },
  growing: {
    backgroundColor: '#E1EEE2',
    color: '#386744',
  },
  ready: {
    backgroundColor: '#F5EFDF',
    color: '#805F26',
  },
  harvested: {
    backgroundColor: colors.surfaceMuted,
    color: colors.textMuted,
  },
  low: {
    backgroundColor: colors.surfaceMuted,
    color: colors.textMuted,
  },
  moderate: {
    backgroundColor: colors.earthSoft,
    color: colors.earth,
  },
  high: {
    backgroundColor: colors.warningSoft,
    color: colors.warning,
  },
  critical: {
    backgroundColor: '#F3E5E2',
    color: colors.danger,
  },
  open: {
    backgroundColor: colors.warningSoft,
    color: colors.warning,
  },
  monitoring: {
    backgroundColor: colors.primarySoft,
    color: colors.primary,
  },
  resolved: {
    backgroundColor: colors.surfaceMuted,
    color: colors.textMuted,
  },
};

function StatusLabel({
  label,
  tone = 'green',
  variant = 'default',
}: StatusLabelProps) {
  const cropTone =
    label === 'Planned'
      ? 'planned'
      : label === 'Planted'
        ? 'planted'
        : label === 'Growing'
          ? 'growing'
          : label === 'Ready for Harvest'
            ? 'ready'
            : label === 'Harvested'
              ? 'harvested'
              : null;
  const problemTone =
    label === 'Low'
      ? 'low'
      : label === 'Moderate'
        ? 'moderate'
        : label === 'High'
          ? 'high'
          : label === 'Critical'
              ? 'critical'
              : label === 'Open'
                ? 'open'
                : label === 'Monitoring'
                  ? 'monitoring'
                  : label === 'Resolved'
                    ? 'resolved'
                    : null;
  const toneStyle =
    variant === 'crop' && cropTone
      ? toneStyles[cropTone]
      : variant === 'problem' && problemTone
        ? toneStyles[problemTone]
        : toneStyles[tone];

  return (
    <View
      style={[
        styles.container,
        variant === 'crop' && styles.cropContainer,
        { backgroundColor: toneStyle.backgroundColor },
      ]}>
      <Text style={[styles.label, { color: toneStyle.color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
  },
  label: {
    fontSize: typography.caption,
    fontWeight: '600',
  },
  cropContainer: {
    marginTop: 0,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
});

export default StatusLabel;
