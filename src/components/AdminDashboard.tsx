import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Link2,
  FileText,
  History,
  MapPin,
  ArchiveRestore,
  Users,
  ShieldAlert,
  LayoutGrid,
  KeyRound,
  RefreshCw,
  Download,
  Trash2,
  Plus,
  ArrowUp,
  ArrowDown,
  Save,
  LogOut,
  ArrowRight,
  Lock,
  Unlock,
  PowerOff,
  Wrench,
  Eye,
  EyeOff,
  RotateCcw,
} from 'lucide-react';
import {
  BRAND_LOGOS,
  CalculatorSiteConfig,
  DEFAULT_CALCULATOR_CONFIG,
  OfficialLinkItem,
  PageSectionKey,
  QuestionStepKey,
} from '../data/defaultConfig';
import { getUniversityById } from '../data/universities';
import {
  AnalyticsPeriod,
  AnalyticsRecord,
  filterEventsByPeriod,
  summarizeAnalytics,
} from '../services/analyticsService';
import {
  AccessLogEntry,
  AdminAccountRecord,
  AnalyticsSnapshotRecord,
  AuditLogEntry,
  backupAnalyticsSnapshot,
  clearAnalyticsBatchWithBackup,
  ConfigSnapshotRecord,
  deleteAdminAccount,
  EmergencyState,
  fetchAccessLogs,
  fetchAllAdmins,
  fetchAnalyticsEventsList,
  fetchAnalyticsSnapshots,
  fetchAuditLogs,
  fetchConfigSnapshots,
  fetchEmergencyState,
  logRootPasswordChange,
  normalizeUrl,
  restoreAnalyticsSnapshot,
  resetRootBootstrap,
  saveConfigWithSnapshot,
  saveEmergencyState,
  updateAdminStatusOrSession,
  upsertAdminAccount,
} from '../services/dbService';
import { changeCurrentRootPassword, signOutFirebase } from '../services/firebase';
import { hashVaultPasscode } from '../services/securityGuard';
import { formatDateArabic, toArabicDigits } from '../utils/arabicNumbers';
import { VerifiedAdminSession } from './SecurityGateModal';

interface AdminDashboardProps {
  session: VerifiedAdminSession;
  config: CalculatorSiteConfig;
  onConfigUpdated: (nextConfig: CalculatorSiteConfig) => void;
  onSessionCleared: () => void;
  onExitPortal: () => void;
}

type AdminTabId =
  | 'analytics'
  | 'links'
  | 'texts'
  | 'audit_logs'
  | 'access_logs'
  | 'config_snapshots'
  | 'accounts'
  | 'backup_self'
  | 'root_emergency'
  | 'root_layout'
  | 'root_vault_control';

