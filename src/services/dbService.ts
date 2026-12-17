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
import {
  CalculatorSiteConfig,
  DEFAULT_CALCULATOR_CONFIG,
  DEFAULT_DIGITAL_PORTAL_CONFIG,
  DigitalPortalConfig,
  normalizeBrandLogoUrl,
} from '../data/defaultConfig';
import { AnalyticsRecord, summarizeAnalytics } from './analyticsService';
import {
  db,
  handleFirestoreError,
  OperationType,
  provisionStaffAuthAccount,
} from './firebase';

export const STAFF_USERNAME_PATTERN = /^[a-z0-9._-]{2,64}$/;

export interface AdminAccountRecord {
  uid: string;
  username: string;
  authEmail: string;
  displayName: string;
  role: 'admin' | 'super_admin';
  status: 'active' | 'frozen' | 'wiped';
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
  username: string;
  displayName: string;
  uid: string;
  portal: 'sys_ctrl' | 'root_vault';
  outcome: 'granted_admin' | 'granted_super' | 'granted_root' | 'denied_unauthorized' | 'frozen_blocked';
  deviceType: string;
  os: string;
  browser: string;
  screenResolution: string;
  createdAtMs: number;
}

export type SnapshotType = 'pre_edit' | 'post_edit' | 'restore' | 'manual';

export interface ConfigSnapshotRecord {
  id: string;
  label: string;
  snapshotType: SnapshotType;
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

export function normalizeDigitalPortal(
  raw?: Partial<DigitalPortalConfig>
): DigitalPortalConfig {
  const validDisplayModes: DigitalPortalConfig['displayMode'][] = [
    'banner_bottom_cta',
    'banner_side_cta',
    'soft_card',
    'minimal_strip',
  ];
  const validPlacements: DigitalPortalConfig['placement'][] = [
    'bottom_of_page',
    'below_eligibility',
    'with_links',
    'above_calculator',
  ];
  const validLogoModes: DigitalPortalConfig['logoMode'][] = [
    'engineering',
    'tasharak',
    'icon',
  ];

  const merged = {
    ...DEFAULT_DIGITAL_PORTAL_CONFIG,
    ...(raw || {}),
  };

  return {
    enabled: Boolean(merged.enabled),
    title: String(merged.title || DEFAULT_DIGITAL_PORTAL_CONFIG.title).trim().slice(0, 120),
    description: String(merged.description ?? DEFAULT_DIGITAL_PORTAL_CONFIG.description)
      .trim()
      .slice(0, 400),
    url: normalizeUrl(String(merged.url || DEFAULT_DIGITAL_PORTAL_CONFIG.url)).slice(0, 500),
    buttonText: String(merged.buttonText || DEFAULT_DIGITAL_PORTAL_CONFIG.buttonText)
      .trim()
      .slice(0, 60),
    displayMode: validDisplayModes.includes(merged.displayMode)
      ? merged.displayMode
      : DEFAULT_DIGITAL_PORTAL_CONFIG.displayMode,
    placement: validPlacements.includes(merged.placement)
      ? merged.placement
      : DEFAULT_DIGITAL_PORTAL_CONFIG.placement,
    logoMode: validLogoModes.includes(merged.logoMode)
      ? merged.logoMode
      : DEFAULT_DIGITAL_PORTAL_CONFIG.logoMode,
  };
}

export function normalizeConfigShape(data: Partial<CalculatorSiteConfig>): CalculatorSiteConfig {
  const mergedSections = {
    ...DEFAULT_CALCULATOR_CONFIG.sections,
    ...(data.sections || {}),
    digitalPortal: normalizeDigitalPortal(data.sections?.digitalPortal),
  };
  if (mergedSections.linksTitle === 'القنوات والصفحات الرسمية') {
    mergedSections.linksTitle = 'الصفحات الرسمية';
  }
  const rawLinks = Array.isArray(data.officialLinks)
    ? data.officialLinks
    : DEFAULT_CALCULATOR_CONFIG.officialLinks;

  return {
    ...DEFAULT_CALCULATOR_CONFIG,
    ...data,
    sections: mergedSections,
    layout: { ...DEFAULT_CALCULATOR_CONFIG.layout, ...(data.layout || {}) },
    officialLinks: rawLinks.map((lnk) => ({
      ...lnk,
      logoUrl: normalizeBrandLogoUrl(lnk.logoUrl),
    })),
  };
}

export async function fetchPublicConfig(): Promise<CalculatorSiteConfig> {
  try {
    const snap = await getDoc(doc(db, 'config', 'calculator'));
    if (!snap.exists()) return DEFAULT_CALCULATOR_CONFIG;
    return normalizeConfigShape(snap.data() as Partial<CalculatorSiteConfig>);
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
        updatedBy: 'root_admin',
        updatedAtMs: 0,
      };
    }
    const d = snap.data();
    return {
      maintenanceMode: Boolean(d.maintenanceMode),
      maintenanceMessage: String(d.maintenanceMessage || 'الموقع قيد التحديث الطارئ حالياً.'),
      adminsFrozen: Boolean(d.adminsFrozen),
      globalSessionCutoff: Number(d.globalSessionCutoff || 0),
      updatedBy: String(d.updatedBy || 'root_admin'),
      updatedAtMs: toMs(d.updatedAt),
    };
  } catch {
    return {
      maintenanceMode: false,
      maintenanceMessage: 'الموقع قيد التحديث الطارئ حالياً.',
      adminsFrozen: false,
      globalSessionCutoff: 0,
      updatedBy: 'root_admin',
      updatedAtMs: 0,
    };
  }
}

