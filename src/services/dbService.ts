import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { CalculatorSiteConfig, DEFAULT_CALCULATOR_CONFIG } from '../data/defaultConfig';
import { AnalyticsRecord, summarizeAnalytics } from './analyticsService';
import { db, handleFirestoreError, OperationType } from './firebase';

export const OWNER_EMAIL = 'lajneh14@gmail.com';

export interface AdminAccountRecord {
  email: string;
  displayName: string;
  role: 'admin' | 'super_admin';
  status: 'active' | 'frozen' | 'wiped';
  passcodeHash: string;
  mustSetPasscode: boolean;
  sessionVersion: number;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface RootAdminRecord {
  uid: string;
  username: string;
  email: string;
  displayName: string;
  status: 'active';
  passcodeHash: string;
  mustSetPasscode: boolean;
  sessionVersion: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface EmergencyState {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  adminsFrozen: boolean;
  globalSessionCutoff: number;
  updatedBy: string;
  updatedAtMs: number;
}

export interface AuditLogEntry {
  id: string;
  actorEmail: string;
  actorRole: 'admin' | 'super_admin' | 'root_admin';
  action: string;
  target: string;
  details: string;
  createdAtMs: number;
}

export interface AccessLogEntry {
  id: string;
  email: string;
  uid: string;
  portal: 'sys_ctrl' | 'root_vault';
  outcome: 'granted_admin' | 'granted_super' | 'granted_root' | 'denied_unauthorized' | 'frozen_blocked';
  deviceType: string;
  os: string;
  browser: string;
  screenResolution: string;
  timezone: string;
  geoStatus: 'granted' | 'denied' | 'unavailable' | 'skipped';
  latitude?: number;
  longitude?: number;
  mapUrl?: string;
  createdAtMs: number;
}

export interface ConfigSnapshotRecord {
  id: string;
  label: string;
  config: CalculatorSiteConfig;
  createdBy: string;
  createdAtMs: number;
}

export interface AnalyticsSnapshotRecord {
  id: string;
  label: string;
  reason: string;
  eventCount: number;
  summary: Record<string, unknown>;
  events: AnalyticsRecord[];
  createdBy: string;
  createdAtMs: number;
}

function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  if (val && typeof val === 'object' && 'seconds' in val) {
    return Number((val as { seconds: number }).seconds) * 1000;
  }
  return Date.now();
}

function makeDocId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function normalizeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return 'https://';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return 'https://';
  return `https://${trimmed}`;
}

export async function fetchPublicConfig(): Promise<CalculatorSiteConfig> {
  try {
    const snap = await getDoc(doc(db, 'config', 'calculator'));
    if (!snap.exists()) return DEFAULT_CALCULATOR_CONFIG;
    const data = snap.data() as Partial<CalculatorSiteConfig>;
    const mergedSections = { ...DEFAULT_CALCULATOR_CONFIG.sections, ...(data.sections || {}) };
    if (mergedSections.linksTitle === 'القنوات والصفحات الرسمية') {
      mergedSections.linksTitle = 'الصفحات الرسمية';
    }
    return {
      ...DEFAULT_CALCULATOR_CONFIG,
      ...data,
      sections: mergedSections,
      layout: { ...DEFAULT_CALCULATOR_CONFIG.layout, ...(data.layout || {}) },
      officialLinks: Array.isArray(data.officialLinks) ? data.officialLinks : DEFAULT_CALCULATOR_CONFIG.officialLinks,
    };
  } catch {
    return DEFAULT_CALCULATOR_CONFIG;
  }
}

