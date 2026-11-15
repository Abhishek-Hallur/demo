const express = require('express');
const mongoose = require('mongoose');
const { verifyToken, requireRole } = require('../middleware/auth');
const Student = require('../models/Student');
const Trip = require('../models/Trip');
const Alert = require('../models/Alert');

const router = express.Router();

// All parent routes require a valid token + parent role
router.use(verifyToken, requireRole('parent'));

// ─── GET /api/parent/child ───────────────────────────────────────────────────

/**
 * Get the children (students) linked to this parent account.
 * Populates stop and nested bus info (driver and route with ordered stops).
 */
router.get('/child', async (req, res) => {
  try {
    const students = await Student.find({ parentId: req.user.id })
      .populate('stopId', 'name lat lng sequence estimatedArrivalTime')
      .populate({
        path: 'busId',
        select: 'busNumber plateNumber currentLat currentLng currentSpeed tripStatus lastUpdated driverId routeId',
        populate: [
          {
            path: 'driverId',
            select: 'name phone',
          },
          {
            path: 'routeId',
            select: 'name totalDistanceKm estimatedDurationMin stops',
            populate: {
              path: 'stops',
              options: { sort: { sequence: 1 } },
            },
          },
        ],
      });

    if (!students || students.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No child linked to your account',
      });
    }

    res.json({
      success: true,
      data: students.length === 1 ? students[0] : students,
      children: students,
    });
  } catch (err) {
    console.error('Get child error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

// ─── GET /api/parent/trips ───────────────────────────────────────────────────

/**
 * Get the recent trip history for all buses assigned to the parent's children.
 * Returns the last 15 trips sorted by most recent start time.
 */
router.get('/trips', async (req, res) => {
  try {
    const students = await Student.find({ parentId: req.user.id }).select('busId');
    if (!students || students.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No child linked to your account',
      });
    }

    const busIds = [...new Set(students.map((s) => s.busId).filter(Boolean))];

    const trips = await Trip.find({ busId: { $in: busIds } })
      .select('-locationHistory')
      .sort({ startTime: -1 })
      .limit(15)
      .populate('driverId', 'name phone')
      .populate('routeId', 'name')
      .populate('busId', 'busNumber plateNumber');

    res.json({ success: true, data: trips });
  } catch (err) {
    console.error('Get trips error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

// ─── GET /api/parent/trips/:id ───────────────────────────────────────────────

/**
 * Get a single trip (including route stops and locationHistory) for replay,
 * verifying that the trip's bus belongs to one of this parent's children.
 */
router.get('/trips/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid trip ID' });
    }

    const children = await Student.find({ parentId: req.user.id }).select('busId');
    const allowedBusIds = new Set(
      children.map((c) => c.busId?.toString()).filter(Boolean)
    );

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
      });

    if (!trip) {
      return res.status(404).json({ success: false, message: 'Trip not found' });
    }

    const tripBusId = trip.busId?._id?.toString() || trip.busId?.toString();
    if (!tripBusId || !allowedBusIds.has(tripBusId)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied for this trip',
      });
    }

    res.json({ success: true, trip, data: trip });
  } catch (err) {
    console.error('Get parent trip detail error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

// ─── GET /api/parent/alerts ──────────────────────────────────────────────────

/**
 * Get recent alerts targeted at this parent (capped at 100).
 * Sorted by most recent first.
 */
router.get('/alerts', async (req, res) => {
  try {
    const alerts = await Alert.find({ targetUsers: req.user.id })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('busId', 'busNumber')
      .populate('tripId', 'startTime status');

    res.json({ success: true, data: alerts });
  } catch (err) {
    console.error('Get alerts error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

module.exports = router;

