import React from 'react';
import {
  ShieldCheck,
  Lock,
  CheckCircle2,
  ArrowRight,
  FileCheck2,
  Scale,
  ExternalLink,
  Languages,
  GraduationCap,
  Sprout,
  Users,
  Volume2,
  BookOpenCheck,
  MapPin,
  FileSearch,
  Mic,
  MessageSquare,
  ClipboardCheck,
  Sparkles,
  Bell,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext.jsx';
import HaqSaathiLogo from './HaqSaathiLogo.jsx';

const OFFICIAL_PORTALS = [
  { name: 'National Scholarship Portal (NSP)', domain: 'scholarships.gov.in', url: 'https://scholarships.gov.in/' },
  { name: 'myScheme Portal', domain: 'myscheme.gov.in', url: 'https://www.myscheme.gov.in/' },
  { name: 'MahaDBT 2.0 (Students)', domain: 'mahadbt2.maharashtra.gov.in', url: 'https://mahadbt2.maharashtra.gov.in/' },
  { name: 'MahaDBT Farmer Portal', domain: 'mahadbt.maharashtra.gov.in', url: 'https://mahadbt.maharashtra.gov.in/Farmer/' },
  { name: 'PM-KISAN Portal', domain: 'pmkisan.gov.in', url: 'https://pmkisan.gov.in/' },
  { name: 'DEPwD (Disability Affairs)', domain: 'disabilityaffairs.gov.in', url: 'https://disabilityaffairs.gov.in/' },
  { name: 'PMFBY Crop Insurance', domain: 'pmfby.gov.in', url: 'https://pmfby.gov.in/' },
  { name: 'PM-KUSUM (MNRE)', domain: 'pmkusum.mnre.gov.in', url: 'https://pmkusum.mnre.gov.in/' },
];

export default function LandingPage({
  schemeCount,
  onStartCheck,
  onBrowseAll,
  onCheckDocuments,
  onOpenVoice,
  onOpenChat,
  onOpenAccount,
}) {
  const { t } = useI18n();

  return (
    <div className="space-y-10 pb-14">
      {/* Crisp Catchy Hero Banner */}
      <section className="overflow-hidden rounded-3xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm">
        {/* Subtle Warm Saffron + Teal Top Band */}
        <div className="soft-divider border-b-2 bg-[var(--bg-tint-teal)] px-6 py-3 sm:px-10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold tracking-wide text-[#0b4f43] dark:text-[#6ee7b7] sm:text-sm">
              <Scale className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t('landing.heroBadge')}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 p-6 sm:p-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8">
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-[var(--text-primary)] sm:text-4xl lg:text-5xl">
              {t('landing.heroTitle')}
            </h1>

            <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
              <strong className="text-[var(--text-primary)]">{t('app.tagline')}</strong>{' '}
              {t('landing.heroSubtitle')}
            </p>

            {/* Primary & Secondary Action Buttons — Large Tap Targets */}
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onStartCheck()}
                className="crisp-btn-primary inline-flex min-h-[56px] items-center gap-2.5 rounded-2xl px-7 py-3.5 text-base font-extrabold"
              >
                <span>{t('landing.ctaPrimary')}</span>
                <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onBrowseAll}
                className="inline-flex min-h-[56px] items-center gap-2 rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--bg-subtle)] px-6 py-3.5 text-base font-bold text-[var(--text-primary)] hover:bg-[var(--bg-page)]"
              >
                <BookOpenCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{t('landing.ctaSecondary')}</span>
              </button>
            </div>
          </div>

          {/* Right-side Brand Seal & Citizen Trust Card */}
          <aside className="rounded-2xl border-2 border-[var(--border-subtle)] border-l-[6px] border-l-[#0b4f43] bg-[var(--bg-page)] p-5 shadow-sm dark:border-l-[#28a389] lg:col-span-4">
            <div className="flex items-center gap-3 border-b-2 border-[var(--border-subtle)] pb-4">
              <HaqSaathiLogo size={54} />
              <div>
                <div className="text-lg font-extrabold text-[var(--text-primary)]">{t('app.name')}</div>
                <div className="text-xs font-bold text-[#c25710] dark:text-[#fbbf24]">
                  {schemeCount || 72}+ {t('landing.statSchemes')}
                </div>
              </div>
            </div>

            <ul className="mt-4 space-y-3 text-sm font-semibold text-[var(--text-primary)]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#15803d] dark:text-[#4ade80]" aria-hidden="true" />
                <span>100% Free • No Login Required</span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#0b4f43] dark:text-[#5eead4]" aria-hidden="true" />
                <span>No Aadhaar, Bank No. or OTP Asked</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Volume2 className="mt-0.5 h-5 w-5 shrink-0 text-[#c25710] dark:text-[#fbbf24]" aria-hidden="true" />
                <span>Voice Fill &amp; Audio Read-Aloud</span>
              </li>
            </ul>
          </aside>
        </div>

        {/* Crisp Stats Bar */}
        <div className="grid grid-cols-1 soft-divider divide-y-2 divide-[var(--border-divider)] border-t-2 bg-[var(--bg-subtle)] sm:grid-cols-3 sm:divide-x-2 sm:divide-y-0">
          <div className="flex items-center gap-4 p-5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#0b4f43] text-white dark:bg-[#28a389] dark:text-black">
              <BookOpenCheck className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <div className="text-2xl font-extrabold text-[#0b4f43] dark:text-[#6ee7b7]">
                {schemeCount || 72}+
              </div>
              <div className="text-sm font-bold text-[var(--text-secondary)]">
                {t('landing.statSchemes')}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 p-5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#15803d] text-white dark:bg-[#4ade80] dark:text-black">
              <MapPin className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <div className="text-2xl font-extrabold text-[#15803d] dark:text-[#4ade80]">28 + 8 UTs</div>
              <div className="text-sm font-bold text-[var(--text-secondary)]">
                {t('landing.statStates')}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 p-5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#c25710] text-white dark:bg-[#f08c3a] dark:text-black">
              <Languages className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <div className="text-xl font-extrabold text-[#c25710] dark:text-[#fbbf24]">
                EN • मराठी • हिन्दी
              </div>
              <div className="text-sm font-bold text-[var(--text-secondary)]">
                {t('landing.statLanguages')}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Hub — every Haq Saathi tool, one tap away */}
      <section aria-labelledby="features-heading">
        <h2 id="features-heading" className="text-xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-2xl">
          {t('landing.featuresTitle')}
        </h2>
        <p className="mt-1 text-sm font-medium text-[var(--text-secondary)]">{t('landing.featuresSubtitle')}</p>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { key: 'eligibility', Icon: ClipboardCheck, accent: 'teal', onClick: () => onStartCheck() },
            { key: 'documents', Icon: FileSearch, accent: 'saffron', onClick: onCheckDocuments },
            { key: 'voice', Icon: Mic, accent: 'saffron', onClick: onOpenVoice },
            { key: 'chat', Icon: MessageSquare, accent: 'teal', onClick: onOpenChat },
          ]
            .filter((f) => typeof f.onClick === 'function')
            .map(({ key, Icon, accent, onClick }) => {
              const saffron = accent === 'saffron';
              return (
                <button
                  key={key}
                  type="button"
                  onClick={onClick}
                  className={`group flex flex-col items-start rounded-2xl border-2 border-[var(--border-subtle)] border-t-[6px] bg-[var(--bg-surface)] p-5 text-left shadow-sm hover:shadow-md ${
                    saffron
                      ? 'border-t-[#c25710] hover:border-[#c25710] dark:border-t-[#f08c3a] dark:hover:border-[#f08c3a]'
                      : 'border-t-[#0b4f43] hover:border-[#0b4f43] dark:border-t-[#28a389] dark:hover:border-[#28a389]'
                  }`}
                >
                  <span
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl text-white ${
                      saffron ? 'bg-[#c25710] dark:bg-[#f08c3a] dark:text-black' : 'bg-[#0b4f43] dark:bg-[#28a389] dark:text-black'
                    }`}
                  >
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <span className="mt-4 text-lg font-extrabold leading-snug text-[var(--text-primary)]">
                    {t(`landing.features.${key}.title`)}
                  </span>
                  <span className="mt-1.5 flex-1 text-sm font-medium leading-relaxed text-[var(--text-secondary)]">
                    {t(`landing.features.${key}.desc`)}
                  </span>
                  <span
                    className={`mt-4 inline-flex items-center gap-1.5 text-sm font-extrabold ${
                      saffron ? 'text-[#c25710] dark:text-[#fbbf24]' : 'text-[#0b4f43] dark:text-[#6ee7b7]'
                    }`}
                  >
                    {t(`landing.features.${key}.cta`)}
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </span>
                </button>
              );
            })}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { key: 'quickFill', Icon: Sparkles, onClick: () => onStartCheck() },
            { key: 'reminders', Icon: Bell, onClick: onOpenAccount },
            { key: 'browse', Icon: BookOpenCheck, onClick: onBrowseAll },
            { key: 'readAloud', Icon: Volume2, onClick: onBrowseAll },
          ]
            .filter((f) => typeof f.onClick === 'function')
            .map(({ key, Icon, onClick }) => (
              <button
                key={key}
                type="button"
                onClick={onClick}
                className="flex items-start gap-3 rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-left hover:border-[#0b4f43] hover:bg-[var(--bg-tint-teal)] dark:hover:border-[#28a389]"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-tint-teal)] text-[#0b4f43] dark:text-[#6ee7b7]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-sm font-extrabold text-[var(--text-primary)]">{t(`landing.features.${key}.title`)}</span>
                  <span className="mt-0.5 block text-xs font-medium leading-relaxed text-[var(--text-secondary)]">
                    {t(`landing.features.${key}.desc`)}
                  </span>
                </span>
              </button>
            ))}
        </div>
      </section>

      {/* Quick-Pick Visual Role Cards — Effortless 1-Tap Start */}
      <section aria-labelledby="quick-pick-heading">
        <h2 id="quick-pick-heading" className="text-xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-2xl">
          {t('landing.quickPickTitle')}
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <button
            type="button"
            onClick={() => onStartCheck('student')}
            className="flex items-start gap-4 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-left shadow-sm hover:shadow-md hover:border-[#0b4f43] hover:bg-[var(--bg-tint-teal)]"
          >
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#0b4f43] text-white dark:bg-[#28a389] dark:text-black">
              <GraduationCap className="h-7 w-7" aria-hidden="true" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-lg font-extrabold text-[var(--text-primary)]">
                  {t('landing.quickStudentTitle')}
                </span>
                <ArrowRight className="h-5 w-5 shrink-0 text-[#0b4f43] dark:text-[#6ee7b7]" aria-hidden="true" />
              </div>
              <p className="mt-1 text-sm font-medium text-[var(--text-secondary)]">
                {t('landing.quickStudentDesc')}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onStartCheck('farmer')}
            className="flex items-start gap-4 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-left shadow-sm hover:shadow-md hover:border-[#15803d] hover:bg-[#ecfdf5] dark:hover:bg-[#0f2e22]"
          >
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#15803d] text-white dark:bg-[#4ade80] dark:text-black">
              <Sprout className="h-7 w-7" aria-hidden="true" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-lg font-extrabold text-[var(--text-primary)]">
                  {t('landing.quickFarmerTitle')}
                </span>
                <ArrowRight className="h-5 w-5 shrink-0 text-[#15803d] dark:text-[#4ade80]" aria-hidden="true" />
              </div>
              <p className="mt-1 text-sm font-medium text-[var(--text-secondary)]">
                {t('landing.quickFarmerDesc')}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onStartCheck('both')}
            className="flex items-start gap-4 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-left shadow-sm hover:shadow-md hover:border-[#c25710] hover:bg-[var(--bg-tint-amber)]"
          >
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#c25710] text-white dark:bg-[#f08c3a] dark:text-black">
              <Users className="h-7 w-7" aria-hidden="true" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-lg font-extrabold text-[var(--text-primary)]">
                  {t('landing.quickBothTitle')}
                </span>
                <ArrowRight className="h-5 w-5 shrink-0 text-[#c25710] dark:text-[#fbbf24]" aria-hidden="true" />
              </div>
              <p className="mt-1 text-sm font-medium text-[var(--text-secondary)]">
                {t('landing.quickBothDesc')}
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* How It Works — Clear Numbered Steps */}
      <section aria-labelledby="how-it-works-heading">
        <h2 id="how-it-works-heading" className="text-xl font-extrabold tracking-tight sm:text-2xl">
          {t('landing.howItWorksTitle')}
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-3">
          <article className="rounded-2xl border-2 border-[var(--border-subtle)] border-t-[6px] border-t-[#0b4f43] bg-[var(--bg-surface)] p-6 shadow-sm dark:border-t-[#28a389]">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0b4f43] text-base font-extrabold text-white dark:bg-[#28a389] dark:text-black">
                1
              </span>
              <CheckCircle2 className="h-7 w-7 text-[#0b4f43] dark:text-[#6ee7b7]" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-lg font-extrabold">{t('landing.step1Title')}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              {t('landing.step1Desc')}
            </p>
          </article>

          <article className="rounded-2xl border-2 border-[var(--border-subtle)] border-t-[6px] border-t-[#c25710] bg-[var(--bg-surface)] p-6 shadow-sm dark:border-t-[#f08c3a]">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#c25710] text-base font-extrabold text-white dark:bg-[#f08c3a] dark:text-black">
                2
              </span>
              <Scale className="h-7 w-7 text-[#c25710] dark:text-[#fbbf24]" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-lg font-extrabold">{t('landing.step2Title')}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              {t('landing.step2Desc')}
            </p>
          </article>

          <article className="rounded-2xl border-2 border-[var(--border-subtle)] border-t-[6px] border-t-[#15803d] bg-[var(--bg-surface)] p-6 shadow-sm dark:border-t-[#4ade80]">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#15803d] text-base font-extrabold text-white dark:bg-[#4ade80] dark:text-black">
                3
              </span>
              <FileCheck2 className="h-7 w-7 text-[#15803d] dark:text-[#4ade80]" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-lg font-extrabold">{t('landing.step3Title')}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              {t('landing.step3Desc')}
            </p>
          </article>
        </div>
      </section>

      {/* End-to-End Encryption & Privacy Assurance */}
      <section className="rounded-2xl border-2 border-[#0b4f43]/30 bg-[var(--bg-tint-teal)] p-6 shadow-sm dark:border-[#28a389]/40">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#0b4f43] text-white dark:bg-[#28a389] dark:text-black">
            <Lock className="h-7 w-7" aria-hidden="true" />
          </div>
          <div>
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[var(--text-primary)]">
              <ShieldCheck className="h-5 w-5 text-[#0b4f43] dark:text-[#6ee7b7]" aria-hidden="true" />
              <span>{t('landing.securityTitle')}</span>
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
              {t('landing.securityDesc')}
            </p>
            <p className="mt-2.5 inline-block rounded-lg border border-[#0b4f43]/25 bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-bold text-[#0b4f43] dark:text-[#6ee7b7]">
              {t('app.privacyNotice')}
            </p>
          </div>
        </div>
      </section>

      {/* Official Sources */}
      <section className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm">
        <h2 className="text-lg font-extrabold">{t('landing.officialSourcesTitle')}</h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {OFFICIAL_PORTALS.map((portal) => (
            <a
              key={portal.url}
              href={portal.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[54px] items-center justify-between gap-2 rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2.5 hover:border-[#0b4f43] hover:bg-[var(--bg-tint-teal)] hover:shadow-sm dark:hover:border-[#28a389]"
            >
              <div>
                <div className="text-sm font-bold text-[var(--text-primary)]">{portal.name}</div>
                <div className="text-xs font-medium text-[var(--text-secondary)]">{portal.domain}</div>
              </div>
              <ExternalLink className="h-4 w-4 shrink-0 text-[#0b4f43] dark:text-[#6ee7b7]" aria-hidden="true" />
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
