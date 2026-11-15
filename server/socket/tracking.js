const mongoose = require('mongoose');
const { verifyToken } = require('../utils/jwt');
const Bus = require('../models/Bus');
const Student = require('../models/Student');
const Trip = require('../models/Trip');
const User = require('../models/User');
const { evaluateLocationSafety, getOverspeedLimit } = require('../utils/safetyMonitor');

/**
 * Helper to check if a user is authorized to join a specific bus room.
 * Allowed: admins, the bus's assigned driver, or parents of students on that bus.
 */
async function canJoinBusRoom(user, busId) {
  if (!mongoose.Types.ObjectId.isValid(busId)) return false;

  if (user.role === 'admin') return true;

  if (user.role === 'driver') {
    const ownsBus = await Bus.exists({ _id: busId, driverId: user.id });
    return Boolean(ownsBus);
  }

  if (user.role === 'parent') {
    const hasChildOnBus = await Student.exists({ parentId: user.id, busId });
    return Boolean(hasChildOnBus);
  }

  return false;
}

/**
 * Configure Socket.IO authentication, room auto-joining, and live GPS tracking.
 *
 * Events handled:
 *   - Client -> Server: 'join:bus' (busId)
 *   - Client -> Server: 'driver:location' ({ tripId, busId, lat, lng, speed, timestamp })
 *   - Server -> Client: 'bus:location' ({ busId, tripId, busNumber, lat, lng, speed, tripStatus, timestamp })
 */
