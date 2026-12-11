import { Bus } from '../models/Bus.js';
import { Route } from '../models/Route.js';
import { Student } from '../models/Student.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

async function validateBusAssignments({ driverId, assignedRouteId }) {
  if (driverId) {
    const driver = await User.findById(driverId).select('_id role isActive').lean();
    if (!driver || driver.role !== 'driver') {
      throw new ApiError(400, 'INVALID_DRIVER', 'Assigned user must have the driver role', {
        driverId: ['Select a valid driver account']
      });
    }
  }
  if (assignedRouteId) {
    const route = await Route.findById(assignedRouteId).select('_id').lean();
    if (!route) {
      throw new ApiError(400, 'INVALID_ROUTE', 'Assigned route does not exist', {
        assignedRouteId: ['Select a valid route']
      });
    }
  }
}

export async function listBuses(user, query) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};

  if (['parent', 'student'].includes(user.role)) {
    const students = await Student.find({ $or: [{ parentId: user._id }, { linkedAccountIds: user._id }], isActive: true })
      .select('routeId')
      .lean();
    const routeIds = students.map((s) => s.routeId).filter(Boolean);
    filter.assignedRouteId = { $in: routeIds };
  }

  if (query.status) {
    filter.status = query.status;
  }

  if (query.search) {
    const regex = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ busNumber: regex }, { plateNumber: regex }];
  }

  const sortMap = {
    busNumber: { busNumber: 1 },
    '-busNumber': { busNumber: -1 },
    capacity: { capacity: 1 },
    '-capacity': { capacity: -1 },
    createdAt: { createdAt: 1 },
    '-createdAt': { createdAt: -1 }
  };
  const sort = sortMap[query.sort] || { busNumber: 1 };

  const [items, total] = await Promise.all([
    Bus.find(filter)
      .populate('driverId', 'name email phone driverMeta')
      .populate('assignedRouteId', 'name code direction estimatedDurationMinutes')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Bus.countDocuments(filter)
  ]);

  return {
    items,
    meta: buildPaginationMeta({ page, limit, total })
  };
}

export async function getBusById(id) {
  const bus = await Bus.findById(id)
    .populate('driverId', 'name email phone driverMeta')
    .populate('assignedRouteId', 'name code direction stops estimatedDurationMinutes')
    .lean();

  if (!bus) {
    throw new ApiError(404, 'NOT_FOUND', 'Bus not found');
  }
  return bus;
}

export async function createBus(data, file) {
  await validateBusAssignments(data);

  const payload = {
    ...data,
    ...(file ? { photoUrl: `/uploads/${file.filename}` } : {})
  };

  if (data.assignedRouteId) {
    const route = await Route.findById(data.assignedRouteId).select('stops').lean();
    if (route?.stops?.length) {
      const firstStop = [...route.stops].sort((a, b) => a.order - b.order)[0];
      payload.currentLocation = {
        lat: firstStop.lat,
        lng: firstStop.lng,
        speedKmh: 0,
        heading: 0,
        updatedAt: new Date()
      };
    }
  }

  const created = await Bus.create(payload);
  return getBusById(created._id);
}

export async function updateBus(id, data, file) {
  await validateBusAssignments(data);

  const updates = {
    ...data,
    ...(file ? { photoUrl: `/uploads/${file.filename}` } : {})
  };

  const updated = await Bus.findByIdAndUpdate(
    id,
    { $set: updates },
    { new: true, runValidators: true }
  )
    .populate('driverId', 'name email phone driverMeta')
    .populate('assignedRouteId', 'name code direction estimatedDurationMinutes')
    .lean();

  if (!updated) {
    throw new ApiError(404, 'NOT_FOUND', 'Bus not found');
  }
  return updated;
}

export async function deleteBus(id) {
  const deleted = await Bus.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw new ApiError(404, 'NOT_FOUND', 'Bus not found');
  }
  return { deleted: true };
}
