import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ClipboardList, Layers3, Sprout } from 'lucide-react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import ActivityRecord from '../components/ActivityRecord';
import CachedDataNotice from '../components/CachedDataNotice';
import EmptyState from '../components/EmptyState';
import QuickActionButton from '../components/QuickActionButton';
import RecordList, { RecordListRow } from '../components/RecordList';
import ScreenLayout from '../components/ScreenLayout';
import SectionHeading from '../components/SectionHeading';
import StatusLabel from '../components/StatusLabel';
import { colors, radii, spacing, typography } from '../constants/theme';
import { getActivities } from '../services/activityService';
import { getCrops } from '../services/cropService';
import { getFarms } from '../services/farmService';
import type { RootTabParamList } from '../navigation/types';
import type { Activity } from '../types/activity';
import type { Crop } from '../types/crop';
import type { FarmRecord } from '../types/farm';

type HomeNavigation = BottomTabNavigationProp<RootTabParamList, 'Home'>;

type DashboardData = {
  farms: FarmRecord[];
  crops: Crop[];
  activities: Activity[];
};

function getFilipinoGreeting(): string {
  const hour = new Date().getHours();

  if (hour >= 5 && hour < 12) {
    return 'MAGANDANG UMAGA';
  }

  if (hour >= 12 && hour < 18) {
    return 'MAGANDANG HAPON';
  }

  return 'MAGANDANG GABI';
}

function calendarDayNumber(year: number, month: number, day: number): number {
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return Math.floor(date.getTime() / 86_400_000);
}

function getLocalToday(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getDaysSinceDate(date: string, today: string): number {
  const [year, month, day] = date.split('-').map(Number);
  const [todayYear, todayMonth, todayDay] = today.split('-').map(Number);

  return (
    calendarDayNumber(todayYear, todayMonth, todayDay) -
    calendarDayNumber(year, month, day)
  );
}

function isHarvestAttention(
  crop: Crop,
  today: string,
): crop is Crop & { expected_harvest_date: string } {
  return (
    crop.expected_harvest_date !== null &&
    crop.expected_harvest_date <= today &&
    crop.status !== 'Harvested'
  );
}

function formatDate(date: string): string {
  const [year, month, day] = date.split('-');
  const monthNames = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];

  return `${day} ${monthNames[Number(month) - 1]} ${year}`;
}

