import React, { useEffect, useRef, useState } from 'react';
import { ShieldCheck, Camera, Upload, CheckCircle2, AlertTriangle, XCircle, Loader2, RotateCcw, Lock, X, FileSearch, ImageIcon } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext.jsx';
import { apiFetch } from '../utils/api.js';
import { prepareDocumentImage } from '../utils/imageQuality.js';

export const DOC_TYPES = [
  'aadhaar',
  'income_certificate',
  'caste_certificate',
  'caste_validity',
  'domicile_certificate',
  'marksheet',
  'fee_receipt',
  'bank_passbook',
  'land_record',
  'disability_certificate',
  'ration_card',
  'photo',
  'other',
];

const STUDENT_FIRST = ['marksheet', 'income_certificate', 'caste_certificate', 'fee_receipt', 'domicile_certificate', 'bank_passbook', 'aadhaar'];
const FARMER_FIRST = ['land_record', 'bank_passbook', 'aadhaar', 'income_certificate', 'caste_certificate', 'ration_card'];

const VERDICT_STYLE = {
  ready: {
    Icon: CheckCircle2,
    cls: 'border-emerald-600/40 border-l-emerald-700 bg-emerald-50 text-emerald-950 dark:border-emerald-400/40 dark:border-l-emerald-400 dark:bg-emerald-950/40 dark:text-emerald-100',
  },
  needs_attention: {
    Icon: AlertTriangle,
    cls: 'border-amber-600/40 border-l-amber-600 bg-amber-50 text-amber-950 dark:border-amber-400/40 dark:border-l-amber-400 dark:bg-amber-950/40 dark:text-amber-100',
  },
  not_ready: {
    Icon: XCircle,
    cls: 'border-red-600/40 border-l-red-700 bg-red-50 text-red-950 dark:border-red-400/40 dark:border-l-red-400 dark:bg-red-950/40 dark:text-red-100',
  },
};
const SEVERITY_DOT = { high: 'bg-red-600', medium: 'bg-amber-500', low: 'bg-sky-500' };

// Shared styles, matching the eligibility form
const INPUT_CLASS =
  'mt-1.5 min-h-[48px] w-full rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2.5 text-base font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] focus:border-[#0b4f43] dark:focus:border-[#28a389]';
const HELP_CLASS = 'mt-1.5 text-xs font-medium text-[var(--text-secondary)]';

function StepLabel({ n, htmlFor, children }) {
  const Tag = htmlFor ? 'label' : 'span';
  return (
    <Tag htmlFor={htmlFor} className="flex items-center gap-2.5 text-sm font-extrabold text-[var(--text-primary)]">
      <span
        aria-hidden="true"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#c25710] text-xs font-extrabold text-white dark:bg-[#f08c3a] dark:text-black"
      >
        {n}
      </span>
      <span>{children}</span>
    </Tag>
  );
}

