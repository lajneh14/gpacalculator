import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  CheckCircle2,
  Info,
  Monitor,
  MonitorPlay,
  Pencil,
  ShieldAlert,
  Smartphone,
  Wrench,
  X,
} from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { BackgroundDecorations } from './components/BackgroundDecorations';
import { CalculatorWorkspace } from './components/CalculatorWorkspace';
import { ContactSection } from './components/ContactSection';
import { DigitalPortalSection } from './components/DigitalPortalSection';
import { EligibilityAccordion } from './components/EligibilityAccordion';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfficialLinksSection } from './components/OfficialLinksSection';
import { PrintCertificate } from './components/PrintCertificate';
import {
  PortalMode,
  SecurityGateModal,
  VerifiedAdminSession,
} from './components/SecurityGateModal';
import {
  BRAND_LOGOS,
  CalculatorSiteConfig,
  DEFAULT_CALCULATOR_CONFIG,
  PageSectionKey,
} from './data/defaultConfig';
import { getUniversityById } from './data/universities';
import { calculateUniversityGpa, CalculatorState } from './engine/gpaCalculator';
import { trackAnalyticsEvent } from './services/analyticsService';
import {
  ContactSettings,
  EmergencyState,
  fetchAdminRecordByUid,
  getDefaultContactSettings,
  normalizeConfigShape,
  normalizeContactSettings,
  saveConfigWithSnapshot,
  saveContactSettings,
} from './services/dbService';
import { auth, db, signOutFirebase } from './services/firebase';
import { installRuntimeProtection } from './services/securityGuard';
import { downloadOfflinePrintableHtml } from './utils/printExport';

const HASH_SYS_CTRL = '#/sys-ctrl-9x4k7m2q-j0rd4n';
const HASH_ROOT_VAULT = '#/root-vault-8z3p6w9n-master';

function createInitialCalculatorState(): CalculatorState {
  const defaultUni = getUniversityById('just');
  return {
    universityId: 'just',
    governorate: 'غير محدد',
    mode: 'semester_only',
    inputFormat: defaultUni.scaleType === 'percentage' ? 'percentage' : 'letter',
    previousGpa: '',
    previousHours: '',
    courses: [
      {
        id: 'c_init_1',
        name: 'تفاضل هندسي 1',
        credits: 3,
        gradeSymbol: defaultUni.grades[1]?.symbol ?? 'A',
        percentValue: '88',
        isRetake: false,
        oldGradeSymbol: 'D',
        oldPercentValue: '54',
      },
      {
        id: 'c_init_2',
        name: 'فيزياء عامة 1',
        credits: 3,
        gradeSymbol: defaultUni.grades[3]?.symbol ?? 'B+',
        percentValue: '79',
        isRetake: false,
        oldGradeSymbol: 'F',
        oldPercentValue: '42',
      },
      {
        id: 'c_init_3',
        name: 'مختبر الدوائر',
        credits: 1,
        gradeSymbol: defaultUni.grades[0]?.symbol ?? 'A+',
        percentValue: '96',
        isRetake: false,
        oldGradeSymbol: 'D-',
        oldPercentValue: '50',
      },
    ],
    targetPlanner: {
      targetCumulativeGpa: '3.50',
      plannedSemesterCredits: 15,
    },
  };
}

function getPortalFromHash(hash: string): PortalMode | null {
  if (hash === HASH_SYS_CTRL || hash.startsWith(`${HASH_SYS_CTRL}?`)) return 'sys_ctrl';
  if (hash === HASH_ROOT_VAULT || hash.startsWith(`${HASH_ROOT_VAULT}?`)) return 'root_vault';
  return null;
}

