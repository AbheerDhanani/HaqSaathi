import React from 'react';
import { X, ExternalLink, CheckCircle2, FileText, ShieldAlert, ClipboardList } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext.jsx';

export default function SchemeDetailModal({ item, onClose }) {
  const { t, pickLocalized } = useI18n();
  if (!item) return null;
  const { scheme, evaluation, deadline } = item;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scheme-detail-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border-2 border-[var(--border-strong)] border-t-[6px] border-t-[#0b4f43] bg-[var(--bg-surface)] p-6 shadow-2xl dark:border-t-[#28a389] sm:p-7">
        <div className="flex items-start justify-between gap-4 soft-divider border-b-2 pb-4">
          <div>
            <span className="inline-block rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1 text-xs font-extrabold">
              {scheme.level === 'central'
                ? t('results.card.central')
                : scheme.level === 'private'
                ? t('results.card.private')
                : `${t('results.card.state')} (${[].concat(scheme.state).join(', ')})`}{' '}
              • {scheme.ministry}
            </span>
            <h2 id="scheme-detail-title" className="mt-2.5 text-xl font-extrabold leading-snug sm:text-2xl">
              {pickLocalized(scheme.name)}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('app.close')}
            className="flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-page)] hover:border-[#0b4f43]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-4 text-sm font-medium leading-relaxed text-[var(--text-secondary)]">
          {pickLocalized(scheme.description)}
        </p>

        {/* Financial benefit */}
        <div className="mt-4 rounded-2xl border-2 border-[#0b4f43]/25 border-l-4 border-l-[#0b4f43] bg-[var(--bg-tint-teal)] p-4">
          <div className="text-xs font-extrabold uppercase tracking-wide text-[#0b4f43] dark:text-[#6ee7b7]">
            {scheme.benefit_type}
          </div>
          <p className="mt-1 text-base font-bold text-[var(--text-primary)]">
            {pickLocalized(scheme.benefit?.notes)}
          </p>
        </div>

        {/* Why match / Failed / Missing */}
        {evaluation.matchedReasons.length > 0 && (
          <div className="mt-5">
            <h3 className="text-sm font-extrabold">{t('results.card.whyMatch')}</h3>
            <ul className="mt-2 space-y-1.5 text-sm font-semibold">
              {evaluation.matchedReasons.map((r, i) => (
                <li key={i} className="flex items-start gap-2 text-[#15803d] dark:text-[#4ade80]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{pickLocalized(r.label)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {evaluation.failedConditions.length > 0 && (
          <div className="mt-5 rounded-2xl border-2 border-amber-500/40 bg-[var(--bg-tint-amber)] p-4">
            <h3 className="text-sm font-extrabold text-[#c25710] dark:text-[#fbbf24]">
              {evaluation.almostEligible ? t('results.card.missingCondition') : t('results.card.failedConditions')}
            </h3>
            <ul className="mt-2 space-y-1.5 text-sm font-semibold">
              {evaluation.failedConditions.map((r, i) => (
                <li key={i} className="flex items-start gap-2">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#c25710] dark:text-[#fbbf24]" aria-hidden="true" />
                  <span>{pickLocalized(r.label)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Documents required */}
        <div className="mt-5 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
          <h3 className="flex items-center gap-2 text-sm font-extrabold">
            <FileText className="h-4 w-4 text-[#0b4f43] dark:text-[#6ee7b7]" aria-hidden="true" />
            <span>{t('results.card.documents')}</span>
          </h3>
          <ul className="mt-2.5 space-y-1.5 text-sm font-medium text-[var(--text-primary)]">
            {(scheme.documents_required || []).map((doc, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#0b4f43] dark:bg-[#28a389]" />
                <span>{pickLocalized(doc)}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* How to apply */}
        <div className="mt-5">
          <h3 className="flex items-center gap-2 text-sm font-extrabold">
            <ClipboardList className="h-4 w-4 text-[#0b4f43] dark:text-[#6ee7b7]" aria-hidden="true" />
            <span>{t('results.card.howToApply')}</span>
          </h3>
          <p className="mt-1.5 text-sm font-medium leading-relaxed text-[var(--text-secondary)]">
            {pickLocalized(scheme.how_to_apply)}
          </p>
        </div>

        {/* Official links & verification */}
        <div className="soft-divider mt-6 border-t-2 pt-4 text-xs font-medium text-[var(--text-secondary)]">
          <div>
            {t('app.lastVerified')}: <strong className="text-[var(--text-primary)]">{scheme.last_verified_date}</strong> •{' '}
            {deadline.closeDate ? `Close date: ${deadline.closeDate}` : deadline.typicalWindow || t('app.checkOfficialPortal')}
          </div>
          <div className="mt-1.5 font-bold text-[#c25710] dark:text-[#fbbf24]">
            {t('app.confirmOfficial')}. {t('app.disclaimer')}
          </div>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <a
              href={scheme.official_url}
              target="_blank"
              rel="noopener noreferrer"
              className="crisp-btn-primary inline-flex min-h-[48px] items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-extrabold"
            >
              <span>{t('results.card.applyOfficial')}</span>
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
            </a>
            {(scheme.source_urls || []).map((u) => (
              <a
                key={u}
                href={u}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2 text-xs font-bold hover:border-[#0b4f43]"
              >
                <span className="max-w-[240px] truncate">{u}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