export async function fetchEmergencyState(): Promise<EmergencyState> {
  try {
    const snap = await getDoc(doc(db, 'system_meta', 'emergency_state'));
    if (!snap.exists()) {
      return {
        maintenanceMode: false,
        maintenanceMessage: 'الموقع قيد التحديث الهندسي الطارئ حالياً، سنعود للعمل خلال دقائق قليلة.',
        adminsFrozen: false,
        globalSessionCutoff: 0,
        updatedBy: OWNER_EMAIL,
        updatedAtMs: 0,
      };
    }
    const d = snap.data();
    return {
      maintenanceMode: Boolean(d.maintenanceMode),
      maintenanceMessage: String(d.maintenanceMessage || 'الموقع قيد التحديث الطارئ حالياً.'),
      adminsFrozen: Boolean(d.adminsFrozen),
      globalSessionCutoff: Number(d.globalSessionCutoff || 0),
      updatedBy: String(d.updatedBy || OWNER_EMAIL),
      updatedAtMs: toMs(d.updatedAt),
    };
  } catch {
    return {
      maintenanceMode: false,
      maintenanceMessage: 'الموقع قيد التحديث الطارئ حالياً.',
      adminsFrozen: false,
      globalSessionCutoff: 0,
      updatedBy: OWNER_EMAIL,
      updatedAtMs: 0,
    };
  }
}

export async function fetchAdminRecord(email: string): Promise<AdminAccountRecord | null> {
  const cleanEmail = email.trim().toLowerCase();
  const path = `admins/${cleanEmail}`;
  try {
    const snap = await getDoc(doc(db, 'admins', cleanEmail));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      email: String(d.email),
      displayName: String(d.displayName || cleanEmail),
      role: d.role === 'super_admin' ? 'super_admin' : 'admin',
      status: d.status === 'frozen' || d.status === 'wiped' ? d.status : 'active',
      passcodeHash: String(d.passcodeHash || ''),
      mustSetPasscode: Boolean(d.mustSetPasscode),
      sessionVersion: Number(d.sessionVersion || 1),
      createdBy: String(d.createdBy || ''),
      createdAtMs: toMs(d.createdAt),
      updatedAtMs: toMs(d.updatedAt),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function ensureBootstrappedSuperAdmin(
  email: string,
  displayName: string
): Promise<AdminAccountRecord> {
  const cleanEmail = email.trim().toLowerCase();
  const existing = await fetchAdminRecord(cleanEmail);
  if (existing) return existing;

  const ref = doc(db, 'admins', cleanEmail);
  try {
    await setDoc(ref, {
      email: cleanEmail,
      displayName: (displayName || 'المشرف العام').slice(0, 120),
      role: 'super_admin',
      status: 'active',
      passcodeHash: '',
      mustSetPasscode: true,
      sessionVersion: 1,
      createdBy: cleanEmail,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      email: cleanEmail,
      displayName: displayName || 'المشرف العام',
      role: 'super_admin',
      status: 'active',
      passcodeHash: '',
      mustSetPasscode: true,
      sessionVersion: 1,
      createdBy: cleanEmail,
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `admins/${cleanEmail}`);
  }
}

export async function fetchRootBootstrapInitialized(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'system_meta', 'root_bootstrap_v2'));
    return snap.exists() && Boolean(snap.data()?.initialized);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'system_meta/root_bootstrap_v2');
  }
}

