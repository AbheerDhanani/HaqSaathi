import React, { useEffect, useState } from 'react';
import { X, Lock, Trash2, LogOut, Bell, Mail, Send } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext.jsx';
import { encryptProfilePayload } from '../utils/crypto.js';
import { apiFetch } from '../utils/api.js';

const EMAIL_REGEX = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[a-z]{2,}$/i;

export default function AccountModal({
  isOpen,
  onClose,
  userEmail,
  sessionToken,
  profile,
  bookmarks = [],
  matchedSchemeIds = [],
  remindersOptIn,
  onLoginSuccess,
  onToggleReminders,
  onLogout,
  onDeleteAllData,
  notice = '',
  onClearNotice,
}) {
  const { lang, t } = useI18n();
  const [emailInput, setEmailInput] = useState('');
  const [devToken, setDevToken] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [linkSentTo, setLinkSentTo] = useState('');

  useEffect(() => {
    if (isOpen && notice) {
      setStatusMsg(notice);
      onClearNotice?.();
    }
  }, [isOpen, notice, onClearNotice]);

  if (!isOpen) return null;

  const cleanEmail = emailInput.trim().toLowerCase();

  const handleRequestLink = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setEmailError(t('account.invalidEmail'));
      return;
    }
    setEmailError('');
    setBusy(true);
    try {
      const data = await apiFetch('/api/auth/request-link', { method: 'POST', json: { email: cleanEmail, lang } });
      if (data.devVerifyToken) {
        setDevToken(data.devVerifyToken);
        setStatusMsg(t('account.devNoEmail'));
      } else {
        setLinkSentTo(cleanEmail);
        setStatusMsg(t('account.linkSentTo').replace('{email}', cleanEmail));
      }
    } catch (err) {
      if (err.data?.field === 'email') setEmailError(err.message);
      else setErrorMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteVerify = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      const data = await apiFetch('/api/auth/verify-link', { method: 'POST', json: { token: devToken } });
      setDevToken('');
      setStatusMsg('');
      onLoginSuccess(data.sessionToken, data.user);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (enabled) => {
    setErrorMsg('');
    setStatusMsg('');
    setBusy(true);
    try {
      const data = await onToggleReminders(enabled);
      if (!enabled) setStatusMsg(t('account.remindersOff'));
      else if (data?.reminderEmail?.delivered) setStatusMsg(t('account.remindersOnEmailed').replace('{email}', userEmail));
      else if (data?.reminderEmail?.error) setErrorMsg(`${t('account.remindersOnEmailFailed')} ${data.reminderEmail.error}`);
      else if (data?.reminderEmail && !data.reminderEmail.configured) setErrorMsg(t('account.emailNotConfigured'));
      else setStatusMsg(t('account.remindersOn'));
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSendNow = async () => {
    setErrorMsg('');
    setStatusMsg('');
    setBusy(true);
    try {
      await apiFetch('/api/reminders/send-now', { method: 'POST', token: sessionToken, json: {} });
      setStatusMsg(t('account.testEmailSent').replace('{email}', userEmail));
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEncryptedProfile = async () => {
    if (!profile || !sessionToken) return;
    setBusy(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const envelope = await encryptProfilePayload(profile);
      await apiFetch('/api/auth/me', {
        method: 'PUT',
        token: sessionToken,
        json: { encryptedProfile: envelope, bookmarks, matchedSchemeIds, lang },
      });
      setStatusMsg(t('account.profileSaved'));
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteData = async () => {
    setBusy(true);
    setStatusMsg('');
    try {
      if (sessionToken) {
        await apiFetch('/api/auth/me', { method: 'DELETE', token: sessionToken }).catch(() => {});
      }
      onDeleteAllData();
      setStatusMsg(t('account.deleteConfirm'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border-2 border-[var(--border-strong)] border-t-[6px] border-t-[#0b4f43] bg-[var(--bg-surface)] p-6 shadow-2xl dark:border-t-[#28a389]">
        <div className="flex items-start justify-between gap-3 soft-divider border-b-2 pb-4">
          <div>
            <h2 id="account-modal-title" className="text-xl font-extrabold">
              {t('account.title')}
            </h2>
            <p className="mt-1 text-xs font-medium text-[var(--text-secondary)]">{t('account.subtitle')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('app.close')}
            className="flex min-h-[46px] min-w-[46px] shrink-0 items-center justify-center rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-page)] hover:border-[#0b4f43]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {!userEmail ? (
          <div className="mt-5 space-y-4">
            <form onSubmit={handleRequestLink} className="space-y-3">
              <label htmlFor="login-email" className="block text-sm font-bold">
                {t('account.emailLabel')}
              </label>
              <input
                id="login-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={emailInput}
                onChange={(e) => {
                  setEmailInput(e.target.value.replace(/\s/g, ''));
                  setEmailError('');
                }}
                placeholder="yourname@gmail.com"
                aria-invalid={Boolean(emailError)}
                aria-describedby={emailError ? 'login-email-error' : undefined}
                className={`min-h-[48px] w-full rounded-xl border-2 bg-[var(--bg-page)] px-4 text-base font-medium hover:border-[var(--border-strong)] focus:border-[#0b4f43] dark:focus:border-[#28a389] ${
                  emailError ? 'border-red-600' : 'border-[var(--border-subtle)]'
                }`}
              />
              {emailError && (
                <p id="login-email-error" role="alert" className="text-xs font-bold text-red-700 dark:text-red-300">
                  {emailError}
                </p>
              )}
              <p className="text-xs font-medium text-[var(--text-secondary)]">{t('account.emailHelp')}</p>
              <button
                type="submit"
                disabled={busy}
                className="crisp-btn-primary inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-extrabold"
              >
                <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{busy ? t('account.sending') : linkSentTo ? t('account.resendLink') : t('account.sendLink')}</span>
              </button>
            </form>

            {devToken && (
              <button
                type="button"
                onClick={handleCompleteVerify}
                disabled={busy}
                className="min-h-[48px] w-full rounded-xl border-2 border-[#0b4f43] bg-[var(--bg-tint-teal)] px-4 text-sm font-extrabold text-[#0b4f43] dark:text-[#6ee7b7]"
              >
                {t('account.verifyNow')}
              </button>
            )}
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 text-sm">
              {t('account.signedInAs')}: <strong>{userEmail}</strong>
            </div>

            {profile && (
              <button
                type="button"
                onClick={handleSaveEncryptedProfile}
                disabled={busy}
                className="crisp-btn-primary inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-extrabold"
              >
                <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t('account.saveEncryptedProfile')}</span>
              </button>
            )}

            <div className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
              <div className="flex items-center gap-2 text-sm font-extrabold">
                <Bell className="h-4 w-4 text-[#c25710] dark:text-[#fbbf24]" aria-hidden="true" />
                <span>{t('account.remindersTitle')}</span>
              </div>
              <p className="mt-1 text-xs font-medium text-[var(--text-secondary)]">{t('account.remindersDesc')}</p>
              <label className="mt-3 flex min-h-[46px] cursor-pointer items-center gap-3 text-sm font-bold">
                <input
                  type="checkbox"
                  checked={Boolean(remindersOptIn)}
                  disabled={busy}
                  onChange={(e) => handleToggle(e.target.checked)}
                  className="h-5 w-5 shrink-0 accent-[#0b4f43]"
                />
                <span>{t('account.optInToggle')}</span>
              </label>
              {remindersOptIn && (
                <button
                  type="button"
                  onClick={handleSendNow}
                  disabled={busy}
                  className="mt-2 inline-flex min-h-[44px] items-center gap-2 rounded-xl border-2 border-[#0b4f43]/50 bg-[var(--bg-tint-teal)] px-4 text-xs font-extrabold text-[#0b4f43] hover:border-[#0b4f43] dark:border-[#28a389]/60 dark:text-[#6ee7b7]"
                >
                  <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t('account.sendTestEmail')}</span>
                </button>
              )}
              <p className="mt-2 text-xs text-[var(--text-secondary)]">{t('account.remindersSchedule')}</p>
            </div>

            <div className="text-sm font-semibold text-[var(--text-secondary)]">
              {t('account.savedSchemesTitle')}: <strong className="text-[var(--text-primary)]">{bookmarks.length}</strong>
            </div>

            <div className="flex flex-wrap gap-2.5 soft-divider border-t-2 pt-4">
              <button
                type="button"
                onClick={handleDeleteData}
                disabled={busy}
                className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border-2 border-red-600/50 px-4 text-xs font-extrabold text-red-700 hover:bg-red-50 dark:text-red-400"
              >
                <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t('account.deleteData')}</span>
              </button>

              <button
                type="button"
                onClick={onLogout}
                className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 text-xs font-bold hover:border-[#0b4f43]"
              >
                <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t('account.logout')}</span>
              </button>
            </div>
          </div>
        )}

        {statusMsg && (
          <p
            role="status"
            className="mt-4 rounded-xl border-2 border-emerald-500 border-l-[6px] bg-emerald-50 p-3 text-xs font-bold text-emerald-950 dark:border-emerald-400/60 dark:bg-emerald-950/40 dark:text-emerald-100"
          >
            {statusMsg}
          </p>
        )}
        {errorMsg && (
          <p
            role="alert"
            className="mt-4 rounded-xl border-2 border-red-500 border-l-[6px] bg-red-50 p-3 text-xs font-bold text-red-900 dark:border-red-400/60 dark:bg-red-950/40 dark:text-red-100"
          >
            {errorMsg}
          </p>
        )}
      </div>
    </div>
  );
}
