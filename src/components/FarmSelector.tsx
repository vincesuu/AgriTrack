import { useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radii, spacing, typography } from '../constants/theme';
import type { FarmRecord } from '../types/farm';

type FarmSelectorProps = {
  disabled?: boolean;
  farms: FarmRecord[];
  selectedFarmId: string | null;
  onSelect: (farmId: string) => void;
  variant?: 'default' | 'crop' | 'activity' | 'weather' | 'problem';
};

function FarmSelector({
  disabled = false,
  farms,
  selectedFarmId,
  onSelect,
  variant = 'default',
}: FarmSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const selectedFarm = farms.find(farm => farm.id === selectedFarmId);
  const selectedSyncStatus = selectedFarm?.syncStatus
    ? selectedFarm.syncStatus === 'failed'
      ? 'Sync failed'
      : selectedFarm.syncStatus === 'syncing'
      ? 'Syncing'
      : 'Pending sync'
    : null;

  const chooseFarm = (farmId: string) => {
    if (disabled) {
      return;
    }
    onSelect(farmId);
    setIsOpen(false);
  };

  return (
    <>
      <Pressable
        cssInterop={false}
        accessibilityRole="button"
        accessibilityLabel={
          selectedFarm ? `Farm: ${selectedFarm.farm_name}` : 'Choose a farm'
        }
        accessibilityHint="Opens the farms linked to your account"
        accessibilityState={{ disabled: disabled || farms.length === 0 }}
        disabled={disabled || farms.length === 0}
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
          {variant === 'weather' ? (
            <View style={styles.weatherValueRow}>
              <Text
                numberOfLines={1}
                style={[
                  styles.value,
                  styles.cropValue,
                  styles.weatherValue,
                  !selectedFarm && styles.placeholder,
                ]}
              >
                {selectedFarm?.farm_name ?? 'Choose a farm'}
              </Text>
              <ChevronRight color={colors.primary} size={20} />
            </View>
          ) : (
            <Text
              style={[
                styles.value,
                variant !== 'default' && styles.cropValue,
                !selectedFarm && styles.placeholder,
              ]}
            >
              {selectedFarm?.farm_name ?? 'Choose a farm'}
            </Text>
          )}
          {selectedSyncStatus && variant !== 'weather' ? (
            <Text style={styles.syncStatus}>{selectedSyncStatus}</Text>
          ) : null}
        </View>
        {variant !== 'weather' ? (
          <ChevronRight color={colors.primary} size={20} />
        ) : null}
      </Pressable>

      {variant === 'weather' && selectedSyncStatus ? (
        <View style={styles.weatherSyncBadge}>
          <Text
            style={[
              styles.weatherSyncText,
              selectedFarm?.syncStatus === 'failed' && styles.syncFailed,
            ]}
          >
            {selectedSyncStatus}
          </Text>
        </View>
      ) : null}

      <Modal
        visible={isOpen && !disabled}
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
                  cssInterop={false}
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
                    <Text
                      style={[
                        styles.farmName,
                        isSelected && styles.selectedText,
                      ]}
                    >
                      {item.farm_name}
                    </Text>
                    <Text
                      style={[
                        styles.municipality,
                        isSelected && styles.selectedSubtext,
                      ]}
                    >
                      {item.municipality}
                    </Text>
                    {item.syncStatus ? (
                      <Text
                        style={[
                          styles.syncStatus,
                          item.syncStatus === 'failed' && styles.syncFailed,
                        ]}
                      >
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
    borderColor: 'rgba(255,255,255,0.92)',
    borderRadius: 22,
    backgroundColor: 'rgba(255,254,250,0.84)',
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 9,
    elevation: 2,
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
    position: 'relative',
    zIndex: 8,
    minHeight: 56,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 22,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    shadowOpacity: 0,
    elevation: 0,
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
  weatherValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  weatherValue: {
    flex: 1,
  },
  weatherSyncBadge: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
    marginLeft: spacing.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,254,250,0.78)',
  },
  weatherSyncText: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '600',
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
    backgroundColor: 'rgba(78,139,84,0.14)',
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
    borderBottomColor: 'rgba(255,255,255,0.14)',
    backgroundColor: colors.forest,
  },
  title: {
    color: colors.surface,
    fontSize: typography.subtitle,
    fontWeight: '700',
  },
  closeButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  closeText: {
    color: colors.sageBright,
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
    backgroundColor: colors.forest,
  },
  selectedText: {
    color: colors.surface,
  },
  selectedSubtext: {
    color: 'rgba(255,255,255,0.68)',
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
    color: colors.sageBright,
    fontSize: typography.caption,
    fontWeight: '700',
  },
});

export default FarmSelector;
