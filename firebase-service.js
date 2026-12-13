import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  signOut,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  collection,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  getCountFromServer,
  serverTimestamp,
  Timestamp,
  writeBatch,
  onSnapshot,
} from 'firebase/firestore';
import firebaseConfig from './firebase-applet-config.json';

var INTERNAL_AUTH_DOMAIN = '@grants.local';
var ROOT_AUTH_DOMAIN = '@root.grants.local';

var app = getApps().find(function (a) {
  return a.name === '[DEFAULT]';
}) || initializeApp(firebaseConfig);

export var db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export var auth = getAuth(app);

export var OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
};

export function handleFirestoreError(error, operationType, path) {
  var user = auth.currentUser;
  var errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: user ? user.uid : null,
      email: user ? user.email : null,
      emailVerified: user ? user.emailVerified : null,
      isAnonymous: user ? user.isAnonymous : null,
      tenantId: user ? user.tenantId : null,
      providerInfo:
        user && Array.isArray(user.providerData)
          ? user.providerData.map(function (p) {
              return { providerId: p.providerId, email: p.email };
            })
          : [],
    },
    operationType: operationType,
    path: path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined') {
  testConnection();
}

function generateDocId(prefix) {
  var rand = '';
  if (window.crypto && window.crypto.getRandomValues) {
    var arr = new Uint32Array(2);
    window.crypto.getRandomValues(arr);
    rand = arr[0].toString(36) + arr[1].toString(36);
  } else {
    rand = Math.random().toString(36).slice(2) + Date.now().toString(36);
  }
  return (prefix + '_' + Date.now().toString(36) + '_' + rand)
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);
}

function normalizeAndValidateUsername(raw) {
  var clean = String(raw || '').trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,64}$/.test(clean)) {
    throw new Error(
      'اسم المستخدم يجب أن يكون من 3 إلى 64 حرفاً بالإنجليزية أو أرقاماً أو (. _ -) بدون مسافات.'
    );
  }
  return clean;
}

function usernameToInternalEmail(cleanUsername) {
  return cleanUsername + INTERNAL_AUTH_DOMAIN;
}

function usernameToRootEmail(cleanUsername) {
  return 'root_' + cleanUsername + ROOT_AUTH_DOMAIN;
}

export function formatAuthErrorArabic(err) {
  var code = err && err.code ? err.code : '';
  if (code === 'auth/operation-not-allowed') {
    return 'يرجى تفعيل خيار البريد الإلكتروني وكلمة المرور من لوحة تحكم فايربيس (طرق تسجيل الدخول) أولاً.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'اسم المستخدم أو كلمة المرور غير صحيحة.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'اسم المستخدم هذا مسجل مسبقاً، اختر اسم مستخدم آخر.';
  }
  if (code === 'auth/weak-password') {
    return 'كلمة المرور ضعيفة، يجب أن لا تقل عن 8 أحرف أو أرقام.';
  }
  if (code === 'auth/too-many-requests') {
    return 'تمت محاولات كثيرة، يرجى الانتظار قليلاً ثم المحاولة مجدداً.';
  }
  if (code === 'auth/requires-recent-login') {
    return 'يرجى تسجيل الخروج وإعادة الدخول قبل تغيير كلمة المرور.';
  }
  return err && err.message ? err.message : 'حدث خطأ غير متوقع أثناء المصادقة.';
}

export async function reauthenticateCurrentUser(password) {
  var user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('يرجى تسجيل الدخول أولاً.');
  }
  if (typeof password !== 'string' || password.length === 0) {
    throw new Error('يرجى إدخال كلمة مرور حسابك الحالي.');
  }
  try {
    var credential = EmailAuthProvider.credential(user.email, password);
    await reauthenticateWithCredential(user, credential);
    return true;
  } catch (error) {
    var code = error && error.code ? error.code : '';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
      throw new Error('كلمة المرور غير صحيحة.');
    }
    throw new Error(formatAuthErrorArabic(error));
  }
}

