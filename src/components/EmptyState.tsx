import { StyleSheet, Text, View } from 'react-native';
import { Sprout } from 'lucide-react-native';
import { colors, radii, spacing, typography } from '../constants/theme';

type EmptyStateProps = {
  title: string;
  description: string;
};

function EmptyState({ title, description }: EmptyStateProps) {
  return (
    <View style={styles.container}>
      <View style={styles.marker}>
        <Sprout color={colors.primary} size={20} strokeWidth={1.8} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
  },
  marker: {
    width: 38,
    height: 38,
    marginBottom: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
  },
  title: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
    textAlign: 'center',
  },
  description: {
    maxWidth: 300,
    marginTop: spacing.sm,
    color: colors.textMuted,
    fontSize: typography.small,
    lineHeight: 21,
    textAlign: 'center',
  },
});

export default EmptyState;
