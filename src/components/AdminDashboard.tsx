import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Link2,
  FileText,
  History,
  Laptop,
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
  Pencil,
  MonitorPlay,
  Mail,
  Send,
  CheckCircle2,
  Compass,
} from 'lucide-react';
import {
  BRAND_LOGOS,
  CalculatorSiteConfig,
  DEFAULT_CALCULATOR_CONFIG,
  DEFAULT_DIGITAL_PORTAL_CONFIG,
  DigitalPortalDisplayMode,
  DigitalPortalLogoMode,
  DigitalPortalPlacement,
  normalizeBrandLogoUrl,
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
  ContactMessageRecord,
  ContactSettings,
  createStaffAdminAccount,
  DEFAULT_CONTACT_CATEGORIES,
  DEFAULT_EMAIL_SOURCE_LABEL,
  deleteAllContactMessages,
  deleteContactMessage,
  deleteStaffAdminAccount,
  EmergencyState,
  fetchAccessLogs,
  fetchAllAdmins,
  fetchAnalyticsEventsList,
  fetchAnalyticsSnapshots,
  fetchAuditLogs,
  fetchConfigSnapshots,
  fetchContactMessages,
  fetchContactSettings,
  fetchEmergencyState,
  getDefaultContactSettings,
  logRootPasswordChange,
  normalizeDigitalPortal,
  normalizeUrl,
  purgeAllAccessLogs,
  resetRootBootstrap,
  restoreAnalyticsSnapshot,
  saveConfigWithSnapshot,
  saveContactSettings,
  saveEmergencyState,
  sendFormSubmitEmail,
  updateContactMessageStatus,
  updateStaffAdminAccount,
  writeAuditLog,
} from '../services/dbService';
import { changeCurrentUserPassword, signOutFirebase } from '../services/firebase';
import { formatDateArabic, toArabicDigits } from '../utils/arabicNumbers';
import { ContactSection } from './ContactSection';
import { DigitalPortalSection } from './DigitalPortalSection';
import { PasswordInput } from './PasswordInput';
import { VerifiedAdminSession } from './SecurityGateModal';

interface AdminDashboardProps {
  session: VerifiedAdminSession;
  config: CalculatorSiteConfig;
  initialDraftConfig?: CalculatorSiteConfig | null;
  initialDraftContact?: ContactSettings | null;
  onConfigUpdated: (nextConfig: CalculatorSiteConfig) => void;
  onPreviewDraft: (draft: CalculatorSiteConfig, contactDraft?: ContactSettings) => void;
  onSessionCleared: () => void;
  onExitPortal: () => void;
}

type AdminTabId =
  | 'analytics'
  | 'digital_portal'
  | 'links'
  | 'texts'
  | 'audit_logs'
  | 'access_logs'
  | 'config_snapshots'
  | 'accounts'
  | 'backup_self'
  | 'root_emergency'
  | 'root_layout'
  | 'root_vault_control'
  | 'root_contact';

