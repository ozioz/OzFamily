'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  GoogleAuthProvider,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { tr } from '@/i18n';
import {
  hasPlaceholderAllowedEmails,
  isEmailAllowed,
  parseAllowedEmails,
  resolvePartnerRoleForEmail,
} from '@/lib/auth';
import {
  getFirebaseAuth,
  getFirebaseDb,
  isFirebaseConfigured,
} from '@/lib/firebase';
import type { PartnerRole } from '@/types/budget';

export type AuthStatus =
  | 'loading'
  | 'unauthenticated'
  | 'unauthorized'
  | 'authenticated'
  | 'unconfigured';

export interface AuthenticatedSpouse {
  uid: string;
  displayName: string | null;
  photoURL: string | null;
  partnerRole: PartnerRole;
}

export interface AuthContextValue {
  status: AuthStatus;
  user: AuthenticatedSpouse | null;
  errorMessage: string | null;
  isSigningIn: boolean;
  hasPlaceholderWhitelist: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    nav.standalone === true
  );
}

function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return tr.auth.errors.popupClosed;
  }
  if (code === 'auth/network-request-failed') {
    return tr.auth.errors.networkError;
  }
  return tr.auth.errors.generic;
}

async function upsertUserProfile(firebaseUser: User, partnerRole: PartnerRole): Promise<void> {
  const db = getFirebaseDb();
  if (!db) {
    return;
  }
  try {
    await setDoc(
      doc(db, 'users', firebaseUser.uid),
      {
        uid: firebaseUser.uid,
        displayName: firebaseUser.displayName ?? null,
        partnerRole,
        lastSeenAt: Date.now(),
      },
      { merge: true }
    );
  } catch {
    // Non-blocking profile sync; real-time budget listeners surface permission issues if rules reject.
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const rawAllowedEmails = process.env.NEXT_PUBLIC_ALLOWED_EMAILS;
  const allowedEmails = useMemo(
    () => parseAllowedEmails(rawAllowedEmails),
    [rawAllowedEmails]
  );
  const hasPlaceholderWhitelist = useMemo(
    () => hasPlaceholderAllowedEmails(rawAllowedEmails),
    [rawAllowedEmails]
  );

  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthenticatedSpouse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured()) {
      setStatus('unconfigured');
      return;
    }

    const auth = getFirebaseAuth();
    if (!auth) {
      setStatus('unconfigured');
      return;
    }

    let isMounted = true;

    getRedirectResult(auth).catch((err: unknown) => {
      if (isMounted) {
        setErrorMessage(mapFirebaseAuthError(err));
      }
    });

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!isMounted) {
        return;
      }

      if (!firebaseUser) {
        setUser(null);
        setStatus((prev) => (prev === 'unauthorized' ? 'unauthorized' : 'unauthenticated'));
        return;
      }

      const emailAuthorized =
        firebaseUser.emailVerified &&
        isEmailAllowed(firebaseUser.email, allowedEmails);

      if (!emailAuthorized) {
        setUser(null);
        setStatus('unauthorized');
        await signOut(auth).catch(() => undefined);
        return;
      }

      const partnerRole = resolvePartnerRoleForEmail(firebaseUser.email, allowedEmails);
      setUser({
        uid: firebaseUser.uid,
        displayName: firebaseUser.displayName,
        photoURL: firebaseUser.photoURL,
        partnerRole,
      });
      setStatus('authenticated');
      setErrorMessage(null);
      void upsertUserProfile(firebaseUser, partnerRole);
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [allowedEmails]);

  const signInWithGoogle = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth) {
      setStatus('unconfigured');
      return;
    }

    setErrorMessage(null);
    setIsSigningIn(true);

    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      if (isStandalonePwa()) {
        await signInWithRedirect(auth, provider);
        return;
      }
      await signInWithPopup(auth, provider);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';

      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirectErr: unknown) {
          setErrorMessage(mapFirebaseAuthError(redirectErr));
        }
      } else {
        setErrorMessage(mapFirebaseAuthError(err));
      }
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth) {
      return;
    }
    setErrorMessage(null);
    await signOut(auth);
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      errorMessage,
      isSigningIn,
      hasPlaceholderWhitelist,
      signInWithGoogle,
      signOutUser,
    }),
    [
      status,
      user,
      errorMessage,
      isSigningIn,
      hasPlaceholderWhitelist,
      signInWithGoogle,
      signOutUser,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
