import { Notification } from '../models/Notification.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

export async function createNotificationsForUsers(recipientIds, payload) {
  const uniqueIds = [...new Set(recipientIds.filter(Boolean).map((id) => String(id)))];
  if (uniqueIds.length === 0) return [];

  const docs = uniqueIds.map((recipientId) => ({
    recipientId,
    type: payload.type,
    title: payload.title,
    message: payload.message,
    relatedTripId: payload.relatedTripId || null,
    relatedBusId: payload.relatedBusId || null,
    relatedIncidentId: payload.relatedIncidentId || null
  }));

  return Notification.insertMany(docs);
}

export async function listUserNotifications(userId, query) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { recipientId: userId };

  if (typeof query.isRead === 'boolean') {
    filter.isRead = query.isRead;
  }
  if (query.type) {
    filter.type = query.type;
  }

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipientId: userId, isRead: false })
  ]);

  return {
    items,
    meta: buildPaginationMeta({ page, limit, total, extra: { unreadCount } })
  };
}

export async function markNotificationRead(userId, notificationId) {
  const updated = await Notification.findOneAndUpdate(
    { _id: notificationId, recipientId: userId },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true }
  ).lean();

  if (!updated) {
    throw new ApiError(404, 'NOT_FOUND', 'Notification not found');
  }
  return updated;
}

export async function markAllNotificationsRead(userId) {
  const result = await Notification.updateMany(
    { recipientId: userId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
  return { modifiedCount: result.modifiedCount || 0 };
}