function MainApp() {
  const [config, setConfig] = useState<CalculatorSiteConfig>(DEFAULT_CALCULATOR_CONFIG);
  const [previewDraftConfig, setPreviewDraftConfig] = useState<CalculatorSiteConfig | null>(null);
  const [previewDraftContact, setPreviewDraftContact] = useState<ContactSettings | null>(null);
  const [previewViewport, setPreviewViewport] = useState<'responsive' | 'mobile'>('responsive');
  const [publishingPreview, setPublishingPreview] = useState(false);
  const [previewNotice, setPreviewNotice] = useState('');

  const [emergency, setEmergency] = useState<EmergencyState>({
    maintenanceMode: false,
    maintenanceMessage: 'الموقع قيد التحديث الهندسي الطارئ حالياً، سنعود قريباً.',
    adminsFrozen: false,
    globalSessionCutoff: 0,
    updatedBy: 'root_admin',
    updatedAtMs: 0,
  });

  const [contactSettings, setContactSettings] = useState<ContactSettings>(() =>
    getDefaultContactSettings()
  );

  const [portalMode, setPortalMode] = useState<PortalMode | null>(() =>
    getPortalFromHash(window.location.hash)
  );
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [verifiedSession, setVerifiedSession] = useState<VerifiedAdminSession | null>(null);
  const [devToolsBlocked, setDevToolsBlocked] = useState(false);

  const [calcState, setCalcState] = useState<CalculatorState>(() =>
    createInitialCalculatorState()
  );

  // Secret tap sequences
  const logoSeqRef = useRef<{ stage: number; startMs: number }>({ stage: 0, startMs: 0 });
  const disclaimerSeqRef = useRef<{ count: number; startMs: number }>({ count: 0, startMs: 0 });

  // Runtime protection (blocks right click, DevTools shortcuts, desktop docked inspector)
  useEffect(() => {
    return installRuntimeProtection(setDevToolsBlocked);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setCurrentUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Live public config listener
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'config', 'calculator'),
      (snap) => {
        if (!snap.exists()) return;
        setConfig(normalizeConfigShape(snap.data() as Partial<CalculatorSiteConfig>));
      },
      () => {}
    );
    return unsub;
  }, []);

  // Live emergency state listener
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'system_meta', 'emergency_state'),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        setEmergency({
          maintenanceMode: Boolean(d.maintenanceMode),
          maintenanceMessage: String(
            d.maintenanceMessage || 'الموقع قيد التحديث الطارئ حالياً.'
          ),
          adminsFrozen: Boolean(d.adminsFrozen),
          globalSessionCutoff: Number(d.globalSessionCutoff || 0),
          updatedBy: String(d.updatedBy || 'root_admin'),
          updatedAtMs: Date.now(),
        });
      },
      () => {}
    );
    return unsub;
  }, []);

  // Live contact / email settings listener
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'system_meta', 'contact_settings'),
      (snap) => {
        if (!snap.exists()) {
          setContactSettings(getDefaultContactSettings());
          return;
        }
        setContactSettings(normalizeContactSettings(snap.data()));
      },
      () => {}
    );
    return unsub;
  }, []);

  // Enforce global session cutoff / freeze / single-admin session kill
  useEffect(() => {
    if (!verifiedSession) return;
    if (verifiedSession.role !== 'root_admin') {
      if (
        emergency.adminsFrozen ||
        emergency.globalSessionCutoff > verifiedSession.authenticatedAtMs
      ) {
        setVerifiedSession(null);
        setPreviewDraftConfig(null);
        signOutFirebase().catch(() => {});
        return;
      }
      fetchAdminRecordByUid(verifiedSession.uid)
        .then((rec) => {
          if (
            !rec ||
            rec.status !== 'active' ||
            rec.sessionVersion !== verifiedSession.sessionVersion
          ) {
            setVerifiedSession(null);
            setPreviewDraftConfig(null);
          }
        })
        .catch(() => {});
    }
  }, [emergency, verifiedSession]);

  // Hash navigation listener
  useEffect(() => {
    const onHashChange = () => {
      const nextPortal = getPortalFromHash(window.location.hash);
      setPortalMode(nextPortal);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Log initial visit once
  useEffect(() => {
    trackAnalyticsEvent({
      eventType: 'visit',
      universityId: calcState.universityId,
      governorate: calcState.governorate,
      mode: calcState.mode,
      selectedItems: ['زيارة الموقع'],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeConfig = previewDraftConfig ?? config;
  const activeContactSettings = previewDraftContact ?? contactSettings;

  const university = useMemo(
    () => getUniversityById(calcState.universityId),
    [calcState.universityId]
  );

  const result = useMemo(
    () => calculateUniversityGpa(calcState, university),
    [calcState, university]
  );

  // Debounced analytics for calculation attempts (skip logging during admin demo preview)
  const firstRunRef = useRef(true);
  useEffect(() => {
    if (firstRunRef.current) {
      firstRunRef.current = false;
      return;
    }
    if (previewDraftConfig) return;

    const timer = window.setTimeout(() => {
      const selectedItems = [
        university.shortName,
        calcState.mode === 'cumulative_and_semester'
          ? 'تراكمي وفصلي'
          : calcState.mode === 'semester_only'
          ? 'فصلي فقط'
          : 'المعدل المستهدف',
        ...(calcState.courses.some((c) => c.isRetake) ? ['مواد معادة'] : []),
      ];

      trackAnalyticsEvent({
        eventType: result.isValid ? 'calc_success' : 'calc_error',
        universityId: calcState.universityId,
        governorate: calcState.governorate,
        mode: calcState.mode,
        selectedItems,
        ...(result.isValid ? {} : { errorReason: result.errors[0]?.message || 'مدخلات غير مكتملة' }),
      });
    }, 2000);

    return () => window.clearTimeout(timer);
  }, [calcState, university, result.isValid, result.errors, previewDraftConfig]);

  const openPortal = (mode: PortalMode) => {
    const targetHash = mode === 'root_vault' ? HASH_ROOT_VAULT : HASH_SYS_CTRL;
    window.location.hash = targetHash;
    setPortalMode(mode);
  };

  const exitPortal = () => {
    if (window.location.hash) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setPortalMode(null);
  };

  const handlePublishPreview = async () => {
    if (!previewDraftConfig || !verifiedSession) return;
    if (verifiedSession.role !== 'root_admin' && verifiedSession.role !== 'super_admin') return;

    setPublishingPreview(true);
    setPreviewNotice('');
    try {
      const safeToPublish =
        verifiedSession.role === 'root_admin'
          ? previewDraftConfig
          : { ...previewDraftConfig, layout: config.layout };
      const actorLabel = verifiedSession.username || verifiedSession.displayName;
      await saveConfigWithSnapshot(
        safeToPublish,
        actorLabel,
        verifiedSession.role,
        'تعميم بعد العرض التجريبي',
        'نشر التعديلات على الموقع العام بعد مراجعة العرض التجريبي'
      );
      if (previewDraftContact) {
        await saveContactSettings(previewDraftContact, actorLabel, verifiedSession.role);
        setContactSettings(previewDraftContact);
      }
      setConfig(safeToPublish);
      setPreviewDraftConfig(null);
      setPreviewDraftContact(null);
      setPreviewNotice('تم اعتماد وتعميم التعديلات على الموقع العام بنجاح مع حفظ نسخة ما قبل التعديل.');
    } catch {
      setPreviewNotice('تعذر نشر التعديلات، يرجى التحقق من الصلاحيات والاتصال.');
    } finally {
      setPublishingPreview(false);
    }
  };

  // Secret sequence 1: Click Engineering logo x2 then Tasharak logo x2 within 3.5s
  const handleEngineeringLogoClick = () => {
    const now = Date.now();
    const seq = logoSeqRef.current;
    if (seq.stage === 0 || now - seq.startMs > 3500) {
      logoSeqRef.current = { stage: 1, startMs: now };
    } else if (seq.stage === 1) {
      logoSeqRef.current = { stage: 2, startMs: seq.startMs };
    } else {
      logoSeqRef.current = { stage: 1, startMs: now };
    }
  };

  const handleTasharakLogoClick = () => {
    const now = Date.now();
    const seq = logoSeqRef.current;
    if (now - seq.startMs > 3500) {
      logoSeqRef.current = { stage: 0, startMs: 0 };
      return;
    }
    if (seq.stage === 2) {
      logoSeqRef.current = { stage: 3, startMs: seq.startMs };
    } else if (seq.stage === 3) {
      logoSeqRef.current = { stage: 0, startMs: 0 };
      openPortal('sys_ctrl');
    } else {
      logoSeqRef.current = { stage: 0, startMs: 0 };
    }
  };

  // Secret sequence 2: Click "تنويه: هذا موقع غير رسمي" 3 consecutive times
  const handleDisclaimerTitleClick = () => {
    const now = Date.now();
    const seq = disclaimerSeqRef.current;
    if (now - seq.startMs > 2800) {
      disclaimerSeqRef.current = { count: 1, startMs: now };
      return;
    }
    const next = seq.count + 1;
    if (next >= 3) {
      disclaimerSeqRef.current = { count: 0, startMs: 0 };
      openPortal('root_vault');
    } else {
      disclaimerSeqRef.current = { count: next, startMs: seq.startMs };
    }
  };

  const handlePrintCertificate = () => {
    if (!previewDraftConfig) {
      trackAnalyticsEvent({
        eventType: 'print',
        universityId: calcState.universityId,
        governorate: calcState.governorate,
        mode: calcState.mode,
        selectedItems: ['طباعة الشهادة', university.shortName],
      });
    }
    window.print();
  };

  const handleDownloadOfflineHtml = async () => {
    if (!previewDraftConfig) {
      trackAnalyticsEvent({
        eventType: 'download_html',
        universityId: calcState.universityId,
        governorate: calcState.governorate,
        mode: calcState.mode,
        selectedItems: ['تنزيل نسخة للطباعة', university.shortName],
      });
    }
    await downloadOfflinePrintableHtml(activeConfig, university, result);
  };

  if (devToolsBlocked) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#5E000B] text-white text-center">
        <div className="max-w-md space-y-4">
          <ShieldAlert className="h-14 w-14 text-[#FFA800] mx-auto" />
          <h1 className="text-xl font-extrabold">تم تفعيل وضع الحماية</h1>
          <p className="text-sm text-[#FFF1D6]">
            يرجى إغلاق نافذة أدوات المطور الجانبية للمتابعة في استخدام الحاسبة بأمان.
          </p>
        </div>
      </div>
    );
  }

  // Admin or Root Portal Route Active
  if (portalMode) {
    const sessionMatchesPortal =
      verifiedSession &&
      (portalMode === 'sys_ctrl'
        ? verifiedSession.portal === 'sys_ctrl' || verifiedSession.role === 'root_admin'
        : verifiedSession.portal === 'root_vault' && verifiedSession.role === 'root_admin');

    if (!sessionMatchesPortal) {
      return (
        <SecurityGateModal
          portal={portalMode}
          currentUser={currentUser}
          authReady={authReady}
          onVerified={(sess) => setVerifiedSession(sess)}
          onExitPortal={exitPortal}
        />
      );
    }

    return (
      <AdminDashboard
        session={verifiedSession}
        config={config}
        initialDraftConfig={previewDraftConfig}
        initialDraftContact={previewDraftContact}
        onConfigUpdated={(nextCfg) => {
          setConfig(nextCfg);
          setPreviewDraftConfig(null);
        }}
        onPreviewDraft={(draft, contactDraft) => {
          setPreviewDraftConfig(draft);
          setPreviewDraftContact(contactDraft ?? null);
          setPreviewNotice('');
          if (window.location.hash) {
            history.replaceState(null, '', window.location.pathname + window.location.search);
          }
          setPortalMode(null);
        }}
        onSessionCleared={() => {
          setVerifiedSession(null);
          setPreviewDraftConfig(null);
          setPreviewDraftContact(null);
        }}
        onExitPortal={() => {
          setPreviewDraftConfig(null);
          setPreviewDraftContact(null);
          exitPortal();
        }}
      />
    );
  }

  const containerMaxWidth =
    activeConfig.layout.containerWidth === 'compact'
      ? 'max-w-[980px]'
      : activeConfig.layout.containerWidth === 'wide'
      ? 'max-w-[1320px]'
      : 'max-w-[1180px]';

  const headerAlignmentClass =
    activeConfig.layout.headerAlign === 'center'
      ? 'flex-col text-center justify-center'
      : activeConfig.layout.headerAlign === 'right'
      ? 'flex-wrap justify-start'
      : 'flex-wrap justify-between';

  const renderSection = (key: PageSectionKey) => {
    if (activeConfig.layout.hiddenSections?.includes(key)) return null;

    if (key === 'disclaimer') {
      return (
        <section
          key="disclaimer"
          className="rounded-2xl bg-[#FFF9ED] border border-[#960112]/20 px-4 py-3 sm:px-5 sm:py-3.5 shadow-xs no-print"
        >
          <div className="flex items-start gap-2.5 sm:gap-3">
            <span className="inline-flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg bg-[#960112] text-[#FFA800] mt-0.5">
              <Info className="h-4 w-4" />
            </span>
            <div className="space-y-0.5">
              <h2
                onClick={handleDisclaimerTitleClick}
                className="text-xs sm:text-sm font-extrabold text-[#5E000B] select-none cursor-default"
              >
                {activeConfig.disclaimerTitle}
              </h2>
              <p className="text-[11px] sm:text-sm text-[#23080B] leading-relaxed">
                {activeConfig.disclaimerText}
              </p>
            </div>
          </div>
        </section>
      );
    }

    if (key === 'calculator') {
      if (emergency.maintenanceMode) {
        return (
          <section key="maintenance" className="eng-card-lg p-6 sm:p-8 text-center space-y-3">
            <Wrench className="h-12 w-12 text-[#960112] mx-auto" />
            <h2 className="text-lg sm:text-xl font-extrabold text-[#5E000B]">تحديث طارئ قيد التنفيذ</h2>
            <p className="text-xs sm:text-sm text-[#5C3A3E] max-w-lg mx-auto leading-relaxed">
              {emergency.maintenanceMessage}
            </p>
          </section>
        );
      }

      return (
        <div key="calculator" className="space-y-5 sm:space-y-6">
          {activeConfig.sections.digitalPortal.placement === 'above_calculator' && (
            <DigitalPortalSection portal={activeConfig.sections.digitalPortal} />
          )}
          <CalculatorWorkspace
            config={activeConfig}
            state={calcState}
            university={university}
            result={result}
            onChangeState={setCalcState}
            onPrintCertificate={handlePrintCertificate}
            onDownloadOfflineHtml={handleDownloadOfflineHtml}
            onResetForm={() => setCalcState(createInitialCalculatorState())}
          />
        </div>
      );
    }

    if (key === 'eligibility') {
      return (
        <div key="eligibility" className="space-y-5 sm:space-y-6">
          <EligibilityAccordion
            title={activeConfig.sections.eligibilityTitle}
            generalItems={activeConfig.sections.eligibilityItems}
            university={university}
          />
          {activeConfig.sections.digitalPortal.placement === 'below_eligibility' && (
            <DigitalPortalSection portal={activeConfig.sections.digitalPortal} />
          )}
        </div>
      );
    }

    if (key === 'links') {
      return (
        <div key="links" className="space-y-4 sm:space-y-5">
          {activeConfig.sections.digitalPortal.placement === 'with_links' && (
            <DigitalPortalSection portal={activeConfig.sections.digitalPortal} />
          )}
          <OfficialLinksSection
            title={activeConfig.sections.linksTitle}
            links={activeConfig.officialLinks}
          />
        </div>
      );
    }

    return null;
  };

  const sectionOrder: PageSectionKey[] =
    activeConfig.layout.sectionOrder?.length === 4
      ? activeConfig.layout.sectionOrder
      : ['disclaimer', 'calculator', 'eligibility', 'links'];

  const isPreviewActive = Boolean(previewDraftConfig);

  return (
    <div className="min-h-screen flex flex-col relative">
      {/* Staging / Demo Preview Control Bar */}
      {isPreviewActive && (
        <div className="no-print sticky top-0 z-50 bg-[#23080B] text-white border-b-2 border-[#FFA800] px-3 py-2.5 shadow-lg">
          <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[#FFA800]">
              <MonitorPlay className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
              <span>عرض تجريبي قبل التعميم (التعديلات لم تُنشر للزوار بعد)</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-[#FFA800]/35 overflow-hidden bg-black/30">
                <button
                  type="button"
                  onClick={() => setPreviewViewport('responsive')}
                  className={`px-2.5 py-1.5 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                    previewViewport === 'responsive'
                      ? 'bg-[#FFA800] text-[#23080B]'
                      : 'text-[#FFF1D6] hover:bg-white/10'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  كامل
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport('mobile')}
                  className={`px-2.5 py-1.5 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                    previewViewport === 'mobile'
                      ? 'bg-[#FFA800] text-[#23080B]'
                      : 'text-[#FFF1D6] hover:bg-white/10'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  هاتف
                </button>
              </div>

              {(verifiedSession?.role === 'root_admin' ||
                verifiedSession?.role === 'super_admin') && (
                <button
                  type="button"
                  onClick={handlePublishPreview}
                  disabled={publishingPreview}
                  className="px-3 py-1.5 rounded-lg bg-[#174E2B] hover:bg-[#1f6a3b] disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {publishingPreview ? 'جاري التعميم...' : 'اعتماد وتعميم للجميع'}
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  openPortal(verifiedSession?.portal === 'root_vault' ? 'root_vault' : 'sys_ctrl')
                }
                className="px-3 py-1.5 rounded-lg bg-[#960112] hover:bg-[#5E000B] border border-[#FFA800]/45 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Pencil className="h-3.5 w-3.5" />
                العودة للتعديل
              </button>

              <button
                type="button"
                onClick={() => {
                  setPreviewDraftConfig(null);
                  setPreviewDraftContact(null);
                  setPreviewViewport('responsive');
                }}
                className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#FFF1D6] text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <X className="h-3.5 w-3.5" />
                إلغاء المعاينة
              </button>
            </div>
          </div>
        </div>
      )}

      {previewNotice && (
        <div className="no-print bg-[#EDF8F1] border-b border-[#174E2B]/30 px-4 py-2 text-center text-xs sm:text-sm font-bold text-[#174E2B]">
          {previewNotice}
        </div>
      )}

      <div
        className={
          isPreviewActive && previewViewport === 'mobile'
            ? 'w-full max-w-[400px] mx-auto my-4 rounded-3xl border-4 border-[#5E000B] shadow-2xl overflow-hidden flex-1 flex flex-col relative'
            : 'flex-1 flex flex-col relative'
        }
      >
        <BackgroundDecorations showWatermark={activeConfig.layout.showWatermark} />

        {/* Header (Title & Subtitle only, no logo images) */}
        <header className="eng-header eng-header-shimmer text-white relative z-10 no-print">
          <div className={`${containerMaxWidth} mx-auto px-3.5 sm:px-6 py-3.5 sm:py-5`}>
            <div className={`flex items-center gap-4 ${headerAlignmentClass}`}>
              <div>
                <h1 className="text-base sm:text-2xl font-extrabold tracking-tight text-white">
                  {activeConfig.siteName}
                </h1>
                <p className="text-[11px] sm:text-sm text-[#FFF1D6] mt-0.5 leading-snug">
                  {activeConfig.subtitle}
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main
          className={`flex-1 w-full ${containerMaxWidth} mx-auto px-3 sm:px-6 py-4 sm:py-7 space-y-5 sm:space-y-6 relative z-10`}
        >
          {sectionOrder.map((sec) => renderSection(sec))}

          {!emergency.maintenanceMode &&
            activeConfig.sections.digitalPortal.placement === 'bottom_of_page' && (
              <DigitalPortalSection portal={activeConfig.sections.digitalPortal} />
            )}

          {!emergency.maintenanceMode && (
            <ContactSection settings={activeContactSettings} />
          )}

          {/* Print-only Certificate Layout */}
          <PrintCertificate
            config={activeConfig}
            university={university}
            result={result}
          />
        </main>

        {/* Rich Maroon Footer */}
        <footer className="eng-footer relative z-10 py-4 px-3.5 sm:px-6 text-[#FFF1D6] no-print">
          <div
            className={`${containerMaxWidth} mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 text-xs`}
          >
            <p className="font-semibold text-center sm:text-right leading-relaxed">
              {activeConfig.footerText}
            </p>

            {activeConfig.layout.showFooterLogos && (
              <div className="flex items-center gap-2.5 sm:gap-3">
                <img
                  onClick={handleEngineeringLogoClick}
                  src={BRAND_LOGOS.engineering}
                  alt="لجنة كلية الهندسة"
                  className="h-10 w-10 rounded-lg object-contain bg-white p-1 border border-[#FFA800]/60 eng-footer-logo select-none cursor-default"
                  referrerPolicy="no-referrer"
                />
                <img
                  onClick={handleTasharakLogoClick}
                  src={BRAND_LOGOS.tasharak}
                  alt="التجمع الشبابي تشارك"
                  className="h-10 w-10 rounded-lg object-contain bg-white p-1 border border-[#FFA800]/60 eng-footer-logo select-none cursor-default"
                  referrerPolicy="no-referrer"
                />
              </div>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
