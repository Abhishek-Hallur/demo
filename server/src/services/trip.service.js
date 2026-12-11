import { Bus } from '../models/Bus.js';
import { Route } from '../models/Route.js';
import { Student } from '../models/Student.js';
import { Trip } from '../models/Trip.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { createNotificationsForUsers } from './notification.service.js';

function studentAccountRecipients(students) {
  return students.flatMap((student) => [student.parentId, ...(student.linkedAccountIds || [])]);
}

function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function computeStopEtas(route, trip) {
  const stops = [...(route?.stops || [])].sort((a, b) => a.order - b.order);
  const currentOrder = trip?.currentStopOrder || 0;
  const currentLoc = trip?.currentLocation;
  const speedMps = Math.max((currentLoc?.speedKmh || 28) * (1000 / 3600), 6.5);
  const delayMinutes = trip?.delayMinutes || 0;

  let cumulativeMeters = 0;
  let prevLat = currentLoc?.lat ?? stops[0]?.lat ?? 0;
  let prevLng = currentLoc?.lng ?? stops[0]?.lng ?? 0;

  return stops.map((stop) => {
    let status = 'upcoming';
    let etaMinutes = 0;

    if (trip.status === 'completed' || stop.order <= currentOrder) {
      status = 'passed';
      etaMinutes = 0;
    } else {
      const segmentMeters = haversineMeters(prevLat, prevLng, stop.lat, stop.lng);
      cumulativeMeters += segmentMeters;
      prevLat = stop.lat;
      prevLng = stop.lng;

      etaMinutes = Math.max(1, Math.round(cumulativeMeters / speedMps / 60) + delayMinutes);
      status = stop.order === currentOrder + 1 ? 'approaching' : 'upcoming';
    }

    return {
      stopId: stop._id,
      name: stop.name,
      order: stop.order,
      stopType: stop.stopType,
      etaMinutes,
      status
    };
  });
}

async function assertTripDriverOrManager(user, trip) {
  if (user.role === 'driver' && String(trip.driverId) !== String(user._id)) {
    throw new ApiError(403, 'FORBIDDEN', 'You can only manage trips assigned to you');
  }
}

export async function listTrips(user, query) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};

  if (user.role === 'driver') {
    filter.driverId = user._id;
  } else if (query.driverId) {
    filter.driverId = query.driverId;
  }

  if (query.status) filter.status = query.status;
  if (query.busId) filter.busId = query.busId;

  const sortMap = {
    scheduledStartAt: { scheduledStartAt: 1 },
    '-scheduledStartAt': { scheduledStartAt: -1 },
    startedAt: { startedAt: 1 },
    '-startedAt': { startedAt: -1 }
  };
  const sort = sortMap[query.sort] || { scheduledStartAt: -1 };

  const [items, total] = await Promise.all([
    Trip.find(filter)
      .populate('busId', 'busNumber plateNumber capacity status currentLocation')
      .populate('routeId', 'name code direction estimatedDurationMinutes stops')
      .populate('driverId', 'name email phone')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Trip.countDocuments(filter)
  ]);

  return {
    items,
    meta: buildPaginationMeta({ page, limit, total })
  };
}

