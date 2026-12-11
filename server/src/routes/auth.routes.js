import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireFirebaseIdentity } from '../middleware/firebaseIdentity.js';
import { authEndpointLimiter } from '../middleware/rateLimiters.js';
import { uploadImage } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import {
  loginSchema,
  registerSchema,
  updateProfileSchema
} from '../validators/auth.validator.js';

const router = Router();

router.post('/firebase/migrate', authEndpointLimiter, validate({ body: loginSchema }), authController.migrateFirebaseAccount);
router.post('/firebase/session', authEndpointLimiter, requireFirebaseIdentity, authController.firebaseSession);
router.post('/register', authEndpointLimiter, requireFirebaseIdentity, validate({ body: registerSchema }), authController.register);
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);
router.get('/me', requireAuth, authController.getMe);
router.get('/approval-status', requireAuth, authController.getApprovalStatus);
router.patch('/me', requireAuth, validate({ body: updateProfileSchema }), authController.updateMe);
router.post('/me/avatar', requireAuth, uploadImage.single('avatar'), authController.uploadAvatar);
router.delete('/me/avatar', requireAuth, authController.deleteAvatar);
export default router;
