const express = require('express');
const mongoose = require('mongoose');
const QRCode = require('qrcode');
const { body, validationResult } = require('express-validator');
const { verifyToken, requireRole } = require('../middleware/auth');
const Bus = require('../models/Bus');
const Route = require('../models/Route');
const Stop = require('../models/Stop');
const Student = require('../models/Student');
const User = require('../models/User');
const Alert = require('../models/Alert');
const Trip = require('../models/Trip');
const {
  getOverspeedLimit,
  setOverspeedLimit,
  GEOFENCE_RADIUS_M,
  DEVIATION_RADIUS_M,
} = require('../utils/safetyMonitor');

const router = express.Router();

// All admin routes require a valid token + admin role
router.use(verifyToken, requireRole('admin'));

// ─── Validation & Error Helpers ──────────────────────────────────────────────

function validateObjectId(paramName = 'id') {
  return (req, res, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params[paramName])) {
      return res.status(400).json({ success: false, message: `Invalid ${paramName}` });
    }
    next();
  };
}

function handleValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: errors.array()[0].msg,
      errors: errors.array(),
    });
  }
  next();
}

function handleRouteError(res, err, context) {
  console.error(`${context}:`, err);
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({
      success: false,
      message: messages.join(', ') || 'Validation failed',
    });
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'record';
    return res.status(409).json({
      success: false,
      message: `Duplicate value for ${field}`,
    });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: 'Invalid identifier or field format',
    });
  }
  return res.status(500).json({ success: false, message: 'Internal server error' });
}

const createBusValidation = [
  body('busNumber').trim().notEmpty().withMessage('Bus number is required').isLength({ max: 50 }),
  body('plateNumber').trim().notEmpty().withMessage('Plate number is required').isLength({ max: 50 }),
  body('capacity')
    .isInt({ min: 1, max: 500 })
    .withMessage('Capacity must be an integer between 1 and 500'),
  body('driverId').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid driverId'),
  body('routeId').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid routeId'),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
];

const updateBusValidation = [
  body('busNumber').optional().trim().notEmpty().withMessage('Bus number cannot be empty').isLength({ max: 50 }),
  body('plateNumber').optional().trim().notEmpty().withMessage('Plate number cannot be empty').isLength({ max: 50 }),
  body('capacity')
    .optional()
    .isInt({ min: 1, max: 500 })
    .withMessage('Capacity must be an integer between 1 and 500'),
  body('driverId').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid driverId'),
  body('routeId').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid routeId'),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
];

const createUserValidation = [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 100 }),
  body('email').trim().isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('password')
    .isLength({ min: 6, max: 128 })
    .withMessage('Password must be at least 6 characters'),
  body('phone').optional({ values: 'falsy' }).trim().isLength({ max: 30 }).withMessage('Phone is too long'),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
];

const createRouteValidation = [
  body('name').trim().notEmpty().withMessage('Route name is required').isLength({ max: 120 }),
  body('stops').optional().isArray().withMessage('Stops must be an array'),
  body('stops.*').isMongoId().withMessage('Each stop must be a valid stop ID'),
  body('totalDistanceKm')
    .optional({ values: 'null' })
    .isFloat({ min: 0, max: 10000 })
    .withMessage('totalDistanceKm must be a non-negative number'),
  body('estimatedDurationMin')
    .optional({ values: 'null' })
    .isFloat({ min: 0, max: 10000 })
    .withMessage('estimatedDurationMin must be a non-negative number'),
];

const createStopValidation = [
  body('name').trim().notEmpty().withMessage('Stop name is required').isLength({ max: 120 }),
  body('lat')
    .isFloat({ min: -90, max: 90 })
    .withMessage('Latitude must be between -90 and 90'),
  body('lng')
    .isFloat({ min: -180, max: 180 })
    .withMessage('Longitude must be between -180 and 180'),
  body('sequence')
    .isInt({ min: 1, max: 1000 })
    .withMessage('Sequence must be an integer >= 1'),
  body('estimatedArrivalTime')
    .optional({ values: 'falsy' })
    .trim()
    .matches(/^\d{2}:\d{2}$/)
    .withMessage('estimatedArrivalTime must be in HH:MM format'),
];

const createStudentValidation = [
  body('name').trim().notEmpty().withMessage('Student name is required').isLength({ max: 100 }),
  body('rollNumber').trim().notEmpty().withMessage('Roll number is required').isLength({ max: 50 }),
  body('grade').optional({ values: 'falsy' }).trim().isLength({ max: 20 }),
  body('parentId').isMongoId().withMessage('Valid parentId is required'),
  body('stopId').isMongoId().withMessage('Valid stopId is required'),
  body('busId').isMongoId().withMessage('Valid busId is required'),
];

// ═══════════════════════════════════════════════════════════════════════════════
// BUSES
// ═══════════════════════════════════════════════════════════════════════════════

/** GET /api/admin/buses — list all buses, populate driver and route with ordered stops */
router.get('/buses', async (req, res) => {
  try {
    const buses = await Bus.find()
      .populate('driverId', 'name email phone')
      .populate({
        path: 'routeId',
        populate: {
          path: 'stops',
          options: { sort: { sequence: 1 } },
        },
      });
    res.json({ success: true, data: buses });
  } catch (err) {
    handleRouteError(res, err, 'GET /api/admin/buses error');
  }
});

