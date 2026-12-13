import { deleteApp, getApp, getApps, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getAuth,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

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
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('تعذر الاتصال بخدمة قاعدة البيانات.');
    }
  }
}

export function formatRootUsernameAsEmail(username: string): string {
  const cleaned = username
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '');
  return `${cleaned}@root.engvault`;
}

export async function registerRootOwnerCredentials(username: string, password: string) {
  const email = formatRootUsernameAsEmail(username);
  return createUserWithEmailAndPassword(auth, email, password);
}

export async function signInRootOwnerCredentials(username: string, password: string) {
  const email = formatRootUsernameAsEmail(username);
  return signInWithEmailAndPassword(auth, email, password);
}

export async function changeCurrentUserPassword(currentPassword: string, newPassword: string) {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('لا توجد جلسة نشطة حالياً.');
  }
  const cred = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, cred);
  await updatePassword(user, newPassword);
}

/**
 * Provisions a new staff Firebase Auth credential using an isolated secondary Firebase App
 * so the active Root Owner / Super Admin session stays signed in uninterrupted.
 */
export async function provisionStaffAuthAccount(
  usernameHint: string,
  password: string
): Promise<{ uid: string; authEmail: string }> {
  const appName = `staff_prov_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const cleanHint = usernameHint
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 24) || 'adm';
  const uniqueEmail = `${cleanHint}.${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}@staff.engvault`;

  const secApp = initializeApp(firebaseConfig, appName);
  const secAuth = getAuth(secApp);
  try {
    const cred = await createUserWithEmailAndPassword(secAuth, uniqueEmail, password);
    const uid = cred.user.uid;
    await signOut(secAuth).catch(() => {});
    return { uid, authEmail: uniqueEmail };
  } finally {
    await deleteApp(secApp).catch(() => {});
  }
}

export async function signInStaffCredentials(authEmail: string, password: string) {
  return signInWithEmailAndPassword(auth, authEmail, password);
}

export async function signOutFirebase() {
  return signOut(auth);
}

if (typeof window !== 'undefined') {
  testConnection();
}
