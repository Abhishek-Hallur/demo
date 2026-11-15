const express = require('express');
const mongoose = require('mongoose');
const { verifyToken, requireRole } = require('../middleware/auth');
const Bus = require('../models/Bus');
const Trip = require('../models/Trip');
const Student = require('../models/Student');
const Alert = require('../models/Alert');
const User = require('../models/User');
const { clearTripMonitor } = require('../utils/safetyMonitor');
const { sendTelegramAlert } = require('../utils/telegram');

const router = express.Router();

// All driver routes require a valid token + driver role
router.use(verifyToken, requireRole('driver'));

// ─── Shared Helpers ──────────────────────────────────────────────────────────

/**
 * Fetch active admin user IDs for alert targeting.
 */
async function getAdminIds() {
  const admins = await User.find({ role: 'admin', isActive: true }).select('_id');
  return admins.map((a) => a._id.toString());
}

/**
 * Build a Socket.IO emitter targeting 'admin' plus any additional rooms/users.
 */
function buildTargetEmitter(io, extraRooms = []) {
  let emitter = io.to('admin');
  for (const room of extraRooms) {
    if (room) {
      emitter = emitter.to(room);
    }
  }
  return emitter;
}

/**
 * Validate an optional GPS coordinate within [min, max].
 */
function parseOptionalCoordinate(value, min, max, label) {
  if (value === undefined || value === null) {
    return { provided: false, value: null };
  }
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    return { error: `Invalid ${label}. Must be a number between ${min} and ${max}.` };
  }
  return { provided: true, value };
}

/**
 * Parse a student lookup identifier from qrData (JSON string, ObjectId, or rollNumber)
 * or direct studentId.
 */
function parseStudentLookup({ qrData, studentId }) {
  if (studentId) {
    if (!mongoose.Types.ObjectId.isValid(studentId)) {
      return { error: 'Invalid studentId' };
    }
    return { lookupId: studentId };
  }

  if (qrData === undefined || qrData === null || String(qrData).trim() === '') {
    return { error: 'qrData or studentId is required' };
  }

  const raw = String(qrData).trim();

  // Support JSON-encoded QR payloads (e.g. { studentId, id, rollNumber })
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw);
      const idCandidate = parsed.studentId || parsed.id || parsed._id;
      if (idCandidate && mongoose.Types.ObjectId.isValid(idCandidate)) {
        return { lookupId: String(idCandidate) };
      }
      if (parsed.rollNumber) {
        return { lookupRoll: String(parsed.rollNumber).trim() };
      }
    } catch {
      // Fall through to plain-string matching
    }
  }

  if (mongoose.Types.ObjectId.isValid(raw)) {
    return { lookupId: raw };
  }

  return { lookupRoll: raw };
}

// ─── GET /api/driver/students ────────────────────────────────────────────────

/**
 * List all students assigned to the authenticated driver's bus, sorted by name.
 */
