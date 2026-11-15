const Alert = require('../models/Alert');
const Route = require('../models/Route');
const Student = require('../models/Student');
const User = require('../models/User');
const {
  haversineDistanceMeters,
  pointToRouteDistanceMeters,
  calculateStopEtas,
} = require('./geo');
const { sendTelegramAlert } = require('./telegram');

// ─── Configurable Thresholds & Cooldowns ──────────────────────────────────────

const OVERSPEED_COOLDOWN_MS = 30 * 1000; // 30 seconds
const DEVIATION_COOLDOWN_MS = 45 * 1000; // 45 seconds

const GEOFENCE_RADIUS_M = Number(process.env.GEOFENCE_RADIUS_M) || 200;
const DEVIATION_RADIUS_M = Number(process.env.DEVIATION_RADIUS_M) || 200;

// Runtime override for overspeed limit (adjustable via Admin API)
let runtimeOverspeedLimitKmh = null;

/**
 * Get the active overspeed threshold in km/h.
 * Uses the admin runtime override if set, otherwise env OVERSPEED_LIMIT_KMH or 40.
 * @returns {number}
 */
function getOverspeedLimit() {
  if (runtimeOverspeedLimitKmh !== null) {
    return runtimeOverspeedLimitKmh;
  }
  return Number(process.env.OVERSPEED_LIMIT_KMH) || 40;
}

/**
 * Update the runtime overspeed threshold in km/h.
 * @param {number} kmh
 * @returns {number} The updated limit
 */
function setOverspeedLimit(kmh) {
  const parsed = Number(kmh);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error('Overspeed limit must be a positive number');
  }
  runtimeOverspeedLimitKmh = parsed;
  return runtimeOverspeedLimitKmh;
}

// ─── Per-Trip In-Memory State ─────────────────────────────────────────────────

/**
 * Map keyed by tripId (or fallback `bus:<busId>`) so cooldowns and
 * one-time geofence notifications never spam on 3-second GPS ticks.
 */
const tripMonitorState = new Map();

function getOrCreateTripState(key) {
  if (!tripMonitorState.has(key)) {
    tripMonitorState.set(key, {
      lastOverspeedAt: 0,
      lastDeviationAt: 0,
      approachingStopIds: new Set(),
      reachedSchool: false,
    });
  }
  return tripMonitorState.get(key);
}

/**
 * Clear cached safety state when a trip ends.
 * @param {string} tripId
 */
function clearTripMonitor(tripId) {
  if (tripId) {
    tripMonitorState.delete(String(tripId));
  }
}

/**
 * Format a saved Alert document for Socket.IO emission with populated bus info
 * matching GET /api/admin/alerts.
 */
function formatAlertPayload(alertDoc, bus) {
  const obj = alertDoc.toObject();
  obj.busId = {
    _id: bus._id,
    busNumber: bus.busNumber,
    plateNumber: bus.plateNumber,
  };
  return obj;
}

/**
 * Emit an alert to 'admin' and any targeted 'user:<id>' rooms,
 * and forward to Telegram (fire-and-forget so sockets stay fast).
 */
function dispatchAlert(io, alertDoc, bus, targetUserIds = []) {
  const payload = formatAlertPayload(alertDoc, bus);

  if (io) {
    let emitter = io.to('admin');
    for (const userId of targetUserIds) {
      emitter = emitter.to(`user:${userId}`);
    }
    emitter.emit('alert:new', payload);
  }

  // Telegram notification never blocks or throws
  void sendTelegramAlert(`🚨 SafeRide Alert [${alertDoc.type.toUpperCase()}]: ${alertDoc.message}`);
}

/**
 * Evaluate live bus coordinates and speed for:
 *  1. Overspeed alerts
 *  2. Route deviation alerts
 *  3. Geofence "~5 minutes away" alerts per stop
 *  4. Geofence "reached school" alert at the final stop
 *
 * @param {Object} params
 * @param {import('socket.io').Server} params.io
 * @param {Object} params.bus - Mongoose Bus document
 * @param {Object|null} params.trip - Active Trip document (or null)
 * @param {number} params.lat
 * @param {number} params.lng
 * @param {number} params.speed - Speed in km/h
 * @returns {Promise<Array>} Calculated stop ETAs
 */