/** GET /api/admin/buses/:id — get a single bus */
router.get('/buses/:id', validateObjectId('id'), async (req, res) => {
  try {
    const bus = await Bus.findById(req.params.id)
      .populate('driverId', 'name email phone')
      .populate({
        path: 'routeId',
        select: 'name totalDistanceKm estimatedDurationMin stops',
        populate: {
          path: 'stops',
          options: { sort: { sequence: 1 } },
        },
      });
    if (!bus) return res.status(404).json({ success: false, message: 'Bus not found' });
    res.json({ success: true, data: bus });
  } catch (err) {
    handleRouteError(res, err, 'GET /api/admin/buses/:id error');
  }
});

/** POST /api/admin/buses — create a new bus */
router.post('/buses', createBusValidation, handleValidationErrors, async (req, res) => {
  try {
    const { busNumber, plateNumber, capacity, driverId, routeId, isActive } = req.body;
    const busPayload = {
      busNumber,
      plateNumber,
      capacity: Number(capacity),
      driverId: driverId || null,
      routeId: routeId || null,
    };
    if (isActive !== undefined) {
      busPayload.isActive = Boolean(isActive);
    }

    const bus = await Bus.create(busPayload);
    res.status(201).json({ success: true, data: bus });
  } catch (err) {
    handleRouteError(res, err, 'POST /api/admin/buses error');
  }
});

/** PUT /api/admin/buses/:id — update a bus */
router.put(
  '/buses/:id',
  validateObjectId('id'),
  updateBusValidation,
  handleValidationErrors,
  async (req, res) => {
    try {
      const updates = {};
      if (req.body.busNumber !== undefined) updates.busNumber = req.body.busNumber;
      if (req.body.plateNumber !== undefined) updates.plateNumber = req.body.plateNumber;
      if (req.body.capacity !== undefined) updates.capacity = Number(req.body.capacity);
      if (req.body.driverId !== undefined) updates.driverId = req.body.driverId || null;
      if (req.body.routeId !== undefined) updates.routeId = req.body.routeId || null;
      if (req.body.isActive !== undefined) updates.isActive = Boolean(req.body.isActive);

      const bus = await Bus.findByIdAndUpdate(req.params.id, updates, {
        new: true,
        runValidators: true,
      });
      if (!bus) return res.status(404).json({ success: false, message: 'Bus not found' });
      res.json({ success: true, data: bus });
    } catch (err) {
      handleRouteError(res, err, 'PUT /api/admin/buses/:id error');
    }
  }
);

