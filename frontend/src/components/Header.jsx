import React from 'react';
import {
  ShieldCheck,
  Sun,
  Moon,
  Contrast,
  Type,
  UserCheck,
  MessageSquare,
  Globe,
  Home,
  ClipboardCheck,
  FileSearch,
  Mic,
  BookOpenCheck,
  ListChecks,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext.jsx';
import HaqSaathiLogo from './HaqSaathiLogo.jsx';

/**
 * Two-row header:
 *  1. Brand + utilities (language, text size / contrast / theme, email login)
 *  2. Feature tab bar — every main tool one tap away (scrolls sideways on phones)
 */
export default function Header({
  theme,
  onToggleTheme,
  highContrast,
  onToggleContrast,
  textSize,
  onCycleTextSize,
  onNavigate,
  currentView,
  hasResults,
  userEmail,
  onOpenAccount,
  onOpenChat,
  onOpenVoice,
}) {
  const { lang, setLang, t } = useI18n();

  // Each tab: a view to navigate to, or an action (voice / chat open the assistant panel)
  const tabs = [
    { id: 'landing', label: t('nav.home'), Icon: Home, accent: 'teal' },
    { id: 'form', label: t('nav.checkEligibility'), Icon: ClipboardCheck, accent: 'teal' },
    ...(hasResults ? [{ id: 'results', label: t('nav.results'), Icon: ListChecks, accent: 'teal' }] : []),
    { id: 'documents', label: t('nav.checkDocuments'), Icon: FileSearch, accent: 'saffron' },
    { id: 'voice', label: t('nav.voiceAssistant'), Icon: Mic, accent: 'saffron', action: onOpenVoice },
    { id: 'chat', label: t('nav.askAi'), Icon: MessageSquare, accent: 'teal', action: onOpenChat },
    { id: 'browse', label: t('nav.browse'), Icon: BookOpenCheck, accent: 'teal' },
  ];

  const tabClass = (active, accent) => {
    const base =
      'inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border-2 px-3.5 py-2 text-sm font-bold';
    if (active) {
      return `${base} ${
        accent === 'saffron'
          ? 'border-[#c25710] bg-[#c25710] text-white dark:border-[#f08c3a] dark:bg-[#f08c3a] dark:text-black'
          : 'border-[#0b4f43] bg-[#0b4f43] text-white dark:border-[#28a389] dark:bg-[#28a389] dark:text-black'
      }`;
    }
    return `${base} border-transparent text-[var(--text-primary)] ${
      accent === 'saffron'
        ? 'hover:border-[#c25710]/50 hover:bg-[var(--bg-tint-amber)]'
        : 'hover:border-[#0b4f43]/40 hover:bg-[var(--bg-tint-teal)]'
    }`;
  };

  const iconClass = (active, accent) =>
    `h-4 w-4 shrink-0 ${
      active ? 'text-current' : accent === 'saffron' ? 'text-[#c25710] dark:text-[#fbbf24]' : 'text-[#0b4f43] dark:text-[#6ee7b7]'
    }`;

  return (
    <header className="relative z-30 border-b-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm lg:sticky lg:top-0">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-amber-400 focus:px-4 focus:py-2 focus:font-bold focus:text-black"
      >
        Skip to main content
      </a>

      {/* Row 1: brand + utilities */}
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5">
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="flex min-h-[48px] items-center gap-3 rounded-xl px-1.5 py-1 text-left hover:bg-[var(--bg-subtle)]"
        >
          <HaqSaathiLogo size={44} />
          <div>
            <span className="block text-lg font-extrabold tracking-tight text-[var(--text-primary)] sm:text-xl">
              {t('app.name')}
            </span>
            <span
              className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-[var(--bg-tint-teal)] px-2 py-0.5 text-xs font-bold text-[#0b4f43] dark:text-[#6ee7b7]"
              title={t('app.e2eeTooltip')}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t('app.e2eeBadge')}</span>
            </span>
          </div>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {/* Prominent Language Switcher */}
          <div className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border-2 border-[#c25710]/50 bg-[var(--bg-tint-amber)] px-3 py-1">
            <Globe className="h-4 w-4 shrink-0 text-[#c25710] dark:text-[#fbbf24]" aria-hidden="true" />
            <label className="sr-only" htmlFor="lang-switcher">
              {t('nav.language')}
            </label>
            <select
              id="lang-switcher"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              aria-label={t('nav.language')}
              className="min-h-0 bg-transparent py-1 text-sm font-bold text-[var(--text-primary)] focus:outline-none"
            >
              <option value="en" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                English
              </option>
              <option value="mr" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                मराठी
              </option>
              <option value="hi" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                हिन्दी
              </option>
            </select>
          </div>

          {/* Visual Accessibility Controls Group */}
          <div
            className="inline-flex items-center overflow-hidden rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-page)]"
            role="group"
            aria-label="Display & Accessibility Settings"
          >
            <button
              type="button"
              onClick={onCycleTextSize}
              aria-label={`${t('nav.textSize')}: ${textSize}`}
              title={`${t('nav.textSize')}: ${textSize}`}
              className="flex min-h-[42px] items-center gap-1 border-r border-[var(--border-subtle)] px-3 text-sm font-extrabold hover:bg-[var(--bg-subtle)]"
            >
              <Type className="h-4 w-4" aria-hidden="true" />
              <span>{textSize === 'normal' ? 'A' : textSize === 'large' ? 'A+' : 'A++'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleContrast}
              aria-pressed={highContrast}
              aria-label={t('nav.highContrast')}
              title={t('nav.highContrast')}
              className={`flex min-h-[42px] min-w-[44px] items-center justify-center border-r border-[var(--border-subtle)] px-2.5 ${
                highContrast ? 'bg-amber-400 text-black' : 'hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <Contrast className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? t('nav.themeLight') : t('nav.themeDark')}
              title={theme === 'dark' ? t('nav.themeLight') : t('nav.themeDark')}
              className="flex min-h-[42px] min-w-[44px] items-center justify-center px-2.5 hover:bg-[var(--bg-subtle)]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>

          {/* Optional Email Login */}
          <button
            type="button"
            onClick={onOpenAccount}
            aria-label={userEmail ? t('nav.account') : t('nav.login')}
            title={userEmail ? t('nav.account') : t('nav.login')}
            className="flex min-h-[46px] min-w-[46px] items-center justify-center gap-1.5 rounded-xl border-2 border-[#0b4f43]/40 bg-[var(--bg-tint-teal)] px-3.5 text-sm font-bold text-[#0b4f43] hover:bg-[#0b4f43] hover:text-white dark:border-[#28a389]/60 dark:text-[#6ee7b7] dark:hover:bg-[#28a389] dark:hover:text-black"
          >
            <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{userEmail ? t('nav.account') : t('nav.login')}</span>
          </button>
        </div>
      </div>

      {/* Row 2: feature tab bar */}
      <div className="soft-divider border-t-2 bg-[var(--bg-page)]">
        <nav
          aria-label={t('nav.featuresNav')}
          className="mx-auto flex max-w-6xl items-center gap-1.5 overflow-x-auto px-4 py-2 [scrollbar-width:thin]"
        >
          {tabs.map(({ id, label, Icon, accent, action }) => {
            const active = !action && currentView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => (action ? action() : onNavigate(id))}
                aria-current={active ? 'page' : undefined}
                className={tabClass(active, accent)}
              >
                <Icon className={iconClass(active, accent)} aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
