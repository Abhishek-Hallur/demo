import { getFirebaseAdminAuth } from '../services/firebase-admin.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const requireFirebaseIdentity = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    throw new ApiError(401, 'FIREBASE_TOKEN_REQUIRED', 'Please sign in and try again');
  }

  try {
    req.firebaseIdentity = await getFirebaseAdminAuth().verifyIdToken(header.slice(7).trim());
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(401, 'INVALID_FIREBASE_TOKEN', 'Your sign-in expired. Please sign in again.');
  }
  next();
});