export async function fetchStaffLookupAuthEmail(
  username: string
): Promise<{ authEmail: string; uid: string } | null> {
  const clean = username.trim().toLowerCase();
  if (!STAFF_USERNAME_PATTERN.test(clean)) return null;
  const path = `staff_lookup/${clean}`;
  try {
    const snap = await getDoc(doc(db, 'staff_lookup', clean));
    if (!snap.exists()) return null;
    const d = snap.data();
    if (!d.authEmail || !d.uid) return null;
    return {
      authEmail: String(d.authEmail),
      uid: String(d.uid),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function fetchAdminRecordByUid(uid: string): Promise<AdminAccountRecord | null> {
  const cleanUid = uid.trim();
  if (!cleanUid) return null;
  const path = `admins/${cleanUid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', cleanUid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: String(d.uid || cleanUid),
      username: String(d.username || cleanUid),
      authEmail: String(d.authEmail || ''),
      displayName: String(d.displayName || d.username || cleanUid),
      role: d.role === 'super_admin' ? 'super_admin' : 'admin',
      status: d.status === 'frozen' || d.status === 'wiped' ? d.status : 'active',
      sessionVersion: Number(d.sessionVersion || 1),
      createdBy: String(d.createdBy || ''),
      createdAtMs: toMs(d.createdAt),
      updatedAtMs: toMs(d.updatedAt),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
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

export async function logPortalAccess(
  entry: Omit<AccessLogEntry, 'id' | 'createdAtMs'>
): Promise<void> {
  const id = makeDocId('acc');
  const path = `admin_access_logs/${id}`;
  try {
    await setDoc(doc(db, 'admin_access_logs', id), {
      username: entry.username.slice(0, 160),
      displayName: entry.displayName.slice(0, 120),
      uid: entry.uid.slice(0, 128),
      portal: entry.portal,
      outcome: entry.outcome,
      deviceType: entry.deviceType.slice(0, 40),
      os: entry.os.slice(0, 80),
      browser: entry.browser.slice(0, 80),
      screenResolution: entry.screenResolution.slice(0, 40),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function purgeAllAccessLogs(actorLabel: string): Promise<number> {
  try {
    const snap = await getDocs(query(collection(db, 'admin_access_logs'), limit(200)));
    if (snap.empty) return 0;
    const batch = writeBatch(db);
    for (const d of snap.docs) {
      batch.delete(doc(db, 'admin_access_logs', d.id));
    }
    await batch.commit();
    await writeAuditLog('root_audit_logs', {
      actorEmail: actorLabel,
      actorRole: 'root_admin',
      action: 'حذف سجلات الدخول القديمة',
      target: 'admin_access_logs',
      details: `تم حذف ${snap.docs.length} سجل دخول قديم وتنظيف أي بيانات موقع سابقة.`,
    });
    return snap.docs.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'admin_access_logs');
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

function buildConfigPayloadFields(cfg: CalculatorSiteConfig) {
  const sanitizedLinks = (cfg.officialLinks || []).slice(0, 25).map((item, idx) => ({
    ...item,
    logoUrl: normalizeBrandLogoUrl(item.logoUrl),
    url: normalizeUrl(item.url),
    order: idx + 1,
  }));

  return {
    siteName: cfg.siteName.trim().slice(0, 150) || DEFAULT_CALCULATOR_CONFIG.siteName,
    subtitle: cfg.subtitle.trim().slice(0, 250),
    disclaimerTitle: cfg.disclaimerTitle.trim().slice(0, 150),
    disclaimerText: cfg.disclaimerText.trim().slice(0, 1500),
    footerText: cfg.footerText.trim().slice(0, 400),
    sections: {
      ...cfg.sections,
      eligibilityItems: (cfg.sections.eligibilityItems || []).slice(0, 20),
      digitalPortal: normalizeDigitalPortal(cfg.sections.digitalPortal),
    },
    officialLinks: sanitizedLinks,
    layout: cfg.layout,
  };
}

export async function saveConfigWithSnapshot(
  newConfig: CalculatorSiteConfig,
  actorLabel: string,
  actorRole: 'super_admin' | 'root_admin',
  snapshotLabel: string,
  auditDetails: string,
  explicitType: SnapshotType = 'post_edit'
): Promise<void> {
  const configRef = doc(db, 'config', 'calculator');
  const nextFields = buildConfigPayloadFields(newConfig);

  const payload = {
    ...nextFields,
    updatedAt: serverTimestamp(),
    updatedBy: actorLabel.slice(0, 160),
  };

  try {
    const existingSnap = await getDoc(configRef);
    const beforeConfig = existingSnap.exists()
      ? buildConfigPayloadFields(normalizeConfigShape(existingSnap.data() as Partial<CalculatorSiteConfig>))
      : buildConfigPayloadFields(DEFAULT_CALCULATOR_CONFIG);

    // Always capture an immutable pre-edit backup snapshot before applying changes
    const preSnapId = makeDocId('pre');
    const actorTag = actorRole === 'super_admin' ? 'تعديل السوبر أدمن' : 'تعديل المالك';
    await setDoc(doc(db, 'config_snapshots', preSnapId), {
      label: `نسخة ما قبل (${actorTag}): ${snapshotLabel}`.slice(0, 160),
      snapshotType: 'pre_edit',
      config: beforeConfig,
      createdBy: actorLabel.slice(0, 160),
      createdAt: serverTimestamp(),
    });

    if (existingSnap.exists()) {
      await updateDoc(configRef, payload);
    } else {
      await setDoc(configRef, payload);
    }

    const postSnapId = makeDocId('cfg');
    await setDoc(doc(db, 'config_snapshots', postSnapId), {
      label: snapshotLabel.slice(0, 160),
      snapshotType: explicitType,
      config: nextFields,
      createdBy: actorLabel.slice(0, 160),
      createdAt: serverTimestamp(),
    });

    await writeAuditLog(actorRole === 'root_admin' ? 'root_audit_logs' : 'admin_audit_logs', {
      actorEmail: actorLabel,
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
        mode: String(data.mode || 'semester_only'),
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
  actorLabel: string,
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
      createdBy: actorLabel.slice(0, 160),
      createdAt: serverTimestamp(),
    });
    return snapId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `analytics_snapshots/${snapId}`);
  }
}

export async function clearAnalyticsBatchWithBackup(
  eventsToClear: AnalyticsRecord[],
  actorLabel: string,
  actorRole: 'super_admin' | 'root_admin'
): Promise<number> {
  if (!eventsToClear.length) return 0;
  await backupAnalyticsSnapshot(
    eventsToClear,
    actorLabel,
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
      actorEmail: actorLabel,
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
  actorLabel: string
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
        mode: String(ev.mode || 'semester_only').slice(0, 64),
        selectedItems: Array.isArray(ev.selectedItems) ? ev.selectedItems.slice(0, 20) : [],
        ...(ev.errorReason ? { errorReason: String(ev.errorReason).slice(0, 200) } : {}),
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
    await writeAuditLog('root_audit_logs', {
      actorEmail: actorLabel,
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
        uid: String(data.uid || d.id),
        username: String(data.username || d.id),
        authEmail: String(data.authEmail || ''),
        displayName: String(data.displayName || data.username || d.id),
        role: data.role === 'super_admin' ? 'super_admin' : 'admin',
        status: data.status === 'frozen' || data.status === 'wiped' ? data.status : 'active',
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

export async function createStaffAdminAccount(params: {
  username: string;
  displayName: string;
  role: 'admin' | 'super_admin';
  password: string;
  actorLabel: string;
  actorRole: 'super_admin' | 'root_admin';
}): Promise<AdminAccountRecord> {
  const cleanUsername = params.username.trim().toLowerCase();
  if (!STAFF_USERNAME_PATTERN.test(cleanUsername)) {
    throw new Error('اسم المستخدم يجب أن يحتوي على أحرف إنجليزية صغيرة أو أرقام أو (._-) بطول 2 إلى 64 خانة.');
  }
  if (params.password.trim().length < 6) {
    throw new Error('كلمة المرور يجب أن تتكون من 6 خانات على الأقل.');
  }

  const existingLookup = await fetchStaffLookupAuthEmail(cleanUsername);
  if (existingLookup) {
    throw new Error('اسم المستخدم هذا مسجل مسبقاً؛ اختر اسم مستخدم آخر أو عدّل الحساب الموجود.');
  }

  const { uid, authEmail } = await provisionStaffAuthAccount(cleanUsername, params.password.trim());
  const safeDisplay = (params.displayName.trim() || cleanUsername).slice(0, 120);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'admins', uid), {
      uid,
      username: cleanUsername,
      authEmail,
      displayName: safeDisplay,
      role: params.role,
      status: 'active',
      sessionVersion: 1,
      createdBy: params.actorLabel.slice(0, 160),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'staff_lookup', cleanUsername), {
      authEmail,
      uid,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    await writeAuditLog(params.actorRole === 'root_admin' ? 'root_audit_logs' : 'admin_audit_logs', {
      actorEmail: params.actorLabel,
      actorRole: params.actorRole,
      action: 'إنشاء حساب إداري جديد',
      target: cleanUsername,
      details: `تم إنشاء حساب ${safeDisplay} (${cleanUsername}) برتبة ${
        params.role === 'super_admin' ? 'سوبر أدمن' : 'أدمن'
      }.`,
    });

    return {
      uid,
      username: cleanUsername,
      authEmail,
      displayName: safeDisplay,
      role: params.role,
      status: 'active',
      sessionVersion: 1,
      createdBy: params.actorLabel,
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `admins/${uid}`);
  }
}

export async function updateStaffAdminAccount(
  existingRec: AdminAccountRecord,
  updates: {
    username?: string;
    displayName?: string;
    role?: 'admin' | 'super_admin';
    status?: 'active' | 'frozen' | 'wiped';
    sessionVersion?: number;
    newPassword?: string;
  },
  actorLabel: string,
  actorRole: 'super_admin' | 'root_admin',
  actionLabel: string
): Promise<void> {
  const nextUsername = (updates.username ?? existingRec.username).trim().toLowerCase();
  if (!STAFF_USERNAME_PATTERN.test(nextUsername)) {
    throw new Error('اسم المستخدم غير صالح (استخدم أحرف إنجليزية صغيرة أو أرقام أو . _ - فقط).');
  }
  const usernameChanged = nextUsername !== existingRec.username.toLowerCase();
  if (usernameChanged) {
    const conflict = await fetchStaffLookupAuthEmail(nextUsername);
    if (conflict && conflict.uid !== existingRec.uid) {
      throw new Error('اسم المستخدم الجديد مستخدم لحساب آخر.');
    }
  }

  const nextDisplay = (updates.displayName ?? existingRec.displayName).trim().slice(0, 120) || nextUsername;
  const nextRole = updates.role ?? existingRec.role;
  const nextStatus = updates.status ?? existingRec.status;
  const nextSessionVersion = updates.sessionVersion ?? existingRec.sessionVersion;
  const hasNewPassword = Boolean(updates.newPassword && updates.newPassword.trim().length > 0);

  if (hasNewPassword && updates.newPassword!.trim().length < 6) {
    throw new Error('كلمة المرور الجديدة يجب أن تتكون من 6 خانات على الأقل.');
  }

  try {
    if (hasNewPassword || !existingRec.authEmail) {
      const pwd = updates.newPassword?.trim();
      if (!pwd) {
        throw new Error('يرجى إدخال كلمة مرور جديدة لإتمام تحديث بيانات الدخول لهذا الحساب.');
      }
      const { uid: newUid, authEmail: newAuthEmail } = await provisionStaffAuthAccount(nextUsername, pwd);
      const batch = writeBatch(db);
      batch.set(doc(db, 'admins', newUid), {
        uid: newUid,
        username: nextUsername,
        authEmail: newAuthEmail,
        displayName: nextDisplay,
        role: nextRole,
        status: nextStatus,
        sessionVersion: nextSessionVersion + 1,
        createdBy: (existingRec.createdBy || actorLabel).slice(0, 160),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (existingRec.uid && existingRec.uid !== newUid) {
        batch.delete(doc(db, 'admins', existingRec.uid));
      }
      if (usernameChanged && STAFF_USERNAME_PATTERN.test(existingRec.username.toLowerCase())) {
        batch.delete(doc(db, 'staff_lookup', existingRec.username.toLowerCase()));
      }
      batch.set(doc(db, 'staff_lookup', nextUsername), {
        authEmail: newAuthEmail,
        uid: newUid,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } else {
      const batch = writeBatch(db);
      batch.update(doc(db, 'admins', existingRec.uid), {
        username: nextUsername,
        displayName: nextDisplay,
        role: nextRole,
        status: nextStatus,
        sessionVersion: nextSessionVersion,
        updatedAt: serverTimestamp(),
      });
      if (usernameChanged) {
        if (STAFF_USERNAME_PATTERN.test(existingRec.username.toLowerCase())) {
          batch.delete(doc(db, 'staff_lookup', existingRec.username.toLowerCase()));
        }
        batch.set(doc(db, 'staff_lookup', nextUsername), {
          authEmail: existingRec.authEmail,
          uid: existingRec.uid,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    await writeAuditLog(actorRole === 'root_admin' ? 'root_audit_logs' : 'admin_audit_logs', {
      actorEmail: actorLabel,
      actorRole,
      action: actionLabel,
      target: nextUsername,
      details: `تحديث الحساب (${nextDisplay} • ${nextUsername})${hasNewPassword ? ' مع تغيير كلمة المرور' : ''}.`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `admins/${existingRec.uid}`);
  }
}

export async function deleteStaffAdminAccount(
  adm: AdminAccountRecord,
  actorLabel: string,
  actorRole: 'super_admin' | 'root_admin'
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'admins', adm.uid));
    const cleanUser = adm.username.trim().toLowerCase();
    if (STAFF_USERNAME_PATTERN.test(cleanUser)) {
      batch.delete(doc(db, 'staff_lookup', cleanUser));
    }
    await batch.commit();

    await writeAuditLog(actorRole === 'root_admin' ? 'root_audit_logs' : 'admin_audit_logs', {
      actorEmail: actorLabel,
      actorRole,
      action: 'حذف حساب إداري',
      target: adm.username,
      details: `تم حذف الحساب (${adm.displayName} • ${adm.username}) نهائياً.`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `admins/${adm.uid}`);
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
  actorLabel: string,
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
      updatedBy: actorLabel.slice(0, 160),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog('root_audit_logs', {
      actorEmail: actorLabel,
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
        username: String(data.username || data.email || '—'),
        displayName: String(data.displayName || data.username || data.email || '—'),
        uid: String(data.uid || ''),
        portal: data.portal === 'root_vault' ? 'root_vault' : 'sys_ctrl',
        outcome: data.outcome || 'granted_admin',
        deviceType: String(data.deviceType || ''),
        os: String(data.os || ''),
        browser: String(data.browser || ''),
        screenResolution: String(data.screenResolution || ''),
        createdAtMs: toMs(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admin_access_logs');
  }
}

export async function fetchConfigSnapshots(maxItems = 60): Promise<ConfigSnapshotRecord[]> {
  try {
    const q = query(collection(db, 'config_snapshots'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const rawType = data.snapshotType;
      const snapshotType: SnapshotType =
        rawType === 'pre_edit' || rawType === 'post_edit' || rawType === 'restore' || rawType === 'manual'
          ? rawType
          : String(data.label || '').includes('ما قبل')
          ? 'pre_edit'
          : 'post_edit';
      return {
        id: d.id,
        label: String(data.label || 'نسخة محفوظة'),
        snapshotType,
        config: normalizeConfigShape((data.config || {}) as Partial<CalculatorSiteConfig>),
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

export const DEFAULT_EMAIL_SOURCE_LABEL = 'حاسبة نقاط القروض والمنح';
export const DEFAULT_CONTACT_CATEGORIES = [
  'استفسار عام',
  'ملاحظة أو خطأ في الحساب',
  'اقتراح تطوير',
  'أخرى',
];

export interface ContactSettings {
  contactEnabled: boolean;
  recipientEmail: string;
  emailSourceLabel: string;
  sectionTitle: string;
  sectionSubtitle: string;
  submitButtonText: string;
  successMessage: string;
  messagePlaceholder: string;
  categories: string[];
  updatedBy: string;
  updatedAtMs: number;
}

export interface ContactMessageRecord {
  id: string;
  senderName: string;
  replyContact: string;
  category: string;
  subject: string;
  message: string;
  sourceLabel: string;
  targetEmail: string;
  emailDelivered: boolean;
  status: 'unread' | 'read' | 'archived';
  createdAtMs: number;
}

export function getDefaultContactSettings(): ContactSettings {
  return {
    contactEnabled: false,
    recipientEmail: '',
    emailSourceLabel: DEFAULT_EMAIL_SOURCE_LABEL,
    sectionTitle: 'أرسل لنا رسالة عبر البريد',
    sectionSubtitle: 'تواصل مباشرة مع فريق لجنة كلية الهندسة وتشارك لأي استفسار أو اقتراح',
    submitButtonText: 'إرسال الرسالة للإدارة',
    successMessage: 'تم إرسال رسالتك إلى الإدارة بنجاح، شكراً لتواصلك معنا.',
    messagePlaceholder: 'اكتب رسالتك أو استفسارك هنا ليصلنا مباشرة...',
    categories: [...DEFAULT_CONTACT_CATEGORIES],
    updatedBy: 'root_admin',
    updatedAtMs: 0,
  };
}

export function normalizeContactSettings(raw?: Record<string, unknown> | null): ContactSettings {
  const def = getDefaultContactSettings();
  if (!raw) return def;

  const rawCategories = Array.isArray(raw.categories)
    ? raw.categories
        .map((c) => String(c || '').trim())
        .filter(Boolean)
        .slice(0, 15)
    : def.categories;

  return {
    contactEnabled: raw.contactEnabled === true,
    recipientEmail: String(raw.recipientEmail || '').trim(),
    emailSourceLabel:
      String(raw.emailSourceLabel || def.emailSourceLabel).trim() || def.emailSourceLabel,
    sectionTitle: String(raw.sectionTitle || def.sectionTitle).trim() || def.sectionTitle,
    sectionSubtitle:
      String(raw.sectionSubtitle || def.sectionSubtitle).trim() || def.sectionSubtitle,
    submitButtonText:
      String(raw.submitButtonText || def.submitButtonText).trim() || def.submitButtonText,
    successMessage:
      String(raw.successMessage || def.successMessage).trim() || def.successMessage,
    messagePlaceholder:
      String(raw.messagePlaceholder || def.messagePlaceholder).trim() || def.messagePlaceholder,
    categories: rawCategories.length > 0 ? rawCategories : [...DEFAULT_CONTACT_CATEGORIES],
    updatedBy: String(raw.updatedBy || 'root_admin'),
    updatedAtMs: toMs(raw.updatedAt),
  };
}

export async function fetchContactSettings(): Promise<ContactSettings> {
  try {
    const snap = await getDoc(doc(db, 'system_meta', 'contact_settings'));
    if (!snap.exists()) {
      return getDefaultContactSettings();
    }
    return normalizeContactSettings(snap.data());
  } catch {
    return getDefaultContactSettings();
  }
}

export async function saveContactSettings(
  settings: Omit<ContactSettings, 'updatedBy' | 'updatedAtMs'>,
  actorLabel: string,
  actorRole: 'super_admin' | 'root_admin' = 'root_admin'
): Promise<void> {
  const def = getDefaultContactSettings();
  const cleanEmail = settings.recipientEmail.trim().slice(0, 160);
  const cleanSource = (settings.emailSourceLabel.trim() || def.emailSourceLabel).slice(0, 120);
  const cleanTitle = (settings.sectionTitle.trim() || def.sectionTitle).slice(0, 120);
  const cleanSubtitle = (settings.sectionSubtitle.trim() || def.sectionSubtitle).slice(0, 240);
  const cleanSubmit = (settings.submitButtonText.trim() || def.submitButtonText).slice(0, 80);
  const cleanSuccess = (settings.successMessage.trim() || def.successMessage).slice(0, 240);
  const cleanPlaceholder = (settings.messagePlaceholder.trim() || def.messagePlaceholder).slice(0, 200);
  const cleanCategories = (
    settings.categories.length > 0 ? settings.categories : DEFAULT_CONTACT_CATEGORIES
  )
    .map((c) => c.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 15);

  const ref = doc(db, 'system_meta', 'contact_settings');

  try {
    await setDoc(ref, {
      contactEnabled: Boolean(settings.contactEnabled),
      recipientEmail: cleanEmail,
      emailSourceLabel: cleanSource,
      sectionTitle: cleanTitle,
      sectionSubtitle: cleanSubtitle,
      submitButtonText: cleanSubmit,
      successMessage: cleanSuccess,
      messagePlaceholder: cleanPlaceholder,
      categories: cleanCategories.length > 0 ? cleanCategories : [...DEFAULT_CONTACT_CATEGORIES],
      updatedBy: actorLabel.slice(0, 160),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(actorRole === 'root_admin' ? 'root_audit_logs' : 'admin_audit_logs', {
      actorEmail: actorLabel,
      actorRole,
      action: 'تحديث إعدادات بريد التواصل',
      target: 'system_meta/contact_settings',
      details: `حالة القسم: ${settings.contactEnabled ? 'مفعل' : 'مطفأ'} · البريد المستقبل: ${cleanEmail || 'غير محدد'} · وسم المصدر: ${cleanSource}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'system_meta/contact_settings');
  }
}

export async function sendFormSubmitEmail(
  targetEmail: string,
  payload: {
    senderName: string;
    replyContact: string;
    category: string;
    subject: string;
    message: string;
    sourceLabel: string;
  }
): Promise<boolean> {
  const cleanTarget = targetEmail.trim();
  if (!cleanTarget || cleanTarget.length < 3) return false;

  const sourceLabel = payload.sourceLabel.trim() || DEFAULT_EMAIL_SOURCE_LABEL;
  const emailSubject = `[${sourceLabel}] ${payload.subject.trim()} — من: ${payload.senderName.trim()}`;
  const isEmailReply = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.replyContact.trim());

  const bodyObj: Record<string, string> = {
    _subject: emailSubject,
    _template: 'table',
    _captcha: 'false',
    'مصدر الرسالة': sourceLabel,
    'اسم المرسل': payload.senderName.trim(),
    'وسيلة التواصل': payload.replyContact.trim(),
    'التصنيف': payload.category.trim(),
    'عنوان الرسالة': payload.subject.trim(),
    'نص الرسالة': payload.message.trim(),
  };
  if (isEmailReply) {
    bodyObj._replyto = payload.replyContact.trim();
  }

  try {
    const res = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(cleanTarget)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(bodyObj),
    });
    if (!res.ok) return false;
    const data = (await res.json().catch(() => null)) as { success?: unknown } | null;
    return data?.success === true || data?.success === 'true';
  } catch {
    return false;
  }
}

