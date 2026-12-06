import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react';
import type { CheckInResult, Language } from '../types';
import { translations } from '../i18n';

interface QrCheckInScannerProps {
  token: string;
  lang: Language;
  onAuthExpired: () => void;
  onCheckInSuccess: () => void;
}

function playFeedbackTone(kind: 'success' | 'warning' | 'error') {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    if (kind === 'success') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(880, now + 0.09);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.start(now);
      osc.stop(now + 0.28);
    } else if (kind === 'warning') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.setValueAtTime(420, now + 0.12);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.3);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.start(now);
      osc.stop(now + 0.28);
    }
  } catch {
    // Ignore audio playback blocks
  }
}

export default function QrCheckInScanner({
  token,
  lang,
  onAuthExpired,
  onCheckInSuccess,
}: QrCheckInScannerProps) {
  const t = translations[lang];
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const busyRef = useRef(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState<CheckInResult | null>(null);
  const [manualCode, setManualCode] = useState('');

  const stopCamera = useCallback(async () => {
    const instance = scannerRef.current;
    if (!instance) {
      setCameraActive(false);
      return;
    }
    try {
      if (instance.isScanning) {
        await instance.stop();
      }
      instance.clear();
    } catch {
      // Ignore cleanup errors if stream already ended
    } finally {
      scannerRef.current = null;
      setCameraActive(false);
    }
  }, []);

  const verifyCode = useCallback(
    async (code: string, manual: boolean) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setVerifying(true);
      setCameraError(null);

      try {
        const res = await fetch('/api/admin/checkin', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ code: code.trim(), manual }),
        });

        if (res.status === 401) {
          await stopCamera();
          onAuthExpired();
          return;
        }

        const data = (await res.json()) as CheckInResult;
        setResult(data);

        if (data.status === 'checked_in') {
          playFeedbackTone('success');
          onCheckInSuccess();
        } else if (data.status === 'already_checked_in') {
          playFeedbackTone('warning');
        } else {
          playFeedbackTone('error');
        }
      } catch {
        setResult({ status: 'invalid', message: t.genericError });
        playFeedbackTone('error');
      } finally {
        setVerifying(false);
        busyRef.current = false;
      }
    },
    [token, onAuthExpired, onCheckInSuccess, stopCamera, t.genericError]
  );

  const startCamera = useCallback(async () => {
    setCameraError(null);
    setResult(null);

    await stopCamera();

    try {
      const qrScanner = new Html5Qrcode('qr-scanner-region');
      scannerRef.current = qrScanner;
      setCameraActive(true);

      await qrScanner.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 230, height: 230 },
          aspectRatio: 1,
        },
        async (decodedText) => {
          if (busyRef.current) return;
          // Pause camera immediately so volunteer can review result cleanly
          await stopCamera();
          await verifyCode(decodedText, false);
        },
        () => {
          // Ignore per-frame decode misses
        }
      );
    } catch (err) {
      setCameraActive(false);
      scannerRef.current = null;
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to access camera. Check browser permissions or use manual ticket entry.';
      setCameraError(msg);
    }
  }, [stopCamera, verifyCode]);

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, [stopCamera]);

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!manualCode.trim()) return;
    await stopCamera();
    await verifyCode(manualCode.trim(), true);
    setManualCode('');
  }

  function formatCheckInTime(iso: string | null): string {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleString(lang === 'ml' ? 'ml-IN' : 'en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    } catch {
      return iso;
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Camera Scanner & Manual Entry */}
      <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-slate-900">{t.scannerTitle}</h2>
          <p className="text-sm text-slate-600">{t.scannerSubtitle}</p>
        </div>

        {/* Camera Viewport */}
        <div className="relative rounded-xl overflow-hidden bg-slate-950 border border-slate-200 aspect-square max-h-[360px] w-full flex items-center justify-center">
          <div id="qr-scanner-region" className="w-full h-full" />

          {!cameraActive && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-slate-900 text-white gap-4">
              <div className="w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center">
                <Camera className="w-7 h-7 text-teal-300" aria-hidden="true" />
              </div>
              <p className="text-sm text-slate-300 max-w-xs leading-relaxed">
                {t.cameraPermissionHint}
              </p>
              <button
                type="button"
                onClick={() => void startCamera()}
                className="min-h-[46px] px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-semibold text-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.startCameraBtn}</span>
              </button>
            </div>
          )}
        </div>

        {cameraActive && (
          <button
            type="button"
            onClick={() => void stopCamera()}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <CameraOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.stopCameraBtn}</span>
          </button>
        )}

        {cameraError && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm flex items-start gap-2.5"
          >
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{cameraError}</span>
          </div>
        )}

        {/* Manual Ticket Verification Fallback */}
        <form onSubmit={handleManualSubmit} className="pt-4 border-t border-slate-100 space-y-2.5">
          <label htmlFor="manual-ticket" className="block text-sm font-medium text-slate-700">
            {t.manualEntryLabel}
          </label>
          <div className="flex gap-2">
            <input
              id="manual-ticket"
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder={t.manualEntryPlaceholder}
              className="flex-1 min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 font-mono text-sm uppercase placeholder:normal-case placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-teal-700/25 focus:border-teal-700"
            />
            <button
              type="submit"
              disabled={verifying || !manualCode.trim()}
              className="min-h-[46px] px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.verifyTicketBtn}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Right: Scan Verification Result Card */}
      <div className="lg:col-span-6">
        {verifying ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 flex flex-col items-center justify-center text-center min-h-[260px] gap-3">
            <RefreshCw className="w-7 h-7 text-teal-700 animate-spin" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-600">{t.signingIn}</p>
          </div>
        ) : result ? (
          <div
            role="status"
            className={`rounded-2xl border p-6 sm:p-7 space-y-5 ${
              result.status === 'checked_in'
                ? 'bg-emerald-50/70 border-emerald-300'
                : result.status === 'already_checked_in'
                ? 'bg-amber-50/80 border-amber-300'
                : 'bg-red-50/80 border-red-300'
            }`}
          >
            {/* Status Heading */}
            <div className="flex items-start gap-3.5">
              {result.status === 'checked_in' && (
                <CheckCircle2
                  className="w-8 h-8 text-emerald-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              )}
              {result.status === 'already_checked_in' && (
                <Clock className="w-8 h-8 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              {result.status === 'invalid' && (
                <XCircle className="w-8 h-8 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              )}

              <div className="space-y-1">
                <h3
                  className={`text-xl font-bold ${
                    result.status === 'checked_in'
                      ? 'text-emerald-950'
                      : result.status === 'already_checked_in'
                      ? 'text-amber-950'
                      : 'text-red-950'
                  }`}
                >
                  {result.status === 'checked_in'
                    ? t.resultCheckedIn
                    : result.status === 'already_checked_in'
                    ? t.resultAlreadyCheckedIn
                    : t.resultInvalidTicket}
                </h3>

                {result.status === 'checked_in' && (
                  <p className="text-sm text-emerald-800">{t.resultCheckedInDesc}</p>
                )}
                {result.status === 'already_checked_in' && result.registration?.checkedInAt && (
                  <p className="text-sm font-semibold text-amber-900 tabular-nums">
                    {t.resultCheckedInAt}: {formatCheckInTime(result.registration.checkedInAt)}
                  </p>
                )}
                {result.status === 'invalid' && (
                  <p className="text-sm text-red-800">{t.resultInvalidDesc}</p>
                )}
              </div>
            </div>

            {/* Student Details if Ticket Exists */}
            {result.registration && (
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <p className="text-xs text-slate-500">{t.fieldName}</p>
                    <p className="text-lg font-bold text-slate-900">{result.registration.name}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs text-slate-500">{t.ticketNumberLabel}</p>
                    <p className="font-mono text-base font-bold text-teal-800 tabular-nums">
                      {result.registration.ticketNumber}
                    </p>
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <dt className="text-xs text-slate-500">{t.fieldPhone}</dt>
                    <dd className="font-mono font-medium text-slate-900 tabular-nums mt-0.5">
                      {result.registration.phone}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">{t.fieldClass}</dt>
                    <dd className="font-medium text-slate-900 mt-0.5">
                      {result.registration.studentClass}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">{t.fieldInstitution}</dt>
                    <dd className="font-medium text-slate-900 mt-0.5">
                      {result.registration.institution}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">{t.fieldPlace}</dt>
                    <dd className="font-medium text-slate-900 mt-0.5">
                      {result.registration.place}
                    </dd>
                  </div>
                </dl>
              </div>
            )}

            <button
              type="button"
              onClick={() => void startCamera()}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.scanNextBtn}</span>
            </button>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 min-h-[260px] flex flex-col items-center justify-center text-center gap-2">
            <p className="text-base font-semibold text-slate-900">{t.scannerTitle}</p>
            <p className="text-sm text-slate-500 max-w-sm leading-relaxed">
              {t.scannerSubtitle}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
