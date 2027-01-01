export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface GeofenceCheckResult {
  distanceMeters: number;
  isWithinRadius: boolean;
  radiusMeters: number;
  zoneName: string;
}

const EARTH_RADIUS_METERS = 6371000;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Menghitung jarak permukaan bumi (great-circle) antara dua koordinat GPS
 * menggunakan rumus Haversine dalam satuan meter.
 */
export function calculateHaversineMeters(a: GeoPoint, b: GeoPoint): number {
  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);

  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);

  const h =
    sinDLat * sinDLat +
    Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;

  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
  return Number((EARTH_RADIUS_METERS * c).toFixed(2));
}

export function evaluateGeofence(
  userPoint: GeoPoint,
  zone: { name: string; latitude: number; longitude: number; radiusMeters: number }
): GeofenceCheckResult {
  const distanceMeters = calculateHaversineMeters(userPoint, {
    latitude: zone.latitude,
    longitude: zone.longitude,
  });

  return {
    distanceMeters,
    isWithinRadius: distanceMeters <= zone.radiusMeters,
    radiusMeters: zone.radiusMeters,
    zoneName: zone.name,
  };
}