export async function isSystemBootstrapped() {
  var path = 'system_meta/bootstrap';
  try {
    var snap = await getDoc(doc(db, 'system_meta', 'bootstrap'));
    return snap.exists() && snap.data().initialized === true;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function bootstrapFirstSuperAdmin(username, password) {
  var cleanUsername = normalizeAndValidateUsername(username);
  if (typeof password !== 'string' || password.length < 8) {
    throw new Error('يجب أن تكون كلمة المرور 8 خانات على الأقل.');
  }

  var already = await isSystemBootstrapped();
  if (already) {
    throw new Error('تم إنشاء حساب السوبر أدمن الأول مسبقاً. استخدم شاشة تسجيل الدخول.');
  }

  var internalEmail = usernameToInternalEmail(cleanUsername);
  var cred = await createUserWithEmailAndPassword(auth, internalEmail, password);
  var uid = cred.user.uid;

  var batch = writeBatch(db);
  batch.set(doc(db, 'system_meta', 'bootstrap'), {
    initialized: true,
    superAdminUid: uid,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'admins', uid), {
    uid: uid,
    username: cleanUsername,
    email: internalEmail,
    role: 'super_admin',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'system_meta/bootstrap');
  }

  return { role: 'super_admin', username: cleanUsername };
}

export async function isRootBootstrapped() {
  var path = 'system_meta/root_bootstrap_v2';
  try {
    var snap = await getDoc(doc(db, 'system_meta', 'root_bootstrap_v2'));
    return snap.exists() && snap.data().initialized === true;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function bootstrapRootAdmin(username, password) {
  var cleanUsername = normalizeAndValidateUsername(username);
  if (typeof password !== 'string' || password.length < 8) {
    throw new Error('يجب أن تكون كلمة المرور 8 خانات على الأقل.');
  }

  var already = await isRootBootstrapped();
  if (already) {
    throw new Error('تم إنشاء حساب الطوارئ الرئيسي مسبقاً.');
  }

  var rootEmail = usernameToRootEmail(cleanUsername);
  var cred = null;
  try {
    cred = await createUserWithEmailAndPassword(auth, rootEmail, password);
  } catch (authErr) {
    if (authErr && authErr.code === 'auth/email-already-in-use') {
      try {
        cred = await signInWithEmailAndPassword(auth, rootEmail, password);
      } catch (signErr) {
        throw new Error(
          'اسم المستخدم هذا مستخدم مسبقاً للمالك بكلمة مرور أخرى. اختر اسماً جديداً أو أدخل كلمة مروره.'
        );
      }
    } else {
      throw authErr;
    }
  }
  var uid = cred.user.uid;

  var batch = writeBatch(db);
  batch.set(doc(db, 'system_meta', 'root_bootstrap_v2'), {
    initialized: true,
    rootUid: uid,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'root_admins_v2', uid), {
    uid: uid,
    username: cleanUsername,
    email: rootEmail,
    role: 'root_admin',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'system_meta/root_bootstrap_v2');
  }

  return { role: 'root_admin', username: cleanUsername };
}

async function resolveStaffLoginEmail(cleanUsername) {
  try {
    var aliasSnap = await getDoc(doc(db, 'staff_login_aliases', cleanUsername));
    if (aliasSnap.exists()) {
      var data = aliasSnap.data();
      if (data && typeof data.authEmail === 'string' && data.authEmail) {
        return data.authEmail;
      }
    }
  } catch (e) {}
  return usernameToInternalEmail(cleanUsername);
}

export async function signInWithUsernamePassword(username, password) {
  var cleanUsername = normalizeAndValidateUsername(username);
  if (!password) {
    throw new Error('يرجى إدخال كلمة المرور.');
  }
  var internalEmail = await resolveStaffLoginEmail(cleanUsername);
  return signInWithEmailAndPassword(auth, internalEmail, password);
}

export async function signInRootWithUsernamePassword(username, password) {
  var cleanUsername = normalizeAndValidateUsername(username);
  if (!password) {
    throw new Error('يرجى إدخال كلمة المرور.');
  }
  var rootEmail = usernameToRootEmail(cleanUsername);
  return signInWithEmailAndPassword(auth, rootEmail, password);
}

export async function resetRootAccountSlot() {
  var user = auth.currentUser;
  if (!user) {
    throw new Error('يرجى تسجيل الدخول أولاً.');
  }
  var batch = writeBatch(db);
  batch.delete(doc(db, 'root_admins_v2', user.uid));
  batch.delete(doc(db, 'system_meta', 'root_bootstrap_v2'));
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'system_meta/root_bootstrap_v2');
  }
  await signOut(auth).catch(function () {});
}

export async function logOut() {
  return signOut(auth);
}

export function subscribeAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

export async function resolveRootProfile(user) {
  if (!user) {
    return null;
  }
  try {
    var rootSnap = await getDoc(doc(db, 'root_admins_v2', user.uid));
    if (rootSnap.exists()) {
      var data = rootSnap.data();
      return {
        role: 'root_admin',
        username: data.username || (user.email ? user.email.split('@')[0] : ''),
      };
    }
    return null;
  } catch (error) {
    return null;
  }
}

export async function resolveUserProfile(user) {
  if (!user) {
    return null;
  }
  try {
    var tokenResult = null;
    try {
      tokenResult = await user.getIdTokenResult();
    } catch (e) {}
    var authTimeMs =
      tokenResult && tokenResult.authTime ? Date.parse(tokenResult.authTime) : 0;

    var results = await Promise.all([
      getDoc(doc(db, 'admins', user.uid)),
      loadEmergencyState(),
    ]);
    var adminSnap = results[0];
    var emergency = results[1];

    if (emergency && emergency.freezeSuperAdmins) {
      return { role: null, frozen: true, reason: 'frozen' };
    }
    if (!adminSnap.exists()) {
      return null;
    }

    var data = adminSnap.data();
    if (data.passwordWiped === true) {
      return { role: null, wiped: true, reason: 'password_wiped' };
    }
    if (
      emergency &&
      emergency.sessionsInvalidatedAtMs &&
      (!authTimeMs || authTimeMs < emergency.sessionsInvalidatedAtMs)
    ) {
      return { role: null, sessionRevoked: true, reason: 'session_revoked' };
    }
    var userRevokedMs =
      data.lastSessionRevokedAt && typeof data.lastSessionRevokedAt.toMillis === 'function'
        ? data.lastSessionRevokedAt.toMillis()
        : 0;
    if (userRevokedMs && (!authTimeMs || authTimeMs < userRevokedMs)) {
      return { role: null, sessionRevoked: true, reason: 'session_revoked' };
    }

    return {
      role: data.role || null,
      username: data.username || (user.email ? user.email.split('@')[0] : ''),
      mustChangePassword: Boolean(data.mustChangePassword),
    };
  } catch (error) {
    try {
      var fallbackEmergency = await loadEmergencyState();
      if (fallbackEmergency && fallbackEmergency.freezeSuperAdmins) {
        return { role: null, frozen: true, reason: 'frozen' };
      }
    } catch (e) {}
    return null;
  }
}

export async function loadEmergencyState() {
  try {
    var snap = await getDoc(doc(db, 'system_meta', 'emergency_state'));
    if (snap.exists()) {
      var d = snap.data();
      var invMs =
        d.sessionsInvalidatedAt && typeof d.sessionsInvalidatedAt.toMillis === 'function'
          ? d.sessionsInvalidatedAt.toMillis()
          : 0;
      return {
        freezeSuperAdmins: Boolean(d.freezeSuperAdmins),
        siteMaintenanceMode: Boolean(d.siteMaintenanceMode),
        maintenanceMessage:
          typeof d.maintenanceMessage === 'string' && d.maintenanceMessage
            ? d.maintenanceMessage
            : 'الموقع قيد الصيانة الطارئة حالياً، يرجى العودة لاحقاً.',
        sessionsInvalidatedAt: d.sessionsInvalidatedAt || null,
        sessionsInvalidatedAtMs: invMs,
      };
    }
  } catch (error) {
    // fallback default
  }
  return {
    freezeSuperAdmins: false,
    siteMaintenanceMode: false,
    maintenanceMessage: 'الموقع قيد الصيانة الطارئة حالياً، يرجى العودة لاحقاً.',
    sessionsInvalidatedAt: null,
    sessionsInvalidatedAtMs: 0,
  };
}

export async function saveEmergencyState(stateObj) {
  var user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required');
  }
  var path = 'system_meta/emergency_state';
  var current = await loadEmergencyState();
  var payload = {
    freezeSuperAdmins: Boolean(stateObj.freezeSuperAdmins),
    siteMaintenanceMode: Boolean(stateObj.siteMaintenanceMode),
    maintenanceMessage: String(
      stateObj.maintenanceMessage || 'الموقع قيد الصيانة الطارئة حالياً، يرجى العودة لاحقاً.'
    ).slice(0, 400),
    updatedAt: serverTimestamp(),
  };
  if (stateObj.revokeAllSessionsNow) {
    payload.sessionsInvalidatedAt = serverTimestamp();
  } else if (current && current.sessionsInvalidatedAt) {
    payload.sessionsInvalidatedAt = current.sessionsInvalidatedAt;
  }
  try {
    await setDoc(doc(db, 'system_meta', 'emergency_state'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function revokeAllStaffSessionsAndWipePasswords(opts) {
  var user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required');
  }
  var wipePasswords = Boolean(opts && opts.wipePasswords);
  var alsoFreeze = Boolean(opts && opts.alsoFreeze);
  var currentEmergency = await loadEmergencyState();
  var adminsSnap = await getDocs(query(collection(db, 'admins'), limit(100)));

  var batch = writeBatch(db);
  batch.set(doc(db, 'system_meta', 'emergency_state'), {
    freezeSuperAdmins: alsoFreeze ? true : Boolean(currentEmergency.freezeSuperAdmins),
    siteMaintenanceMode: Boolean(currentEmergency.siteMaintenanceMode),
    maintenanceMessage: String(
      currentEmergency.maintenanceMessage || 'الموقع قيد الصيانة الطارئة حالياً، يرجى العودة لاحقاً.'
    ).slice(0, 400),
    sessionsInvalidatedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  adminsSnap.docs.forEach(function (d) {
    if (wipePasswords) {
      batch.update(d.ref, {
        passwordWiped: true,
        mustChangePassword: true,
        passwordWipedAt: serverTimestamp(),
        lastSessionRevokedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(d.ref, {
        lastSessionRevokedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  });

  var logId = generateDocId('rlog');
  batch.set(doc(db, 'root_audit_logs', logId), {
    logId: logId,
    actorUid: user.uid,
    section: 'التحكم الطارئ',
    summary: wipePasswords
      ? 'إيقاف كل الجلسات وشطب كلمات مرور جميع الحسابات (' + adminsSnap.size + ' حساب) دون حذف المستخدمين'
      : 'إيقاف جميع الجلسات النشطة فوراً (' + adminsSnap.size + ' حساب) دون حذف المستخدمين',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { affectedCount: adminsSnap.size, wipePasswords: wipePasswords };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'system_meta/emergency_state');
  }
}

export async function revokeOrWipeSingleStaff(uid, mode) {
  var user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required');
  }
  var path = 'admins/' + uid;
  var updates = { updatedAt: serverTimestamp() };
  if (mode === 'wipe_password') {
    updates.passwordWiped = true;
    updates.mustChangePassword = true;
    updates.passwordWipedAt = serverTimestamp();
    updates.lastSessionRevokedAt = serverTimestamp();
  } else if (mode === 'reactivate_force_change') {
    updates.passwordWiped = false;
    updates.mustChangePassword = true;
    updates.lastSessionRevokedAt = serverTimestamp();
  } else {
    updates.lastSessionRevokedAt = serverTimestamp();
  }
  try {
    await updateDoc(doc(db, 'admins', uid), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function completeForcedPasswordChange(newPassword) {
  var user = auth.currentUser;
  if (!user) {
    throw new Error('يرجى تسجيل الدخول أولاً.');
  }
  if (typeof newPassword !== 'string' || newPassword.length < 8) {
    throw new Error('يجب أن تكون كلمة المرور الجديدة 8 خانات على الأقل.');
  }
  await updatePassword(user, newPassword);
  var path = 'admins/' + user.uid;
  try {
    await updateDoc(doc(db, 'admins', user.uid), {
      mustChangePassword: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeStaffSessionWatch(uid, onInvalidated) {
  if (!uid || typeof onInvalidated !== 'function') {
    return function () {};
  }
  var stopped = false;
  var lastEmergency = null;
  var lastAdmin = null;

  async function evaluate() {
    if (stopped) return;
    var user = auth.currentUser;
    if (!user || user.uid !== uid) return;
    var authTimeMs = 0;
    try {
      var res = await user.getIdTokenResult();
      authTimeMs = res && res.authTime ? Date.parse(res.authTime) : 0;
    } catch (e) {}

    if (lastEmergency) {
      if (lastEmergency.freezeSuperAdmins === true) {
        stopped = true;
        onInvalidated('frozen');
        return;
      }
      var invMs =
        lastEmergency.sessionsInvalidatedAt &&
        typeof lastEmergency.sessionsInvalidatedAt.toMillis === 'function'
          ? lastEmergency.sessionsInvalidatedAt.toMillis()
          : 0;
      if (invMs && authTimeMs && authTimeMs < invMs) {
        stopped = true;
        onInvalidated('session_revoked');
        return;
      }
    }

    if (lastAdmin) {
      if (lastAdmin.passwordWiped === true) {
        stopped = true;
        onInvalidated('password_wiped');
        return;
      }
      var userInvMs =
        lastAdmin.lastSessionRevokedAt &&
        typeof lastAdmin.lastSessionRevokedAt.toMillis === 'function'
          ? lastAdmin.lastSessionRevokedAt.toMillis()
          : 0;
      if (userInvMs && authTimeMs && authTimeMs < userInvMs) {
        stopped = true;
        onInvalidated('session_revoked');
      }
    }
  }

  var unsubEmergency = onSnapshot(
    doc(db, 'system_meta', 'emergency_state'),
    function (snap) {
      lastEmergency = snap.exists() ? snap.data() : null;
      evaluate();
    },
    function () {}
  );

  var unsubAdmin = onSnapshot(
    doc(db, 'admins', uid),
    function (snap) {
      if (!snap.exists()) {
        if (!stopped) {
          stopped = true;
          onInvalidated('revoked');
        }
        return;
      }
      lastAdmin = snap.data();
      evaluate();
    },
    function () {}
  );

  return function () {
    stopped = true;
    unsubEmergency();
    unsubAdmin();
  };
}

function getSecondaryStaffAuth() {
  var secondaryApp =
    getApps().find(function (a) {
      return a.name === 'staffCreator';
    }) || initializeApp(firebaseConfig, 'staffCreator');
  return getAuth(secondaryApp);
}

function buildUniqueAliasEmail(cleanUsername) {
  var suffix = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  var prefix = cleanUsername.slice(0, 48);
  return prefix + '.' + suffix + INTERNAL_AUTH_DOMAIN;
}

export async function createStaffAccount(username, password, role) {
  var currentAdmin = auth.currentUser;
  if (!currentAdmin) {
    throw new Error('Authentication required');
  }

  var cleanUsername = normalizeAndValidateUsername(username);
  if (typeof password !== 'string' || password.length < 8) {
    throw new Error('يجب أن تكون كلمة المرور 8 خانات على الأقل.');
  }

  var existingAdmins = await listStaffMembers();
  var duplicate = (existingAdmins || []).some(function (a) {
    return String(a.username || '').trim().toLowerCase() === cleanUsername;
  });
  if (duplicate) {
    throw new Error('اسم المستخدم هذا مسجل مسبقاً لحساب نشط، اختر اسماً آخر.');
  }

  var internalEmail = usernameToInternalEmail(cleanUsername);
  var secondaryAuth = getSecondaryStaffAuth();

  var newUid = '';
  try {
    try {
      var cred = await createUserWithEmailAndPassword(secondaryAuth, internalEmail, password);
      newUid = cred.user.uid;
    } catch (authErr) {
      if (authErr && authErr.code === 'auth/email-already-in-use') {
        internalEmail = buildUniqueAliasEmail(cleanUsername);
        var fallbackCred = await createUserWithEmailAndPassword(secondaryAuth, internalEmail, password);
        newUid = fallbackCred.user.uid;
      } else {
        throw authErr;
      }
    }
  } finally {
    await signOut(secondaryAuth).catch(function () {});
  }

  var nextRole = role === 'super_admin' ? 'super_admin' : 'admin';
  var path = 'admins/' + newUid;
  var batch = writeBatch(db);
  batch.set(doc(db, 'admins', newUid), {
    uid: newUid,
    username: cleanUsername,
    email: internalEmail,
    role: nextRole,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'staff_login_aliases', cleanUsername), {
    username: cleanUsername,
    authEmail: internalEmail,
    uid: newUid,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return { uid: newUid, username: cleanUsername };
}

export async function editStaffAccountByRoot(targetAdmin, updates) {
  var currentRoot = auth.currentUser;
  if (!currentRoot) {
    throw new Error('Authentication required');
  }
  if (!targetAdmin || !targetAdmin.uid) {
    throw new Error('بيانات الحساب المستهدف غير مكتملة.');
  }

  var oldUid = String(targetAdmin.uid);
  var oldUsername = String(targetAdmin.username || '').trim().toLowerCase();
  var cleanNewUsername = normalizeAndValidateUsername(updates && updates.username ? updates.username : oldUsername);
  var nextRole = updates && updates.role === 'super_admin' ? 'super_admin' : 'admin';
  var newPassword = updates && typeof updates.password === 'string' ? updates.password : '';

  if (cleanNewUsername === oldUsername && !newPassword) {
    var rolePath = 'admins/' + oldUid;
    try {
      await updateDoc(doc(db, 'admins', oldUid), {
        role: nextRole,
        updatedAt: serverTimestamp(),
      });
      return {
        uid: oldUid,
        username: cleanNewUsername,
        role: nextRole,
        credentialsChanged: false,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, rolePath);
    }
  }

  if (newPassword.length < 8) {
    throw new Error('عند تعديل اسم المستخدم أو كلمة المرور، يجب إدخال كلمة مرور جديدة من 8 خانات على الأقل.');
  }

  var existingAdmins = await listStaffMembers();
  var conflict = (existingAdmins || []).some(function (a) {
    return a.uid !== oldUid && String(a.username || '').trim().toLowerCase() === cleanNewUsername;
  });
  if (conflict) {
    throw new Error('اسم المستخدم الجديد مستخدم بالفعل من قِبل حساب أدمن آخر.');
  }

  var secondaryAuth = getSecondaryStaffAuth();
  var authEmail =
    cleanNewUsername !== oldUsername
      ? usernameToInternalEmail(cleanNewUsername)
      : buildUniqueAliasEmail(cleanNewUsername);

  var newUid = '';
  try {
    try {
      var cred = await createUserWithEmailAndPassword(secondaryAuth, authEmail, newPassword);
      newUid = cred.user.uid;
    } catch (authErr) {
      if (authErr && authErr.code === 'auth/email-already-in-use') {
        authEmail = buildUniqueAliasEmail(cleanNewUsername);
        var retryCred = await createUserWithEmailAndPassword(secondaryAuth, authEmail, newPassword);
        newUid = retryCred.user.uid;
      } else {
        throw authErr;
      }
    }
  } finally {
    await signOut(secondaryAuth).catch(function () {});
  }

  var batch = writeBatch(db);
  batch.set(doc(db, 'admins', newUid), {
    uid: newUid,
    username: cleanNewUsername,
    email: authEmail,
    role: nextRole,
    passwordWiped: false,
    mustChangePassword: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'staff_login_aliases', cleanNewUsername), {
    username: cleanNewUsername,
    authEmail: authEmail,
    uid: newUid,
    updatedAt: serverTimestamp(),
  });
  batch.delete(doc(db, 'admins', oldUid));
  if (oldUsername && oldUsername !== cleanNewUsername) {
    batch.delete(doc(db, 'staff_login_aliases', oldUsername));
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'admins/' + newUid);
  }

  return {
    uid: newUid,
    username: cleanNewUsername,
    role: nextRole,
    credentialsChanged: true,
  };
}

export async function changeMyPassword(newPassword) {
  var user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required');
  }
  if (typeof newPassword !== 'string' || newPassword.length < 8) {
    throw new Error('يجب أن تكون كلمة المرور الجديدة 8 خانات على الأقل.');
  }
  return updatePassword(user, newPassword);
}

export async function listStaffMembers() {
  var path = 'admins';
  try {
    var adminsSnap = await getDocs(query(collection(db, path), limit(50)));
    return adminsSnap.docs.map(function (d) {
      return d.data();
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateStaffRole(uid, role) {
  var path = 'admins/' + uid;
  try {
    await updateDoc(doc(db, 'admins', uid), {
      role: role === 'super_admin' ? 'super_admin' : 'admin',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function revokeStaffMember(uid, username) {
  var path = 'admins/' + uid;
  try {
    var batch = writeBatch(db);
    batch.delete(doc(db, 'admins', uid));
    var cleanUsername = String(username || '').trim().toLowerCase();
    if (/^[a-z0-9._-]{3,64}$/.test(cleanUsername)) {
      batch.delete(doc(db, 'staff_login_aliases', cleanUsername));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadRemoteCalculatorConfig() {
  var path = 'config/calculator';
  try {
    var snap = await getDoc(doc(db, 'config', 'calculator'));
    if (snap.exists()) {
      return snap.data();
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

function sanitizeLinkUrl(raw) {
  var val = String(raw || '').trim();
  if (!val) return '';
  if (/^(javascript|data|vbscript|file):/i.test(val)) {
    return '';
  }
  if (/^https?:\/\//i.test(val)) {
    return val.slice(0, 400);
  }
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(val)) {
    return ('https://' + val).slice(0, 400);
  }
  return '';
}

function sanitizeImageChoice(imageKey, customImageUrl) {
  var allowedKeys = { eng: true, tasharak: true, custom: true, none: true };
  var cleanKey = allowedKeys[imageKey] ? imageKey : 'eng';
  var cleanCustom = cleanKey === 'custom' ? sanitizeLinkUrl(customImageUrl) : '';
  return { imageKey: cleanKey, customImageUrl: cleanCustom };
}

function buildCleanConfigPayload(configData) {
  var rawLinks = Array.isArray(configData.socialLinks) ? configData.socialLinks.slice(0, 20) : [];
  var cleanLinks = rawLinks
    .map(function (item, idx) {
      if (!item || typeof item !== 'object') return null;
      var url = sanitizeLinkUrl(item.url);
      if (!url) return null;
      var imgInfo = sanitizeImageChoice(item.imageKey, item.customImageUrl);
      var allowedPlatforms = {
        facebook: true,
        instagram: true,
        telegram: true,
        whatsapp: true,
        youtube: true,
        tiktok: true,
        x: true,
        linkedin: true,
        globe: true,
      };
      return {
        id: String(item.id || 'link_' + idx).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'link_' + idx,
        title: String(item.title || 'صفحة رسمية').trim().slice(0, 100),
        subtitle: String(item.subtitle || '').trim().slice(0, 120),
        url: url,
        platform: allowedPlatforms[item.platform] ? item.platform : 'globe',
        imageKey: imgInfo.imageKey,
        customImageUrl: imgInfo.customImageUrl,
      };
    })
    .filter(Boolean);

  var rawLayout = configData.layout && typeof configData.layout === 'object' ? configData.layout : {};
  var allowedSections = {
    disclaimer: true,
    calculator: true,
    eligibility: true,
    contact_us: true,
    social_links: true,
  };
  var cleanSectionOrder = Array.isArray(rawLayout.sectionOrder)
    ? rawLayout.sectionOrder.filter(function (s) {
        return allowedSections[s];
      })
    : [];
  ['disclaimer', 'calculator', 'eligibility', 'contact_us', 'social_links'].forEach(function (defId) {
    if (cleanSectionOrder.indexOf(defId) === -1) {
      cleanSectionOrder.push(defId);
    }
  });
  var cleanHiddenSections = Array.isArray(rawLayout.hiddenSections)
    ? rawLayout.hiddenSections.filter(function (s) {
        return allowedSections[s];
      })
    : [];
  var cleanQuestionOrder = Array.isArray(rawLayout.questionOrder)
    ? rawLayout.questionOrder
        .map(function (q) {
          return String(q || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
        })
        .filter(Boolean)
        .slice(0, 20)
    : [];

  var cleanLayout = {
    sectionOrder: cleanSectionOrder,
    hiddenSections: cleanHiddenSections,
    calculatorSideOrder: rawLayout.calculatorSideOrder === 'result_first' ? 'result_first' : 'form_first',
    questionOrder: cleanQuestionOrder,
    headerAlign: rawLayout.headerAlign === 'center' ? 'center' : 'right',
    containerWidth:
      rawLayout.containerWidth === 'compact' || rawLayout.containerWidth === 'wide'
        ? rawLayout.containerWidth
        : 'standard',
    showWatermark: rawLayout.showWatermark !== false,
    showFooterLogos: rawLayout.showFooterLogos !== false,
  };

  var rawMeta = configData.meta && typeof configData.meta === 'object' ? configData.meta : {};
  var cleanMeta = Object.assign({}, rawMeta);
  if ('calculatorLinkUrl' in cleanMeta) {
    cleanMeta.calculatorLinkUrl = sanitizeLinkUrl(cleanMeta.calculatorLinkUrl);
  }
  if ('contactEmail' in cleanMeta) {
    var rawEmail = String(cleanMeta.contactEmail || '').trim().toLowerCase().slice(0, 200);
    cleanMeta.contactEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) ? rawEmail : '';
  }
  if ('contactSourceTag' in cleanMeta) {
    cleanMeta.contactSourceTag =
      String(cleanMeta.contactSourceTag || '').trim().slice(0, 120) || 'حاسبة نقاط القروض والمنح';
  }
  if ('contactTitle' in cleanMeta) {
    cleanMeta.contactTitle = String(cleanMeta.contactTitle || '').trim().slice(0, 140);
  }
  if ('contactSubtitle' in cleanMeta) {
    cleanMeta.contactSubtitle = String(cleanMeta.contactSubtitle || '').trim().slice(0, 300);
  }
  Object.keys(cleanMeta).forEach(function (mKey) {
    if (typeof cleanMeta[mKey] === 'string') {
      cleanMeta[mKey] = cleanMeta[mKey].slice(0, 1000);
    }
  });

  return {
    meta: cleanMeta,
    foreignGeoPoints:
      typeof configData.foreignGeoPoints === 'number' ? configData.foreignGeoPoints : null,
    foreignIncompleteMessage: String(configData.foreignIncompleteMessage || '').slice(0, 300),
    regions: Array.isArray(configData.regions) ? configData.regions.slice(0, 10) : [],
    institutions: Array.isArray(configData.institutions)
      ? configData.institutions.slice(0, 100)
      : [],
    scoring: configData.scoring || {},
    eligibilityConditions: Array.isArray(configData.eligibilityConditions)
      ? configData.eligibilityConditions.slice(0, 40)
      : [],
    socialLinks: cleanLinks,
    layout: cleanLayout,
  };
}

function getActorUsername(user) {
  var raw = user && user.email ? user.email.split('@')[0] : 'admin';
  var clean = String(raw || 'admin').slice(0, 64);
  return clean.length >= 3 ? clean : 'admin_user';
}

export async function saveRemoteCalculatorConfig(configData) {
  var user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required');
  }
  var path = 'config/calculator';
  var payload = Object.assign(buildCleanConfigPayload(configData), {
    updatedByUid: user.uid,
    updatedAt: serverTimestamp(),
  });

  try {
    await setDoc(doc(db, 'config', 'calculator'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveConfigWithSnapshotAndAudit(opts) {
  var user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required');
  }
  var isRootActor = Boolean(opts && opts.isRootActor);
  var actorUsername = isRootActor ? 'system_backup' : getActorUsername(user);
  var snapshotId = generateDocId('snap');
  var logId = generateDocId('log');
  var section = String((opts && opts.section) || 'إعدادات الحاسبة').slice(0, 120);
  var summary = String((opts && opts.summary) || 'تعديل إعدادات الحاسبة').slice(0, 600);
  var actionType = (opts && opts.actionType) || 'config_update';

  var liveDocData = null;
  try {
    var existingSnap = await getDoc(doc(db, 'config', 'calculator'));
    if (existingSnap.exists()) {
      liveDocData = existingSnap.data();
    }
  } catch (e) {}

  var prevPayload = buildCleanConfigPayload(liveDocData || opts.previousConfig || opts.nextConfig);
  var nextClean = buildCleanConfigPayload(opts.nextConfig);

  if (!isRootActor) {
    if (liveDocData && 'layout' in liveDocData) {
      nextClean.layout = liveDocData.layout;
      prevPayload.layout = liveDocData.layout;
    } else {
      delete nextClean.layout;
      delete prevPayload.layout;
    }
    var preservedEmail =
      liveDocData && liveDocData.meta && typeof liveDocData.meta.contactEmail === 'string'
        ? liveDocData.meta.contactEmail
        : '';
    nextClean.meta = Object.assign({}, nextClean.meta || {}, { contactEmail: preservedEmail });
    prevPayload.meta = Object.assign({}, prevPayload.meta || {}, { contactEmail: preservedEmail });
  }

  var nextPayload = Object.assign({}, nextClean, {
    updatedByUid: user.uid,
    updatedAt: serverTimestamp(),
  });

  // دائماً نحفظ النسخة التي كانت قبل التعديل/الحذف/الاستعادة لإمكانية الرجوع إليها بدقة
  var snapshotPayload = prevPayload;
  var snapshotSummary =
    actionType === 'config_update'
      ? ('نسخة ما قبل التعديل: ' + summary).slice(0, 400)
      : summary.slice(0, 400);

  var batch = writeBatch(db);
  batch.set(doc(db, 'config_snapshots', snapshotId), {
    snapshotId: snapshotId,
    actorUid: user.uid,
    actorUsername: actorUsername,
    section: section,
    summary: snapshotSummary,
    configData: snapshotPayload,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'config', 'calculator'), nextPayload);

  if (isRootActor) {
    batch.set(doc(db, 'root_audit_logs', logId), {
      logId: logId,
      actorUid: user.uid,
      section: section,
      summary: summary,
      createdAt: serverTimestamp(),
    });
  } else {
    batch.set(doc(db, 'admin_audit_logs', logId), {
      logId: logId,
      actorUid: user.uid,
      actorUsername: actorUsername,
      actionType: actionType,
      section: section,
      summary: summary,
      snapshotId: snapshotId,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return { snapshotId: snapshotId, logId: logId };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'config/calculator');
  }
}

export async function saveManualEmergencySnapshot(configData, summaryText) {
  var user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required');
  }
  var snapshotId = generateDocId('snap');
  var logId = generateDocId('log');
  var cleanPayload = buildCleanConfigPayload(configData);
  var summary = String(summaryText || 'نسخة طوارئ يدوية محفوظة بواسطة المالك').slice(0, 400);

  var batch = writeBatch(db);
  batch.set(doc(db, 'config_snapshots', snapshotId), {
    snapshotId: snapshotId,
    actorUid: user.uid,
    actorUsername: 'system_backup',
    section: 'نسخة طوارئ يدوية',
    summary: summary,
    configData: cleanPayload,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'root_audit_logs', logId), {
    logId: logId,
    actorUid: user.uid,
    section: 'النسخ الاحتياطي',
    summary: summary,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return snapshotId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'config_snapshots/' + snapshotId);
  }
}

export async function recordRootAuditLog(opts) {
  var user = auth.currentUser;
  if (!user) return null;
  var logId = generateDocId('rlog');
  var path = 'root_audit_logs/' + logId;
  try {
    await setDoc(doc(db, 'root_audit_logs', logId), {
      logId: logId,
      actorUid: user.uid,
      section: String((opts && opts.section) || 'بوابة الطوارئ').slice(0, 120),
      summary: String((opts && opts.summary) || 'إجراء طوارئ').slice(0, 600),
      createdAt: serverTimestamp(),
    });
    return logId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchRootAuditLogs() {
  var path = 'root_audit_logs';
  try {
    var q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(60));
    var snap = await getDocs(q);
    return snap.docs.map(function (d) {
      var data = d.data();
      var tsIso =
        data.createdAt && typeof data.createdAt.toDate === 'function'
          ? data.createdAt.toDate().toISOString()
          : new Date().toISOString();
      return Object.assign({}, data, { createdAtIso: tsIso });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function recordAdminAuditLog(opts) {
  var user = auth.currentUser;
  if (!user) {
    return null;
  }
  var logId = generateDocId('log');
  var path = 'admin_audit_logs/' + logId;
  var payload = {
    logId: logId,
    actorUid: user.uid,
    actorUsername: getActorUsername(user),
    actionType: (opts && opts.actionType) || 'config_update',
    section: String((opts && opts.section) || 'الإدارة').slice(0, 120),
    summary: String((opts && opts.summary) || 'إجراء إداري').slice(0, 600),
    createdAt: serverTimestamp(),
  };
  if (opts && opts.snapshotId) {
    payload.snapshotId = String(opts.snapshotId).slice(0, 128);
  }
  try {
    await setDoc(doc(db, 'admin_audit_logs', logId), payload);
    return logId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAdminAuditLogs() {
  var path = 'admin_audit_logs';
  try {
    var q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(60));
    var snap = await getDocs(q);
    return snap.docs.map(function (d) {
      var data = d.data();
      var tsIso =
        data.createdAt && typeof data.createdAt.toDate === 'function'
          ? data.createdAt.toDate().toISOString()
          : new Date().toISOString();
      return Object.assign({}, data, { createdAtIso: tsIso });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchConfigSnapshots() {
  var path = 'config_snapshots';
  try {
    var q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(25));
    var snap = await getDocs(q);
    return snap.docs.map(function (d) {
      var data = d.data();
      var tsIso =
        data.createdAt && typeof data.createdAt.toDate === 'function'
          ? data.createdAt.toDate().toISOString()
          : new Date().toISOString();
      return Object.assign({}, data, { createdAtIso: tsIso });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function recordAdminAccessLog(entry) {
  var user = auth.currentUser;
  if (!user || !entry || entry.actorRole === 'root_admin') {
    return null;
  }
  var logId = generateDocId('acc');
  var path = 'admin_access_logs/' + logId;
  var cleanCat =
    entry.deviceCategory === 'mobile' || entry.deviceCategory === 'tablet'
      ? entry.deviceCategory
      : 'desktop';

  var payload = {
    logId: logId,
    actorUid: user.uid,
    actorUsername: String(entry.actorUsername || getActorUsername(user)).slice(0, 64),
    actorRole: entry.actorRole === 'super_admin' ? 'super_admin' : 'admin',
    deviceCategory: cleanCat,
    deviceLabel: String(entry.deviceLabel || 'جهاز غير محدد').slice(0, 120),
    browserName: String(entry.browserName || 'متصفح غير محدد').slice(0, 80),
    screenResolution: String(entry.screenResolution || '').slice(0, 40),
    timezone: String(entry.timezone || '').slice(0, 80),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'admin_access_logs', logId), payload);
    return logId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAdminAccessLogs() {
  var path = 'admin_access_logs';
  try {
    var q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(80));
    var snap = await getDocs(q);
    return snap.docs.map(function (d) {
      var data = d.data();
      var tsIso =
        data.createdAt && typeof data.createdAt.toDate === 'function'
          ? data.createdAt.toDate().toISOString()
          : new Date().toISOString();
      return Object.assign({}, data, { createdAtIso: tsIso });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteAdminAccessLogs(mode) {
  var user = auth.currentUser;
  if (!user) throw new Error('Authentication required');
  var path = 'admin_access_logs';
  try {
    var snap = await getDocs(query(collection(db, path), limit(250)));
    if (snap.empty) return 0;

    var targets = snap.docs.filter(function (d) {
      if (mode === 'all') return true;
      var data = d.data() || {};
      return (
        'latitude' in data ||
        'longitude' in data ||
        'accuracyMeters' in data ||
        'locationStatus' in data ||
        data.stage === 'gate_verified' ||
        !data.actorUsername
      );
    });
    if (!targets.length) return 0;

    var batch = writeBatch(db);
    targets.slice(0, 200).forEach(function (d) {
      batch.delete(d.ref);
    });
    await batch.commit();
    return Math.min(targets.length, 200);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recordAnalyticsEvent(eventPayload) {
  var eventId = generateDocId('ev');
  var path = 'analytics_events/' + eventId;
  var cleanPayload = {
    eventType: eventPayload.eventType,
    device: eventPayload.device,
    visitorKey: String(eventPayload.visitorKey || '')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 64),
    createdAt: serverTimestamp(),
  };

  if (cleanPayload.visitorKey.length < 8) {
    cleanPayload.visitorKey = (cleanPayload.visitorKey + 'visitor00').slice(0, 16);
  }

  var strFields = [
    'certificateType',
    'institutionType',
    'institutionName',
    'branchName',
    'studentStatus',
    'majorType',
    'district',
    'governorate',
    'region',
    'siblingsCount',
    'hasAid',
    'humanitarianLabel',
  ];

  strFields.forEach(function (f) {
    if (typeof eventPayload[f] === 'string' && eventPayload[f].length > 0) {
      var limitLen = f === 'district' || f === 'governorate' || f === 'region' ? 100 : 200;
      cleanPayload[f] = eventPayload[f].slice(0, limitLen);
    }
  });

  if (typeof eventPayload.gpa === 'number' && Number.isFinite(eventPayload.gpa)) {
    cleanPayload.gpa = eventPayload.gpa;
  }
  if (typeof eventPayload.totalScore === 'number' && Number.isFinite(eventPayload.totalScore)) {
    cleanPayload.totalScore = eventPayload.totalScore;
  }
  if (typeof eventPayload.baseScore === 'number' && Number.isFinite(eventPayload.baseScore)) {
    cleanPayload.baseScore = eventPayload.baseScore;
  }
  if (typeof eventPayload.isGeoMissing === 'boolean') {
    cleanPayload.isGeoMissing = eventPayload.isGeoMissing;
  }

  try {
    await setDoc(doc(db, 'analytics_events', eventId), cleanPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

async function countByField(field, value) {
  var path = 'analytics_events';
  try {
    var q = query(collection(db, path), where(field, '==', value));
    var snap = await getCountFromServer(q);
    return snap.data().count;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function aggregateAnalyticsDocs(docs) {
  var uniqueVisitors = {};
  var devices = { mobile: 0, desktop: 0 };
  var byInstitution = {};
  var byGovernorate = {};
  var byHumanitarian = {};
  var byInstitutionType = { university: 0, college: 0 };
  var byStudentStatus = { freshman: 0, continuing: 0 };
  var byCertificate = { jordanian: 0, non_jordanian: 0 };
  var byAid = { yes: 0, no: 0 };
  var bySiblings = { none: 0, '1': 0, '2': 0, '3plus': 0 };
  var actions = { print: 0, download: 0, reset: 0, eligibility: 0 };
  var totalVisits = 0;
  var totalCalculateClicks = 0;
  var successfulCalculations = 0;
  var failedCalculations = 0;
  var minMs = null;
  var maxMs = null;

  var scoreStats = {
    sum: 0,
    count: 0,
    min: null,
    max: null,
    buckets: {
      under400: 0,
      from400to599: 0,
      from600to799: 0,
      from800to1000: 0,
      above1000: 0,
    },
  };
  var recentLogs = [];

  docs.forEach(function (d) {
    var data = typeof d.data === 'function' ? d.data() : d;
    var evMs =
      data.createdAt && typeof data.createdAt.toMillis === 'function'
        ? data.createdAt.toMillis()
        : typeof data.createdAtMs === 'number'
        ? data.createdAtMs
        : null;
    if (evMs !== null) {
      minMs = minMs === null ? evMs : Math.min(minMs, evMs);
      maxMs = maxMs === null ? evMs : Math.max(maxMs, evMs);
    }

    if (data.visitorKey) {
      uniqueVisitors[data.visitorKey] = true;
    }

    if (data.eventType === 'visit') {
      totalVisits += 1;
      if (data.device === 'mobile') devices.mobile += 1;
      else if (data.device === 'desktop') devices.desktop += 1;
    } else if (data.eventType === 'calc_start') {
      totalCalculateClicks += 1;
    } else if (data.eventType === 'calc_error') {
      failedCalculations += 1;
    } else if (data.eventType === 'print') {
      actions.print += 1;
    } else if (data.eventType === 'download') {
      actions.download += 1;
    } else if (data.eventType === 'reset') {
      actions.reset += 1;
    } else if (data.eventType === 'eligibility') {
      actions.eligibility += 1;
    } else if (data.eventType === 'calc_success') {
      successfulCalculations += 1;
      if (data.institutionType === 'university') byInstitutionType.university += 1;
      else if (data.institutionType === 'college') byInstitutionType.college += 1;

      if (data.studentStatus === 'freshman') byStudentStatus.freshman += 1;
      else if (data.studentStatus === 'continuing') byStudentStatus.continuing += 1;

      if (data.certificateType === 'jordanian') byCertificate.jordanian += 1;
      else if (data.certificateType === 'non_jordanian') byCertificate.non_jordanian += 1;

      if (data.hasAid === 'yes') byAid.yes += 1;
      else if (data.hasAid === 'no') byAid.no += 1;

      if (data.siblingsCount && Object.prototype.hasOwnProperty.call(bySiblings, data.siblingsCount)) {
        bySiblings[data.siblingsCount] += 1;
      }

      if (data.institutionName) {
        byInstitution[data.institutionName] = (byInstitution[data.institutionName] || 0) + 1;
      }
      if (data.governorate) {
        byGovernorate[data.governorate] = (byGovernorate[data.governorate] || 0) + 1;
      }
      if (data.humanitarianLabel) {
        byHumanitarian[data.humanitarianLabel] =
          (byHumanitarian[data.humanitarianLabel] || 0) + 1;
      }
      if (typeof data.totalScore === 'number' && !data.isGeoMissing) {
        var s = data.totalScore;
        scoreStats.sum += s;
        scoreStats.count += 1;
        scoreStats.min = scoreStats.min === null ? s : Math.min(scoreStats.min, s);
        scoreStats.max = scoreStats.max === null ? s : Math.max(scoreStats.max, s);
        if (s < 400) scoreStats.buckets.under400 += 1;
        else if (s < 600) scoreStats.buckets.from400to599 += 1;
        else if (s < 800) scoreStats.buckets.from600to799 += 1;
        else if (s <= 1000) scoreStats.buckets.from800to1000 += 1;
        else scoreStats.buckets.above1000 += 1;
      }
      if (recentLogs.length < 25) {
        var tsIso =
          evMs !== null ? new Date(evMs).toISOString() : new Date().toISOString();
        recentLogs.push({
          timestamp: tsIso,
          district: data.district || 'غير محدد',
          institutionName: data.institutionName || '',
          studentStatus: data.studentStatus || 'freshman',
          gpa: typeof data.gpa === 'number' ? data.gpa : 0,
          total: typeof data.totalScore === 'number' ? data.totalScore : 0,
          isGeoMissing: Boolean(data.isGeoMissing),
        });
      }
    }
  });

  return {
    totalVisits: totalVisits,
    uniqueVisitorsCount: Object.keys(uniqueVisitors).length,
    sessionsCount: totalVisits,
    devices: devices,
    totalCalculateClicks: totalCalculateClicks,
    successfulCalculations: successfulCalculations,
    failedCalculations: failedCalculations,
    actions: actions,
    byInstitutionType: byInstitutionType,
    byStudentStatus: byStudentStatus,
    byCertificate: byCertificate,
    byAid: byAid,
    bySiblings: bySiblings,
    byInstitution: byInstitution,
    byGovernorate: byGovernorate,
    byHumanitarian: byHumanitarian,
    scoreStats: scoreStats,
    recentLogs: recentLogs,
    periodStartIso: minMs !== null ? new Date(minMs).toISOString() : new Date().toISOString(),
    periodEndIso: maxMs !== null ? new Date(maxMs).toISOString() : new Date().toISOString(),
  };
}

function buildRangeBounds(rangeOpts) {
  var preset = (rangeOpts && rangeOpts.preset) || 'all';
  var now = new Date();
  if (preset === 'week') {
    var startW = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    return { preset: 'week', startDate: startW, endDate: now, label: 'آخر 7 أيام' };
  }
  if (preset === 'month') {
    var startM = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    return { preset: 'month', startDate: startM, endDate: now, label: 'آخر 30 يوماً' };
  }
  if (preset === 'custom') {
    var fromStr = rangeOpts && rangeOpts.fromDate ? String(rangeOpts.fromDate).trim() : '';
    var toStr = rangeOpts && rangeOpts.toDate ? String(rangeOpts.toDate).trim() : '';
    var startC = fromStr ? new Date(fromStr + 'T00:00:00') : null;
    var endC = toStr ? new Date(toStr + 'T23:59:59.999') : null;
    if (startC && Number.isNaN(startC.getTime())) startC = null;
    if (endC && Number.isNaN(endC.getTime())) endC = null;
    var lbl =
      (fromStr || 'البداية') + ' ← ' + (toStr || 'الآن');
    return { preset: 'custom', startDate: startC, endDate: endC, label: 'فترة مخصصة: ' + lbl };
  }
  return { preset: 'all', startDate: null, endDate: null, label: 'منذ الإطلاق' };
}

export async function fetchAdminAnalytics(rangeOpts) {
  var path = 'analytics_events';
  var bounds = buildRangeBounds(rangeOpts);
  try {
    if (bounds.preset !== 'all') {
      var constraints = [];
      if (bounds.startDate) {
        constraints.push(where('createdAt', '>=', Timestamp.fromDate(bounds.startDate)));
      }
      if (bounds.endDate) {
        constraints.push(where('createdAt', '<=', Timestamp.fromDate(bounds.endDate)));
      }
      constraints.push(orderBy('createdAt', 'desc'));
      constraints.push(limit(2500));

      var rangeQ = query.apply(null, [collection(db, path)].concat(constraints));
      var rangeSnap = await getDocs(rangeQ);
      var rangeAgg = aggregateAnalyticsDocs(rangeSnap.docs);
      rangeAgg.periodLabel = bounds.label;
      if (bounds.startDate) rangeAgg.periodStartIso = bounds.startDate.toISOString();
      if (bounds.endDate) rangeAgg.periodEndIso = bounds.endDate.toISOString();
      return rangeAgg;
    }

    var counts = await Promise.all([
      countByField('eventType', 'visit'),
      countByField('eventType', 'calc_start'),
      countByField('eventType', 'calc_success'),
      countByField('eventType', 'calc_error'),
      countByField('eventType', 'print'),
      countByField('eventType', 'download'),
      countByField('eventType', 'reset'),
      countByField('eventType', 'eligibility'),
      countByField('institutionType', 'university'),
      countByField('institutionType', 'college'),
      countByField('studentStatus', 'freshman'),
      countByField('studentStatus', 'continuing'),
      countByField('certificateType', 'jordanian'),
      countByField('certificateType', 'non_jordanian'),
      countByField('hasAid', 'yes'),
      countByField('hasAid', 'no'),
      countByField('siblingsCount', 'none'),
      countByField('siblingsCount', '1'),
      countByField('siblingsCount', '2'),
      countByField('siblingsCount', '3plus'),
    ]);

    var recentQ = query(collection(db, path), orderBy('createdAt', 'desc'), limit(450));
    var recentSnap = await getDocs(recentQ);
    var sampleAgg = aggregateAnalyticsDocs(recentSnap.docs);

    return {
      totalVisits: counts[0],
      uniqueVisitorsCount: sampleAgg.uniqueVisitorsCount,
      sessionsCount: counts[0],
      devices: sampleAgg.devices,
      totalCalculateClicks: counts[1],
      successfulCalculations: counts[2],
      failedCalculations: counts[3],
      actions: {
        print: counts[4],
        download: counts[5],
        reset: counts[6],
        eligibility: counts[7],
      },
      byInstitutionType: { university: counts[8], college: counts[9] },
      byStudentStatus: { freshman: counts[10], continuing: counts[11] },
      byCertificate: { jordanian: counts[12], non_jordanian: counts[13] },
      byAid: { yes: counts[14], no: counts[15] },
      bySiblings: {
        none: counts[16],
        '1': counts[17],
        '2': counts[18],
        '3plus': counts[19],
      },
      byInstitution: sampleAgg.byInstitution,
      byGovernorate: sampleAgg.byGovernorate,
      byHumanitarian: sampleAgg.byHumanitarian,
      scoreStats: sampleAgg.scoreStats,
      recentLogs: sampleAgg.recentLogs,
      periodLabel: bounds.label,
      periodStartIso: sampleAgg.periodStartIso,
      periodEndIso: sampleAgg.periodEndIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function serializeEventForBackup(docSnap) {
  var d = docSnap.data();
  var out = {
    eventType: d.eventType || 'visit',
    device: d.device || 'desktop',
    visitorKey: d.visitorKey || 'v_backup_01',
    createdAtMs:
      d.createdAt && typeof d.createdAt.toMillis === 'function'
        ? d.createdAt.toMillis()
        : Date.now(),
  };
  [
    'certificateType',
    'institutionType',
    'institutionName',
    'branchName',
    'studentStatus',
    'majorType',
    'district',
    'governorate',
    'region',
    'siblingsCount',
    'hasAid',
    'humanitarianLabel',
  ].forEach(function (k) {
    if (typeof d[k] === 'string' && d[k].length > 0) out[k] = d[k];
  });
  if (typeof d.gpa === 'number') out.gpa = d.gpa;
  if (typeof d.totalScore === 'number') out.totalScore = d.totalScore;
  if (typeof d.baseScore === 'number') out.baseScore = d.baseScore;
  if (typeof d.isGeoMissing === 'boolean') out.isGeoMissing = d.isGeoMissing;
  return out;
}

export async function saveManualAnalyticsSnapshot(reasonText, isRootActor) {
  var user = auth.currentUser;
  if (!user) throw new Error('Authentication required');
  var snapId = generateDocId('asnap');
  var fullSummary = await fetchAdminAnalytics({ preset: 'all' });
  var rawSnap = await getDocs(
    query(collection(db, 'analytics_events'), orderBy('createdAt', 'desc'), limit(250))
  );
  var eventsBackup = rawSnap.docs.map(serializeEventForBackup);
  var minMs = null;
  var maxMs = null;
  eventsBackup.forEach(function (ev) {
    minMs = minMs === null ? ev.createdAtMs : Math.min(minMs, ev.createdAtMs);
    maxMs = maxMs === null ? ev.createdAtMs : Math.max(maxMs, ev.createdAtMs);
  });

  await setDoc(doc(db, 'analytics_snapshots', snapId), {
    snapshotId: snapId,
    actorUid: user.uid,
    actorUsername: isRootActor ? 'system_backup' : getActorUsername(user),
    reason: String(reasonText || 'نسخة احتياطية يدوية للتحليلات').slice(0, 300),
    periodStartIso: minMs ? new Date(minMs).toISOString() : fullSummary.periodStartIso,
    periodEndIso: maxMs ? new Date(maxMs).toISOString() : fullSummary.periodEndIso,
    eventCount: eventsBackup.length,
    summary: fullSummary,
    eventsBackup: eventsBackup,
    createdAt: serverTimestamp(),
  });
  return snapId;
}

export async function fetchAnalyticsSnapshots() {
  var path = 'analytics_snapshots';
  try {
    var q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(30));
    var snap = await getDocs(q);
    return snap.docs.map(function (d) {
      var data = d.data();
      var tsIso =
        data.createdAt && typeof data.createdAt.toDate === 'function'
          ? data.createdAt.toDate().toISOString()
          : new Date().toISOString();
      return Object.assign({}, data, { createdAtIso: tsIso });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function restoreAnalyticsSnapshot(snapshot) {
  var user = auth.currentUser;
  if (!user) throw new Error('Authentication required');
  var events = Array.isArray(snapshot && snapshot.eventsBackup) ? snapshot.eventsBackup : [];
  if (!events.length) {
    throw new Error('هذه النسخة تحتوي على ملخص رقمي فقط ولا تتضمن أحداثاً خام للاستعادة.');
  }
  var batch = writeBatch(db);
  events.slice(0, 250).forEach(function (ev) {
    var evId = generateDocId('ev');
    var payload = {
      eventType: ev.eventType || 'visit',
      device: ev.device || 'desktop',
      visitorKey: String(ev.visitorKey || 'v_restored_01')
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 64),
      createdAt:
        typeof ev.createdAtMs === 'number'
          ? Timestamp.fromMillis(ev.createdAtMs)
          : serverTimestamp(),
    };
    if (payload.visitorKey.length < 8) {
      payload.visitorKey = (payload.visitorKey + 'restored0').slice(0, 16);
    }
    [
      'certificateType',
      'institutionType',
      'institutionName',
      'branchName',
      'studentStatus',
      'majorType',
      'district',
      'governorate',
      'region',
      'siblingsCount',
      'hasAid',
      'humanitarianLabel',
    ].forEach(function (k) {
      if (typeof ev[k] === 'string' && ev[k].length > 0) payload[k] = ev[k].slice(0, 200);
    });
    if (typeof ev.gpa === 'number') payload.gpa = ev.gpa;
    if (typeof ev.totalScore === 'number') payload.totalScore = ev.totalScore;
    if (typeof ev.baseScore === 'number') payload.baseScore = ev.baseScore;
    if (typeof ev.isGeoMissing === 'boolean') payload.isGeoMissing = ev.isGeoMissing;
    batch.set(doc(db, 'analytics_events', evId), payload);
  });

  var rlogId = generateDocId('rlog');
  batch.set(doc(db, 'root_audit_logs', rlogId), {
    logId: rlogId,
    actorUid: user.uid,
    section: 'نسخ التحليلات',
    summary:
      'استعادة نسخة احتياطية للتحليلات (' +
      events.length +
      ' حدث) للفترة: ' +
      String(snapshot.periodStartIso || '').slice(0, 10) +
      ' ← ' +
      String(snapshot.periodEndIso || '').slice(0, 10),
    createdAt: serverTimestamp(),
  });

  await batch.commit();
  return events.length;
}

export async function clearRemoteAnalyticsBatch(isRootActor) {
  var user = auth.currentUser;
  if (!user) throw new Error('Authentication required');
  var path = 'analytics_events';
  try {
    var snap = await getDocs(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(200))
    );
    if (snap.empty) return { deletedCount: 0, snapshotId: null };

    var fullSummary = await fetchAdminAnalytics({ preset: 'all' });
    var eventsBackup = snap.docs.map(serializeEventForBackup);
    var minMs = null;
    var maxMs = null;
    eventsBackup.forEach(function (ev) {
      minMs = minMs === null ? ev.createdAtMs : Math.min(minMs, ev.createdAtMs);
      maxMs = maxMs === null ? ev.createdAtMs : Math.max(maxMs, ev.createdAtMs);
    });

    var snapId = generateDocId('asnap');
    var batch = writeBatch(db);
    batch.set(doc(db, 'analytics_snapshots', snapId), {
      snapshotId: snapId,
      actorUid: user.uid,
      actorUsername: isRootActor ? 'system_backup' : getActorUsername(user),
      reason: isRootActor
        ? 'نسخة احتياطية تلقائية قبل المسح من المالك'
        : 'نسخة احتياطية تلقائية قبل تصفير التحليلات من السوبر أدمن',
      periodStartIso: minMs ? new Date(minMs).toISOString() : fullSummary.periodStartIso,
      periodEndIso: maxMs ? new Date(maxMs).toISOString() : fullSummary.periodEndIso,
      eventCount: eventsBackup.length,
      summary: fullSummary,
      eventsBackup: eventsBackup,
      createdAt: serverTimestamp(),
    });

    snap.docs.forEach(function (d) {
      batch.delete(d.ref);
    });
    await batch.commit();
    return { deletedCount: snap.size, snapshotId: snapId };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function submitContactMessage(msgInput) {
  var msgId = generateDocId('msg');
  var path = 'contact_messages/' + msgId;
  var senderName = String((msgInput && msgInput.senderName) || '').trim().slice(0, 100);
  var senderContact = String((msgInput && msgInput.senderContact) || '').trim().slice(0, 160);
  var subject = String((msgInput && msgInput.subject) || '').trim().slice(0, 140);
  var message = String((msgInput && msgInput.message) || '').trim().slice(0, 1500);
  var sourceTag =
    String((msgInput && msgInput.sourceTag) || '').trim().slice(0, 120) || 'حاسبة نقاط القروض والمنح';
  var rawTarget = String((msgInput && msgInput.targetEmail) || '').trim().toLowerCase().slice(0, 200);
  var targetEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawTarget) ? rawTarget : '';
  var device = msgInput && msgInput.device === 'mobile' ? 'mobile' : 'desktop';

  var payload = {
    msgId: msgId,
    senderName: senderName,
    senderContact: senderContact,
    subject: subject,
    message: message,
    sourceTag: sourceTag,
    targetEmail: targetEmail,
    device: device,
    status: 'new',
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'contact_messages', msgId), payload);
    return msgId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchContactMessages() {
  var path = 'contact_messages';
  try {
    var q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    var snap = await getDocs(q);
    return snap.docs.map(function (d) {
      return d.data();
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateContactMessageStatus(msgId, status) {
  var path = 'contact_messages/' + msgId;
  var allowed = status === 'read' || status === 'archived' ? status : 'new';
  try {
    await updateDoc(doc(db, 'contact_messages', msgId), { status: allowed });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteContactMessage(msgId) {
  var path = 'contact_messages/' + msgId;
  try {
    await deleteDoc(doc(db, 'contact_messages', msgId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

if (typeof window !== 'undefined') {
  window.GRANTS_FIREBASE = {
    OperationType: OperationType,
    handleFirestoreError: handleFirestoreError,
    formatAuthErrorArabic: formatAuthErrorArabic,
    reauthenticateCurrentUser: reauthenticateCurrentUser,
    isSystemBootstrapped: isSystemBootstrapped,
    bootstrapFirstSuperAdmin: bootstrapFirstSuperAdmin,
    isRootBootstrapped: isRootBootstrapped,
    bootstrapRootAdmin: bootstrapRootAdmin,
    signInWithUsernamePassword: signInWithUsernamePassword,
    signInRootWithUsernamePassword: signInRootWithUsernamePassword,
    resetRootAccountSlot: resetRootAccountSlot,
    logOut: logOut,
    subscribeAuth: subscribeAuth,
    resolveUserProfile: resolveUserProfile,
    resolveRootProfile: resolveRootProfile,
    loadEmergencyState: loadEmergencyState,
    saveEmergencyState: saveEmergencyState,
    revokeAllStaffSessionsAndWipePasswords: revokeAllStaffSessionsAndWipePasswords,
    revokeOrWipeSingleStaff: revokeOrWipeSingleStaff,
    completeForcedPasswordChange: completeForcedPasswordChange,
    subscribeStaffSessionWatch: subscribeStaffSessionWatch,
    createStaffAccount: createStaffAccount,
    editStaffAccountByRoot: editStaffAccountByRoot,
    changeMyPassword: changeMyPassword,
    listStaffMembers: listStaffMembers,
    updateStaffRole: updateStaffRole,
    revokeStaffMember: revokeStaffMember,
    loadRemoteCalculatorConfig: loadRemoteCalculatorConfig,
    saveRemoteCalculatorConfig: saveRemoteCalculatorConfig,
    saveConfigWithSnapshotAndAudit: saveConfigWithSnapshotAndAudit,
    saveManualEmergencySnapshot: saveManualEmergencySnapshot,
    recordAdminAuditLog: recordAdminAuditLog,
    recordRootAuditLog: recordRootAuditLog,
    fetchAdminAuditLogs: fetchAdminAuditLogs,
    fetchRootAuditLogs: fetchRootAuditLogs,
    fetchConfigSnapshots: fetchConfigSnapshots,
    recordAdminAccessLog: recordAdminAccessLog,
    fetchAdminAccessLogs: fetchAdminAccessLogs,
    deleteAdminAccessLogs: deleteAdminAccessLogs,
    recordAnalyticsEvent: recordAnalyticsEvent,
    fetchAdminAnalytics: fetchAdminAnalytics,
    saveManualAnalyticsSnapshot: saveManualAnalyticsSnapshot,
    fetchAnalyticsSnapshots: fetchAnalyticsSnapshots,
    restoreAnalyticsSnapshot: restoreAnalyticsSnapshot,
    clearRemoteAnalyticsBatch: clearRemoteAnalyticsBatch,
    submitContactMessage: submitContactMessage,
    fetchContactMessages: fetchContactMessages,
    updateContactMessageStatus: updateContactMessageStatus,
    deleteContactMessage: deleteContactMessage,
  };
}
