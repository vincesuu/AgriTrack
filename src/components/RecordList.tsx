import type { PropsWithChildren } from 'react';
import { View } from 'react-native';

function RecordList({
  children,
  variant = 'standard',
}: PropsWithChildren<{ variant?: 'standard' | 'glass' | 'cards' }>) {
  return (
    <View
      className={
        variant === 'cards'
          ? 'gap-4'
          : variant === 'glass'
            ? 'overflow-hidden rounded-[28px] border border-white/80 bg-white/75 shadow-md'
            : 'overflow-hidden rounded-[28px] border border-white/90 bg-white/85 shadow-sm'
      }>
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
      className={
        variant === 'card'
          ? 'overflow-hidden rounded-[26px] border border-white/90 bg-white/80 p-4 shadow-md'
          : `p-4 ${isLast ? '' : 'border-b border-line/80'}`
      }>
      {children}
    </View>
  );
}

export default RecordList;
