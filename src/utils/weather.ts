export function getWeatherConditionLabel(weatherCode: number): string {
  if (weatherCode === 0) {
    return 'Clear';
  }
  if (weatherCode === 1 || weatherCode === 2) {
    return 'Partly cloudy';
  }
  if (weatherCode === 3) {
    return 'Overcast';
  }
  if (weatherCode === 45 || weatherCode === 48) {
    return 'Fog';
  }
  if ([51, 53, 55, 56, 57].includes(weatherCode)) {
    return 'Drizzle';
  }
  if ([61, 63, 65, 66, 67].includes(weatherCode)) {
    return 'Rain';
  }
  if ([80, 81, 82].includes(weatherCode)) {
    return 'Showers';
  }
  if ([95, 96, 99].includes(weatherCode)) {
    return 'Thunderstorm';
  }
  return 'Unknown conditions';
}
