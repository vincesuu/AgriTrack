import { StyleSheet, View } from 'react-native';
import Sprout from 'lucide-react-native/icons/sprout';
import Wheat from 'lucide-react-native/icons/wheat';
import { colors, radii } from '../constants/theme';

type FarmIllustrationProps = {
  variant?: 'hero' | 'compact' | 'entry' | 'auth';
};

function FarmIllustration({ variant = 'hero' }: FarmIllustrationProps) {
  const isLarge = variant === 'hero' || variant === 'entry';

  return (
    <View
      accessible
      accessibilityLabel="Illustration of Bohol farmland, crop rows, and a small farm building"
      style={[
        styles.artboard,
        variant === 'compact'
          ? styles.compact
          : variant === 'entry'
            ? styles.entry
            : variant === 'auth'
              ? styles.auth
              : styles.hero,
      ]}>
      <View style={styles.sun} />
      <View style={styles.cloudOne} />
      <View style={styles.cloudTwo} />
      <View style={styles.farHill} />
      <View style={styles.nearHill} />

      <View style={styles.barn}>
        <View style={styles.barnRoof} />
        <View style={styles.barnDoor} />
        <View style={styles.barnWindow} />
      </View>
      <View style={styles.treeOne} />
      <View style={styles.treeTwo} />

      <View style={styles.fieldBack} />
      <View style={styles.fieldFront} />
      <View style={styles.rowOne} />
      <View style={styles.rowTwo} />
      <View style={styles.rowThree} />
      <View style={styles.rowFour} />
      <Sprout color="#F4F8E9" size={isLarge ? 32 : 23} style={styles.sproutOne} />
      <Wheat color="#DCE9B9" size={isLarge ? 27 : 20} style={styles.sproutTwo} />
      <View style={styles.locationPill}>
        <View style={styles.locationDot} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  artboard: {
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
    borderRadius: radii.xl,
    backgroundColor: '#E8F0E4',
  },
  hero: {
    height: 300,
  },
  compact: {
    height: 154,
    borderRadius: radii.lg,
  },
  entry: {
    height: 188,
  },
  auth: {
    height: 112,
    borderRadius: radii.lg,
  },
  sun: {
    position: 'absolute',
    top: '13%',
    left: '15%',
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#F6D77D',
  },
  cloudOne: {
    position: 'absolute',
    top: '20%',
    left: '35%',
    width: 76,
    height: 15,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    opacity: 0.8,
  },
  cloudTwo: {
    position: 'absolute',
    top: '29%',
    right: '12%',
    width: 50,
    height: 10,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    opacity: 0.7,
  },
  farHill: {
    position: 'absolute',
    left: '-8%',
    bottom: '31%',
    width: '116%',
    height: '39%',
    borderTopLeftRadius: 160,
    borderTopRightRadius: 190,
    backgroundColor: '#A8C49C',
    transform: [{ rotate: '-3deg' }],
  },
  nearHill: {
    position: 'absolute',
    left: '-12%',
    bottom: '18%',
    width: '130%',
    height: '35%',
    borderTopLeftRadius: 170,
    borderTopRightRadius: 150,
    backgroundColor: '#6F9A69',
    transform: [{ rotate: '5deg' }],
  },
  barn: {
    position: 'absolute',
    right: '19%',
    bottom: '43%',
    width: 58,
    height: 45,
    alignItems: 'center',
    justifyContent: 'flex-end',
    backgroundColor: '#F8F4E8',
  },
  barnRoof: {
    position: 'absolute',
    top: -17,
    width: 0,
    height: 0,
    borderLeftWidth: 37,
    borderRightWidth: 37,
    borderBottomWidth: 21,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#A8684F',
  },
  barnDoor: {
    width: 18,
    height: 27,
    backgroundColor: '#76543C',
  },
  barnWindow: {
    position: 'absolute',
    top: 10,
    right: 8,
    width: 9,
    height: 9,
    backgroundColor: '#C5D5C4',
  },
  treeOne: {
    position: 'absolute',
    left: '24%',
    bottom: '44%',
    width: 18,
    height: 40,
    borderTopLeftRadius: 13,
    borderTopRightRadius: 13,
    backgroundColor: '#537A51',
  },
  treeTwo: {
    position: 'absolute',
    right: '12%',
    bottom: '43%',
    width: 24,
    height: 47,
    borderTopLeftRadius: 15,
    borderTopRightRadius: 15,
    backgroundColor: '#52794E',
  },
  fieldBack: {
    position: 'absolute',
    left: '-5%',
    right: '-5%',
    bottom: '-15%',
    height: '47%',
    borderTopLeftRadius: 100,
    borderTopRightRadius: 90,
    backgroundColor: '#47784D',
    transform: [{ rotate: '-7deg' }],
  },
  fieldFront: {
    position: 'absolute',
    left: '-14%',
    right: '-14%',
    bottom: '-32%',
    height: '48%',
    borderTopLeftRadius: 130,
    borderTopRightRadius: 120,
    backgroundColor: '#315F3C',
    transform: [{ rotate: '7deg' }],
  },
  rowOne: {
    position: 'absolute',
    left: '-5%',
    bottom: '18%',
    width: '112%',
    height: 22,
    borderTopWidth: 2,
    borderColor: '#A9B978',
    borderRadius: 100,
    transform: [{ rotate: '-8deg' }],
  },
  rowTwo: {
    position: 'absolute',
    left: '5%',
    bottom: '10%',
    width: '108%',
    height: 28,
    borderTopWidth: 2,
    borderColor: '#9AAE6B',
    borderRadius: 100,
    transform: [{ rotate: '-8deg' }],
  },
  rowThree: {
    position: 'absolute',
    left: '15%',
    bottom: '2%',
    width: '105%',
    height: 32,
    borderTopWidth: 2,
    borderColor: '#A9B978',
    borderRadius: 100,
    transform: [{ rotate: '-8deg' }],
  },
  rowFour: {
    position: 'absolute',
    left: '27%',
    bottom: '-7%',
    width: '100%',
    height: 34,
    borderTopWidth: 2,
    borderColor: '#9AAE6B',
    borderRadius: 100,
    transform: [{ rotate: '-8deg' }],
  },
  sproutOne: {
    position: 'absolute',
    left: '37%',
    bottom: '22%',
  },
  sproutTwo: {
    position: 'absolute',
    right: '28%',
    bottom: '13%',
  },
  locationPill: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 11,
    height: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    backgroundColor: colors.surface,
  },
  locationDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.primary,
  },
});

export default FarmIllustration;
