import { Router } from 'express';
import * as routeController from '../controllers/route.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRoles } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../validators/common.validator.js';
import { createRouteSchema, routeListQuerySchema, updateRouteSchema } from '../validators/route.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate({ query: routeListQuerySchema }), routeController.list);
router.get('/:id', validate({ params: idParamSchema }), routeController.getOne);
router.post(
  '/',
  requireRoles('manager', 'admin'),
  validate({ body: createRouteSchema }),
  routeController.create
);
router.patch(
  '/:id',
  requireRoles('manager', 'admin'),
  validate({ params: idParamSchema, body: updateRouteSchema }),
  routeController.update
);
router.delete(
  '/:id',
  requireRoles('admin'),
  validate({ params: idParamSchema }),
  routeController.remove
);

export default router;
