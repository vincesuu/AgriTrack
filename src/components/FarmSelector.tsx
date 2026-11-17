import { useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radii, spacing, typography } from '../constants/theme';
import type { FarmRecord } from '../types/farm';

type FarmSelectorProps = {
  farms: FarmRecord[];
  selectedFarmId: string | null;
  onSelect: (farmId: string) => void;
  variant?: 'default' | 'crop' | 'activity' | 'weather' | 'problem';
};

function FarmSelector({
  farms,
  selectedFarmId,
  onSelect,
  variant = 'default',
}: FarmSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const selectedFarm = farms.find(farm => farm.id === selectedFarmId);

  const chooseFarm = (farmId: string) => {
    onSelect(farmId);
    setIsOpen(false);
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          selectedFarm ? `Farm: ${selectedFarm.farm_name}` : 'Choose a farm'
        }
        accessibilityHint="Opens the farms linked to your account"
        disabled={farms.length === 0}
        onPress={() => setIsOpen(true)}
        style={({ pressed }) => [
          styles.trigger,
          variant === 'crop' && styles.cropTrigger,
          variant === 'activity' && styles.activityTrigger,
          variant === 'weather' && styles.weatherTrigger,
          variant === 'problem' && styles.problemTrigger,
          pressed && styles.pressed,
          farms.length === 0 && styles.disabled,
        ]}
      >
        <View style={styles.triggerText}>
          <Text style={styles.label}>
            {variant === 'crop'
              ? 'Selected farm'
              : variant === 'activity'
                ? 'Farm for this activity'
                : variant === 'weather'
                  ? 'Forecast location'
                  : variant === 'problem'
                    ? 'Farm with affected crop'
                : 'Farm'}
          </Text>
          <Text
            style={[
              styles.value,
              variant !== 'default' && styles.cropValue,
              !selectedFarm && styles.placeholder,
            ]}>
            {selectedFarm?.farm_name ?? 'Choose a farm'}
          </Text>
          {selectedFarm?.syncStatus ? (
            <Text style={styles.syncStatus}>
              {selectedFarm.syncStatus === 'failed'
                ? 'Sync failed'
                : selectedFarm.syncStatus === 'syncing'
                  ? 'Syncing'
                  : 'Pending sync'}
            </Text>
          ) : null}
        </View>
        <ChevronRight color={colors.primary} size={20} />
      </Pressable>

      <Modal
        visible={isOpen}
        animationType="slide"
        onRequestClose={() => setIsOpen(false)}
      >
        <SafeAreaView style={styles.modal}>
          <View style={styles.header}>
            <Text style={styles.title}>Choose a farm</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close farm list"
              hitSlop={8}
              onPress={() => setIsOpen(false)}
              style={styles.closeButton}
            >
              <Text style={styles.closeText}>Close</Text>
            </Pressable>
          </View>
          <FlatList
            data={farms}
            keyExtractor={farm => farm.id}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => {
              const isSelected = item.id === selectedFarmId;

              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${item.farm_name}, ${item.municipality}`}
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => chooseFarm(item.id)}
                  style={({ pressed }) => [
                    styles.option,
                    isSelected && styles.selected,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.optionText}>
                    <Text style={styles.farmName}>{item.farm_name}</Text>
                    <Text style={styles.municipality}>{item.municipality}</Text>
                    {item.syncStatus ? (
                      <Text
                        style={[
                          styles.syncStatus,
                          item.syncStatus === 'failed' && styles.syncFailed,
                        ]}>
                        {item.syncStatus === 'failed'
                          ? 'Sync failed'
                          : item.syncStatus === 'syncing'
                            ? 'Syncing'
                            : 'Pending sync'}
                      </Text>
                    ) : null}
                  </View>
                  {isSelected ? (
                    <Text style={styles.selectedMark}>Selected</Text>
                  ) : null}
                </Pressable>
              );
            }}
          />
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
  },
  cropTrigger: {
    minHeight: 64,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
  },
  activityTrigger: {
    minHeight: 64,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
  },
  weatherTrigger: {
    minHeight: 56,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.lg,
    borderColor: 'rgba(255,255,255,0.86)',
    backgroundColor: 'rgba(255,252,247,0.76)',
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.07,
    shadowRadius: 11,
    elevation: 2,
  },
  problemTrigger: {
    minHeight: 64,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
  },
  triggerText: {
    flex: 1,
    paddingRight: spacing.md,
  },
  label: {
    color: colors.textMuted,
    fontSize: typography.caption,
    fontWeight: '600',
  },
  value: {
    marginTop: spacing.xs,
    color: colors.text,
    fontSize: typography.small,
    lineHeight: 20,
  },
  cropValue: {
    fontWeight: '700',
  },
  placeholder: {
    color: colors.textMuted,
  },
  pressed: {
    backgroundColor: colors.primarySoft,
  },
  disabled: {
    opacity: 0.6,
  },
  modal: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  title: {
    color: colors.text,
    fontSize: typography.subtitle,
    fontWeight: '700',
  },
  closeButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  closeText: {
    color: colors.primary,
    fontSize: typography.small,
    fontWeight: '700',
  },
  list: {
    paddingHorizontal: spacing.xl,
  },
  option: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  selected: {
    backgroundColor: colors.primarySoft,
  },
  optionText: {
    flex: 1,
    paddingRight: spacing.md,
  },
  farmName: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '600',
  },
  municipality: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.small,
  },
  syncStatus: {
    marginTop: spacing.xs,
    color: colors.primary,
    fontSize: typography.caption,
    fontWeight: '600',
  },
  syncFailed: {
    color: colors.warning,
  },
  selectedMark: {
    color: colors.primary,
    fontSize: typography.caption,
    fontWeight: '700',
  },
});

export default FarmSelector;
