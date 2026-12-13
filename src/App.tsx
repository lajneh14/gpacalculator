import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { Info, ShieldAlert, Wrench } from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { BackgroundDecorations } from './components/BackgroundDecorations';
import { CalculatorWorkspace } from './components/CalculatorWorkspace';
import { EligibilityAccordion } from './components/EligibilityAccordion';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GrantsCalculatorSection } from './components/GrantsCalculatorSection';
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
  EmergencyState,
  fetchAdminRecord,
  OWNER_EMAIL,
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
  const [emergency, setEmergency] = useState<EmergencyState>({
    maintenanceMode: false,
    maintenanceMessage: 'الموقع قيد التحديث الهندسي الطارئ حالياً، سنعود قريباً.',
    adminsFrozen: false,
    globalSessionCutoff: 0,
    updatedBy: OWNER_EMAIL,
    updatedAtMs: 0,
  });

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
        const data = snap.data() as Partial<CalculatorSiteConfig>;
        const mergedSections = {
          ...DEFAULT_CALCULATOR_CONFIG.sections,
          ...(data.sections || {}),
        };
        if (mergedSections.linksTitle === 'القنوات والصفحات الرسمية') {
          mergedSections.linksTitle = 'الصفحات الرسمية';
        }
        setConfig({
          ...DEFAULT_CALCULATOR_CONFIG,
          ...data,
          sections: mergedSections,
          layout: { ...DEFAULT_CALCULATOR_CONFIG.layout, ...(data.layout || {}) },
          officialLinks: Array.isArray(data.officialLinks)
            ? data.officialLinks
            : DEFAULT_CALCULATOR_CONFIG.officialLinks,
        });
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
          updatedBy: String(d.updatedBy || OWNER_EMAIL),
          updatedAtMs: Date.now(),
        });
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
        signOutFirebase().catch(() => {});
        return;
      }
      // Also check individual admin sessionVersion/status when emergency updates or on mount
      fetchAdminRecord(verifiedSession.email)
        .then((rec) => {
          if (
            !rec ||
            rec.status !== 'active' ||
            rec.sessionVersion !== verifiedSession.sessionVersion
          ) {
            setVerifiedSession(null);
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

  const university = useMemo(
    () => getUniversityById(calcState.universityId),
    [calcState.universityId]
  );

  const result = useMemo(
    () => calculateUniversityGpa(calcState, university),
    [calcState, university]
  );

  // Debounced analytics for calculation attempts (avoids quota spam on typing)
  const firstRunRef = useRef(true);
  useEffect(() => {
    if (firstRunRef.current) {
      firstRunRef.current = false;
      return;
    }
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
  }, [calcState, university, result.isValid, result.errors]);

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
    trackAnalyticsEvent({
      eventType: 'print',
      universityId: calcState.universityId,
      governorate: calcState.governorate,
      mode: calcState.mode,
      selectedItems: ['طباعة الشهادة', university.shortName],
    });
    window.print();
  };

  const handleDownloadOfflineHtml = async () => {
    trackAnalyticsEvent({
      eventType: 'download_html',
      universityId: calcState.universityId,
      governorate: calcState.governorate,
      mode: calcState.mode,
      selectedItems: ['تنزيل نسخة للطباعة', university.shortName],
    });
    await downloadOfflinePrintableHtml(config, university, result, calcState.governorate);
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
        onConfigUpdated={setConfig}
        onSessionCleared={() => setVerifiedSession(null)}
        onExitPortal={exitPortal}
      />
    );
  }

  const containerMaxWidth =
    config.layout.containerWidth === 'compact'
      ? 'max-w-[980px]'
      : config.layout.containerWidth === 'wide'
      ? 'max-w-[1320px]'
      : 'max-w-[1180px]';

  const headerAlignmentClass =
    config.layout.headerAlign === 'center'
      ? 'flex-col text-center justify-center'
      : config.layout.headerAlign === 'right'
      ? 'flex-wrap justify-start'
      : 'flex-wrap justify-between';

  const renderSection = (key: PageSectionKey) => {
    if (config.layout.hiddenSections?.includes(key)) return null;

    if (key === 'disclaimer') {
      return (
        <section
          key="disclaimer"
          className="rounded-xl bg-[#FFF1D6] border border-[#FFA800]/55 px-4 py-3.5 sm:px-5 sm:py-4 no-print"
        >
          <div className="flex items-start gap-3">
            <Info className="h-5 w-5 text-[#960112] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2
                onClick={handleDisclaimerTitleClick}
                className="text-sm font-extrabold text-[#5E000B] select-none cursor-default"
              >
                {config.disclaimerTitle}
              </h2>
              <p className="text-xs sm:text-sm text-[#23080B] leading-relaxed">
                {config.disclaimerText}
              </p>
            </div>
          </div>
        </section>
      );
    }

    if (key === 'calculator') {
      if (emergency.maintenanceMode) {
        return (
          <section key="maintenance" className="eng-card-lg p-8 text-center space-y-3">
            <Wrench className="h-12 w-12 text-[#960112] mx-auto" />
            <h2 className="text-xl font-extrabold text-[#5E000B]">تحديث طارئ قيد التنفيذ</h2>
            <p className="text-sm text-[#5C3A3E] max-w-lg mx-auto leading-relaxed">
              {emergency.maintenanceMessage}
            </p>
          </section>
        );
      }

      return (
        <CalculatorWorkspace
          key="calculator"
          config={config}
          state={calcState}
          university={university}
          result={result}
          onChangeState={setCalcState}
          onPrintCertificate={handlePrintCertificate}
          onDownloadOfflineHtml={handleDownloadOfflineHtml}
          onResetForm={() => setCalcState(createInitialCalculatorState())}
        />
      );
    }

    if (key === 'eligibility') {
      return (
        <EligibilityAccordion
          key="eligibility"
          title={config.sections.eligibilityTitle}
          generalItems={config.sections.eligibilityItems}
          university={university}
        />
      );
    }

    if (key === 'links') {
      return (
        <div key="links" className="space-y-6">
          <GrantsCalculatorSection />
          <OfficialLinksSection
            title={config.sections.linksTitle}
            links={config.officialLinks}
          />
        </div>
      );
    }

    return null;
  };

  const sectionOrder: PageSectionKey[] =
    config.layout.sectionOrder?.length === 4
      ? config.layout.sectionOrder
      : ['disclaimer', 'calculator', 'eligibility', 'links'];

  return (
    <div className="min-h-screen flex flex-col relative">
      <BackgroundDecorations showWatermark={config.layout.showWatermark} />

      {/* Header (Title & Subtitle only, no logo images) */}
      <header className="eng-header eng-header-shimmer text-white relative z-10 no-print">
        <div className={`${containerMaxWidth} mx-auto px-4 sm:px-6 py-4 sm:py-5`}>
          <div className={`flex items-center gap-4 ${headerAlignmentClass}`}>
            <div>
              <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-white">
                {config.siteName}
              </h1>
              <p className="text-xs sm:text-sm text-[#FFF1D6] mt-0.5 leading-snug">
                {config.subtitle}
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className={`flex-1 w-full ${containerMaxWidth} mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 relative z-10`}>
        {sectionOrder.map((sec) => renderSection(sec))}

        {/* Print-only Certificate Layout */}
        <PrintCertificate
          config={config}
          university={university}
          result={result}
          governorate={calcState.governorate}
        />
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-[rgba(94,0,11,0.14)] bg-white/80 backdrop-blur-sm py-5 px-4 no-print">
        <div
          className={`${containerMaxWidth} mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#5C3A3E]`}
        >
          <p className="font-semibold text-center sm:text-right">{config.footerText}</p>

          {config.layout.showFooterLogos && (
            <div className="flex items-center gap-3">
              <img
                onClick={handleEngineeringLogoClick}
                src={BRAND_LOGOS.engineering}
                alt="لجنة كلية الهندسة"
                className="h-10 w-10 rounded-lg object-contain bg-white p-1 border border-[rgba(94,0,11,0.12)] eng-footer-logo select-none cursor-default"
                referrerPolicy="no-referrer"
              />
              <img
                onClick={handleTasharakLogoClick}
                src={BRAND_LOGOS.tasharak}
                alt="التجمع الشبابي تشارك"
                className="h-10 w-auto rounded-lg object-contain bg-white px-2 py-1 border border-[rgba(94,0,11,0.12)] eng-footer-logo select-none cursor-default"
                referrerPolicy="no-referrer"
              />
            </div>
          )}
        </div>
      </footer>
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