function setupTrackingSocket(io) {
  // ─── 1. JWT Authentication Middleware ──────────────────────────────────────
  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) {
      return next(new Error('Authentication required'));
    }

    const decoded = verifyToken(token);
    if (!decoded || !decoded.id || !mongoose.Types.ObjectId.isValid(decoded.id)) {
      return next(new Error('Authentication required'));
    }

    try {
      const user = await User.findById(decoded.id)
        .select('isActive role name email')
        .lean();

      if (!user || !user.isActive) {
        return next(new Error('Authentication required'));
      }

      // Attach authenticated user details from DB to the socket instance
      socket.user = {
        id: user._id.toString(),
        role: user.role,
        name: user.name,
        email: user.email,
      };

      next();
    } catch (err) {
      console.error('❌ Socket auth DB lookup error:', err.message);
      next(new Error('Authentication required'));
    }
  });

  // ─── 2. Connection Handler ─────────────────────────────────────────────────
  io.on('connection', async (socket) => {
    const { id, role } = socket.user;
    let lastLocationAt = 0;
    console.log(`🔌 Socket connected: ${socket.id} (${role}: ${id})`);

    socket.on('error', (err) => {
      console.error(`❌ Socket error (${socket.id}):`, err.message);
    });

    // Join personal user room synchronously so targeted notifications work immediately
    socket.join(`user:${id}`);

    // Admins receive fleet-wide updates in the 'admin' room
    if (role === 'admin') {
      socket.join('admin');
    }

    // Auto-join role-relevant bus rooms
    try {
      if (role === 'driver') {
        const buses = await Bus.find({ driverId: id }).select('_id');
        for (const bus of buses) {
          socket.join(`bus:${bus._id}`);
        }
      } else if (role === 'parent') {
        const students = await Student.find({ parentId: id }).select('busId');
        for (const student of students) {
          if (student.busId) {
            socket.join(`bus:${student.busId}`);
          }
        }
      }
    } catch (err) {
      console.error(`❌ Failed to auto-join bus rooms for user ${id}:`, err.message);
    }

    // ─── Explicit bus room join (with authorization check) ───────────────────
    socket.on('join:bus', async (busId) => {
      try {
        if (!mongoose.Types.ObjectId.isValid(busId)) {
          socket.emit('socket:error', { event: 'join:bus', message: 'Invalid busId' });
          return;
        }
        const allowed = await canJoinBusRoom(socket.user, busId);
        if (allowed) {
          socket.join(`bus:${busId}`);
        } else {
          socket.emit('socket:error', {
            event: 'join:bus',
            message: 'Not authorized to join this bus room',
          });
        }
      } catch (err) {
        console.error(`❌ Error in join:bus for ${busId}:`, err.message);
        socket.emit('socket:error', { event: 'join:bus', message: 'Failed to join bus room' });
      }
    });

    // ─── Live GPS location update from driver (or admin simulator) ───────────
    socket.on('driver:location', async (payload = {}) => {
      try {
        // Only drivers and admins (for simulator/testing) may broadcast location updates
        if (role !== 'driver' && role !== 'admin') {
          socket.emit('socket:error', {
            event: 'driver:location',
            message: 'Unauthorized role for location updates',
          });
          return;
        }

        if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
          socket.emit('socket:error', {
            event: 'driver:location',
            message: 'Invalid location payload',
          });
          return;
        }

        const { tripId, busId, lat, lng, speed, timestamp } = payload;

        // Validate busId and numeric GPS fields
        if (!mongoose.Types.ObjectId.isValid(busId)) {
          socket.emit('socket:error', { event: 'driver:location', message: 'Invalid busId' });
          return;
        }
        if (
          typeof lat !== 'number' ||
          !Number.isFinite(lat) ||
          lat < -90 ||
          lat > 90
        ) {
          socket.emit('socket:error', { event: 'driver:location', message: 'Invalid latitude' });
          return;
        }
        if (
          typeof lng !== 'number' ||
          !Number.isFinite(lng) ||
          lng < -180 ||
          lng > 180
        ) {
          socket.emit('socket:error', { event: 'driver:location', message: 'Invalid longitude' });
          return;
        }
        if (typeof speed !== 'number' || !Number.isFinite(speed) || speed < 0) {
          socket.emit('socket:error', { event: 'driver:location', message: 'Invalid speed' });
          return;
        }

        // Per-socket minimum 1000ms throttle to prevent flood/abuse
        const nowMs = Date.now();
        if (nowMs - lastLocationAt < 1000) {
          return;
        }
        lastLocationAt = nowMs;

        // Verify the bus exists (and belongs to the driver when emitted by a driver)
        const bus = await Bus.findById(busId);
        if (!bus) {
          socket.emit('socket:error', { event: 'driver:location', message: 'Bus not found' });
          return;
        }
        if (role === 'driver' && (!bus.driverId || bus.driverId.toString() !== id)) {
          socket.emit('socket:error', {
            event: 'driver:location',
            message: 'Not assigned to this bus',
          });
          return;
        }

        const now = new Date();
        const parsedTime = timestamp ? new Date(timestamp) : now;
        const pointTimestamp = Number.isNaN(parsedTime.getTime()) ? now : parsedTime;

        // Update current live position on the Bus document
        bus.currentLat = lat;
        bus.currentLng = lng;
        bus.currentSpeed = speed;
        bus.lastUpdated = now;
        await bus.save();

        // Append GPS point to the Trip's locationHistory (capped at 3600 points to stay well under 16 MB)
        const locationPoint = { lat, lng, speed, timestamp: pointTimestamp };
        const historyUpdate = {
          $push: {
            locationHistory: {
              $each: [locationPoint],
              $slice: -3600,
            },
          },
        };
        let activeTrip = null;
        let resolvedTripId = null;

        if (tripId && mongoose.Types.ObjectId.isValid(tripId)) {
          activeTrip = await Trip.findOneAndUpdate(
            { _id: tripId, busId: bus._id, status: 'active' },
            historyUpdate,
            { new: true }
          ).select('_id');
          resolvedTripId = activeTrip ? activeTrip._id.toString() : tripId;
        } else {
          activeTrip = await Trip.findOneAndUpdate(
            { busId: bus._id, status: 'active' },
            historyUpdate,
            { new: true }
          ).select('_id');
          resolvedTripId = activeTrip ? activeTrip._id.toString() : null;
        }

        // Evaluate overspeed, route deviation, geofence alerts, and stop ETAs
        const etas = await evaluateLocationSafety({
          io,
          bus,
          trip: activeTrip || (resolvedTripId ? { _id: resolvedTripId } : null),
          lat,
          lng,
          speed,
        });

        // Broadcast updated bus position + ETAs to admins and subscribers of this bus
        io.to('admin')
          .to(`bus:${bus._id}`)
          .emit('bus:location', {
            busId: bus._id.toString(),
            tripId: resolvedTripId,
            busNumber: bus.busNumber,
            lat,
            lng,
            speed,
            tripStatus: 'on_trip',
            timestamp: pointTimestamp.toISOString(),
            etas,
            overspeedLimit: getOverspeedLimit(),
          });
      } catch (err) {
        console.error('❌ Error processing driver:location:', err.message);
      }
    });

    socket.on('disconnect', () => {
      console.log(`❌ Socket disconnected: ${socket.id}`);
    });
  });
}

module.exports = setupTrackingSocket;