export async function createTrip(user, { busId, routeId, driverId, scheduledStartAt }) {
  const [bus, route] = await Promise.all([
    Bus.findById(busId).lean(),
    Route.findById(routeId).lean()
  ]);

  if (!bus) {
    throw new ApiError(404, 'NOT_FOUND', 'Selected bus was not found', {
      busId: ['Bus not found']
    });
  }
  if (!route) {
    throw new ApiError(404, 'NOT_FOUND', 'Selected route was not found', {
      routeId: ['Route not found']
    });
  }

  const assignedDriverId =
    user.role === 'driver' ? user._id : driverId || bus.driverId;

  if (!assignedDriverId) {
    throw new ApiError(400, 'DRIVER_REQUIRED', 'A driver must be assigned to the trip', {
      driverId: ['Select a driver or assign a driver to this bus']
    });
  }

  const studentsOnRoute = await Student.find({ routeId, isActive: true })
    .select('_id pickupStopId dropoffStopId')
    .lean();

  const studentCheckins = studentsOnRoute.map((s) => ({
    studentId: s._id,
    stopId:
      route.direction === 'morning_pickup'
        ? s.pickupStopId || s.dropoffStopId || null
        : s.dropoffStopId || s.pickupStopId || null,
    status: 'pending',
    updatedAt: new Date()
  }));

  const firstStop = [...route.stops].sort((a, b) => a.order - b.order)[0];

  const created = await Trip.create({
    busId,
    routeId,
    driverId: assignedDriverId,
    status: 'scheduled',
    scheduledStartAt: scheduledStartAt || new Date(),
    currentStopOrder: 0,
    currentLocation: firstStop
      ? { lat: firstStop.lat, lng: firstStop.lng, speedKmh: 0, updatedAt: new Date() }
      : undefined,
    studentCheckins
  });

  return getTripById(user, created._id);
}

export async function getTripById(user, tripId) {
  const trip = await Trip.findById(tripId)
    .populate('busId', 'busNumber plateNumber capacity status currentLocation')
    .populate('routeId')
    .populate('driverId', 'name email phone')
    .populate('studentCheckins.studentId', 'fullName studentCode grade parentId linkedAccountIds')
    .lean();

  if (!trip) {
    throw new ApiError(404, 'NOT_FOUND', 'Trip not found');
  }

  if (user.role === 'driver' && String(trip.driverId?._id || trip.driverId) !== String(user._id)) {
    throw new ApiError(403, 'FORBIDDEN', 'You can only view trips assigned to you');
  }

  if (['parent', 'student'].includes(user.role)) {
    const hasChild = await Student.exists({
      $or: [{ parentId: user._id }, { linkedAccountIds: user._id }],
      routeId: trip.routeId?._id || trip.routeId,
      isActive: true
    });
    if (!hasChild) {
      throw new ApiError(403, 'FORBIDDEN', 'You can only view trips for your assigned child');
    }
    trip.studentCheckins = (trip.studentCheckins || []).filter(
      (c) => String(c.studentId?.parentId) === String(user._id) || (c.studentId?.linkedAccountIds || []).some((id) => String(id) === String(user._id))
    );
  }

  const stopEtas = computeStopEtas(trip.routeId, trip);
  return { trip, stopEtas };
}

export async function startTrip(user, tripId) {
  const trip = await Trip.findById(tripId);
  if (!trip) {
    throw new ApiError(404, 'NOT_FOUND', 'Trip not found');
  }
  await assertTripDriverOrManager(user, trip);

  if (trip.status === 'completed' || trip.status === 'cancelled') {
    throw new ApiError(400, 'INVALID_TRANSITION', 'Completed or cancelled trips cannot be started');
  }

  const route = await Route.findById(trip.routeId).lean();
  const sortedStops = [...(route?.stops || [])].sort((a, b) => a.order - b.order);
  const firstStop = sortedStops[0];

  trip.status = 'in_progress';
  trip.startedAt = trip.startedAt || new Date();
  trip.currentStopOrder = Math.max(trip.currentStopOrder || 0, 1);
  if (firstStop) {
    trip.currentLocation = {
      lat: firstStop.lat,
      lng: firstStop.lng,
      speedKmh: 28,
      updatedAt: new Date()
    };
    await Bus.updateOne(
      { _id: trip.busId },
      {
        $set: {
          currentLocation: {
            lat: firstStop.lat,
            lng: firstStop.lng,
            speedKmh: 28,
            heading: 45,
            updatedAt: new Date()
          }
        }
      }
    );
  }

  await trip.save();

  const students = await Student.find({ routeId: trip.routeId, isActive: true })
    .select('parentId linkedAccountIds')
    .lean();
  await createNotificationsForUsers(
    studentAccountRecipients(students),
    {
      type: 'trip_started',
      title: `Route ${route?.code || ''} trip started`,
      message: `Your child's school bus has departed on ${route?.name || 'its route'}.`,
      relatedTripId: trip._id,
      relatedBusId: trip.busId
    }
  );

  return getTripById(user, trip._id);
}

