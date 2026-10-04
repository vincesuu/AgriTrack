import type {
  BOHOL_CITIES,
  BOHOL_MUNICIPALITIES,
  BOHOL_LOCATIONS,
} from '../constants/boholLocations';

export type BoholCity = (typeof BOHOL_CITIES)[number];
export type BoholMunicipality = (typeof BOHOL_MUNICIPALITIES)[number];
export type BoholLocation = (typeof BOHOL_LOCATIONS)[number];
