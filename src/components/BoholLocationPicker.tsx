import { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  BOHOL_LOCATIONS,
  BOHOL_MUNICIPALITIES,
  BOHOL_PROVINCE,
  COUNTRY_NAME,
  formatBoholLocation,
} from '../constants/boholLocations';
import { colors, radii, spacing, typography } from '../constants/theme';
import type { BoholLocation } from '../types/bohol';

type BoholLocationPickerProps = {
  disabled?: boolean;
  selectedLocation: BoholLocation | null;
  onSelect: (location: BoholLocation) => void;
  variant?: 'default' | 'farm' | 'profile' | 'auth';
};

function BoholLocationPicker({
  disabled = false,
  selectedLocation,
  onSelect,
  variant = 'default',
}: BoholLocationPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const filteredLocations = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase();

    if (!normalizedSearch) {
      return BOHOL_LOCATIONS;
    }

    return BOHOL_LOCATIONS.filter(location =>
      location.toLocaleLowerCase().includes(normalizedSearch),
    );
  }, [search]);

  const closePicker = () => {
    setIsOpen(false);
    setSearch('');
  };

  const chooseLocation = (location: BoholLocation) => {
    if (disabled) {
      return;
    }
    onSelect(location);
    closePicker();
  };

  return (
    <>
      <Pressable
        cssInterop={false}
        accessibilityRole="button"
        accessibilityLabel={
          selectedLocation
            ? `${
                variant === 'auth' ? 'Bohol location' : 'Farm location'
              }: ${formatBoholLocation(selectedLocation)}`
            : variant === 'auth'
            ? 'Choose a municipality or city in Bohol'
            : 'Choose a farm location in Bohol'
        }
        accessibilityHint="Opens the list of Bohol municipalities and Tagbilaran City"
        disabled={disabled}
        accessibilityState={{ disabled }}
        onPress={() => setIsOpen(true)}
        style={({ pressed }) => [
          styles.trigger,
          variant === 'farm' && styles.farmTrigger,
          variant === 'profile' && styles.profileTrigger,
          variant === 'auth' && styles.authTrigger,
          pressed && styles.triggerPressed,
        ]}
      >
        <View style={styles.triggerText}>
          {variant === 'default' ? (
            <Text style={styles.triggerLabel}>Farm location</Text>
          ) : null}
          <Text
            style={[
              styles.triggerValue,
              variant === 'auth' && styles.authTriggerValue,
              !selectedLocation && styles.placeholder,
            ]}
          >
            {selectedLocation
              ? formatBoholLocation(selectedLocation)
              : variant === 'auth'
              ? 'Choose your municipality in Bohol'
              : 'Choose a municipality or city'}
          </Text>
        </View>
        <ChevronRight color={colors.primary} size={20} />
      </Pressable>

      <Modal
        visible={isOpen && !disabled}
        animationType="slide"
        onRequestClose={closePicker}
      >
        <SafeAreaView style={styles.modalSafeArea}>
          <View style={styles.modalHeader}>
            <View style={styles.headerText}>
              <Text style={styles.modalTitle}>Choose a location</Text>
              <Text style={styles.modalSubtitle}>
                {BOHOL_PROVINCE}, {COUNTRY_NAME} · 1 city and{' '}
                {BOHOL_MUNICIPALITIES.length} municipalities
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close location list"
              onPress={closePicker}
              hitSlop={8}
              style={styles.closeButton}
            >
              <Text style={styles.closeText}>Close</Text>
            </Pressable>
          </View>

          <TextInput
            accessibilityLabel="Search Bohol locations"
            autoCapitalize="words"
            autoCorrect={false}
            onChangeText={setSearch}
            placeholder="Search city or municipality"
            placeholderTextColor={colors.textMuted}
            returnKeyType="search"
            style={[
              styles.searchInput,
              variant !== 'auth' && styles.modernSearchInput,
            ]}
            value={search}
          />

          <FlatList
            data={filteredLocations}
            keyboardShouldPersistTaps="handled"
            keyExtractor={item => item}
            contentContainerStyle={styles.locationList}
            ListEmptyComponent={
              <Text style={styles.noResults}>
                No Bohol locations match that search.
              </Text>
            }
            renderItem={({ item }) => {
              const isSelected = item === selectedLocation;

              return (
                <Pressable
                  cssInterop={false}
                  accessibilityRole="button"
                  accessibilityLabel={formatBoholLocation(item)}
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => chooseLocation(item)}
                  style={({ pressed }) => [
                    styles.locationOption,
                    isSelected && styles.locationSelected,
                    pressed && styles.locationPressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.locationName,
                      isSelected && styles.locationNameSelected,
                    ]}
                  >
                    {item}
                  </Text>
                  <Text style={styles.locationProvince}>{BOHOL_PROVINCE}</Text>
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
  triggerPressed: {
    backgroundColor: colors.primarySoft,
  },
  farmTrigger: {
    minHeight: 58,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
  },
  profileTrigger: {
    minHeight: 62,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
  },
  authTrigger: {
    minHeight: 62,
    marginBottom: spacing.md,
    borderColor: 'rgba(255,255,255,0.88)',
    borderRadius: radii.lg,
    backgroundColor: 'rgba(255,255,255,0.73)',
  },
  triggerText: {
    flex: 1,
    paddingRight: spacing.md,
  },
  triggerLabel: {
    color: colors.textMuted,
    fontSize: typography.caption,
    fontWeight: '600',
  },
  triggerValue: {
    marginTop: spacing.xs,
    color: colors.text,
    fontSize: typography.small,
    lineHeight: 20,
  },
  authTriggerValue: {
    marginTop: 0,
  },
  placeholder: {
    color: colors.textMuted,
  },
  chevron: {
    color: colors.primary,
    fontSize: typography.title,
  },
  modalSafeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  headerText: {
    flex: 1,
    paddingRight: spacing.md,
  },
  modalTitle: {
    color: colors.text,
    fontSize: typography.subtitle,
    fontWeight: '700',
  },
  modalSubtitle: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: typography.caption,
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
  searchInput: {
    minHeight: 48,
    marginHorizontal: spacing.xl,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: typography.small,
  },
  modernSearchInput: {
    borderColor: colors.border,
  },
  locationList: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl,
  },
  locationOption: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  locationSelected: {
    backgroundColor: colors.primarySoft,
  },
  locationPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  locationName: {
    flex: 1,
    color: colors.text,
    fontSize: typography.body,
  },
  locationNameSelected: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
  locationProvince: {
    marginLeft: spacing.md,
    color: colors.textMuted,
    fontSize: typography.small,
  },
  noResults: {
    paddingVertical: spacing.xxl,
    color: colors.textMuted,
    fontSize: typography.body,
    lineHeight: 24,
    textAlign: 'center',
  },
});

export default BoholLocationPicker;
