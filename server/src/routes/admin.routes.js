import { Router } from 'express';
import { z } from 'zod';
import * as adminController from '../controllers/admin.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRoles } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../validators/common.validator.js';
import { accountApprovalQuerySchema, accountApprovalSchema, createUserSchema, updateSettingsSchema, updateUserSchema, userListQuerySchema } from '../validators/user.validator.js';

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth);
dashboardRouter.get(
  '/summary',
  requireRoles('driver', 'manager', 'admin'),
  adminController.dashboardSummary
);
dashboardRouter.get('/alerts', requireRoles('manager', 'admin'), adminController.operationalAlerts);

export const trackingRouter = Router();
trackingRouter.use(requireAuth);
trackingRouter.get('/live', adminController.liveTracking);

export const geocodingRouter = Router();
geocodingRouter.use(requireAuth, requireRoles('manager', 'admin'));
geocodingRouter.get('/search', validate({ query: z.object({ q: z.string().trim().min(3).max(160) }) }), adminController.searchAddress);

export const userRouter = Router();
userRouter.use(requireAuth);
userRouter.get('/approvals', requireRoles('manager', 'admin'), validate({ query: accountApprovalQuerySchema }), adminController.listAccountApprovals);
userRouter.get('/', requireRoles('manager', 'admin'), validate({ query: userListQuerySchema }), adminController.listUsers);
userRouter.post('/', requireRoles('admin'), validate({ body: createUserSchema }), adminController.createUser);
userRouter.patch('/:id', requireRoles('admin'), validate({ params: idParamSchema, body: updateUserSchema }), adminController.updateUser);
userRouter.patch('/:id/approval', requireRoles('manager', 'admin'), validate({ params: idParamSchema, body: accountApprovalSchema }), adminController.updateAccountApproval);

export const settingsRouter = Router();
settingsRouter.use(requireAuth);
settingsRouter.get('/', requireRoles('manager', 'admin'), adminController.getSettings);
settingsRouter.patch('/', requireRoles('admin'), validate({ body: updateSettingsSchema }), adminController.updateSettings);