function HomeScreen() {
  const navigation = useNavigation<HomeNavigation>();
  const [greeting, setGreeting] = useState(getFilipinoGreeting);
  const [dashboard, setDashboard] = useState<DashboardData>({
    farms: [],
    crops: [],
    activities: [],
  });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showingSavedData, setShowingSavedData] = useState(false);
  const [partialDataWarning, setPartialDataWarning] = useState(false);

  const loadDashboard = useCallback(async (isActive: () => boolean) => {
    setIsLoading(true);
    setLoadError(null);
    setShowingSavedData(false);
    setPartialDataWarning(false);

    try {
      const [farmsResult, cropsResult, activitiesResult] =
        await Promise.allSettled([
        getFarms(),
        getCrops(),
        getActivities(),
      ]);
      if (farmsResult.status === 'rejected') {
        throw farmsResult.reason;
      }

      const farms = farmsResult.value;
      const crops =
        cropsResult.status === 'fulfilled' ? cropsResult.value : null;
      const activities =
        activitiesResult.status === 'fulfilled' ? activitiesResult.value : null;

      if (isActive()) {
        setDashboard({
          farms: farms.data,
          crops: crops?.data ?? [],
          activities: activities?.data ?? [],
        });
        setShowingSavedData(
          farms.source === 'cache' ||
            crops?.source === 'cache' ||
            activities?.source === 'cache',
        );
        setPartialDataWarning(!crops || !activities);
      }
    } catch {
      if (isActive()) {
        setLoadError(
          'Could not load your farm overview. Check your connection and try again.',
        );
      }
    } finally {
      if (isActive()) {
        setIsLoading(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      setGreeting(getFilipinoGreeting());
      loadDashboard(() => isActive);

      return () => {
        isActive = false;
      };
    }, [loadDashboard]),
  );

  const farmNames = new Map(
    dashboard.farms.map(farm => [farm.id, farm.farm_name]),
  );
  const cropNames = new Map(
    dashboard.crops.map(crop => [crop.id, crop.crop_name]),
  );
  const plannedCrops = dashboard.crops.filter(
    crop => crop.status === 'Planned',
  ).length;
  const growingCrops = dashboard.crops.filter(
    crop => crop.status === 'Growing',
  ).length;
  const readyCrops = dashboard.crops.filter(
    crop => crop.status === 'Ready for Harvest',
  ).length;
  const today = getLocalToday();
  const harvestAttention = dashboard.crops.filter(crop =>
    isHarvestAttention(crop, today),
  );

  return (
    <ScreenLayout
      variant="home"
      greeting={greeting}
      title="Your farm, at a glance"
      subtitle="A current overview of your farms and recorded work.">
      <CachedDataNotice
        visible={showingSavedData || partialDataWarning}
        message={
          partialDataWarning
            ? 'Crop or activity counts may be incomplete until they can be refreshed.'
            : undefined
        }
      />
      {isLoading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.loadingText}>Loading your farm overview…</Text>
        </View>
      ) : loadError ? (
        <View style={styles.errorContainer}>
          <Text accessibilityRole="alert" style={styles.errorText}>
            {loadError}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => loadDashboard(() => true)}
            style={({ pressed }) => [
              styles.retryButton,
              pressed && styles.retryPressed,
            ]}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <SectionHeading title="Field snapshot" detail="A clear view of your season" />
          <View style={styles.overviewCard}>
            <Text style={styles.overviewEyebrow}>YOUR OPERATION</Text>
            <View style={styles.summaryGrid}>
              <SummaryValue
                label="Farms"
                value={dashboard.farms.length}
                isFirst
              />
              <SummaryValue label="Crops" value={dashboard.crops.length} />
              <SummaryValue
                label="Activities"
                value={dashboard.activities.length}
              />
            </View>
            <View style={styles.cropSummary}>
              <CropCount label="Planned" value={plannedCrops} tone="sage" />
              <CropCount label="Growing" value={growingCrops} tone="green" />
              <CropCount
                label="Ready for harvest"
                value={readyCrops}
                tone="earth"
              />
            </View>
          </View>

          <View style={styles.section}>
            <SectionHeading title="Quick actions" detail="Keep your records moving" />
            <View style={styles.actionRow}>
              <QuickActionButton
                label="Farms"
                icon={Layers3}
                onPress={() => navigation.navigate('Farms')}
              />
              <QuickActionButton
                label="Crops"
                icon={Sprout}
                onPress={() => navigation.navigate('Crops')}
              />
              <QuickActionButton
                label="Activities"
                icon={ClipboardList}
                onPress={() => navigation.navigate('Activities')}
              />
            </View>
          </View>

          {dashboard.farms.length === 0 ? (
            <View style={styles.section}>
              <EmptyState
                title="No farms added yet"
                description="Create your first farm from the Farms tab to start keeping your records here."
              />
            </View>
          ) : (
            <View style={styles.section}>
              <SectionHeading
                title="Farm overview"
                detail={
                  dashboard.farms.length > 3
                    ? `Showing 3 of ${dashboard.farms.length} farms`
                    : undefined
                }
              />
              <RecordList variant="glass">
                {dashboard.farms.slice(0, 3).map((farm, index) => (
                  <RecordListRow
                    key={farm.id}
                    isLast={index === Math.min(dashboard.farms.length, 3) - 1}>
                    <Text style={styles.farmName}>{farm.farm_name}</Text>
                    <Text style={styles.farmLocation}>
                      {farm.municipality}, Bohol
                    </Text>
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
                    <View style={styles.farmDetails}>
                      <Text style={styles.farmDetail}>
                        {farm.area_hectares} ha
                      </Text>
                      <Text style={styles.detailSeparator}>·</Text>
                      <Text style={styles.farmDetail}>
                        {farm.primary_crop}
                      </Text>
                    </View>
                  </RecordListRow>
                ))}
              </RecordList>
              {dashboard.farms.length > 3 ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => navigation.navigate('Farms')}
                  style={styles.viewAllButton}>
                  <Text style={styles.viewAllText}>View all farms</Text>
                </Pressable>
              ) : null}
            </View>
          )}

          {harvestAttention.length > 0 ? (
            <View style={styles.section}>
              <SectionHeading title="Harvest attention" />
              <RecordList variant="glass">
                {harvestAttention.slice(0, 4).map((crop, index) => {
                  const daysOverdue = getDaysSinceDate(
                    crop.expected_harvest_date,
                    today,
                  );
                  const dueLabel =
                    daysOverdue === 0
                      ? 'Expected today'
                      : `Expected ${daysOverdue} ${
                          daysOverdue === 1 ? 'day' : 'days'
                        } ago`;

                  return (
                    <RecordListRow
                      key={crop.id}
                      isLast={index === Math.min(harvestAttention.length, 4) - 1}>
                      <View style={styles.attentionRow}>
                        <View style={styles.attentionText}>
                          <Text style={styles.cropName}>{crop.crop_name}</Text>
                          <Text style={styles.farmLocation}>
                            {farmNames.get(crop.farm_id) ??
                              'Farm no longer available'}
                          </Text>
                        </View>
                        <StatusLabel label={dueLabel} tone="amber" />
                      </View>
                    </RecordListRow>
                  );
                })}
              </RecordList>
            </View>
          ) : null}

          <View style={styles.section}>
            <SectionHeading title="Recent activities" />
            {dashboard.activities.length === 0 ? (
              <Text style={styles.emptyText}>
                No activities recorded yet.
              </Text>
            ) : (
              <RecordList variant="glass">
                {dashboard.activities.slice(0, 4).map((activity, index) => {
                  const cropName = activity.crop_id
                    ? cropNames.get(activity.crop_id)
                    : null;
                  const activityDetails = [
                    farmNames.get(activity.farm_id) ??
                      'Farm no longer available',
                    cropName ??
                      (activity.crop_id
                        ? 'Crop no longer available'
                        : 'General farm activity'),
                    activity.notes,
                  ].filter((value): value is string => Boolean(value));

                  return (
                    <RecordListRow
                      key={activity.id}
                      isLast={index === Math.min(dashboard.activities.length, 4) - 1}>
                      <ActivityRecord
                        title={activity.activity_type}
                        date={formatDate(activity.activity_date)}
                        detail={activityDetails.join(' · ')}
                      />
                    </RecordListRow>
                  );
                })}
              </RecordList>
            )}
          </View>
        </>
      )}
    </ScreenLayout>
  );
}

