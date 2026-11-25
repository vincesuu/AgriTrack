import { Alert, Linking, StyleSheet, Text, View } from 'react-native';
import { colors } from '../constants/theme';

export default function WeatherAttribution({
  dark = false,
}: {
  dark?: boolean;
}) {
  const open = (url: string) => {
    Linking.openURL(url).catch(() =>
      Alert.alert(
        'Could not open link',
        'Please try again when a browser is available.',
      ),
    );
  };
  return (
    <View style={styles.row}>
      <Text
        accessibilityRole="link"
        onPress={() => open('https://open-meteo.com/')}
        style={[styles.link, dark && styles.light]}
      >
        Weather data: Open-Meteo
      </Text>
      <Text
        accessibilityRole="link"
        onPress={() => open('https://creativecommons.org/licenses/by/4.0/')}
        style={[styles.link, dark && styles.light]}
      >
        CC BY 4.0
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 },
  link: {
    minHeight: 44,
    textAlignVertical: 'center',
    color: colors.primary,
    fontSize: 11,
    textDecorationLine: 'underline',
  },
  light: { color: '#D8E9BB' },
});
