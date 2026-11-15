/**
 * Geographic utility functions for SafeRide:
 *  - Haversine distance between two coordinates
 *  - Perpendicular distance from a point to a route polyline
 *  - ETA calculation for every stop along a route
 */

const EARTH_RADIUS_M = 6371000;
const METERS_PER_DEG_LAT = 111320;
const FALLBACK_URBAN_SPEED_KMH = 25;

/**
 * Convert degrees to radians.
 * @param {number} deg
 * @returns {number}
 */
function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Calculate the great-circle distance between two GPS points using the Haversine formula.
 *
 * @param {number} lat1 - Latitude of point 1
 * @param {number} lng1 - Longitude of point 1
 * @param {number} lat2 - Latitude of point 2
 * @param {number} lng2 - Longitude of point 2
 * @returns {number} Distance in meters
 */
function haversineDistanceMeters(lat1, lng1, lat2, lng2) {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_M * c;
}

/**
 * Compute the minimum perpendicular distance (in meters) from a GPS point (lat, lng)
 * to the polyline formed by consecutive route stops [stop[i], stop[i + 1]].
 *
 * Uses a local equirectangular projection centered at (lat, lng) for fast and
 * accurate short-range geometry. Falls back to nearest-stop distance when only 1 stop exists.
 *
 * @param {number} lat
 * @param {number} lng
 * @param {Array<{ lat: number, lng: number }>} stops
 * @returns {number} Minimum distance to the route in meters (0 if stops is empty)
 */
function pointToRouteDistanceMeters(lat, lng, stops) {
  if (!Array.isArray(stops) || stops.length === 0) {
    return 0;
  }

  if (stops.length === 1) {
    return haversineDistanceMeters(lat, lng, stops[0].lat, stops[0].lng);
  }

  // Scale longitude degree difference by cos(latitude) at the bus position
  const metersPerDegLng = METERS_PER_DEG_LAT * Math.cos(toRadians(lat));
  let minDistance = Infinity;

  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];

    // Local Cartesian coordinates relative to the bus position P = (0, 0)
    const ax = (a.lng - lng) * metersPerDegLng;
    const ay = (a.lat - lat) * METERS_PER_DEG_LAT;
    const bx = (b.lng - lng) * metersPerDegLng;
    const by = (b.lat - lat) * METERS_PER_DEG_LAT;

    const dx = bx - ax;
    const dy = by - ay;
    const segmentLenSq = dx * dx + dy * dy;

    let dist;
    if (segmentLenSq === 0) {
      // Degenerate zero-length segment (two identical stops)
      dist = Math.hypot(ax, ay);
    } else {
      // Project P=(0,0) onto segment AB and clamp parameter t to [0, 1]
      const t = Math.max(0, Math.min(1, (-ax * dx - ay * dy) / segmentLenSq));
      const closestX = ax + t * dx;
      const closestY = ay + t * dy;
      dist = Math.hypot(closestX, closestY);
    }

    if (dist < minDistance) {
      minDistance = dist;
    }
  }

  return Number.isFinite(minDistance) ? minDistance : 0;
}

/**
 * Compute straight-line distance and estimated time of arrival (ETA) to every stop on the route.
 * Uses a fallback speed of 25 km/h when the bus is stopped or moving slower than 5 km/h.
 *
 * @param {number} lat
 * @param {number} lng
 * @param {number} speedKmh
 * @param {Array<{ _id: any, name: string, sequence: number, lat: number, lng: number }>} stops
 * @returns {Array<{ stopId: string, stopName: string, sequence: number, distanceMeters: number, etaMinutes: number }>}
 */
function calculateStopEtas(lat, lng, speedKmh, stops) {
  if (!Array.isArray(stops) || stops.length === 0) {
    return [];
  }

  const effectiveSpeedKmh = speedKmh > 5 ? speedKmh : FALLBACK_URBAN_SPEED_KMH;
  const speedMetersPerMinute = (effectiveSpeedKmh * 1000) / 60;

  return stops.map((stop) => {
    const distanceMeters = Math.round(
      haversineDistanceMeters(lat, lng, stop.lat, stop.lng)
    );
    const etaMinutes = Math.round(distanceMeters / speedMetersPerMinute);

    return {
      stopId: stop._id.toString(),
      stopName: stop.name,
      sequence: stop.sequence,
      distanceMeters,
      etaMinutes,
    };
  });
}

module.exports = {
  haversineDistanceMeters,
  pointToRouteDistanceMeters,
  calculateStopEtas,
};
