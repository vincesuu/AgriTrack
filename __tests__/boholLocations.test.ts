import {
  BOHOL_CITIES,
  BOHOL_LOCATIONS,
  BOHOL_MUNICIPALITIES,
} from '../src/constants/boholLocations';

test('provides Tagbilaran City and all 47 Bohol municipalities', () => {
  expect(BOHOL_CITIES).toContain('Tagbilaran City');
  expect(BOHOL_MUNICIPALITIES).toHaveLength(47);
  expect(BOHOL_LOCATIONS).toHaveLength(48);
  expect(new Set(BOHOL_LOCATIONS).size).toBe(BOHOL_LOCATIONS.length);
  expect(BOHOL_MUNICIPALITIES).toContain('President Carlos P. Garcia');
});
