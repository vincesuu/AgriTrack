import {
  BOHOL_CITIES,
  BOHOL_LOCATIONS,
  BOHOL_MUNICIPALITIES,
} from '../src/constants/boholLocations';
import { BOHOL_MUNICIPALITY_COORDINATES } from '../src/constants/boholCoordinates';
import type { FarmRecord } from '../src/types/farm';
import {
  filterFarmMapFarms,
  getFarmMapMarkers,
  BOHOL_MAP_CENTER,
} from '../src/utils/farmMap';

function makeFarm(
  id: string,
  municipality: FarmRecord['municipality'],
  farmName = `Farm ${id}`,
  primaryCrop = 'Rice',
): FarmRecord {
  return {
    id,
    owner_id: 'user-a',
    farm_name: farmName,
    municipality,
    province: 'Bohol',
    area_hectares: 2,
    primary_crop: primaryCrop,
    latitude: null,
    longitude: null,
    created_at: '2026-10-01T00:00:00.000Z',
    updated_at: '2026-10-01T00:00:00.000Z',
  };
}

describe('Bohol farm map data', () => {
  it('covers Tagbilaran City and all Bohol municipalities with valid coordinates', () => {
    expect(BOHOL_CITIES).toContain('Tagbilaran City');
    expect(BOHOL_MUNICIPALITIES).toHaveLength(47);
    expect(BOHOL_LOCATIONS).toHaveLength(48);
    expect(Object.keys(BOHOL_MUNICIPALITY_COORDINATES).sort()).toEqual(
      [...BOHOL_LOCATIONS].sort(),
    );

    for (const location of BOHOL_LOCATIONS) {
      const coordinate = BOHOL_MUNICIPALITY_COORDINATES[location];
      expect(Number.isFinite(coordinate.latitude)).toBe(true);
      expect(Number.isFinite(coordinate.longitude)).toBe(true);
      expect(coordinate.latitude).toBeGreaterThanOrEqual(-90);
      expect(coordinate.latitude).toBeLessThanOrEqual(90);
      expect(coordinate.longitude).toBeGreaterThanOrEqual(-180);
      expect(coordinate.longitude).toBeLessThanOrEqual(180);
    }
  });

  it('filters locally by farm name, municipality, or primary crop', () => {
    const farms = [
      makeFarm('1', 'Carmen', 'North Field', 'Corn'),
      makeFarm('2', 'Panglao', 'Coastal Plot', 'Cacao'),
    ];

    expect(filterFarmMapFarms(farms, ' NORTH ')).toEqual([farms[0]]);
    expect(filterFarmMapFarms(farms, 'panglao')).toEqual([farms[1]]);
    expect(filterFarmMapFarms(farms, 'cacao')).toEqual([farms[1]]);
    expect(filterFarmMapFarms(farms, '')).toEqual(farms);
  });

  it('keeps multiple farms at one municipality selectable with separated marker positions', () => {
    const farms = [
      makeFarm('1', 'Carmen'),
      makeFarm('2', 'Carmen'),
      makeFarm('3', 'Carmen'),
      makeFarm('4', 'Carmen'),
      makeFarm('5', 'Carmen'),
    ];
    const markers = getFarmMapMarkers(farms);

    expect(markers.map(marker => marker.farm.id)).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
    ]);
    expect(markers.every(marker => marker.municipalityCount === 5)).toBe(true);
    expect(
      new Set(
        markers.map(
          marker =>
            `${marker.coordinate.latitude},${marker.coordinate.longitude}`,
        ),
      ).size,
    ).toBe(5);
    for (let first = 0; first < markers.length; first += 1) {
      for (let second = first + 1; second < markers.length; second += 1) {
        const latitudeDelta =
          markers[first].coordinate.latitude -
          markers[second].coordinate.latitude;
        const longitudeDelta =
          markers[first].coordinate.longitude -
          markers[second].coordinate.longitude;
        const midLatitude =
          ((markers[first].coordinate.latitude +
            markers[second].coordinate.latitude) /
            2) *
          (Math.PI / 180);
        const distanceMeters = Math.hypot(
          latitudeDelta * 111_320,
          longitudeDelta * 111_320 * Math.cos(midLatitude),
        );
        expect(distanceMeters).toBeGreaterThan(6990);
      }
    }
    expect(markers[0].coordinate).not.toEqual(
      BOHOL_MUNICIPALITY_COORDINATES.Carmen,
    );
    expect(BOHOL_MAP_CENTER.latitude).toBeCloseTo(9.83);
  });

  it('places a single farm at its municipality coordinate, not legacy precise coordinates', () => {
    const farm = {
      ...makeFarm('1', 'Dauis'),
      latitude: 0,
      longitude: 0,
    };

    expect(getFarmMapMarkers([farm])[0].coordinate).toEqual(
      BOHOL_MUNICIPALITY_COORDINATES.Dauis,
    );
  });

  it('separates nearby Tagbilaran and Panglao farm markers without changing their source coordinates', () => {
    const tagbilaran = BOHOL_MUNICIPALITY_COORDINATES['Tagbilaran City'];
    const panglao = BOHOL_MUNICIPALITY_COORDINATES.Panglao;
    const markers = getFarmMapMarkers([
      makeFarm('tagbilaran-1', 'Tagbilaran City'),
      makeFarm('panglao-1', 'Panglao'),
    ]);

    expect(BOHOL_MUNICIPALITY_COORDINATES['Tagbilaran City']).toBe(tagbilaran);
    expect(BOHOL_MUNICIPALITY_COORDINATES.Panglao).toBe(panglao);
    expect(markers[0].coordinate).not.toEqual(tagbilaran);
    expect(markers[1].coordinate).not.toEqual(panglao);
  });
});
