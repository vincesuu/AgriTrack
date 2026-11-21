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
          ? 'gap-3'
          : variant === 'glass'
          ? 'overflow-hidden rounded-[24px] border border-white/80 bg-white/75 shadow-md'
          : 'overflow-hidden rounded-[24px] border border-white/90 bg-white/85 shadow-sm'
      }
    >
      {children}
    </View>
  );
}

export function RecordListRow({
  children,
  isLast = false,
  variant = 'standard',
}: PropsWithChildren<{
  isLast?: boolean;
  variant?: 'standard' | 'card' | 'farm' | 'crop' | 'activity' | 'problem';
}>) {
  const cardClass =
    variant === 'farm'
      ? 'overflow-hidden rounded-[24px] border border-earth-light bg-surface p-4 shadow-sm'
      : variant === 'crop'
      ? 'overflow-hidden rounded-[24px] border border-sage/55 bg-white/90 p-4 shadow-sm'
      : variant === 'activity'
      ? 'overflow-hidden rounded-[24px] border border-white/10 bg-forest-deep p-4 shadow-md'
      : variant === 'problem'
      ? 'overflow-hidden rounded-[24px] border border-warning/30 bg-warning-light/40 p-4 shadow-sm'
      : 'overflow-hidden rounded-[26px] border border-line bg-surface-muted/50 p-4 shadow-sm';

  return (
    <View
      className={
        variant !== 'standard'
          ? cardClass
          : `p-4 ${isLast ? '' : 'border-b border-line/80'}`
      }
    >
      {children}
    </View>
  );
}

export default RecordList;
