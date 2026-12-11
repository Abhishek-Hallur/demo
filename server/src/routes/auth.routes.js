import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { authEndpointLimiter } from '../middleware/rateLimiters.js';
import { uploadImage } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema
} from '../validators/auth.validator.js';

const router = Router();

router.post('/register', authEndpointLimiter, validate({ body: registerSchema }), authController.register);
router.post('/login', authEndpointLimiter, validate({ body: loginSchema }), authController.login);
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);
router.get('/me', requireAuth, authController.getMe);
router.get('/approval-status', requireAuth, authController.getApprovalStatus);
router.patch('/me', requireAuth, validate({ body: updateProfileSchema }), authController.updateMe);
router.post('/me/avatar', requireAuth, uploadImage.single('avatar'), authController.uploadAvatar);
router.delete('/me/avatar', requireAuth, authController.deleteAvatar);
router.post(
  '/change-password',
  requireAuth,
  validate({ body: changePasswordSchema }),
  authController.changePassword
);
router.post(
  '/forgot-password',
  authEndpointLimiter,
  validate({ body: forgotPasswordSchema }),
  authController.forgotPassword
);
router.post(
  '/reset-password',
  authEndpointLimiter,
  validate({ body: resetPasswordSchema }),
  authController.resetPassword
);

export default router;
