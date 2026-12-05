import React, { useMemo, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  Eye,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Edit3,
  Award,
  FileText,
  Filter,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext.jsx';
import DocumentChecker from './DocumentChecker.jsx';
import { isSpeechSynthesisSupported, speakText, stopSpeaking } from '../utils/voice.js';

function formatBenefit(benefit, t) {
  if (!benefit) return t('app.checkOfficialPortal');
  const freq = benefit.frequency === 'monthly' ? '/mo' : benefit.frequency === 'annual' ? '/yr' : '';
  if (benefit.amount && benefit.min && benefit.max && benefit.min !== benefit.max) {
    return `₹${benefit.min.toLocaleString('en-IN')} – ₹${benefit.max.toLocaleString('en-IN')}${freq}`;
  }
  if (benefit.amount) {
    return `₹${benefit.amount.toLocaleString('en-IN')}${freq}`;
  }
  if (benefit.max && !benefit.min) {
    return `Up to ₹${benefit.max.toLocaleString('en-IN')}${freq}`;
  }
  if (benefit.min && benefit.max) {
    return `₹${benefit.min.toLocaleString('en-IN')} – ₹${benefit.max.toLocaleString('en-IN')}${freq}`;
  }
  return t('app.checkOfficialPortal');
}

// Coloured top edge on each scheme card mirrors its eligibility status so the list can be scanned at a glance.
const GROUP_ACCENT = {
  eligible: 'border-t-[#15803d] dark:border-t-[#4ade80]',
  potentially_eligible: 'border-t-[#0b4f43] dark:border-t-[#28a389]',
  almost_eligible: 'border-t-[#d97706] dark:border-t-[#fbbf24]',
  not_eligible: 'border-t-[var(--border-strong)]',
  unable_to_verify: 'border-t-[#78716c] dark:border-t-[#a8a29e]',
};

export default function ResultsDashboard({
  results,
  bookmarks = [],
  onToggleBookmark,
  onEditProfile,
  onSelectScheme,
  isBrowseMode = false,
  profile = null,
}) {
  const { lang, t, pickLocalized } = useI18n();
  const [activeTab, setActiveTab] = useState('eligible');
  const [activeFilter, setActiveFilter] = useState('all');
  const [speakingId, setSpeakingId] = useState(null);
  const [voiceWarning, setVoiceWarning] = useState('');

  const counts = useMemo(() => {
    const c = {
      eligible: 0,
      potentially_eligible: 0,
      almost_eligible: 0,
      not_eligible: 0,
      unable_to_verify: 0,
      open: 0,
      closingSoon: 0,
      scholarships: 0,
      farmers: 0,
    };
    for (const r of results) {
      c[r.group] = (c[r.group] || 0) + 1;
      if (r.deadline.status === 'open' || r.deadline.status === 'closing_soon' || r.deadline.status === 'ongoing') {
        if (r.group === 'eligible' || r.group === 'potentially_eligible' || isBrowseMode) c.open++;
      }
      if (r.deadline.status === 'closing_soon') c.closingSoon++;
      if (r.group === 'eligible' || isBrowseMode) {
        if (r.scheme.category === 'student') c.scholarships++;
        if (r.scheme.category === 'farmer') c.farmers++;
      }
    }
    return c;
  }, [results, isBrowseMode]);

  const filtered = useMemo(() => {
    return results.filter((item) => {
      if (!isBrowseMode && item.group !== activeTab) return false;
      const s = item.scheme;
      switch (activeFilter) {
        case 'all':
          return true;
        case 'merit':
        case 'pwd':
        case 'caste':
        case 'general':
        case 'income':
          return (s.sub_categories || []).includes(activeFilter);
        case 'central':
        case 'state':
        case 'private':
          return s.level === activeFilter;
        case 'open':
          return ['open', 'closing_soon', 'ongoing'].includes(item.deadline.status);
        case 'scholarship':
        case 'subsidy':
        case 'loan':
        case 'insurance':
        case 'pension':
          return s.benefit_type === activeFilter;
        default:
          return true;
      }
    });
  }, [results, activeTab, activeFilter, isBrowseMode]);

  const handleSpeak = (item) => {
    if (speakingId === item.scheme.id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    if (!isSpeechSynthesisSupported()) {
      setVoiceWarning(t('form.voiceUnsupported'));
      return;
    }
    const text = `${pickLocalized(item.scheme.name)}. ${pickLocalized(item.scheme.benefit?.notes)}. ${pickLocalized(item.scheme.how_to_apply)}`;
    setSpeakingId(item.scheme.id);
    const ok = speakText(text, lang, () => setSpeakingId(null));
    if (!ok) {
      setSpeakingId(null);
      setVoiceWarning(t('form.voiceUnsupported'));
    }
  };

  const renderDeadlineBadge = (dl) => {
    if (dl.status === 'closing_soon') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-red-400 bg-red-100 px-3 py-1 text-xs font-extrabold text-red-900 dark:bg-red-950/80 dark:text-red-200">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {t('results.deadlines.closingSoon')} ({dl.daysLeft} {t('results.deadlines.daysLeft')})
          </span>
        </span>
      );
    }
    if (dl.status === 'open') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400 bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-950 dark:bg-emerald-950/80 dark:text-emerald-200">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {t('results.deadlines.open')} {dl.daysLeft !== null ? `(${dl.daysLeft} ${t('results.deadlines.daysLeft')})` : ''}
          </span>
        </span>
      );
    }
    if (dl.status === 'closed') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-400 bg-stone-200 px-3 py-1 text-xs font-extrabold text-stone-900 dark:bg-stone-800 dark:text-stone-200">
          {t('results.deadlines.closed')} {dl.typicalWindow ? `• ${dl.typicalWindow}` : ''}
        </span>
      );
    }
    if (dl.status === 'ongoing') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-400 bg-teal-100 px-3 py-1 text-xs font-extrabold text-teal-950 dark:bg-teal-950/80 dark:text-teal-200">
          {t('results.deadlines.ongoing')}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400 bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-950 dark:bg-amber-950/80 dark:text-amber-200">
        {t('results.deadlines.expected')}: {dl.typicalWindow || t('app.checkOfficialPortal')}
      </span>
    );
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Header & Summary */}
      <div className="rounded-3xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold sm:text-3xl">{t('results.title')}</h1>
            <p className="mt-1 text-sm font-medium text-[var(--text-secondary)]">{t('results.subtitle')}</p>
          </div>
          <button
            type="button"
            onClick={onEditProfile}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-subtle)] px-5 py-2.5 text-sm font-extrabold hover:bg-[var(--bg-page)]"
          >
            <Edit3 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('results.editProfile')}</span>
          </button>
        </div>

        {!isBrowseMode && (
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              {
                label: t('results.summary.eligible'),
                val: counts.eligible,
                accent: 'border-t-4 border-t-[#0b4f43]',
                numColor: 'text-[#0b4f43] dark:text-[#6ee7b7]',
              },
              {
                label: t('results.summary.potentiallyEligible'),
                val: counts.potentially_eligible,
                accent: 'border-t-4 border-t-[#c25710]',
                numColor: 'text-[#c25710] dark:text-[#fbbf24]',
              },
              {
                label: t('results.summary.almostEligible'),
                val: counts.almost_eligible,
                accent: 'border-t-4 border-t-amber-600',
                numColor: 'text-amber-800 dark:text-amber-300',
              },
              {
                label: t('results.summary.openNow'),
                val: counts.open,
                accent: 'border-t-4 border-t-[#15803d]',
                numColor: 'text-[#15803d] dark:text-[#4ade80]',
              },
              {
                label: t('results.summary.scholarships'),
                val: counts.scholarships,
                accent: 'border-t-4 border-t-teal-700',
                numColor: 'text-teal-800 dark:text-teal-300',
              },
              {
                label: t('results.summary.farmerSchemes'),
                val: counts.farmers,
                accent: 'border-t-4 border-t-emerald-700',
                numColor: 'text-emerald-800 dark:text-emerald-300',
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className={`rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 ${stat.accent}`}
              >
                <div className={`text-3xl font-extrabold ${stat.numColor}`}>{stat.val}</div>
                <div className="mt-0.5 text-xs font-bold text-[var(--text-secondary)]">{stat.label}</div>
              </div>
            ))}
          </div>
        )}

        <p className="mt-4 rounded-xl bg-[var(--bg-subtle)] px-4 py-2.5 text-xs font-semibold text-[var(--text-secondary)]">
          {t('results.rankingNotice')}
        </p>
      </div>

      {voiceWarning && (
        <div
          role="alert"
          className="rounded-2xl border-2 border-amber-500 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-950"
        >
          {voiceWarning}
        </div>
      )}

      {/* Classification Tabs */}
      {!isBrowseMode && (
        <div className="flex flex-wrap gap-2.5" role="tablist" aria-label="Eligibility classification">
          {['eligible', 'potentially_eligible', 'almost_eligible', 'not_eligible', 'unable_to_verify'].map((tab) => {
            const active = activeTab === tab;
            return (
              <button
                key={tab}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`min-h-[48px] rounded-2xl border-2 px-4 py-2.5 text-sm font-extrabold ${
                  active
                    ? 'border-[#0b4f43] bg-[#0b4f43] text-white dark:border-[#28a389] dark:bg-[#28a389] dark:text-black'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[#0b4f43]'
                }`}
              >
                {t(`results.tabs.${tab}`)} ({counts[tab] || 0})
              </button>
            );
          })}
        </div>
      )}

      {/* Attribute Filters */}
      <div className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2" aria-label="Filters">
          <span className="inline-flex items-center gap-1.5 pr-2 text-xs font-extrabold uppercase tracking-wide text-[var(--text-secondary)]">
            <Filter className="h-4 w-4" aria-hidden="true" />
            <span>Filter:</span>
          </span>
          {[
            'all',
            'open',
            'merit',
            'pwd',
            'caste',
            'general',
            'income',
            'central',
            'state',
            'private',
            'scholarship',
            'subsidy',
            'loan',
            'insurance',
            'pension',
          ].map((f) => {
            const active = activeFilter === f;
            return (
              <button
                key={f}
                type="button"
                onClick={() => setActiveFilter(f)}
                className={`min-h-[40px] rounded-full border-2 px-3.5 py-1 text-xs font-extrabold ${
                  active
                    ? 'border-[#c25710] bg-[#c25710] text-white dark:border-[#f08c3a] dark:bg-[#f08c3a] dark:text-black'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:border-[#c25710]'
                }`}
              >
                {t(`results.filters.${f}`)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scheme Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center text-base font-bold text-[var(--text-secondary)]">
          {t('results.noMatches')}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {filtered.map((item) => {
            const { scheme, evaluation, deadline } = item;
            const isSaved = bookmarks.includes(scheme.id);
            const isSpeaking = speakingId === scheme.id;
            return (
              <article
                key={scheme.id}
                className={`flex flex-col justify-between rounded-3xl border-2 border-[var(--border-subtle)] border-t-[6px] bg-[var(--bg-surface)] p-6 shadow-sm hover:border-[#0b4f43] hover:shadow-md dark:hover:border-[#28a389] ${
                  isBrowseMode ? 'border-t-[#0b4f43] dark:border-t-[#28a389]' : GROUP_ACCENT[item.group] || GROUP_ACCENT.not_eligible
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1 text-xs font-extrabold text-[var(--text-primary)]">
                      {scheme.level === 'central'
                        ? t('results.card.central')
                        : scheme.level === 'private'
                        ? `${t('results.card.private')}${scheme.state && scheme.state !== 'all' ? ` • ${[].concat(scheme.state).join(', ')}` : ''}`
                        : `${t('results.card.state')} • ${scheme.state}`}{' '}
                      • {scheme.benefit_type}
                    </span>
                    {renderDeadlineBadge(deadline)}
                  </div>

                  <h2 className="mt-3.5 text-xl font-extrabold leading-snug text-[var(--text-primary)]">
                    {pickLocalized(scheme.name)}
                  </h2>
                  <p className="mt-1 text-xs font-bold text-[var(--text-secondary)]">{scheme.ministry}</p>

                  {scheme.ranking_data?.uptake_tier === 'very_high' && (
                    <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-tint-amber)] px-3 py-1 text-xs font-extrabold text-[#c25710] dark:text-[#fbbf24]">
                      <Award className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t('results.card.beneficiaryRank')}</span>
                    </div>
                  )}

                  {/* Highlighted Financial Benefit Box */}
                  <div className="mt-4 rounded-2xl border-2 border-[#0b4f43]/25 border-l-4 border-l-[#0b4f43] bg-[var(--bg-tint-teal)] px-4 py-3">
                    <div className="text-lg font-extrabold text-[#0b4f43] dark:text-[#6ee7b7]">
                      {formatBenefit(scheme.benefit, t)}
                    </div>
                    <p className="mt-1 text-xs font-semibold leading-relaxed text-[var(--text-secondary)]">
                      {pickLocalized(scheme.benefit?.notes)}
                    </p>
                  </div>

                  {evaluation.matchedReasons.length > 0 && (
                    <div className="mt-4">
                      <div className="text-xs font-extrabold uppercase tracking-wide text-[var(--text-secondary)]">
                        {t('results.card.whyMatch')}
                      </div>
                      <ul className="mt-1.5 space-y-1 text-sm font-semibold">
                        {evaluation.matchedReasons.slice(0, 3).map((m, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-[#15803d] dark:text-[#4ade80]">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>{pickLocalized(m.label)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {evaluation.missingInfo.length > 0 && (
                    <div className="mt-3 rounded-xl border border-amber-400 bg-[var(--bg-tint-amber)] p-3 text-xs font-semibold">
                      <span className="font-extrabold">{t('results.card.missingInfo')}: </span>
                      {evaluation.missingInfo.map((m) => pickLocalized(m.label)).join('; ')}
                    </div>
                  )}

                  {evaluation.failedConditions.length > 0 && (
                    <div className="mt-3 rounded-xl border-2 border-amber-500/40 bg-[var(--bg-tint-amber)] p-3 text-xs">
                      <div className="flex items-center gap-1.5 font-extrabold text-[#c25710] dark:text-[#fbbf24]">
                        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {evaluation.almostEligible
                            ? t('results.card.missingCondition')
                            : t('results.card.failedConditions')}
                        </span>
                      </div>
                      <ul className="mt-1.5 list-disc space-y-0.5 pl-5 font-semibold">
                        {evaluation.failedConditions.map((f, idx) => (
                          <li key={idx}>{pickLocalized(f.label)}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Scannable Documents List */}
                  <div className="mt-4">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--text-secondary)]">
                      <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t('results.card.documents')}:</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {(scheme.documents_required || []).slice(0, 3).map((d, idx) => (
                        <span
                          key={idx}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]"
                        >
                          {pickLocalized(d)}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Card Footer & Clear Action Buttons */}
                <div className="soft-divider mt-5 border-t-2 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[var(--text-secondary)]">
                    <span>
                      {t('app.lastVerified')}: {scheme.last_verified_date}
                    </span>
                    <span className="font-bold">{t('app.confirmOfficial')}</span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2.5">
                    <a
                      href={scheme.official_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="crisp-btn-primary inline-flex min-h-[46px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold sm:text-sm"
                    >
                      <span>{t('results.card.applyOfficial')}</span>
                      <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </a>

                    <button
                      type="button"
                      onClick={() => onSelectScheme(item)}
                      className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-extrabold hover:border-[#0b4f43] sm:text-sm"
                    >
                      <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t('results.card.viewDetails')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSpeak(item)}
                      aria-label={isSpeaking ? t('results.card.stopReading') : t('results.card.readAloud')}
                      className={`inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border-2 px-3.5 py-2 text-xs font-extrabold sm:text-sm ${
                        isSpeaking
                          ? 'border-[#c25710] bg-[#c25710] text-white'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-page)] hover:border-[#c25710]'
                      }`}
                    >
                      {isSpeaking ? (
                        <VolumeX className="h-4 w-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <Volume2 className="h-4 w-4 shrink-0 text-[#c25710] dark:text-[#fbbf24]" aria-hidden="true" />
                      )}
                      <span>{isSpeaking ? t('results.card.stopReading') : t('results.card.readAloud')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleBookmark(scheme.id)}
                      aria-pressed={isSaved}
                      className={`inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border-2 px-3.5 py-2 text-xs font-extrabold sm:text-sm ${
                        isSaved
                          ? 'border-[#0b4f43] bg-[var(--bg-tint-teal)] text-[#0b4f43] dark:text-[#6ee7b7]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-page)] hover:border-[#0b4f43]'
                      }`}
                    >
                      {isSaved ? (
                        <BookmarkCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <Bookmark className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>{isSaved ? t('results.card.bookmarked') : t('results.card.bookmark')}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Document readiness checker — eligible schemes first */}
      <DocumentChecker
        profile={profile}
        schemes={results.filter((r) => r.group === 'eligible').map((r) => r.scheme).concat(results.filter((r) => r.group !== 'eligible').map((r) => r.scheme))}
      />

      {/* Next Steps */}
      <section className="rounded-3xl border-2 border-[var(--border-subtle)] border-l-[6px] border-l-[#0b4f43] bg-[var(--bg-surface)] p-6 shadow-sm dark:border-l-[#28a389]">
        <h2 className="text-lg font-extrabold">{t('results.nextStepsTitle')}</h2>
        <ol className="mt-3 space-y-2.5 text-sm font-medium text-[var(--text-secondary)]">
          {(Array.isArray(t('results.nextStepsItems')) ? t('results.nextStepsItems') : []).map((step, i) => (
            <li key={i} className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0b4f43] text-xs font-extrabold text-white dark:bg-[#28a389] dark:text-black">
                {i + 1}
              </span>
              <span className="pt-0.5 leading-relaxed">{step}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
