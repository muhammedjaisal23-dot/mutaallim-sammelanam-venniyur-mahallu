import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  Image as ImageIcon,
  KeyRound,
  Lock,
  LogOut,
  QrCode,
  RefreshCw,
  RotateCcw,
  ScanLine,
  Search,
  Settings,
  Trash2,
  Upload,
  User,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  AdminAuthStatus,
  AdminSession,
  AdminStats,
  Language,
  ProgramConfig,
  TicketRecord,
} from '../types';
import { translations } from '../i18n';
import QrCheckInScanner from './QrCheckInScanner';
import PosterQrPanel from './PosterQrPanel';
import SharedAccessPanel from './SharedAccessPanel';

type AdminTab = 'registrations' | 'checkin' | 'shared' | 'poster' | 'settings';
type StatusFilter = 'all' | 'attended' | 'pending';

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

  // Auth / First-run setup state
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Dashboard state
  const [activeTab, setActiveTab] = useState<AdminTab>('registrations');
  const [registrations, setRegistrations] = useState<TicketRecord[]>([]);
  const [stats, setStats] = useState<AdminStats>({ total: 0, attended: 0, pending: 0 });
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [checkingInId, setCheckingInId] = useState<string | null>(null);
  const [exportingCsv, setExportingCsv] = useState(false);

  // Settings & Cover image state
  const [settingsForm, setSettingsForm] = useState<ProgramConfig>(program);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [coverMessage, setCoverMessage] = useState<string | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const token = session?.token ?? null;
  const isFullAdmin = session?.role === 'owner' || session?.role === 'admin';

  useEffect(() => {
    setSettingsForm(program);
  }, [program]);

  useEffect(() => {
    if (session) return;
    fetch('/api/admin/auth-status')
      .then((res) => res.json())
      .then((data: AdminAuthStatus) => setAuthStatus(data))
      .catch(() => setAuthStatus({ needsSetup: false, envConfigured: false }));
  }, [session]);

  const handleAuthExpired = useCallback(() => {
    onSetSession(null);
    setAuthError(t.adminLoginSubtitle);
  }, [onSetSession, t.adminLoginSubtitle]);

  const fetchRegistrations = useCallback(async () => {
    if (!token) return;
    setLoadingData(true);
    setDataError(null);
    try {
      const res = await fetch('/api/admin/registrations', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        handleAuthExpired();
        return;
      }
      if (!res.ok) throw new Error('Failed to load registrations');
      const data = (await res.json()) as {
        registrations: TicketRecord[];
        stats: AdminStats;
      };
      setRegistrations(data.registrations);
      setStats(data.stats);
    } catch {
      setDataError(t.genericError);
    } finally {
      setLoadingData(false);
    }
  }, [token, handleAuthExpired, t.genericError]);

  useEffect(() => {
    if (token) {
      void fetchRegistrations();
    }
  }, [token, fetchRegistrations]);

  async function handleSetupSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);

    const trimmedUser = username.trim();
    if (!/^[a-zA-Z0-9._-]{3,40}$/.test(trimmedUser)) {
      setAuthError(t.usernameInvalid);
      return;
    }
    if (password.length < 6) {
      setAuthError(t.passwordTooShort);
      return;
    }
    if (password !== confirmPassword) {
      setAuthError(t.passwordMismatch);
      return;
    }

    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: trimmedUser, password }),
      });
      const data = (await res.json()) as {
        token?: string;
        username?: string;
        role?: AdminSession['role'];
        error?: string;
      };
      if (!res.ok || !data.token || !data.username || !data.role) {
        setAuthError(data.error || t.genericError);
        return;
      }
      setPassword('');
      setConfirmPassword('');
      onSetSession({ token: data.token, username: data.username, role: data.role });
    } catch {
      setAuthError(t.genericError);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    if (!username.trim() || !password) return;

    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = (await res.json()) as {
        token?: string;
        username?: string;
        role?: AdminSession['role'];
        error?: string;
      };
      if (!res.ok || !data.token || !data.username || !data.role) {
        setAuthError(data.error || t.genericError);
        return;
      }
      setPassword('');
      setActiveTab('registrations');
      onSetSession({ token: data.token, username: data.username, role: data.role });
    } catch {
      setAuthError(t.genericError);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleExportCsv() {
    if (!token) return;
    setExportingCsv(true);
    try {
      const res = await fetch('/api/admin/export.csv', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        handleAuthExpired();
        return;
      }
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `registrations-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      setDataError(t.genericError);
    } finally {
      setExportingCsv(false);
    }
  }

  async function handleQuickCheckIn(record: TicketRecord) {
    if (!token) return;
    setCheckingInId(record.id);
    try {
      const res = await fetch('/api/admin/checkin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ code: record.ticketNumber, manual: true }),
      });
      if (res.status === 401) {
        handleAuthExpired();
        return;
      }
      await fetchRegistrations();
    } finally {
      setCheckingInId(null);
    }
  }

  async function handleDeleteRecord(id: string) {
    if (!token) return;
    try {
      const res = await fetch(`/api/admin/registrations/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        handleAuthExpired();
        return;
      }
      setPendingDeleteId(null);
      await fetchRegistrations();
    } catch {
      setDataError(t.genericError);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setSavingSettings(true);
    setSettingsSaved(false);
    try {
      const res = await fetch('/api/admin/program', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(settingsForm),
      });
      if (res.status === 401) {
        handleAuthExpired();
        return;
      }
      const data = (await res.json()) as { program?: ProgramConfig };
      if (data.program) {
        onProgramUpdated(data.program);
        setSettingsSaved(true);
        window.setTimeout(() => setSettingsSaved(false), 3000);
      }
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleCoverFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !token) return;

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
      const imageBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          typeof reader.result === 'string'
            ? resolve(reader.result)
            : reject(new Error('Read failed'));
        reader.onerror = () => reject(new Error('Read failed'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/admin/program/cover', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ imageBase64 }),
      });

      if (res.status === 401) {
        handleAuthExpired();
        return;
      }

      const data = (await res.json()) as { program?: ProgramConfig; error?: string };
      if (!res.ok || !data.program) {
        setCoverError(data.error || t.genericError);
        return;
      }

      onProgramUpdated(data.program);
      setCoverMessage(t.coverUpdatedMsg);
      window.setTimeout(() => setCoverMessage(null), 3500);
    } catch {
      setCoverError(t.genericError);
    } finally {
      setUploadingCover(false);
    }
  }

  async function handleResetCover() {
    if (!token) return;
    setCoverError(null);
    setCoverMessage(null);
    setUploadingCover(true);
    try {
      const res = await fetch('/api/admin/program/cover', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        handleAuthExpired();
        return;
      }
      const data = (await res.json()) as { program?: ProgramConfig; error?: string };
      if (!res.ok || !data.program) {
        setCoverError(data.error || t.genericError);
        return;
      }
      onProgramUpdated(data.program);
      setCoverMessage(t.coverResetMsg);
      window.setTimeout(() => setCoverMessage(null), 3500);
    } catch {
      setCoverError(t.genericError);
    } finally {
      setUploadingCover(false);
    }
  }

  const filteredRegistrations = registrations.filter((r) => {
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

  const attendancePct =
    stats.total > 0 ? Math.round((stats.attended / stats.total) * 100) : 0;

  // --- Unauthenticated Username & Password Login / Setup Gate ---
  if (!session || !token) {
    const isSetup = authStatus?.needsSetup === true;

    return (
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
        <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-800 flex items-center justify-center">
              <Lock className="w-5 h-5" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {isSetup ? t.adminSetupTitle : t.adminLoginTitle}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {isSetup ? t.adminSetupSubtitle : t.adminLoginSubtitle}
            </p>
          </div>

          {authError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{authError}</span>
            </div>
          )}

          <form
            onSubmit={isSetup ? handleSetupSubmit : handleLoginSubmit}
            className="space-y-4"
          >
            <div>
              <label
                htmlFor="admin-username"
                className="block text-sm font-medium text-slate-800 mb-1.5"
              >
                {t.usernameLabel}
              </label>
              <div className="relative">
                <User
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="admin-username"
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={t.usernamePlaceholder}
                  className="w-full min-h-[48px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-base font-mono focus:outline-none focus:ring-2 focus:ring-teal-700/25 focus:border-teal-700"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-sm font-medium text-slate-800 mb-1.5"
              >
                {t.passwordLabel}
              </label>
              <div className="relative">
                <KeyRound
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="admin-password"
                  type="password"
                  required
                  autoComplete={isSetup ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.passwordPlaceholder}
                  className="w-full min-h-[48px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-base focus:outline-none focus:ring-2 focus:ring-teal-700/25 focus:border-teal-700"
                />
              </div>
            </div>

            {isSetup && (
              <div>
                <label
                  htmlFor="admin-password-confirm"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  {t.confirmPasswordLabel}
                </label>
                <div className="relative">
                  <KeyRound
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="admin-password-confirm"
                    type="password"
                    required
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={t.confirmPasswordPlaceholder}
                    className="w-full min-h-[48px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-base focus:outline-none focus:ring-2 focus:ring-teal-700/25 focus:border-teal-700"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {authLoading
                ? isSetup
                  ? t.settingUp
                  : t.signingIn
                : isSetup
                ? t.setupBtn
                : t.loginBtn}
            </button>
          </form>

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
  const programName = lang === 'ml' ? program.nameMl || program.name : program.name;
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
            <p className="px-3 text-xs text-slate-500 font-mono truncate">
              @{session.username}
            </p>
            <button
              type="button"
              onClick={() => onSetSession(null)}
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
                    onClick={() => void fetchRegistrations()}
                    disabled={loadingData}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs sm:text-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw
                      className={`w-4 h-4 shrink-0 ${loadingData ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span className="hidden sm:inline">{t.refreshBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleExportCsv()}
                    disabled={exportingCsv}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-xs sm:text-sm flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t.exportCsvBtn}</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => onSetSession(null)}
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
              <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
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

                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-full sm:w-auto">
                  {(['all', 'attended', 'pending'] as StatusFilter[]).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setStatusFilter(f)}
                      className={`flex-1 sm:flex-none min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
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
            <QrCheckInScanner
              token={token}
              lang={lang}
              onAuthExpired={handleAuthExpired}
              onCheckInSuccess={() => void fetchRegistrations()}
            />
          )}

          {activeTab === 'shared' && isFullAdmin && (
            <SharedAccessPanel
              token={token}
              lang={lang}
              onAuthExpired={handleAuthExpired}
            />
          )}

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
                    src={
                      program.coverImageUrl ||
                      '/src/assets/images/event_hero_banner_1796466037342.jpg'
                    }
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
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-800 mb-1.5">
                      {t.programNameEnLabel}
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
                      {t.programNameMlLabel}
                    </label>
                    <input
                      type="text"
                      required
                      value={settingsForm.nameMl}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({ ...prev, nameMl: e.target.value }))
                      }
                      className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/25 focus:border-teal-700"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-800 mb-1.5">
                      {t.programDateLabel}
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
                      {t.programDateMlLabel}
                    </label>
                    <input
                      type="text"
                      required
                      value={settingsForm.dateMl}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({ ...prev, dateMl: e.target.value }))
                      }
                      className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/25 focus:border-teal-700"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-800 mb-1.5">
                      {t.programVenueEnLabel}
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
                  <div>
                    <label className="block text-sm font-medium text-slate-800 mb-1.5">
                      {t.programVenueMlLabel}
                    </label>
                    <input
                      type="text"
                      required
                      value={settingsForm.venueMl}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({ ...prev, venueMl: e.target.value }))
                      }
                      className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/25 focus:border-teal-700"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div>
                    <label className="block text-sm font-medium text-slate-800 mb-1.5">
                      {t.defaultLangLabel}
                    </label>
                    <div className="flex gap-1 p-1 bg-slate-100 rounded-xl">
                      {(['en', 'ml'] as Language[]).map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() =>
                            setSettingsForm((prev) => ({ ...prev, defaultLanguage: code }))
                          }
                          className={`flex-1 min-h-[38px] text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                            settingsForm.defaultLanguage === code
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600'
                          }`}
                        >
                          {code === 'en' ? 'English' : 'മലയാളം'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-end">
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
