import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Mail,
  Shield,
  Trash2,
  UserPlus,
} from 'lucide-react';
import type { Language, SharedEmailAccount, SharedRole } from '../types';
import { translations } from '../i18n';
import {
  addSharedAccessEmailToFirestore,
  listSharedAccessEmailsFromFirestore,
  removeSharedAccessEmailFromFirestore,
  updateSharedAccessRoleInFirestore,
} from '../services/firestoreService';

interface SharedAccessPanelProps {
  lang: Language;
}

export default function SharedAccessPanel({ lang }: SharedAccessPanelProps) {
  const t = translations[lang];

  const [accounts, setAccounts] = useState<SharedEmailAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [label, setLabel] = useState('');
  const [role, setRole] = useState<SharedRole>('scanner');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const adminUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/` : '/';

  const fetchSharedEmails = useCallback(async () => {
    setLoading(true);
    try {
      const list = await listSharedAccessEmailsFromFirestore();
      setAccounts(list);
    } catch {
      setErrorMsg(t.genericError);
    } finally {
      setLoading(false);
    }
  }, [t.genericError]);

  useEffect(() => {
    void fetchSharedEmails();
  }, [fetchSharedEmails]);

  async function handleAddEmail(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setErrorMsg(t.invalidEmailError);
      return;
    }

    setSubmitting(true);
    try {
      const outcome = await addSharedAccessEmailToFirestore({
        email: normalizedEmail,
        role,
        label: label.trim(),
      });

      if (!outcome.ok) {
        if (outcome.code === 'DUPLICATE') {
          setErrorMsg(t.duplicateEmailError);
        } else {
          setErrorMsg(outcome.reason || t.genericError);
        }
        return;
      }

      setEmail('');
      setLabel('');
      setSuccessMsg(t.accessAddedMsg);
      window.setTimeout(() => setSuccessMsg(null), 4000);
      await fetchSharedEmails();
    } catch {
      setErrorMsg(t.genericError);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleRole(account: SharedEmailAccount) {
    if (account.role === 'owner') return;
    const nextRole: SharedRole = account.role === 'admin' ? 'scanner' : 'admin';
    setUpdatingId(account.id);
    setErrorMsg(null);
    try {
      await updateSharedAccessRoleInFirestore(account.id, nextRole);
      await fetchSharedEmails();
    } catch {
      setErrorMsg(t.genericError);
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleDeleteEmail(id: string) {
    setErrorMsg(null);
    try {
      await removeSharedAccessEmailFromFirestore(id);
      setPendingDeleteId(null);
      await fetchSharedEmails();
    } catch {
      setErrorMsg(t.genericError);
    }
  }

  async function handleCopyAdminLink() {
    try {
      await navigator.clipboard.writeText(adminUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  }

  const ownerAccounts = accounts.filter((a) => a.role === 'owner');
  const sharedAccounts = accounts.filter((a) => a.role !== 'owner');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Grant Access by Email Form */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div className="space-y-1.5">
          <h2 className="text-lg font-bold text-slate-900">{t.sharedAccessTitle}</h2>
          <p className="text-sm text-slate-600 leading-relaxed">{t.sharedAccessSubtitle}</p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleAddEmail} className="space-y-4">
          <div>
            <label
              htmlFor="shared-email"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              {t.addEmailLabel} <span className="text-red-600">*</span>
            </label>
            <div className="relative">
              <Mail
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="shared-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.addEmailPlaceholder}
                className="w-full min-h-[48px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/25 focus:border-teal-700"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="shared-label"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              {t.collaboratorNameLabel}
            </label>
            <input
              id="shared-label"
              type="text"
              maxLength={80}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={t.collaboratorNamePlaceholder}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/25 focus:border-teal-700"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-sm font-medium text-slate-800">
              {t.accessRoleLabel}
            </span>
            <div className="grid grid-cols-1 gap-2.5">
              <button
                type="button"
                onClick={() => setRole('scanner')}
                className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  role === 'scanner'
                    ? 'border-teal-700 bg-teal-50/70'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <p className="text-sm font-semibold text-slate-900">{t.roleScanner}</p>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  {t.roleScannerDesc}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setRole('admin')}
                className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  role === 'admin'
                    ? 'border-teal-700 bg-teal-50/70'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <p className="text-sm font-semibold text-slate-900">{t.roleFullAdmin}</p>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  {t.roleFullAdminDesc}
                </p>
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{submitting ? t.addingAccess : t.addAccessBtn}</span>
          </button>
        </form>

        {/* Shareable Admin Link */}
        <div className="pt-4 border-t border-slate-100 space-y-2">
          <p className="text-xs font-medium text-slate-600">{t.adminShareLinkLabel}</p>
          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              value={adminUrl}
              className="flex-1 min-h-[42px] px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 font-mono text-xs focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void handleCopyAdminLink()}
              className="min-h-[42px] px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-teal-300" aria-hidden="true" />
                  <span>{t.copiedBtn}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.copyLinkBtn}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Right: Authorized Emails List */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">{t.sharedUsersHeading}</h3>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {accounts.length}
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2].map((n) => (
                <div key={n} className="h-12 bg-slate-100 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : (
            <>
              {ownerAccounts.map((owner) => (
                <div
                  key={`owner-${owner.email}`}
                  className="px-6 py-4 flex items-center justify-between gap-4 bg-slate-50/60"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Shield className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {owner.email}
                      </p>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {t.ownerBadgeLabel} · {t.roleFullAdmin}
                    </p>
                  </div>
                </div>
              ))}

              {sharedAccounts.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  {t.noSharedUsers}
                </div>
              ) : (
                sharedAccounts.map((account) => (
                  <div
                    key={account.id}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {account.email}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {account.label ? `${account.label} · ` : ''}
                        {account.role === 'admin' ? t.roleFullAdmin : t.roleScanner}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={updatingId === account.id}
                        onClick={() => void handleToggleRole(account)}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        {account.role === 'admin' ? t.roleScanner : t.roleFullAdmin}
                      </button>

                      {pendingDeleteId === account.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleDeleteEmail(account.id)}
                            className="min-h-[36px] px-3 py-1 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            {t.revokeAccessBtn}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(null)}
                            className="min-h-[36px] px-2 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          aria-label={t.revokeAccessBtn}
                          onClick={() => setPendingDeleteId(account.id)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
