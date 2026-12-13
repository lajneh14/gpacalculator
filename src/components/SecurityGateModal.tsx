import { useEffect, useState } from 'react';
import {
  ShieldCheck,
  MapPin,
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
  ensureBootstrappedSuperAdmin,
  fetchAdminRecord,
  fetchEmergencyState,
  fetchRootAdminByUid,
  fetchRootBootstrapInitialized,
  logPortalAccess,
  OWNER_EMAIL,
  RootAdminRecord,
  updateAdminStatusOrSession,
} from '../services/dbService';
import {
  formatRootUsernameAsEmail,
  registerRootOwnerCredentials,
  signInRootOwnerCredentials,
  signInWithGooglePopup,
  signOutFirebase,
} from '../services/firebase';
import {
  collectDeviceTelemetry,
  DeviceTelemetry,
  hashVaultPasscode,
} from '../services/securityGuard';

export type PortalMode = 'sys_ctrl' | 'root_vault';

export interface VerifiedAdminSession {
  portal: PortalMode;
  role: 'admin' | 'super_admin' | 'root_admin';
  email: string;
  username?: string;
  displayName: string;
  uid: string;
  sessionVersion: number;
  authenticatedAtMs: number;
  mustSetPasscode: boolean;
}

interface SecurityGateModalProps {
  portal: PortalMode;
  currentUser: User | null;
  authReady: boolean;
  onVerified: (session: VerifiedAdminSession) => void;
  onExitPortal: () => void;
}

const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{2,64}$/;

function mapRootAuthError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  if (code.includes('operation-not-allowed') || msg.includes('operation-not-allowed')) {
    return 'يرجى تفعيل طريقة الدخول بالبريد الإلكتروني وكلمة المرور (Email/Password) من لوحة تحكم Firebase ثم المحاولة مجدداً.';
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
  return msg || 'تعذر التحقق من بيانات المالك.';
}

