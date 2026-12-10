import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, QrCode } from 'lucide-react';
import type { Language, ProgramConfig } from '../types';
import { translations } from '../i18n';
import { downloadPosterQrCardPng, downloadQrOnlyPng } from '../utils/canvasExport';

interface PosterQrPanelProps {
  program: ProgramConfig;
  lang: Language;
}

export default function PosterQrPanel({ program, lang }: PosterQrPanelProps) {
  const t = translations[lang];
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [downloadingCard, setDownloadingCard] = useState(false);

  const registrationUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/register` : '/register';

  const programName = lang === 'ml' ? program.nameMl || program.name : program.name;
  const programDate = lang === 'ml' ? program.dateMl || program.date : program.date;
  const programVenue = lang === 'ml' ? program.venueMl || program.venue : program.venue;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(registrationUrl, {
      width: 520,
      margin: 2,
      errorCorrectionLevel: 'H',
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
  }, [registrationUrl]);

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(registrationUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard denied
    }
  }

  async function handleDownloadPosterCard() {
    setDownloadingCard(true);
    try {
      await downloadPosterQrCardPng(registrationUrl, program, lang);
    } finally {
      setDownloadingCard(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Poster Preview Card */}
      <div className="lg:col-span-5 bg-slate-900 text-white rounded-2xl p-6 sm:p-8 flex flex-col items-center text-center border border-slate-800">
        <p className="text-xs font-semibold text-teal-300">
          Venniyur Mahallu Sammelanam · December 25, 26, 27
        </p>
        <h3 className="mt-1.5 text-xl sm:text-2xl font-bold tracking-tight text-balance">
          {programName}
        </h3>
        <p className="mt-1 text-xs sm:text-sm text-slate-300">
          {programDate} · {programVenue}
        </p>

        <div className="mt-6 p-4 bg-white rounded-2xl">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="Program registration QR code"
              className="w-56 h-56 sm:w-60 sm:h-60 object-contain"
            />
          ) : (
            <div className="w-56 h-56 sm:w-60 sm:h-60 bg-slate-100 animate-pulse rounded-xl" />
          )}
          <p className="mt-2.5 text-sm font-bold text-teal-800">{t.scanToRegisterLabel}</p>
        </div>

        <p className="mt-5 text-xs font-semibold tracking-wide text-slate-400">
          Media · Project Council
        </p>
      </div>

      {/* Controls & Download Options */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold text-slate-900">{t.posterQrTitle}</h2>
          <p className="text-sm text-slate-600 leading-relaxed">{t.posterQrSubtitle}</p>
        </div>

        {/* Shareable Student Link */}
        <div className="space-y-2">
          <label className="block text-sm font-medium text-slate-800">
            {t.studentLinkLabel}
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              readOnly
              value={registrationUrl}
              className="flex-1 min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 font-mono text-xs sm:text-sm focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="min-h-[46px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 shrink-0 text-teal-300" aria-hidden="true" />
                  <span>{t.copiedBtn}</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.copyLinkBtn}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Download Actions */}
        <div className="pt-2 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => void handleDownloadPosterCard()}
            disabled={downloadingCard}
            className="flex-1 min-h-[48px] px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.downloadPosterCardBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => void downloadQrOnlyPng(registrationUrl)}
            className="min-h-[48px] px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <QrCode className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.downloadQrOnlyBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
