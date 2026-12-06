import React, { useEffect, useState } from 'react';
import type { AdminSession, Language, ProgramConfig } from './types';
import { translations } from './i18n';
import StudentRegistrationPage from './components/StudentRegistrationPage';
import AdminDashboard from './components/AdminDashboard';

type AppRoute = 'student' | 'admin';

const FALLBACK_PROGRAM: ProgramConfig = {
  name: "Muta'allim Sammelanam",
  nameMl: 'മുതഅല്ലിം സമ്മേളനം',
  date: 'Friday, 11 December 2026, 09:30 AM – 06:00 PM',
  dateMl: '2026 ഡിസംബർ 11, വെള്ളി, രാവിലെ 9:30 മുതൽ വൈകുന്നേരം 6:00 വരെ',
  venue: 'Nasirul Ulum Madrasa, Venniyur',
  venueMl: 'നാസിറുൽ ഉലൂം മദ്രസ, വെന്നിയൂർ',
  defaultLanguage: 'en',
  registrationOpen: true,
};

function getRouteFromPath(pathname: string): AppRoute {
  return pathname.startsWith('/admin') ? 'admin' : 'student';
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    getRouteFromPath(window.location.pathname)
  );
  const [program, setProgram] = useState<ProgramConfig>(FALLBACK_PROGRAM);
  const [lang, setLang] = useState<Language>('en');
  const [adminSession, setAdminSession] = useState<AdminSession | null>(null);

  useEffect(() => {
    const onPopState = () => {
      setRoute(getRouteFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    fetch('/api/program')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { program?: ProgramConfig } | null) => {
        if (data?.program) {
          setProgram(data.program);
          setLang(data.program.defaultLanguage);
        }
      })
      .catch(() => {
        // Keep fallback program details if initial fetch fails
      });
  }, []);

  function navigateTo(next: AppRoute) {
    const targetPath = next === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const t = translations[lang];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigateTo('student')}
            className="text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.brandName}
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-6 text-sm font-medium"
          >
            <button
              type="button"
              onClick={() => navigateTo('student')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                route === 'student'
                  ? 'text-teal-800 border-teal-700'
                  : 'text-slate-600 border-transparent hover:text-slate-900'
              }`}
            >
              {t.studentPortal}
            </button>
            <button
              type="button"
              onClick={() => navigateTo('admin')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                route === 'admin'
                  ? 'text-teal-800 border-teal-700'
                  : 'text-slate-600 border-transparent hover:text-slate-900'
              }`}
            >
              {t.adminPanel}
            </button>
          </nav>

          {/* Zone 3: Single Language Switch Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'en' ? 'ml' : 'en'))}
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'en' ? 'മലയാളം' : 'English'}
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1">
        {route === 'student' ? (
          <StudentRegistrationPage program={program} lang={lang} />
        ) : (
          <AdminDashboard
            program={program}
            lang={lang}
            session={adminSession}
            onSetSession={setAdminSession}
            onProgramUpdated={setProgram}
            onNavigateStudent={() => navigateTo('student')}
          />
        )}
      </div>
    </div>
  );
}
