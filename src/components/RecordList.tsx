import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radii } from '../constants/theme';

function RecordList({
  children,
  variant = 'standard',
}: PropsWithChildren<{ variant?: 'standard' | 'glass' }>) {
  return (
    <View style={[styles.list, variant === 'glass' && styles.glassList]}>
      {children}
    </View>
  );
}

export function RecordListRow({
  children,
  isLast = false,
}: PropsWithChildren<{ isLast?: boolean }>) {
  return (
    <View style={[styles.row, !isLast && styles.divider]}>{children}</View>
  );
}

const styles = StyleSheet.create({
  list: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
  },
  glassList: {
    borderColor: colors.glassBorder,
    backgroundColor: colors.surfaceGlass,
    shadowColor: colors.primaryDark,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 1,
  },
  row: {
    padding: 18,
  },
  divider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
});

export default RecordList;
