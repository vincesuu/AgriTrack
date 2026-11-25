import { Text, View } from 'react-native';
import LandPlot from 'lucide-react-native/icons/land-plot';
import MapPin from 'lucide-react-native/icons/map-pin';
import Sprout from 'lucide-react-native/icons/sprout';
import Tractor from 'lucide-react-native/icons/tractor';
import { colors } from '../constants/theme';
import type { Crop } from '../types/crop';
import type { FarmRecord } from '../types/farm';
import StatusLabel from './StatusLabel';

type FarmCardProps = {
  farm: FarmRecord;
};

type CropCardProps = {
  crop: Crop;
  farmName: string;
  expectedHarvest: string;
};

function HomeFarmCard({ farm }: FarmCardProps) {
  return (
    <View className="w-[48%] overflow-hidden rounded-[24px] border border-earth-light bg-earth-light/70 shadow-sm">
      <View className="h-1 bg-leaf" />
      <View className="min-h-[153px] p-3">
        <View className="mb-3 flex-row items-start justify-between gap-2">
          <View className="h-9 w-9 items-center justify-center rounded-xl bg-primary-soft">
            <Tractor color={colors.primary} size={18} strokeWidth={1.9} />
          </View>
          <View className="items-end">
            <Text className="text-[9px] font-bold tracking-wider text-muted">
              AREA
            </Text>
            <View className="mt-0.5 flex-row items-center gap-1">
              <LandPlot color={colors.earth} size={13} strokeWidth={2} />
              <Text className="text-xs font-bold text-forest">
                {farm.area_hectares} ha
              </Text>
            </View>
          </View>
        </View>
        <Text numberOfLines={1} className="text-sm font-bold text-text">
          {farm.farm_name}
        </Text>
        <View className="mt-1 flex-row items-center gap-1">
          <MapPin color={colors.sageDark} size={12} strokeWidth={2} />
          <Text numberOfLines={1} className="flex-1 text-xs text-muted">
            {farm.municipality}, Bohol
          </Text>
        </View>
        <View className="mt-3 flex-row items-center gap-1.5 border-t border-line pt-2">
          <Sprout color={colors.primary} size={14} strokeWidth={2} />
          <Text
            numberOfLines={1}
            className="flex-1 text-xs font-semibold text-primary"
          >
            {farm.primary_crop}
          </Text>
        </View>
        {farm.syncStatus ? (
          <StatusLabel
            label={
              farm.syncStatus === 'failed'
                ? 'Sync failed'
                : farm.syncStatus === 'syncing'
                ? 'Syncing'
                : 'Pending sync'
            }
            tone={farm.syncStatus === 'failed' ? 'amber' : 'green'}
          />
        ) : null}
      </View>
    </View>
  );
}

function HomeCropCard({ crop, farmName, expectedHarvest }: CropCardProps) {
  return (
    <View className="w-[48%] overflow-hidden rounded-[22px] border border-sage-light bg-sage-light/70 shadow-sm">
      <View className="h-1 bg-sage-bright" />
      <View className="min-h-[153px] p-3">
        <View className="mb-3 flex-row items-start justify-between gap-2">
          <View className="h-9 w-9 items-center justify-center rounded-xl bg-sage-light">
            <Sprout color={colors.primary} size={19} strokeWidth={1.9} />
          </View>
          <StatusLabel label={crop.status} variant="crop" />
        </View>
        <Text numberOfLines={1} className="text-sm font-bold text-text">
          {crop.crop_name}
        </Text>
        {crop.variety ? (
          <Text numberOfLines={1} className="mt-0.5 text-xs text-sage">
            {crop.variety}
          </Text>
        ) : null}
        <Text numberOfLines={1} className="mt-1 text-xs text-muted">
          {farmName}
        </Text>
        <Text numberOfLines={2} className="mt-2 text-xs leading-4 text-muted">
          {expectedHarvest}
        </Text>
        {crop.syncStatus ? (
          <StatusLabel
            label={
              crop.syncStatus === 'failed'
                ? 'Sync failed'
                : crop.syncStatus === 'syncing'
                ? 'Syncing'
                : 'Pending sync'
            }
            tone={crop.syncStatus === 'failed' ? 'amber' : 'green'}
          />
        ) : null}
      </View>
    </View>
  );
}

export { HomeCropCard, HomeFarmCard };
