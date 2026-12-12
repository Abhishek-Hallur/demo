import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  GoogleAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
  reauthenticateWithCredential,
  signInWithCustomToken,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut
} from 'firebase/auth';
import { startAuthentication } from '@simplewebauthn/browser';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, registerUnauthorizedHandler, setAccessToken } from '../api/client.js';
import { firebaseAuth, getFirebaseAuthMessage, requireFirebaseAuth } from '../firebase.js';

const AuthContext = createContext(null);
const firebaseSessionRequests = new Map();
let pendingGoogleCredential = null;

function usesLegacyAccount(error) {
  return ['auth/invalid-credential', 'auth/user-not-found', 'auth/wrong-password'].includes(error?.code);
}

async function getSafeRoadSession(firebaseUser) {
  const existing = firebaseSessionRequests.get(firebaseUser.uid);
  if (existing) return existing;

  const request = (async () => {
    const idToken = await firebaseUser.getIdToken();
    const res = await api.post('/auth/firebase/session', {}, {
      headers: { Authorization: `Bearer ${idToken}` }
    });
    return res.data.data;
  })().finally(() => firebaseSessionRequests.delete(firebaseUser.uid));

  firebaseSessionRequests.set(firebaseUser.uid, request);
  return request;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
  }, []);

  const syncFirebaseUser = useCallback(async (firebaseUser) => {
    const session = await getSafeRoadSession(firebaseUser);
    setAccessToken(session.accessToken);
    setUser(session.user);
    return session.user;
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(clearSession);
  }, [clearSession]);

  useEffect(() => {
    if (!firebaseAuth) {
      clearSession();
      setIsInitializing(false);
      return undefined;
    }

    let active = true;
    const unsubscribe = onAuthStateChanged(firebaseAuth, async (firebaseUser) => {
      if (!firebaseUser) {
        if (active) clearSession();
        if (active) setIsInitializing(false);
        return;
      }

      try {
        await syncFirebaseUser(firebaseUser);
      } catch {
        if (active) clearSession();
      } finally {
        if (active) setIsInitializing(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [clearSession, syncFirebaseUser]);

  const login = useCallback(async ({ email, password }) => {
    const auth = requireFirebaseAuth();
    try {
      const credential = await signInWithEmailAndPassword(auth, email, password);
      if (pendingGoogleCredential) {
        await linkWithCredential(credential.user, pendingGoogleCredential);
        pendingGoogleCredential = null;
      }
      return await syncFirebaseUser(credential.user);
    } catch (firebaseError) {
      if (!usesLegacyAccount(firebaseError)) throw firebaseError;

      try {
        const migration = await api.post('/auth/firebase/migrate', { email, password });
        const credential = await signInWithCustomToken(auth, migration.data.data.customToken);
        if (pendingGoogleCredential) {
          await linkWithCredential(credential.user, pendingGoogleCredential);
          pendingGoogleCredential = null;
        }
        return await syncFirebaseUser(credential.user);
      } catch (migrationError) {
        if (migrationError?.response?.status === 401 || migrationError?.response?.status === 404) {
          throw firebaseError;
        }
        throw migrationError;
      }
    }
  }, [syncFirebaseUser]);

  const beginGoogleSignIn = useCallback(async () => {
    const auth = requireFirebaseAuth();
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    return (await signInWithPopup(auth, provider)).user;
  }, []);

  const loginWithGoogle = useCallback(async () => {
    try {
      const firebaseUser = await beginGoogleSignIn();
      return await syncFirebaseUser(firebaseUser);
    } catch (error) {
      if (error?.code === 'auth/account-exists-with-different-credential') {
        pendingGoogleCredential = GoogleAuthProvider.credentialFromError(error);
      }
      throw error;
    }
  }, [beginGoogleSignIn, syncFirebaseUser]);

  const loginWithPasskey = useCallback(async (email) => {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!normalizedEmail) throw new Error('Enter your school email first.');
    try {
      const optionsResponse = await api.post('/auth/passkeys/authentication/options', { email: normalizedEmail });
      const { options, challengeToken } = optionsResponse.data.data;
      const credential = await startAuthentication({ optionsJSON: options });
      const result = await api.post('/auth/passkeys/authentication/verify', {
        email: normalizedEmail,
        challengeToken,
        credential
      });
      const firebaseCredential = await signInWithCustomToken(requireFirebaseAuth(), result.data.data.customToken);
      return await syncFirebaseUser(firebaseCredential.user);
    } catch (error) {
      if (error?.name === 'NotAllowedError') {
        throw new Error('Device sign-in was cancelled. Try again or use your school password.');
      }
      throw error;
    }
  }, [syncFirebaseUser]);

  const register = useCallback(async (payload) => {
    const auth = requireFirebaseAuth();
    let firebaseUser = auth.currentUser;
    let createdHere = false;

    if (firebaseUser && firebaseUser.email?.toLowerCase() !== payload.email.toLowerCase()) {
      await signOut(auth);
      firebaseUser = null;
    } else if (firebaseUser && !firebaseUser.providerData.some((item) => item.providerId === 'google.com')) {
      await reauthenticateWithCredential(firebaseUser, EmailAuthProvider.credential(payload.email, payload.password));
    }

    if (!firebaseUser) {
      if (payload.authProvider === 'google') {
        const error = new Error('Choose Continue with Google first.');
        error.code = 'auth/google-account-required';
        throw error;
      }
      const credential = await createUserWithEmailAndPassword(auth, payload.email, payload.password);
      firebaseUser = credential.user;
      createdHere = true;
    }

    const idToken = await firebaseUser.getIdToken();
    try {
      const { password, ...profile } = payload;
      const res = await api.post('/auth/register', profile, {
        headers: { Authorization: `Bearer ${idToken}` }
      });
      setAccessToken(res.data.data.accessToken);
      setUser(res.data.data.user);
      return res.data.data.user;
    } catch (error) {
      if (createdHere && error?.response?.status >= 400 && error.response.status < 500) {
        await deleteUser(firebaseUser).catch(() => {});
        await signOut(auth).catch(() => {});
      }
      throw error;
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      if (firebaseAuth) await signOut(firebaseAuth).catch(() => {});
      clearSession();
    }
  }, [clearSession]);

  const refreshProfile = useCallback(async () => {
    const res = await api.get('/auth/me');
    setUser(res.data.data.user);
    return res.data.data.user;
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isInitializing,
      login,
      loginWithPasskey,
      loginWithGoogle,
      beginGoogleSignIn,
      register,
      logout,
      refreshProfile,
      getAuthErrorMessage: getFirebaseAuthMessage
    }),
    [user, isInitializing, login, loginWithPasskey, loginWithGoogle, beginGoogleSignIn, register, logout, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
