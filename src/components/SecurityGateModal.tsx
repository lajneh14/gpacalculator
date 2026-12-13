import { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Laptop,
  Lock,
  LogOut,
  RefreshCw,
  AlertTriangle,
  ArrowRight,
  KeyRound,
  UserCheck,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  AdminAccountRecord,
  claimRootVaultAccount,
  EmergencyState,
  fetchAdminRecordByUid,
  fetchEmergencyState,
  fetchRootAdminByUid,
  fetchRootBootstrapInitialized,
  fetchStaffLookupAuthEmail,
  logPortalAccess,
  RootAdminRecord,
  STAFF_USERNAME_PATTERN,
} from '../services/dbService';
import {
  formatRootUsernameAsEmail,
  registerRootOwnerCredentials,
  signInRootOwnerCredentials,
  signInStaffCredentials,
  signOutFirebase,
} from '../services/firebase';
import {
  collectDeviceTelemetry,
  DeviceTelemetry,
  getAuthLockoutRemainingSeconds,
  recordFailedAuthAttempt,
  resetAuthAttempts,
} from '../services/securityGuard';
import { PasswordInput } from './PasswordInput';

export type PortalMode = 'sys_ctrl' | 'root_vault';

export interface VerifiedAdminSession {
  portal: PortalMode;
  role: 'admin' | 'super_admin' | 'root_admin';
  email: string;
  username: string;
  displayName: string;
  uid: string;
  sessionVersion: number;
  authenticatedAtMs: number;
}

interface SecurityGateModalProps {
  portal: PortalMode;
  currentUser: User | null;
  authReady: boolean;
  onVerified: (session: VerifiedAdminSession) => void;
  onExitPortal: () => void;
}

function mapAuthError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  if (code.includes('operation-not-allowed') || msg.includes('operation-not-allowed')) {
    return 'يرجى تفعيل طريقة الدخول بالبريد الإلكتروني وكلمة المرور من إعدادات المصادقة في لوحة التحكم ثم المحاولة مجدداً.';
  }
  if (
    code.includes('invalid-credential') ||
    code.includes('wrong-password') ||
    code.includes('user-not-found') ||
    msg.includes('invalid-credential')
  ) {
    return 'اسم المستخدم أو كلمة المرور غير صحيحة.';
  }
  if (code.includes('weak-password') || msg.includes('weak-password')) {
    return 'كلمة المرور ضعيفة؛ يرجى اختيار كلمة مرور من 6 خانات على الأقل.';
  }
  if (code.includes('too-many-requests') || msg.includes('too-many-requests')) {
    return 'تم إيقاف المحاولات مؤقتاً لكثرة المحاولات الخاطئة؛ انتظر قليلاً ثم أعد المحاولة.';
  }
  if (msg.startsWith('{') || msg.includes('@root.engvault') || msg.includes('@staff.engvault')) {
    return 'تعذر التحقق من بيانات الدخول.';
  }
  return msg || 'تعذر التحقق من بيانات الدخول.';
}

