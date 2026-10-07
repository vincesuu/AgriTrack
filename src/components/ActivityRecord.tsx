import { StyleSheet, Text, View } from 'react-native';
import { ClipboardList } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { colors, spacing, typography } from '../constants/theme';
import FeatureIcon from './FeatureIcon';

type ActivityRecordProps = {
  title: string;
  date: string;
  detail: string;
  tone?: 'green' | 'earth' | 'amber';
  icon?: LucideIcon;
};

function ActivityRecord({
  title,
  date,
  detail,
  tone = 'green',
  icon: Icon = ClipboardList,
}: ActivityRecordProps) {
  return (
    <View style={styles.container}>
      <FeatureIcon
        icon={Icon}
        size={40}
        iconSize={18}
        tone={tone}
        style={styles.iconContainer}
      />
      <View style={styles.content}>
        <View style={styles.heading}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.date}>{date}</Text>
        </View>
        <Text style={styles.detail}>{detail}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  iconContainer: {
    marginTop: 2,
    marginRight: spacing.md,
  },
  content: {
    flex: 1,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: {
    flex: 1,
    color: colors.text,
    fontSize: typography.small,
    fontWeight: '700',
    lineHeight: 20,
  },
  date: {
    color: colors.textMuted,
    fontSize: typography.caption,
    fontWeight: '600',
    lineHeight: 20,
  },
  detail: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.caption,
    lineHeight: 18,
  },
});

export default ActivityRecord;
