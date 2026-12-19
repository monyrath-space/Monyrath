import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

export const SCOPES = [
  // AppSheet creates photo files independently from this website. The archive
  // owner's connection needs Drive access to find those uploads and grant
  // individual reader access only to the approved website viewers.
  // This scope is requested only when the owner connects Google Drive; public
  // and approved website viewers never receive the owner's Drive access.
  'https://www.googleapis.com/auth/drive',
] as const;

const app = initializeApp(firebaseConfig);
const firestoreDatabaseId =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
  'ai-studio-b0f42f7d-ae71-44f8-9b34-01039570151f';
export const db = getFirestore(app, firestoreDatabaseId);
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({
  prompt: 'select_account',
});

// Identity-only provider for protected view-only share links. Viewers never
// grant Google Drive access or receive the owner's Drive permissions.
const viewerProvider = new GoogleAuthProvider();
viewerProvider.setCustomParameters({
  prompt: 'select_account',
});

const ACCESS_TOKEN_STORAGE_KEY = 'horizon-drive-access-token';
const ACCESS_TOKEN_LIFETIME_MS = 50 * 60 * 1000;

interface StoredAccessToken {
  token: string;
  expiresAt: number;
}

function restoreAccessToken(): StoredAccessToken | null {
  try {
    const raw = window.sessionStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAccessToken>;
    if (
      typeof parsed.token !== 'string' ||
      typeof parsed.expiresAt !== 'number' ||
      parsed.expiresAt <= Date.now()
    ) {
      window.sessionStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY);
      return null;
    }
    return { token: parsed.token, expiresAt: parsed.expiresAt };
  } catch {
    try {
      window.sessionStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY);
    } catch {
      // Session storage may be unavailable in a restricted browser context.
    }
    return null;
  }
}

function persistAccessToken(accessToken: StoredAccessToken | null): void {
  try {
    if (accessToken) {
      window.sessionStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, JSON.stringify(accessToken));
    } else {
      window.sessionStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Session storage may be unavailable in a restricted browser context.
  }
}

let isSigningIn = false;
let cachedAccessToken: StoredAccessToken | null = restoreAccessToken();

function saveAccessToken(token: string): void {
  cachedAccessToken = {
    token,
    // Google access tokens are short-lived. Refresh a little early so an
    // owner is prompted to reconnect before a Sheet or Drive request fails.
    expiresAt: Date.now() + ACCESS_TOKEN_LIFETIME_MS,
  };
  persistAccessToken(cachedAccessToken);
}

export function clearAccessToken(): void {
  cachedAccessToken = null;
  persistAccessToken(null);
}

export function initAuth(
  onAuthChange: (state: { user: User | null; accessToken: string | null; ready: boolean }) => void
) {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      clearAccessToken();
      onAuthChange({ user: null, accessToken: null, ready: true });
      return;
    }
    if (!isSigningIn) {
      onAuthChange({ user, accessToken: getAccessToken(), ready: true });
    }
  });
}

export async function googleSignIn(): Promise<{ user: User; accessToken: string }> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google Drive access token was not returned. Please grant Drive permission and try again.');
    }
    saveAccessToken(credential.accessToken);
    return { user: result.user, accessToken: credential.accessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function viewerGoogleSignIn(): Promise<{ user: User }> {
  try {
    isSigningIn = true;
    clearAccessToken();
    const result = await signInWithPopup(auth, viewerProvider);
    return { user: result.user };
  } finally {
    isSigningIn = false;
  }
}

export function getAccessToken(): string | null {
  if (!cachedAccessToken) return null;
  if (cachedAccessToken.expiresAt <= Date.now()) {
    clearAccessToken();
    return null;
  }
  return cachedAccessToken.token;
}

export function isGoogleApiAuthError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /\b401\b|UNAUTHENTICATED|invalid authentication credentials/i.test(message);
}

export async function logout(): Promise<void> {
  clearAccessToken();
  await signOut(auth);
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
