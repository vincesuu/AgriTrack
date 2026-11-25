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
import type { Crop } from '../types/crop';

type RequiredCropSelectorProps = {
  disabled?: boolean;
  crops: Crop[];
  selectedCropId: string | null;
  onSelect: (cropId: string) => void;
  variant?: 'default' | 'problem';
};

function RequiredCropSelector({
  disabled = false,
  crops,
  selectedCropId,
  onSelect,
  variant = 'default',
}: RequiredCropSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const selectedCrop = crops.find(crop => crop.id === selectedCropId);

  if (crops.length === 0) {
    return (
      <Text style={styles.emptyText}>
        This farm has no crops yet. Add a crop before reporting a crop problem.
      </Text>
    );
  }

  return (
    <>
      <Pressable
        cssInterop={false}
        accessibilityRole="button"
        accessibilityLabel={`Crop: ${
          selectedCrop?.crop_name ?? 'Choose a crop'
        }`}
        accessibilityHint="Opens crops belonging to the selected farm"
        disabled={disabled}
        accessibilityState={{ disabled }}
        onPress={() => setIsOpen(true)}
        style={({ pressed }) => [
          styles.trigger,
          variant === 'problem' && styles.problemTrigger,
          pressed && styles.pressed,
        ]}
      >
        <View style={styles.triggerText}>
          <Text style={styles.label}>Crop</Text>
          <Text style={[styles.value, !selectedCrop && styles.placeholder]}>
            {selectedCrop?.crop_name ?? 'Choose a crop'}
          </Text>
        </View>
        <ChevronRight color={colors.primary} size={20} />
      </Pressable>

      <Modal
        visible={isOpen && !disabled}
        animationType="slide"
        onRequestClose={() => setIsOpen(false)}
      >
        <SafeAreaView style={styles.modal}>
          <View style={styles.header}>
            <Text style={styles.title}>Choose a crop</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close crop list"
              hitSlop={8}
              onPress={() => setIsOpen(false)}
              style={styles.closeButton}
            >
              <Text style={styles.closeText}>Close</Text>
            </Pressable>
          </View>
          <FlatList
            data={crops}
            keyExtractor={crop => crop.id}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => {
              const isSelected = item.id === selectedCropId;
              return (
                <Pressable
                  cssInterop={false}
                  accessibilityRole="button"
                  accessibilityLabel={item.crop_name}
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => {
                    if (disabled) {
                      return;
                    }
                    onSelect(item.id);
                    setIsOpen(false);
                  }}
                  style={({ pressed }) => [
                    styles.option,
                    isSelected && styles.selected,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.optionText}>
                    <Text style={styles.cropName}>{item.crop_name}</Text>
                    <Text style={styles.cropDetail}>{item.status}</Text>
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
  placeholder: {
    color: colors.textMuted,
  },
  pressed: {
    backgroundColor: colors.primarySoft,
  },
  emptyText: {
    marginBottom: spacing.md,
    color: colors.warning,
    fontSize: typography.caption,
    lineHeight: 19,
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
  cropName: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '600',
  },
  cropDetail: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.small,
  },
  selectedMark: {
    color: colors.primary,
    fontSize: typography.caption,
    fontWeight: '700',
  },
});

export default RequiredCropSelector;
