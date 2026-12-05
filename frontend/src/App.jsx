import React, { useEffect, useMemo, useState } from 'react';
import { I18nProvider, useI18n } from './i18n/I18nContext.jsx';
import Header from './components/Header.jsx';
import LandingPage from './components/LandingPage.jsx';
import DocumentChecker from './components/DocumentChecker.jsx';
import EligibilityForm from './components/EligibilityForm.jsx';
import ResultsDashboard from './components/ResultsDashboard.jsx';
import SchemeDetailModal from './components/SchemeDetailModal.jsx';
import ChatbotWidget from './components/ChatbotWidget.jsx';
import AccountModal from './components/AccountModal.jsx';
import AdminWorkspace from './components/AdminWorkspace.jsx';
import NotFoundPage from './components/NotFoundPage.jsx';
import HaqSaathiLogo from './components/HaqSaathiLogo.jsx';
import {
  applyVisualPreferences,
  CONTRAST_KEY,
  getInitialTheme,
  TEXT_SIZE_KEY,
  THEME_KEY,
} from './utils/theme.js';
import { decryptProfilePayload } from './utils/crypto.js';
import { apiFetch } from './utils/api.js';
import { evaluateAndRankSchemes } from '@engine/ranker.js';
import { evaluateDeadline } from '@engine/deadlines.js';

const BLOCKED_ADMIN_REGEX = /^\/(?:adm|admin)(?:\/|$)/i;