export async function completeTrip(user, tripId) {
  const trip = await Trip.findById(tripId);
  if (!trip) {
    throw new ApiError(404, 'NOT_FOUND', 'Trip not found');
  }
  await assertTripDriverOrManager(user, trip);

  if (trip.status === 'completed') {
    throw new ApiError(400, 'ALREADY_COMPLETED', 'Trip is already completed');
  }

  const route = await Route.findById(trip.routeId).lean();
  const sortedStops = [...(route?.stops || [])].sort((a, b) => a.order - b.order);
  const lastStop = sortedStops[sortedStops.length - 1];

  trip.status = 'completed';
  trip.endedAt = new Date();
  if (sortedStops.length) {
    trip.currentStopOrder = sortedStops[sortedStops.length - 1].order;
  }
  if (lastStop) {
    trip.currentLocation = {
      lat: lastStop.lat,
      lng: lastStop.lng,
      speedKmh: 0,
      updatedAt: new Date()
    };
    await Bus.updateOne(
      { _id: trip.busId },
      {
        $set: {
          currentLocation: {
            lat: lastStop.lat,
            lng: lastStop.lng,
            speedKmh: 0,
            heading: 0,
            updatedAt: new Date()
          }
        }
      }
    );
  }

  await trip.save();
  return getTripById(user, trip._id);
}

export async function simulateTripStep(user, tripId, payload = {}) {
  const trip = await Trip.findById(tripId);
  if (!trip) {
    throw new ApiError(404, 'NOT_FOUND', 'Trip not found');
  }
  await assertTripDriverOrManager(user, trip);

  if (!['in_progress', 'delayed'].includes(trip.status)) {
    throw new ApiError(400, 'TRIP_NOT_ACTIVE', 'Start the trip before updating GPS coordinates');
  }

  const route = await Route.findById(trip.routeId).lean();
  const sortedStops = [...(route?.stops || [])].sort((a, b) => a.order - b.order);

  if (!sortedStops.length) {
    throw new ApiError(400, 'NO_STOPS', 'Route has no stops to simulate');
  }

  let nextLat = payload.lat;
  let nextLng = payload.lng;
  const nextSpeed = payload.speedKmh ?? 32;
  let reachedStop = null;

  if (nextLat === undefined || nextLng === undefined) {
    const targetStop =
      sortedStops.find((s) => s.order > trip.currentStopOrder) ||
      sortedStops[sortedStops.length - 1];

    const curLat = trip.currentLocation?.lat ?? sortedStops[0].lat;
    const curLng = trip.currentLocation?.lng ?? sortedStops[0].lng;

    if (payload.advanceStop) {
      nextLat = targetStop.lat;
      nextLng = targetStop.lng;
      trip.currentStopOrder = targetStop.order;
      reachedStop = targetStop;
    } else {
      const dist = haversineMeters(curLat, curLng, targetStop.lat, targetStop.lng);
      if (dist <= 260) {
        nextLat = targetStop.lat;
        nextLng = targetStop.lng;
        trip.currentStopOrder = targetStop.order;
        reachedStop = targetStop;
      } else {
        const fraction = Math.min(0.45, 250 / dist);
        nextLat = Number((curLat + (targetStop.lat - curLat) * fraction).toFixed(6));
        nextLng = Number((curLng + (targetStop.lng - curLng) * fraction).toFixed(6));
      }
    }
  }

  trip.currentLocation = {
    lat: nextLat,
    lng: nextLng,
    speedKmh: nextSpeed,
    updatedAt: new Date()
  };

  const receivedAt = new Date();
  const busLocation = { lat: nextLat, lng: nextLng, speedKmh: nextSpeed, heading: 90, updatedAt: receivedAt };
  const [, busUpdate] = await Promise.all([
    trip.save(),
    Bus.updateOne(
      { _id: trip.busId, status: { $ne: 'maintenance' } },
      { $set: { currentLocation: busLocation, status: 'active' } }
    )
  ]);
  if (!busUpdate.matchedCount) {
    await Bus.updateOne({ _id: trip.busId }, { $set: { currentLocation: busLocation } });
  }

  if (reachedStop) {
    const approachingStop = sortedStops.find((s) => s.order === reachedStop.order + 1);
    if (approachingStop) {
      const studentsAtNextStop = await Student.find({
        routeId: trip.routeId,
        isActive: true,
        $or: [{ pickupStopId: approachingStop._id }, { dropoffStopId: approachingStop._id }]
      })
        .select('parentId linkedAccountIds')
        .lean();

      await createNotificationsForUsers(
        studentAccountRecipients(studentsAtNextStop),
        {
          type: 'bus_arriving',
          title: `Bus arriving at ${approachingStop.name}`,
          message: `Bus on ${route.name} has passed ${reachedStop.name} and is approaching ${approachingStop.name}.`,
          relatedTripId: trip._id,
          relatedBusId: trip.busId
        }
      );
    }
  }

  return getTripById(user, trip._id);
}