export function AdminDashboard({
  session,
  config,
  initialDraftConfig,
  initialDraftContact,
  onConfigUpdated,
  onPreviewDraft,
  onSessionCleared,
  onExitPortal,
}: AdminDashboardProps) {
  const isRoot = session.role === 'root_admin';
  const isSuperOrRoot = session.role === 'super_admin' || isRoot;
  const actorLabel = session.username || session.email;

  const [activeTab, setActiveTab] = useState<AdminTabId>('analytics');
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Analytics state
  const [events, setEvents] = useState<AnalyticsRecord[]>([]);
  const [period, setPeriod] = useState<AnalyticsPeriod>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  // Editable config drafts (preserved when returning from Demo/Preview mode)
  const [draftConfig, setDraftConfig] = useState<CalculatorSiteConfig>(
    initialDraftConfig || config
  );
  const [eligibilityText, setEligibilityText] = useState(
    (initialDraftConfig || config).sections.eligibilityItems.join('\n')
  );

  // Logs & snapshots & accounts
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [rootAuditLogs, setRootAuditLogs] = useState<AuditLogEntry[]>([]);
  const [accessLogs, setAccessLogs] = useState<AccessLogEntry[]>([]);
  const [configSnapshots, setConfigSnapshots] = useState<ConfigSnapshotRecord[]>([]);
  const [snapshotFilter, setSnapshotFilter] = useState<'all' | 'pre_edit'>('all');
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

  // Create Admin form state
  const [newAdminUsername, setNewAdminUsername] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<'admin' | 'super_admin'>('admin');
  const [newAdminPass, setNewAdminPass] = useState('');

  // Inline Edit Admin state (for Root & Super Admin)
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [editUsername, setEditUsername] = useState('');
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editRole, setEditRole] = useState<'admin' | 'super_admin'>('admin');
  const [editStatus, setEditStatus] = useState<'active' | 'frozen' | 'wiped'>('active');
  const [editPassword, setEditPassword] = useState('');

  // Password change forms
  const [myCurrentPassword, setMyCurrentPassword] = useState('');
  const [myNewPassword, setMyNewPassword] = useState('');
  const [rootCurrentPassword, setRootCurrentPassword] = useState('');
  const [rootNewPassword, setRootNewPassword] = useState('');

  // Comprehensive visitor email & contact settings (Super Admin + Root Admin)
  const [contactSettings, setContactSettings] = useState<ContactSettings>(
    () => initialDraftContact || getDefaultContactSettings()
  );
  const [contactCategoriesText, setContactCategoriesText] = useState<string>(
    (
      initialDraftContact?.categories && initialDraftContact.categories.length > 0
        ? initialDraftContact.categories
        : DEFAULT_CONTACT_CATEGORIES
    ).join('\n')
  );
  const [contactMessages, setContactMessages] = useState<ContactMessageRecord[]>([]);
  const [showInboxInPanel, setShowInboxInPanel] = useState(true);
  const [inboxFilter, setInboxFilter] = useState<'all' | 'unread' | 'read' | 'archived'>('all');

  useEffect(() => {
    if (!initialDraftConfig) {
      setDraftConfig(config);
      setEligibilityText(config.sections.eligibilityItems.join('\n'));
    }
  }, [config, initialDraftConfig]);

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
      const [aud, acc, cfgSnaps, adm, em, cSettings, cMsgs] = await Promise.all([
        fetchAuditLogs('admin_audit_logs', 80),
        fetchAccessLogs(80),
        fetchConfigSnapshots(60),
        fetchAllAdmins(),
        fetchEmergencyState(),
        fetchContactSettings(),
        fetchContactMessages(80),
      ]);
      setAuditLogs(aud);
      setAccessLogs(acc);
      setConfigSnapshots(cfgSnaps);
      setAdminsList(adm);
      setEmergency(em);
      if (!initialDraftContact) {
        setContactSettings(cSettings);
        setContactCategoriesText(
          (cSettings.categories && cSettings.categories.length > 0
            ? cSettings.categories
            : DEFAULT_CONTACT_CATEGORIES
          ).join('\n')
        );
      }
      setContactMessages(cMsgs);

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

  const filteredConfigSnapshots = useMemo(() => {
    if (snapshotFilter === 'pre_edit') {
      return configSnapshots.filter((s) => s.snapshotType === 'pre_edit');
    }
    return configSnapshots;
  }, [configSnapshots, snapshotFilter]);

  const buildCurrentDraft = (): CalculatorSiteConfig => ({
    ...draftConfig,
    sections: {
      ...draftConfig.sections,
      eligibilityItems: eligibilityText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      digitalPortal: normalizeDigitalPortal(draftConfig.sections.digitalPortal),
    },
    officialLinks: draftConfig.officialLinks.map((o) => ({
      ...o,
      logoUrl: normalizeBrandLogoUrl(o.logoUrl),
    })),
  });

  const buildCurrentContactDraft = (): ContactSettings => {
    const parsedCats = contactCategoriesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    return {
      ...contactSettings,
      categories: parsedCats.length > 0 ? parsedCats : [...DEFAULT_CONTACT_CATEGORIES],
    };
  };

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
      buildCurrentDraft(),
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
    details: string,
    snapshotType: 'post_edit' | 'restore' | 'manual' = 'post_edit'
  ) => {
    setBusy(true);
    try {
      const safeCfg = isRoot ? nextCfg : { ...nextCfg, layout: config.layout };
      await saveConfigWithSnapshot(
        safeCfg,
        actorLabel,
        isRoot ? 'root_admin' : 'super_admin',
        label,
        details,
        snapshotType
      );
      onConfigUpdated(safeCfg);
      await loadGovernanceData();
      notify('ok', 'تم حفظ نسخة ما قبل التعديل تلقائياً وتعميم التحديث بنجاح.');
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

  const handleStartEditAdmin = (adm: AdminAccountRecord) => {
    setEditingUid(adm.uid);
    setEditUsername(adm.username);
    setEditDisplayName(adm.displayName);
    setEditRole(adm.role);
    setEditStatus(adm.status);
    setEditPassword('');
  };

  const handleSaveEditAdmin = async (adm: AdminAccountRecord) => {
    setBusy(true);
    try {
      await updateStaffAdminAccount(
        adm,
        {
          username: editUsername,
          displayName: editDisplayName,
          role: isRoot ? editRole : adm.role,
          status: editStatus,
          newPassword: editPassword,
        },
        actorLabel,
        isRoot ? 'root_admin' : 'super_admin',
        'تعديل بيانات وحساب إداري'
      );
      setEditingUid(null);
      setEditPassword('');
      await loadGovernanceData();
      notify('ok', 'تم تحديث بيانات الحساب الإداري (اليوزر/كلمة المرور/الصلاحية) بنجاح.');
    } catch (e) {
      notify('err', e instanceof Error ? e.message : 'تعذر تعديل الحساب الإداري.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutFirebase();
    onSessionCleared();
    onExitPortal();
  };

  const tabs: {
    id: AdminTabId;
    label: string;
    icon: React.ReactNode;
    minRole: 'admin' | 'super_admin' | 'root_admin';
  }[] = [
    { id: 'analytics', label: 'التحليلات العامة', icon: <BarChart3 className="h-4 w-4" />, minRole: 'admin' },
    { id: 'digital_portal', label: 'البوابة الرقمية', icon: <Compass className="h-4 w-4" />, minRole: 'super_admin' },
    { id: 'root_contact', label: 'رسائل البريد والتواصل', icon: <Mail className="h-4 w-4" />, minRole: 'super_admin' },
    { id: 'links', label: 'الروابط الرسمية', icon: <Link2 className="h-4 w-4" />, minRole: 'super_admin' },
    { id: 'texts', label: 'النصوص والتنويهات', icon: <FileText className="h-4 w-4" />, minRole: 'super_admin' },
    { id: 'audit_logs', label: 'سجل التعديلات', icon: <History className="h-4 w-4" />, minRole: 'super_admin' },
    { id: 'access_logs', label: 'سجل دخول الإدارة', icon: <Laptop className="h-4 w-4" />, minRole: 'super_admin' },
    { id: 'config_snapshots', label: 'النسخ والاستعادة', icon: <ArchiveRestore className="h-4 w-4" />, minRole: 'super_admin' },
    { id: 'accounts', label: 'الحسابات وكلمات المرور', icon: <Users className="h-4 w-4" />, minRole: 'super_admin' },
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
    university: 'اختيار الجامعة الحكومية',
    mode: 'نوع الحساب',
    previous: 'السجل التراكمي السابق',
    courses: 'مساقات الفصل / الهدف',
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FBF0F1] via-[#FFF9EF] to-[#F8EDE6] text-[#23080B]">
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
                {session.displayName} · <span dir="ltr">{actorLabel}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSuperOrRoot && (
              <button
                type="button"
                onClick={() => onPreviewDraft(buildCurrentDraft(), buildCurrentContactDraft())}
                className="min-h-[40px] px-3.5 py-2 bg-[#FFF1D6] hover:bg-white text-[#5E000B] text-xs font-extrabold eng-btn-radius inline-flex items-center gap-1.5 cursor-pointer"
              >
                <MonitorPlay className="h-4 w-4" />
                عرض تجريبي قبل التعميم
              </button>
            )}
            <button
              type="button"
              onClick={onExitPortal}
              className="min-h-[40px] px-3.5 py-2 bg-white/15 hover:bg-white/25 text-white text-xs font-bold eng-btn-radius inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowRight className="h-4 w-4" />
              العودة للموقع المنشور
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
                className={`shrink-0 min-h-[42px] px-3.5 py-2 eng-btn-radius text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#960112] text-white shadow-sm'
                    : 'bg-white text-[#5E000B] border border-[rgba(94,0,11,0.16)] hover:bg-[#FDF5E6]'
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
                              actorLabel,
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
                              actorLabel,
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
                  <label className="font-bold text-[#5E000B]">إلى تاريخ:</label>
                  <input
                    type="date"
                    value={customTo}
                    onChange={(e) => setCustomTo(e.target.value)}
                    className="min-h-[38px] px-2.5 py-1 bg-white border border-[rgba(94,0,11,0.2)] rounded-lg"
                  />
                </div>
              )}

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

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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

              <div>
                <h3 className="text-sm font-bold text-[#5E000B] mb-2">سجل آخر العمليات</h3>
                <div className="overflow-x-auto rounded-xl border border-[rgba(94,0,11,0.14)]">
                  <table className="w-full text-xs text-right border-collapse">
                    <thead>
                      <tr className="bg-[#5E000B] text-white">
                        <th className="py-2 px-3">الحدث</th>
                        <th className="py-2 px-3">الجامعة</th>
                        <th className="py-2 px-3">الجهاز</th>
                        <th className="py-2 px-3">الوقت</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.recentEvents.slice(0, 20).map((ev, i) => (
                        <tr key={ev.id} className={i % 2 === 0 ? 'bg-white' : 'bg-[#FDF5E6]/60'}>
                          <td className="py-2 px-3 font-bold text-[#960112]">{ev.eventType}</td>
                          <td className="py-2 px-3">{getUniversityById(ev.universityId).shortName}</td>
                          <td className="py-2 px-3">{ev.deviceType}</td>
                          <td className="py-2 px-3 tabular-nums-strict">
                            {formatDateArabic(ev.createdAtMs)}
                          </td>
                        </tr>
                      ))}
                      {!summary.recentEvents.length && (
                        <tr>
                          <td colSpan={4} className="py-4 text-center text-[#5C3A3E]">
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
              <div className="flex flex-wrap items-center gap-2">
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
                  onClick={() => onPreviewDraft(buildCurrentDraft())}
                  className="min-h-[40px] px-3.5 py-2 bg-white border border-[#960112] text-[#960112] eng-btn-radius text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <MonitorPlay className="h-4 w-4" />
                  عرض تجريبي قبل التعميم
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    handleSaveConfig(
                      buildCurrentDraft(),
                      'تحديث الروابط الرسمية',
                      'تعديل قائمة الروابط الرسمية'
                    )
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
                <div
                  key={lnk.id}
                  className="eng-card-md p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                >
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
                    <label className="block text-[11px] font-bold text-[#5C3A3E] mb-1">
                      الرابط (يُصحح تلقائياً)
                    </label>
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
                      value={normalizeBrandLogoUrl(lnk.logoUrl)}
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
                      <option value={BRAND_LOGOS.engineering}>شعار لجنة الهندسة (PNG)</option>
                      <option value={BRAND_LOGOS.tasharak}>شعار تشارك الجديد (PNG)</option>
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

        {/* TAB 2B: DIGITAL PORTAL CONTROL (SUPER ADMIN + ROOT) */}
        {activeTab === 'digital_portal' && isSuperOrRoot && (
          <div className="space-y-5">
            <div className="eng-card-lg p-5 space-y-5">
              {/* Header + Instant Visibility Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[rgba(94,0,11,0.12)]">
                <div>
                  <h2 className="text-base font-extrabold text-[#5E000B]">
                    إدارة البوابة الرقمية للجنة كلية الهندسة
                  </h2>
                  <p className="text-xs text-[#5C3A3E] mt-0.5">
                    تحكم كامل بإظهار أو إخفاء البوابة، تعديل رابطها، نصوصها، موقعها، وطريقة عرضها على الموقع.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setDraftConfig((p) => ({
                        ...p,
                        sections: {
                          ...p.sections,
                          digitalPortal: {
                            ...p.sections.digitalPortal,
                            enabled: !p.sections.digitalPortal.enabled,
                          },
                        },
                      }))
                    }
                    className={`min-h-[40px] px-4 rounded-lg text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                      draftConfig.sections.digitalPortal.enabled
                        ? 'bg-[#B40014] hover:bg-[#8A000F] text-white'
                        : 'bg-[#174E2B] hover:bg-[#1f6a3b] text-white'
                    }`}
                  >
                    {draftConfig.sections.digitalPortal.enabled ? (
                      <>
                        <EyeOff className="h-4 w-4" />
                        إخفاء البوابة عن الزوار
                      </>
                    ) : (
                      <>
                        <Eye className="h-4 w-4" />
                        إظهار البوابة للزوار
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setDraftConfig((p) => ({
                        ...p,
                        sections: {
                          ...p.sections,
                          digitalPortal: { ...DEFAULT_DIGITAL_PORTAL_CONFIG },
                        },
                      }))
                    }
                    className="min-h-[40px] px-3 py-2 bg-white border border-[rgba(94,0,11,0.2)] text-[#5E000B] eng-btn-radius text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    استعادة الافتراضي
                  </button>

                  <button
                    type="button"
                    onClick={() => onPreviewDraft(buildCurrentDraft())}
                    className="min-h-[40px] px-3.5 py-2 bg-white border border-[#960112] text-[#960112] eng-btn-radius text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MonitorPlay className="h-4 w-4" />
                    عرض تجريبي قبل التعميم
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      handleSaveConfig(
                        buildCurrentDraft(),
                        'تحديث إعدادات البوابة الرقمية',
                        `تعديل البوابة الرقمية (${draftConfig.sections.digitalPortal.enabled ? 'ظاهرة' : 'مخفية'} - نمط ${draftConfig.sections.digitalPortal.displayMode})`
                      )
                    }
                    className="min-h-[40px] px-4 py-2 bg-[#960112] text-white eng-btn-radius text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="h-4 w-4" />
                    حفظ وتعميم للجميع
                  </button>
                </div>
              </div>

              {/* Status Banner */}
              <div
                className={`rounded-xl p-3 text-xs font-bold flex items-center justify-between gap-2 border ${
                  draftConfig.sections.digitalPortal.enabled
                    ? 'bg-[#EDF8F1] text-[#174E2B] border-[#174E2B]/25'
                    : 'bg-[#FFF5E5] text-[#8A5300] border-[#FFA800]/45'
                }`}
              >
                <span>
                  {draftConfig.sections.digitalPortal.enabled
                    ? 'الحالة الحالية في المسودة: البوابة الرقمية ظاهرة ومفعّلة للزوار (اضغط «حفظ وتعميم» لاعتماد التعديلات).'
                    : 'الحالة الحالية في المسودة: البوابة الرقمية مخفية عن الزوار (اضغط «حفظ وتعميم» لاعتماد الإخفاء).'}
                </span>
              </div>

              {/* Text & Link Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-bold text-[#5E000B] mb-1">
                    عنوان البوابة الرقمية
                  </label>
                  <input
                    type="text"
                    value={draftConfig.sections.digitalPortal.title}
                    onChange={(e) =>
                      setDraftConfig((p) => ({
                        ...p,
                        sections: {
                          ...p.sections,
                          digitalPortal: {
                            ...p.sections.digitalPortal,
                            title: e.target.value,
                          },
                        },
                      }))
                    }
                    className="w-full min-h-[42px] px-3 bg-white border border-[rgba(94,0,11,0.2)] rounded-lg text-sm font-bold text-[#5E000B]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#5E000B] mb-1">
                    رابط البوابة (يُصحح تلقائياً)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={draftConfig.sections.digitalPortal.url}
                    onBlur={(e) => {
                      const fixed = normalizeUrl(e.target.value);
                      setDraftConfig((p) => ({
                        ...p,
                        sections: {
                          ...p.sections,
                          digitalPortal: {
                            ...p.sections.digitalPortal,
                            url: fixed,
                          },
                        },
                      }));
                    }}
                    onChange={(e) =>
                      setDraftConfig((p) => ({
                        ...p,
                        sections: {
                          ...p.sections,
                          digitalPortal: {
                            ...p.sections.digitalPortal,
                            url: e.target.value,
                          },
                        },
                      }))
                    }
                    className="w-full min-h-[42px] px-3 bg-white border border-[rgba(94,0,11,0.2)] rounded-lg text-sm font-semibold text-left"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#5E000B] mb-1">
                    نص زر فتح البوابة
                  </label>
                  <input
                    type="text"
                    value={draftConfig.sections.digitalPortal.buttonText}
                    onChange={(e) =>
                      setDraftConfig((p) => ({
                        ...p,
                        sections: {
                          ...p.sections,
                          digitalPortal: {
                            ...p.sections.digitalPortal,
                            buttonText: e.target.value,
                          },
                        },
                      }))
                    }
                    className="w-full min-h-[42px] px-3 bg-white border border-[rgba(94,0,11,0.2)] rounded-lg text-sm font-bold"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-[#5E000B] mb-1">
                      موقع الظهور في الصفحة
                    </label>
                    <select
                      value={draftConfig.sections.digitalPortal.placement}
                      onChange={(e) =>
                        setDraftConfig((p) => ({
                          ...p,
                          sections: {
                            ...p.sections,
                            digitalPortal: {
                              ...p.sections.digitalPortal,
                              placement: e.target.value as DigitalPortalPlacement,
                            },
                          },
                        }))
                      }
                      className="w-full min-h-[42px] px-2.5 bg-white border border-[rgba(94,0,11,0.2)] rounded-lg text-xs font-bold text-[#5E000B]"
                    >
                      <option value="bottom_of_page">
                        في الخانة الأخيرة أسفل الصفحة (تحت التعليمات والشروط)
                      </option>
                      <option value="below_eligibility">
                        مباشرة أسفل قسم التعليمات والشروط
                      </option>
                      <option value="with_links">مع قسم القروض والمنح والروابط</option>
                      <option value="above_calculator">أعلى الحاسبة (مباشرة تحت التنويه)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-[#5E000B] mb-1">
                      الشعار المرافق للبطاقة
                    </label>
                    <select
                      value={draftConfig.sections.digitalPortal.logoMode}
                      onChange={(e) =>
                        setDraftConfig((p) => ({
                          ...p,
                          sections: {
                            ...p.sections,
                            digitalPortal: {
                              ...p.sections.digitalPortal,
                              logoMode: e.target.value as DigitalPortalLogoMode,
                            },
                          },
                        }))
                      }
                      className="w-full min-h-[42px] px-2.5 bg-white border border-[rgba(94,0,11,0.2)] rounded-lg text-xs font-bold text-[#5E000B]"
                    >
                      <option value="engineering">شعار لجنة الهندسة (PNG)</option>
                      <option value="tasharak">شعار تشارك الجديد (PNG)</option>
                      <option value="icon">أيقونة البوابة الرقمية فقط</option>
                    </select>
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="block font-bold text-[#5E000B] mb-1">
                    النص التوضيحي للبوابة
                  </label>
                  <textarea
                    rows={2}
                    value={draftConfig.sections.digitalPortal.description}
                    onChange={(e) =>
                      setDraftConfig((p) => ({
                        ...p,
                        sections: {
                          ...p.sections,
                          digitalPortal: {
                            ...p.sections.digitalPortal,
                            description: e.target.value,
                          },
                        },
                      }))
                    }
                    className="w-full p-3 bg-white border border-[rgba(94,0,11,0.2)] rounded-lg text-sm"
                  />
                </div>
              </div>

              {/* Display Mode Selector Cards */}
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-[#5E000B]">
                  طريقة العرض البصرية للبوابة:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {(
                    [
                      {
                        id: 'banner_bottom_cta',
                        title: 'بطاقة مميزة وزر سفلي',
                        desc: 'خلفية خمرية فخمة بنص أفقي وزر ذهبي عريض أسفل البطاقة',
                      },
                      {
                        id: 'banner_side_cta',
                        title: 'شريط خمري بزر جانبي',
                        desc: 'خلفية خمرية أفقية مع زر فتح ذهبي بارز على الطرف',
                      },
                      {
                        id: 'soft_card',
                        title: 'بطاقة هادئة متناسقة',
                        desc: 'بطاقة عاجية متناسقة مع أقسام الحاسبة وشريط عنوان ناعم',
                      },
                      {
                        id: 'minimal_strip',
                        title: 'شريط مدمج وخفيف',
                        desc: 'تصميم أفقي مضغوط ومرتب يأخذ مساحة أصغر في الصفحة',
                      },
                    ] as { id: DigitalPortalDisplayMode; title: string; desc: string }[]
                  ).map((modeOpt) => {
                    const selected =
                      draftConfig.sections.digitalPortal.displayMode === modeOpt.id;
                    return (
                      <button
                        key={modeOpt.id}
                        type="button"
                        onClick={() =>
                          setDraftConfig((p) => ({
                            ...p,
                            sections: {
                              ...p.sections,
                              digitalPortal: {
                                ...p.sections.digitalPortal,
                                displayMode: modeOpt.id,
                              },
                            },
                          }))
                        }
                        className={`text-right rounded-xl p-3 border transition-all cursor-pointer ${
                          selected
                            ? 'bg-[#FFF1D6] border-[#960112] ring-2 ring-[#960112]/20'
                            : 'bg-[#FAF3F2] border-[rgba(94,0,11,0.14)] hover:border-[#960112]/45'
                        }`}
                      >
                        <div className="text-xs font-extrabold text-[#5E000B] flex items-center justify-between gap-2">
                          <span>{modeOpt.title}</span>
                          {selected && (
                            <CheckCircle2 className="h-4 w-4 text-[#960112] shrink-0" />
                          )}
                        </div>
                        <p className="mt-1 text-[11px] text-[#5C3A3E] leading-relaxed">
                          {modeOpt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Live Visual Preview Box */}
              <div className="space-y-2 pt-2 border-t border-[rgba(94,0,11,0.12)]">
                <div className="flex items-center justify-between text-xs font-extrabold text-[#5E000B]">
                  <span>معاينة مباشرة لشكل البوابة الرقمية الآن:</span>
                  {!draftConfig.sections.digitalPortal.enabled && (
                    <span className="text-[#B40014]">(ملاحظة: البوابة حالياً مخفية عن الزوار)</span>
                  )}
                </div>
                <div className="rounded-2xl bg-[#F4E6E7]/70 p-3 sm:p-4 border border-[rgba(94,0,11,0.14)]">
                  <DigitalPortalSection
                    portal={normalizeDigitalPortal(draftConfig.sections.digitalPortal)}
                    forceShowPreview
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: TEXTS & DISCLAIMERS */}
        {activeTab === 'texts' && isSuperOrRoot && (
          <div className="eng-card-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-[#5E000B]">
                تعديل النصوص والتنويهات وعناوين الأقسام
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onPreviewDraft(buildCurrentDraft())}
                  className="min-h-[40px] px-3.5 py-2 bg-white border border-[#960112] text-[#960112] eng-btn-radius text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <MonitorPlay className="h-4 w-4" />
                  عرض تجريبي قبل التعميم
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    handleSaveConfig(
                      buildCurrentDraft(),
                      'تحديث النصوص والتنويهات',
                      'تعديل العناوين ونص التنويه والتذييل'
                    )
                  }
                  className="min-h-[40px] px-4 py-2 bg-[#960112] text-white eng-btn-radius text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="h-4 w-4" />
                  حفظ وتعميم للجميع
                </button>
              </div>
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
                  onChange={(e) =>
                    setDraftConfig((p) => ({ ...p, disclaimerTitle: e.target.value }))
                  }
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
                <label className="block text-xs font-bold text-[#5E000B] mb-1">
                  نص التنويه الكامل
                </label>
                <textarea
                  rows={3}
                  value={draftConfig.disclaimerText}
                  onChange={(e) =>
                    setDraftConfig((p) => ({ ...p, disclaimerText: e.target.value }))
                  }
                  className="w-full p-3 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#5E000B] mb-1">
                  عنوان قسم الحاسبة
                </label>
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
                <label className="block text-xs font-bold text-[#5E000B] mb-1">
                  عنوان بطاقة النتيجة
                </label>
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
                <label className="block text-xs font-bold text-[#5E000B] mb-1">
                  عنوان قسم الشروط والأهلية
                </label>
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
                <label className="block text-xs font-bold text-[#5E000B] mb-1">
                  عنوان قسم الروابط الرسمية
                </label>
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
            <h2 className="text-base font-bold text-[#5E000B]">
              سجل تعديلات الإدارة (غير قابل للتعديل أو الحذف)
            </h2>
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
                      <td className="py-2 px-3 tabular-nums-strict">
                        {formatDateArabic(l.createdAtMs)}
                      </td>
                    </tr>
                  ))}
                  {!auditLogs.length && (
                    <tr>
                      <td colSpan={5} className="py-4 text-center text-[#5C3A3E]">
                        لا توجد تعديلات مسجلة بعد.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 5: ACCESS LOGS (ADMIN + DEVICE ONLY, NO LOCATION) */}
        {activeTab === 'access_logs' && isSuperOrRoot && (
          <div className="eng-card-lg p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#5E000B]">
                  سجل دخول الإداريين والأجهزة المستخدمة
                </h2>
                <p className="text-xs text-[#5C3A3E]">
                  يسجل اسم الإداري ونوع جهازه فقط دون أي بيانات موقع جغرافي
                </p>
              </div>
              {isRoot && (
                <button
                  type="button"
                  disabled={busy || !accessLogs.length}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const deletedCount = await purgeAllAccessLogs(actorLabel);
                      await loadGovernanceData();
                      notify(
                        'ok',
                        `تم حذف ${toArabicDigits(deletedCount)} سجل دخول وتنظيف أي سجلات موقع قديمة.`
                      );
                    } catch (e) {
                      notify('err', e instanceof Error ? e.message : 'تعذر حذف السجلات.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="min-h-[38px] px-3.5 py-1.5 bg-[#FFF0F1] border border-[#B40014]/25 text-[#B40014] eng-btn-radius text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  حذف السجلات القديمة وتنظيفها
                </button>
              )}
            </div>

            <div className="overflow-x-auto rounded-xl border border-[rgba(94,0,11,0.14)]">
              <table className="w-full text-xs text-right border-collapse">
                <thead>
                  <tr className="bg-[#5E000B] text-white">
                    <th className="py-2.5 px-3">الإداري المسجل</th>
                    <th className="py-2.5 px-3">البوابة</th>
                    <th className="py-2.5 px-3">النتيجة</th>
                    <th className="py-2.5 px-3">نوع الجهاز والنظام</th>
                    <th className="py-2.5 px-3">التوقيت</th>
                  </tr>
                </thead>
                <tbody>
                  {accessLogs.map((a, i) => (
                    <tr key={a.id} className={i % 2 === 0 ? 'bg-white' : 'bg-[#FDF5E6]/60'}>
                      <td className="py-2 px-3 font-bold">
                        {a.displayName} <span className="text-[#5C3A3E] font-normal">({a.username})</span>
                      </td>
                      <td className="py-2 px-3">
                        {a.portal === 'root_vault' ? 'خزنة المالك' : 'لوحة الإدارة'}
                      </td>
                      <td className="py-2 px-3 font-bold text-[#960112]">{a.outcome}</td>
                      <td className="py-2 px-3">
                        {a.deviceType} · {a.os} · {a.browser} ({a.screenResolution})
                      </td>
                      <td className="py-2 px-3 tabular-nums-strict">
                        {formatDateArabic(a.createdAtMs)}
                      </td>
                    </tr>
                  ))}
                  {!accessLogs.length && (
                    <tr>
                      <td colSpan={5} className="py-4 text-center text-[#5C3A3E]">
                        لا توجد سجلات دخول حالياً.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 6: CONFIG SNAPSHOTS & RESTORE */}
        {activeTab === 'config_snapshots' && isSuperOrRoot && (
          <div className="eng-card-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#5E000B]">
                  النسخ الاحتياطية للإعدادات ونسخ ما قبل التعديل
                </h2>
                <p className="text-xs text-[#5C3A3E]">
                  يتم حفظ نسخة ما قبل التعديل تلقائياً قبل أي تغيير من السوبر أدمن أو المالك، مع استعادة فورية لكل النسخ
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSnapshotFilter('all')}
                  className={`min-h-[36px] px-3 py-1.5 eng-btn-radius text-xs font-bold cursor-pointer ${
                    snapshotFilter === 'all'
                      ? 'bg-[#5E000B] text-white'
                      : 'bg-[#FDF5E6] text-[#5E000B] border border-[rgba(94,0,11,0.14)]'
                  }`}
                >
                  جميع النسخ ({toArabicDigits(configSnapshots.length)})
                </button>
                <button
                  type="button"
                  onClick={() => setSnapshotFilter('pre_edit')}
                  className={`min-h-[36px] px-3 py-1.5 eng-btn-radius text-xs font-bold cursor-pointer ${
                    snapshotFilter === 'pre_edit'
                      ? 'bg-[#960112] text-white'
                      : 'bg-[#FFF1D6] text-[#5E000B] border border-[#FFA800]'
                  }`}
                >
                  نسخ ما قبل التعديل فقط
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {filteredConfigSnapshots.map((snap) => (
                <div
                  key={snap.id}
                  className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                    snap.snapshotType === 'pre_edit'
                      ? 'bg-[#FFF1D6]/75 border-[#FFA800]'
                      : 'bg-[#FDF5E6] border-[rgba(94,0,11,0.14)]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[11px] font-extrabold px-2 py-0.5 rounded ${
                          snap.snapshotType === 'pre_edit'
                            ? 'bg-[#5E000B] text-[#FFA800]'
                            : 'bg-white text-[#5E000B] border border-[rgba(94,0,11,0.18)]'
                        }`}
                      >
                        {snap.snapshotType === 'pre_edit' ? 'ما قبل التعديل' : 'نسخة محفوظة'}
                      </span>
                      <span className="text-sm font-bold text-[#5E000B]">{snap.label}</span>
                    </div>
                    <div className="text-xs text-[#5C3A3E] tabular-nums-strict">
                      بواسطة {snap.createdBy} · {formatDateArabic(snap.createdAtMs)}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onPreviewDraft(snap.config)}
                      className="min-h-[38px] px-3 py-1.5 bg-white border border-[#960112] text-[#960112] eng-btn-radius text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <MonitorPlay className="h-3.5 w-3.5" />
                      معاينة تجريبية
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleSaveConfig(
                          snap.config,
                          `استعادة نسخة: ${snap.label}`,
                          `استعادة إعدادات من النسخة ${snap.id}`,
                          'restore'
                        )
                      }
                      className="min-h-[38px] px-3.5 py-1.5 bg-[#960112] text-white eng-btn-radius text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      استعادة هذه النسخة
                    </button>
                  </div>
                </div>
              ))}
              {!filteredConfigSnapshots.length && (
                <p className="text-xs text-[#5C3A3E]">لا توجد نسخ محفوظة ضمن هذا التصنيف.</p>
              )}
            </div>
          </div>
        )}

        {/* TAB 7: ACCOUNTS (USERNAME + PASSWORD MANAGEMENT, FULL EDIT BY ROOT OWNER) */}
        {activeTab === 'accounts' && isSuperOrRoot && (
          <div className="eng-card-lg p-5 space-y-5">
            <div>
              <h2 className="text-base font-bold text-[#5E000B]">
                إدارة حسابات الأدمن والسوبر أدمن (اسم المستخدم وكلمة المرور)
              </h2>
              <p className="text-xs text-[#5C3A3E] mt-0.5">
                {isRoot
                  ? 'يمتلك المالك صلاحية إنشاء وتعديل أسماء المستخدمين وكلمات المرور والرتب لجميع حسابات الأدمن والسوبر أدمن.'
                  : 'يمكنك إنشاء وإدارة حسابات الأدمن العاديين.'}
              </p>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                try {
                  await createStaffAdminAccount({
                    username: newAdminUsername,
                    displayName: newAdminName,
                    role: isRoot ? newAdminRole : 'admin',
                    password: newAdminPass,
                    actorLabel,
                    actorRole: isRoot ? 'root_admin' : 'super_admin',
                  });
                  setNewAdminUsername('');
                  setNewAdminName('');
                  setNewAdminPass('');
                  await loadGovernanceData();
                  notify('ok', 'تم إنشاء الحساب الإداري وتفعيل دخوله باسم المستخدم وكلمة المرور بنجاح.');
                } catch (err) {
                  notify('err', err instanceof Error ? err.message : 'تعذر إنشاء الحساب.');
                } finally {
                  setBusy(false);
                }
              }}
              className="eng-card-md p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
            >
              <div>
                <label className="block text-[11px] font-bold mb-1">اسم المستخدم (إنجليزي)</label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={newAdminUsername}
                  onChange={(e) => setNewAdminUsername(e.target.value)}
                  placeholder="ahmad_eng"
                  className="w-full min-h-[40px] px-3 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg text-xs text-left"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">الاسم الظاهر</label>
                <input
                  type="text"
                  required
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  placeholder="أحمد محمد"
                  className="w-full min-h-[40px] px-3 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">الرتبة</label>
                <select
                  value={isRoot ? newAdminRole : 'admin'}
                  disabled={!isRoot}
                  onChange={(e) => setNewAdminRole(e.target.value as 'admin' | 'super_admin')}
                  className="w-full min-h-[40px] px-2.5 bg-white border border-[rgba(94,0,11,0.18)] rounded-lg text-xs font-bold disabled:opacity-60"
                >
                  <option value="admin">أدمن عادي</option>
                  {isRoot && <option value="super_admin">سوبر أدمن</option>}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">كلمة المرور (6+ خانات)</label>
                <PasswordInput
                  required
                  value={newAdminPass}
                  onChange={setNewAdminPass}
                  placeholder="6+ خانات"
                  className="min-h-[40px] text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[40px] px-4 bg-[#960112] text-white eng-btn-radius text-xs font-bold cursor-pointer"
              >
                إضافة حساب جديد
              </button>
            </form>

            <div className="space-y-3">
              {adminsList.map((adm) => {
                const canManageThis = isRoot || adm.role === 'admin';
                const isEditingThis = editingUid === adm.uid;

                return (
                  <div
                    key={adm.uid}
                    className="rounded-xl border border-[rgba(94,0,11,0.16)] bg-white p-4 space-y-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="font-bold text-sm text-[#5E000B]">
                          {adm.displayName} · <span dir="ltr" className="text-[#960112]">{adm.username}</span>
                        </div>
                        <div className="text-[#5C3A3E] mt-0.5">
                          الرتبة: <strong>{adm.role === 'super_admin' ? 'سوبر أدمن' : 'أدمن'}</strong> · الحالة:{' '}
                          <strong>{adm.status === 'active' ? 'نشط' : 'مجمد'}</strong> · نسخة الجلسة:{' '}
                          {toArabicDigits(adm.sessionVersion)}
                        </div>
                      </div>

                      {canManageThis && (
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              isEditingThis ? setEditingUid(null) : handleStartEditAdmin(adm)
                            }
                            className="px-3 py-1.5 bg-[#5E000B] text-white rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            {isEditingThis ? 'إغلاق التعديل' : 'تعديل اليوزر وكلمة المرور'}
                          </button>

                          <button
                            type="button"
                            onClick={async () => {
                              const nextStatus = adm.status === 'frozen' ? 'active' : 'frozen';
                              await updateStaffAdminAccount(
                                adm,
                                { status: nextStatus },
                                actorLabel,
                                isRoot ? 'root_admin' : 'super_admin',
                                nextStatus === 'frozen' ? 'تجميد حساب' : 'تفعيل حساب'
                              );
                              await loadGovernanceData();
                            }}
                            className="px-2.5 py-1.5 bg-[#FFF1D6] text-[#5E000B] rounded-lg font-bold cursor-pointer"
                          >
                            {adm.status === 'frozen' ? 'إعادة تفعيل' : 'تجميد'}
                          </button>

                          <button
                            type="button"
                            onClick={async () => {
                              await deleteStaffAdminAccount(
                                adm,
                                actorLabel,
                                isRoot ? 'root_admin' : 'super_admin'
                              );
                              await loadGovernanceData();
                            }}
                            className="px-2.5 py-1.5 bg-[#FFF0F1] text-[#B40014] rounded-lg font-bold cursor-pointer"
                          >
                            حذف
                          </button>
                        </div>
                      )}
                    </div>

                    {isEditingThis && canManageThis && (
                      <div className="eng-reveal pt-3 border-t border-[rgba(94,0,11,0.12)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end bg-[#FDF5E6]/60 p-3 rounded-xl">
                        <div>
                          <label className="block text-[11px] font-bold mb-1">اسم المستخدم (اليوزر)</label>
                          <input
                            type="text"
                            dir="ltr"
                            value={editUsername}
                            onChange={(e) => setEditUsername(e.target.value)}
                            className="w-full min-h-[38px] px-2.5 bg-white border border-[rgba(94,0,11,0.2)] rounded-lg text-xs text-left"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold mb-1">الاسم الظاهر</label>
                          <input
                            type="text"
                            value={editDisplayName}
                            onChange={(e) => setEditDisplayName(e.target.value)}
                            className="w-full min-h-[38px] px-2.5 bg-white border border-[rgba(94,0,11,0.2)] rounded-lg text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold mb-1">الرتبة</label>
                          <select
                            value={isRoot ? editRole : adm.role}
                            disabled={!isRoot}
                            onChange={(e) => setEditRole(e.target.value as 'admin' | 'super_admin')}
                            className="w-full min-h-[38px] px-2.5 bg-white border border-[rgba(94,0,11,0.2)] rounded-lg text-xs font-bold disabled:opacity-60"
                          >
                            <option value="admin">أدمن عادي</option>
                            {isRoot && <option value="super_admin">سوبر أدمن</option>}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold mb-1">
                            كلمة مرور جديدة (اختياري)
                          </label>
                          <PasswordInput
                            value={editPassword}
                            onChange={setEditPassword}
                            placeholder="اتركه فارغاً للإبقاء"
                            className="min-h-[38px] text-xs"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleSaveEditAdmin(adm)}
                          className="min-h-[38px] px-3.5 bg-[#174E2B] text-white rounded-lg font-bold cursor-pointer inline-flex items-center justify-center gap-1.5"
                        >
                          <Save className="h-3.5 w-3.5" />
                          حفظ التعديل
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}

              {!adminsList.length && (
                <p className="text-xs text-[#5C3A3E]">
                  لا توجد حسابات إدارية مسجلة حالياً؛ يمكنك إنشاء أول حساب أدمن أو سوبر أدمن من النموذج أعلاه.
                </p>
              )}
            </div>
          </div>
        )}

        {/* TAB 8: BACKUP & SELF PASSWORD */}
        {activeTab === 'backup_self' && isSuperOrRoot && (
          <div className="eng-card-lg p-5 space-y-5">
            <h2 className="text-base font-bold text-[#5E000B]">تغيير كلمة المرور والنسخ الاحتياطي</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!myCurrentPassword) {
                    notify('err', 'يرجى إدخال كلمة المرور الحالية.');
                    return;
                  }
                  if (myNewPassword.trim().length < 6) {
                    notify('err', 'كلمة المرور الجديدة يجب أن تكون 6 خانات على الأقل.');
                    return;
                  }
                  setBusy(true);
                  try {
                    await changeCurrentUserPassword(myCurrentPassword, myNewPassword.trim());
                    if (isRoot) {
                      await logRootPasswordChange(actorLabel);
                    } else {
                      await writeAuditLog('admin_audit_logs', {
                        actorEmail: actorLabel,
                        actorRole: 'super_admin',
                        action: 'تغيير كلمة المرور الشخصية',
                        target: actorLabel,
                        details: 'تم تحديث كلمة المرور الشخصية بنجاح.',
                      });
                    }
                    setMyCurrentPassword('');
                    setMyNewPassword('');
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
                <PasswordInput
                  required
                  value={myCurrentPassword}
                  onChange={setMyCurrentPassword}
                  placeholder="كلمة المرور الحالية"
                  className="min-h-[42px]"
                />
                <PasswordInput
                  required
                  value={myNewPassword}
                  onChange={setMyNewPassword}
                  placeholder="كلمة مرور جديدة (6+ خانات)"
                  className="min-h-[42px]"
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
                        'إرجاع كافة النصوص والروابط للإعدادات الافتراضية',
                        'restore'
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
                        actorLabel,
                        next ? 'تجميد كافة حسابات الأدمن والسوبر أدمن' : 'فك تجميد حسابات الإدارة'
                      );
                      await loadGovernanceData();
                      notify('ok', next ? 'تم تجميد كافة الحسابات فوراً.' : 'تم إلغاء التجميد.');
                    }}
                    className="min-h-[40px] px-3.5 bg-[#960112] text-white eng-btn-radius text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {emergency.adminsFrozen ? (
                      <Unlock className="h-4 w-4" />
                    ) : (
                      <Lock className="h-4 w-4" />
                    )}
                    {emergency.adminsFrozen ? 'إلغاء تجميد الإدارة' : 'تجميد جميع الأدمن فوراً'}
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      const cutoff = Date.now();
                      await saveEmergencyState(
                        { globalSessionCutoff: cutoff },
                        actorLabel,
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
                      actorLabel,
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

              <div className="eng-card-md p-4 space-y-3 md:col-span-2">
                <h3 className="text-sm font-bold text-[#5E000B]">
                  نسخة شاملة للنظام وإدارة أمان المالك
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-center">
                  <button
                    type="button"
                    onClick={async () => {
                      await backupAnalyticsSnapshot(
                        events,
                        actorLabel,
                        'نسخة شاملة يدوية من خزنة المالك',
                        'نسخة نظام يدوية'
                      );
                      downloadJson(`full-system-backup-${Date.now()}.json`, {
                        config: buildCurrentDraft(),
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
                    className="min-h-[40px] px-3.5 bg-[#FFF1D6] border border-[#FFA800] text-[#5E000B] eng-btn-radius text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="h-4 w-4" />
                    نسخة شاملة JSON الآن
                  </button>

                  <PasswordInput
                    value={rootCurrentPassword}
                    onChange={setRootCurrentPassword}
                    placeholder="كلمة المرور الحالية"
                    className="min-h-[40px] text-xs"
                  />

                  <PasswordInput
                    value={rootNewPassword}
                    onChange={setRootNewPassword}
                    placeholder="كلمة مرور جديدة للمالك (6+ خانات)"
                    className="min-h-[40px] text-xs"
                  />

                  <div className="flex flex-wrap gap-2">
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
                          await changeCurrentUserPassword(rootCurrentPassword, rootNewPassword.trim());
                          await logRootPasswordChange(actorLabel);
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
                      className="flex-1 min-h-[40px] px-3 bg-[#960112] text-white eng-btn-radius text-xs font-bold cursor-pointer"
                    >
                      تغيير كلمة مرور المالك
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await resetRootBootstrap(session.uid, actorLabel);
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
                      className="min-h-[40px] px-3 bg-[#FFF0F1] border border-[#B40014]/25 text-[#B40014] eng-btn-radius text-xs font-bold cursor-pointer"
                    >
                      تصفير التهيئة
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 10 (ROOT ONLY): LAYOUT & ORDER */}
        {activeTab === 'root_layout' && isRoot && (
          <div className="eng-card-lg p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-[#5E000B]">
                ترتيب وتخطيط الموقع الحصري للمالك
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onPreviewDraft(buildCurrentDraft())}
                  className="min-h-[40px] px-3.5 py-2 bg-white border border-[#960112] text-[#960112] eng-btn-radius text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <MonitorPlay className="h-4 w-4" />
                  عرض تجريبي قبل التعميم
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    handleSaveConfig(
                      buildCurrentDraft(),
                      'تحديث تخطيط وترتيب الموقع',
                      'تعديل ترتيب الأقسام والأسئلة والتخطيط'
                    )
                  }
                  className="min-h-[40px] px-4 bg-[#960112] text-white eng-btn-radius text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="h-4 w-4" />
                  حفظ التخطيط وتعميمه
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="eng-card-md p-4 space-y-2.5">
                <h3 className="text-sm font-bold text-[#5E000B]">
                  ترتيب وإظهار أقسام الصفحة الرئيسية
                </h3>
                {draftConfig.layout.sectionOrder.map((sec, idx) => {
                  const hidden = draftConfig.layout.hiddenSections.includes(sec);
                  return (
                    <div
                      key={sec}
                      className="flex items-center justify-between gap-2 bg-white border border-[rgba(94,0,11,0.12)] rounded-lg p-2.5 text-xs"
                    >
                      <span
                        className={`font-bold ${
                          hidden ? 'line-through text-[#5C3A3E]' : 'text-[#5E000B]'
                        }`}
                      >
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

              <div className="eng-card-md p-4 space-y-2.5">
                <h3 className="text-sm font-bold text-[#5E000B]">
                  ترتيب أسئلة الحاسبة (ترقيم تلقائي)
                </h3>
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

        {/* TAB 11 (ROOT ONLY): ANALYTICS SNAPSHOTS RESTORE & ROOT AUDIT */}
        {activeTab === 'root_vault_control' && isRoot && (
          <div className="space-y-5">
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
                          const count = await restoreAnalyticsSnapshot(sn, actorLabel);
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
                        <td className="py-2 px-3 tabular-nums-strict">
                          {formatDateArabic(r.createdAtMs)}
                        </td>
                      </tr>
                    ))}
                    {!rootAuditLogs.length && (
                      <tr>
                        <td colSpan={4} className="py-4 text-center text-[#5C3A3E]">
                          لا توجد سجلات سرية حتى الآن.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 12 (SUPER ADMIN + ROOT): COMPREHENSIVE EMAIL & VISITOR MESSAGES CONTROL */}
        {activeTab === 'root_contact' && isSuperOrRoot && (
          <div className="space-y-5">
            <div className="eng-card-lg p-5 space-y-4">
              {/* Header + Instant Enable/Disable Switch + Preview */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[rgba(94,0,11,0.12)]">
                <div>
                  <h2 className="text-base font-extrabold text-[#5E000B]">
                    التحكم الشامل بوجود رسائل البريد وإخفائها
                  </h2>
                  <p className="text-xs text-[#5C3A3E] mt-0.5">
                    يملك السوبر أدمن والمالك المخفي الحرية الكاملة بإظهار أو إخفاء نموذج رسائل البريد، معاينته، وتعديل كافة تفاصيله وإدارة الصندوق.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onPreviewDraft(buildCurrentDraft(), buildCurrentContactDraft())
                    }
                    className="min-h-[42px] px-3.5 py-2 bg-white border border-[#960112] text-[#960112] rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MonitorPlay className="h-4 w-4" />
                    عرض تجريبي قبل التعميم
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      const nextEnabled = !contactSettings.contactEnabled;
                      const nextPayload: ContactSettings = {
                        ...buildCurrentContactDraft(),
                        contactEnabled: nextEnabled,
                      };
                      setBusy(true);
                      try {
                        await saveContactSettings(
                          nextPayload,
                          actorLabel,
                          isRoot ? 'root_admin' : 'super_admin'
                        );
                        setContactSettings(nextPayload);
                        notify(
                          'ok',
                          nextEnabled
                            ? 'تم تشغيل وإظهار رسائل البريد للزوار.'
                            : 'تم إخفاء رسائل البريد عن الزوار بالكامل.'
                        );
                      } catch (e) {
                        notify('err', e instanceof Error ? e.message : 'تعذر تغيير حالة القسم.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className={`min-h-[42px] px-4 rounded-lg text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                      contactSettings.contactEnabled
                        ? 'bg-[#B40014] hover:bg-[#8A000F] text-white'
                        : 'bg-[#174E2B] hover:bg-[#1f6a3b] text-white'
                    }`}
                  >
                    {contactSettings.contactEnabled ? (
                      <>
                        <EyeOff className="h-4 w-4" />
                        إخفاء رسائل البريد عن الزوار
                      </>
                    ) : (
                      <>
                        <Eye className="h-4 w-4" />
                        إظهار رسائل البريد للزوار
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div
                className={`rounded-xl p-3 text-xs font-bold flex items-center justify-between gap-2 border ${
                  contactSettings.contactEnabled
                    ? 'bg-[#EDF8F1] text-[#174E2B] border-[#174E2B]/25'
                    : 'bg-[#FFF5E5] text-[#8A5300] border-[#FFA800]/45'
                }`}
              >
                <span>
                  {contactSettings.contactEnabled
                    ? 'الحالة الحالية: نموذج رسائل البريد ظاهر ومفعّل للزوار في الصفحة الرئيسية.'
                    : 'الحالة الحالية: نموذج رسائل البريد مخفي تماماً عن الزوار (يمكنك إظهاره أو معاينته متى شئت).'}
                </span>
              </div>

              {/* Email Target & Source Tag */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-[#5E000B] mb-1">
                    البريد الإلكتروني المستقبل للرسائل
                  </label>
                  <input
                    type="email"
                    dir="ltr"
                    placeholder="example@domain.com"
                    value={contactSettings.recipientEmail}
                    onChange={(e) =>
                      setContactSettings((p) => ({ ...p, recipientEmail: e.target.value }))
                    }
                    className="w-full min-h-[42px] px-3 bg-white border border-[rgba(94,0,11,0.22)] rounded-lg text-left font-semibold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#5E000B] mb-1">
                    وسم المصدر المرفق في عنوان ومحتوى الإيميل
                  </label>
                  <input
                    type="text"
                    value={contactSettings.emailSourceLabel}
                    onChange={(e) =>
                      setContactSettings((p) => ({ ...p, emailSourceLabel: e.target.value }))
                    }
                    placeholder={DEFAULT_EMAIL_SOURCE_LABEL}
                    className="w-full min-h-[42px] px-3 bg-white border border-[rgba(94,0,11,0.22)] rounded-lg font-bold text-[#5E000B]"
                  />
                </div>
              </div>

              {/* Full Form Content Customization */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-[#5E000B] mb-1">عنوان بطاقة التواصل</label>
                  <input
                    type="text"
                    value={contactSettings.sectionTitle}
                    onChange={(e) =>
                      setContactSettings((p) => ({ ...p, sectionTitle: e.target.value }))
                    }
                    className="w-full min-h-[40px] px-3 bg-white border border-[rgba(94,0,11,0.22)] rounded-lg font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#5E000B] mb-1">نص زر الإرسال</label>
                  <input
                    type="text"
                    value={contactSettings.submitButtonText}
                    onChange={(e) =>
                      setContactSettings((p) => ({ ...p, submitButtonText: e.target.value }))
                    }
                    className="w-full min-h-[40px] px-3 bg-white border border-[rgba(94,0,11,0.22)] rounded-lg font-bold"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block font-bold text-[#5E000B] mb-1">
                    النص التوضيحي أسفل العنوان
                  </label>
                  <input
                    type="text"
                    value={contactSettings.sectionSubtitle}
                    onChange={(e) =>
                      setContactSettings((p) => ({ ...p, sectionSubtitle: e.target.value }))
                    }
                    className="w-full min-h-[40px] px-3 bg-white border border-[rgba(94,0,11,0.22)] rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#5E000B] mb-1">
                    النص الإرشادي داخل مربع الرسالة
                  </label>
                  <input
                    type="text"
                    value={contactSettings.messagePlaceholder}
                    onChange={(e) =>
                      setContactSettings((p) => ({ ...p, messagePlaceholder: e.target.value }))
                    }
                    className="w-full min-h-[40px] px-3 bg-white border border-[rgba(94,0,11,0.22)] rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#5E000B] mb-1">
                    رسالة التأكيد التي تظهر للطالب بعد الإرسال
                  </label>
                  <input
                    type="text"
                    value={contactSettings.successMessage}
                    onChange={(e) =>
                      setContactSettings((p) => ({ ...p, successMessage: e.target.value }))
                    }
                    className="w-full min-h-[40px] px-3 bg-white border border-[rgba(94,0,11,0.22)] rounded-lg"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block font-bold text-[#5E000B] mb-1">
                    تصنيفات الرسائل المتاحة للزائر (سطر لكل تصنيف)
                  </label>
                  <textarea
                    rows={3}
                    value={contactCategoriesText}
                    onChange={(e) => setContactCategoriesText(e.target.value)}
                    className="w-full p-3 bg-white border border-[rgba(94,0,11,0.22)] rounded-lg leading-relaxed"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-[#FAF3F2] border border-[#FFA800]/50 p-3 text-xs text-[#4A0810] space-y-1">
                <div className="font-extrabold">معاينة عنوان الرسالة عند وصولها إلى بريدك:</div>
                <div className="font-bold text-[#960112]">
                  [{contactSettings.emailSourceLabel.trim() || DEFAULT_EMAIL_SOURCE_LABEL}] عنوان رسالة الزائر — من: اسم المرسل
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#5E000B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={contactSettings.contactEnabled}
                  onChange={(e) =>
                    setContactSettings((p) => ({ ...p, contactEnabled: e.target.checked }))
                  }
                />
                إظهار وتفعيل قسم المراسلة للزوار في الصفحة الرئيسية
              </label>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const cleanEmail = contactSettings.recipientEmail.trim();
                    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
                      notify('err', 'يرجى إدخال صيغة بريد إلكتروني صحيحة أو ترك الحقل فارغاً.');
                      return;
                    }
                    const nextPayload = buildCurrentContactDraft();
                    setBusy(true);
                    try {
                      await saveContactSettings(
                        nextPayload,
                        actorLabel,
                        isRoot ? 'root_admin' : 'super_admin'
                      );
                      await loadGovernanceData();
                      notify('ok', 'تم حفظ كافة إعدادات البريد وتفاصيل النموذج بنجاح.');
                    } catch (e) {
                      notify('err', e instanceof Error ? e.message : 'تعذر حفظ إعدادات البريد.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="min-h-[42px] px-4 bg-[#960112] hover:bg-[#5E000B] text-white rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="h-4 w-4" />
                  حفظ كافة الإعدادات
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const cleanEmail = contactSettings.recipientEmail.trim();
                    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
                      notify('err', 'أدخل بريداً إلكترونياً صحيحاً أولاً ثم جرّب الإرسال.');
                      return;
                    }
                    setBusy(true);
                    try {
                      const sourceLabel =
                        contactSettings.emailSourceLabel.trim() || DEFAULT_EMAIL_SOURCE_LABEL;
                      const ok = await sendFormSubmitEmail(cleanEmail, {
                        senderName: 'إدارة النظام — اختبار الربط',
                        replyContact: cleanEmail,
                        category: 'رسالة تفعيل واختبار',
                        subject: 'تفعيل واستلام رسائل حاسبة نقاط القروض والمنح',
                        message:
                          'هذه رسالة تجريبية للتأكد من وصول مراسلات الزوار من حاسبة نقاط القروض والمنح إلى بريدك المعتمد.',
                        sourceLabel,
                      });
                      if (ok) {
                        notify(
                          'ok',
                          'تم إرسال الرسالة التجريبية! إذا كانت هذه أول مرة تستخدم هذا البريد، افتح بريدك (أو مجلد الرسائل غير المرغوب فيها) واضغط رابط التفعيل لمرة واحدة فقط.'
                        );
                      } else {
                        notify(
                          'err',
                          'لم يؤكد مزود البريد الإرسال الفوري؛ تأكد من صحة البريد أو تفحص مجلد البريد الوارد لتأكيد التفعيل الأولي.'
                        );
                      }
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="min-h-[42px] px-4 bg-[#174E2B] hover:bg-[#1f6a3b] text-white rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                  إرسال رسالة تجريبية لتفعيل الإيميل
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    const def = getDefaultContactSettings();
                    setContactSettings((prev) => ({
                      ...def,
                      contactEnabled: prev.contactEnabled,
                      recipientEmail: prev.recipientEmail,
                    }));
                    setContactCategoriesText(DEFAULT_CONTACT_CATEGORIES.join('\n'));
                    notify('ok', 'تم استرجاع النصوص الافتراضية للنموذج؛ اضغط حفظ لتثبيتها.');
                  }}
                  className="min-h-[42px] px-4 bg-white border border-[rgba(94,0,11,0.2)] rounded-lg text-xs font-bold text-[#5E000B] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  استعادة النصوص الافتراضية
                </button>
              </div>

              {/* Live Embedded Preview */}
              <div className="space-y-2 pt-3 border-t border-[rgba(94,0,11,0.12)]">
                <div className="flex items-center justify-between text-xs font-extrabold text-[#5E000B]">
                  <span>معاينة مباشرة لقسم رسائل البريد كما سيظهر للزوار:</span>
                  {!contactSettings.contactEnabled && (
                    <span className="text-[#B40014]">(مخفي حالياً عن الزوار)</span>
                  )}
                </div>
                <div className="rounded-2xl bg-[#F4E6E7]/70 p-3 sm:p-4 border border-[rgba(94,0,11,0.14)]">
                  <ContactSection
                    settings={{
                      ...buildCurrentContactDraft(),
                      contactEnabled: true,
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="eng-card-lg p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <h2 className="text-base font-extrabold text-[#5E000B]">
                    صندوق رسائل الزوار الواردة
                  </h2>
                  <span className="text-[#5C3A3E]">·</span>
                  <span className="font-bold text-[#960112]">
                    {toArabicDigits(contactMessages.filter((m) => m.status === 'unread').length)} غير مقروءة
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowInboxInPanel((v) => !v)}
                    className="min-h-[36px] px-3 bg-[#FFF1D6] border border-[#FFA800] rounded-lg text-xs font-bold text-[#5E000B] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {showInboxInPanel ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        إخفاء قائمة الرسائل
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        إظهار قائمة الرسائل ({toArabicDigits(contactMessages.length)})
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={loadGovernanceData}
                    className="min-h-[36px] px-3 bg-white border border-[rgba(94,0,11,0.2)] rounded-lg text-xs font-bold text-[#5E000B] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    تحديث الرسائل
                  </button>

                  {contactMessages.length > 0 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const removed = await deleteAllContactMessages(
                            contactMessages,
                            actorLabel,
                            isRoot ? 'root_admin' : 'super_admin'
                          );
                          setContactMessages([]);
                          notify('ok', `تم حذف ${toArabicDigits(removed)} رسالة من الصندوق.`);
                        } catch (e) {
                          notify('err', e instanceof Error ? e.message : 'تعذر حذف الرسائل.');
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="min-h-[36px] px-3 bg-[#B40014] text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      حذف جميع الرسائل
                    </button>
                  )}
                </div>
              </div>

              {showInboxInPanel && (
                <>
                  {/* Inbox Status Filter */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ['all', 'الكل'],
                        ['unread', 'الجديدة'],
                        ['read', 'المقروءة'],
                        ['archived', 'المؤرشفة'],
                      ] as ['all' | 'unread' | 'read' | 'archived', string][]
                    ).map(([fKey, fLabel]) => (
                      <button
                        key={fKey}
                        type="button"
                        onClick={() => setInboxFilter(fKey)}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                          inboxFilter === fKey
                            ? 'bg-[#960112] text-white'
                            : 'bg-[#FAF3F2] text-[#5E000B] border border-[rgba(94,0,11,0.14)]'
                        }`}
                      >
                        {fLabel}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-3">
                    {contactMessages
                      .filter((m) => (inboxFilter === 'all' ? true : m.status === inboxFilter))
                      .map((msg) => (
                        <div
                          key={msg.id}
                          className={`eng-card-md p-4 space-y-2 text-xs ${
                            msg.status === 'unread'
                              ? 'border-[#960112]/45 bg-[#FFF9F8]'
                              : 'opacity-90'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-1">
                              <div className="text-sm font-extrabold text-[#5E000B]">
                                {msg.subject}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#5C3A3E]">
                                <span
                                  className={`font-bold ${
                                    msg.status === 'unread'
                                      ? 'text-[#960112]'
                                      : 'text-[#5C3A3E]'
                                  }`}
                                >
                                  {msg.status === 'unread'
                                    ? 'جديدة'
                                    : msg.status === 'archived'
                                    ? 'مؤرشفة'
                                    : 'مقروءة'}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold">{msg.category}</span>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={`font-bold ${
                                    msg.emailDelivered ? 'text-[#174E2B]' : 'text-[#8A5300]'
                                  }`}
                                >
                                  {msg.emailDelivered ? 'وصلت للبريد' : 'محفوظة بالصندوق'}
                                </span>
                              </div>
                              <div className="text-[11px] text-[#5C3A3E]">
                                المرسل: <strong className="text-[#23080B]">{msg.senderName}</strong> · وسيلة الرد:{' '}
                                <span dir="ltr" className="font-bold text-[#5E000B]">
                                  {msg.replyContact}
                                </span>
                              </div>
                              <div className="text-[11px] text-[#5C3A3E]">
                                المصدر: <strong>{msg.sourceLabel}</strong> ·{' '}
                                {formatDateArabic(msg.createdAtMs)}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {msg.status === 'unread' && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={async () => {
                                    setBusy(true);
                                    try {
                                      await updateContactMessageStatus(msg.id, 'read');
                                      setContactMessages((prev) =>
                                        prev.map((x) =>
                                          x.id === msg.id ? { ...x, status: 'read' } : x
                                        )
                                      );
                                    } catch (e) {
                                      notify(
                                        'err',
                                        e instanceof Error ? e.message : 'تعذر تحديث الحالة.'
                                      );
                                    } finally {
                                      setBusy(false);
                                    }
                                  }}
                                  className="min-h-[32px] px-2.5 bg-[#174E2B] text-white rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  تحديد كمقروءة
                                </button>
                              )}

                              {msg.status !== 'archived' && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={async () => {
                                    setBusy(true);
                                    try {
                                      await updateContactMessageStatus(msg.id, 'archived');
                                      setContactMessages((prev) =>
                                        prev.map((x) =>
                                          x.id === msg.id ? { ...x, status: 'archived' } : x
                                        )
                                      );
                                    } catch (e) {
                                      notify(
                                        'err',
                                        e instanceof Error ? e.message : 'تعذر الأرشفة.'
                                      );
                                    } finally {
                                      setBusy(false);
                                    }
                                  }}
                                  className="min-h-[32px] px-2.5 bg-white border border-[rgba(94,0,11,0.2)] text-[#5E000B] rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  أرشفة
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={busy}
                                onClick={async () => {
                                  setBusy(true);
                                  try {
                                    await deleteContactMessage(
                                      msg.id,
                                      actorLabel,
                                      isRoot ? 'root_admin' : 'super_admin'
                                    );
                                    setContactMessages((prev) =>
                                      prev.filter((x) => x.id !== msg.id)
                                    );
                                    notify('ok', 'تم حذف الرسالة.');
                                  } catch (e) {
                                    notify(
                                      'err',
                                      e instanceof Error ? e.message : 'تعذر حذف الرسالة.'
                                    );
                                  } finally {
                                    setBusy(false);
                                  }
                                }}
                                className="min-h-[32px] px-2.5 bg-[#B40014] text-white rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                حذف
                              </button>
                            </div>
                          </div>

                          <p className="rounded-lg bg-white border border-[rgba(94,0,11,0.12)] p-3 text-xs text-[#23080B] leading-relaxed whitespace-pre-wrap">
                            {msg.message}
                          </p>
                        </div>
                      ))}

                    {!contactMessages.filter((m) =>
                      inboxFilter === 'all' ? true : m.status === inboxFilter
                    ).length && (
                      <p className="text-xs text-[#5C3A3E] py-4 text-center">
                        لا توجد رسائل مطابقة حالياً.
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
