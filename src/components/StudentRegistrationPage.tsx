import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Download,
  Lock,
  MapPin,
  RotateCcw,
} from 'lucide-react';
import type { Language, ProgramConfig, TicketRecord } from '../types';
import { translations } from '../i18n';
import { downloadTicketPng } from '../utils/canvasExport';
import { registerStudentInFirestore } from '../services/firestoreService';
import heroBannerImg from '../assets/images/event_hero_banner_1796466037342.jpg';

const HERO_IMAGE_PATH = heroBannerImg;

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

interface StudentRegistrationPageProps {
  program: ProgramConfig;
  lang: Language;
}

export default function StudentRegistrationPage({
  program,
  lang,
}: StudentRegistrationPageProps) {
  const t = translations[lang];

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [studentClass, setStudentClass] = useState('');
  const [institution, setInstitution] = useState('');
  const [place, setPlace] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [ticket, setTicket] = useState<TicketRecord | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [downloading, setDownloading] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const programName = lang === 'ml' ? program.nameMl || program.name : program.name;
  const programDate = lang === 'ml' ? program.dateMl || program.date : program.date;
  const programVenue = lang === 'ml' ? program.venueMl || program.venue : program.venue;
  const coverSrc = program.coverImageUrl || HERO_IMAGE_PATH;

  useEffect(() => {
    setHeroImgFailed(false);
  }, [coverSrc]);

  useEffect(() => {
    let active = true;
    if (!ticket) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(ticket.qrToken, {
      width: 360,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [ticket]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedName = name.trim();
    const digits = phone.replace(/\D/g, '');
    const trimmedClass = studentClass.trim();
    const trimmedInstitution = institution.trim();
    const trimmedPlace = place.trim();

    if (!trimmedName || !trimmedClass || !trimmedInstitution || !trimmedPlace) {
      setErrorMsg(t.validationRequired);
      return;
    }

    if (digits.length < 10 || digits.length > 13) {
      setErrorMsg(t.validationPhone);
      return;
    }

    setSubmitting(true);
    try {
      const outcome = await registerStudentInFirestore({
        name: trimmedName,
        phone: phone.trim(),
        studentClass: trimmedClass,
        institution: trimmedInstitution,
        place: trimmedPlace,
      });

      if (!outcome.ok) {
        if (outcome.code === 'DUPLICATE') {
          setErrorMsg(t.duplicateError);
        } else if (outcome.code === 'CLOSED') {
          setErrorMsg(t.registrationClosedDesc);
        } else if (outcome.code === 'VALIDATION') {
          setErrorMsg(t.validationRequired);
        } else {
          setErrorMsg(outcome.message || t.genericError);
        }
        return;
      }

      setTicket(outcome.ticket);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setErrorMsg(t.genericError);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDownloadTicket() {
    if (!ticket) return;
    setDownloading(true);
    try {
      await downloadTicketPng(ticket, program, lang);
    } catch {
      setErrorMsg(t.genericError);
    } finally {
      setDownloading(false);
    }
  }

  function handleRegisterAnother() {
    setTicket(null);
    setName('');
    setPhone('');
    setStudentClass('');
    setInstitution('');
    setPlace('');
    setErrorMsg(null);
  }

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        {/* Left Column: Editorial Program Showcase */}
        <section className="lg:col-span-5 flex flex-col">
          <div className="relative rounded-2xl overflow-hidden bg-slate-900 border border-slate-200 flex-1 flex flex-col justify-end min-h-[260px] sm:min-h-[320px] lg:min-h-[560px]">
            {!heroImgFailed ? (
              <img
                src={coverSrc}
                alt={programName}
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900" />
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/45 to-slate-950/10" />

            <div className="relative z-10 p-6 sm:p-8 space-y-5 text-white">
              <div className="space-y-2">
                <p className="text-xs font-semibold tracking-wide text-teal-300">
                  Venniyur Mahallu Sammelanam · December 25, 26, 27
                </p>
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-balance leading-tight">
                  {programName}
                </h1>
              </div>

              <div className="space-y-3 pt-2 border-t border-white/15 text-sm sm:text-base">
                <div className="flex items-start gap-3">
                  <Calendar className="w-4 h-4 text-teal-300 shrink-0 mt-1" aria-hidden="true" />
                  <div>
                    <p className="text-xs text-slate-300">{t.dateLabel}</p>
                    <p className="font-medium text-white tabular-nums">{programDate}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-teal-300 shrink-0 mt-1" aria-hidden="true" />
                  <div>
                    <p className="text-xs text-slate-300">{t.venueLabel}</p>
                    <p className="font-medium text-white">{programVenue}</p>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-white/15 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-teal-300 tracking-wide">
                    Media · Project Council
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <Lock className="w-3.5 h-3.5 text-teal-300 shrink-0" aria-hidden="true" />
                  <span>{t.privacyNote}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Right Column: Registration Form OR Confirmed QR Entry Ticket */}
        <section className="lg:col-span-7 flex flex-col">
          {ticket ? (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex-1 flex flex-col">
              {/* Confirmation Banner */}
              <div className="px-6 sm:px-8 pt-6 sm:pt-8 pb-5 border-b border-slate-100 flex items-start gap-3.5">
                <CheckCircle2
                  className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                    {t.ticketConfirmedTitle}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {t.ticketConfirmedSubtitle}
                  </p>
                </div>
              </div>

              {/* Ticket Pass Preview */}
              <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between gap-6">
                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50/60">
                  {/* Dark Ticket Stub Header */}
                  <div className="bg-slate-900 text-white px-5 py-4 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs text-teal-300 font-medium">{t.entryPassHeading}</p>
                      <p className="text-base font-bold truncate">{programName}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs text-slate-400">{t.ticketNumberLabel}</p>
                      <p className="font-mono text-lg font-bold text-teal-300 tabular-nums">
                        {ticket.ticketNumber}
                      </p>
                    </div>
                  </div>

                  {/* QR & Student Metadata Split */}
                  <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-12 gap-6 items-center bg-white">
                    <div className="sm:col-span-5 flex flex-col items-center justify-center">
                      <div className="p-3 bg-white border border-slate-200 rounded-xl">
                        {qrDataUrl ? (
                          <img
                            src={qrDataUrl}
                            alt={`QR code for ${ticket.ticketNumber}`}
                            className="w-44 h-44 sm:w-40 sm:h-40 object-contain"
                          />
                        ) : (
                          <div className="w-44 h-44 sm:w-40 sm:h-40 bg-slate-100 animate-pulse rounded-lg" />
                        )}
                      </div>
                      <p className="mt-2 font-mono text-xs font-semibold text-slate-700 tabular-nums">
                        {ticket.ticketNumber}
                      </p>
                    </div>

                    <dl className="sm:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3.5 text-sm">
                      <div className="sm:col-span-2">
                        <dt className="text-xs text-slate-500">{t.fieldName}</dt>
                        <dd className="font-semibold text-slate-900 text-base mt-0.5">
                          {ticket.name}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">{t.fieldPhone}</dt>
                        <dd className="font-medium text-slate-900 font-mono tabular-nums mt-0.5">
                          {ticket.phone}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">{t.fieldClass}</dt>
                        <dd className="font-medium text-slate-900 mt-0.5">
                          {ticket.studentClass}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">{t.fieldInstitution}</dt>
                        <dd className="font-medium text-slate-900 mt-0.5">
                          {ticket.institution}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">{t.fieldPlace}</dt>
                        <dd className="font-medium text-slate-900 mt-0.5">{ticket.place}</dd>
                      </div>
                    </dl>
                  </div>

                  {/* Ticket Footnote */}
                  <div className="px-5 py-3 bg-slate-50 border-t border-dashed border-slate-200 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                    <span>{t.scanAtGateNote}</span>
                    <span className="text-slate-500">{t.keepTicketSafeNote}</span>
                  </div>
                </div>

                {/* Primary Actions */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={handleDownloadTicket}
                    disabled={downloading}
                    className="flex-1 min-h-[48px] px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{downloading ? t.downloadingTicket : t.downloadTicketBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRegisterAnother}
                    className="min-h-[48px] px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t.registerAnotherBtn}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : !program.registrationOpen ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 flex-1 flex flex-col items-center justify-center text-center gap-3">
              <AlertCircle className="w-10 h-10 text-amber-600" aria-hidden="true" />
              <h2 className="text-xl font-bold text-slate-900">{t.registrationClosedTitle}</h2>
              <p className="text-sm text-slate-600 max-w-md">{t.registrationClosedDesc}</p>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex-1 flex flex-col justify-between">
              <div>
                <div className="space-y-1.5 pb-6 border-b border-slate-100">
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                    {t.registerTitle}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">{t.registerSubtitle}</p>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="mt-5 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5"
                  >
                    <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
                  <div>
                    <label
                      htmlFor="reg-name"
                      className="block text-sm font-medium text-slate-800 mb-1.5"
                    >
                      {t.fieldName} <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      required
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t.fieldNamePlaceholder}
                      className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 text-base focus:outline-none focus:ring-2 focus:ring-teal-700/25 focus:border-teal-700 transition-colors"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="reg-phone"
                        className="block text-sm font-medium text-slate-800 mb-1.5"
                      >
                        {t.fieldPhone} <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="reg-phone"
                        type="tel"
                        inputMode="numeric"
                        required
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder={t.fieldPhonePlaceholder}
                        className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 text-base font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-700/25 focus:border-teal-700 transition-colors"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="reg-class"
                        className="block text-sm font-medium text-slate-800 mb-1.5"
                      >
                        {t.fieldClass} <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="reg-class"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={120}
                        required
                        value={studentClass}
                        onChange={(e) => setStudentClass(e.target.value)}
                        placeholder={t.fieldClassPlaceholder}
                        className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 text-base font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-700/25 focus:border-teal-700 transition-colors"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="reg-institution"
                        className="block text-sm font-medium text-slate-800 mb-1.5"
                      >
                        {t.fieldInstitution} <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="reg-institution"
                        type="text"
                        required
                        value={institution}
                        onChange={(e) => setInstitution(e.target.value)}
                        placeholder={t.fieldInstitutionPlaceholder}
                        className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 text-base focus:outline-none focus:ring-2 focus:ring-teal-700/25 focus:border-teal-700 transition-colors"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="reg-place"
                        className="block text-sm font-medium text-slate-800 mb-1.5"
                      >
                        {t.fieldPlace} <span className="text-red-600">*</span>
                      </label>
                      <div className="relative">
                        <select
                          id="reg-place"
                          required
                          value={place}
                          onChange={(e) => setPlace(e.target.value)}
                          className={`w-full min-h-[48px] pl-4 pr-10 py-2.5 rounded-xl border border-slate-300 bg-white text-base appearance-none focus:outline-none focus:ring-2 focus:ring-teal-700/25 focus:border-teal-700 transition-colors cursor-pointer ${
                            place ? 'text-slate-900' : 'text-slate-400'
                          }`}
                        >
                          <option value="" disabled>
                            {t.fieldPlacePlaceholder}
                          </option>
                          {UNIT_OPTIONS.map((unit) => (
                            <option key={unit} value={unit} className="text-slate-900">
                              {unit}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="w-4 h-4 text-slate-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full min-h-[52px] px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 active:scale-[0.99] text-white font-semibold text-base transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap"
                    >
                      {submitting ? t.submitting : t.submitRegistration}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