export async function submitContactMessage(input: {
  senderName: string;
  replyContact: string;
  category: string;
  subject: string;
  message: string;
  settings: ContactSettings;
}): Promise<{ id: string; emailDelivered: boolean }> {
  const senderName = input.senderName.trim().slice(0, 100);
  const replyContact = input.replyContact.trim().slice(0, 120);
  const category = (input.category.trim() || 'استفسار عام').slice(0, 60);
  const subject = input.subject.trim().slice(0, 200);
  const message = input.message.trim().slice(0, 2000);
  const sourceLabel = (input.settings.emailSourceLabel.trim() || DEFAULT_EMAIL_SOURCE_LABEL).slice(0, 120);
  const targetEmail = input.settings.recipientEmail.trim().slice(0, 160);

  if (senderName.length < 2) throw new Error('يرجى إدخال الاسم الكامل (حرفان على الأقل).');
  if (replyContact.length < 3) throw new Error('يرجى إدخال البريد الإلكتروني أو رقم الهاتف للتواصل.');
  if (subject.length < 2) throw new Error('يرجى إدخال عنوان واضح للرسالة.');
  if (message.length < 5) throw new Error('يرجى كتابة نص الرسالة (5 أحرف على الأقل).');

  const emailDelivered = targetEmail
    ? await sendFormSubmitEmail(targetEmail, {
        senderName,
        replyContact,
        category,
        subject,
        message,
        sourceLabel,
      })
    : false;

  const id = makeDocId('msg');
  try {
    await setDoc(doc(db, 'contact_messages', id), {
      senderName,
      replyContact,
      category,
      subject,
      message,
      sourceLabel,
      targetEmail,
      emailDelivered,
      status: 'unread',
      createdAt: serverTimestamp(),
    });
    return { id, emailDelivered };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `contact_messages/${id}`);
  }
}

