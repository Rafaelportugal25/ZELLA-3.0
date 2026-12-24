import type { CityId } from '@/types/models';

export const cities: Record<CityId, { name: string; short: string; neighborhoods: string[] }> = {
  rj: {
    name: 'Rio de Janeiro',
    short: 'RJ',
    neighborhoods: [
      'Barra da Tijuca',
      'Recreio',
      'Leblon',
      'Ipanema',
      'Copacabana',
      'Botafogo',
      'Tijuca',
      'Lagoa',
    ],
  },
  sp: {
    name: 'São Paulo',
    short: 'SP',
    neighborhoods: [
      'Pinheiros',
      'Vila Madalena',
      'Itaim Bibi',
      'Moema',
      'Mooca',
      'Ibirapuera',
      'Vila Mariana',
    ],
  },
};

/** Latitude and longitude of the middle of each neighborhood, rounded. */
const CENTERS: Record<string, [lat: number, lng: number]> = {
  'Barra da Tijuca': [-23.0, -43.365],
  Recreio: [-23.018, -43.463],
  Leblon: [-22.984, -43.223],
  Ipanema: [-22.984, -43.205],
  Copacabana: [-22.971, -43.183],
  Botafogo: [-22.951, -43.184],
  Tijuca: [-22.932, -43.24],
  Lagoa: [-22.971, -43.211],
  Pinheiros: [-23.566, -46.692],
  'Vila Madalena': [-23.554, -46.69],
  'Itaim Bibi': [-23.584, -46.678],
  Moema: [-23.602, -46.664],
  Mooca: [-23.56, -46.598],
  Ibirapuera: [-23.588, -46.658],
  'Vila Mariana': [-23.589, -46.635],
};
const KM_PER_DEGREE = 111;

interface Place {
  city: CityId;
  neighborhood: string;
}
/** Whole kilometres between two neighborhoods, 0 for the same one. Null between cities. */
export function distanceBetween(a: Place, b: Place): number | null {
  if (a.city !== b.city) return null;
  if (a.neighborhood === b.neighborhood) return 0;
  const [from, to] = [CENTERS[a.neighborhood], CENTERS[b.neighborhood]];
  if (!from || !to) return null;
  const y = (from[0] - to[0]) * KM_PER_DEGREE;
  const x = (from[1] - to[1]) * KM_PER_DEGREE * Math.cos((from[0] * Math.PI) / 180);
  return Math.max(1, Math.round(Math.hypot(x, y)));
}