/** DELETE /api/admin/buses/:id — delete a bus */
router.delete('/buses/:id', validateObjectId('id'), async (req, res) => {
  try {
    const bus = await Bus.findByIdAndDelete(req.params.id);
    if (!bus) return res.status(404).json({ success: false, message: 'Bus not found' });
    res.json({ success: true, message: 'Bus deleted' });
  } catch (err) {
    handleRouteError(res, err, 'DELETE /api/admin/buses/:id error');
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// DRIVERS
// ═══════════════════════════════════════════════════════════════════════════════

/** GET /api/admin/drivers — list all users with role=driver */
router.get('/drivers', async (req, res) => {
  try {
    const drivers = await User.find({ role: 'driver' }).select('-password');
    res.json({ success: true, data: drivers });
  } catch (err) {
    handleRouteError(res, err, 'GET /api/admin/drivers error');
  }
});

/** GET /api/admin/drivers/:id — get a single driver */
router.get('/drivers/:id', validateObjectId('id'), async (req, res) => {
  try {
    const driver = await User.findOne({ _id: req.params.id, role: 'driver' }).select('-password');
    if (!driver) return res.status(404).json({ success: false, message: 'Driver not found' });
    res.json({ success: true, data: driver });
  } catch (err) {
    handleRouteError(res, err, 'GET /api/admin/drivers/:id error');
  }
});

/** POST /api/admin/drivers — create a new driver account */
router.post('/drivers', createUserValidation, handleValidationErrors, async (req, res) => {
  try {
    const { name, email, password, phone, isActive } = req.body;
    const driverData = {
      name,
      email,
      password,
      phone: phone || null,
      role: 'driver',
    };
    if (isActive !== undefined) {
      driverData.isActive = Boolean(isActive);
    }

    const driver = await User.create(driverData);
    // Exclude password from response
    const result = driver.toObject();
    delete result.password;
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    handleRouteError(res, err, 'POST /api/admin/drivers error');
  }
});

/** PUT /api/admin/drivers/:id — update a driver */
router.put('/drivers/:id', validateObjectId('id'), async (req, res) => {
  try {
    const { name, email, phone, isActive, password } = req.body;
    const driver = await User.findOne({ _id: req.params.id, role: 'driver' }).select('+password');
    if (!driver) return res.status(404).json({ success: false, message: 'Driver not found' });

    if (name) driver.name = name.trim();
    if (email) driver.email = email.trim().toLowerCase();
    if (phone !== undefined) driver.phone = phone ? String(phone).trim() : null;
    if (isActive !== undefined) driver.isActive = Boolean(isActive);
    if (password && password.length >= 6) driver.password = password;

    await driver.save();
    const result = driver.toObject();
    delete result.password;
    res.json({ success: true, data: result });
  } catch (err) {
    handleRouteError(res, err, 'PUT /api/admin/drivers/:id error');
  }
});

/** DELETE /api/admin/drivers/:id — delete a driver */
router.delete('/drivers/:id', validateObjectId('id'), async (req, res) => {
  try {
    const driver = await User.findOneAndDelete({ _id: req.params.id, role: 'driver' });
    if (!driver) return res.status(404).json({ success: false, message: 'Driver not found' });

    // Unassign driver from any buses
    await Bus.updateMany({ driverId: req.params.id }, { $set: { driverId: null } });

    res.json({ success: true, message: 'Driver deleted successfully' });
  } catch (err) {
    handleRouteError(res, err, 'DELETE /api/admin/drivers/:id error');
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// ROUTES
// ═══════════════════════════════════════════════════════════════════════════════

/** GET /api/admin/routes — list all routes with stops sorted by sequence */
router.get('/routes', async (req, res) => {
  try {
    const routes = await Route.find().populate({
      path: 'stops',
      options: { sort: { sequence: 1 } },
    });
    res.json({ success: true, data: routes });
  } catch (err) {
    handleRouteError(res, err, 'GET /api/admin/routes error');
  }
});

/** GET /api/admin/routes/:id — get a single route with stops sorted by sequence */
router.get('/routes/:id', validateObjectId('id'), async (req, res) => {
  try {
    const route = await Route.findById(req.params.id).populate({
      path: 'stops',
      options: { sort: { sequence: 1 } },
    });
    if (!route) return res.status(404).json({ success: false, message: 'Route not found' });
    res.json({ success: true, data: route });
  } catch (err) {
    handleRouteError(res, err, 'GET /api/admin/routes/:id error');
  }
});

/** POST /api/admin/routes — create a new route */
router.post('/routes', createRouteValidation, handleValidationErrors, async (req, res) => {
  try {
    const { name, stops, totalDistanceKm, estimatedDurationMin } = req.body;
    const route = await Route.create({
      name,
      stops: Array.isArray(stops) ? stops : [],
      totalDistanceKm: totalDistanceKm !== undefined && totalDistanceKm !== null ? Number(totalDistanceKm) : 0,
      estimatedDurationMin:
        estimatedDurationMin !== undefined && estimatedDurationMin !== null
          ? Number(estimatedDurationMin)
          : 0,
    });
    res.status(201).json({ success: true, data: route });
  } catch (err) {
    handleRouteError(res, err, 'POST /api/admin/routes error');
  }
});

/** PUT /api/admin/routes/:id — update a route */
router.put('/routes/:id', validateObjectId('id'), async (req, res) => {
  try {
    const { name, stops, totalDistanceKm, estimatedDurationMin } = req.body;
    const update = {};
    if (name) update.name = name.trim();
    if (Array.isArray(stops)) update.stops = stops;
    if (totalDistanceKm !== undefined) update.totalDistanceKm = Number(totalDistanceKm);
    if (estimatedDurationMin !== undefined) update.estimatedDurationMin = Number(estimatedDurationMin);

    const route = await Route.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true }).populate({
      path: 'stops',
      options: { sort: { sequence: 1 } },
    });
    if (!route) return res.status(404).json({ success: false, message: 'Route not found' });
    res.json({ success: true, data: route });
  } catch (err) {
    handleRouteError(res, err, 'PUT /api/admin/routes/:id error');
  }
});

/** DELETE /api/admin/routes/:id — delete a route */
router.delete('/routes/:id', validateObjectId('id'), async (req, res) => {
  try {
    const route = await Route.findByIdAndDelete(req.params.id);
    if (!route) return res.status(404).json({ success: false, message: 'Route not found' });

    // Unassign route from buses
    await Bus.updateMany({ routeId: req.params.id }, { $set: { routeId: null } });

    res.json({ success: true, message: 'Route deleted successfully' });
  } catch (err) {
    handleRouteError(res, err, 'DELETE /api/admin/routes/:id error');
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// STOPS
// ═══════════════════════════════════════════════════════════════════════════════

/** GET /api/admin/stops — list all stops */
router.get('/stops', async (req, res) => {
  try {
    const stops = await Stop.find().sort({ sequence: 1 });
    res.json({ success: true, data: stops });
  } catch (err) {
    handleRouteError(res, err, 'GET /api/admin/stops error');
  }
});

/** GET /api/admin/stops/:id — get a single stop */
router.get('/stops/:id', validateObjectId('id'), async (req, res) => {
  try {
    const stop = await Stop.findById(req.params.id);
    if (!stop) return res.status(404).json({ success: false, message: 'Stop not found' });
    res.json({ success: true, data: stop });
  } catch (err) {
    handleRouteError(res, err, 'GET /api/admin/stops/:id error');
  }
});

/** POST /api/admin/stops — create a new stop */
router.post('/stops', createStopValidation, handleValidationErrors, async (req, res) => {
  try {
    const { name, lat, lng, sequence, estimatedArrivalTime } = req.body;
    const stop = await Stop.create({
      name,
      lat: Number(lat),
      lng: Number(lng),
      sequence: Number(sequence),
      estimatedArrivalTime: estimatedArrivalTime || null,
    });
    res.status(201).json({ success: true, data: stop });
  } catch (err) {
    handleRouteError(res, err, 'POST /api/admin/stops error');
  }
});

/** PUT /api/admin/stops/:id — update a stop */
router.put('/stops/:id', validateObjectId('id'), async (req, res) => {
  try {
    const { name, lat, lng, sequence, estimatedArrivalTime } = req.body;
    const update = {};
    if (name) update.name = name.trim();
    if (lat !== undefined) update.lat = Number(lat);
    if (lng !== undefined) update.lng = Number(lng);
    if (sequence !== undefined) update.sequence = Number(sequence);
    if (estimatedArrivalTime !== undefined) update.estimatedArrivalTime = estimatedArrivalTime;

    const stop = await Stop.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
    if (!stop) return res.status(404).json({ success: false, message: 'Stop not found' });
    res.json({ success: true, data: stop });
  } catch (err) {
    handleRouteError(res, err, 'PUT /api/admin/stops/:id error');
  }
});

/** DELETE /api/admin/stops/:id — delete a stop */
router.delete('/stops/:id', validateObjectId('id'), async (req, res) => {
  try {
    const stop = await Stop.findByIdAndDelete(req.params.id);
    if (!stop) return res.status(404).json({ success: false, message: 'Stop not found' });

    // Remove stop from routes
    await Route.updateMany({ stops: req.params.id }, { $pull: { stops: req.params.id } });
    // Remove stop from students
    await Student.updateMany({ stopId: req.params.id }, { $set: { stopId: null } });

    res.json({ success: true, message: 'Stop deleted successfully' });
  } catch (err) {
    handleRouteError(res, err, 'DELETE /api/admin/stops/:id error');
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// STUDENTS
// ═══════════════════════════════════════════════════════════════════════════════

/** GET /api/admin/students — list all students */
router.get('/students', async (req, res) => {
  try {
    const students = await Student.find()
      .populate('parentId', 'name email phone')
      .populate('stopId', 'name lat lng sequence estimatedArrivalTime')
      .populate('busId', 'busNumber plateNumber');
    res.json({ success: true, data: students });
  } catch (err) {
    handleRouteError(res, err, 'GET /api/admin/students error');
  }
});

/** GET /api/admin/students/:id — get a single student */
router.get('/students/:id', validateObjectId('id'), async (req, res) => {
  try {
    const student = await Student.findById(req.params.id)
      .populate('parentId', 'name email phone')
      .populate('stopId', 'name lat lng sequence estimatedArrivalTime')
      .populate('busId', 'busNumber plateNumber');
    if (!student) return res.status(404).json({ success: false, message: 'Student not found' });
    res.json({ success: true, data: student });
  } catch (err) {
    handleRouteError(res, err, 'GET /api/admin/students/:id error');
  }
});

/**
 * POST /api/admin/students — create a student and auto-generate a QR code.
 * The QR code encodes the student's MongoDB _id as a data URL (PNG base64).
 */
router.post('/students', createStudentValidation, handleValidationErrors, async (req, res) => {
  try {
    const { name, rollNumber, grade, parentId, stopId, busId } = req.body;

    // Create the student document first to get the _id
    const student = await Student.create({
      name,
      rollNumber,
      grade: grade || null,
      parentId,
      stopId,
      busId,
    });

    // Generate QR code encoding the student ID, stored as a data URL
    const qrDataUrl = await QRCode.toDataURL(student._id.toString(), {
      errorCorrectionLevel: 'H',
      width: 300,
      margin: 2,
    });

    // Save the QR code back to the student document
    student.qrCode = qrDataUrl;
    await student.save();

    res.status(201).json({ success: true, data: student });
  } catch (err) {
    handleRouteError(res, err, 'POST /api/admin/students error');
  }
});

/** GET /api/admin/students/:id/qr — return only the QR code data URL for a student */
router.get('/students/:id/qr', validateObjectId('id'), async (req, res) => {
  try {
    const student = await Student.findById(req.params.id).select('name rollNumber qrCode');
    if (!student) return res.status(404).json({ success: false, message: 'Student not found' });
    if (!student.qrCode) {
      return res.status(404).json({ success: false, message: 'QR code not generated yet' });
    }
    res.json({ success: true, data: { qrCode: student.qrCode, name: student.name, rollNumber: student.rollNumber } });
  } catch (err) {
    handleRouteError(res, err, 'GET /api/admin/students/:id/qr error');
  }
});

/** PUT /api/admin/students/:id — update a student */
router.put('/students/:id', validateObjectId('id'), async (req, res) => {
  try {
    const { name, rollNumber, grade, parentId, stopId, busId } = req.body;
    const update = {};
    if (name) update.name = name.trim();
    if (rollNumber) update.rollNumber = rollNumber.trim();
    if (grade !== undefined) update.grade = grade ? String(grade).trim() : null;
    if (parentId) update.parentId = parentId;
    if (stopId) update.stopId = stopId;
    if (busId) update.busId = busId;

    const student = await Student.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true })
      .populate('parentId', 'name email phone')
      .populate('stopId', 'name lat lng')
      .populate('busId', 'busNumber plateNumber');
    if (!student) return res.status(404).json({ success: false, message: 'Student not found' });
    res.json({ success: true, data: student });
  } catch (err) {
    handleRouteError(res, err, 'PUT /api/admin/students/:id error');
  }
});

/** DELETE /api/admin/students/:id — delete a student */
router.delete('/students/:id', validateObjectId('id'), async (req, res) => {
  try {
    const student = await Student.findByIdAndDelete(req.params.id);
    if (!student) return res.status(404).json({ success: false, message: 'Student not found' });
    res.json({ success: true, message: 'Student deleted successfully' });
  } catch (err) {
    handleRouteError(res, err, 'DELETE /api/admin/students/:id error');
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// PARENTS
// ═══════════════════════════════════════════════════════════════════════════════

/** GET /api/admin/parents — list all parent accounts */
router.get('/parents', async (req, res) => {
  try {
    const parents = await User.find({ role: 'parent' }).select('-password');
    res.json({ success: true, data: parents });
  } catch (err) {
    handleRouteError(res, err, 'GET /api/admin/parents error');
  }
});

/** GET /api/admin/parents/:id — get a single parent account */
router.get('/parents/:id', validateObjectId('id'), async (req, res) => {
  try {
    const parent = await User.findOne({ _id: req.params.id, role: 'parent' }).select('-password');
    if (!parent) return res.status(404).json({ success: false, message: 'Parent not found' });
    res.json({ success: true, data: parent });
  } catch (err) {
    handleRouteError(res, err, 'GET /api/admin/parents/:id error');
  }
});

/** POST /api/admin/parents — create a new parent account */
router.post('/parents', createUserValidation, handleValidationErrors, async (req, res) => {
  try {
    const { name, email, password, phone, isActive } = req.body;
    const parentData = {
      name,
      email,
      password,
      phone: phone || null,
      role: 'parent',
    };
    if (isActive !== undefined) {
      parentData.isActive = Boolean(isActive);
    }

    const parent = await User.create(parentData);
    const result = parent.toObject();
    delete result.password;
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    handleRouteError(res, err, 'POST /api/admin/parents error');
  }
});

/** PUT /api/admin/parents/:id — update a parent account */
router.put('/parents/:id', validateObjectId('id'), async (req, res) => {
  try {
    const { name, email, phone, isActive, password } = req.body;
    const parent = await User.findOne({ _id: req.params.id, role: 'parent' }).select('+password');
    if (!parent) return res.status(404).json({ success: false, message: 'Parent not found' });

    if (name) parent.name = name.trim();
    if (email) parent.email = email.trim().toLowerCase();
    if (phone !== undefined) parent.phone = phone ? String(phone).trim() : null;
    if (isActive !== undefined) parent.isActive = Boolean(isActive);
    if (password && password.length >= 6) parent.password = password;

    await parent.save();
    const result = parent.toObject();
    delete result.password;
    res.json({ success: true, data: result });
  } catch (err) {
    handleRouteError(res, err, 'PUT /api/admin/parents/:id error');
  }
});

/** DELETE /api/admin/parents/:id — delete a parent account */
router.delete('/parents/:id', validateObjectId('id'), async (req, res) => {
  try {
    const parent = await User.findOneAndDelete({ _id: req.params.id, role: 'parent' });
    if (!parent) return res.status(404).json({ success: false, message: 'Parent not found' });

    // Unassign parent from students
    await Student.updateMany({ parentId: req.params.id }, { $set: { parentId: null } });

    res.json({ success: true, message: 'Parent deleted successfully' });
  } catch (err) {
    handleRouteError(res, err, 'DELETE /api/admin/parents/:id error');
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// ALERTS
// ═══════════════════════════════════════════════════════════════════════════════

/** GET /api/admin/alerts — list recent alerts sorted by newest first (default limit 100, max 150) */
router.get('/alerts', async (req, res) => {
  try {
    const rawLimit = Number(req.query.limit);
    const limit =
      Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), 150) : 100;

    const alerts = await Alert.find()
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('busId', 'busNumber plateNumber')
      .populate('targetUsers', 'name email role')
      .populate('tripId', 'startTime status');
    res.json({ success: true, data: alerts });
  } catch (err) {
    handleRouteError(res, err, 'GET /api/admin/alerts error');
  }
});

/** PATCH /api/admin/alerts/:id/resolve — mark an alert as resolved */
router.patch('/alerts/:id/resolve', validateObjectId('id'), async (req, res) => {
  try {
    const alert = await Alert.findByIdAndUpdate(
      req.params.id,
      { isResolved: true, resolvedAt: new Date() },
      { new: true }
    )
      .populate('busId', 'busNumber plateNumber')
      .populate('targetUsers', 'name email role')
      .populate('tripId', 'startTime status');

    if (!alert) {
      return res.status(404).json({ success: false, message: 'Alert not found' });
    }

    const io = req.app.get('io');
    if (io) {
      io.to('admin').emit('alert:resolved', {
        alertId: alert._id.toString(),
        alert,
      });
    }

    res.json({ success: true, data: alert });
  } catch (err) {
    handleRouteError(res, err, 'PATCH /api/admin/alerts/:id/resolve error');
  }
});

/** POST /api/admin/alerts/broadcast — send an operational announcement/alert to all users or target roles */
router.post('/alerts/broadcast', async (req, res) => {
  try {
    const { message, severity = 'medium', targetRole, targetAudience = 'all', busId } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ success: false, message: 'Alert message is required' });
    }

    const audience = targetAudience || targetRole || 'all';
    let bus = null;
    if (busId && mongoose.Types.ObjectId.isValid(busId)) {
      bus = await Bus.findById(busId);
    }
    if (!bus) {
      bus = await Bus.findOne();
    }
    if (!bus) {
      return res.status(400).json({ success: false, message: 'No bus available to attach broadcast alert' });
    }

    let targetUserFilter = {};
    if (audience === 'bus') {
      const students = await Student.find({ busId: bus._id }).select('parentId');
      const parentIds = students.map((s) => s.parentId).filter(Boolean);
      targetUserFilter = { _id: { $in: parentIds } };
    } else if (audience === 'parents') {
      targetUserFilter = { role: 'parent' };
    } else if (audience === 'drivers') {
      targetUserFilter = { role: 'driver' };
    }

    const targetUsers = await User.find(targetUserFilter).select('_id');
    const targetUserIds = targetUsers.map((u) => u._id);

    const alert = await Alert.create({
      type: 'sos',
      severity,
      busId: bus._id,
      message: `[Broadcast] ${message.trim()}`,
      targetUsers: targetUserIds,
      isResolved: false,
    });

    const populatedAlert = await Alert.findById(alert._id)
      .populate('busId', 'busNumber plateNumber')
      .populate('targetUsers', 'name email role');

    const io = req.app.get('io');
    if (io) {
      io.to('admin').emit('alert:new', populatedAlert);
      for (const uid of targetUserIds) {
        io.to(`user:${uid}`).emit('alert:new', populatedAlert);
      }
    }

    res.status(201).json({
      success: true,
      data: populatedAlert,
      alert: populatedAlert,
      message: 'Broadcast alert sent successfully',
    });
  } catch (err) {
    handleRouteError(res, err, 'POST /api/admin/alerts/broadcast error');
  }
});

/** DELETE /api/admin/alerts/:id — delete an alert */
router.delete('/alerts/:id', validateObjectId('id'), async (req, res) => {
  try {
    const alert = await Alert.findByIdAndDelete(req.params.id);
    if (!alert) return res.status(404).json({ success: false, message: 'Alert not found' });
    res.json({ success: true, message: 'Alert deleted successfully' });
  } catch (err) {
    handleRouteError(res, err, 'DELETE /api/admin/alerts/:id error');
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// SAFETY CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════════

/** GET /api/admin/config — get current safety thresholds */
router.get('/config', (_req, res) => {
  res.json({
    success: true,
    data: {
      overspeedLimitKmh: getOverspeedLimit(),
      geofenceRadiusM: GEOFENCE_RADIUS_M,
      deviationRadiusM: DEVIATION_RADIUS_M,
    },
  });
});

/** PUT /api/admin/config — update runtime safety thresholds (e.g. overspeedLimitKmh) */
router.put('/config', (req, res) => {
  try {
    const parsed = Number(req.body?.overspeedLimitKmh);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 200) {
      return res.status(400).json({
        success: false,
        message: 'overspeedLimitKmh must be a number between 1 and 200',
      });
    }
    const updatedLimit = setOverspeedLimit(parsed);

    res.json({
      success: true,
      data: {
        overspeedLimitKmh: updatedLimit,
        geofenceRadiusM: GEOFENCE_RADIUS_M,
        deviationRadiusM: DEVIATION_RADIUS_M,
      },
    });
  } catch (err) {
    handleRouteError(res, err, 'PUT /api/admin/config error');
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// TRIP REPLAY & ANALYTICS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * GET /api/admin/trips — list recent trips for replay selection.
 * Optional query filters: ?status=completed|active|aborted and ?busId=<id>
 */
router.get('/trips', async (req, res) => {
  try {
    const filter = {};

    if (req.query.status && ['active', 'completed', 'aborted'].includes(req.query.status)) {
      filter.status = req.query.status;
    }

    if (req.query.busId) {
      if (!mongoose.Types.ObjectId.isValid(req.query.busId)) {
        return res.status(400).json({ success: false, message: 'Invalid busId' });
      }
      filter.busId = req.query.busId;
    }

    const trips = await Trip.find(filter)
      .sort({ startTime: -1 })
      .limit(50)
      .populate('busId', 'busNumber plateNumber')
      .populate('driverId', 'name email')
      .populate('routeId', 'name estimatedDurationMin totalDistanceKm')
      .lean();

    // Strip heavy GPS breadcrumb arrays from the list response while keeping pointCount
    const formattedTrips = trips.map(({ locationHistory, ...rest }) => ({
      ...rest,
      pointCount: Array.isArray(locationHistory) ? locationHistory.length : 0,
    }));

    res.json({ success: true, data: formattedTrips, trips: formattedTrips });
  } catch (err) {
    handleRouteError(res, err, 'GET /api/admin/trips error');
  }
});

/**
 * GET /api/admin/trips/:id — full trip details, ordered route stops, GPS locationHistory,
 * boarding/missed-child records, and chronological trip alerts for replay.
 */
router.get('/trips/:id', validateObjectId('id'), async (req, res) => {
  try {
    const trip = await Trip.findById(req.params.id)
      .populate('busId', 'busNumber plateNumber')
      .populate('driverId', 'name phone')
      .populate({
        path: 'routeId',
        select: 'name stops totalDistanceKm estimatedDurationMin',
        populate: {
          path: 'stops',
          options: { sort: { sequence: 1 } },
        },
      })
      .populate('studentsBoarded', 'name rollNumber')
      .populate('studentsNotDeboarded', 'name rollNumber');

    if (!trip) {
      return res.status(404).json({ success: false, message: 'Trip not found' });
    }

    const alerts = await Alert.find({ tripId: trip._id }).sort({ createdAt: 1 });

    res.json({ success: true, trip, alerts, data: { trip, alerts } });
  } catch (err) {
    handleRouteError(res, err, 'GET /api/admin/trips/:id error');
  }
});

/** DELETE /api/admin/trips/:id — delete a trip record */
router.delete('/trips/:id', validateObjectId('id'), async (req, res) => {
  try {
    const trip = await Trip.findByIdAndDelete(req.params.id);
    if (!trip) return res.status(404).json({ success: false, message: 'Trip not found' });
    await Alert.deleteMany({ tripId: req.params.id });
    res.json({ success: true, message: 'Trip and associated alerts deleted successfully' });
  } catch (err) {
    handleRouteError(res, err, 'DELETE /api/admin/trips/:id error');
  }
});

/**
 * GET /api/admin/attendance — student attendance overview across the fleet.
 */
router.get('/attendance', async (_req, res) => {
  try {
    const students = await Student.find()
      .populate('parentId', 'name phone email')
      .populate('busId', 'busNumber plateNumber')
      .populate('stopId', 'name sequence')
      .sort({ name: 1 });

    const totalStudents = students.length;
    const boardedCount = students.filter((s) => s.boardingStatus === 'boarded').length;
    const deboardedCount = students.filter((s) => s.boardingStatus === 'deboarded').length;
    const waitingCount = students.filter((s) => s.boardingStatus === 'waiting').length;

    res.json({
      success: true,
      data: {
        summary: {
          total: totalStudents,
          boarded: boardedCount,
          deboarded: deboardedCount,
          waiting: waitingCount,
        },
        students,
      },
    });
  } catch (err) {
    handleRouteError(res, err, 'GET /api/admin/attendance error');
  }
});

const ANALYTICS_ALERT_TYPES = [
  'overspeed',
  'deviation',
  'geofence',
  'sos',
  'missed_child',
  'boarding',
];

/**
 * GET /api/admin/analytics — aggregate summary KPIs and chart datasets
 * for routes, drivers, daily trips, and alert types (bounded to recent 1000 records).
 */
router.get('/analytics', async (_req, res) => {
  try {
    const [trips, routes, drivers, alerts] = await Promise.all([
      Trip.find()
        .sort({ startTime: -1 })
        .limit(1000)
        .select('busId driverId routeId startTime endTime status studentsNotDeboarded')
        .lean(),
      Route.find().limit(500).select('name estimatedDurationMin').lean(),
      User.find({ role: 'driver' }).limit(500).select('name email').lean(),
      Alert.find()
        .sort({ createdAt: -1 })
        .limit(1000)
        .select('type isResolved tripId busId createdAt')
        .populate('tripId', 'driverId')
        .populate('busId', 'driverId')
        .lean(),
    ]);

    // 1. Average delay per route & on-time rate
    const routeById = new Map(routes.map((r) => [r._id.toString(), r]));
    const routeAcc = new Map(
      routes.map((r) => [
        r._id.toString(),
        {
          routeId: r._id.toString(),
          routeName: r.name,
          estimatedDurationMin: r.estimatedDurationMin || 30,
          totalDelayMin: 0,
          totalDurationMin: 0,
          tripCount: 0,
        },
      ])
    );

    let completedTrips = 0;
    let activeTrips = 0;
    let measuredCompletedTrips = 0;
    let onTimeCompletedTrips = 0;
    const tripsByDateMap = new Map();

    for (const trip of trips) {
      if (trip.status === 'completed') completedTrips += 1;
      if (trip.status === 'active') activeTrips += 1;

      if (trip.startTime) {
        const dateKey = new Date(trip.startTime).toISOString().slice(0, 10);
        if (!tripsByDateMap.has(dateKey)) {
          tripsByDateMap.set(dateKey, {
            date: dateKey,
            trips: 0,
            completed: 0,
            missedChildTrips: 0,
          });
        }
        const dayEntry = tripsByDateMap.get(dateKey);
        dayEntry.trips += 1;
        if (trip.status === 'completed') dayEntry.completed += 1;
        if (Array.isArray(trip.studentsNotDeboarded) && trip.studentsNotDeboarded.length > 0) {
          dayEntry.missedChildTrips += 1;
        }
      }

      if (trip.status === 'completed' && trip.startTime && trip.endTime && trip.routeId) {
        const rId = trip.routeId.toString();
        const route = routeById.get(rId);
        const estMin = route?.estimatedDurationMin || 30;
        const actualMin = Math.max(
          0,
          (new Date(trip.endTime).getTime() - new Date(trip.startTime).getTime()) / 60000
        );
        const delayMin = Math.max(0, Math.round(actualMin - estMin));

        measuredCompletedTrips += 1;
        if (delayMin <= 5) {
          onTimeCompletedTrips += 1;
        }

        if (routeAcc.has(rId)) {
          const entry = routeAcc.get(rId);
          entry.totalDurationMin += actualMin;
          entry.totalDelayMin += delayMin;
          entry.tripCount += 1;
        }
      }
    }

    const avgDelayPerRoute = Array.from(routeAcc.values()).map((r) => ({
      routeId: r.routeId,
      routeName: r.routeName,
      avgDelayMinutes: r.tripCount > 0 ? Math.round(r.totalDelayMin / r.tripCount) : 0,
      avgDurationMinutes: r.tripCount > 0 ? Math.round(r.totalDurationMin / r.tripCount) : 0,
      estimatedDurationMin: r.estimatedDurationMin,
      tripCount: r.tripCount,
    }));

    // 2. Overspeed incidents per driver & alerts by type
    const driverAcc = new Map(
      drivers.map((d) => [
        d._id.toString(),
        {
          driverId: d._id.toString(),
          driverName: d.name,
          incidents: 0,
        },
      ])
    );

    const typeCounts = Object.fromEntries(ANALYTICS_ALERT_TYPES.map((t) => [t, 0]));
    let unresolvedAlerts = 0;

    for (const alert of alerts) {
      if (!alert.isResolved) unresolvedAlerts += 1;
      if (alert.type) {
        typeCounts[alert.type] = (typeCounts[alert.type] || 0) + 1;
      }

      if (alert.type === 'overspeed') {
        const driverId =
          alert.tripId?.driverId?.toString() || alert.busId?.driverId?.toString() || null;
        if (driverId && driverAcc.has(driverId)) {
          driverAcc.get(driverId).incidents += 1;
        }
      }
    }

    const overspeedPerDriver = Array.from(driverAcc.values());
    const tripsPerDay = Array.from(tripsByDateMap.values()).sort((a, b) =>
      a.date.localeCompare(b.date)
    );
    const alertsByType = ANALYTICS_ALERT_TYPES.map((type) => ({
      type,
      count: typeCounts[type] || 0,
    }));

    const summary = {
      totalTrips: trips.length,
      completedTrips,
      activeTrips,
      totalAlerts: alerts.length,
      unresolvedAlerts,
      overspeedCount: typeCounts.overspeed || 0,
      deviationCount: typeCounts.deviation || 0,
      sosCount: typeCounts.sos || 0,
      missedChildCount: typeCounts.missed_child || 0,
      onTimeRatePercent:
        measuredCompletedTrips > 0
          ? Math.round((onTimeCompletedTrips / measuredCompletedTrips) * 100)
          : 0,
    };

    res.json({
      success: true,
      data: {
        summary,
        avgDelayPerRoute,
        overspeedPerDriver,
        tripsPerDay,
        alertsByType,
      },
    });
  } catch (err) {
    handleRouteError(res, err, 'GET /api/admin/analytics error');
  }
});

/**
 * GET /api/admin/reports/summary — aggregated fleet and safety report metrics
 */
router.get('/reports/summary', async (_req, res) => {
  try {
    const [busesCount, studentsCount, driversCount, parentsCount, tripsCount, alertsCount] = await Promise.all([
      Bus.countDocuments(),
      Student.countDocuments(),
      User.countDocuments({ role: 'driver' }),
      User.countDocuments({ role: 'parent' }),
      Trip.countDocuments(),
      Alert.countDocuments(),
    ]);

    const activeBusesCount = await Bus.countDocuments({ tripStatus: 'on_trip' });
    const unresolvedAlertsCount = await Alert.countDocuments({ isResolved: false });

    res.json({
      success: true,
      data: {
        timestamp: new Date().toISOString(),
        totalStudents: studentsCount,
        totalBuses: busesCount,
        totalDrivers: driversCount,
        totalParents: parentsCount,
        fleet: {
          totalBuses: busesCount,
          activeBuses: activeBusesCount,
          idleBuses: busesCount - activeBusesCount,
          driversCount,
        },
        enrollment: {
          studentsCount,
          parentsCount,
        },
        operations: {
          totalTrips: tripsCount,
          totalAlerts: alertsCount,
          unresolvedAlerts: unresolvedAlertsCount,
        },
      },
    });
  } catch (err) {
    handleRouteError(res, err, 'GET /api/admin/reports/summary error');
  }
});

module.exports = router;

