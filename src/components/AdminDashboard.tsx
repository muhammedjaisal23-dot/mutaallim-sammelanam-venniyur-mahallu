import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  FileText,
  Image as ImageIcon,
  LogOut,
  Mail,
  MapPin,
  QrCode,
  RotateCcw,
  ScanLine,
  Search,
  Settings,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import type {
  AdminSession,
  AdminStats,
  Language,
  ProgramConfig,
  TicketRecord,
} from '../types';
import { translations } from '../i18n';
import {
  deleteProgramCoverFromFirestore,
  deleteRegistrationFromFirestore,
  downloadRegistrationsCsv,
  performCheckInInFirestore,
  resolveFirestoreStaffRole,
  saveProgramConfigToFirestore,
  subscribeRegistrationsInFirestore,
  uploadProgramCoverToFirestore,
} from '../services/firestoreService';
import QrCheckInScanner from './QrCheckInScanner';
import PosterQrPanel from './PosterQrPanel';
import SharedAccessPanel from './SharedAccessPanel';
import heroBannerImg from '../assets/images/event_hero_banner_1796466037342.jpg';

type AdminTab = 'registrations' | 'checkin' | 'shared' | 'poster' | 'settings';
type StatusFilter = 'all' | 'attended' | 'pending';

const UNIT_OPTIONS = [
  'Venniyur',
  'Apley West',
  'Milad Nagar',
  'Hidaya Nagar',
  'Badriya Nagar',
  'Aarumada',
  'Kodimaram',
  'Kulangara',
  'Perumpuzha',
  'Nellikkachena',
] as const;

interface AdminDashboardProps {
  program: ProgramConfig;
  lang: Language;
  session: AdminSession | null;
  onSetSession: (session: AdminSession | null) => void;
  onProgramUpdated: (program: ProgramConfig) => void;
  onNavigateStudent: () => void;
}

