import React, { Suspense, lazy, useEffect, useState } from 'react';
import type { AdminSession, Language, ProgramConfig } from './types';
import { translations } from './i18n';
import StudentRegistrationPage from './components/StudentRegistrationPage';
import PWAInstallButton from './components/PWAInstallButton';
import OfflineIndicator from './components/OfflineIndicator';
import {
  DEFAULT_PROGRAM_CONFIG,
  fetchProgramConfigAndCover,
} from './services/firestoreService';

const AdminDashboard = lazy(() => import('./components/AdminDashboard'));

type AppRoute = 'student' | 'admin';

function getRouteFromPath(pathname: string): AppRoute {
  return pathname.startsWith('/register') ? 'student' : 'admin';
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    getRouteFromPath(window.location.pathname)
  );
  const [program, setProgram] = useState<ProgramConfig>(DEFAULT_PROGRAM_CONFIG);
  const [adminSession, setAdminSession] = useState<AdminSession | null>(null);
  const lang: Language = 'en';

  useEffect(() => {
    const onPopState = () => {
      setRoute(getRouteFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    let active = true;
    void fetchProgramConfigAndCover().then((loaded) => {
      if (active) {
        setProgram(loaded);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  function navigateTo(next: AppRoute) {
    const targetPath = next === 'student' ? '/register' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const t = translations[lang];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Clean Top Bar (Admin Panel is home /; Admin link stays hidden on /register) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigateTo(route === 'student' ? 'student' : 'admin')}
            className="text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.brandName}
          </button>

          {/* Zone 2: Navigation links only shown inside Admin Panel */}
          {route === 'admin' && (
            <nav
              aria-label="Primary navigation"
              className="flex items-center gap-6 text-sm font-medium"
            >
              <button
                type="button"
                onClick={() => navigateTo('admin')}
                className="py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 text-teal-800 border-teal-700"
              >
                {t.adminPanel}
              </button>
              <button
                type="button"
                onClick={() => navigateTo('student')}
                className="py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 text-slate-600 border-transparent hover:text-slate-900"
              >
                {t.studentPortal}
              </button>
            </nav>
          )}

          {/* Zone 3: Install App button (when eligible) */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton lang={lang} />
          </div>
        </div>
      </header>

      <div className="flex-1">
        {route === 'student' ? (
          <StudentRegistrationPage program={program} lang={lang} />
        ) : (
          <Suspense
            fallback={
              <div className="max-w-md mx-auto px-4 py-16">
                <div className="h-56 bg-white border border-slate-200 rounded-2xl animate-pulse" />
              </div>
            }
          >
            <AdminDashboard
              program={program}
              lang={lang}
              session={adminSession}
              onSetSession={setAdminSession}
              onProgramUpdated={setProgram}
              onNavigateStudent={() => navigateTo('student')}
            />
          </Suspense>
        )}
      </div>

      <OfflineIndicator lang={lang} />
    </div>
  );
}
