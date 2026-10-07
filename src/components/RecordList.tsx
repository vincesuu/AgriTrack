import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radii } from '../constants/theme';

function RecordList({
  children,
  variant = 'standard',
}: PropsWithChildren<{ variant?: 'standard' | 'glass' | 'cards' }>) {
  return (
    <View
      style={[
        styles.list,
        variant === 'glass' && styles.glassList,
        variant === 'cards' && styles.cardList,
      ]}>
      {children}
    </View>
  );
}

export function RecordListRow({
  children,
  isLast = false,
  variant = 'standard',
}: PropsWithChildren<{ isLast?: boolean; variant?: 'standard' | 'card' }>) {
  return (
    <View
      style={[
        styles.row,
        variant === 'card' && styles.cardRow,
        variant !== 'card' && !isLast && styles.divider,
      ]}>
      {children}
    </View>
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
    borderColor: colors.border,
    backgroundColor: colors.surface,
    shadowColor: colors.primaryDark,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.035,
    shadowRadius: 9,
    elevation: 1,
  },
  cardList: {
    overflow: 'visible',
    gap: 12,
    borderWidth: 0,
    borderRadius: 0,
    backgroundColor: 'transparent',
  },
  row: {
    padding: 18,
  },
  cardRow: {
    overflow: 'hidden',
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.035,
    shadowRadius: 9,
    elevation: 1,
  },
  divider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
});

export default RecordList;
