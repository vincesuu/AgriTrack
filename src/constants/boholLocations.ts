import type { BoholLocation } from '../types/bohol';

export const BOHOL_PROVINCE = 'Bohol' as const;
export const COUNTRY_NAME = 'Philippines' as const;

export const BOHOL_CITIES = ['Tagbilaran City'] as const;

export const BOHOL_MUNICIPALITIES = [
  'Alburquerque',
  'Alicia',
  'Anda',
  'Antequera',
  'Baclayon',
  'Balilihan',
  'Batuan',
  'Bien Unido',
  'Bilar',
  'Buenavista',
  'Calape',
  'Candijay',
  'Carmen',
  'Catigbian',
  'Clarin',
  'Corella',
  'Cortes',
  'Dagohoy',
  'Danao',
  'Dauis',
  'Dimiao',
  'Duero',
  'Garcia Hernandez',
  'Getafe',
  'Guindulman',
  'Inabanga',
  'Jagna',
  'Lila',
  'Loay',
  'Loboc',
  'Loon',
  'Mabini',
  'Maribojoc',
  'Panglao',
  'Pilar',
  'President Carlos P. Garcia',
  'Sagbayan',
  'San Isidro',
  'San Miguel',
  'Sevilla',
  'Sierra Bullones',
  'Sikatuna',
  'Talibon',
  'Trinidad',
  'Tubigon',
  'Ubay',
  'Valencia',
] as const;

export const BOHOL_LOCATIONS = [
  ...BOHOL_CITIES,
  ...BOHOL_MUNICIPALITIES,
] as const;

export function formatBoholLocation(location: BoholLocation): string {
  return `${location}, ${BOHOL_PROVINCE}, ${COUNTRY_NAME}`;
}
