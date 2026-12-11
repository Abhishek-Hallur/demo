import { User } from '../src/models/User.js';

export function firebaseTestToken(email, provider = 'password') {
  return `test-firebase:${provider}:${encodeURIComponent(String(email).toLowerCase())}`;
}

export async function loginWithFirebase(request, app, email) {
  const normalizedEmail = String(email).toLowerCase();
  await User.updateOne({ email: normalizedEmail }, { $set: { firebaseUid: `test:${normalizedEmail}` } });
  const client = typeof request === 'function' ? request(app) : request;
  return client
    .post('/api/v1/auth/firebase/session')
    .set('Authorization', `Bearer ${firebaseTestToken(normalizedEmail)}`);
}

export function googleFirebaseTestToken(email) {
  return firebaseTestToken(email, 'google');
}
