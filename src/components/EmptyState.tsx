import { Text, View } from 'react-native';
import { Sprout } from 'lucide-react-native';
import { colors } from '../constants/theme';

type EmptyStateProps = {
  title: string;
  description: string;
};

function EmptyState({ title, description }: EmptyStateProps) {
  return (
    <View className="items-center rounded-[28px] border border-white/90 bg-white/80 px-6 py-8 shadow-sm">
      <View className="mb-3 h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft">
        <Sprout color={colors.primary} size={20} strokeWidth={1.8} />
      </View>
      <Text className="text-center text-base font-bold text-text">{title}</Text>
      <Text className="mt-2 max-w-[300px] text-center text-sm leading-5 text-muted">
        {description}
      </Text>
    </View>
  );
}

export default EmptyState;
