import { BOHOL_MUNICIPALITY_COORDINATES } from '../constants/boholCoordinates';
import type { Coordinates } from '../constants/boholCoordinates';
import type { FarmRecord } from '../types/farm';

export type FarmMapMarker = {
  farm: FarmRecord;
  coordinate: Coordinates;
  municipalityIndex: number;
  municipalityCount: number;
};

export const BOHOL_MAP_CENTER: Coordinates = {
  latitude: 9.83,
  longitude: 124.15,
};

const MIN_MARKER_DISTANCE_METERS = 7000;
const METERS_PER_LATITUDE_DEGREE = 111_320;

export function filterFarmMapFarms(
  farms: FarmRecord[],
  search: string,
): FarmRecord[] {
  const query = search.trim().toLocaleLowerCase();
  if (!query) {
    return farms;
  }
  return farms.filter(
    farm =>
      farm.farm_name.toLocaleLowerCase().includes(query) ||
      farm.municipality.toLocaleLowerCase().includes(query) ||
      farm.primary_crop.toLocaleLowerCase().includes(query),
  );
}

export function getFarmMapMarkers(farms: FarmRecord[]): FarmMapMarker[] {
  const grouped = new Map<FarmRecord['municipality'], FarmRecord[]>();
  for (const farm of farms) {
    const group = grouped.get(farm.municipality);
    if (group) {
      group.push(farm);
    } else {
      grouped.set(farm.municipality, [farm]);
    }
  }

  const hasTagbilaranAndPanglao =
    grouped.has('Tagbilaran City') && grouped.has('Panglao');
  const nearbyTownOffset = hasTagbilaranAndPanglao ? 0.018 : 0;
  const markers: FarmMapMarker[] = [];
  for (const [municipality, municipalityFarms] of grouped) {
    const center = BOHOL_MUNICIPALITY_COORDINATES[municipality];
    const adjustedCenter =
      municipality === 'Tagbilaran City'
        ? {
            latitude: center.latitude + nearbyTownOffset,
            longitude: center.longitude + nearbyTownOffset,
          }
        : municipality === 'Panglao'
          ? {
              latitude: center.latitude - nearbyTownOffset,
              longitude: center.longitude - nearbyTownOffset,
            }
          : center;
    municipalityFarms.forEach((farm, index) => {
      let coordinate = adjustedCenter;
      if (municipalityFarms.length > 1) {
        const angle = (2 * Math.PI * index) / municipalityFarms.length;
        const radiusMeters =
          MIN_MARKER_DISTANCE_METERS /
          (2 * Math.sin(Math.PI / municipalityFarms.length));
        const metersPerLongitudeDegree =
          METERS_PER_LATITUDE_DEGREE *
          Math.cos((adjustedCenter.latitude * Math.PI) / 180);
        coordinate = {
          latitude:
            adjustedCenter.latitude +
            (Math.sin(angle) * radiusMeters) / METERS_PER_LATITUDE_DEGREE,
          longitude:
            adjustedCenter.longitude +
            (Math.cos(angle) * radiusMeters) / metersPerLongitudeDegree,
        };
      }

      markers.push({
        farm,
        coordinate,
        municipalityIndex: index,
        municipalityCount: municipalityFarms.length,
      });
    });
  }
  return markers;
}