export function SecurityGateModal({
  portal,
  currentUser,
  authReady,
  onVerified,
  onExitPortal,
}: SecurityGateModalProps) {
  const [telemetry] = useState<DeviceTelemetry>(() => collectDeviceTelemetry());
  const [geoState, setGeoState] = useState<{
    done: boolean;
    status: 'granted' | 'denied' | 'unavailable' | 'skipped';
    latitude?: number;
    longitude?: number;
    mapUrl?: string;
    note: string;
  }>({
    done: false,
    status: 'skipped',
    note: 'بانتظار التحقق من الموقع الجغرافي للجلسة...',
  });

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [switchAccountNotice, setSwitchAccountNotice] = useState(false);

  // Root username/password state
  const [rootBootInitialized, setRootBootInitialized] = useState<boolean | null>(null);
  const [rootUsername, setRootUsername] = useState('');
  const [rootDisplayName, setRootDisplayName] = useState('');
  const [rootPassword, setRootPassword] = useState('');
  const [rootConfirmPassword, setRootConfirmPassword] = useState('');

  // Passcode challenge / setup state for sys_ctrl (Google admins)
  const [pendingSession, setPendingSession] = useState<{
    role: 'admin' | 'super_admin';
    email: string;
    displayName: string;
    uid: string;
    sessionVersion: number;
    passcodeHash: string;
    mustSetPasscode: boolean;
  } | null>(null);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState('');

  const isCurrentUserRoot = Boolean(
    currentUser?.email?.toLowerCase().endsWith('@root.engvault')
  );

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setGeoState({
        done: true,
        status: 'unavailable',
        note: 'المتصفح لا يدعم تحديد الموقع، يمكنك المتابعة بأمان.',
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setGeoState({
          done: true,
          status: 'granted',
          latitude: lat,
          longitude: lng,
          mapUrl: `https://maps.google.com/?q=${lat},${lng}`,
          note: 'تم تسجيل الموقع الجغرافي للجلسة بنجاح.',
        });
      },
      (err) => {
        const status = err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable';
        setGeoState({
          done: true,
          status,
          note:
            status === 'denied'
              ? 'تم رفض مشاركة الموقع — يُسمح بالمتابعة مع توثيق الحالة في السجل.'
              : 'تعذر تحديد الموقع الجغرافي حالياً — يُسمح بالمتابعة مع توثيق الحالة.',
        });
      },
      { enableHighAccuracy: false, timeout: 7000, maximumAge: 60000 }
    );
  };

  useEffect(() => {
    requestLocation();
  }, []);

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

  const activeGeoSnapshot = () =>
    geoState.done ? geoState : { ...geoState, done: true, status: 'skipped' as const };

  // Verify existing root_vault user
  const verifyExistingRootUser = async (user: User) => {
    const activeGeo = activeGeoSnapshot();
    const email = (user.email || '').toLowerCase();
    setLoading(true);
    setErrorMsg('');

    try {
      const rootRec: RootAdminRecord | null = await fetchRootAdminByUid(user.uid);
      if (!rootRec) {
        await logPortalAccess({
          email: email || user.uid,
          uid: user.uid,
          portal: 'root_vault',
          outcome: 'denied_unauthorized',
          ...telemetry,
          geoStatus: activeGeo.status,
          latitude: activeGeo.latitude,
          longitude: activeGeo.longitude,
          mapUrl: activeGeo.mapUrl,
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
        email: rootRec.email || email,
        uid: user.uid,
        portal: 'root_vault',
        outcome: 'granted_root',
        ...telemetry,
        geoStatus: activeGeo.status,
        latitude: activeGeo.latitude,
        longitude: activeGeo.longitude,
        mapUrl: activeGeo.mapUrl,
      });

      onVerified({
        portal: 'root_vault',
        role: 'root_admin',
        email: rootRec.email || email,
        username: rootRec.username,
        displayName: rootRec.displayName,
        uid: user.uid,
        sessionVersion: rootRec.sessionVersion,
        authenticatedAtMs: Date.now(),
        mustSetPasscode: false,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر التحقق من حساب المالك.');
    } finally {
      setLoading(false);
    }
  };

  // First-Run Setup for Root Vault (Username + Password)
  const handleRootFirstSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanUser = rootUsername.trim().toLowerCase();

    if (!USERNAME_PATTERN.test(cleanUser)) {
      setErrorMsg(
        'اسم المستخدم يجب أن يتكون من أحرف إنجليزية أو أرقام أو ( . _ - ) بطول 2 إلى 64 خانة بدون مسافات.'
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
    const activeGeo = activeGeoSnapshot();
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
          // If the same username was used before a bootstrap reset, allow re-claiming only if password matches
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
        email: rootEmail,
        uid: user.uid,
        portal: 'root_vault',
        outcome: 'granted_root',
        ...telemetry,
        geoStatus: activeGeo.status,
        latitude: activeGeo.latitude,
        longitude: activeGeo.longitude,
        mapUrl: activeGeo.mapUrl,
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
        mustSetPasscode: false,
      });
    } catch (err) {
      setErrorMsg(mapRootAuthError(err));
      setLoading(false);
    }
  };

  // Standard Login for Root Vault (Username + Password)
  const handleRootPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanUser = rootUsername.trim().toLowerCase();

    if (!USERNAME_PATTERN.test(cleanUser)) {
      setErrorMsg('يرجى إدخال اسم مستخدم صحيح (أحرف إنجليزية وأرقام فقط).');
      return;
    }
    if (!rootPassword) {
      setErrorMsg('يرجى إدخال كلمة المرور.');
      return;
    }

    setLoading(true);
    const activeGeo = activeGeoSnapshot();
    try {
      const cred = await signInRootOwnerCredentials(cleanUser, rootPassword);
      const user = cred.user;
      const rootRec = await fetchRootAdminByUid(user.uid);

      if (!rootRec) {
        await logPortalAccess({
          email: user.email || formatRootUsernameAsEmail(cleanUser),
          uid: user.uid,
          portal: 'root_vault',
          outcome: 'denied_unauthorized',
          ...telemetry,
          geoStatus: activeGeo.status,
          latitude: activeGeo.latitude,
          longitude: activeGeo.longitude,
          mapUrl: activeGeo.mapUrl,
        }).catch(() => {});
        await signOutFirebase().catch(() => {});
        setErrorMsg('هذا الحساب غير مخوّل لدخول خزنة المالك.');
        setLoading(false);
        return;
      }

      await logPortalAccess({
        email: rootRec.email,
        uid: user.uid,
        portal: 'root_vault',
        outcome: 'granted_root',
        ...telemetry,
        geoStatus: activeGeo.status,
        latitude: activeGeo.latitude,
        longitude: activeGeo.longitude,
        mapUrl: activeGeo.mapUrl,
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
        mustSetPasscode: false,
      });
    } catch (err) {
      setErrorMsg(mapRootAuthError(err));
      setLoading(false);
    }
  };

  // Verify Google-authenticated user for sys_ctrl
  const verifySignedInGoogleUser = async (user: User, geoOverride?: typeof geoState) => {
    const activeGeo = geoOverride || activeGeoSnapshot();
    const email = (user.email || '').toLowerCase();

    // If a root_vault account is currently signed in and opens sys_ctrl, let them enter directly
    if (email.endsWith('@root.engvault')) {
      setLoading(true);
      setErrorMsg('');
      try {
        const rootRec = await fetchRootAdminByUid(user.uid);
        if (rootRec) {
          await logPortalAccess({
            email: rootRec.email,
            uid: user.uid,
            portal: 'sys_ctrl',
            outcome: 'granted_root',
            ...telemetry,
            geoStatus: activeGeo.status,
            latitude: activeGeo.latitude,
            longitude: activeGeo.longitude,
            mapUrl: activeGeo.mapUrl,
          });
          onVerified({
            portal: 'sys_ctrl',
            role: 'root_admin',
            email: rootRec.email,
            username: rootRec.username,
            displayName: rootRec.displayName,
            uid: user.uid,
            sessionVersion: rootRec.sessionVersion,
            authenticatedAtMs: Date.now(),
            mustSetPasscode: false,
          });
          return;
        }
      } catch {
        // Fall through to Google prompt
      } finally {
        setLoading(false);
      }
      setSwitchAccountNotice(true);
      setErrorMsg('يرجى التبديل إلى حساب Google للدخول إلى لوحة الإدارة.');
      return;
    }

    if (!email || !user.emailVerified) {
      setErrorMsg('يجب استخدام حساب Google موثّق بالبريد الإلكتروني.');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    setSwitchAccountNotice(false);

    try {
      const emergency: EmergencyState = await fetchEmergencyState();

      if (emergency.adminsFrozen && email !== OWNER_EMAIL) {
        await logPortalAccess({
          email,
          uid: user.uid,
          portal: 'sys_ctrl',
          outcome: 'frozen_blocked',
          ...telemetry,
          geoStatus: activeGeo.status,
          latitude: activeGeo.latitude,
          longitude: activeGeo.longitude,
          mapUrl: activeGeo.mapUrl,
        }).catch(() => {});
        setErrorMsg('تم تجميد جميع حسابات الإدارة مؤقتاً بقرار طارئ من المالك.');
        setLoading(false);
        return;
      }

      let adminRec: AdminAccountRecord | null = await fetchAdminRecord(email);
      if (!adminRec && email === OWNER_EMAIL) {
        adminRec = await ensureBootstrappedSuperAdmin(email, user.displayName || email);
      }

      if (!adminRec) {
        await logPortalAccess({
          email,
          uid: user.uid,
          portal: 'sys_ctrl',
          outcome: 'denied_unauthorized',
          ...telemetry,
          geoStatus: activeGeo.status,
          latitude: activeGeo.latitude,
          longitude: activeGeo.longitude,
          mapUrl: activeGeo.mapUrl,
        }).catch(() => {});
        setErrorMsg('حساب Google هذا غير مدرج ضمن صلاحيات لوحة الإدارة.');
        setLoading(false);
        return;
      }

      if (adminRec.status === 'frozen') {
        await logPortalAccess({
          email,
          uid: user.uid,
          portal: 'sys_ctrl',
          outcome: 'frozen_blocked',
          ...telemetry,
          geoStatus: activeGeo.status,
          latitude: activeGeo.latitude,
          longitude: activeGeo.longitude,
          mapUrl: activeGeo.mapUrl,
        }).catch(() => {});
        setErrorMsg('هذا الحساب الإداري مجمد حالياً، يرجى مراجعة المشرف العام أو المالك.');
        setLoading(false);
        return;
      }

      await logPortalAccess({
        email,
        uid: user.uid,
        portal: 'sys_ctrl',
        outcome: adminRec.role === 'super_admin' ? 'granted_super' : 'granted_admin',
        ...telemetry,
        geoStatus: activeGeo.status,
        latitude: activeGeo.latitude,
        longitude: activeGeo.longitude,
        mapUrl: activeGeo.mapUrl,
      });

      setPendingSession({
        role: adminRec.role,
        email,
        displayName: adminRec.displayName,
        uid: user.uid,
        sessionVersion: adminRec.sessionVersion,
        passcodeHash: adminRec.passcodeHash,
        mustSetPasscode:
          adminRec.status === 'wiped' || adminRec.mustSetPasscode || !adminRec.passcodeHash,
      });
      setLoading(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'حدث خطأ أثناء التحقق الأمني.');
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setLoading(true);
    try {
      const cred = await signInWithGooglePopup();
      const finalGeo = activeGeoSnapshot();
      if (!geoState.done) setGeoState(finalGeo);
      await verifySignedInGoogleUser(cred.user, finalGeo);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تسجيل الدخول عبر Google.');
      setLoading(false);
    }
  };

  const handleSwitchGoogleAccount = async () => {
    setLoading(true);
    setErrorMsg('');
    setSwitchAccountNotice(false);
    try {
      await signOutFirebase();
      setPendingSession(null);
      if (portal === 'sys_ctrl') {
        const cred = await signInWithGooglePopup();
        await verifySignedInGoogleUser(cred.user);
      } else {
        setLoading(false);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تبديل الحساب.');
      setLoading(false);
    }
  };

  const handleSignOutOnly = async () => {
    setLoading(true);
    setErrorMsg('');
    setSwitchAccountNotice(false);
    try {
      await signOutFirebase();
      setPendingSession(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تسجيل الخروج.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasscodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingSession) return;
    setErrorMsg('');

    if (pendingSession.mustSetPasscode) {
      if (passcodeInput.trim().length < 6) {
        setErrorMsg('يجب أن يتكون رمز الأمان من 6 أحرف أو أرقام على الأقل.');
        return;
      }
      if (passcodeInput !== confirmPasscodeInput) {
        setErrorMsg('كلمتا المرور غير متطابقتين.');
        return;
      }
      setLoading(true);
      try {
        const hashed = await hashVaultPasscode(passcodeInput.trim());
        await updateAdminStatusOrSession(
          pendingSession.email,
          { passcodeHash: hashed, mustSetPasscode: false, status: 'active' },
          pendingSession.email,
          pendingSession.role === 'super_admin' ? 'super_admin' : 'root_admin',
          'تعيين كلمة مرور جديدة للحساب'
        );
        onVerified({
          portal,
          role: pendingSession.role,
          email: pendingSession.email,
          displayName: pendingSession.displayName,
          uid: pendingSession.uid,
          sessionVersion: pendingSession.sessionVersion,
          authenticatedAtMs: Date.now(),
          mustSetPasscode: false,
        });
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'تعذر حفظ رمز الأمان.');
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    try {
      const hashed = await hashVaultPasscode(passcodeInput.trim());
      if (hashed !== pendingSession.passcodeHash) {
        setErrorMsg('رمز الأمان غير صحيح.');
        setLoading(false);
        return;
      }
      onVerified({
        portal,
        role: pendingSession.role,
        email: pendingSession.email,
        displayName: pendingSession.displayName,
        uid: pendingSession.uid,
        sessionVersion: pendingSession.sessionVersion,
        authenticatedAtMs: Date.now(),
        mustSetPasscode: false,
      });
    } catch {
      setErrorMsg('تعذر التحقق من رمز الأمان.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#FFF9EF]">
      <div className="w-full max-w-lg eng-card-lg p-6 sm:p-8 space-y-5">
        <div className="flex items-start justify-between gap-3 border-b border-[rgba(94,0,11,0.14)] pb-4">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-[#960112] text-[#FFA800] flex items-center justify-center shrink-0">
              {portal === 'root_vault' ? (
                <Lock className="h-5 w-5" />
              ) : (
                <ShieldCheck className="h-5 w-5" />
              )}
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-[#5E000B]">
                {portal === 'root_vault'
                  ? 'بوابة التحقق الأمني — خزنة المالك'
                  : 'بوابة التحقق الأمني — لوحة الإدارة'}
              </h1>
              <p className="text-xs text-[#5C3A3E]">
                {portal === 'root_vault'
                  ? 'دخول خاص بالمالك عبر اسم المستخدم وكلمة المرور'
                  : 'فحص بيئة الجهاز والموقع الجغرافي قبل منح الوصول للجلسة'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onExitPortal}
            className="text-xs font-bold text-[#5C3A3E] hover:text-[#960112] inline-flex items-center gap-1 cursor-pointer min-h-[36px] px-2"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            العودة
          </button>
        </div>

        {/* Device & Geolocation telemetry */}
        <div className="eng-card-md p-4 space-y-3 text-xs">
          <div className="font-bold text-[#5E000B] flex items-center gap-2">
            <Laptop className="h-4 w-4 text-[#960112]" />
            بيانات الجلسة المرصودة تلقائياً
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
            <div className="col-span-2">
              <span className="text-[#5C3A3E]">المنطقة الزمنية:</span>{' '}
              <strong>{telemetry.timezone}</strong>
            </div>
          </div>

          <div className="pt-2 border-t border-[rgba(94,0,11,0.12)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[#5C3A3E]">
              <MapPin className="h-4 w-4 text-[#960112] shrink-0" />
              <span>{geoState.note}</span>
            </div>
            <button
              type="button"
              onClick={requestLocation}
              disabled={loading}
              className="shrink-0 px-2.5 py-1.5 bg-white border border-[rgba(94,0,11,0.2)] rounded-md font-bold text-[#5E000B] hover:bg-[#FFF1D6] cursor-pointer"
            >
              تحديث الموقع
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-[#FFF0F1] border border-[#B40014]/25 p-3.5 text-xs text-[#B40014] space-y-2">
            <div className="flex items-start gap-2 font-bold">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
            {switchAccountNotice && portal === 'sys_ctrl' && (
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleSwitchGoogleAccount}
                  className="px-3 py-1.5 bg-[#960112] text-white rounded-lg font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  تسجيل الخروج والتبديل لحساب Google
                </button>
              </div>
            )}
          </div>
        )}

        {/* PORTAL A: ROOT VAULT (USERNAME + PASSWORD ONLY) */}
        {portal === 'root_vault' && (
          <div className="space-y-4">
            {authReady && currentUser && !isCurrentUserRoot ? (
              <div className="space-y-3">
                <div className="rounded-xl bg-[#FFF1D6] border border-[#FFA800]/50 p-3.5 text-xs text-[#5E000B] font-semibold">
                  أنت مسجل حالياً بحساب Google ({currentUser.email}) في النطاق الإداري العادي.
                  خزنة المالك معزولة وتعمل باسم المستخدم وكلمة المرور فقط.
                </div>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleSignOutOnly}
                  className="w-full min-h-[46px] px-4 py-2.5 bg-[#960112] hover:bg-[#5E000B] text-white text-sm font-bold eng-btn-radius cursor-pointer inline-flex items-center justify-center gap-2"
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
                    onClick={() => verifyExistingRootUser(currentUser)}
                    className="min-h-[46px] px-4 py-2.5 bg-[#960112] hover:bg-[#5E000B] text-white text-sm font-bold eng-btn-radius cursor-pointer inline-flex items-center justify-center gap-2"
                  >
                    {loading && <RefreshCw className="h-4 w-4 animate-spin" />}
                    دخول لخزنة المالك
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleSignOutOnly}
                    className="min-h-[46px] px-4 py-2.5 bg-white border border-[rgba(94,0,11,0.2)] text-[#5E000B] hover:bg-[#FDF5E6] text-sm font-bold eng-btn-radius cursor-pointer inline-flex items-center justify-center gap-2"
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
              <form onSubmit={handleRootFirstSetup} className="space-y-3.5 eng-reveal">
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
                    className="w-full min-h-[46px] px-3.5 py-2 bg-white border border-[rgba(94,0,11,0.22)] eng-btn-radius text-sm focus:outline-none focus:border-[#960112]"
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
                    className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-[rgba(94,0,11,0.22)] eng-btn-radius text-sm focus:outline-none focus:border-[#960112]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#5E000B] mb-1">
                    كلمة المرور (6 خانات على الأقل)
                  </label>
                  <input
                    type="password"
                    required
                    autoComplete="new-password"
                    value={rootPassword}
                    onChange={(e) => setRootPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full min-h-[46px] px-3.5 py-2 bg-white border border-[rgba(94,0,11,0.22)] eng-btn-radius text-sm focus:outline-none focus:border-[#960112]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#5E000B] mb-1">
                    تأكيد كلمة المرور
                  </label>
                  <input
                    type="password"
                    required
                    autoComplete="new-password"
                    value={rootConfirmPassword}
                    onChange={(e) => setRootConfirmPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full min-h-[46px] px-3.5 py-2 bg-white border border-[rgba(94,0,11,0.22)] eng-btn-radius text-sm focus:outline-none focus:border-[#960112]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[48px] px-4 py-3 bg-[#960112] hover:bg-[#5E000B] text-white text-sm font-bold eng-btn-radius cursor-pointer inline-flex items-center justify-center gap-2 transition-colors"
                >
                  {loading && <RefreshCw className="h-4 w-4 animate-spin" />}
                  إنشاء حساب المالك والدخول للخزنة
                </button>
              </form>
            ) : (
              <form onSubmit={handleRootPasswordLogin} className="space-y-3.5 eng-reveal">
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
                    className="w-full min-h-[46px] px-3.5 py-2 bg-white border border-[rgba(94,0,11,0.22)] eng-btn-radius text-sm focus:outline-none focus:border-[#960112]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#5E000B] mb-1">
                    كلمة المرور
                  </label>
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={rootPassword}
                    onChange={(e) => setRootPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full min-h-[46px] px-3.5 py-2 bg-white border border-[rgba(94,0,11,0.22)] eng-btn-radius text-sm focus:outline-none focus:border-[#960112]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[48px] px-4 py-3 bg-[#960112] hover:bg-[#5E000B] text-white text-sm font-bold eng-btn-radius cursor-pointer inline-flex items-center justify-center gap-2 transition-colors"
                >
                  {loading && <RefreshCw className="h-4 w-4 animate-spin" />}
                  دخول لخزنة المالك
                </button>
              </form>
            )}
          </div>
        )}

        {/* PORTAL B: SYS_CTRL (GOOGLE SIGN-IN + VAULT PASSCODE) */}
        {portal === 'sys_ctrl' && (
          <>
            {!pendingSession ? (
              <div className="space-y-3">
                {authReady && currentUser ? (
                  <div className="space-y-2.5">
                    <div className="rounded-xl bg-[#FDF5E6] border border-[rgba(94,0,11,0.14)] p-3 text-xs text-[#23080B]">
                      الحساب الحالي:{' '}
                      <strong dir="ltr">
                        {isCurrentUserRoot
                          ? (currentUser.email || '').replace('@root.engvault', '')
                          : currentUser.email}
                      </strong>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => verifySignedInGoogleUser(currentUser)}
                        className="min-h-[46px] px-4 py-2.5 bg-[#960112] hover:bg-[#5E000B] text-white text-sm font-bold eng-btn-radius cursor-pointer inline-flex items-center justify-center gap-2"
                      >
                        {loading && <RefreshCw className="h-4 w-4 animate-spin" />}
                        متابعة بهذا الحساب
                      </button>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={handleSwitchGoogleAccount}
                        className="min-h-[46px] px-4 py-2.5 bg-white border border-[rgba(94,0,11,0.2)] text-[#5E000B] hover:bg-[#FDF5E6] text-sm font-bold eng-btn-radius cursor-pointer inline-flex items-center justify-center gap-2"
                      >
                        <LogOut className="h-4 w-4" />
                        تبديل الحساب
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleGoogleLogin}
                    className="w-full min-h-[48px] px-4 py-3 bg-[#960112] hover:bg-[#5E000B] text-white text-sm font-bold eng-btn-radius cursor-pointer inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    {loading && <RefreshCw className="h-4 w-4 animate-spin" />}
                    الدخول عبر حساب Google الموثّق
                  </button>
                )}
              </div>
            ) : (
              <form onSubmit={handlePasscodeSubmit} className="space-y-3.5 eng-reveal">
                <div className="rounded-xl bg-[#EDF8F1] border border-[#174E2B]/20 p-3 text-xs text-[#174E2B] font-bold flex items-center gap-2">
                  <KeyRound className="h-4 w-4 shrink-0" />
                  <span>
                    {pendingSession.mustSetPasscode
                      ? `مرحباً ${pendingSession.displayName} — يرجى تعيين كلمة مرور أمان للوحة (6+ خانات).`
                      : `مرحباً ${pendingSession.displayName} — أدخل كلمة مرور الأمان لإتمام الدخول.`}
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#5E000B] mb-1">
                    {pendingSession.mustSetPasscode ? 'كلمة المرور الجديدة' : 'كلمة مرور الأمان'}
                  </label>
                  <input
                    type="password"
                    required
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    placeholder="••••••"
                    className="w-full min-h-[46px] px-3.5 py-2 bg-white border border-[rgba(94,0,11,0.22)] eng-btn-radius text-sm focus:outline-none focus:border-[#960112]"
                  />
                </div>

                {pendingSession.mustSetPasscode && (
                  <div>
                    <label className="block text-xs font-bold text-[#5E000B] mb-1">
                      تأكيد كلمة المرور الجديدة
                    </label>
                    <input
                      type="password"
                      required
                      value={confirmPasscodeInput}
                      onChange={(e) => setConfirmPasscodeInput(e.target.value)}
                      placeholder="••••••"
                      className="w-full min-h-[46px] px-3.5 py-2 bg-white border border-[rgba(94,0,11,0.22)] eng-btn-radius text-sm focus:outline-none focus:border-[#960112]"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[46px] px-4 py-2.5 bg-[#960112] hover:bg-[#5E000B] text-white text-sm font-bold eng-btn-radius cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  {loading && <RefreshCw className="h-4 w-4 animate-spin" />}
                  {pendingSession.mustSetPasscode ? 'حفظ كلمة المرور والدخول' : 'تأكيد والدخول للوحة'}
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
