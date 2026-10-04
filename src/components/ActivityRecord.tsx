import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '../constants/theme';

type ActivityRecordProps = {
  title: string;
  date: string;
  detail: string;
  tone?: 'green' | 'earth' | 'amber';
};

const markerColors = {
  green: colors.primary,
  earth: colors.earth,
  amber: colors.warning,
};

function ActivityRecord({
  title,
  date,
  detail,
  tone = 'green',
}: ActivityRecordProps) {
  return (
    <View style={styles.container}>
      <View style={[styles.marker, { backgroundColor: markerColors[tone] }]} />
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
    alignItems: 'flex-start',
    paddingVertical: spacing.xs,
  },
  marker: {
    width: 4,
    minHeight: 38,
    marginTop: 2,
    marginRight: spacing.md,
    borderRadius: 3,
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
    fontSize: typography.small,
    lineHeight: 20,
  },
});

export default ActivityRecord;
