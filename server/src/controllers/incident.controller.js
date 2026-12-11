import * as incidentService from '../services/incident.service.js';
import * as notificationService from '../services/notification.service.js';
import { sendSuccess } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listIncidents = asyncHandler(async (req, res) => {
  const { items, meta } = await incidentService.listIncidents(req.user, req.query);
  return sendSuccess(res, items, 200, meta);
});

export const createIncident = asyncHandler(async (req, res) => {
  const incident = await incidentService.createIncident(req.user, req.body, req.file);
  return sendSuccess(res, incident, 201);
});

export const updateIncidentStatus = asyncHandler(async (req, res) => {
  const incident = await incidentService.updateIncidentStatus(
    req.user,
    req.params.id,
    req.body
  );
  return sendSuccess(res, incident);
});

export const listNotifications = asyncHandler(async (req, res) => {
  const { items, meta } = await notificationService.listUserNotifications(
    req.user._id,
    req.query
  );
  return sendSuccess(res, items, 200, meta);
});

export const markRead = asyncHandler(async (req, res) => {
  const notification = await notificationService.markNotificationRead(
    req.user._id,
    req.params.id
  );
  return sendSuccess(res, notification);
});

export const markAllRead = asyncHandler(async (req, res) => {
  const result = await notificationService.markAllNotificationsRead(req.user._id);
  return sendSuccess(res, result);
});
