import { Pressable, Text } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import FeatureIcon from './FeatureIcon';

type QuickActionButtonProps = {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
};

function QuickActionButton({
  label,
  icon: Icon,
  onPress,
}: QuickActionButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="min-h-[78px] w-[78px] items-center justify-center gap-1.5 rounded-[19px] border border-white/15 bg-forest-deep/80 px-1.5 py-2 shadow-sm"
      style={({ pressed }) =>
        pressed
          ? {
              borderColor: 'rgba(199,221,189,0.62)',
              backgroundColor: 'rgba(44,91,56,0.95)',
            }
          : undefined
      }
    >
      <FeatureIcon icon={Icon} size={36} iconSize={18} tone="inverse" />
      <Text className="text-center text-[10px] font-bold leading-[14px] text-white">
        {label}
      </Text>
    </Pressable>
  );
}

export default QuickActionButton;
