import { Router } from 'express';
import * as studentController from '../controllers/student.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRoles } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../validators/common.validator.js';
import {
  createStudentSchema,
  studentListQuerySchema,
  updateParentChildSchema,
  updateStudentSchema
} from '../validators/student.validator.js';

export const studentRouter = Router();
studentRouter.use(requireAuth, requireRoles('manager', 'admin'));
studentRouter.get('/', validate({ query: studentListQuerySchema }), studentController.list);
studentRouter.post('/', validate({ body: createStudentSchema }), studentController.create);
studentRouter.patch('/:id', validate({ params: idParamSchema, body: updateStudentSchema }), studentController.update);
studentRouter.delete('/:id', requireRoles('admin'), validate({ params: idParamSchema }), studentController.remove);

export const parentRouter = Router();
parentRouter.use(requireAuth, requireRoles('parent', 'student'));
parentRouter.get('/overview', studentController.parentOverview);
parentRouter.patch(
  '/children/:id',
  requireRoles('parent'),
  validate({ params: idParamSchema, body: updateParentChildSchema }),
  studentController.updateParentChild
);
