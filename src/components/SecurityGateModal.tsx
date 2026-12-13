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
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  AdminAccountRecord,
  EmergencyState,
  fetchAdminRecord,
  fetchEmergencyState,
  fetchOrBootstrapRootAdmin,
  logPortalAccess,
  OWNER_EMAIL,
  RootAdminRecord,
  updateAdminStatusOrSession,
  updateRootPasscode,
} from '../services/dbService';
import { signInWithGooglePopup, signOutFirebase } from '../services/firebase';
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

  // Passcode challenge / setup state
  const [pendingSession, setPendingSession] = useState<{
    role: 'admin' | 'super_admin' | 'root_admin';
    email: string;
    displayName: string;
    uid: string;
    sessionVersion: number;
    passcodeHash: string;
    mustSetPasscode: boolean;
  } | null>(null);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState('');

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setGeoState({
        done: true,
        status: 'unavailable',
        note: 'المتصفح لا يدعم تحديد الموقع، يمكنك المتابعة بأمان.',
      });
      return;
    }

    setLoading(true);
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
        setLoading(false);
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
        setLoading(false);
      },
      { enableHighAccuracy: false, timeout: 7000, maximumAge: 60000 }
    );
  };

  useEffect(() => {
    requestLocation();
  }, []);

  const verifySignedInUser = async (user: User, geoOverride?: typeof geoState) => {
    const activeGeo = geoOverride || geoState;
    const email = (user.email || '').toLowerCase();
    if (!email || !user.emailVerified) {
      setErrorMsg('يجب استخدام حساب Google موثّق بالبريد الإلكتروني.');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    setSwitchAccountNotice(false);

    try {
      const emergency: EmergencyState = await fetchEmergencyState();

      if (portal === 'root_vault') {
        const rootRec: RootAdminRecord | null = await fetchOrBootstrapRootAdmin(
          email,
          user.displayName || email
        );

        if (!rootRec && email !== OWNER_EMAIL) {
          // Check if they are currently signed in as a super_admin/admin so we prompt cleanly without slamming page shut
          const adminRec = await fetchAdminRecord(email).catch(() => null);
          await logPortalAccess({
            email,
            uid: user.uid,
            portal: 'root_vault',
            outcome: 'denied_unauthorized',
            ...telemetry,
            geoStatus: activeGeo.status,
            latitude: activeGeo.latitude,
            longitude: activeGeo.longitude,
            mapUrl: activeGeo.mapUrl,
          }).catch(() => {});

          if (adminRec) {
            setSwitchAccountNotice(true);
            setErrorMsg(
              'أنت مسجل حالياً كإداري في النطاق العادي. بوابة المالك معزولة تماماً، يرجى تسجيل الخروج أو التبديل إلى حساب المالك.'
            );
          } else {
            setErrorMsg('هذا الحساب غير مخوّل لدخول خزنة المالك المخفية.');
          }
          setLoading(false);
          return;
        }

        const effectiveRoot = rootRec ?? {
          email,
          displayName: user.displayName || 'المالك الرئيسي',
          status: 'active' as const,
          passcodeHash: '',
          mustSetPasscode: true,
          sessionVersion: 1,
          createdAtMs: Date.now(),
          updatedAtMs: Date.now(),
        };

        await logPortalAccess({
          email,
          uid: user.uid,
          portal: 'root_vault',
          outcome: 'granted_root',
          ...telemetry,
          geoStatus: activeGeo.status,
          latitude: activeGeo.latitude,
          longitude: activeGeo.longitude,
          mapUrl: activeGeo.mapUrl,
        });

        setPendingSession({
          role: 'root_admin',
          email,
          displayName: effectiveRoot.displayName,
          uid: user.uid,
          sessionVersion: effectiveRoot.sessionVersion,
          passcodeHash: effectiveRoot.passcodeHash,
          mustSetPasscode: effectiveRoot.mustSetPasscode || !effectiveRoot.passcodeHash,
        });
        setLoading(false);
        return;
      }

      // Portal === 'sys_ctrl'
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
        // Owner can also enter sys_ctrl with super_admin / root privileges
        const rootRec = await fetchOrBootstrapRootAdmin(email, user.displayName || email);
        if (rootRec) {
          await logPortalAccess({
            email,
            uid: user.uid,
            portal: 'sys_ctrl',
            outcome: 'granted_super',
            ...telemetry,
            geoStatus: activeGeo.status,
            latitude: activeGeo.latitude,
            longitude: activeGeo.longitude,
            mapUrl: activeGeo.mapUrl,
          });
          setPendingSession({
            role: 'root_admin',
            email,
            displayName: rootRec.displayName,
            uid: user.uid,
            sessionVersion: rootRec.sessionVersion,
            passcodeHash: rootRec.passcodeHash,
            mustSetPasscode: rootRec.mustSetPasscode || !rootRec.passcodeHash,
          });
          setLoading(false);
          return;
        }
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
        setErrorMsg('هذا الحساب الإداري مجمد حالياً، يرجى مراجعة المالك.');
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
      const finalGeo = geoState.done
        ? geoState
        : { ...geoState, done: true, status: 'skipped' as const };
      if (!geoState.done) setGeoState(finalGeo);
      await verifySignedInUser(cred.user, finalGeo);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تسجيل الدخول عبر Google.');
      setLoading(false);
    }
  };

  const handleSwitchAccount = async () => {
    setLoading(true);
    setErrorMsg('');
    setSwitchAccountNotice(false);
    try {
      await signOutFirebase();
      setPendingSession(null);
      const cred = await signInWithGooglePopup();
      await verifySignedInUser(cred.user);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تبديل الحساب.');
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
        if (pendingSession.role === 'root_admin') {
          await updateRootPasscode(pendingSession.email, hashed, false);
        } else {
          await updateAdminStatusOrSession(
            pendingSession.email,
            { passcodeHash: hashed, mustSetPasscode: false, status: 'active' },
            pendingSession.email,
            pendingSession.role === 'super_admin' ? 'super_admin' : 'root_admin',
            'تعيين كلمة مرور جديدة للحساب'
          );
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
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'تعذر حفظ رمز الأمان.');
      } finally {
        setLoading(false);
      }
      return;
    }

    // Verify existing passcode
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
                فحص بيئة الجهاز والموقع الجغرافي قبل منح الوصول للجلسة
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
            {switchAccountNotice && (
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleSwitchAccount}
                  className="px-3 py-1.5 bg-[#960112] text-white rounded-lg font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  تسجيل الخروج والتبديل لحساب المالك
                </button>
              </div>
            )}
          </div>
        )}

        {/* Step 2: Google Auth or Passcode Vault Check */}
        {!pendingSession ? (
          <div className="space-y-3">
            {authReady && currentUser ? (
              <div className="space-y-2.5">
                <div className="rounded-xl bg-[#FDF5E6] border border-[rgba(94,0,11,0.14)] p-3 text-xs text-[#23080B]">
                  الحساب الحالي: <strong>{currentUser.email}</strong>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => verifySignedInUser(currentUser)}
                    className="min-h-[46px] px-4 py-2.5 bg-[#960112] hover:bg-[#5E000B] text-white text-sm font-bold eng-btn-radius cursor-pointer inline-flex items-center justify-center gap-2"
                  >
                    {loading && <RefreshCw className="h-4 w-4 animate-spin" />}
                    متابعة بهذا الحساب
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleSwitchAccount}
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
                  ? `مرحباً ${pendingSession.displayName} — يرجى تعيين كلمة مرور أمان للخزنة (6+ خانات).`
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
      </div>
    </div>
  );
}