function AppShell() {
  const { lang, t } = useI18n();
  const [schemes, setSchemes] = useState([]);
  const [loadingSchemes, setLoadingSchemes] = useState(true);
  const [view, setView] = useState('landing'); // landing | form | results | browse | documents
  const [profile, setProfile] = useState(null);
  const [quickOccupation, setQuickOccupation] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatRequest, setChatRequest] = useState({ mode: 'text', n: 0 }); // which assistant mode was asked for
  const [accountOpen, setAccountOpen] = useState(false);

  // Visual & accessibility preferences
  const [theme, setTheme] = useState(getInitialTheme);
  const [highContrast, setHighContrast] = useState(() => localStorage.getItem(CONTRAST_KEY) === 'true');
  const [textSize, setTextSize] = useState(() => localStorage.getItem(TEXT_SIZE_KEY) || 'normal');

  // Optional logged-in session state
  const [sessionToken, setSessionToken] = useState(() => localStorage.getItem('haq_saathi_session') || '');
  const [userEmail, setUserEmail] = useState(() => localStorage.getItem('haq_saathi_email') || '');
  const [bookmarks, setBookmarks] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('haq_saathi_bookmarks') || '[]');
    } catch {
      return [];
    }
  });
  const [remindersOptIn, setRemindersOptIn] = useState(false);
  const [schemesError, setSchemesError] = useState('');
  const [loginNotice, setLoginNotice] = useState('');

  const currentPath = typeof window !== 'undefined' ? window.location.pathname : '/';
  const configuredAdminSlug = (import.meta.env.VITE_ADMIN_PATH || '').trim();
  const isBlockedAdminPath = BLOCKED_ADMIN_REGEX.test(currentPath);
  const isSecretAdminRoute =
    Boolean(configuredAdminSlug) &&
    !/^(adm|admin)$/i.test(configuredAdminSlug) &&
    currentPath === `/${configuredAdminSlug}`;

  useEffect(() => {
    applyVisualPreferences({ theme, highContrast, textSize });
    try {
      localStorage.setItem(THEME_KEY, theme);
      localStorage.setItem(CONTRAST_KEY, String(highContrast));
      localStorage.setItem(TEXT_SIZE_KEY, textSize);
    } catch {
      // ignore
    }
  }, [theme, highContrast, textSize]);

  useEffect(() => {
    apiFetch('/api/schemes')
      .then((data) => setSchemes(data.schemes || []))
      .catch((err) => setSchemesError(err.message))
      .finally(() => setLoadingSchemes(false));
  }, []);

  // Complete sign-in when the user opens the emailed magic link (/?loginToken=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const loginToken = params.get('loginToken');
    if (!loginToken) return;
    params.delete('loginToken');
    const rest = params.toString();
    window.history.replaceState({}, '', `${window.location.pathname}${rest ? `?${rest}` : ''}`);
    apiFetch('/api/auth/verify-link', { method: 'POST', json: { token: loginToken } })
      .then((data) => {
        handleLoginSuccess(data.sessionToken, data.user);
        setLoginNotice(t('account.signedInNotice'));
        setAccountOpen(true);
      })
      .catch((err) => {
        setLoginNotice(err.message);
        setAccountOpen(true);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Restore logged-in user encrypted profile if session exists
  useEffect(() => {
    if (!sessionToken) return;
    apiFetch('/api/auth/me', { token: sessionToken })
      .catch((err) => {
        // Expired or invalid session: sign out quietly so the user can sign in again.
        if (err.status === 401 || err.status === 404) handleLogout();
        return null;
      })
      .then(async (user) => {
        if (!user) return;
        setUserEmail(user.email);
        setBookmarks(user.bookmarks || []);
        setRemindersOptIn(Boolean(user.remindersOptIn));
        if (user.encryptedProfile) {
          const decrypted = await decryptProfilePayload(user.encryptedProfile).catch(() => null);
          if (decrypted) setProfile(decrypted);
        }
      })
      .catch(() => {});
  }, [sessionToken]);

  const results = useMemo(() => {
    if (view === 'browse') {
      return schemes.map((scheme) => ({
        scheme,
        evaluation: { status: 'eligible', almostEligible: false, matchedReasons: [], failedConditions: [], missingInfo: [] },
        group: 'eligible',
        deadline: evaluateDeadline(scheme.application_window),
      }));
    }
    if (!profile) return [];
    return evaluateAndRankSchemes(schemes, profile);
  }, [schemes, profile, view]);

  const matchedSchemeIds = useMemo(
    () => results.filter((r) => r.group === 'eligible').map((r) => r.scheme.id),
    [results]
  );

  const handleToggleBookmark = async (schemeId) => {
    const next = bookmarks.includes(schemeId)
      ? bookmarks.filter((id) => id !== schemeId)
      : [...bookmarks, schemeId];
    setBookmarks(next);
    try {
      localStorage.setItem('haq_saathi_bookmarks', JSON.stringify(next));
    } catch {
      // ignore
    }
    if (sessionToken) {
      apiFetch('/api/auth/me', {
        method: 'PUT',
        token: sessionToken,
        json: { bookmarks: next, matchedSchemeIds, lang },
      }).catch(() => {});
    }
  };

  // Returns the server's answer so the account panel can say whether the confirmation email went out.
  const handleToggleReminders = async (enabled) => {
    const previous = remindersOptIn;
    setRemindersOptIn(enabled);
    if (!sessionToken) return null;
    try {
      return await apiFetch('/api/auth/me', {
        method: 'PUT',
        token: sessionToken,
        json: { remindersOptIn: enabled, bookmarks, matchedSchemeIds, lang },
      });
    } catch (err) {
      setRemindersOptIn(previous);
      throw err;
    }
  };

  const handleLoginSuccess = async (token, user) => {
    setSessionToken(token);
    setUserEmail(user.email);
    // Keep schemes bookmarked before signing in, and save them to the account.
    let local = [];
    try {
      local = JSON.parse(localStorage.getItem('haq_saathi_bookmarks') || '[]');
    } catch {
      local = [];
    }
    const merged = [...new Set([...(user.bookmarks || []), ...local])];
    setBookmarks(merged);
    localStorage.setItem('haq_saathi_bookmarks', JSON.stringify(merged));
    if (merged.length !== (user.bookmarks || []).length) {
      apiFetch('/api/auth/me', { method: 'PUT', token, json: { bookmarks: merged } }).catch(() => {});
    }
    setRemindersOptIn(Boolean(user.remindersOptIn));
    localStorage.setItem('haq_saathi_session', token);
    localStorage.setItem('haq_saathi_email', user.email);
    if (user.encryptedProfile && !profile) {
      const dec = await decryptProfilePayload(user.encryptedProfile).catch(() => null);
      if (dec) setProfile(dec);
    }
  };

  const handleLogout = () => {
    setSessionToken('');
    setUserEmail('');
    localStorage.removeItem('haq_saathi_session');
    localStorage.removeItem('haq_saathi_email');
  };

  const handleDeleteAllData = () => {
    handleLogout();
    setBookmarks([]);
    setRemindersOptIn(false);
    setProfile(null);
    localStorage.removeItem('haq_saathi_bookmarks');
    localStorage.removeItem('haq_saathi_device_secret_v1');
  };

  const cycleTextSize = () => {
    setTextSize((cur) => (cur === 'normal' ? 'large' : cur === 'large' ? 'xl' : 'normal'));
  };

  // Opens the Haq Saathi assistant panel straight into text chat or the voice assistant.
  const openAssistant = (mode = 'text') => {
    setChatRequest((prev) => ({ mode, n: prev.n + 1 }));
    setChatOpen(true);
  };

  const navigateTo = (nextView, occupationChoice = null) => {
    if (isBlockedAdminPath || isSecretAdminRoute) {
      window.history.pushState({}, '', '/');
    }
    setQuickOccupation(occupationChoice);
    setView(nextView);
    window.scrollTo(0, 0);
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Crisp Civic Top Accent Ribbon */}
      <div className="grid h-1.5 w-full grid-cols-3" aria-hidden="true">
        <div className="bg-[#d97706]" />
        <div className="bg-[#0b4f43]" />
        <div className="bg-[#15803d]" />
      </div>

      <Header
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        highContrast={highContrast}
        onToggleContrast={() => setHighContrast((prev) => !prev)}
        textSize={textSize}
        onCycleTextSize={cycleTextSize}
        currentView={view}
        hasResults={Boolean(profile)}
        onNavigate={(nextView) => navigateTo(nextView)}
        userEmail={userEmail}
        onOpenAccount={() => setAccountOpen(true)}
        onOpenChat={() => openAssistant('text')}
        onOpenVoice={() => openAssistant('voice')}
      />

      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 pt-7">
        {isBlockedAdminPath ? (
          <NotFoundPage onGoHome={() => (window.location.href = '/')} />
        ) : isSecretAdminRoute ? (
          <AdminWorkspace slug={configuredAdminSlug} />
        ) : loadingSchemes ? (
          <div className="mx-auto my-12 max-w-md rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center shadow-sm">
            <HaqSaathiLogo size={52} className="mx-auto" />
            <p className="mt-4 text-base font-bold">{t('app.loading')}</p>
          </div>
        ) : schemesError && schemes.length === 0 ? (
          <div
            role="alert"
            className="mx-auto my-12 max-w-xl rounded-2xl border-2 border-red-600/40 border-t-[6px] border-t-red-700 bg-red-50 p-6 text-center shadow-sm dark:border-red-400/40 dark:border-t-red-400 dark:bg-red-950/40"
          >
            <HaqSaathiLogo size={44} className="mx-auto" />
            <p className="mt-4 text-base font-bold text-red-800 dark:text-red-200">{schemesError}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 inline-flex min-h-[48px] items-center justify-center rounded-xl border-2 border-red-700 bg-red-700 px-6 text-sm font-extrabold text-white hover:bg-red-800"
            >
              {t('app.retry')}
            </button>
          </div>
        ) : view === 'landing' ? (
          <LandingPage
            schemeCount={schemes.length}
            onStartCheck={(occ) => navigateTo('form', occ || null)}
            onBrowseAll={() => navigateTo('browse')}
            onCheckDocuments={() => navigateTo('documents')}
            onOpenVoice={() => openAssistant('voice')}
            onOpenChat={() => openAssistant('text')}
            onOpenAccount={() => setAccountOpen(true)}
          />
        ) : view === 'documents' ? (
          <div className="mx-auto max-w-4xl">
            <DocumentChecker profile={profile} schemes={schemes} />
          </div>
        ) : view === 'form' ? (
          <EligibilityForm
            key={quickOccupation || 'default-form'}
            initialProfile={
              quickOccupation
                ? { ...(profile || {}), occupation: quickOccupation }
                : profile
            }
            onSubmit={(submittedProfile) => {
              setProfile(submittedProfile);
              setQuickOccupation(null);
              setView('results');
              window.scrollTo(0, 0);
            }}
          />
        ) : (
          <ResultsDashboard
            results={results}
            bookmarks={bookmarks}
            onToggleBookmark={handleToggleBookmark}
            onEditProfile={() => navigateTo('form')}
            onSelectScheme={(item) => setSelectedItem(item)}
            isBrowseMode={view === 'browse'}
            profile={profile}
          />
        )}
      </main>

      <footer className="mt-8 border-t-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] py-6 text-sm text-[var(--text-secondary)]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-center sm:flex-row sm:text-left">
          <div className="flex items-center gap-3">
            <HaqSaathiLogo size={36} />
            <div>
              <div className="font-bold text-[var(--text-primary)]">{t('app.name')}</div>
              <div className="text-xs font-medium">{t('app.disclaimer')}</div>
            </div>
          </div>
          <p className="max-w-xl text-xs leading-relaxed">{t('app.privacyNotice')}</p>
        </div>
      </footer>

      <SchemeDetailModal item={selectedItem} onClose={() => setSelectedItem(null)} />

      <AccountModal
        isOpen={accountOpen}
        onClose={() => setAccountOpen(false)}
        userEmail={userEmail}
        sessionToken={sessionToken}
        profile={profile}
        bookmarks={bookmarks}
        matchedSchemeIds={matchedSchemeIds}
        remindersOptIn={remindersOptIn}
        onLoginSuccess={handleLoginSuccess}
        onToggleReminders={handleToggleReminders}
        onLogout={handleLogout}
        onDeleteAllData={handleDeleteAllData}
        notice={loginNotice}
        onClearNotice={() => setLoginNotice('')}
      />

      {!isBlockedAdminPath && (
        <ChatbotWidget
          isOpen={chatOpen}
          request={chatRequest}
          onOpen={openAssistant}
          onToggle={() => setChatOpen((prev) => !prev)}
          results={results}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <AppShell />
    </I18nProvider>
  );
}
