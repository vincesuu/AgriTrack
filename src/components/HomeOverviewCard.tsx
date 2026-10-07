import { StyleSheet, Text, View } from 'react-native';
import { LandPlot, MapPin, Sprout, Wheat } from 'lucide-react-native';
import { colors, radii, spacing, typography } from '../constants/theme';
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

function DashboardArtwork({ kind }: { kind: 'farm' | 'crop' }) {
  return (
    <View
      accessible={false}
      style={[styles.artwork, kind === 'crop' && styles.cropArtwork]}>
      <View style={styles.artSun} />
      <View style={styles.artHill} />
      <View style={styles.artField} />
      <View style={styles.artRowOne} />
      <View style={styles.artRowTwo} />
      {kind === 'farm' ? (
        <View style={styles.barn}>
          <View style={styles.barnRoof} />
          <View style={styles.barnDoor} />
        </View>
      ) : (
        <View style={styles.cropBadge}>
          <Wheat color={colors.primary} size={28} strokeWidth={1.8} />
        </View>
      )}
      {kind === 'farm' ? (
        <Sprout color="#F3F7E9" size={26} style={styles.farmSprout} />
      ) : null}
    </View>
  );
}

function HomeFarmCard({ farm }: FarmCardProps) {
  return (
    <View style={styles.card}>
      <DashboardArtwork kind="farm" />
      <View style={styles.cardContent}>
        <Text numberOfLines={1} style={styles.title}>
          {farm.farm_name}
        </Text>
        <View style={styles.location}>
          <MapPin color={colors.sageDark} size={13} strokeWidth={2} />
          <Text numberOfLines={1} style={styles.mutedText}>
            {farm.municipality}, Bohol
          </Text>
        </View>
        <View style={styles.detailRow}>
          <View style={styles.area}>
            <LandPlot color={colors.earth} size={13} strokeWidth={2} />
            <Text style={styles.detailText}>{farm.area_hectares} ha</Text>
          </View>
        </View>
        <View style={styles.cropInfo}>
          <Sprout color={colors.primary} size={14} strokeWidth={2} />
          <Text numberOfLines={1} style={styles.cropText}>
            Primary crop: {farm.primary_crop}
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
    <View style={styles.card}>
      <DashboardArtwork kind="crop" />
      <View style={styles.cardContent}>
        <Text numberOfLines={1} style={styles.title}>
          {crop.crop_name}
        </Text>
        {crop.variety ? (
          <Text numberOfLines={1} style={styles.variety}>
            {crop.variety}
          </Text>
        ) : null}
        <Text numberOfLines={1} style={styles.mutedText}>
          {farmName}
        </Text>
        <View style={styles.status}>
          <StatusLabel label={crop.status} variant="crop" />
        </View>
        <Text numberOfLines={2} style={styles.harvestText}>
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

const styles = StyleSheet.create({
  card: {
    width: '48%',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.045,
    shadowRadius: 8,
    elevation: 1,
  },
  artwork: {
    height: 94,
    overflow: 'hidden',
    backgroundColor: '#EAF1E5',
  },
  cropArtwork: {
    backgroundColor: '#F1F4E6',
  },
  artSun: {
    position: 'absolute',
    top: 13,
    left: 18,
    width: 23,
    height: 23,
    borderRadius: 12,
    backgroundColor: '#F1D98B',
  },
  artHill: {
    position: 'absolute',
    left: '-12%',
    bottom: 19,
    width: '124%',
    height: 48,
    borderTopLeftRadius: 80,
    borderTopRightRadius: 80,
    backgroundColor: '#AFC99F',
    transform: [{ rotate: '-3deg' }],
  },
  artField: {
    position: 'absolute',
    left: '-12%',
    bottom: -24,
    width: '125%',
    height: 56,
    borderTopLeftRadius: 100,
    borderTopRightRadius: 100,
    backgroundColor: '#588259',
    transform: [{ rotate: '5deg' }],
  },
  artRowOne: {
    position: 'absolute',
    left: '3%',
    bottom: 13,
    width: '105%',
    height: 20,
    borderTopWidth: 2,
    borderColor: '#D0D9A7',
    borderRadius: 30,
    transform: [{ rotate: '-5deg' }],
  },
  artRowTwo: {
    position: 'absolute',
    left: '20%',
    bottom: 1,
    width: '105%',
    height: 22,
    borderTopWidth: 2,
    borderColor: '#C1D195',
    borderRadius: 30,
    transform: [{ rotate: '-5deg' }],
  },
  barn: {
    position: 'absolute',
    right: 25,
    bottom: 33,
    width: 26,
    height: 23,
    alignItems: 'center',
    justifyContent: 'flex-end',
    backgroundColor: '#F4F0E4',
  },
  barnRoof: {
    position: 'absolute',
    top: -10,
    width: 0,
    height: 0,
    borderLeftWidth: 18,
    borderRightWidth: 18,
    borderBottomWidth: 12,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#A56E55',
  },
  barnDoor: {
    width: 9,
    height: 14,
    backgroundColor: '#775943',
  },
  farmSprout: {
    position: 'absolute',
    left: '43%',
    bottom: 12,
  },
  cropBadge: {
    position: 'absolute',
    top: 20,
    right: '23%',
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.82)',
  },
  cardContent: {
    minHeight: 143,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  title: {
    color: colors.text,
    fontSize: typography.small,
    fontWeight: '700',
    lineHeight: 19,
  },
  location: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: spacing.xs,
  },
  mutedText: {
    flexShrink: 1,
    color: colors.textMuted,
    fontSize: typography.caption,
    lineHeight: 18,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  area: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  detailText: {
    color: colors.text,
    fontSize: typography.caption,
    fontWeight: '600',
  },
  cropInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  cropText: {
    flex: 1,
    color: colors.primary,
    fontSize: typography.caption,
    fontWeight: '600',
  },
  variety: {
    marginTop: 2,
    color: colors.sageDark,
    fontSize: typography.caption,
    lineHeight: 17,
  },
  status: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
  },
  harvestText: {
    marginTop: spacing.sm,
    color: colors.textMuted,
    fontSize: typography.caption,
    lineHeight: 17,
  },
});

export { HomeCropCard, HomeFarmCard };
