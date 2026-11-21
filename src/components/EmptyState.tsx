import { Pressable, Text, View } from 'react-native';
import { Sprout } from 'lucide-react-native';
import { colors } from '../constants/theme';
import type { LucideIcon } from 'lucide-react-native';

type EmptyStateProps = {
  title: string;
  description: string;
  icon?: LucideIcon;
  actionLabel?: string;
  onAction?: () => void;
};

function EmptyState({
  title,
  description,
  icon: Icon = Sprout,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <View className="items-center rounded-[24px] border border-line bg-surface-muted/70 px-6 py-7">
      <View className="mb-3 h-12 w-12 items-center justify-center rounded-[18px] border border-white bg-surface">
        <Icon color={colors.primary} size={21} strokeWidth={1.8} />
      </View>
      <Text className="text-center text-base font-bold text-text">{title}</Text>
      <Text className="mt-2 max-w-[300px] text-center text-sm leading-5 text-muted">
        {description}
      </Text>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          className="mt-4 min-h-11 flex-row items-center justify-center rounded-full bg-primary px-5"
          style={({ pressed }) => pressed && { opacity: 0.86 }}
        >
          <Text className="text-sm font-bold text-white">{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export default EmptyState;