router.get('/students', async (req, res) => {
  try {
    const bus = await Bus.findOne({ driverId: req.user.id, isActive: true });
    if (!bus) {
      return res.status(404).json({
        success: false,
        message: 'No active bus assigned to you',
      });
    }

    const students = await Student.find({ busId: bus._id })
      .populate('stopId', 'name lat lng sequence estimatedArrivalTime')
      .populate('parentId', 'name phone')
      .sort({ name: 1 });

    res.json({ success: true, data: students, students });
  } catch (err) {
    console.error('Get driver students error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

// ─── POST /api/driver/trip/start ─────────────────────────────────────────────

/**
 * Start a new trip for the authenticated driver.
 * Resets all students on the bus to 'waiting', creates a Trip document,
 * and sets the bus status to 'on_trip'.
 */
router.post('/trip/start', async (req, res) => {
  try {
    const bus = await Bus.findOne({ driverId: req.user.id, isActive: true });
    if (!bus) {
      return res.status(404).json({
        success: false,
        message: 'No active bus assigned to you',
      });
    }

    if (!bus.routeId) {
      return res.status(400).json({
        success: false,
        message: 'Assigned bus does not have a route configured yet',
      });
    }

    const existingTrip = await Trip.findOne({ driverId: req.user.id, status: 'active' });
    if (existingTrip) {
      return res.status(409).json({
        success: false,
        message: 'You already have an active trip. End it before starting a new one.',
        tripId: existingTrip._id,
      });
    }

    // Reset passenger manifest so every trip starts cleanly with all students waiting
    await Student.updateMany(
      { busId: bus._id },
      { boardingStatus: 'waiting', boardedAt: null, deboaredAt: null }
    );

    const trip = await Trip.create({
      busId: bus._id,
      driverId: req.user.id,
      routeId: bus.routeId,
      startTime: new Date(),
      status: 'active',
    });

    bus.tripStatus = 'on_trip';
    await bus.save();

    const populatedTrip = await Trip.findById(trip._id)
      .populate('busId', 'busNumber plateNumber currentLat currentLng currentSpeed capacity tripStatus')
      .populate({
        path: 'routeId',
        select: 'name stops totalDistanceKm estimatedDurationMin',
        populate: {
          path: 'stops',
          options: { sort: { sequence: 1 } },
        },
      });

    const io = req.app.get('io');
    if (io) {
      io.to('admin')
        .to(`bus:${bus._id}`)
        .emit('trip:started', {
          busId: bus._id.toString(),
          tripId: trip._id.toString(),
          busNumber: bus.busNumber,
          driverName: req.user.name,
          startTime: trip.startTime,
        });
    }

    res.status(201).json({
      success: true,
      data: populatedTrip,
      trip: populatedTrip,
      bus: populatedTrip.busId,
    });
  } catch (err) {
    console.error('Trip start error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

// ─── POST /api/driver/boarding ───────────────────────────────────────────────

/**
 * Record student boarding or deboarding via QR scan or quick-tap.
 * Body: { qrData, studentId, action ('board' | 'deboard' | 'toggle'), lat, lng }
 */
router.post('/boarding', async (req, res) => {
  try {
    const { qrData, studentId, action = 'toggle', lat, lng } = req.body || {};

    if (!['board', 'deboard', 'toggle'].includes(action)) {
      return res.status(400).json({
        success: false,
        message: "Invalid action. Must be 'board', 'deboard', or 'toggle'",
      });
    }

    const latCheck = parseOptionalCoordinate(lat, -90, 90, 'latitude');
    if (latCheck.error) {
      return res.status(400).json({ success: false, message: latCheck.error });
    }
    const lngCheck = parseOptionalCoordinate(lng, -180, 180, 'longitude');
    if (lngCheck.error) {
      return res.status(400).json({ success: false, message: lngCheck.error });
    }

    const bus = await Bus.findOne({ driverId: req.user.id, isActive: true });
    if (!bus) {
      return res.status(404).json({
        success: false,
        message: 'No active bus assigned to you',
      });
    }

    const activeTrip = await Trip.findOne({ driverId: req.user.id, status: 'active' });
    if (!activeTrip) {
      return res.status(400).json({
        success: false,
        message: 'No active trip. Start a trip before scanning students.',
      });
    }

    const lookup = parseStudentLookup({ qrData, studentId });
    if (lookup.error) {
      return res.status(400).json({ success: false, message: lookup.error });
    }

    const student = lookup.lookupId
      ? await Student.findById(lookup.lookupId)
      : await Student.findOne({ rollNumber: lookup.lookupRoll });

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    if (!student.busId || student.busId.toString() !== bus._id.toString()) {
      return res.status(400).json({
        success: false,
        message: `${student.name} is not assigned to Bus ${bus.busNumber}`,
      });
    }

    const now = new Date();
    let verb;
    let updatedTrip = activeTrip;

    if (action === 'board' || (action === 'toggle' && student.boardingStatus === 'waiting')) {
      student.boardingStatus = 'boarded';
      student.boardedAt = now;
      if (action === 'board') {
        student.deboaredAt = null;
      }
      await student.save();

      updatedTrip = await Trip.findByIdAndUpdate(
        activeTrip._id,
        { $addToSet: { studentsBoarded: student._id } },
        { new: true }
      );
      verb = 'boarded';
    } else if (action === 'deboard' || (action === 'toggle' && student.boardingStatus === 'boarded')) {
      if (action === 'deboard' && student.boardingStatus === 'waiting') {
        return res.status(400).json({
          success: false,
          message: `${student.name} has not boarded yet`,
        });
      }
      if (student.boardingStatus === 'deboarded') {
        return res.status(400).json({
          success: false,
          message: 'Student already deboarded for this trip',
        });
      }

      student.boardingStatus = 'deboarded';
      student.deboaredAt = now;
      await student.save();
      verb = 'deboarded';
    } else {
      return res.status(400).json({
        success: false,
        message: 'Student already deboarded for this trip',
      });
    }

    const alertLat = latCheck.provided ? latCheck.value : bus.currentLat;
    const alertLng = lngCheck.provided ? lngCheck.value : bus.currentLng;
    const parentIdStr = student.parentId ? student.parentId.toString() : null;
    const adminIds = await getAdminIds();
    const targetUsers = [...new Set([parentIdStr, ...adminIds].filter(Boolean))];

    const message = `${student.name} ${verb} Bus ${bus.busNumber}`;
    const alert = await Alert.create({
      type: 'boarding',
      severity: 'low',
      busId: bus._id,
      tripId: activeTrip._id,
      lat: alertLat,
      lng: alertLng,
      targetUsers,
      message,
    });

    const populatedAlert = await Alert.findById(alert._id).populate(
      'busId',
      'busNumber plateNumber'
    );

    const io = req.app.get('io');
    if (io) {
      const parentRoom = parentIdStr ? `user:${parentIdStr}` : null;

      buildTargetEmitter(io, [`bus:${bus._id}`, parentRoom]).emit('student:boarding', {
        studentId: student._id.toString(),
        studentName: student.name,
        rollNumber: student.rollNumber,
        boardingStatus: student.boardingStatus,
        boardedAt: student.boardedAt,
        deboaredAt: student.deboaredAt,
        busId: bus._id.toString(),
        tripId: activeTrip._id.toString(),
      });

      buildTargetEmitter(io, [parentRoom]).emit('alert:new', populatedAlert);
    }

    void sendTelegramAlert(`🎒 SafeRide Boarding: ${message}`);

    res.json({ success: true, student, trip: updatedTrip });
  } catch (err) {
    console.error('Boarding error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

// ─── POST /api/driver/sos ────────────────────────────────────────────────────

/**
 * Trigger an emergency SOS alert for the driver's bus.
 * Body: { lat, lng, message }
 */
router.post('/sos', async (req, res) => {
  try {
    const { lat, lng, message } = req.body || {};

    const latCheck = parseOptionalCoordinate(lat, -90, 90, 'latitude');
    if (latCheck.error) {
      return res.status(400).json({ success: false, message: latCheck.error });
    }
    const lngCheck = parseOptionalCoordinate(lng, -180, 180, 'longitude');
    if (lngCheck.error) {
      return res.status(400).json({ success: false, message: lngCheck.error });
    }

    if (message !== undefined && message !== null && typeof message !== 'string') {
      return res.status(400).json({ success: false, message: 'SOS message must be a string' });
    }
    const trimmedMessage = typeof message === 'string' ? message.trim() : '';
    if (trimmedMessage.length > 300) {
      return res.status(400).json({
        success: false,
        message: 'SOS message must be 300 characters or fewer',
      });
    }

    const bus = await Bus.findOne({ driverId: req.user.id, isActive: true });
    if (!bus) {
      return res.status(404).json({
        success: false,
        message: 'No active bus assigned to you',
      });
    }

    const activeTrip = await Trip.findOne({ driverId: req.user.id, status: 'active' }).select('_id');

    const finalLat = latCheck.provided ? latCheck.value : bus.currentLat;
    const finalLng = lngCheck.provided ? lngCheck.value : bus.currentLng;

    const [adminIds, students] = await Promise.all([
      getAdminIds(),
      Student.find({ busId: bus._id }).select('parentId'),
    ]);
    const parentIds = [
      ...new Set(students.map((s) => s.parentId?.toString()).filter(Boolean)),
    ];
    const targetUsers = [...new Set([...adminIds, ...parentIds])];

    const reasonText = trimmedMessage || 'Immediate assistance requested';

    const alertText = `SOS EMERGENCY from Bus ${bus.busNumber} (Driver: ${req.user.name}): ${reasonText}`;

    const alert = await Alert.create({
      type: 'sos',
      severity: 'critical',
      busId: bus._id,
      tripId: activeTrip?._id || null,
      lat: finalLat,
      lng: finalLng,
      targetUsers,
      message: alertText,
    });

    const populatedAlert = await Alert.findById(alert._id).populate(
      'busId',
      'busNumber plateNumber'
    );

    const io = req.app.get('io');
    if (io) {
      const rooms = [`bus:${bus._id}`, ...parentIds.map((pid) => `user:${pid}`)];
      const emitter = buildTargetEmitter(io, rooms);

      emitter.emit('alert:new', populatedAlert);
      emitter.emit('sos:alert', {
        alert: populatedAlert,
        busNumber: bus.busNumber,
        driverName: req.user.name,
        lat: finalLat,
        lng: finalLng,
      });
    }

    void sendTelegramAlert(`🆘 ${alertText}`);

    res.status(201).json({ success: true, alert: populatedAlert });
  } catch (err) {
    console.error('SOS alert error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

// ─── POST /api/driver/trip/end ───────────────────────────────────────────────

/**
 * End the active trip for the authenticated driver.
 * Calculates which students boarded but did not deboard (missed-child list),
 * creates a critical missed_child alert if any remain onboard,
 * marks the trip as completed, and resets the bus to idle.
 */
router.post('/trip/end', async (req, res) => {
  try {
    const confirmed = Boolean(req.body?.busEmptyConfirmed);
    if (!confirmed) {
      return res.status(400).json({
        success: false,
        message: 'Physical inspection confirmation required: busEmptyConfirmed must be true',
      });
    }

    const trip = await Trip.findOne({ driverId: req.user.id, status: 'active' }).populate(
      'studentsBoarded'
    );

    if (!trip) {
      return res.status(404).json({
        success: false,
        message: 'No active trip found',
      });
    }

    const notDeboarded = (trip.studentsBoarded || []).filter(
      (student) => student && student.boardingStatus !== 'deboarded'
    );

    trip.status = 'completed';
    trip.endTime = new Date();
    trip.studentsNotDeboarded = notDeboarded.map((s) => s._id);
    trip.busEmptyConfirmed = confirmed;
    await trip.save();

    const updatedBus = await Bus.findByIdAndUpdate(
      trip.busId,
      { tripStatus: 'idle', currentSpeed: 0 },
      { new: true }
    );

    clearTripMonitor(trip._id);

    const populatedTrip = await Trip.findById(trip._id)
      .populate('studentsBoarded', 'name rollNumber grade boardingStatus')
      .populate('studentsNotDeboarded', 'name rollNumber grade parentId');

    const missedStudents = populatedTrip.studentsNotDeboarded || [];
    const io = req.app.get('io');

    // Create and broadcast a critical missed-child alert if anyone did not deboard
    if (missedStudents.length > 0) {
      const adminIds = await getAdminIds();
      const missedParentIds = [
        ...new Set(missedStudents.map((s) => s.parentId?.toString()).filter(Boolean)),
      ];
      const targetUsers = [...new Set([...adminIds, req.user.id, ...missedParentIds])];
      const missedNames = missedStudents.map((s) => s.name).join(', ');
      const busNum = updatedBus?.busNumber || '';
      const missedMsg = `MISSED CHILD ALERT on Bus ${busNum}: ${missedNames} boarded but NOT deboarded at trip end!`;

      const alert = await Alert.create({
        type: 'missed_child',
        severity: 'critical',
        busId: trip.busId,
        tripId: trip._id,
        lat: updatedBus?.currentLat ?? null,
        lng: updatedBus?.currentLng ?? null,
        targetUsers,
        message: missedMsg,
      });

      const populatedAlert = await Alert.findById(alert._id).populate(
        'busId',
        'busNumber plateNumber'
      );

      if (io) {
        const rooms = [`user:${req.user.id}`, ...missedParentIds.map((pid) => `user:${pid}`)];
        const emitter = buildTargetEmitter(io, rooms);

        emitter.emit('alert:new', populatedAlert);
        emitter.emit('missed_child:alert', {
          alert: populatedAlert,
          busId: trip.busId.toString(),
          busNumber: busNum,
          tripId: trip._id.toString(),
          missedStudents,
        });
      }

      void sendTelegramAlert(`🚨 ${missedMsg}`);
    }

    if (io) {
      io.to('admin')
        .to(`bus:${trip.busId}`)
        .emit('trip:ended', {
          busId: trip.busId.toString(),
          tripId: trip._id.toString(),
          busNumber: updatedBus?.busNumber || '',
          endTime: trip.endTime,
          missedCount: missedStudents.length,
        });
    }

    res.json({
      success: true,
      data: populatedTrip,
      trip: populatedTrip,
      missedStudents,
      busEmptyConfirmed: confirmed,
    });
  } catch (err) {
    console.error('Trip end error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

// ─── GET /api/driver/trip/active ─────────────────────────────────────────────

/**
 * Get the currently active trip and assigned bus (with route + ordered stops)
 * for the authenticated driver. Returns { trip: null, bus } when idle so the
 * driver dashboard knows its assigned bus and route before starting a trip.
 */
router.get('/trip/active', async (req, res) => {
  try {
    const bus = await Bus.findOne({ driverId: req.user.id, isActive: true })
      .populate({
        path: 'routeId',
        select: 'name stops totalDistanceKm estimatedDurationMin',
        populate: {
          path: 'stops',
          options: { sort: { sequence: 1 } },
        },
      });

    if (!bus) {
      return res.status(404).json({
        success: false,
        message: 'No active bus assigned to you',
        trip: null,
        bus: null,
      });
    }

    const trip = await Trip.findOne({ driverId: req.user.id, status: 'active' })
      .populate('busId', 'busNumber plateNumber currentLat currentLng currentSpeed capacity tripStatus')
      .populate({
        path: 'routeId',
        select: 'name stops totalDistanceKm estimatedDurationMin',
        populate: {
          path: 'stops',
          options: { sort: { sequence: 1 } },
        },
      });

    res.json({
      success: true,
      trip: trip || null,
      bus,
      data: { trip: trip || null, bus },
    });
  } catch (err) {
    console.error('Get active trip error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

module.exports = router;
