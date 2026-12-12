import { Route } from '../models/Route.js';
import { Bus } from '../models/Bus.js';
import { Student } from '../models/Student.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

function normalizeStops(stops) {
  if (!Array.isArray(stops)) return stops;
  return [...stops]
    .sort((a, b) => a.order - b.order)
    .map((stop, idx) => ({
      ...stop,
      order: idx + 1
    }));
}

export async function listRoutes(user, query) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};

  if (['parent', 'student'].includes(user.role)) {
    const students = await Student.find({ $or: [{ parentId: user._id }, { linkedAccountIds: user._id }], isActive: true })
      .select('routeId')
      .lean();
    const routeIds = students.map((s) => s.routeId).filter(Boolean);
    filter._id = { $in: routeIds };
  }
  if (user.role === 'driver') {
    const buses = await Bus.find({ driverId: user._id }).select('assignedRouteId').lean();
    filter._id = { $in: buses.map((bus) => bus.assignedRouteId).filter(Boolean) };
  }

  if (query.direction) filter.direction = query.direction;
  if (typeof query.isActive === 'boolean') filter.isActive = query.isActive;
  if (query.search) {
    const regex = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { code: regex }, { 'stops.name': regex }];
  }

  const [items, total] = await Promise.all([
    Route.find(filter).sort({ code: 1 }).skip(skip).limit(limit).lean(),
    Route.countDocuments(filter)
  ]);

  return {
    items,
    meta: buildPaginationMeta({ page, limit, total })
  };
}

export async function getRouteById(user, id) {
  const route = await Route.findById(id).lean();
  if (!route) {
    throw new ApiError(404, 'NOT_FOUND', 'Route not found');
  }

  if (['parent', 'student'].includes(user.role)) {
    const assigned = await Student.exists({
      $or: [{ parentId: user._id }, { linkedAccountIds: user._id }],
      routeId: id,
      isActive: true
    });
    if (!assigned) {
      throw new ApiError(403, 'FORBIDDEN', 'You can only view routes assigned to your child');
    }
  }
  if (user.role === 'driver') {
    const assigned = await Bus.exists({ driverId: user._id, assignedRouteId: id });
    if (!assigned) throw new ApiError(403, 'FORBIDDEN', 'You can only view the route assigned to your bus');
  }

  return route;
}

export async function createRoute(data) {
  const payload = {
    ...data,
    stops: normalizeStops(data.stops)
  };
  return Route.create(payload);
}

export async function updateRoute(id, data) {
  const payload = {
    ...data,
    ...(data.stops ? { stops: normalizeStops(data.stops) } : {})
  };

  const updated = await Route.findByIdAndUpdate(
    id,
    { $set: payload },
    { new: true, runValidators: true }
  ).lean();

  if (!updated) {
    throw new ApiError(404, 'NOT_FOUND', 'Route not found');
  }
  return updated;
}

export async function deleteRoute(id) {
  const deleted = await Route.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw new ApiError(404, 'NOT_FOUND', 'Route not found');
  }
  return { deleted: true };
}
