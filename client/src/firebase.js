import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

export const isFirebaseConfigured = Object.values(firebaseConfig).every(
  (value) => typeof value === 'string' && value.trim().length > 0
);

const firebaseApp = isFirebaseConfigured
  ? getApps().length ? getApp() : initializeApp(firebaseConfig)
  : null;

export const firebaseAuth = firebaseApp ? getAuth(firebaseApp) : null;

export function requireFirebaseAuth() {
  if (!firebaseAuth) {
    const error = new Error('Firebase is not set up yet. Add the Firebase web settings to the client environment.');
    error.code = 'auth/firebase-not-configured';
    throw error;
  }
  return firebaseAuth;
}

export function getFirebaseAuthMessage(error) {
  const messages = {
    'auth/firebase-not-configured': error.message,
    'auth/invalid-credential': 'Email or password is incorrect.',
    'auth/user-not-found': 'Email or password is incorrect.',
    'auth/wrong-password': 'Email or password is incorrect.',
    'auth/email-already-in-use': 'This email already has an account. Sign in instead.',
    'auth/requires-recent-login': 'Please sign out and sign in again, then change your password.',
    'auth/weak-password': 'Choose a stronger password with at least 8 characters.',
    'auth/too-many-requests': 'Too many tries. Wait a few minutes, then try again.',
    'auth/network-request-failed': 'Could not reach Firebase. Check your internet and try again.',
    'auth/operation-not-allowed': 'This sign-in method is not enabled in Firebase.',
    'auth/popup-closed-by-user': 'Google sign-in was closed before it finished. Try again.',
    'auth/popup-blocked': 'Your browser blocked the Google sign-in window. Allow popups for this site and try again.',
    'auth/account-exists-with-different-credential': 'This email already uses password sign-in. Sign in with your password first.',
    'auth/unauthorized-domain': 'Add this website domain to Firebase Authentication’s authorized domains.',
    'auth/google-account-required': 'Choose Continue with Google to use your Google account.'
  };
  return messages[error?.code] || error?.response?.data?.error?.message || error?.message || 'Sign-in failed. Please try again.';
}