export function SecurityGateModal({
  portal,
  currentUser,
  authReady,
  onVerified,
  onExitPortal,
}: SecurityGateModalProps) {
  const [telemetry] = useState<DeviceTelemetry>(() => collectDeviceTelemetry());

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Root username/password state
  const [rootBootInitialized, setRootBootInitialized] = useState<boolean | null>(null);
  const [rootUsername, setRootUsername] = useState('');
  const [rootDisplayName, setRootDisplayName] = useState('');
  const [rootPassword, setRootPassword] = useState('');
  const [rootConfirmPassword, setRootConfirmPassword] = useState('');

  // Staff (Admin / Super Admin) username/password state
  const [staffUsername, setStaffUsername] = useState('');
  const [staffPassword, setStaffPassword] = useState('');

  const isCurrentUserRoot = Boolean(
    currentUser?.email?.toLowerCase().endsWith('@root.engvault')
  );
  const isCurrentUserStaff = Boolean(
    currentUser?.email?.toLowerCase().endsWith('@staff.engvault')
  );

  useEffect(() => {
    if (portal !== 'root_vault') return;
    let active = true;
    setRootBootInitialized(null);
    fetchRootBootstrapInitialized()
      .then((initialized) => {
        if (active) setRootBootInitialized(initialized);
      })
      .catch(() => {
        if (active) setRootBootInitialized(false);
      });
    return () => {
      active = false;
    };
  }, [portal]);

  // Verify existing root_vault user
  const verifyExistingRootUser = async (user: User, targetPortal: PortalMode = 'root_vault') => {
    setLoading(true);
    setErrorMsg('');

    try {
      const rootRec: RootAdminRecord | null = await fetchRootAdminByUid(user.uid);
      if (!rootRec) {
        await logPortalAccess({
          username: (user.email || '').replace('@root.engvault', '') || user.uid,
          displayName: 'غير مخول',
          uid: user.uid,
          portal: targetPortal,
          outcome: 'denied_unauthorized',
          deviceType: telemetry.deviceType,
          os: telemetry.os,
          browser: telemetry.browser,
          screenResolution: telemetry.screenResolution,
        }).catch(() => {});

        await signOutFirebase().catch(() => {});
        const initialized = await fetchRootBootstrapInitialized().catch(() => false);
        setRootBootInitialized(initialized);
        setErrorMsg(
          initialized
            ? 'بيانات هذا الحساب غير مسجلة في خزنة المالك. يرجى تسجيل الدخول باسم المستخدم الصحيح.'
            : 'تم تصفير تهيئة المالك؛ يرجى إنشاء اسم مستخدم وكلمة مرور جديدة.'
        );
        setLoading(false);
        return;
      }

      await logPortalAccess({
        username: rootRec.username || rootRec.email,
        displayName: rootRec.displayName,
        uid: user.uid,
        portal: targetPortal,
        outcome: 'granted_root',
        deviceType: telemetry.deviceType,
        os: telemetry.os,
        browser: telemetry.browser,
        screenResolution: telemetry.screenResolution,
      });

      onVerified({
        portal: targetPortal,
        role: 'root_admin',
        email: rootRec.email,
        username: rootRec.username,
        displayName: rootRec.displayName,
        uid: user.uid,
        sessionVersion: rootRec.sessionVersion,
        authenticatedAtMs: Date.now(),
      });
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  // First-Run Setup for Root Vault (Username + Password)
  const handleRootFirstSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanUser = rootUsername.trim().toLowerCase();

    if (!STAFF_USERNAME_PATTERN.test(cleanUser)) {
      setErrorMsg(
        'اسم المستخدم يجب أن يتكون من أحرف إنجليزية صغيرة أو أرقام أو ( . _ - ) بطول 2 إلى 64 خانة بدون مسافات.'
      );
      return;
    }
    if (rootPassword.length < 6) {
      setErrorMsg('كلمة المرور يجب أن تتكون من 6 خانات على الأقل.');
      return;
    }
    if (rootPassword !== rootConfirmPassword) {
      setErrorMsg('كلمتا المرور غير متطابقتين.');
      return;
    }

    setLoading(true);
    try {
      let user: User;
      try {
        const cred = await registerRootOwnerCredentials(cleanUser, rootPassword);
        user = cred.user;
      } catch (regErr) {
        const regCode =
          regErr && typeof regErr === 'object' && 'code' in regErr
            ? String((regErr as { code?: unknown }).code || '')
            : '';
        if (regCode.includes('email-already-in-use')) {
          try {
            const cred = await signInRootOwnerCredentials(cleanUser, rootPassword);
            user = cred.user;
          } catch {
            setErrorMsg(
              'اسم المستخدم هذا مستخدم سابقاً؛ أدخل كلمة مروره الصحيحة أو اختر اسم مستخدم جديداً.'
            );
            setLoading(false);
            return;
          }
        } else {
          throw regErr;
        }
      }

      const rootEmail = user.email || formatRootUsernameAsEmail(cleanUser);
      const rootRec = await claimRootVaultAccount(
        user.uid,
        cleanUser,
        rootEmail,
        rootDisplayName.trim() || 'المالك الرئيسي'
      );

      await logPortalAccess({
        username: rootRec.username,
        displayName: rootRec.displayName,
        uid: user.uid,
        portal: 'root_vault',
        outcome: 'granted_root',
        deviceType: telemetry.deviceType,
        os: telemetry.os,
        browser: telemetry.browser,
        screenResolution: telemetry.screenResolution,
      });

      onVerified({
        portal: 'root_vault',
        role: 'root_admin',
        email: rootRec.email,
        username: rootRec.username,
        displayName: rootRec.displayName,
        uid: user.uid,
        sessionVersion: rootRec.sessionVersion,
        authenticatedAtMs: Date.now(),
      });
    } catch (err) {
      setErrorMsg(mapAuthError(err));
      setLoading(false);
    }
  };

  // Standard Login for Root Vault (Username + Password)
  const handleRootPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const waitSec = getAuthLockoutRemainingSeconds('root_vault');
    if (waitSec > 0) {
      setErrorMsg(`تم إيقاف المحاولات مؤقتاً؛ يرجى الانتظار ${waitSec} ثانية قبل المحاولة مجدداً.`);
      return;
    }

    const cleanUser = rootUsername.trim().toLowerCase();

    if (!STAFF_USERNAME_PATTERN.test(cleanUser)) {
      setErrorMsg('يرجى إدخال اسم مستخدم صحيح (أحرف إنجليزية وأرقام فقط).');
      return;
    }
    if (!rootPassword) {
      setErrorMsg('يرجى إدخال كلمة المرور.');
      return;
    }

    setLoading(true);
    try {
      const cred = await signInRootOwnerCredentials(cleanUser, rootPassword);
      resetAuthAttempts('root_vault');
      await verifyExistingRootUser(cred.user, 'root_vault');
    } catch (err) {
      const lockSec = recordFailedAuthAttempt('root_vault');
      setErrorMsg(
        lockSec > 0
          ? `تم قفل الدخول مؤقتاً لمدة ${lockSec} ثانية بسبب تكرار المحاولات الخاطئة.`
          : mapAuthError(err)
      );
      setLoading(false);
    }
  };

  // Verify Staff User (Admin / Super Admin) via UID
  const verifySignedInStaffUser = async (user: User, fallbackUsername?: string) => {
    setLoading(true);
    setErrorMsg('');

    try {
      const emergency: EmergencyState = await fetchEmergencyState();
      if (emergency.adminsFrozen) {
        await logPortalAccess({
          username: fallbackUsername || user.uid,
          displayName: 'حساب إداري',
          uid: user.uid,
          portal: 'sys_ctrl',
          outcome: 'frozen_blocked',
          deviceType: telemetry.deviceType,
          os: telemetry.os,
          browser: telemetry.browser,
          screenResolution: telemetry.screenResolution,
        }).catch(() => {});
        await signOutFirebase().catch(() => {});
        setErrorMsg('تم تجميد جميع حسابات الإدارة مؤقتاً بقرار طارئ من المالك.');
        setLoading(false);
        return;
      }

      const adminRec: AdminAccountRecord | null = await fetchAdminRecordByUid(user.uid);
      if (!adminRec) {
        await logPortalAccess({
          username: fallbackUsername || user.uid,
          displayName: 'غير مخول',
          uid: user.uid,
          portal: 'sys_ctrl',
          outcome: 'denied_unauthorized',
          deviceType: telemetry.deviceType,
          os: telemetry.os,
          browser: telemetry.browser,
          screenResolution: telemetry.screenResolution,
        }).catch(() => {});
        await signOutFirebase().catch(() => {});
        setErrorMsg('هذا الحساب غير مدرج ضمن صلاحيات لوحة الإدارة أو تم تغيير بياناته من المالك.');
        setLoading(false);
        return;
      }

      if (adminRec.status === 'frozen' || adminRec.status === 'wiped') {
        await logPortalAccess({
          username: adminRec.username,
          displayName: adminRec.displayName,
          uid: user.uid,
          portal: 'sys_ctrl',
          outcome: 'frozen_blocked',
          deviceType: telemetry.deviceType,
          os: telemetry.os,
          browser: telemetry.browser,
          screenResolution: telemetry.screenResolution,
        }).catch(() => {});
        await signOutFirebase().catch(() => {});
        setErrorMsg('هذا الحساب الإداري مجمد حالياً، يرجى مراجعة المالك.');
        setLoading(false);
        return;
      }

      await logPortalAccess({
        username: adminRec.username,
        displayName: adminRec.displayName,
        uid: user.uid,
        portal: 'sys_ctrl',
        outcome: adminRec.role === 'super_admin' ? 'granted_super' : 'granted_admin',
        deviceType: telemetry.deviceType,
        os: telemetry.os,
        browser: telemetry.browser,
        screenResolution: telemetry.screenResolution,
      });

      onVerified({
        portal: 'sys_ctrl',
        role: adminRec.role,
        email: adminRec.username,
        username: adminRec.username,
        displayName: adminRec.displayName,
        uid: user.uid,
        sessionVersion: adminRec.sessionVersion,
        authenticatedAtMs: Date.now(),
      });
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  // Staff Login with Username + Password
  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const waitSec = getAuthLockoutRemainingSeconds('sys_ctrl');
    if (waitSec > 0) {
      setErrorMsg(`تم إيقاف المحاولات مؤقتاً؛ يرجى الانتظار ${waitSec} ثانية قبل المحاولة مجدداً.`);
      return;
    }

    const cleanUser = staffUsername.trim().toLowerCase();

    if (!STAFF_USERNAME_PATTERN.test(cleanUser)) {
      setErrorMsg('يرجى إدخال اسم مستخدم صحيح (أحرف إنجليزية وأرقام فقط).');
      return;
    }
    if (!staffPassword) {
      setErrorMsg('يرجى إدخال كلمة المرور.');
      return;
    }

    setLoading(true);
    try {
      const lookup = await fetchStaffLookupAuthEmail(cleanUser);
      if (!lookup) {
        const lockSec = recordFailedAuthAttempt('sys_ctrl');
        setErrorMsg(
          lockSec > 0
            ? `تم قفل الدخول مؤقتاً لمدة ${lockSec} ثانية بسبب تكرار المحاولات الخاطئة.`
            : 'اسم المستخدم أو كلمة المرور غير صحيحة.'
        );
        setLoading(false);
        return;
      }

      const cred = await signInStaffCredentials(lookup.authEmail, staffPassword);
      resetAuthAttempts('sys_ctrl');
      await verifySignedInStaffUser(cred.user, cleanUser);
    } catch (err) {
      const lockSec = recordFailedAuthAttempt('sys_ctrl');
      setErrorMsg(
        lockSec > 0
          ? `تم قفل الدخول مؤقتاً لمدة ${lockSec} ثانية بسبب تكرار المحاولات الخاطئة.`
          : mapAuthError(err)
      );
      setLoading(false);
    }
  };

  const handleSignOutOnly = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      await signOutFirebase();
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-b from-[#FBF0F1] via-[#FFF9EF] to-[#F8EDE6]">
      <div className="w-full max-w-lg eng-card-lg overflow-hidden">
        <div className="bg-gradient-to-l from-[#5E000B] via-[#800110] to-[#960112] text-white px-5 py-4 border-b-2 border-[#FFA800] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-white/15 border border-[#FFA800]/50 text-[#FFA800] flex items-center justify-center shrink-0">
              {portal === 'root_vault' ? (
                <Lock className="h-5 w-5" />
              ) : (
                <ShieldCheck className="h-5 w-5" />
              )}
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold text-white">
                {portal === 'root_vault'
                  ? 'خزنة المالك المخفي'
                  : 'بوابة لوحة الإدارة'}
              </h1>
              <p className="text-xs text-[#FFF1D6]">
                {portal === 'root_vault'
                  ? 'دخول خاص بالمالك عبر اسم المستخدم وكلمة المرور'
                  : 'دخول الإداريين والسوبر أدمن عبر اسم المستخدم وكلمة المرور'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onExitPortal}
            className="text-xs font-bold text-[#FFF1D6] hover:text-white inline-flex items-center gap-1 cursor-pointer min-h-[36px] px-2.5 rounded-lg bg-white/10 hover:bg-white/20"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            العودة
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          {/* Device telemetry only (no geolocation) */}
          <div className="eng-card-md p-3.5 space-y-2 text-xs">
            <div className="font-bold text-[#5E000B] flex items-center gap-2">
              <Laptop className="h-4 w-4 text-[#960112]" />
              معلومات الجهاز المرصودة للدخول
            </div>
            <div className="grid grid-cols-2 gap-2 text-[#23080B]">
              <div>
                <span className="text-[#5C3A3E]">نوع الجهاز:</span>{' '}
                <strong>{telemetry.deviceType}</strong>
              </div>
              <div>
                <span className="text-[#5C3A3E]">النظام:</span> <strong>{telemetry.os}</strong>
              </div>
              <div>
                <span className="text-[#5C3A3E]">المتصفح:</span> <strong>{telemetry.browser}</strong>
              </div>
              <div>
                <span className="text-[#5C3A3E]">الدقة:</span>{' '}
                <strong className="tabular-nums-strict">{telemetry.screenResolution}</strong>
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-[#FFF0F1] border border-[#B40014]/25 p-3.5 text-xs text-[#B40014]">
              <div className="flex items-start gap-2 font-bold">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            </div>
          )}

          {/* PORTAL A: ROOT VAULT (USERNAME + PASSWORD) */}
          {portal === 'root_vault' && (
            <div className="space-y-4">
              {authReady && currentUser && !isCurrentUserRoot ? (
                <div className="space-y-3">
                  <div className="rounded-xl bg-[#FFF1D6] border border-[#FFA800]/50 p-3.5 text-xs text-[#5E000B] font-semibold">
                    أنت مسجل حالياً بحساب إداري عادي. خزنة المالك معزولة وتتطلب تسجيل الدخول بحساب المالك.
                  </div>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleSignOutOnly}
                    className="w-full min-h-[44px] px-4 py-2.5 bg-[#960112] hover:bg-[#5E000B] text-white text-sm font-bold eng-btn-radius cursor-pointer inline-flex items-center justify-center gap-2"
                  >
                    <LogOut className="h-4 w-4" />
                    تسجيل الخروج والانتقال لدخول المالك
                  </button>
                </div>
              ) : authReady && currentUser && isCurrentUserRoot ? (
                <div className="space-y-3">
                  <div className="rounded-xl bg-[#FDF5E6] border border-[rgba(94,0,11,0.14)] p-3 text-xs text-[#23080B] flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-[#960112] shrink-0" />
                    <span>
                      حساب المالك النشط:{' '}
                      <strong dir="ltr">
                        {(currentUser.email || '').replace('@root.engvault', '')}
                      </strong>
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => verifyExistingRootUser(currentUser, 'root_vault')}
                      className="min-h-[44px] px-4 py-2.5 bg-[#960112] hover:bg-[#5E000B] text-white text-sm font-bold eng-btn-radius cursor-pointer inline-flex items-center justify-center gap-2"
                    >
                      {loading && <RefreshCw className="h-4 w-4 animate-spin" />}
                      دخول لخزنة المالك
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleSignOutOnly}
                      className="min-h-[44px] px-4 py-2.5 bg-white border border-[rgba(94,0,11,0.2)] text-[#5E000B] hover:bg-[#FDF5E6] text-sm font-bold eng-btn-radius cursor-pointer inline-flex items-center justify-center gap-2"
                    >
                      <LogOut className="h-4 w-4" />
                      تبديل اسم المستخدم
                    </button>
                  </div>
                </div>
              ) : rootBootInitialized === null ? (
                <div className="py-6 text-center text-xs font-bold text-[#5C3A3E] flex items-center justify-center gap-2">
                  <RefreshCw className="h-4 w-4 animate-spin text-[#960112]" />
                  جاري فحص حالة تهيئة خزنة المالك...
                </div>
              ) : rootBootInitialized === false ? (
                <form onSubmit={handleRootFirstSetup} className="space-y-3 eng-reveal">
                  <div className="rounded-xl bg-[#EDF8F1] border border-[#174E2B]/20 p-3 text-xs text-[#174E2B] font-bold flex items-center gap-2">
                    <KeyRound className="h-4 w-4 shrink-0" />
                    <span>
                      التهيئة الأولى لحساب المالك — أنشئ اسم مستخدم وكلمة مرور لحفظهما بشكل دائم.
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#5E000B] mb-1">
                      اسم المستخدم للمالك (أحرف إنجليزية وأرقام فقط)
                    </label>
                    <input
                      type="text"
                      required
                      dir="ltr"
                      autoComplete="username"
                      value={rootUsername}
                      onChange={(e) => setRootUsername(e.target.value)}
                      placeholder="owner_admin"
                      className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-[rgba(94,0,11,0.22)] eng-btn-radius text-sm text-left focus:outline-none focus:border-[#960112]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#5E000B] mb-1">
                      الاسم الظاهر في اللوحة (اختياري)
                    </label>
                    <input
                      type="text"
                      value={rootDisplayName}
                      onChange={(e) => setRootDisplayName(e.target.value)}
                      placeholder="المالك الرئيسي"
                      className="w-full min-h-[42px] px-3.5 py-2 bg-white border border-[rgba(94,0,11,0.22)] eng-btn-radius text-sm focus:outline-none focus:border-[#960112]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#5E000B] mb-1">
                      كلمة المرور (6 خانات على الأقل)
                    </label>
                    <PasswordInput
                      required
                      autoComplete="new-password"
                      value={rootPassword}
                      onChange={setRootPassword}
                      placeholder="اكتب كلمة المرور..."
                      className="min-h-[44px]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#5E000B] mb-1">
                      تأكيد كلمة المرور
                    </label>
                    <PasswordInput
                      required
                      autoComplete="new-password"
                      value={rootConfirmPassword}
                      onChange={setRootConfirmPassword}
                      placeholder="أعد كتابة كلمة المرور..."
                      className="min-h-[44px]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[46px] px-4 py-3 bg-[#960112] hover:bg-[#5E000B] text-white text-sm font-bold eng-btn-radius cursor-pointer inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    {loading && <RefreshCw className="h-4 w-4 animate-spin" />}
                    إنشاء حساب المالك والدخول للخزنة
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRootPasswordLogin} className="space-y-3 eng-reveal">
                  <div>
                    <label className="block text-xs font-bold text-[#5E000B] mb-1">
                      اسم المستخدم
                    </label>
                    <input
                      type="text"
                      required
                      dir="ltr"
                      autoComplete="username"
                      value={rootUsername}
                      onChange={(e) => setRootUsername(e.target.value)}
                      placeholder="owner_admin"
                      className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-[rgba(94,0,11,0.22)] eng-btn-radius text-sm text-left focus:outline-none focus:border-[#960112]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#5E000B] mb-1">
                      كلمة المرور
                    </label>
                    <PasswordInput
                      required
                      autoComplete="current-password"
                      value={rootPassword}
                      onChange={setRootPassword}
                      placeholder="كلمة المرور"
                      className="min-h-[44px]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[46px] px-4 py-3 bg-[#960112] hover:bg-[#5E000B] text-white text-sm font-bold eng-btn-radius cursor-pointer inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    {loading && <RefreshCw className="h-4 w-4 animate-spin" />}
                    دخول لخزنة المالك
                  </button>
                </form>
              )}
            </div>
          )}

          {/* PORTAL B: SYS_CTRL (USERNAME + PASSWORD ONLY, NO GOOGLE) */}
          {portal === 'sys_ctrl' && (
            <div className="space-y-4">
              {authReady && currentUser && isCurrentUserRoot ? (
                <div className="space-y-3">
                  <div className="rounded-xl bg-[#FDF5E6] border border-[rgba(94,0,11,0.14)] p-3 text-xs text-[#23080B] flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-[#960112] shrink-0" />
                    <span>
                      مسجل حالياً كمالك رئيسي:{' '}
                      <strong dir="ltr">
                        {(currentUser.email || '').replace('@root.engvault', '')}
                      </strong>
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => verifyExistingRootUser(currentUser, 'sys_ctrl')}
                      className="min-h-[44px] px-4 py-2.5 bg-[#960112] hover:bg-[#5E000B] text-white text-sm font-bold eng-btn-radius cursor-pointer inline-flex items-center justify-center gap-2"
                    >
                      {loading && <RefreshCw className="h-4 w-4 animate-spin" />}
                      متابعة بحساب المالك
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleSignOutOnly}
                      className="min-h-[44px] px-4 py-2.5 bg-white border border-[rgba(94,0,11,0.2)] text-[#5E000B] hover:bg-[#FDF5E6] text-sm font-bold eng-btn-radius cursor-pointer inline-flex items-center justify-center gap-2"
                    >
                      <LogOut className="h-4 w-4" />
                      الدخول بحساب إداري آخر
                    </button>
                  </div>
                </div>
              ) : authReady && currentUser && isCurrentUserStaff ? (
                <div className="space-y-3">
                  <div className="rounded-xl bg-[#FDF5E6] border border-[rgba(94,0,11,0.14)] p-3 text-xs text-[#23080B] flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-[#960112] shrink-0" />
                    <span>توجد جلسة إدارية نشطة على هذا الجهاز.</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => verifySignedInStaffUser(currentUser)}
                      className="min-h-[44px] px-4 py-2.5 bg-[#960112] hover:bg-[#5E000B] text-white text-sm font-bold eng-btn-radius cursor-pointer inline-flex items-center justify-center gap-2"
                    >
                      {loading && <RefreshCw className="h-4 w-4 animate-spin" />}
                      دخول للوحة الإدارة
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleSignOutOnly}
                      className="min-h-[44px] px-4 py-2.5 bg-white border border-[rgba(94,0,11,0.2)] text-[#5E000B] hover:bg-[#FDF5E6] text-sm font-bold eng-btn-radius cursor-pointer inline-flex items-center justify-center gap-2"
                    >
                      <LogOut className="h-4 w-4" />
                      تبديل الحساب
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleStaffLogin} className="space-y-3 eng-reveal">
                  <div>
                    <label className="block text-xs font-bold text-[#5E000B] mb-1">
                      اسم المستخدم
                    </label>
                    <input
                      type="text"
                      required
                      dir="ltr"
                      autoComplete="username"
                      value={staffUsername}
                      onChange={(e) => setStaffUsername(e.target.value)}
                      placeholder="username"
                      className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-[rgba(94,0,11,0.22)] eng-btn-radius text-sm text-left focus:outline-none focus:border-[#960112]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#5E000B] mb-1">
                      كلمة المرور
                    </label>
                    <PasswordInput
                      required
                      autoComplete="current-password"
                      value={staffPassword}
                      onChange={setStaffPassword}
                      placeholder="كلمة المرور"
                      className="min-h-[44px]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[46px] px-4 py-3 bg-[#960112] hover:bg-[#5E000B] text-white text-sm font-bold eng-btn-radius cursor-pointer inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    {loading && <RefreshCw className="h-4 w-4 animate-spin" />}
                    دخول للوحة الإدارة
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
