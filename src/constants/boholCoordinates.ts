import type { BoholLocation } from '../types/bohol';

export type Coordinates = {
  latitude: number;
  longitude: number;
};

export const BOHOL_MUNICIPALITY_COORDINATES: Record<
  BoholLocation,
  Coordinates
> = {
  'Tagbilaran City': { latitude: 9.647, longitude: 123.855 },
  Alburquerque: { latitude: 9.609, longitude: 123.959 },
  Alicia: { latitude: 9.864, longitude: 124.445 },
  Anda: { latitude: 9.745, longitude: 124.576 },
  Antequera: { latitude: 9.778, longitude: 123.900 },
  Baclayon: { latitude: 9.622, longitude: 123.912 },
  Balilihan: { latitude: 9.757, longitude: 123.973 },
  Batuan: { latitude: 9.708, longitude: 124.145 },
  'Bien Unido': { latitude: 10.137, longitude: 124.378 },
  Bilar: { latitude: 9.708, longitude: 124.107 },
  Buenavista: { latitude: 10.083, longitude: 124.120 },
  Calape: { latitude: 9.890, longitude: 123.870 },
  Candijay: { latitude: 9.820, longitude: 124.500 },
  Carmen: { latitude: 9.826, longitude: 124.200 },
  Catigbian: { latitude: 9.850, longitude: 123.990 },
  Clarin: { latitude: 9.960, longitude: 124.030 },
  Corella: { latitude: 9.690, longitude: 123.920 },
  Cortes: { latitude: 9.720, longitude: 123.880 },
  Dagohoy: { latitude: 9.910, longitude: 124.280 },
  Danao: { latitude: 9.960, longitude: 124.220 },
  Dauis: { latitude: 9.620, longitude: 123.870 },
  Dimiao: { latitude: 9.610, longitude: 124.160 },
  Duero: { latitude: 9.710, longitude: 124.400 },
  'Garcia Hernandez': { latitude: 9.610, longitude: 124.300 },
  Getafe: { latitude: 10.140, longitude: 124.160 },
  Guindulman: { latitude: 9.770, longitude: 124.490 },
  Inabanga: { latitude: 10.030, longitude: 124.070 },
  Jagna: { latitude: 9.650, longitude: 124.370 },
  Lila: { latitude: 9.590, longitude: 124.100 },
  Loay: { latitude: 9.600, longitude: 124.010 },
  Loboc: { latitude: 9.640, longitude: 124.030 },
  Loon: { latitude: 9.800, longitude: 123.800 },
  Mabini: { latitude: 9.860, longitude: 124.520 },
  Maribojoc: { latitude: 9.740, longitude: 123.840 },
  Panglao: { latitude: 9.580, longitude: 123.750 },
  Pilar: { latitude: 9.860, longitude: 124.340 },
  'President Carlos P. Garcia': { latitude: 10.120, longitude: 124.580 },
  Sagbayan: { latitude: 9.910, longitude: 124.090 },
  'San Isidro': { latitude: 9.760, longitude: 123.960 },
  'San Miguel': { latitude: 10.040, longitude: 124.330 },
  Sevilla: { latitude: 9.710, longitude: 124.050 },
  'Sierra Bullones': { latitude: 9.8077, longitude: 124.2915 },
  Sikatuna: { latitude: 9.690, longitude: 123.970 },
  Talibon: { latitude: 10.150, longitude: 124.330 },
  Trinidad: { latitude: 10.080, longitude: 124.340 },
  Tubigon: { latitude: 9.950, longitude: 123.960 },
  Ubay: { latitude: 10.060, longitude: 124.470 },
  Valencia: { latitude: 9.610, longitude: 124.210 },
};

export function getBoholCoordinates(
  location: BoholLocation,
): Coordinates | null {
  return BOHOL_MUNICIPALITY_COORDINATES[location] ?? null;
}