export default function AdminDashboard({
  program,
  lang,
  session,
  onSetSession,
  onProgramUpdated,
  onNavigateStudent,
}: AdminDashboardProps) {
  const t = translations[lang];

  // Google Email Authentication state (backed by Firebase Auth + Firestore roles)
  const [googleLoading, setGoogleLoading] = useState(false);
  const [deniedEmail, setDeniedEmail] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const signedOutManuallyRef = useRef(false);

  // Dashboard state
  const [activeTab, setActiveTab] = useState<AdminTab>('registrations');
  const [registrations, setRegistrations] = useState<TicketRecord[]>([]);
  const [stats, setStats] = useState<AdminStats>({ total: 0, attended: 0, pending: 0 });
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [unitFilter, setUnitFilter] = useState<string>('all');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [checkingInId, setCheckingInId] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);

  // Settings & Cover image state
  const [settingsForm, setSettingsForm] = useState<ProgramConfig>(program);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [coverMessage, setCoverMessage] = useState<string | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const isFullAdmin = session?.role === 'owner' || session?.role === 'admin';

  useEffect(() => {
    setSettingsForm(program);
  }, [program]);

  const authorizeFirebaseUser = useCallback(
    async (fbUser: { uid: string; email: string | null; displayName: string | null }) => {
      const email = (fbUser.email || '').trim().toLowerCase();
      if (!email) {
        setDeniedEmail('');
        return;
      }

      setGoogleLoading(true);
      setAuthError(null);
      setDeniedEmail(null);
      try {
        const role = await resolveFirestoreStaffRole(email);
        if (!role) {
          setDeniedEmail(email);
          return;
        }
        setActiveTab('registrations');
        onSetSession({
          uid: fbUser.uid,
          username: fbUser.displayName || email,
          email,
          displayName: fbUser.displayName || undefined,
          role,
        });
      } catch {
        setAuthError(t.genericError);
      } finally {
        setGoogleLoading(false);
      }
    },
    [onSetSession, t.genericError]
  );

  useEffect(() => {
    if (session) return;
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (!fbUser || signedOutManuallyRef.current) return;
      void authorizeFirebaseUser(fbUser);
    });
    return () => unsubscribe();
  }, [session, authorizeFirebaseUser]);

  async function handleGoogleSignIn() {
    signedOutManuallyRef.current = false;
    setAuthError(null);
    setDeniedEmail(null);
    setGoogleLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await authorizeFirebaseUser(cred.user);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setAuthError(t.genericError);
      }
      setGoogleLoading(false);
    }
  }

  async function handleSignOut() {
    signedOutManuallyRef.current = true;
    setDeniedEmail(null);
    setAuthError(null);
    onSetSession(null);
    try {
      await signOut(auth);
    } catch {
      // Ignore Firebase sign-out error
    }
  }

  // Real-time Cloud Firestore subscription for registrations
  useEffect(() => {
    if (!session) return;
    setLoadingData(true);
    setDataError(null);

    const unsubscribe = subscribeRegistrationsInFirestore(
      (items, nextStats) => {
        setRegistrations(items);
        setStats(nextStats);
        setLoadingData(false);
        setDataError(null);
      },
      () => {
        setDataError(t.genericError);
        setLoadingData(false);
      }
    );

    return () => unsubscribe();
  }, [session, t.genericError]);

  const unitCounts = new Map<string, number>();
  const extraUnits: string[] = [];
  const knownUnitKeys = new Set<string>(UNIT_OPTIONS.map((u) => u.toLowerCase()));

  for (const r of registrations) {
    const unitName = r.place.trim();
    if (!unitName) continue;
    const key = unitName.toLowerCase();
    unitCounts.set(key, (unitCounts.get(key) ?? 0) + 1);
    if (!knownUnitKeys.has(key)) {
      knownUnitKeys.add(key);
      extraUnits.push(unitName);
    }
  }
  const availableUnits: string[] = [...UNIT_OPTIONS, ...extraUnits];

  const filteredRegistrations = registrations.filter((r) => {
    if (unitFilter !== 'all' && r.place.trim().toLowerCase() !== unitFilter.toLowerCase()) {
      return false;
    }
    if (statusFilter === 'attended' && !r.checkedIn) return false;
    if (statusFilter === 'pending' && r.checkedIn) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return (
      r.name.toLowerCase().includes(q) ||
      r.phone.toLowerCase().includes(q) ||
      r.ticketNumber.toLowerCase().includes(q) ||
      r.studentClass.toLowerCase().includes(q) ||
      r.institution.toLowerCase().includes(q) ||
      r.place.toLowerCase().includes(q)
    );
  });

  const activeUnitStats: AdminStats =
    unitFilter === 'all'
      ? stats
      : (() => {
          const unitRows = registrations.filter(
            (r) => r.place.trim().toLowerCase() === unitFilter.toLowerCase()
          );
          const attended = unitRows.filter((r) => r.checkedIn).length;
          return {
            total: unitRows.length,
            attended,
            pending: Math.max(0, unitRows.length - attended),
          };
        })();

  function handleExportCsv() {
    downloadRegistrationsCsv(filteredRegistrations);
  }

  async function handleExportPdf() {
    setExportingPdf(true);
    try {
      const { downloadRegistrationsPdf } = await import('../utils/pdfExport');
      const filterParts: string[] = [];
      if (unitFilter !== 'all') filterParts.push(`Unit: ${unitFilter}`);
      if (statusFilter === 'attended') filterParts.push('Attended only');
      else if (statusFilter === 'pending') filterParts.push('Pending check-in');
      if (searchQuery.trim()) filterParts.push(`Search: "${searchQuery.trim()}"`);

      downloadRegistrationsPdf(
        filteredRegistrations,
        program,
        activeUnitStats,
        filterParts.length > 0 ? filterParts.join(' · ') : undefined
      );
    } catch {
      setDataError(t.genericError);
    } finally {
      setExportingPdf(false);
    }
  }

  async function handleQuickCheckIn(record: TicketRecord) {
    if (!session) return;
    setCheckingInId(record.id);
    try {
      await performCheckInInFirestore(record.ticketNumber, true, session.email);
    } catch {
      setDataError(t.genericError);
    } finally {
      setCheckingInId(null);
    }
  }

  async function handleDeleteRecord(id: string) {
    if (!session) return;
    try {
      await deleteRegistrationFromFirestore(id);
      setPendingDeleteId(null);
    } catch {
      setDataError(t.genericError);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;
    setSavingSettings(true);
    setSettingsSaved(false);
    try {
      const updated = await saveProgramConfigToFirestore({
        ...settingsForm,
        nameMl: settingsForm.name,
        dateMl: settingsForm.date,
        venueMl: settingsForm.venue,
        defaultLanguage: 'en',
        coverImageUrl: program.coverImageUrl,
      });
      onProgramUpdated(updated);
      setSettingsSaved(true);
      window.setTimeout(() => setSettingsSaved(false), 3000);
    } catch {
      setDataError(t.genericError);
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleCoverFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !session) return;

    setCoverError(null);
    setCoverMessage(null);

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setCoverError(t.coverInvalidTypeError);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setCoverError(t.coverTooLargeError);
      return;
    }

    setUploadingCover(true);
    try {
      const imageDataUrl = await uploadProgramCoverToFirestore(file);
      onProgramUpdated({
        ...program,
        coverImageUrl: imageDataUrl,
      });
      setCoverMessage(t.coverUpdatedMsg);
      window.setTimeout(() => setCoverMessage(null), 3500);
    } catch {
      setCoverError(t.genericError);
    } finally {
      setUploadingCover(false);
    }
  }

  async function handleResetCover() {
    if (!session) return;
    setCoverError(null);
    setCoverMessage(null);
    setUploadingCover(true);
    try {
      await deleteProgramCoverFromFirestore();
      onProgramUpdated({
        ...program,
        coverImageUrl: null,
      });
      setCoverMessage(t.coverResetMsg);
      window.setTimeout(() => setCoverMessage(null), 3500);
    } catch {
      setCoverError(t.genericError);
    } finally {
      setUploadingCover(false);
    }
  }

  const attendancePct =
    stats.total > 0 ? Math.round((stats.attended / stats.total) * 100) : 0;

  // --- Unauthenticated Google Email Sign-In Gate ---
  if (!session) {
    return (
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
        <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-800 flex items-center justify-center">
              <Mail className="w-5 h-5" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {t.adminLoginTitle}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {t.googleLoginSubtitle}
            </p>
          </div>

          {deniedEmail !== null && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-sm space-y-2.5"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1 min-w-0">
                  <p className="font-semibold">{t.googleAccessDeniedTitle}</p>
                  {deniedEmail && (
                    <p className="font-mono text-xs text-amber-900 break-all">{deniedEmail}</p>
                  )}
                  <p className="text-xs text-amber-900/90 leading-relaxed">
                    {t.googleAccessDeniedDesc}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleGoogleSignIn()}
                disabled={googleLoading}
                className="w-full min-h-[40px] px-4 py-2 rounded-lg bg-white border border-amber-300 hover:bg-amber-100/60 text-amber-950 font-medium text-xs transition-colors cursor-pointer"
              >
                {t.switchGoogleAccountBtn}
              </button>
            </div>
          )}

          {authError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{authError}</span>
            </div>
          )}

          {/* Google Email Sign-In Button */}
          <button
            type="button"
            onClick={() => void handleGoogleSignIn()}
            disabled={googleLoading}
            className="w-full min-h-[50px] px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-3 transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <svg className="w-5 h-5 shrink-0 bg-white rounded-full p-0.5" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.51 5.51 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.57-5.15 3.57-8.65z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.28a12 12 0 0 0 0 10.78l4-3.1z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.96 6.72-4.96z"
              />
            </svg>
            <span>{googleLoading ? t.googleSigningIn : t.googleSignInBtn}</span>
          </button>

          <div className="pt-2 border-t border-slate-100 text-center">
            <button
              type="button"
              onClick={onNavigateStudent}
              className="text-sm font-medium text-slate-600 hover:text-teal-800 transition-colors cursor-pointer"
            >
              {t.backToStudentPage}
            </button>
          </div>
        </div>
      </main>
    );
  }

  // --- Authenticated Admin / Shared Access Workspace ---
  const allNavItems: {
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    adminOnly?: boolean;
  }[] = [
    { id: 'registrations', label: t.tabRegistrations, icon: Users },
    { id: 'checkin', label: t.tabCheckIn, icon: ScanLine },
    { id: 'shared', label: t.tabSharedAccess, icon: UserPlus, adminOnly: true },
    { id: 'poster', label: t.tabPosterQr, icon: QrCode },
    { id: 'settings', label: t.tabSettings, icon: Settings, adminOnly: true },
  ];

  const navItems = allNavItems.filter((item) => !item.adminOnly || isFullAdmin);
  const programName = program.name;
  const roleLabel =
    session.role === 'owner'
      ? t.ownerBadgeLabel
      : session.role === 'admin'
      ? t.roleFullAdmin
      : t.roleScanner;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-10">
      <div className="flex flex-col md:flex-row gap-6 lg:gap-8">
        {/* Desktop Sidebar Navigation */}
        <aside className="hidden md:flex md:w-64 shrink-0 flex-col justify-between bg-white border border-slate-200 rounded-2xl p-4 h-fit sticky top-20">
          <div className="space-y-1">
            <div className="px-3 py-2.5 mb-2 border-b border-slate-100">
              <p className="text-xs text-slate-500">{roleLabel}</p>
              <p className="text-sm font-bold text-slate-900 truncate">{programName}</p>
            </div>
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-teal-50 text-teal-800 font-semibold'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="pt-4 mt-6 border-t border-slate-100 space-y-2">
            <p className="px-3 text-xs text-slate-500 truncate" title={session.email || session.username}>
              {session.email || `@${session.username}`}
            </p>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-700 flex items-center gap-3 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.logoutBtn}</span>
            </button>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <main className="flex-1 min-w-0 space-y-6">
          {/* Top Workspace Header */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs text-slate-500">
                {t.adminPanel} / {navItems.find((n) => n.id === activeTab)?.label}
              </p>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight truncate">
                {programName}
              </h1>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {activeTab === 'registrations' && (
                <>
                  <button
                    type="button"
                    onClick={() => void handleExportPdf()}
                    disabled={exportingPdf || filteredRegistrations.length === 0}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-xs sm:text-sm flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t.exportPdfBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    disabled={filteredRegistrations.length === 0}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t.exportCsvBtn}</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => void handleSignOut()}
                aria-label={t.logoutBtn}
                className="md:hidden min-h-[42px] min-w-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 flex items-center justify-center cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* 4-Column KPI Summary Strip */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <p className="text-xs font-medium text-slate-500">{t.metricTotal}</p>
              <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-slate-900 font-mono tabular-nums">
                {stats.total}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <p className="text-xs font-medium text-slate-500">{t.metricAttended}</p>
              <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-emerald-700 font-mono tabular-nums">
                {stats.attended}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <p className="text-xs font-medium text-slate-500">{t.metricPending}</p>
              <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-slate-700 font-mono tabular-nums">
                {stats.pending}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <p className="text-xs font-medium text-slate-500">{t.metricRate}</p>
              <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-teal-700 font-mono tabular-nums">
                {attendancePct}%
              </p>
            </div>
          </section>

          {/* Active Tab Body */}
          {activeTab === 'registrations' && (
            <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
                <div className="flex flex-col sm:flex-row gap-3 flex-1">
                  <div className="relative flex-1 max-w-md">
                    <Search
                      className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t.searchPlaceholder}
                      className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 transition-colors"
                    />
                  </div>

                  {/* Unit Filter Dropdown (All Units + individual Units with counts) */}
                  <div className="relative sm:w-56 shrink-0">
                    <MapPin
                      className="w-4 h-4 text-teal-700 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <select
                      aria-label="Filter by Unit"
                      value={unitFilter}
                      onChange={(e) => setUnitFilter(e.target.value)}
                      className="w-full min-h-[44px] pl-9 pr-9 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm font-medium text-slate-800 appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 transition-colors"
                    >
                      <option value="all">All Units ({registrations.length})</option>
                      {availableUnits.map((unit) => {
                        const count = unitCounts.get(unit.toLowerCase()) ?? 0;
                        return (
                          <option key={unit} value={unit}>
                            {unit} ({count})
                          </option>
                        );
                      })}
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-full lg:w-auto shrink-0">
                  {(['all', 'attended', 'pending'] as StatusFilter[]).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setStatusFilter(f)}
                      className={`flex-1 lg:flex-none min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                        statusFilter === f
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {f === 'all'
                        ? t.filterAll
                        : f === 'attended'
                        ? t.filterAttended
                        : t.filterPending}
                    </button>
                  ))}
                </div>
              </div>

              {unitFilter !== 'all' && (
                <div className="px-4 sm:px-5 py-2.5 bg-teal-50/70 border-b border-teal-100 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                  <div className="flex items-center gap-2 text-teal-900 font-medium">
                    <MapPin className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                    <span>
                      Unit: <strong>{unitFilter}</strong> — {activeUnitStats.total} registered,{' '}
                      {activeUnitStats.attended} attended
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setUnitFilter('all')}
                    className="text-xs font-semibold text-teal-800 hover:text-teal-950 underline underline-offset-2 cursor-pointer"
                  >
                    Show All Units
                  </button>
                </div>
              )}

              {dataError && (
                <div className="m-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{dataError}</span>
                </div>
              )}

              {loadingData && registrations.length === 0 ? (
                <div className="p-6 space-y-3">
                  {[1, 2, 3, 4].map((n) => (
                    <div key={n} className="h-12 bg-slate-100 rounded-xl animate-pulse" />
                  ))}
                </div>
              ) : registrations.length === 0 ? (
                <div className="p-10 sm:p-14 text-center space-y-3">
                  <p className="text-base font-semibold text-slate-900">
                    {t.noRegistrationsTitle}
                  </p>
                  <p className="text-sm text-slate-500 max-w-sm mx-auto">
                    {t.noRegistrationsDesc}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('poster')}
                    className="mt-2 inline-flex min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <QrCode className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t.tabPosterQr}</span>
                  </button>
                </div>
              ) : filteredRegistrations.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  {t.noSearchResults}
                </div>
              ) : (
                <>
                  {/* Desktop Data Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                          <th className="py-3 px-4">{t.colTicket}</th>
                          <th className="py-3 px-4">{t.colStudent}</th>
                          <th className="py-3 px-4">{t.colClassSchool}</th>
                          <th className="py-3 px-4">{t.colPlace}</th>
                          <th className="py-3 px-4">{t.colStatus}</th>
                          <th className="py-3 px-4 text-right">{t.colActions}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {filteredRegistrations.map((r) => (
                          <tr
                            key={r.id}
                            className="hover:bg-slate-50/80 transition-colors"
                          >
                            <td className="py-3.5 px-4 font-mono text-xs font-semibold text-teal-800 tabular-nums whitespace-nowrap">
                              {r.ticketNumber}
                            </td>
                            <td className="py-3.5 px-4">
                              <p className="font-semibold text-slate-900">{r.name}</p>
                              <p className="text-xs text-slate-500 font-mono tabular-nums">
                                {r.phone}
                              </p>
                            </td>
                            <td className="py-3.5 px-4">
                              <p className="text-slate-900 tabular-nums">{r.studentClass}</p>
                              <p className="text-xs text-slate-500">{r.institution}</p>
                            </td>
                            <td className="py-3.5 px-4 text-slate-700">{r.place}</td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              {r.checkedIn ? (
                                <div className="flex items-center gap-1.5 text-emerald-700 font-medium text-xs">
                                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                                  <div>
                                    <span>{t.statusAttended}</span>
                                    {r.checkedInAt && (
                                      <p className="text-[11px] text-slate-500 font-mono tabular-nums font-normal">
                                        {new Date(r.checkedInAt).toLocaleTimeString([], {
                                          hour: '2-digit',
                                          minute: '2-digit',
                                        })}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 text-slate-500 text-xs font-medium">
                                  <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  {t.statusPending}
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                {!r.checkedIn && (
                                  <button
                                    type="button"
                                    disabled={checkingInId === r.id}
                                    onClick={() => void handleQuickCheckIn(r)}
                                    className="px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                                  >
                                    {t.manualCheckInAction}
                                  </button>
                                )}
                                {isFullAdmin &&
                                  (pendingDeleteId === r.id ? (
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => void handleDeleteRecord(r.id)}
                                        className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
                                      >
                                        {t.deleteAction}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setPendingDeleteId(null)}
                                        className="px-2 py-1.5 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                                      >
                                        ✕
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      aria-label={t.deleteAction}
                                      onClick={() => setPendingDeleteId(r.id)}
                                      className="p-2 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                                    >
                                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                                    </button>
                                  ))}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Card List */}
                  <div className="md:hidden divide-y divide-slate-100">
                    {filteredRegistrations.map((r) => (
                      <div key={r.id} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 text-base truncate">
                              {r.name}
                            </p>
                            <p className="text-xs text-slate-500 font-mono tabular-nums">
                              {r.ticketNumber} · {r.phone}
                            </p>
                          </div>
                          {r.checkedIn ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 shrink-0">
                              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                              {t.statusAttended}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 shrink-0">
                              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                              {t.statusPending}
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-slate-600">
                          {r.studentClass} · {r.institution} · {r.place}
                        </p>

                        <div className="flex items-center justify-between pt-1">
                          {r.checkedIn && r.checkedInAt ? (
                            <span className="text-xs text-slate-500 font-mono tabular-nums">
                              {t.resultCheckedInAt}:{' '}
                              {new Date(r.checkedInAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={checkingInId === r.id}
                              onClick={() => void handleQuickCheckIn(r)}
                              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-teal-50 text-teal-800 text-xs font-semibold cursor-pointer"
                            >
                              {t.manualCheckInAction}
                            </button>
                          )}

                          {isFullAdmin &&
                            (pendingDeleteId === r.id ? (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteRecord(r.id)}
                                  className="min-h-[36px] px-3 py-1 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
                                >
                                  {t.deleteAction}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteId(null)}
                                  className="min-h-[36px] px-2 text-xs text-slate-500 cursor-pointer"
                                >
                                  ✕
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                aria-label={t.deleteAction}
                                onClick={() => setPendingDeleteId(r.id)}
                                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-700 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </section>
          )}

          {activeTab === 'checkin' && (
            <QrCheckInScanner staffEmail={session.email} lang={lang} />
          )}

          {activeTab === 'shared' && isFullAdmin && <SharedAccessPanel lang={lang} />}

          {activeTab === 'poster' && <PosterQrPanel program={program} lang={lang} />}

          {activeTab === 'settings' && isFullAdmin && (
            <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 max-w-2xl space-y-6">
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-slate-900">{t.settingsTitle}</h2>
                <p className="text-sm text-slate-600">{t.settingsSubtitle}</p>
              </div>

              {/* Registration Page Cover Photo Manager */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                      <span>{t.coverImageLabel}</span>
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{t.coverImageHint}</p>
                  </div>
                  <span className="text-xs font-medium text-slate-600 shrink-0">
                    {program.coverImageUrl ? t.coverUsingCustom : t.coverUsingDefault}
                  </span>
                </div>

                <div className="relative rounded-xl overflow-hidden bg-slate-900 border border-slate-200 h-44 sm:h-52">
                  <img
                    src={program.coverImageUrl || heroBannerImg}
                    alt={programName}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 text-white">
                    <p className="text-xs text-teal-300 font-medium">{t.programDetails}</p>
                    <p className="text-base font-bold truncate">{programName}</p>
                  </div>
                </div>

                {coverMessage && (
                  <div
                    role="status"
                    className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{coverMessage}</span>
                  </div>
                )}

                {coverError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm flex items-center gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{coverError}</span>
                  </div>
                )}

                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleCoverFileChange(e)}
                  className="hidden"
                />

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={uploadingCover}
                    onClick={() => coverInputRef.current?.click()}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      {uploadingCover
                        ? t.uploadingCover
                        : program.coverImageUrl
                        ? t.changeCoverBtn
                        : t.uploadCoverBtn}
                    </span>
                  </button>

                  {program.coverImageUrl && (
                    <button
                      type="button"
                      disabled={uploadingCover}
                      onClick={() => void handleResetCover()}
                      className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-medium text-sm flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                    >
                      <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{t.resetCoverBtn}</span>
                    </button>
                  )}
                </div>
              </div>

              {settingsSaved && (
                <div
                  role="status"
                  className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.settingsSavedMsg}</span>
                </div>
              )}

              <form onSubmit={handleSaveSettings} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-800 mb-1.5">
                    Program Name
                  </label>
                  <input
                    type="text"
                    required
                    value={settingsForm.name}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({ ...prev, name: e.target.value }))
                    }
                    className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/25 focus:border-teal-700"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-800 mb-1.5">
                    {t.dateLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={settingsForm.date}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({ ...prev, date: e.target.value }))
                    }
                    className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/25 focus:border-teal-700"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-800 mb-1.5">
                    {t.venueLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={settingsForm.venue}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({ ...prev, venue: e.target.value }))
                    }
                    className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/25 focus:border-teal-700"
                  />
                </div>

                <div className="pt-1">
                  <label className="flex items-center gap-3 min-h-[46px] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={settingsForm.registrationOpen}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({
                          ...prev,
                          registrationOpen: e.target.checked,
                        }))
                      }
                      className="w-5 h-5 rounded accent-teal-700"
                    />
                    <span className="text-sm font-medium text-slate-800">
                      {t.registrationOpenLabel}
                    </span>
                  </label>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="min-h-[48px] px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    {savingSettings ? t.savingSettings : t.saveSettingsBtn}
                  </button>
                </div>
              </form>
            </section>
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        aria-label="Admin navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div
          className={`grid h-16 ${
            navItems.length === 5 ? 'grid-cols-5' : 'grid-cols-3'
          }`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 px-1 transition-colors cursor-pointer ${
                  active ? 'text-teal-700' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span className="text-[10px] font-medium tracking-tight leading-none truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