export default function DocumentChecker({ profile, schemes = [] }) {
  const { lang, t, pickLocalized } = useI18n();
  const [schemeId, setSchemeId] = useState('');
  const schemeName = (s) => (typeof pickLocalized === 'function' ? pickLocalized(s.name) : s.name?.[lang] || s.name?.en) || s.id;
  const occupation = profile?.occupation || 'student';
  const ordered = [...new Set([...(occupation === 'farmer' ? FARMER_FIRST : STUDENT_FIRST), ...DOC_TYPES])];
  const [docType, setDocType] = useState(ordered[0]);
  const [prepared, setPrepared] = useState(null);
  const [status, setStatus] = useState('idle'); // idle | preparing | ready | checking | done
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [compareName, setCompareName] = useState(Boolean(profile?.full_name));
  const fileRef = useRef(null);
  const cameraRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraOpen, setCameraOpen] = useState(false);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    setCameraOpen(false);
  };

  // Phones/tablets: the native camera via the file input. Laptops/desktops: a live webcam preview.
  const openCamera = async () => {
    const isTouch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
    if (isTouch || !navigator.mediaDevices?.getUserMedia) {
      cameraRef.current?.click();
      return;
    }
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play?.().catch(() => {});
        }
      });
    } catch (err) {
      setError(err?.name === 'NotAllowedError' ? t('docs.cameraBlocked') : t('docs.cameraMissing'));
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        stopCamera();
        if (blob) handleFile(new File([blob], 'camera-photo.jpg', { type: 'image/jpeg' }));
      },
      'image/jpeg',
      0.92
    );
  };

  useEffect(() => () => streamRef.current?.getTracks().forEach((tr) => tr.stop()), []);

  useEffect(() => setCompareName(Boolean(profile?.full_name)), [profile?.full_name]);

  const reset = () => {
    setPrepared(null);
    setResult(null);
    setError('');
    setStatus('idle');
    if (fileRef.current) fileRef.current.value = '';
    if (cameraRef.current) cameraRef.current.value = '';
  };

  const handleFile = async (file) => {
    setError('');
    setResult(null);
    if (!file) return;
    setStatus('preparing');
    try {
      const img = await prepareDocumentImage(file);
      setPrepared(img);
      setStatus('ready');
    } catch (err) {
      setPrepared(null);
      setStatus('idle');
      setError(t(`docs.fileErrors.${err.code || 'decode'}`));
    }
  };

  const handleCheck = async () => {
    if (!prepared) {
      setError(t('docs.fileErrors.none'));
      return;
    }
    setStatus('checking');
    setError('');
    try {
      const data = await apiFetch('/api/documents/check', {
        method: 'POST',
        timeoutMs: 60000,
        json: {
          image: prepared.dataUrl,
          expectedType: docType,
          lang,
          applicantName: compareName ? profile?.full_name || '' : '',
          schemeId: schemeId || undefined,
        },
      });
      setResult({ ...data, quality: prepared.quality });
      setStatus('done');
    } catch (err) {
      // The server could not be reached: still show the on-device photo checks.
      setResult({ aiChecked: false, notice: err.message, report: null, quality: prepared.quality, offline: true });
      setStatus('done');
    }
  };

  const qualityIssues = (result?.quality || prepared?.quality)?.checks || [];
  const report = result?.report;
  const verdict = report
    ? report.verdict
    : qualityIssues.some((c) => c.severity === 'high')
    ? 'not_ready'
    : qualityIssues.length
    ? 'needs_attention'
    : 'photo_ok'; // photo is fine, but the content was not read by AI
  const { Icon: VerdictIcon, cls: verdictCls } = VERDICT_STYLE[verdict === 'photo_ok' ? 'ready' : verdict] || VERDICT_STYLE.needs_attention;

  return (
    <section
      id="document-checker"
      aria-labelledby="document-checker-title"
      className="overflow-hidden rounded-3xl border-2 border-[var(--border-subtle)] border-t-[6px] border-t-[#c25710] bg-[var(--bg-surface)] shadow-sm dark:border-t-[#f08c3a]"
    >
      {/* Header band */}
      <div className="soft-divider flex items-start gap-4 border-b-2 bg-[var(--bg-tint-amber)] p-6">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#c25710] text-white dark:bg-[#f08c3a] dark:text-black">
          <FileSearch className="h-6 w-6" aria-hidden="true" />
        </div>
        <div>
          <h2 id="document-checker-title" className="text-xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-2xl">
            {t('docs.title')}
          </h2>
          <p className="mt-1 max-w-2xl text-sm font-medium leading-relaxed text-[var(--text-secondary)]">{t('docs.subtitle')}</p>
        </div>
      </div>

      <div className="space-y-6 p-6 sm:p-8">
        {/* Step 1: scheme / portal */}
        <div>
          <StepLabel n={1} htmlFor="doc-scheme">{t('docs.forScheme')}</StepLabel>
          <select
            id="doc-scheme"
            value={schemeId}
            onChange={(e) => {
              setSchemeId(e.target.value);
              setResult(null);
              if (prepared) setStatus('ready');
            }}
            className={INPUT_CLASS}
          >
            <option value="">{t('docs.anyScheme')}</option>
            <optgroup label={t('docs.portalsGroup')}>
              <option value="portal:mahadbt">{t('docs.portals.mahadbt')}</option>
              <option value="portal:nsp">{t('docs.portals.nsp')}</option>
              <option value="portal:private">{t('docs.portals.private')}</option>
            </optgroup>
            {schemes.length > 0 && (
              <optgroup label={t('docs.schemesGroup')}>
                {schemes.map((s) => (
                  <option key={s.id} value={s.id}>{schemeName(s)}{s.level === 'private' ? ` (${t('results.card.private')})` : ''}</option>
                ))}
              </optgroup>
            )}
          </select>
          <p className={HELP_CLASS}>{t('docs.forSchemeHelp')}</p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Step 2: document type */}
          <div>
            <StepLabel n={2} htmlFor="doc-type">{t('docs.whichDoc')}</StepLabel>
            <select
              id="doc-type"
              value={docType}
              onChange={(e) => {
                setDocType(e.target.value);
                setResult(null);
                if (prepared) setStatus('ready');
              }}
              className={INPUT_CLASS}
            >
              {ordered.map((d) => (
                <option key={d} value={d}>{t(`docs.types.${d}`)}</option>
              ))}
            </select>
            {docType === 'aadhaar' && (
              <p className="mt-2 flex items-start gap-1.5 rounded-lg border-2 border-[#0b4f43]/25 bg-[var(--bg-tint-teal)] px-3 py-2 text-xs font-bold text-[#0b4f43] dark:border-[#28a389]/40 dark:text-[#6ee7b7]">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t('docs.maskedTip')}</span>
              </p>
            )}
          </div>

          {/* Step 3: photo */}
          <div>
            <StepLabel n={3}>{t('docs.addPhoto')}</StepLabel>
            <div className="mt-1.5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={openCamera}
                className="inline-flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-xl border-2 border-[#c25710] bg-[#c25710] px-3 py-2 text-sm font-extrabold text-white shadow-[0_3px_0_0_rgba(122,52,8,0.35)] hover:border-[#a3480c] hover:bg-[#a3480c] dark:border-[#f08c3a] dark:bg-[#f08c3a] dark:text-black sm:flex-row sm:gap-2"
              >
                <Camera className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{t('docs.takePhoto')}</span>
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm font-extrabold text-[var(--text-primary)] hover:border-[#c25710] sm:flex-row sm:gap-2"
              >
                <Upload className="h-5 w-5 shrink-0 text-[#c25710] dark:text-[#fbbf24]" aria-hidden="true" />
                <span>{t('docs.choosePhoto')}</span>
              </button>
            </div>
            <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/*" className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />
            <p className={HELP_CLASS}>{t('docs.photoHelp')}</p>
          </div>
        </div>

        {cameraOpen && (
          <div className="overflow-hidden rounded-2xl border-2 border-[#c25710] bg-black dark:border-[#f08c3a]">
            <video ref={videoRef} playsInline muted className="max-h-[420px] w-full object-contain" />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-[#c25710]/40 bg-[var(--bg-surface)] p-3">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">{t('docs.cameraHelp')}</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 text-sm font-bold hover:border-[var(--border-strong)]"
                >
                  <X className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t('docs.cameraCancel')}</span>
                </button>
                <button
                  type="button"
                  onClick={capturePhoto}
                  className="crisp-btn-primary inline-flex min-h-[48px] items-center gap-2 rounded-xl px-5 text-sm font-extrabold"
                >
                  <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t('docs.cameraCapture')}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {status === 'preparing' && (
          <p role="status" className="flex items-center gap-2 rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-3 text-sm font-bold">
            <Loader2 className="h-4 w-4 shrink-0 text-[#c25710] dark:text-[#fbbf24]" aria-hidden="true" />
            <span>{t('docs.preparing')}</span>
          </p>
        )}

        {!prepared && status !== 'preparing' && !cameraOpen && (
          <div className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-page)] px-5 py-5 text-sm font-semibold text-[var(--text-secondary)]">
            <ImageIcon className="h-8 w-8 shrink-0 text-[var(--border-strong)]" aria-hidden="true" />
            <span className="flex items-start gap-1.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t('docs.privacy')}</span>
            </span>
          </div>
        )}

        {prepared && (
          <div className="grid grid-cols-1 gap-5 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 sm:grid-cols-[minmax(0,220px)_1fr]">
            <div className="overflow-hidden rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-subtle)]">
              <img src={prepared.dataUrl} alt={t('docs.previewAlt')} className="max-h-72 w-full object-contain" />
            </div>
            <div className="flex flex-col justify-center space-y-3">
              {profile?.full_name && (
                <label className="flex min-h-[50px] cursor-pointer items-center gap-3 rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold hover:border-[#0b4f43]">
                  <input type="checkbox" checked={compareName} onChange={(e) => setCompareName(e.target.checked)} className="h-5 w-5 shrink-0 accent-[#0b4f43]" />
                  <span>{t('docs.compareName').replace('{name}', profile.full_name)}</span>
                </label>
              )}
              <button
                type="button"
                onClick={handleCheck}
                disabled={status === 'checking'}
                className="crisp-btn-primary inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-xl px-5 text-base font-extrabold disabled:opacity-70"
              >
                {status === 'checking' ? <Loader2 className="h-5 w-5 shrink-0" aria-hidden="true" /> : <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />}
                <span>{status === 'checking' ? t('docs.checking') : t('docs.checkBtn')}</span>
              </button>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={reset}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('docs.tryAnother')}</span>
                </button>
              </div>
              <p className="flex items-start gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t('docs.privacy')}</span>
              </p>
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-xl border-2 border-red-600/40 border-l-[6px] border-l-red-700 bg-red-50 p-3.5 text-sm font-bold text-red-900 dark:border-red-400/40 dark:border-l-red-400 dark:bg-red-950/40 dark:text-red-100">
            {error}
          </p>
        )}

        {status === 'done' && result && (
          <div className="soft-divider space-y-4 border-t-2 pt-6" aria-live="polite">
            <div className={`flex items-start gap-3 rounded-2xl border-2 border-l-[6px] p-4 ${verdictCls}`}>
              <VerdictIcon className="mt-0.5 h-7 w-7 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-lg font-extrabold">{t(`docs.verdict.${verdict}`)}</p>
                {report?.summary && <p className="mt-1 text-sm font-medium">{report.summary}</p>}
                {report && !report.matchesExpected && report.isDocument && (
                  <p className="mt-1.5 text-sm font-bold">
                    {t('docs.wrongType').replace('{detected}', t(`docs.types.${report.detectedType}`)).replace('{expected}', t(`docs.types.${docType}`))}
                  </p>
                )}
              </div>
            </div>

            {report?.schemeFit && report.schemeFit !== 'not_checked' && (
              <div
                className={`rounded-2xl border-2 border-l-[6px] p-4 ${
                  report.schemeFit === 'valid'
                    ? VERDICT_STYLE.ready.cls
                    : report.schemeFit === 'not_valid'
                    ? VERDICT_STYLE.not_ready.cls
                    : VERDICT_STYLE.needs_attention.cls
                }`}
              >
                <p className="text-sm font-extrabold">
                  {t(`docs.schemeFit.${report.schemeFit}`).replace('{scheme}', report.schemeName || '')}
                </p>
                {report.schemeFitReason && <p className="mt-1 text-sm font-medium">{report.schemeFitReason}</p>}
              </div>
            )}

            {report && (
              <dl className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
                {[
                  ['readability', t(`docs.readability.${report.readability}`)],
                  ['name', t(`docs.nameCheck.${report.nameCheck}`)],
                  ['expiry', t(`docs.expiry.${report.expiry}`)],
                  ['type', t(`docs.types.${report.detectedType}`)],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-page)] p-3">
                    <dt className="font-bold uppercase tracking-wide text-[var(--text-secondary)]">{t(`docs.labels.${k}`)}</dt>
                    <dd className="mt-1 text-sm font-extrabold text-[var(--text-primary)]">{v}</dd>
                  </div>
                ))}
              </dl>
            )}

            {(report?.issues?.length > 0 || qualityIssues.length > 0) && (
              <div className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
                <h3 className="text-sm font-extrabold">{t('docs.issuesTitle')}</h3>
                <ul className="mt-3 space-y-2.5">
                  {qualityIssues.map((c) => (
                    <li key={c.id} className="flex gap-2.5 text-sm font-medium">
                      <span aria-hidden="true" className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${SEVERITY_DOT[c.severity]}`} />
                      <span>{t(`docs.quality.${c.id}`)}</span>
                    </li>
                  ))}
                  {(report?.issues || []).map((i, idx) => (
                    <li key={idx} className="flex gap-2.5 text-sm">
                      <span aria-hidden="true" className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${SEVERITY_DOT[i.severity]}`} />
                      <span>
                        <span className="font-bold">{i.message}</span>
                        {i.fix && <span className="mt-0.5 block font-medium text-[var(--text-secondary)]">{i.fix}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {report?.missingFields?.length > 0 && (
              <p className="rounded-xl border-2 border-amber-500/40 bg-[var(--bg-tint-amber)] p-3 text-sm">
                <span className="font-extrabold">{t('docs.missingFields')}: </span>
                <span className="font-medium">{report.missingFields.join(', ')}</span>
              </p>
            )}
            {report?.tips?.length > 0 && (
              <ul className="list-disc space-y-1 pl-5 text-sm font-medium text-[var(--text-secondary)]">
                {report.tips.map((tip, i) => <li key={i}>{tip}</li>)}
              </ul>
            )}
            {!result.aiChecked && (
              <p className="rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-xs font-bold">
                {result.notice || t('docs.photoOnly')}
              </p>
            )}
            <p className="text-xs font-medium text-[var(--text-secondary)]">{t('docs.disclaimer')}</p>
          </div>
        )}
      </div>
    </section>
  );
}
