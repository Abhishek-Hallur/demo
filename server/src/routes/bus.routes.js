import { Router } from 'express';
import * as busController from '../controllers/bus.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRoles } from '../middleware/rbac.js';
import { uploadImage } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { busListQuerySchema, createBusSchema, updateBusSchema } from '../validators/bus.validator.js';
import { idParamSchema } from '../validators/common.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate({ query: busListQuerySchema }), busController.list);
router.get(
  '/:id',
  requireRoles('driver', 'manager', 'admin'),
  validate({ params: idParamSchema }),
  busController.getOne
);
router.post(
  '/',
  requireRoles('manager', 'admin'),
  uploadImage.single('photo'),
  validate({ body: createBusSchema }),
  busController.create
);
router.patch(
  '/:id',
  requireRoles('manager', 'admin'),
  uploadImage.single('photo'),
  validate({ params: idParamSchema, body: updateBusSchema }),
  busController.update
);
router.delete(
  '/:id',
  requireRoles('admin'),
  validate({ params: idParamSchema }),
  busController.remove
);

export default router;