export async function fetchRootAdminByUid(uid: string): Promise<RootAdminRecord | null> {
  const cleanUid = uid.trim();
  const path = `root_admins_v2/${cleanUid}`;
  try {
    const snap = await getDoc(doc(db, 'root_admins_v2', cleanUid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: String(d.uid || cleanUid),
      username: String(d.username || ''),
      email: String(d.email || ''),
      displayName: String(d.displayName || d.username || 'المالك الرئيسي'),
      status: 'active',
      passcodeHash: String(d.passcodeHash || ''),
      mustSetPasscode: Boolean(d.mustSetPasscode),
      sessionVersion: Number(d.sessionVersion || 1),
      createdAtMs: toMs(d.createdAt),
      updatedAtMs: toMs(d.updatedAt),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function claimRootVaultAccount(
  uid: string,
  username: string,
  email: string,
  displayName: string
): Promise<RootAdminRecord> {
  const cleanUid = uid.trim();
  const cleanUsername = username.trim().toLowerCase();
  const cleanEmail = email.trim().toLowerCase();
  const safeDisplay = (displayName || cleanUsername || 'المالك الرئيسي').trim().slice(0, 120);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'root_admins_v2', cleanUid), {
      uid: cleanUid,
      username: cleanUsername.slice(0, 64),
      email: cleanEmail.slice(0, 160),
      displayName: safeDisplay,
      status: 'active',
      passcodeHash: '',
      mustSetPasscode: false,
      sessionVersion: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'system_meta', 'root_bootstrap_v2'), {
      initialized: true,
      updatedBy: cleanUsername.slice(0, 160),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      uid: cleanUid,
      username: cleanUsername,
      email: cleanEmail,
      displayName: safeDisplay,
      status: 'active',
      passcodeHash: '',
      mustSetPasscode: false,
      sessionVersion: 1,
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `root_admins_v2/${cleanUid}`);
  }
}

export async function logPortalAccess(entry: Omit<AccessLogEntry, 'id' | 'createdAtMs'>): Promise<void> {
  const id = makeDocId('acc');
  const path = `admin_access_logs/${id}`;
  try {
    await setDoc(doc(db, 'admin_access_logs', id), {
      email: entry.email.slice(0, 160),
      uid: entry.uid.slice(0, 128),
      portal: entry.portal,
      outcome: entry.outcome,
      deviceType: entry.deviceType.slice(0, 40),
      os: entry.os.slice(0, 80),
      browser: entry.browser.slice(0, 80),
      screenResolution: entry.screenResolution.slice(0, 40),
      timezone: entry.timezone.slice(0, 80),
      geoStatus: entry.geoStatus,
      ...(typeof entry.latitude === 'number' ? { latitude: entry.latitude } : {}),
      ...(typeof entry.longitude === 'number' ? { longitude: entry.longitude } : {}),
      ...(entry.mapUrl ? { mapUrl: entry.mapUrl.slice(0, 200) } : {}),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function writeAuditLog(
  collectionName: 'admin_audit_logs' | 'root_audit_logs',
  entry: Omit<AuditLogEntry, 'id' | 'createdAtMs'>
): Promise<void> {
  const id = makeDocId('aud');
  try {
    await setDoc(doc(db, collectionName, id), {
      actorEmail: entry.actorEmail.slice(0, 160),
      actorRole: entry.actorRole,
      action: entry.action.slice(0, 120),
      target: entry.target.slice(0, 160),
      details: entry.details.slice(0, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `${collectionName}/${id}`);
  }
}

export async function saveConfigWithSnapshot(
  newConfig: CalculatorSiteConfig,
  actorEmail: string,
  actorRole: 'super_admin' | 'root_admin',
  snapshotLabel: string,
  auditDetails: string
): Promise<void> {
  const configRef = doc(db, 'config', 'calculator');
  const sanitizedLinks = newConfig.officialLinks.slice(0, 25).map((item, idx) => ({
    ...item,
    url: normalizeUrl(item.url),
    order: idx + 1,
  }));

  const payload = {
    siteName: newConfig.siteName.trim().slice(0, 150) || DEFAULT_CALCULATOR_CONFIG.siteName,
    subtitle: newConfig.subtitle.trim().slice(0, 250),
    disclaimerTitle: newConfig.disclaimerTitle.trim().slice(0, 150),
    disclaimerText: newConfig.disclaimerText.trim().slice(0, 1500),
    footerText: newConfig.footerText.trim().slice(0, 400),
    sections: {
      ...newConfig.sections,
      eligibilityItems: (newConfig.sections.eligibilityItems || []).slice(0, 20),
    },
    officialLinks: sanitizedLinks,
    layout: newConfig.layout,
    updatedAt: serverTimestamp(),
    updatedBy: actorEmail.slice(0, 160),
  };

  try {
    const existingSnap = await getDoc(configRef);
    if (existingSnap.exists()) {
      await updateDoc(configRef, payload);
    } else {
      await setDoc(configRef, payload);
    }

    const snapId = makeDocId('cfg');
    await setDoc(doc(db, 'config_snapshots', snapId), {
      label: snapshotLabel.slice(0, 160),
      config: {
        siteName: payload.siteName,
        subtitle: payload.subtitle,
        disclaimerTitle: payload.disclaimerTitle,
        disclaimerText: payload.disclaimerText,
        footerText: payload.footerText,
        sections: payload.sections,
        officialLinks: payload.officialLinks,
        layout: payload.layout,
      },
      createdBy: actorEmail.slice(0, 160),
      createdAt: serverTimestamp(),
    });

    await writeAuditLog(actorRole === 'root_admin' ? 'root_audit_logs' : 'admin_audit_logs', {
      actorEmail,
      actorRole,
      action: snapshotLabel,
      target: 'config/calculator',
      details: auditDetails,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'config/calculator');
  }
}

export async function fetchAnalyticsEventsList(maxItems = 500): Promise<AnalyticsRecord[]> {
  try {
    const q = query(collection(db, 'analytics_events'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        eventType: data.eventType,
        deviceType: data.deviceType || 'desktop',
        universityId: String(data.universityId || 'just'),
        governorate: String(data.governorate || 'غير محدد'),
        mode: String(data.mode || 'cumulative_and_semester'),
        selectedItems: Array.isArray(data.selectedItems) ? data.selectedItems : [],
        errorReason: data.errorReason,
        createdAtMs: toMs(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'analytics_events');
  }
}

export async function backupAnalyticsSnapshot(
  events: AnalyticsRecord[],
  actorEmail: string,
  reason: string,
  label: string
): Promise<string> {
  const snapId = makeDocId('ana');
  const sliced = events.slice(0, 500);
  const summary = summarizeAnalytics(sliced);
  try {
    await setDoc(doc(db, 'analytics_snapshots', snapId), {
      label: label.slice(0, 160),
      reason: reason.slice(0, 200),
      eventCount: sliced.length,
      summary: {
        totalVisits: summary.totalVisits,
        calcSuccessCount: summary.calcSuccessCount,
        calcErrorCount: summary.calcErrorCount,
        printCount: summary.printCount,
        downloadCount: summary.downloadCount,
      },
      events: sliced,
      createdBy: actorEmail.slice(0, 160),
      createdAt: serverTimestamp(),
    });
    return snapId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `analytics_snapshots/${snapId}`);
  }
}

export async function clearAnalyticsBatchWithBackup(
  eventsToClear: AnalyticsRecord[],
  actorEmail: string,
  actorRole: 'super_admin' | 'root_admin'
): Promise<number> {
  if (!eventsToClear.length) return 0;
  await backupAnalyticsSnapshot(
    eventsToClear,
    actorEmail,
    'نسخة احتياطية تلقائية قبل مسح دفعة تحليلات',
    `نسخة تلقائية (${eventsToClear.length} حدث)`
  );

  const batchItems = eventsToClear.slice(0, 200);
  try {
    const batch = writeBatch(db);
    for (const ev of batchItems) {
      batch.delete(doc(db, 'analytics_events', ev.id));
    }
    await batch.commit();

    await writeAuditLog(actorRole === 'root_admin' ? 'root_audit_logs' : 'admin_audit_logs', {
      actorEmail,
      actorRole,
      action: 'مسح دفعة تحليلات مع نسخة احتياطية',
      target: 'analytics_events',
      details: `تم مسح ${batchItems.length} حدثاً بعد حفظ نسخة احتياطية في سجل المالك.`,
    });
    return batchItems.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'analytics_events');
  }
}

export async function restoreAnalyticsSnapshot(
  snapshot: AnalyticsSnapshotRecord,
  actorEmail: string
): Promise<number> {
  const items = (snapshot.events || []).slice(0, 200);
  try {
    const batch = writeBatch(db);
    for (const ev of items) {
      const id = makeDocId('rst');
      batch.set(doc(db, 'analytics_events', id), {
        eventType: ev.eventType,
        deviceType: ev.deviceType || 'desktop',
        universityId: String(ev.universityId || 'just').slice(0, 64),
        governorate: String(ev.governorate || 'غير محدد').slice(0, 64),
        mode: String(ev.mode || 'cumulative_and_semester').slice(0, 64),
        selectedItems: Array.isArray(ev.selectedItems) ? ev.selectedItems.slice(0, 20) : [],
        ...(ev.errorReason ? { errorReason: String(ev.errorReason).slice(0, 200) } : {}),
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
    await writeAuditLog('root_audit_logs', {
      actorEmail,
      actorRole: 'root_admin',
      action: 'استعادة نسخة تحليلات',
      target: `analytics_snapshots/${snapshot.id}`,
      details: `تمت استعادة ${items.length} حدثاً من النسخة (${snapshot.label}).`,
    });
    return items.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'analytics_events');
  }
}

export async function fetchAllAdmins(): Promise<AdminAccountRecord[]> {
  try {
    const q = query(collection(db, 'admins'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        email: String(data.email || d.id),
        displayName: String(data.displayName || d.id),
        role: data.role === 'super_admin' ? 'super_admin' : 'admin',
        status: data.status === 'frozen' || data.status === 'wiped' ? data.status : 'active',
        passcodeHash: String(data.passcodeHash || ''),
        mustSetPasscode: Boolean(data.mustSetPasscode),
        sessionVersion: Number(data.sessionVersion || 1),
        createdBy: String(data.createdBy || ''),
        createdAtMs: toMs(data.createdAt),
        updatedAtMs: toMs(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admins');
  }
}

export async function upsertAdminAccount(
  targetEmail: string,
  displayName: string,
  role: 'admin' | 'super_admin',
  passcodeHash: string,
  actorEmail: string,
  actorRole: 'super_admin' | 'root_admin'
): Promise<void> {
  const cleanEmail = targetEmail.trim().toLowerCase();
  const ref = doc(db, 'admins', cleanEmail);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const prev = snap.data();
      await updateDoc(ref, {
        displayName: displayName.trim().slice(0, 120) || cleanEmail,
        role,
        status: prev.status || 'active',
        passcodeHash: passcodeHash || prev.passcodeHash || '',
        mustSetPasscode: passcodeHash ? false : Boolean(prev.mustSetPasscode),
        sessionVersion: Number(prev.sessionVersion || 1),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        email: cleanEmail,
        displayName: displayName.trim().slice(0, 120) || cleanEmail,
        role,
        status: 'active',
        passcodeHash,
        mustSetPasscode: !passcodeHash,
        sessionVersion: 1,
        createdBy: actorEmail.slice(0, 160),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await writeAuditLog(actorRole === 'root_admin' ? 'root_audit_logs' : 'admin_audit_logs', {
      actorEmail,
      actorRole,
      action: snap.exists() ? 'تعديل حساب إداري' : 'إنشاء حساب إداري',
      target: cleanEmail,
      details: `الرتبة: ${role === 'super_admin' ? 'سوبر أدمن' : 'أدمن'}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `admins/${cleanEmail}`);
  }
}

export async function updateAdminStatusOrSession(
  targetEmail: string,
  updates: Partial<Pick<AdminAccountRecord, 'role' | 'status' | 'passcodeHash' | 'mustSetPasscode' | 'sessionVersion'>>,
  actorEmail: string,
  actorRole: 'super_admin' | 'root_admin',
  actionLabel: string
): Promise<void> {
  const cleanEmail = targetEmail.trim().toLowerCase();
  const ref = doc(db, 'admins', cleanEmail);
  try {
    await updateDoc(ref, {
      ...updates,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(actorRole === 'root_admin' ? 'root_audit_logs' : 'admin_audit_logs', {
      actorEmail,
      actorRole,
      action: actionLabel,
      target: cleanEmail,
      details: JSON.stringify(updates).slice(0, 900),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `admins/${cleanEmail}`);
  }
}

export async function deleteAdminAccount(
  targetEmail: string,
  actorEmail: string,
  actorRole: 'super_admin' | 'root_admin'
): Promise<void> {
  const cleanEmail = targetEmail.trim().toLowerCase();
  try {
    await deleteDoc(doc(db, 'admins', cleanEmail));
    await writeAuditLog(actorRole === 'root_admin' ? 'root_audit_logs' : 'admin_audit_logs', {
      actorEmail,
      actorRole,
      action: 'حذف حساب إداري',
      target: cleanEmail,
      details: `تم حذف الحساب ${cleanEmail} نهائياً.`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `admins/${cleanEmail}`);
  }
}

export async function logRootPasswordChange(actorLabel: string): Promise<void> {
  await writeAuditLog('root_audit_logs', {
    actorEmail: actorLabel.slice(0, 160),
    actorRole: 'root_admin',
    action: 'تغيير كلمة مرور حساب المالك',
    target: 'root_vault_auth',
    details: 'تم تحديث كلمة المرور الأساسية لحساب المالك.',
  });
}

export async function resetRootBootstrap(uid: string, actorLabel: string): Promise<void> {
  const cleanUid = uid.trim();
  try {
    await writeAuditLog('root_audit_logs', {
      actorEmail: actorLabel.slice(0, 160),
      actorRole: 'root_admin',
      action: 'تصفير تهيئة حساب المالك',
      target: `root_admins_v2/${cleanUid}`,
      details: 'تم تصفير تهيئة حساب المالك لإتاحة إعداد اسم مستخدم وكلمة مرور جديدة.',
    });
    const batch = writeBatch(db);
    batch.delete(doc(db, 'system_meta', 'root_bootstrap_v2'));
    batch.delete(doc(db, 'root_admins_v2', cleanUid));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'system_meta/root_bootstrap_v2');
  }
}

export async function saveEmergencyState(
  state: Partial<Omit<EmergencyState, 'updatedAtMs'>>,
  actorEmail: string,
  actionLabel: string
): Promise<void> {
  const ref = doc(db, 'system_meta', 'emergency_state');
  try {
    const current = await fetchEmergencyState();
    await setDoc(ref, {
      maintenanceMode: state.maintenanceMode ?? current.maintenanceMode,
      maintenanceMessage: (state.maintenanceMessage ?? current.maintenanceMessage).slice(0, 500),
      adminsFrozen: state.adminsFrozen ?? current.adminsFrozen,
      globalSessionCutoff: state.globalSessionCutoff ?? current.globalSessionCutoff,
      updatedBy: actorEmail.slice(0, 160),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog('root_audit_logs', {
      actorEmail,
      actorRole: 'root_admin',
      action: actionLabel,
      target: 'system_meta/emergency_state',
      details: actionLabel,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'system_meta/emergency_state');
  }
}

export async function fetchAuditLogs(
  collectionName: 'admin_audit_logs' | 'root_audit_logs',
  maxItems = 80
): Promise<AuditLogEntry[]> {
  try {
    const q = query(collection(db, collectionName), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        actorEmail: String(data.actorEmail || ''),
        actorRole: data.actorRole || 'admin',
        action: String(data.action || ''),
        target: String(data.target || ''),
        details: String(data.details || ''),
        createdAtMs: toMs(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, collectionName);
  }
}

export async function fetchAccessLogs(maxItems = 80): Promise<AccessLogEntry[]> {
  try {
    const q = query(collection(db, 'admin_access_logs'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        email: String(data.email || ''),
        uid: String(data.uid || ''),
        portal: data.portal === 'root_vault' ? 'root_vault' : 'sys_ctrl',
        outcome: data.outcome || 'granted_admin',
        deviceType: String(data.deviceType || ''),
        os: String(data.os || ''),
        browser: String(data.browser || ''),
        screenResolution: String(data.screenResolution || ''),
        timezone: String(data.timezone || ''),
        geoStatus: data.geoStatus || 'skipped',
        latitude: typeof data.latitude === 'number' ? data.latitude : undefined,
        longitude: typeof data.longitude === 'number' ? data.longitude : undefined,
        mapUrl: data.mapUrl ? String(data.mapUrl) : undefined,
        createdAtMs: toMs(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admin_access_logs');
  }
}

export async function fetchConfigSnapshots(maxItems = 40): Promise<ConfigSnapshotRecord[]> {
  try {
    const q = query(collection(db, 'config_snapshots'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        label: String(data.label || 'نسخة محفوظة'),
        config: data.config as CalculatorSiteConfig,
        createdBy: String(data.createdBy || ''),
        createdAtMs: toMs(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'config_snapshots');
  }
}

export async function fetchAnalyticsSnapshots(maxItems = 40): Promise<AnalyticsSnapshotRecord[]> {
  try {
    const q = query(collection(db, 'analytics_snapshots'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        label: String(data.label || ''),
        reason: String(data.reason || ''),
        eventCount: Number(data.eventCount || 0),
        summary: (data.summary || {}) as Record<string, unknown>,
        events: Array.isArray(data.events) ? data.events : [],
        createdBy: String(data.createdBy || ''),
        createdAtMs: toMs(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'analytics_snapshots');
  }
}
