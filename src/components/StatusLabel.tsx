import { Text, View } from 'react-native';
import { colors } from '../constants/theme';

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
      className={[
        'self-start rounded-full border border-white/60 px-2.5 py-1',
        variant === 'default' ? 'mt-2' : '',
      ].join(' ')}
      style={{ backgroundColor: toneStyle.backgroundColor }}
    >
      <Text
        className={
          variant === 'problem'
            ? 'text-[11px] font-semibold'
            : 'text-[10px] font-extrabold tracking-wide'
        }
        style={{ color: toneStyle.color }}
      >
        {label}
      </Text>
    </View>
  );
}

export default StatusLabel;