export function AdminDashboard({
  session,
  config,
  onConfigUpdated,
  onSessionCleared,
  onExitPortal,
}: AdminDashboardProps) {
  const isRoot = session.role === 'root_admin';
  const isSuperOrRoot = session.role === 'super_admin' || isRoot;

  const [activeTab, setActiveTab] = useState<AdminTabId>('analytics');
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Analytics state
  const [events, setEvents] = useState<AnalyticsRecord[]>([]);
  const [period, setPeriod] = useState<AnalyticsPeriod>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  // Editable config drafts
  const [draftConfig, setDraftConfig] = useState<CalculatorSiteConfig>(config);
  const [eligibilityText, setEligibilityText] = useState(
    config.sections.eligibilityItems.join('\n')
  );

  // Logs & snapshots & accounts
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [rootAuditLogs, setRootAuditLogs] = useState<AuditLogEntry[]>([]);
  const [accessLogs, setAccessLogs] = useState<AccessLogEntry[]>([]);
  const [configSnapshots, setConfigSnapshots] = useState<ConfigSnapshotRecord[]>([]);
  const [analyticsSnapshots, setAnalyticsSnapshots] = useState<AnalyticsSnapshotRecord[]>([]);
  const [adminsList, setAdminsList] = useState<AdminAccountRecord[]>([]);
  const [emergency, setEmergency] = useState<EmergencyState>({
    maintenanceMode: false,
    maintenanceMessage: '',
    adminsFrozen: false,
    globalSessionCutoff: 0,
    updatedBy: '',
    updatedAtMs: 0,
  });

  // Forms state
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<'admin' | 'super_admin'>('admin');
  const [newAdminPass, setNewAdminPass] = useState('');
  const [myCurrentPassword, setMyCurrentPassword] = useState('');
  const [myNewPasscode, setMyNewPasscode] = useState('');
  const [rootCurrentPassword, setRootCurrentPassword] = useState('');
  const [rootNewPassword, setRootNewPassword] = useState('');

  useEffect(() => {
    setDraftConfig(config);
    setEligibilityText(config.sections.eligibilityItems.join('\n'));
  }, [config]);

  const notify = (type: 'ok' | 'err', text: string) => {
    setBanner({ type, text });
  };

  const loadAnalytics = useCallback(async () => {
    setBusy(true);
    try {
      const list = await fetchAnalyticsEventsList(500);
      setEvents(list);
    } catch (e) {
      notify('err', e instanceof Error ? e.message : 'تعذر تحميل التحليلات.');
    } finally {
      setBusy(false);
    }
  }, []);

  const loadGovernanceData = useCallback(async () => {
    if (!isSuperOrRoot) return;
    setBusy(true);
    try {
      const [aud, acc, cfgSnaps, adm, em] = await Promise.all([
        fetchAuditLogs('admin_audit_logs', 80),
        fetchAccessLogs(80),
        fetchConfigSnapshots(40),
        fetchAllAdmins(),
        fetchEmergencyState(),
      ]);
      setAuditLogs(aud);
      setAccessLogs(acc);
      setConfigSnapshots(cfgSnaps);
      setAdminsList(adm);
      setEmergency(em);

      if (isRoot) {
        const [rAud, aSnaps] = await Promise.all([
          fetchAuditLogs('root_audit_logs', 80),
          fetchAnalyticsSnapshots(40),
        ]);
        setRootAuditLogs(rAud);
        setAnalyticsSnapshots(aSnaps);
      }
    } catch (e) {
      notify('err', e instanceof Error ? e.message : 'تعذر تحميل بيانات الإدارة.');
    } finally {
      setBusy(false);
    }
  }, [isSuperOrRoot, isRoot]);

  useEffect(() => {
    loadAnalytics();
    if (isSuperOrRoot) {
      loadGovernanceData();
    }
  }, [loadAnalytics, loadGovernanceData, isSuperOrRoot]);

  const filteredEvents = useMemo(
    () => filterEventsByPeriod(events, period, customFrom, customTo),
    [events, period, customFrom, customTo]
  );

  const summary = useMemo(() => summarizeAnalytics(filteredEvents), [filteredEvents]);

  const downloadJson = (filename: string, data: unknown) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const downloadDataJs = () => {
    const content = `// Generated Config Export\nexport const CALCULATOR_CONFIG = ${JSON.stringify(
      draftConfig,
      null,
      2
    )};\n`;
    const blob = new Blob([content], { type: 'application/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'data.js';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSaveConfig = async (
    nextCfg: CalculatorSiteConfig,
    label: string,
    details: string
  ) => {
    setBusy(true);
    try {
      await saveConfigWithSnapshot(
        nextCfg,
        session.email,
        isRoot ? 'root_admin' : 'super_admin',
        label,
        details
      );
      onConfigUpdated(nextCfg);
      await loadGovernanceData();
      notify('ok', 'تم حفظ التعديلات وتوثيق نسخة احتياطية تلقائية بنجاح.');
    } catch (e) {
      notify('err', e instanceof Error ? e.message : 'تعذر حفظ الإعدادات.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddLink = () => {
    const newItem: OfficialLinkItem = {
      id: `lnk_${Date.now()}`,
      title: 'رابط رسمي جديد',
      description: 'وصف مختصر للصفحة',
      url: 'https://',
      platform: 'website',
      logoUrl: BRAND_LOGOS.engineering,
      order: draftConfig.officialLinks.length + 1,
    };
    setDraftConfig((prev) => ({
      ...prev,
      officialLinks: [...prev.officialLinks, newItem],
    }));
  };

  const handleMoveLink = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draftConfig.officialLinks.length) return;
    const copy = [...draftConfig.officialLinks];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    setDraftConfig((prev) => ({
      ...prev,
      officialLinks: copy.map((l, i) => ({ ...l, order: i + 1 })),
    }));
  };

  const handleMoveSection = (idx: number, dir: -1 | 1) => {
    const order = [...draftConfig.layout.sectionOrder];
    const target = idx + dir;
    if (target < 0 || target >= order.length) return;
    const [item] = order.splice(idx, 1);
    order.splice(target, 0, item);
    setDraftConfig((prev) => ({
      ...prev,
      layout: { ...prev.layout, sectionOrder: order },
    }));
  };

  const handleToggleSectionVisibility = (sec: PageSectionKey) => {
    const hidden = draftConfig.layout.hiddenSections || [];
    const exists = hidden.includes(sec);
    const nextHidden = exists ? hidden.filter((s) => s !== sec) : [...hidden, sec];
    setDraftConfig((prev) => ({
      ...prev,
      layout: { ...prev.layout, hiddenSections: nextHidden },
    }));
  };

  const handleMoveQuestion = (idx: number, dir: -1 | 1) => {
    const order = [...draftConfig.layout.questionOrder];
    const target = idx + dir;
    if (target < 0 || target >= order.length) return;
    const [item] = order.splice(idx, 1);
    order.splice(target, 0, item);
    setDraftConfig((prev) => ({
      ...prev,
      layout: { ...prev.layout, questionOrder: order },
    }));
  };

  const handleSignOut = async () => {
    await signOutFirebase();
    onSessionCleared();
    onExitPortal();
  };

  const tabs: { id: AdminTabId; label: string; icon: React.ReactNode; minRole: 'admin' | 'super_admin' | 'root_admin' }[] = [
    { id: 'analytics', label: 'التحليلات العامة', icon: <BarChart3 className="h-4 w-4" />, minRole: 'admin' },
    { id: 'links', label: 'الروابط الرسمية', icon: <Link2 className="h-4 w-4" />, minRole: 'super_admin' },
    { id: 'texts', label: 'النصوص والتنويهات', icon: <FileText className="h-4 w-4" />, minRole: 'super_admin' },
    { id: 'audit_logs', label: 'سجل التعديلات', icon: <History className="h-4 w-4" />, minRole: 'super_admin' },
    { id: 'access_logs', label: 'سجل دخول الإدارة', icon: <MapPin className="h-4 w-4" />, minRole: 'super_admin' },
    { id: 'config_snapshots', label: 'النسخ التلقائية', icon: <ArchiveRestore className="h-4 w-4" />, minRole: 'super_admin' },
    { id: 'accounts', label: 'الحسابات', icon: <Users className="h-4 w-4" />, minRole: 'super_admin' },
    { id: 'backup_self', label: 'تصدير وكلمة المرور', icon: <KeyRound className="h-4 w-4" />, minRole: 'super_admin' },
    { id: 'root_emergency', label: 'التحكم الطارئ والحماية', icon: <ShieldAlert className="h-4 w-4" />, minRole: 'root_admin' },
    { id: 'root_layout', label: 'ترتيب وتخطيط الموقع', icon: <LayoutGrid className="h-4 w-4" />, minRole: 'root_admin' },
    { id: 'root_vault_control', label: 'خزنة المالك والسجلات', icon: <Lock className="h-4 w-4" />, minRole: 'root_admin' },
  ];

  const visibleTabs = tabs.filter((t) => {
    if (t.minRole === 'admin') return true;
    if (t.minRole === 'super_admin') return isSuperOrRoot;
    return isRoot;
  });

  const sectionLabels: Record<PageSectionKey, string> = {
    disclaimer: 'قسم التنويه',
    calculator: 'حاسبة المعدل والنتيجة',
    eligibility: 'شروط الأهلية وجدول التقديرات',
    links: 'روابط الصفحات الرسمية',
  };

  const questionLabels: Record<QuestionStepKey, string> = {
    university: 'اختيار الجامعة والمحافظة',
    mode: 'طريقة ونوع الحساب',
    previous: 'السجل التراكمي السابق',
    courses: 'مساقات الفصل / الهدف',
  };

  return (
    <div className="min-h-screen bg-[#FFF9EF] text-[#23080B]">
      {/* Top Bar */}
      <header className="eng-header text-white px-4 sm:px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src={BRAND_LOGOS.engineering}
              alt="لجنة كلية الهندسة"
              className="h-10 w-10 rounded-lg bg-white p-1 object-contain"
              referrerPolicy="no-referrer"
            />
            <div>
              <h1 className="text-base sm:text-lg font-extrabold">
                {isRoot
                  ? 'خزنة المالك المخفي — التحكم الكامل'
                  : session.role === 'super_admin'
                  ? 'لوحة السوبر أدمن — الإدارة الشاملة'
                  : 'لوحة التحليلات العامة — أدمن'}
              </h1>
              <p className="text-xs text-[#FFF1D6]">
                {session.displayName} · {session.username || session.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExitPortal}
              className="min-h-[40px] px-3.5 py-2 bg-white/15 hover:bg-white/25 text-white text-xs font-bold eng-btn-radius inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowRight className="h-4 w-4" />
              معاينة الموقع
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="min-h-[40px] px-3.5 py-2 bg-[#FFA800] text-[#23080B] hover:bg-[#FFB933] text-xs font-extrabold eng-btn-radius inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              خروج آمن
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        {banner && (
          <div
            className={`rounded-xl p-3.5 text-sm font-bold flex items-center justify-between gap-3 ${
              banner.type === 'ok'
                ? 'bg-[#EDF8F1] text-[#174E2B] border border-[#174E2B]/20'
                : 'bg-[#FFF0F1] text-[#B40014] border border-[#B40014]/25'
            }`}
          >
            <span>{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-xs underline cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        )}

        {/* Horizontal scrollable tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {visibleTabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 min-h-[44px] px-3.5 py-2 eng-btn-radius text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#960112] text-white shadow-sm'
                    : 'bg-white text-[#5E000B] border border-[rgba(94,0,11,0.14)] hover:bg-[#FDF5E6]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: ANALYTICS */}
        {activeTab === 'analytics' && (
          <div className="space-y-5">
            <div className="eng-card-lg p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      ['all', 'منذ الإطلاق'],
                      ['week', 'آخر أسبوع'],
                      ['month', 'آخر شهر'],
                      ['custom', 'فترة مخصصة'],
                    ] as [AnalyticsPeriod, string][]
                  ).map(([pId, pLabel]) => (
                    <button
                      key={pId}
                      type="button"
                      onClick={() => setPeriod(pId)}
                      className={`min-h-[40px] px-3 py-1.5 eng-btn-radius text-xs font-bold cursor-pointer ${
                        period === pId
                          ? 'bg-[#5E000B] text-white'
                          : 'bg-[#FDF5E6] text-[#5E000B] border border-[rgba(94,0,11,0.14)]'
                      }`}
                    >
                      {pLabel}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={loadAnalytics}
                    className="min-h-[40px] px-3 py-1.5 bg-white border border-[rgba(94,0,11,0.2)] eng-btn-radius text-xs font-bold text-[#5E000B] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
                    تحديث
                  </button>

                  {isSuperOrRoot && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          downloadJson(`analytics-${Date.now()}.json`, {
                            period,
                            summary,
                            events: filteredEvents,
                          })
                        }
                        className="min-h-[40px] px-3 py-1.5 bg-[#FFF1D6] border border-[#FFA800] eng-btn-radius text-xs font-bold text-[#5E000B] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        تصدير JSON
                      </button>

                      <button
                        type="button"
                        disabled={busy || !filteredEvents.length}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await backupAnalyticsSnapshot(
                              filteredEvents,
                              session.email,
                              'نسخة احتياطية يدوية من لوحة التحليلات',
                              `نسخة تحليلات (${filteredEvents.length})`
                            );
                            await loadGovernanceData();
                            notify('ok', 'تم حفظ نسخة احتياطية للتحليلات في سجل المالك بنجاح.');
                          } catch (e) {
                            notify('err', e instanceof Error ? e.message : 'تعذر الحفظ.');
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="min-h-[40px] px-3 py-1.5 bg-[#960112] text-white eng-btn-radius text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                      >
                        <Save className="h-3.5 w-3.5" />
                        حفظ نسخة الآن
                      </button>

                      <button
                        type="button"
                        disabled={busy || !filteredEvents.length}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            const count = await clearAnalyticsBatchWithBackup(
                              filteredEvents,
                              session.email,
                              isRoot ? 'root_admin' : 'super_admin'
                            );
                            await loadAnalytics();
                            await loadGovernanceData();
                            notify(
                              'ok',
                              `تم مسح ${toArabicDigits(count)} حدثاً بعد حفظ نسخة احتياطية تلقائية في خزنة المالك.`
                            );
                          } catch (e) {
                            notify('err', e instanceof Error ? e.message : 'تعذر المسح.');
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="min-h-[40px] px-3 py-1.5 bg-[#FFF0F1] border border-[#B40014]/30 text-[#B40014] eng-btn-radius text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        مسح دفعة (مع نسخة احتياطية)
                      </button>
                    </>
                  )}
                </div>
              </div>

              {period === 'custom' && (
                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[rgba(94,0,11,0.1)] text-xs">
                  <label className="font-bold text-[#5E000B]">من تاريخ:</label>
                  <input
                    type="date"
                    value={customFrom}
                    onChange={(e) => setCustomFrom(e.target.value)}
                    className="min-h-[38px] px-2.5 py-1 bg-white border border-[rgba(94,0,11,0.2)] rounded-lg"
                  />
                  <label className="font-bold text-[#5E000B]">← إلى تاريخ:</label>
                  <input
                    type="date"
                    value={customTo}
                    onChange={(e) => setCustomTo(e.target.value)}
                    className="min-h-[38px] px-2.5 py-1 bg-white border border-[rgba(94,0,11,0.2)] rounded-lg"
                  />
                </div>
              )}

              {/* KPI Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                {[
                  { label: 'إجمالي الزيارات', val: summary.totalVisits },
                  { label: 'محاولات حساب ناجحة', val: summary.calcSuccessCount },
                  { label: 'محاولات حساب خاطئة', val: summary.calcErrorCount },
                  { label: 'الطباعة والتنزيل', val: summary.printCount + summary.downloadCount },
                ].map((k) => (
                  <div key={k.label} className="eng-card-md p-3.5">
                    <div className="text-xs text-[#5C3A3E]">{k.label}</div>
                    <div className="mt-1 text-2xl font-extrabold tabular-nums-strict text-[#5E000B]">
                      {toArabicDigits(k.val)}
                    </div>
                  </div>
                ))}
              </div>

              {/* Devices & Tops */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-xl border border-[rgba(94,0,11,0.12)] bg-white p-4 space-y-2">
                  <h3 className="text-sm font-bold text-[#5E000B]">الأجهزة المستخدمة</h3>
                  <div className="text-xs space-y-1.5 tabular-nums-strict">
                    <div className="flex justify-between">
                      <span>هاتف محمول</span>
                      <strong>{toArabicDigits(summary.mobileCount)}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>تابلت</span>
                      <strong>{toArabicDigits(summary.tabletCount)}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>حاسوب</span>
                      <strong>{toArabicDigits(summary.desktopCount)}</strong>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-[rgba(94,0,11,0.12)] bg-white p-4 space-y-2">
                  <h3 className="text-sm font-bold text-[#5E000B]">أكثر الجامعات اختياراً</h3>
                  <div className="text-xs space-y-1.5 tabular-nums-strict">
                    {summary.topUniversities.length ? (
                      summary.topUniversities.map((u) => (
                        <div key={u.label} className="flex justify-between gap-2">
                          <span className="truncate">{getUniversityById(u.label).shortName}</span>
                          <strong>{toArabicDigits(u.count)}</strong>
                        </div>
                      ))
                    ) : (
                      <span className="text-[#5C3A3E]">لا توجد بيانات كافية</span>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-[rgba(94,0,11,0.12)] bg-white p-4 space-y-2">
                  <h3 className="text-sm font-bold text-[#5E000B]">أكثر المحافظات</h3>
                  <div className="text-xs space-y-1.5 tabular-nums-strict">
                    {summary.topGovernorates.length ? (
                      summary.topGovernorates.map((g) => (
                        <div key={g.label} className="flex justify-between gap-2">
                          <span className="truncate">{g.label}</span>
                          <strong>{toArabicDigits(g.count)}</strong>
                        </div>
                      ))
                    ) : (
                      <span className="text-[#5C3A3E]">لا توجد بيانات كافية</span>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-[rgba(94,0,11,0.12)] bg-white p-4 space-y-2">
                  <h3 className="text-sm font-bold text-[#5E000B]">أكثر البنود اختياراً</h3>
                  <div className="text-xs space-y-1.5 tabular-nums-strict">
                    {summary.topSelectedItems.length ? (
                      summary.topSelectedItems.map((it) => (
                        <div key={it.label} className="flex justify-between gap-2">
                          <span className="truncate">{it.label}</span>
                          <strong>{toArabicDigits(it.count)}</strong>
                        </div>
                      ))
                    ) : (
                      <span className="text-[#5C3A3E]">لا توجد بيانات كافية</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Recent Events Log */}
              <div>
                <h3 className="text-sm font-bold text-[#5E000B] mb-2">سجل آخر العمليات</h3>
                <div className="overflow-x-auto rounded-xl border border-[rgba(94,0,11,0.14)]">
                  <table className="w-full text-xs text-right border-collapse">
                    <thead>
                      <tr className="bg-[#5E000B] text-white">
                        <th className="py-2 px-3">الحدث</th>
                        <th className="py-2 px-3">الجامعة</th>
                        <th className="py-2 px-3">المحافظة</th>
                        <th className="py-2 px-3">الجهاز</th>
                        <th className="py-2 px-3">الوقت</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.recentEvents.slice(0, 20).map((ev, i) => (
                        <tr key={ev.id} className={i % 2 === 0 ? 'bg-white' : 'bg-[#FDF5E6]/60'}>
                          <td className="py-2 px-3 font-bold text-[#960112]">{ev.eventType}</td>
                          <td className="py-2 px-3">{getUniversityById(ev.universityId).shortName}</td>
                          <td className="py-2 px-3">{ev.governorate}</td>
                          <td className="py-2 px-3">{ev.deviceType}</td>
                          <td className="py-2 px-3 tabular-nums-strict">
                            {formatDateArabic(ev.createdAtMs)}
                          </td>
                        </tr>
                      ))}
                      {!summary.recentEvents.length && (
                        <tr>
                          <td colSpan={5} className="py-4 text-center text-[#5C3A3E]">
                            لا توجد عمليات مسجلة ضمن هذه الفترة.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: OFFICIAL LINKS */}
        {activeTab === 'links' && isSuperOrRoot && (
          <div className="eng-card-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-[#5E000B]">إدارة روابط الصفحات الرسمية</h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddLink}
                  className="min-h-[40px] px-3.5 py-2 bg-[#FFF1D6] text-[#5E000B] border border-[#FFA800] eng-btn-radius text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  إضافة رابط
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    handleSaveConfig(draftConfig, 'تحديث الروابط الرسمية', 'تعديل قائمة الروابط الرسمية')
                  }
                  className="min-h-[40px] px-4 py-2 bg-[#960112] text-white eng-btn-radius text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="h-4 w-4" />
                  حفظ وتعميم
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {draftConfig.officialLinks.map((lnk, idx) => (
                <div key={lnk.id} className="eng-card-md p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-3">
                    <label className="block text-[11px] font-bold text-[#5C3A3E] mb-1">العنوان</label>
                    <input
                      type="text"
                      value={lnk.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraftConfig((p) => ({
                          ...p,
                          officialLinks: p.officialLinks.map((o) =>
                            o.id === lnk.id ? { ...o, title: val } : o
                          ),
                        }));
                      }}
                      className="w-full min-h-[40px] px-3 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg text-sm"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-[11px] font-bold text-[#5C3A3E] mb-1">الرابط (يُصحح تلقائياً)</label>
                    <input
                      type="text"
                      value={lnk.url}
                      onBlur={(e) => {
                        const fixed = normalizeUrl(e.target.value);
                        setDraftConfig((p) => ({
                          ...p,
                          officialLinks: p.officialLinks.map((o) =>
                            o.id === lnk.id ? { ...o, url: fixed } : o
                          ),
                        }));
                      }}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraftConfig((p) => ({
                          ...p,
                          officialLinks: p.officialLinks.map((o) =>
                            o.id === lnk.id ? { ...o, url: val } : o
                          ),
                        }));
                      }}
                      className="w-full min-h-[40px] px-3 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg text-sm"
                      dir="ltr"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-bold text-[#5C3A3E] mb-1">المنصة</label>
                    <select
                      value={lnk.platform}
                      onChange={(e) => {
                        const val = e.target.value as OfficialLinkItem['platform'];
                        setDraftConfig((p) => ({
                          ...p,
                          officialLinks: p.officialLinks.map((o) =>
                            o.id === lnk.id ? { ...o, platform: val } : o
                          ),
                        }));
                      }}
                      className="w-full min-h-[40px] px-2.5 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg text-xs font-bold"
                    >
                      <option value="website">موقع رسمي</option>
                      <option value="facebook">Facebook</option>
                      <option value="instagram">Instagram</option>
                      <option value="telegram">Telegram</option>
                      <option value="whatsapp">WhatsApp</option>
                      <option value="youtube">YouTube</option>
                      <option value="linkedin">LinkedIn</option>
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-bold text-[#5C3A3E] mb-1">الشعار</label>
                    <select
                      value={lnk.logoUrl}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraftConfig((p) => ({
                          ...p,
                          officialLinks: p.officialLinks.map((o) =>
                            o.id === lnk.id ? { ...o, logoUrl: val } : o
                          ),
                        }));
                      }}
                      className="w-full min-h-[40px] px-2.5 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg text-xs font-bold"
                    >
                      <option value={BRAND_LOGOS.engineering}>شعار لجنة الهندسة</option>
                      <option value={BRAND_LOGOS.tasharak}>شعار تشارك</option>
                      <option value="">أيقونة المنصة فقط</option>
                    </select>
                  </div>

                  <div className="md:col-span-2 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleMoveLink(idx, -1)}
                      className="min-h-[40px] min-w-[36px] inline-flex items-center justify-center bg-white border border-[rgba(94,0,11,0.16)] rounded-lg cursor-pointer"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveLink(idx, 1)}
                      className="min-h-[40px] min-w-[36px] inline-flex items-center justify-center bg-white border border-[rgba(94,0,11,0.16)] rounded-lg cursor-pointer"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftConfig((p) => ({
                          ...p,
                          officialLinks: p.officialLinks.filter((o) => o.id !== lnk.id),
                        }))
                      }
                      className="min-h-[40px] min-w-[36px] inline-flex items-center justify-center bg-white border border-[#B40014]/25 text-[#B40014] rounded-lg cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="md:col-span-12">
                    <input
                      type="text"
                      placeholder="وصف قصير يظهر تحت العنوان..."
                      value={lnk.description}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraftConfig((p) => ({
                          ...p,
                          officialLinks: p.officialLinks.map((o) =>
                            o.id === lnk.id ? { ...o, description: val } : o
                          ),
                        }));
                      }}
                      className="w-full min-h-[38px] px-3 bg-white border border-[rgba(94,0,11,0.16)] rounded-lg text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: TEXTS & DISCLAIMERS */}
        {activeTab === 'texts' && isSuperOrRoot && (
          <div className="eng-card-lg p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-[#5E000B]">تعديل النصوص والتنويهات وعناوين الأقسام</h2>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  const updated: CalculatorSiteConfig = {
                    ...draftConfig,
                    sections: {
                      ...draftConfig.sections,
                      eligibilityItems: eligibilityText
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    },
                  };
                  handleSaveConfig(updated, 'تحديث النصوص والتنويهات', 'تعديل العناوين ونص التنويه والتذييل');
                }}
                className="min-h-[40px] px-4 py-2 bg-[#960112] text-white eng-btn-radius text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="h-4 w-4" />
                حفظ وتعميم للجميع
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-bold text-[#5E000B] mb-1">اسم الموقع</label>
                <input
                  type="text"
                  value={draftConfig.siteName}
                  onChange={(e) => setDraftConfig((p) => ({ ...p, siteName: e.target.value }))}
                  className="w-full min-h-[42px] px-3 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#5E000B] mb-1">العنوان الفرعي</label>
                <input
                  type="text"
                  value={draftConfig.subtitle}
                  onChange={(e) => setDraftConfig((p) => ({ ...p, subtitle: e.target.value }))}
                  className="w-full min-h-[42px] px-3 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#5E000B] mb-1">عنوان التنويه</label>
                <input
                  type="text"
                  value={draftConfig.disclaimerTitle}
                  onChange={(e) => setDraftConfig((p) => ({ ...p, disclaimerTitle: e.target.value }))}
                  className="w-full min-h-[42px] px-3 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#5E000B] mb-1">نص التذييل</label>
                <input
                  type="text"
                  value={draftConfig.footerText}
                  onChange={(e) => setDraftConfig((p) => ({ ...p, footerText: e.target.value }))}
                  className="w-full min-h-[42px] px-3 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-[#5E000B] mb-1">نص التنويه الكامل</label>
                <textarea
                  rows={3}
                  value={draftConfig.disclaimerText}
                  onChange={(e) => setDraftConfig((p) => ({ ...p, disclaimerText: e.target.value }))}
                  className="w-full p-3 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#5E000B] mb-1">عنوان قسم الحاسبة</label>
                <input
                  type="text"
                  value={draftConfig.sections.calculatorTitle}
                  onChange={(e) =>
                    setDraftConfig((p) => ({
                      ...p,
                      sections: { ...p.sections, calculatorTitle: e.target.value },
                    }))
                  }
                  className="w-full min-h-[42px] px-3 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#5E000B] mb-1">عنوان بطاقة النتيجة</label>
                <input
                  type="text"
                  value={draftConfig.sections.resultTitle}
                  onChange={(e) =>
                    setDraftConfig((p) => ({
                      ...p,
                      sections: { ...p.sections, resultTitle: e.target.value },
                    }))
                  }
                  className="w-full min-h-[42px] px-3 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#5E000B] mb-1">عنوان قسم الشروط والأهلية</label>
                <input
                  type="text"
                  value={draftConfig.sections.eligibilityTitle}
                  onChange={(e) =>
                    setDraftConfig((p) => ({
                      ...p,
                      sections: { ...p.sections, eligibilityTitle: e.target.value },
                    }))
                  }
                  className="w-full min-h-[42px] px-3 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#5E000B] mb-1">عنوان قسم الروابط الرسمية</label>
                <input
                  type="text"
                  value={draftConfig.sections.linksTitle}
                  onChange={(e) =>
                    setDraftConfig((p) => ({
                      ...p,
                      sections: { ...p.sections, linksTitle: e.target.value },
                    }))
                  }
                  className="w-full min-h-[42px] px-3 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-[#5E000B] mb-1">
                  بنود الإرشادات العامة (سطر لكل بند)
                </label>
                <textarea
                  rows={4}
                  value={eligibilityText}
                  onChange={(e) => setEligibilityText(e.target.value)}
                  className="w-full p-3 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg"
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: ADMIN AUDIT LOGS */}
        {activeTab === 'audit_logs' && isSuperOrRoot && (
          <div className="eng-card-lg p-5 space-y-3">
            <h2 className="text-base font-bold text-[#5E000B]">سجل تعديلات الإدارة (غير قابل للتعديل أو الحذف)</h2>
            <div className="overflow-x-auto rounded-xl border border-[rgba(94,0,11,0.14)]">
              <table className="w-full text-xs text-right border-collapse">
                <thead>
                  <tr className="bg-[#5E000B] text-white">
                    <th className="py-2.5 px-3">المنفّذ</th>
                    <th className="py-2.5 px-3">الرتبة</th>
                    <th className="py-2.5 px-3">الإجراء</th>
                    <th className="py-2.5 px-3">التفاصيل</th>
                    <th className="py-2.5 px-3">التوقيت</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((l, i) => (
                    <tr key={l.id} className={i % 2 === 0 ? 'bg-white' : 'bg-[#FDF5E6]/60'}>
                      <td className="py-2 px-3 font-bold">{l.actorEmail}</td>
                      <td className="py-2 px-3">{l.actorRole}</td>
                      <td className="py-2 px-3 font-bold text-[#960112]">{l.action}</td>
                      <td className="py-2 px-3">{l.details}</td>
                      <td className="py-2 px-3 tabular-nums-strict">{formatDateArabic(l.createdAtMs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 5: ACCESS LOGS */}
        {activeTab === 'access_logs' && isSuperOrRoot && (
          <div className="eng-card-lg p-5 space-y-3">
            <h2 className="text-base font-bold text-[#5E000B]">سجل دخول بوابة الإدارة والمواقع الجغرافية</h2>
            <div className="overflow-x-auto rounded-xl border border-[rgba(94,0,11,0.14)]">
              <table className="w-full text-xs text-right border-collapse">
                <thead>
                  <tr className="bg-[#5E000B] text-white">
                    <th className="py-2.5 px-3">البريد</th>
                    <th className="py-2.5 px-3">البوابة</th>
                    <th className="py-2.5 px-3">النتيجة</th>
                    <th className="py-2.5 px-3">الجهاز / المتصفح</th>
                    <th className="py-2.5 px-3">الموقع الجغرافي</th>
                    <th className="py-2.5 px-3">التوقيت</th>
                  </tr>
                </thead>
                <tbody>
                  {accessLogs.map((a, i) => (
                    <tr key={a.id} className={i % 2 === 0 ? 'bg-white' : 'bg-[#FDF5E6]/60'}>
                      <td className="py-2 px-3 font-bold">{a.email}</td>
                      <td className="py-2 px-3">{a.portal}</td>
                      <td className="py-2 px-3 font-bold text-[#960112]">{a.outcome}</td>
                      <td className="py-2 px-3">
                        {a.deviceType} · {a.os} · {a.browser} ({a.screenResolution})
                      </td>
                      <td className="py-2 px-3">
                        <span>{a.geoStatus}</span>
                        {a.mapUrl && (
                          <>
                            {' · '}
                            <a
                              href={a.mapUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#960112] font-bold underline"
                            >
                              عرض على الخريطة
                            </a>
                          </>
                        )}
                      </td>
                      <td className="py-2 px-3 tabular-nums-strict">{formatDateArabic(a.createdAtMs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 6: AUTO CONFIG SNAPSHOTS */}
        {activeTab === 'config_snapshots' && isSuperOrRoot && (
          <div className="eng-card-lg p-5 space-y-3">
            <h2 className="text-base font-bold text-[#5E000B]">
              النسخ الاحتياطية التلقائية للإعدادات (محمية من الحذف والتعديل)
            </h2>
            <div className="space-y-2.5">
              {configSnapshots.map((snap) => (
                <div
                  key={snap.id}
                  className="eng-card-md p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-bold text-[#5E000B]">{snap.label}</div>
                    <div className="text-xs text-[#5C3A3E] tabular-nums-strict">
                      بواسطة {snap.createdBy} · {formatDateArabic(snap.createdAtMs)}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      handleSaveConfig(
                        snap.config,
                        `استعادة نسخة: ${snap.label}`,
                        `استعادة إعدادات من النسخة ${snap.id}`
                      )
                    }
                    className="min-h-[38px] px-3.5 py-1.5 bg-[#960112] text-white eng-btn-radius text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    استعادة هذه النسخة
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 7: ACCOUNTS */}
        {activeTab === 'accounts' && isSuperOrRoot && (
          <div className="eng-card-lg p-5 space-y-5">
            <h2 className="text-base font-bold text-[#5E000B]">إدارة حسابات الأدمن والسوبر أدمن</h2>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newAdminEmail.includes('@')) return;
                setBusy(true);
                try {
                  const hash = newAdminPass.trim()
                    ? await hashVaultPasscode(newAdminPass.trim())
                    : '';
                  await upsertAdminAccount(
                    newAdminEmail,
                    newAdminName,
                    newAdminRole,
                    hash,
                    session.email,
                    isRoot ? 'root_admin' : 'super_admin'
                  );
                  setNewAdminEmail('');
                  setNewAdminName('');
                  setNewAdminPass('');
                  await loadGovernanceData();
                  notify('ok', 'تم حفظ الحساب الإداري بنجاح.');
                } catch (err) {
                  notify('err', err instanceof Error ? err.message : 'تعذر إنشاء الحساب.');
                } finally {
                  setBusy(false);
                }
              }}
              className="eng-card-md p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
            >
              <div>
                <label className="block text-[11px] font-bold mb-1">بريد Google</label>
                <input
                  type="email"
                  required
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="user@gmail.com"
                  className="w-full min-h-[40px] px-3 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg text-xs"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">الاسم</label>
                <input
                  type="text"
                  required
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  placeholder="اسم الإداري"
                  className="w-full min-h-[40px] px-3 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">الرتبة</label>
                <select
                  value={newAdminRole}
                  onChange={(e) => setNewAdminRole(e.target.value as 'admin' | 'super_admin')}
                  className="w-full min-h-[40px] px-2.5 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg text-xs font-bold"
                >
                  <option value="admin">أدمن عادي</option>
                  <option value="super_admin">سوبر أدمن</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">رمز دخول اختياري</label>
                <input
                  type="password"
                  value={newAdminPass}
                  onChange={(e) => setNewAdminPass(e.target.value)}
                  placeholder="6+ خانات"
                  className="w-full min-h-[40px] px-3 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[40px] px-4 bg-[#960112] text-white eng-btn-radius text-xs font-bold cursor-pointer"
              >
                إضافة / تحديث
              </button>
            </form>

            <div className="space-y-2.5">
              {adminsList.map((adm) => (
                <div
                  key={adm.email}
                  className="rounded-xl border border-[rgba(94,0,11,0.14)] bg-white p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#5E000B]">
                      {adm.displayName} · <span dir="ltr">{adm.email}</span>
                    </div>
                    <div className="text-[#5C3A3E]">
                      الرتبة: {adm.role === 'super_admin' ? 'سوبر أدمن' : 'أدمن'} · الحالة:{' '}
                      <strong>{adm.status}</strong> · نسخة الجلسة:{' '}
                      {toArabicDigits(adm.sessionVersion)}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        const nextRole = adm.role === 'admin' ? 'super_admin' : 'admin';
                        await updateAdminStatusOrSession(
                          adm.email,
                          { role: nextRole },
                          session.email,
                          isRoot ? 'root_admin' : 'super_admin',
                          `تغيير رتبة إلى ${nextRole}`
                        );
                        await loadGovernanceData();
                      }}
                      className="px-2.5 py-1.5 bg-[#FFF1D6] text-[#5E000B] rounded-lg font-bold cursor-pointer"
                    >
                      {adm.role === 'admin' ? 'ترقية لسوبر أدمن' : 'تخفيض لأدمن'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteAdminAccount(
                          adm.email,
                          session.email,
                          isRoot ? 'root_admin' : 'super_admin'
                        );
                        await loadGovernanceData();
                      }}
                      className="px-2.5 py-1.5 bg-[#FFF0F1] text-[#B40014] rounded-lg font-bold cursor-pointer"
                    >
                      حذف
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 8: BACKUP & SELF PASSCODE */}
        {activeTab === 'backup_self' && isSuperOrRoot && (
          <div className="eng-card-lg p-5 space-y-5">
            <h2 className="text-base font-bold text-[#5E000B]">تغيير كلمة المرور والنسخ الاحتياطي</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (myNewPasscode.trim().length < 6) {
                    notify('err', 'الرمز يجب أن يكون 6 خانات على الأقل.');
                    return;
                  }
                  if (isRoot && !myCurrentPassword) {
                    notify('err', 'يرجى إدخال كلمة المرور الحالية للمالك.');
                    return;
                  }
                  setBusy(true);
                  try {
                    if (isRoot) {
                      await changeCurrentRootPassword(myCurrentPassword, myNewPasscode.trim());
                      await logRootPasswordChange(session.username || session.email);
                      setMyCurrentPassword('');
                    } else {
                      const hashed = await hashVaultPasscode(myNewPasscode.trim());
                      await updateAdminStatusOrSession(
                        session.email,
                        { passcodeHash: hashed, mustSetPasscode: false },
                        session.email,
                        'super_admin',
                        'تغيير كلمة المرور الشخصية'
                      );
                    }
                    setMyNewPasscode('');
                    notify('ok', 'تم تحديث كلمة المرور بنجاح.');
                  } catch (err) {
                    notify(
                      'err',
                      err instanceof Error ? err.message : 'تعذر التحديث، تحقق من كلمة المرور الحالية.'
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
                className="eng-card-md p-4 space-y-3"
              >
                <h3 className="text-sm font-bold text-[#5E000B]">تغيير كلمة مرورك الحالية</h3>
                {isRoot && (
                  <input
                    type="password"
                    required
                    value={myCurrentPassword}
                    onChange={(e) => setMyCurrentPassword(e.target.value)}
                    placeholder="كلمة المرور الحالية"
                    className="w-full min-h-[42px] px-3 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg text-sm"
                  />
                )}
                <input
                  type="password"
                  required
                  value={myNewPasscode}
                  onChange={(e) => setMyNewPasscode(e.target.value)}
                  placeholder="كلمة مرور جديدة (6+ خانات)"
                  className="w-full min-h-[42px] px-3 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg text-sm"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[40px] px-4 bg-[#960112] text-white eng-btn-radius text-xs font-bold cursor-pointer"
                >
                  حفظ كلمة المرور
                </button>
              </form>

              <div className="eng-card-md p-4 space-y-3">
                <h3 className="text-sm font-bold text-[#5E000B]">تصدير واستعادة الإعدادات</h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={downloadDataJs}
                    className="min-h-[40px] px-3.5 bg-white border border-[rgba(94,0,11,0.2)] text-[#5E000B] eng-btn-radius text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="h-4 w-4" />
                    تصدير كملف data.js
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      handleSaveConfig(
                        DEFAULT_CALCULATOR_CONFIG,
                        'استعادة الإعدادات الافتراضية',
                        'إرجاع كافة النصوص والروابط للإعدادات الافتراضية'
                      )
                    }
                    className="min-h-[40px] px-3.5 bg-[#FFF0F1] border border-[#B40014]/25 text-[#B40014] eng-btn-radius text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    استعادة الإعدادات الافتراضية
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 9 (ROOT ONLY): EMERGENCY CONTROLS */}
        {activeTab === 'root_emergency' && isRoot && (
          <div className="eng-card-lg p-5 space-y-5">
            <h2 className="text-base font-bold text-[#5E000B]">التحكم الطارئ والحماية القصوى</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Freeze all admins & kill sessions */}
              <div className="eng-card-md p-4 space-y-3">
                <h3 className="text-sm font-bold text-[#5E000B]">تجميد الإداريين وإيقاف الجلسات</h3>
                <p className="text-xs text-[#5C3A3E]">
                  الحالة الحالية:{' '}
                  <strong>{emergency.adminsFrozen ? 'جميع الإداريين مجمدون' : 'الوضع طبيعي'}</strong>
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      const next = !emergency.adminsFrozen;
                      await saveEmergencyState(
                        { adminsFrozen: next },
                        session.email,
                        next ? 'تجميد كافة حسابات الأدمن والسوبر أدمن' : 'فك تجميد حسابات الإدارة'
                      );
                      await loadGovernanceData();
                      notify('ok', next ? 'تم تجميد كافة الحسابات فوراً.' : 'تم إلغاء التجميد.');
                    }}
                    className="min-h-[40px] px-3.5 bg-[#960112] text-white eng-btn-radius text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {emergency.adminsFrozen ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                    {emergency.adminsFrozen ? 'إلغاء تجميد الإدارة' : 'تجميد جميع الأدمن فوراً'}
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      const cutoff = Date.now();
                      await saveEmergencyState(
                        { globalSessionCutoff: cutoff },
                        session.email,
                        'إيقاف جميع الجلسات النشطة وإجبار إعادة الدخول'
                      );
                      await loadGovernanceData();
                      notify('ok', 'تم إيقاف كافة جلسات الإداريين النشطة فوراً.');
                    }}
                    className="min-h-[40px] px-3.5 bg-[#FFF0F1] border border-[#B40014]/30 text-[#B40014] eng-btn-radius text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <PowerOff className="h-4 w-4" />
                    إيقاف جميع الجلسات النشطة
                  </button>
                </div>
              </div>

              {/* Public Maintenance Mode */}
              <div className="eng-card-md p-4 space-y-3">
                <h3 className="text-sm font-bold text-[#5E000B]">وضع الصيانة العام للزوار</h3>
                <textarea
                  rows={2}
                  value={emergency.maintenanceMessage}
                  onChange={(e) =>
                    setEmergency((p) => ({ ...p, maintenanceMessage: e.target.value }))
                  }
                  placeholder="رسالة التحديث الطارئ للزوار..."
                  className="w-full p-2.5 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg text-xs"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const next = !emergency.maintenanceMode;
                    await saveEmergencyState(
                      {
                        maintenanceMode: next,
                        maintenanceMessage: emergency.maintenanceMessage,
                      },
                      session.email,
                      next ? 'تفعيل وضع الصيانة العام' : 'إيقاف وضع الصيانة العام'
                    );
                    await loadGovernanceData();
                    notify('ok', next ? 'تم تفعيل وضع الصيانة.' : 'عاد الموقع للعمل للزوار.');
                  }}
                  className="min-h-[40px] px-3.5 bg-[#5E000B] text-white eng-btn-radius text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Wrench className="h-4 w-4" />
                  {emergency.maintenanceMode ? 'إيقاف وضع الصيانة' : 'تفعيل وضع الصيانة الآن'}
                </button>
              </div>

              {/* Full system JSON backup & root passcode reset */}
              <div className="eng-card-md p-4 space-y-3 md:col-span-2">
                <h3 className="text-sm font-bold text-[#5E000B]">نسخة شاملة للنظام وإدارة أمان المالك</h3>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await backupAnalyticsSnapshot(
                        events,
                        session.email,
                        'نسخة شاملة يدوية من خزنة المالك',
                        'نسخة نظام يدوية'
                      );
                      downloadJson(`full-system-backup-${Date.now()}.json`, {
                        config: draftConfig,
                        emergency,
                        admins: adminsList,
                        events,
                        auditLogs,
                        accessLogs,
                        rootAuditLogs,
                      });
                      await loadGovernanceData();
                      notify('ok', 'تم حفظ نسخة احتياطية وتنزيل النسخة الشاملة JSON.');
                    }}
                    className="min-h-[40px] px-3.5 bg-[#FFF1D6] border border-[#FFA800] text-[#5E000B] eng-btn-radius text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="h-4 w-4" />
                    نسخة شاملة JSON الآن
                  </button>

                  <input
                    type="password"
                    value={rootCurrentPassword}
                    onChange={(e) => setRootCurrentPassword(e.target.value)}
                    placeholder="كلمة المرور الحالية"
                    className="min-h-[40px] px-3 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg text-xs"
                  />

                  <input
                    type="password"
                    value={rootNewPassword}
                    onChange={(e) => setRootNewPassword(e.target.value)}
                    placeholder="كلمة مرور جديدة للمالك (6+ خانات)"
                    className="min-h-[40px] px-3 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg text-xs"
                  />

                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      if (!rootCurrentPassword) {
                        notify('err', 'يرجى إدخال كلمة المرور الحالية أولاً.');
                        return;
                      }
                      if (rootNewPassword.trim().length < 6) {
                        notify('err', 'كلمة المرور الجديدة يجب أن تكون 6 خانات على الأقل.');
                        return;
                      }
                      setBusy(true);
                      try {
                        await changeCurrentRootPassword(rootCurrentPassword, rootNewPassword.trim());
                        await logRootPasswordChange(session.username || session.email);
                        setRootCurrentPassword('');
                        setRootNewPassword('');
                        await loadGovernanceData();
                        notify('ok', 'تم تحديث كلمة مرور المالك بنجاح.');
                      } catch (err) {
                        notify(
                          'err',
                          err instanceof Error
                            ? err.message
                            : 'تعذر التحديث؛ تأكد من صحة كلمة المرور الحالية.'
                        );
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="min-h-[40px] px-3.5 bg-[#960112] text-white eng-btn-radius text-xs font-bold cursor-pointer"
                  >
                    تغيير كلمة مرور المالك
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await resetRootBootstrap(session.uid, session.username || session.email);
                        await signOutFirebase();
                        onSessionCleared();
                      } catch (err) {
                        notify(
                          'err',
                          err instanceof Error ? err.message : 'تعذر تصفير تهيئة المالك.'
                        );
                        setBusy(false);
                      }
                    }}
                    className="min-h-[40px] px-3.5 bg-[#FFF0F1] border border-[#B40014]/25 text-[#B40014] eng-btn-radius text-xs font-bold cursor-pointer"
                  >
                    تصفير تهيئة المالك
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 10 (ROOT ONLY): LAYOUT & ORDER */}
        {activeTab === 'root_layout' && isRoot && (
          <div className="eng-card-lg p-5 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-[#5E000B]">ترتيب وتخطيط الموقع الحصري للمالك</h2>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  handleSaveConfig(draftConfig, 'تحديث تخطيط وترتيب الموقع', 'تعديل ترتيب الأقسام والأسئلة والتخطيط')
                }
                className="min-h-[40px] px-4 bg-[#960112] text-white eng-btn-radius text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="h-4 w-4" />
                حفظ التخطيط
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Homepage Sections Order */}
              <div className="eng-card-md p-4 space-y-2.5">
                <h3 className="text-sm font-bold text-[#5E000B]">ترتيب وإظهار أقسام الصفحة الرئيسية</h3>
                {draftConfig.layout.sectionOrder.map((sec, idx) => {
                  const hidden = draftConfig.layout.hiddenSections.includes(sec);
                  return (
                    <div
                      key={sec}
                      className="flex items-center justify-between gap-2 bg-white border border-[rgba(94,0,11,0.12)] rounded-lg p-2.5 text-xs"
                    >
                      <span className={`font-bold ${hidden ? 'line-through text-[#5C3A3E]' : 'text-[#5E000B]'}`}>
                        {sectionLabels[sec]}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleToggleSectionVisibility(sec)}
                          className="p-1.5 rounded bg-[#FDF5E6] cursor-pointer"
                          title={hidden ? 'إظهار' : 'إخفاء'}
                        >
                          {hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveSection(idx, -1)}
                          className="p-1.5 rounded bg-[#FDF5E6] cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveSection(idx, 1)}
                          className="p-1.5 rounded bg-[#FDF5E6] cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Calculator Question Order */}
              <div className="eng-card-md p-4 space-y-2.5">
                <h3 className="text-sm font-bold text-[#5E000B]">ترتيب أسئلة الحاسبة (ترقيم تلقائي)</h3>
                {draftConfig.layout.questionOrder.map((q, idx) => (
                  <div
                    key={q}
                    className="flex items-center justify-between gap-2 bg-white border border-[rgba(94,0,11,0.12)] rounded-lg p-2.5 text-xs"
                  >
                    <span className="font-bold text-[#5E000B]">
                      {toArabicDigits(idx + 1)}. {questionLabels[q]}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleMoveQuestion(idx, -1)}
                        className="p-1.5 rounded bg-[#FDF5E6] cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveQuestion(idx, 1)}
                        className="p-1.5 rounded bg-[#FDF5E6] cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Layout visual toggles */}
              <div className="eng-card-md p-4 md:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-[#5E000B] mb-1">محاذاة الترويسة</label>
                  <select
                    value={draftConfig.layout.headerAlign}
                    onChange={(e) =>
                      setDraftConfig((p) => ({
                        ...p,
                        layout: {
                          ...p.layout,
                          headerAlign: e.target.value as CalculatorSiteConfig['layout']['headerAlign'],
                        },
                      }))
                    }
                    className="w-full min-h-[40px] px-3 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg font-bold"
                  >
                    <option value="between">موزعة على الأطراف</option>
                    <option value="right">محاذاة لليمين</option>
                    <option value="center">توسيط كامل</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#5E000B] mb-1">عرض الحاوية</label>
                  <select
                    value={draftConfig.layout.containerWidth}
                    onChange={(e) =>
                      setDraftConfig((p) => ({
                        ...p,
                        layout: {
                          ...p.layout,
                          containerWidth: e.target.value as CalculatorSiteConfig['layout']['containerWidth'],
                        },
                      }))
                    }
                    className="w-full min-h-[40px] px-3 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg font-bold"
                  >
                    <option value="compact">مدمج (980px)</option>
                    <option value="standard">قياسي (1180px)</option>
                    <option value="wide">واسع (1320px)</option>
                  </select>
                </div>

                <div className="flex flex-col justify-center gap-2 pt-2">
                  <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftConfig.layout.swapColumns}
                      onChange={(e) =>
                        setDraftConfig((p) => ({
                          ...p,
                          layout: { ...p.layout, swapColumns: e.target.checked },
                        }))
                      }
                    />
                    تبديل عمودي النموذج والنتيجة
                  </label>
                  <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftConfig.layout.showWatermark}
                      onChange={(e) =>
                        setDraftConfig((p) => ({
                          ...p,
                          layout: { ...p.layout, showWatermark: e.target.checked },
                        }))
                      }
                    />
                    إظهار العلامة المائية
                  </label>
                  <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftConfig.layout.showFooterLogos}
                      onChange={(e) =>
                        setDraftConfig((p) => ({
                          ...p,
                          layout: { ...p.layout, showFooterLogos: e.target.checked },
                        }))
                      }
                    />
                    إظهار شعارات التذييل
                  </label>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 11 (ROOT ONLY): ADMIN VAULT CONTROL, SECRET LOGS, ANALYTICS SNAPSHOTS RESTORE */}
        {activeTab === 'root_vault_control' && isRoot && (
          <div className="space-y-5">
            <div className="eng-card-lg p-5 space-y-3">
              <h2 className="text-base font-bold text-[#5E000B]">التحكم الدقيق بكل حساب إداري</h2>
              <div className="space-y-2.5">
                {adminsList.map((adm) => (
                  <div
                    key={adm.email}
                    className="eng-card-md p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-[#5E000B]">
                        {adm.displayName} · <span dir="ltr">{adm.email}</span>
                      </div>
                      <div className="text-[#5C3A3E]">
                        الرتبة: {adm.role} · الحالة: <strong>{adm.status}</strong> · رقم الجلسة:{' '}
                        {toArabicDigits(adm.sessionVersion)}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          await updateAdminStatusOrSession(
                            adm.email,
                            { sessionVersion: adm.sessionVersion + 1 },
                            session.email,
                            'root_admin',
                            'إيقاف جلسة حساب إداري'
                          );
                          await loadGovernanceData();
                          notify('ok', `تم إنهاء جلسة ${adm.email}.`);
                        }}
                        className="px-2.5 py-1.5 bg-white border border-[rgba(94,0,11,0.2)] rounded-lg font-bold cursor-pointer"
                      >
                        إيقاف جلسته
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          await updateAdminStatusOrSession(
                            adm.email,
                            {
                              passcodeHash: '',
                              mustSetPasscode: true,
                              status: 'wiped',
                              sessionVersion: adm.sessionVersion + 1,
                            },
                            session.email,
                            'root_admin',
                            'شطب كلمة مرور الحساب وإجباره على تعيين كلمة جديدة'
                          );
                          await loadGovernanceData();
                          notify('ok', `تم شطب كلمة مرور ${adm.email} وإجباره على تعيين رمز جديد.`);
                        }}
                        className="px-2.5 py-1.5 bg-[#FFF1D6] text-[#5E000B] rounded-lg font-bold cursor-pointer"
                      >
                        شطب كلمة مروره
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          const nextStatus = adm.status === 'frozen' ? 'active' : 'frozen';
                          await updateAdminStatusOrSession(
                            adm.email,
                            { status: nextStatus },
                            session.email,
                            'root_admin',
                            nextStatus === 'frozen' ? 'تجميد حساب' : 'تفعيل حساب'
                          );
                          await loadGovernanceData();
                        }}
                        className="px-2.5 py-1.5 bg-[#960112] text-white rounded-lg font-bold cursor-pointer"
                      >
                        {adm.status === 'frozen' ? 'إعادة تفعيل' : 'تجميد'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Analytics Snapshots Restore */}
            <div className="eng-card-lg p-5 space-y-3">
              <h2 className="text-base font-bold text-[#5E000B]">
                استعادة النسخ الاحتياطية للتحليلات والإحصائيات
              </h2>
              <div className="space-y-2.5">
                {analyticsSnapshots.map((sn) => (
                  <div
                    key={sn.id}
                    className="eng-card-md p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-[#5E000B]">
                        {sn.label} ({toArabicDigits(sn.eventCount)} حدث)
                      </div>
                      <div className="text-[#5C3A3E]">
                        {sn.reason} · بواسطة {sn.createdBy} · {formatDateArabic(sn.createdAtMs)}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const count = await restoreAnalyticsSnapshot(sn, session.email);
                          await loadAnalytics();
                          await loadGovernanceData();
                          notify('ok', `تمت استعادة ${toArabicDigits(count)} حدثاً للإحصائيات.`);
                        } catch (e) {
                          notify('err', e instanceof Error ? e.message : 'تعذرت الاستعادة.');
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="min-h-[38px] px-3.5 bg-[#174E2B] text-white rounded-lg font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ArchiveRestore className="h-3.5 w-3.5" />
                      استعادة للإحصائيات بضغطة زر
                    </button>
                  </div>
                ))}
                {!analyticsSnapshots.length && (
                  <p className="text-xs text-[#5C3A3E]">لا توجد نسخ تحليلات محفوظة حتى الآن.</p>
                )}
              </div>
            </div>

            {/* Secret Root Audit Log */}
            <div className="eng-card-lg p-5 space-y-3">
              <h2 className="text-base font-bold text-[#5E000B]">سجل إجراءات المالك السري</h2>
              <div className="overflow-x-auto rounded-xl border border-[rgba(94,0,11,0.14)]">
                <table className="w-full text-xs text-right border-collapse">
                  <thead>
                    <tr className="bg-[#5E000B] text-white">
                      <th className="py-2 px-3">المنفّذ</th>
                      <th className="py-2 px-3">الإجراء</th>
                      <th className="py-2 px-3">التفاصيل</th>
                      <th className="py-2 px-3">الوقت</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rootAuditLogs.map((r, i) => (
                      <tr key={r.id} className={i % 2 === 0 ? 'bg-white' : 'bg-[#FDF5E6]/60'}>
                        <td className="py-2 px-3 font-bold">{r.actorEmail}</td>
                        <td className="py-2 px-3 font-bold text-[#960112]">{r.action}</td>
                        <td className="py-2 px-3">{r.details}</td>
                        <td className="py-2 px-3 tabular-nums-strict">{formatDateArabic(r.createdAtMs)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
