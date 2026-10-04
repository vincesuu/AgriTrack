export type Coordinates = {
  latitude: number;
  longitude: number;
};

export const BOHOL_COORDINATE_BOUNDS = {
  minimumLatitude: 9.2,
  maximumLatitude: 10.5,
  minimumLongitude: 123.3,
  maximumLongitude: 124.8,
} as const;

export function parseOptionalFarmCoordinates(
  latitudeValue: string,
  longitudeValue: string,
): Coordinates | null {
  const latitudeInput = latitudeValue.trim();
  const longitudeInput = longitudeValue.trim();

  if (!latitudeInput && !longitudeInput) {
    return null;
  }
  if (!latitudeInput || !longitudeInput) {
    throw new Error('Enter both latitude and longitude, or leave both blank.');
  }

  const latitude = Number(latitudeInput);
  const longitude = Number(longitudeInput);

  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw new Error('Latitude must be a number from -90 to 90.');
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new Error('Longitude must be a number from -180 to 180.');
  }

  const {
    minimumLatitude,
    maximumLatitude,
    minimumLongitude,
    maximumLongitude,
  } = BOHOL_COORDINATE_BOUNDS;

  // These generous bounds are a coarse Bohol check, not municipal GIS boundaries.
  if (
    latitude < minimumLatitude ||
    latitude > maximumLatitude ||
    longitude < minimumLongitude ||
    longitude > maximumLongitude
  ) {
    throw new Error('Farm coordinates must be within Bohol.');
  }

  return { latitude, longitude };
}