async function evaluateLocationSafety({ io, bus, trip, lat, lng, speed }) {
  const stateKey = trip?._id ? trip._id.toString() : `bus:${bus._id}`;
  const state = getOrCreateTripState(stateKey);
  const now = Date.now();

  // 1. Load ordered stops for the bus's assigned route
  let stops = [];
  if (bus.routeId) {
    if (Array.isArray(bus.routeId.stops)) {
      stops = [...bus.routeId.stops].sort((a, b) => a.sequence - b.sequence);
    } else {
      const route = await Route.findById(bus.routeId).populate({
        path: 'stops',
        options: { sort: { sequence: 1 } },
      });
      if (route && Array.isArray(route.stops)) {
        stops = [...route.stops].sort((a, b) => a.sequence - b.sequence);
      }
    }
  }

  // 2. Compute stop ETAs
  const etas = calculateStopEtas(lat, lng, speed, stops);

  // 3. Load admin user IDs and students assigned to this bus
  const [admins, students] = await Promise.all([
    User.find({ role: 'admin', isActive: true }).select('_id'),
    Student.find({ busId: bus._id }).select('parentId stopId'),
  ]);
  const adminIds = admins.map((a) => a._id.toString());

  // ─── Check A: Overspeed ────────────────────────────────────────────────────
  const overspeedLimit = getOverspeedLimit();
  if (speed > overspeedLimit && now - state.lastOverspeedAt >= OVERSPEED_COOLDOWN_MS) {
    state.lastOverspeedAt = now;
    const roundedSpeed = Math.round(speed);

    const alert = await Alert.create({
      type: 'overspeed',
      severity: 'high',
      busId: bus._id,
      tripId: trip?._id || null,
      message: `Bus ${bus.busNumber} overspeeding at ${roundedSpeed} km/h (limit ${overspeedLimit} km/h)`,
      lat,
      lng,
      targetUsers: adminIds,
    });

    dispatchAlert(io, alert, bus);
  }

  // ─── Check B: Route Deviation ──────────────────────────────────────────────
  if (stops.length >= 2) {
    const deviationMeters = pointToRouteDistanceMeters(lat, lng, stops);
    if (
      deviationMeters > DEVIATION_RADIUS_M &&
      now - state.lastDeviationAt >= DEVIATION_COOLDOWN_MS
    ) {
      state.lastDeviationAt = now;
      const roundedDist = Math.round(deviationMeters);

      const alert = await Alert.create({
        type: 'deviation',
        severity: 'high',
        busId: bus._id,
        tripId: trip?._id || null,
        message: `Bus ${bus.busNumber} deviated ${roundedDist}m from assigned route`,
        lat,
        lng,
        targetUsers: adminIds,
      });

      dispatchAlert(io, alert, bus);
    }
  }

  // ─── Check C: Geofence "Bus is ~5 minutes away" ───────────────────────────
  const lastStop = stops.length > 0 ? stops[stops.length - 1] : null;
  const lastStopId = lastStop ? lastStop._id.toString() : null;

  for (const etaItem of etas) {
    // Skip final school stop (handled separately by "reached school")
    if (lastStopId && etaItem.stopId === lastStopId) {
      continue;
    }

    const isApproaching = etaItem.etaMinutes <= 5 || etaItem.distanceMeters <= 1500;
    if (isApproaching && !state.approachingStopIds.has(etaItem.stopId)) {
      state.approachingStopIds.add(etaItem.stopId);

      const stopParentIds = [
        ...new Set(
          students
            .filter((s) => s.stopId && s.stopId.toString() === etaItem.stopId && s.parentId)
            .map((s) => s.parentId.toString())
        ),
      ];

      const alert = await Alert.create({
        type: 'geofence',
        severity: 'low',
        busId: bus._id,
        tripId: trip?._id || null,
        message: `Bus ${bus.busNumber} is ~${etaItem.etaMinutes} min away from ${etaItem.stopName}`,
        lat,
        lng,
        targetUsers: stopParentIds,
      });

      dispatchAlert(io, alert, bus, stopParentIds);
    }
  }

  // ─── Check D: Geofence "Bus reached school" ───────────────────────────────
  if (!state.reachedSchool && lastStop) {
    const distToSchool = haversineDistanceMeters(lat, lng, lastStop.lat, lastStop.lng);
    if (distToSchool <= GEOFENCE_RADIUS_M) {
      state.reachedSchool = true;

      const allParentIds = [
        ...new Set(
          students
            .filter((s) => s.parentId)
            .map((s) => s.parentId.toString())
        ),
      ];
      const targetUserIds = [...new Set([...allParentIds, ...adminIds])];

      const alert = await Alert.create({
        type: 'geofence',
        severity: 'low',
        busId: bus._id,
        tripId: trip?._id || null,
        message: `Bus ${bus.busNumber} has reached school (${lastStop.name})`,
        lat,
        lng,
        targetUsers: targetUserIds,
      });

      dispatchAlert(io, alert, bus, allParentIds);
    }
  }

  return etas;
}

module.exports = {
  getOverspeedLimit,
  setOverspeedLimit,
  GEOFENCE_RADIUS_M,
  DEVIATION_RADIUS_M,
  evaluateLocationSafety,
  clearTripMonitor,
};
