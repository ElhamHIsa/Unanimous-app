// Straight-line distance from the phone to a place, worked out on the phone (location stays private).
import type { LatLng } from '@/api/types';

const EARTH_RADIUS_M = 6_371_000;
const METERS_PER_MILE = 1609.344;

export function distanceMeters(a: LatLng, b: LatLng): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

/** "0.4 mi away", "12 mi away", or null when either point is unknown. */
export function formatDistance(from: LatLng | null, to: LatLng | null | undefined): string | null {
  if (!from || !to) return null;
  const miles = distanceMeters(from, to) / METERS_PER_MILE;
  if (miles < 0.1) return 'Right here';
  return `${miles < 10 ? miles.toFixed(1) : Math.round(miles)} mi away`;
}