function SummaryValue({
  label,
  value,
  isFirst = false,
}: {
  label: string;
  value: number;
  isFirst?: boolean;
}) {
  return (
    <View style={[styles.summaryValue, !isFirst && styles.summaryDivider]}>
      <Text style={styles.summaryNumber}>{value}</Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </View>
  );
}

function CropCount({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: 'sage' | 'green' | 'earth';
}) {
  return (
    <View style={styles.cropCount}>
      <View style={[styles.cropDot, styles[`${tone}Dot`]]} />
      <Text style={styles.cropCountLabel}>{label}</Text>
      <Text style={styles.cropCountValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: {
    alignItems: 'center',
    paddingVertical: spacing.section,
  },
  loadingText: {
    marginTop: spacing.md,
    color: colors.textMuted,
    fontSize: typography.small,
  },
  errorContainer: {
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceGlass,
  },
  errorText: {
    color: colors.danger,
    fontSize: typography.small,
    lineHeight: 21,
  },
  retryButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    marginTop: spacing.md,
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radii.md,
  },
  retryPressed: {
    backgroundColor: colors.primarySoft,
  },
  retryText: {
    color: colors.primary,
    fontSize: typography.small,
    fontWeight: '700',
  },
  summaryGrid: {
    flexDirection: 'row',
    marginTop: spacing.sm,
    paddingVertical: spacing.md,
  },
  overviewCard: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    borderRadius: radii.xl,
    backgroundColor: colors.forest,
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 3,
  },
  overviewEyebrow: {
    color: colors.sageBright,
    fontSize: typography.caption,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  summaryValue: {
    flex: 1,
    alignItems: 'center',
  },
  summaryDivider: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: 'rgba(255, 255, 255, 0.24)',
  },
  summaryNumber: {
    color: colors.surface,
    fontSize: typography.display,
    fontWeight: '700',
    letterSpacing: -1.2,
  },
  summaryLabel: {
    marginTop: spacing.xs,
    color: 'rgba(255, 255, 255, 0.76)',
    fontSize: typography.caption,
    fontWeight: '600',
  },
  cropSummary: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.18)',
  },
  cropCount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    borderRadius: radii.md,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  cropDot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill,
  },
  sageDot: {
    backgroundColor: colors.sageBright,
  },
  greenDot: {
    backgroundColor: '#8BBE8F',
  },
  earthDot: {
    backgroundColor: '#D6B58D',
  },
  cropCountLabel: {
    color: 'rgba(255, 255, 255, 0.78)',
    fontSize: typography.caption,
  },
  cropCountValue: {
    color: colors.surface,
    fontSize: typography.caption,
    fontWeight: '700',
  },
  section: {
    marginTop: spacing.xxl,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  farmName: {
    color: colors.text,
    fontSize: typography.subtitle,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  farmLocation: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.small,
    lineHeight: 20,
  },
  farmDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  farmDetail: {
    color: colors.text,
    fontSize: typography.caption,
    fontWeight: '600',
  },
  detailSeparator: {
    marginHorizontal: spacing.sm,
    color: colors.textMuted,
  },
  viewAllButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
  },
  viewAllText: {
    color: colors.primary,
    fontSize: typography.small,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  attentionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  attentionText: {
    flex: 1,
  },
  cropName: {
    color: colors.text,
    fontSize: typography.small,
    fontWeight: '700',
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: typography.small,
    lineHeight: 20,
  },
});

export default HomeScreen;