export async function fetchContactMessages(maxItems = 80): Promise<ContactMessageRecord[]> {
  try {
    const q = query(collection(db, 'contact_messages'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const rawStatus = data.status;
      const status: ContactMessageRecord['status'] =
        rawStatus === 'read' || rawStatus === 'archived' ? rawStatus : 'unread';
      return {
        id: d.id,
        senderName: String(data.senderName || ''),
        replyContact: String(data.replyContact || ''),
        category: String(data.category || ''),
        subject: String(data.subject || ''),
        message: String(data.message || ''),
        sourceLabel: String(data.sourceLabel || DEFAULT_EMAIL_SOURCE_LABEL),
        targetEmail: String(data.targetEmail || ''),
        emailDelivered: Boolean(data.emailDelivered),
        status,
        createdAtMs: toMs(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'contact_messages');
  }
}

export async function updateContactMessageStatus(
  msgId: string,
  status: 'unread' | 'read' | 'archived'
): Promise<void> {
  const ref = doc(db, 'contact_messages', msgId);
  try {
    await updateDoc(ref, {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `contact_messages/${msgId}`);
  }
}

export async function deleteContactMessage(
  msgId: string,
  actorLabel: string,
  actorRole: 'super_admin' | 'root_admin' = 'root_admin'
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'contact_messages', msgId));
    await writeAuditLog(actorRole === 'root_admin' ? 'root_audit_logs' : 'admin_audit_logs', {
      actorEmail: actorLabel,
      actorRole,
      action: 'حذف رسالة زائر',
      target: `contact_messages/${msgId}`,
      details: 'تم حذف رسالة تواصل من صندوق البريد الإداري.',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `contact_messages/${msgId}`);
  }
}

export async function deleteAllContactMessages(
  messages: ContactMessageRecord[],
  actorLabel: string,
  actorRole: 'super_admin' | 'root_admin' = 'root_admin'
): Promise<number> {
  if (!messages.length) return 0;
  const targets = messages.slice(0, 200);
  try {
    const batch = writeBatch(db);
    for (const msg of targets) {
      batch.delete(doc(db, 'contact_messages', msg.id));
    }
    await batch.commit();
    await writeAuditLog(actorRole === 'root_admin' ? 'root_audit_logs' : 'admin_audit_logs', {
      actorEmail: actorLabel,
      actorRole,
      action: 'حذف جميع رسائل البريد',
      target: 'contact_messages',
      details: `تم حذف ${targets.length} رسالة من صندوق رسائل الزوار.`,
    });
    return targets.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'contact_messages');
  }
}
