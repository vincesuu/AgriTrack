import { parseOptionalFarmCoordinates } from '../src/utils/coordinates';

test('allows both farm coordinates to be blank', () => {
  expect(parseOptionalFarmCoordinates('', '  ')).toBeNull();
});

test.each([
  ['9.826', '124.2'],
  ['10.12', '124.58'],
  ['10.45', '124.75'],
])('accepts valid Bohol coordinates %s, %s', (latitude, longitude) => {
  expect(parseOptionalFarmCoordinates(latitude, longitude)).toEqual({
    latitude: Number(latitude),
    longitude: Number(longitude),
  });
});

test.each([
  ['', '124.2'],
  ['9.826', ''],
])('rejects an incomplete coordinate pair %s, %s', (latitude, longitude) => {
  expect(() =>
    parseOptionalFarmCoordinates(latitude, longitude),
  ).toThrow('Enter both latitude and longitude, or leave both blank.');
});

test.each([
  ['north', '124.2'],
  ['9.826', 'east'],
])('rejects non-numeric coordinates %s, %s', (latitude, longitude) => {
  expect(() =>
    parseOptionalFarmCoordinates(latitude, longitude),
  ).toThrow();
});

test('rejects globally invalid latitude and longitude', () => {
  expect(() => parseOptionalFarmCoordinates('91', '124.2')).toThrow(
    'Latitude must be a number from -90 to 90.',
  );
  expect(() => parseOptionalFarmCoordinates('9.826', '181')).toThrow(
    'Longitude must be a number from -180 to 180.',
  );
});

test.each([
  ['-9', '124.2'],
  ['9.826', '130'],
])('rejects globally valid coordinates outside Bohol %s, %s', (
  latitude,
  longitude,
) => {
  expect(() =>
    parseOptionalFarmCoordinates(latitude, longitude),
  ).toThrow('Farm coordinates must be within Bohol.');
});

test.each([
  ['9.2', '123.3'],
  ['10.5', '124.8'],
])('accepts coordinates on the generous Bohol bounds %s, %s', (
  latitude,
  longitude,
) => {
  expect(() =>
    parseOptionalFarmCoordinates(latitude, longitude),
  ).not.toThrow();
});
