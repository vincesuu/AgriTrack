import { StyleSheet, Text, View } from 'react-native';
import ClipboardList from 'lucide-react-native/icons/clipboard-list';
import type { LucideIcon } from 'lucide-react-native';
import FeatureIcon from './FeatureIcon';

type ActivityRecordProps = {
  title: string;
  date: string;
  detail: string;
  tone?: 'green' | 'earth' | 'amber';
  icon?: LucideIcon;
};

function ActivityRecord({
  title,
  date,
  detail,
  tone = 'green',
  icon: Icon = ClipboardList,
}: ActivityRecordProps) {
  return (
    <View className="flex-row items-center py-1">
      <FeatureIcon
        icon={Icon}
        size={40}
        iconSize={18}
        tone={tone}
        style={styles.iconContainer}
      />
      <View className="min-w-0 flex-1">
        <View className="flex-row items-start justify-between gap-2">
          <Text className="flex-1 text-sm font-bold leading-5 text-text">
            {title}
          </Text>
          <Text className="text-xs font-semibold leading-5 text-muted">
            {date}
          </Text>
        </View>
        <Text className="mt-1 text-xs leading-[18px] text-muted">{detail}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  iconContainer: {
    marginTop: 2,
    marginRight: 12,
  },
});

export default ActivityRecord;
