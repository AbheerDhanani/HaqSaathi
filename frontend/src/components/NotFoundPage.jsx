import React from 'react';
import { Home } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext.jsx';

export default function NotFoundPage({ onGoHome }) {
  const { t } = useI18n();
  return (
    <div className="mx-auto my-8 max-w-lg rounded-3xl border-2 border-[var(--border-subtle)] border-t-[6px] border-t-[#c25710] bg-[var(--bg-surface)] p-8 text-center shadow-sm">
      <div className="text-5xl font-extrabold text-[var(--text-secondary)]">404</div>
      <h1 className="mt-3 text-2xl font-extrabold">{t('app.notFoundTitle')}</h1>
      <p className="mt-2 text-sm font-medium text-[var(--text-secondary)]">{t('app.notFoundBody')}</p>
      <button
        type="button"
        onClick={onGoHome}
        className="crisp-btn-primary mt-6 inline-flex min-h-[48px] items-center gap-2 rounded-2xl px-6 py-2.5 text-sm font-extrabold"
      >
        <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{t('app.returnHome')}</span>
      </button>
    </div>
  );
}
