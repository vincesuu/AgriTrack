import { Pressable, Text } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import FeatureIcon from './FeatureIcon';

type QuickActionButtonProps = {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
};

function QuickActionButton({ label, icon: Icon, onPress }: QuickActionButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="min-h-[96px] flex-grow basis-[29%] items-center justify-center gap-2 rounded-[24px] border border-white/15 bg-forest px-2 py-4 shadow-md"
      style={({ pressed }) =>
        pressed
          ? {
              borderColor: 'rgba(199,221,189,0.5)',
              backgroundColor: '#24543B',
            }
          : undefined
      }>
      <FeatureIcon icon={Icon} size={40} iconSize={19} tone="inverse" />
      <Text className="text-center text-xs font-bold leading-4 text-white">
        {label}
      </Text>
    </Pressable>
  );
}

export default QuickActionButton;
