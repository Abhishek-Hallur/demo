import { Router } from 'express';
import * as incidentController from '../controllers/incident.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRoles } from '../middleware/rbac.js';
import { uploadImage } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../validators/common.validator.js';
import {
  createIncidentSchema,
  incidentListQuerySchema,
  notificationListQuerySchema,
  updateIncidentStatusSchema
} from '../validators/incident.validator.js';

export const incidentRouter = Router();
incidentRouter.use(requireAuth);
incidentRouter.get('/', validate({ query: incidentListQuerySchema }), incidentController.listIncidents);
incidentRouter.post(
  '/',
  uploadImage.single('attachment'),
  validate({ body: createIncidentSchema }),
  incidentController.createIncident
);
incidentRouter.patch(
  '/:id/status',
  requireRoles('manager', 'admin'),
  validate({ params: idParamSchema, body: updateIncidentStatusSchema }),
  incidentController.updateIncidentStatus
);

export const notificationRouter = Router();
notificationRouter.use(requireAuth);
notificationRouter.get('/', validate({ query: notificationListQuerySchema }), incidentController.listNotifications);
notificationRouter.patch('/:id/read', validate({ params: idParamSchema }), incidentController.markRead);
notificationRouter.post('/read-all', incidentController.markAllRead);