export async function delayTrip(user, tripId, { delayMinutes, delayReason }) {
  const trip = await Trip.findById(tripId);
  if (!trip) {
    throw new ApiError(404, 'NOT_FOUND', 'Trip not found');
  }
  await assertTripDriverOrManager(user, trip);

  if (trip.status === 'completed' || trip.status === 'cancelled') {
    throw new ApiError(400, 'INVALID_TRANSITION', 'Cannot flag delay on a finished trip');
  }

  trip.status = 'delayed';
  trip.delayMinutes = delayMinutes;
  trip.delayReason = delayReason;
  await trip.save();

  const [students, managers, route] = await Promise.all([
    Student.find({ routeId: trip.routeId, isActive: true }).select('parentId linkedAccountIds').lean(),
    User.find({ role: { $in: ['manager', 'admin'] }, isActive: true })
      .select('_id')
      .lean(),
    Route.findById(trip.routeId).select('name code').lean()
  ]);

  await createNotificationsForUsers(
    [...studentAccountRecipients(students), ...managers.map((m) => m._id)],
    {
      type: 'trip_delayed',
      title: `Delay alert: ${route?.name || 'School Bus'} (+${delayMinutes}m)`,
      message: `Trip delayed by ${delayMinutes} minutes. Reason: ${delayReason}`,
      relatedTripId: trip._id,
      relatedBusId: trip.busId
    }
  );

  return getTripById(user, trip._id);
}

export async function updateStudentCheckin(user, tripId, studentId, { status }) {
  const trip = await Trip.findById(tripId);
  if (!trip) {
    throw new ApiError(404, 'NOT_FOUND', 'Trip not found');
  }
  await assertTripDriverOrManager(user, trip);

  const student = await Student.findById(studentId).select('fullName parentId linkedAccountIds').lean();
  if (!student) {
    throw new ApiError(404, 'NOT_FOUND', 'Student not found');
  }

  const idx = trip.studentCheckins.findIndex(
    (c) => String(c.studentId) === String(studentId)
  );

  if (idx >= 0) {
    trip.studentCheckins[idx].status = status;
    trip.studentCheckins[idx].updatedAt = new Date();
    trip.studentCheckins[idx].updatedBy = user._id;
  } else {
    trip.studentCheckins.push({
      studentId,
      status,
      updatedAt: new Date(),
      updatedBy: user._id
    });
  }

  await trip.save();

  if (status === 'picked_up' || status === 'dropped_off') {
    await createNotificationsForUsers(studentAccountRecipients([student]), {
      type: status === 'picked_up' ? 'student_pickup' : 'student_dropoff',
      title: `${student.fullName} ${status === 'picked_up' ? 'boarded bus' : 'dropped off'}`,
      message: `${student.fullName} was marked as ${status.replace('_', ' ')} at ${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}.`,
      relatedTripId: trip._id,
      relatedBusId: trip.busId
    });
  }

  return getTripById(user, trip._id);
}
