import { Text, View } from 'react-native';

type SectionHeadingProps = {
  title: string;
  detail?: string;
};

function SectionHeading({ title, detail }: SectionHeadingProps) {
  return (
    <View className="mb-3 flex-row items-start gap-3">
      <View className="mt-1 h-7 w-1 rounded-full bg-leaf" />
      <View className="flex-1">
        <Text className="text-[18px] font-bold tracking-tight text-forest">
          {title}
        </Text>
        {detail ? (
          <Text className="mt-1 text-[13px] leading-[19px] text-muted">{detail}</Text>
        ) : null}
      </View>
    </View>
  );
}

export default SectionHeading;
