import React, { useState, useMemo, useRef } from 'react';
import {
  Mic,
  MicOff,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Loader2,
  GraduationCap,
  Sprout,
  Users,
  ShieldCheck,
} from 'lucide-react';
import { apiFetch } from '../utils/api.js';
import { parseProfileText } from '@engine/profileText.js';
import { useI18n } from '../i18n/I18nContext.jsx';
import { INDIAN_STATES_AND_UTS, MAHARASHTRA_DISTRICTS } from '../utils/states.js';
import {
  isSpeechRecognitionSupported,
  parseSpokenProfile,
  startVoiceRecognition,
  startRecording,
  isRecordingSupported,
} from '../utils/voice.js';

const LANG_FROM_FIELD = { en: 'en', hi: 'hi', mr: 'mr' };

// Indian-style rupee formatting: 150000 -> "₹1,50,000 (1.5 lakh)"
function formatRupees(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return '';
  const grouped = n.toLocaleString('en-IN');
  const words = n >= 1e7 ? `${+(n / 1e7).toFixed(2)} crore` : n >= 1e5 ? `${+(n / 1e5).toFixed(2)} lakh` : `${+(n / 1e3).toFixed(1)} thousand`;
  return `₹${grouped} (${words})`;
}

// Shared field styles — one place so every input, select and checkbox row looks the same.
const INPUT_CLASS =
  'mt-1.5 min-h-[48px] w-full rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2.5 text-base font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] focus:border-[#0b4f43] dark:focus:border-[#28a389]';
const LABEL_CLASS = 'block text-sm font-bold text-[var(--text-primary)]';
const HELP_CLASS = 'mt-1.5 text-xs font-medium text-[var(--text-secondary)]';
const ERROR_CLASS = 'mt-1.5 flex items-center gap-1 text-xs font-bold text-red-700 dark:text-red-400';
const CHECKBOX_CLASS = 'h-5 w-5 shrink-0 accent-[#0b4f43]';
const CHECK_ROW_CLASS =
  'flex min-h-[50px] cursor-pointer items-center gap-3 rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2.5 text-sm font-semibold hover:border-[#0b4f43] dark:hover:border-[#28a389]';
const SECTION_CLASS = 'rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-5';
const CHIP_ON = 'border-[#0b4f43] bg-[#0b4f43] text-white dark:border-[#28a389] dark:bg-[#28a389] dark:text-black';
const CHIP_OFF = 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:border-[#0b4f43] dark:hover:border-[#28a389]';

function FieldError({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className={ERROR_CLASS}>
      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

function CheckRow({ checked, onChange, label, help, small = false }) {
  return (
    <label
      className={`flex min-h-[50px] cursor-pointer items-start gap-3 rounded-xl border-2 px-4 py-3 ${small ? 'text-xs font-semibold' : 'text-sm font-semibold'} ${
        checked
          ? 'border-[#0b4f43] bg-[var(--bg-tint-teal)] dark:border-[#28a389]'
          : 'border-[var(--border-subtle)] bg-[var(--bg-page)] hover:border-[var(--border-strong)]'
      }`}
    >
      <input type="checkbox" checked={Boolean(checked)} onChange={(e) => onChange(e.target.checked)} className={`mt-0.5 ${CHECKBOX_CLASS}`} />
      <span>
        {label}
        {help && <span className="mt-0.5 block text-xs font-medium text-[var(--text-secondary)]">{help}</span>}
      </span>
    </label>
  );
}

function ChoiceButtons({ id, value, options, onChange, invalid }) {
  return (
    <div role="radiogroup" aria-labelledby={id} className={`mt-1.5 grid gap-2 ${options.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
      {options.map((opt) => (
        <button
          key={opt.id}
          type="button"
          role="radio"
          aria-checked={value === opt.id}
          onClick={() => onChange(opt.id)}
          className={`min-h-[48px] rounded-xl border-2 px-3 py-2 text-sm font-extrabold ${
            value === opt.id
              ? CHIP_ON
              : `${invalid ? 'border-red-600 bg-[var(--bg-page)] text-[var(--text-primary)]' : CHIP_OFF}`
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export const DEFAULT_PROFILE = {
  full_name: '',
  age: '',
  gender: '', // asked explicitly, no silent default
  state: 'Maharashtra',
  district: '',
  taluka: '',
  occupation: 'student',
  annual_income: '',
  caste: 'General',
  disability_status: 'no',
  disability_type: '',
  disability_percentage: '',
  has_udid: 'unknown',
  // Student fields
  education_level: 'ug',
  study_year: '1',
  course_stream: 'general',
  last_exam_percentage: '',
  last_exam_percentile: '',
  institution_type: 'government',
  hostel_status: 'day_scholar',
  is_minority: false,
  existing_scholarship: false,
  ward_of_ex_serviceman: false,
  ward_of_registered_labourer: false,
  is_orphan_or_covid_ward: false,
  is_single_girl_child: false,
  qualified_nmms_exam: false,
  in_notified_top_class_school: false,
  // Household
  is_bpl: false,
  is_widow: false,
  // Farmer fields
  owns_land: true,
  tenant_farmer: false,
  land_size_hectares: '',
  has_aadhaar_bank: true,
  has_land_records: true,
  has_farmer_id: false,
  is_fisher: false,
  // PM-KISAN exclusions
  is_income_tax_payer: false,
  is_institutional_landholder: false,
  is_pensioner_10k_plus: false,
  is_registered_professional: false,
  holds_constitutional_post: false,
  crop_types: ['foodgrains'],
  irrigation_status: 'rainfed',
  farmer_needs: ['income_support'],
  consent: false,
};

export default function EligibilityForm({ initialProfile, onSubmit }) {
  const { lang, t, setLang } = useI18n();
  const [quickText, setQuickText] = useState('');
  const [quickBusy, setQuickBusy] = useState(false);
  const [quickMsg, setQuickMsg] = useState({ type: '', text: '' });
  const [landUnit, setLandUnit] = useState('acre');
  const [landInput, setLandInput] = useState(() => {
    const ha = Number(initialProfile?.land_size_hectares);
    return Number.isFinite(ha) && ha > 0 ? String(Math.round((ha / 0.4047) * 100) / 100) : '';
  });
  const [form, setForm] = useState(() => ({ ...DEFAULT_PROFILE, ...(initialProfile || {}) }));
  const [stepIndex, setStepIndex] = useState(0);
  const [errors, setErrors] = useState({});
  const [listening, setListening] = useState(false);
  const [voiceFeedback, setVoiceFeedback] = useState('');

  const steps = useMemo(() => {
    const list = ['basic', 'category'];
    if (form.occupation === 'student' || form.occupation === 'both') list.push('student');
    if (form.occupation === 'farmer' || form.occupation === 'both') list.push('farmer');
    list.push('consent');
    return list;
  }, [form.occupation]);

  const currentStep = steps[Math.min(stepIndex, steps.length - 1)];

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const toggleArrayField = (field, item) => {
    setForm((prev) => {
      const cur = Array.isArray(prev[field]) ? prev[field] : [];
      return {
        ...prev,
        [field]: cur.includes(item) ? cur.filter((x) => x !== item) : [...cur, item],
      };
    });
  };

  // Applies parsed fields to the form and reports which ones were filled.
  const applyPatch = (patch) => {
    const { preferred_language: prefLang, ...fields } = patch;
    setForm((prev) => ({ ...prev, ...fields }));
    if (fields.land_size_hectares !== undefined) {
      setLandUnit('hectare');
      setLandInput(String(fields.land_size_hectares));
    }
    setErrors({});
    if (prefLang && LANG_FROM_FIELD[prefLang] && typeof setLang === 'function') setLang(prefLang);
    return Object.keys(fields).length + (prefLang ? 1 : 0);
  };

  const handleQuickFill = async (e) => {
    e?.preventDefault?.();
    const text = quickText.trim();
    if (!text) {
      setQuickMsg({ type: 'error', text: t('form.quickFill.empty') });
      return;
    }
    setQuickBusy(true);
    setQuickMsg({ type: '', text: '' });
    let fields;
    let usedAi = false;
    try {
      const data = await apiFetch('/api/profile/parse', { method: 'POST', json: { text, lang }, timeoutMs: 20000 });
      fields = data.fields || {};
      usedAi = Boolean(data.usedGemini);
    } catch (err) {
      if (err.status === 400) {
        setQuickMsg({ type: 'error', text: err.message });
        setQuickBusy(false);
        return;
      }
      fields = parseProfileText(text); // offline / server unreachable: parse on the device
    }
    const count = applyPatch(fields);
    setQuickMsg(
      count
        ? { type: 'ok', text: t('form.quickFill.filled').replace('{count}', count) + (usedAi ? '' : ` ${t('form.quickFill.basic')}`) }
        : { type: 'error', text: t('form.quickFill.nothing') }
    );
    setQuickBusy(false);
  };

  const voiceRef = useRef(null);

  const voiceErrorText = (code) => t(`form.voiceErrors.${code}`, t('form.voiceErrors.generic'));

  const applyVoiceResult = (transcript, fields) => {
    if (transcript) setQuickText(transcript);
    const count = applyPatch(fields || {});
    setVoiceFeedback(
      count
        ? `${t('form.voiceParsed')}: "${transcript}" (${t('form.quickFill.filled').replace('{count}', count)})`
        : `${t('form.voiceNothing')}${transcript ? `: "${transcript}"` : ''}`
    );
  };

  // Browser speech recognition (fallback when the AI reader is not available).
  const startBrowserSpeech = () => {
    if (!isSpeechRecognitionSupported()) {
      setVoiceFeedback(t('form.voiceUnsupported'));
      setListening(false);
      return;
    }
    setListening(true);
    setVoiceFeedback(t('form.voiceListening'));
    voiceRef.current = startVoiceRecognition({
      lang,
      onResult: async (transcript) => {
        let fields = { ...parseSpokenProfile(transcript), ...parseProfileText(transcript) };
        try {
          const data = await apiFetch('/api/profile/parse', { method: 'POST', json: { text: transcript, lang }, timeoutMs: 20000 });
          fields = { ...fields, ...(data.fields || {}) };
        } catch {
          /* keep the on-device result */
        }
        applyVoiceResult(transcript, fields);
      },
      onError: (code) => {
        setVoiceFeedback(voiceErrorText(code === 'service-not-allowed' ? 'not-allowed' : code));
        setListening(false);
      },
      onEnd: () => setListening(false),
    });
  };

  const handleVoiceFill = async () => {
    if (listening) {
      voiceRef.current?.stop?.();
      return;
    }
    if (!isRecordingSupported()) {
      startBrowserSpeech();
      return;
    }
    setListening(true);
    setVoiceFeedback(t('form.voiceRecording'));
    voiceRef.current = await startRecording({
      onError: (code) => {
        setListening(false);
        setVoiceFeedback(voiceErrorText(code));
      },
      onDone: async (wav) => {
        setListening(false);
        setVoiceFeedback(t('form.voiceProcessing'));
        try {
          const data = await apiFetch('/api/profile/voice', { method: 'POST', json: { audio: wav, lang }, timeoutMs: 40000 });
          applyVoiceResult(data.transcript || '', data.fields || {});
        } catch (err) {
          if (err.status === 503) {
            startBrowserSpeech(); // no AI key on the server: use the browser's own recogniser
            return;
          }
          setVoiceFeedback(err.message || voiceErrorText('generic'));
        }
      },
    });
    if (!voiceRef.current) setListening(false);
  };

  const validateStep = () => {
    const nextErrors = {};
    if (currentStep === 'basic') {
      if (!form.age || Number(form.age) < 5 || Number(form.age) > 100) {
        nextErrors.age = t('form.errors.invalidAge');
      }
      if (!form.state) nextErrors.state = t('form.errors.requiredField');
      if (!form.gender) nextErrors.gender = t('form.errors.genderRequired');
      if (form.full_name && !/^[\p{L}\p{M} .'-]{2,80}$/u.test(form.full_name.trim())) {
        nextErrors.full_name = t('form.errors.invalidName');
      }
    }
    if (currentStep === 'category') {
      if (form.annual_income === '' || Number(form.annual_income) < 0) {
        nextErrors.annual_income = t('form.errors.invalidIncome');
      }
      if (form.disability_status === 'yes' && form.disability_percentage !== '' &&
          (Number(form.disability_percentage) < 1 || Number(form.disability_percentage) > 100)) {
        nextErrors.disability_percentage = t('form.errors.invalidPercent');
      }
    }
    if (currentStep === 'student') {
      const pct = form.last_exam_percentage;
      if (pct !== '' && (Number(pct) < 0 || Number(pct) > 100)) nextErrors.last_exam_percentage = t('form.errors.invalidPercent');
    }
    if (currentStep === 'farmer' && form.owns_land && landInput !== '' && !(Number(landInput) > 0)) {
      nextErrors.land_size_hectares = t('form.errors.invalidLand');
    }
    if (currentStep === 'consent') {
      if (!form.consent) nextErrors.consent = t('form.errors.consentRequired');
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleNext = () => {
    if (!validateStep()) return;
    if (stepIndex < steps.length - 1) {
      setStepIndex((i) => i + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      onSubmit(form);
    }
  };

  const handleBack = () => {
    setStepIndex((i) => Math.max(0, i - 1));
  };

  const safeStepIndex = Math.min(stepIndex, steps.length - 1);
  const progressPct = Math.round(((safeStepIndex + 1) / steps.length) * 100);

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-16">
      {/* Main Form Container */}
      <div className="overflow-hidden rounded-3xl border-2 border-[var(--border-subtle)] border-t-[6px] border-t-[#0b4f43] bg-[var(--bg-surface)] shadow-sm dark:border-t-[#28a389]">
        {/* Top Header Band */}
        <div className="soft-divider border-b-2 bg-[var(--bg-subtle)] p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-block rounded-full bg-[#0b4f43] px-3 py-1 text-xs font-extrabold text-white dark:bg-[#28a389] dark:text-black">
                {safeStepIndex + 1} / {steps.length} • {t(`form.stepLabels.${currentStep}`)}
              </span>
              <h1 className="mt-2 text-2xl font-extrabold text-[var(--text-primary)] sm:text-3xl">
                {t('form.title')}
              </h1>
              <p className="mt-1 text-sm font-medium text-[var(--text-secondary)]">
                {t('form.subtitle')}
              </p>
            </div>

            <button
              type="button"
              onClick={handleVoiceFill}
              aria-pressed={listening}
              className={`inline-flex min-h-[50px] items-center gap-2 rounded-2xl border-2 px-5 py-2.5 text-sm font-extrabold ${
                listening
                  ? 'border-rose-700 bg-rose-600 text-white'
                  : 'border-[#0b4f43] bg-[var(--bg-surface)] text-[#0b4f43] hover:bg-[#0b4f43] hover:text-white dark:border-[#28a389] dark:text-[#6ee7b7] dark:hover:bg-[#28a389] dark:hover:text-black'
              }`}
            >
              {listening ? <MicOff className="h-5 w-5" aria-hidden="true" /> : <Mic className="h-5 w-5" aria-hidden="true" />}
              <span>{listening ? t('form.voiceStopBtn') : t('form.voiceFillBtn')}</span>
            </button>
          </div>

          {voiceFeedback && (
            <div
              role="status"
              className="mt-4 rounded-xl border-2 border-[#c25710]/40 bg-[var(--bg-tint-amber)] px-4 py-3 text-sm font-bold text-[var(--text-primary)]"
            >
              {voiceFeedback}
            </div>
          )}

          {/* Quick Fill: type one sentence, we fill the form */}
          <form
            onSubmit={handleQuickFill}
            className="mt-5 rounded-2xl border-2 border-[#c25710]/35 border-l-[6px] border-l-[#c25710] bg-[var(--bg-tint-amber)] p-4 dark:border-[#f08c3a]/40 dark:border-l-[#f08c3a]"
          >
            <label htmlFor="quick-fill" className="flex items-center gap-2 text-sm font-extrabold text-[var(--text-primary)]">
              <Sparkles className="h-4 w-4 shrink-0 text-[#c25710] dark:text-[#fbbf24]" aria-hidden="true" />
              <span>{t('form.quickFill.title')}</span>
            </label>
            <div className="mt-2.5 flex flex-col gap-2.5 sm:flex-row">
              <input
                id="quick-fill"
                type="text"
                value={quickText}
                maxLength={1000}
                onChange={(e) => setQuickText(e.target.value)}
                placeholder={t('form.quickFill.placeholder')}
                className="min-h-[50px] min-w-0 flex-1 rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-base font-medium hover:border-[var(--border-strong)] focus:border-[#c25710] dark:focus:border-[#f08c3a]"
              />
              <button
                type="submit"
                disabled={quickBusy}
                className="inline-flex min-h-[50px] shrink-0 items-center justify-center gap-2 rounded-xl border-2 border-[#c25710] bg-[#c25710] px-5 text-sm font-extrabold text-white shadow-[0_3px_0_0_rgba(122,52,8,0.35)] hover:border-[#a3480c] hover:bg-[#a3480c] disabled:opacity-70 dark:border-[#f08c3a] dark:bg-[#f08c3a] dark:text-black"
              >
                {quickBusy ? <Loader2 className="h-4 w-4 shrink-0" aria-hidden="true" /> : <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />}
                <span>{t('form.quickFill.button')}</span>
              </button>
            </div>
            <p className={HELP_CLASS}>{t('form.quickFill.help')}</p>
            {quickMsg.text && (
              <p
                role="status"
                className={`mt-2 rounded-lg border-2 px-3 py-2 text-xs font-bold ${
                  quickMsg.type === 'error'
                    ? 'border-red-500/50 bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200'
                    : 'border-emerald-600/40 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                }`}
              >
                {quickMsg.text}
              </p>
            )}
          </form>

          {/* Static Progress Bar + Step Chips */}
          <div className="mt-5">
            <div
              className="h-2.5 w-full overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progressPct}
            >
              <div className="h-full bg-[#0b4f43] dark:bg-[#28a389]" style={{ width: `${progressPct}%` }} />
            </div>

            <ol className="mt-3 flex flex-wrap gap-2" aria-label="Form progress">
              {steps.map((st, idx) => {
                const isActive = idx === safeStepIndex;
                const isDone = idx < safeStepIndex;
                return (
                  <li
                    key={st}
                    aria-current={isActive ? 'step' : undefined}
                    className={`flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold ${
                      isActive
                        ? 'border-[#0b4f43] bg-[#0b4f43] text-white dark:border-[#28a389] dark:bg-[#28a389] dark:text-black'
                        : isDone
                        ? 'border-[#15803d]/40 bg-[var(--bg-tint-teal)] text-[#0b4f43] dark:text-[#6ee7b7]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {isDone ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : <span>{idx + 1}.</span>}
                    <span>{t(`form.stepLabels.${st}`)}</span>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>

        {/* Form Body */}
        <div className="p-6 sm:p-8">
        <div className="space-y-6">
          {currentStep === 'basic' && (
            <>
              <div>
                <span className="block text-base font-extrabold text-[var(--text-primary)]">{t('form.occupation')}</span>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {[
                    { id: 'student', label: t('form.occupationStudent'), Icon: GraduationCap },
                    { id: 'farmer', label: t('form.occupationFarmer'), Icon: Sprout },
                    { id: 'both', label: t('form.occupationBoth'), Icon: Users },
                  ].map(({ id, label, Icon }) => {
                    const selected = form.occupation === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => updateField('occupation', id)}
                        aria-pressed={selected}
                        className={`flex min-h-[68px] items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left ${
                          selected ? CHIP_ON : CHIP_OFF
                        }`}
                      >
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                            selected ? 'bg-white/20 text-current' : 'bg-[var(--bg-tint-teal)] text-[#0b4f43] dark:text-[#6ee7b7]'
                          }`}
                        >
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="text-sm font-extrabold">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="full_name" className={LABEL_CLASS}>
                    {t('form.fullName')}
                  </label>
                  <input
                    id="full_name"
                    type="text"
                    value={form.full_name}
                    autoComplete="name"
                    maxLength={80}
                    onChange={(e) => updateField('full_name', e.target.value)}
                    placeholder={t('form.fullNamePlaceholder')}
                    className={INPUT_CLASS}
                  />
                  <p className={HELP_CLASS}>{t('form.fullNameHelp')}</p>
                  <FieldError>{errors.full_name}</FieldError>
                </div>

                <div>
                  <label htmlFor="age" className={LABEL_CLASS}>
                    {t('form.age')} *
                  </label>
                  <input
                    id="age"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={3}
                    value={form.age}
                    onChange={(e) => updateField('age', e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder={t('form.agePlaceholder')}
                    className={INPUT_CLASS}
                  />
                  <FieldError>{errors.age}</FieldError>
                </div>

                <div>
                  <span id="gender-label" className={LABEL_CLASS}>
                    {t('form.gender')} *
                  </span>
                  <ChoiceButtons
                    id="gender-label"
                    value={form.gender}
                    invalid={Boolean(errors.gender)}
                    onChange={(v) => updateField('gender', v)}
                    options={[
                      { id: 'male', label: t('form.male') },
                      { id: 'female', label: t('form.female') },
                      { id: 'other', label: t('form.other') },
                    ]}
                  />
                  <FieldError>{errors.gender}</FieldError>
                </div>

                <div>
                  <label htmlFor="state" className={LABEL_CLASS}>
                    {t('form.state')} *
                  </label>
                  <select
                    id="state"
                    value={form.state}
                    onChange={(e) => updateField('state', e.target.value)}
                    className={INPUT_CLASS}
                  >
                    <option value="">{t('form.selectState')}</option>
                    {INDIAN_STATES_AND_UTS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="district" className={LABEL_CLASS}>
                    {t('form.district')}
                  </label>
                  <input
                    id="district"
                    list="mh-districts"
                    type="text"
                    value={form.district}
                    onChange={(e) => updateField('district', e.target.value)}
                    placeholder={t('form.districtPlaceholder')}
                    className={INPUT_CLASS}
                  />
                  {form.state === 'Maharashtra' && (
                    <datalist id="mh-districts">
                      {MAHARASHTRA_DISTRICTS.map((d) => (
                        <option key={d} value={d} />
                      ))}
                    </datalist>
                  )}
                </div>

                {(form.occupation === 'farmer' || form.occupation === 'both') && (
                  <div>
                    <label htmlFor="taluka" className={LABEL_CLASS}>
                      {t('form.taluka')}
                    </label>
                    <input
                      id="taluka"
                      type="text"
                      value={form.taluka}
                      onChange={(e) => updateField('taluka', e.target.value)}
                      placeholder={t('form.talukaPlaceholder')}
                      className={INPUT_CLASS}
                    />
                  </div>
                )}
              </div>
            </>
          )}

          {currentStep === 'category' && (
            <>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="annual_income" className={LABEL_CLASS}>
                    {t('form.annualIncome')} *
                  </label>
                  <input
                    id="annual_income"
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    value={form.annual_income}
                    onChange={(e) => updateField('annual_income', e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="180000"
                    className={INPUT_CLASS}
                  />
                  {formatRupees(form.annual_income) && (
                    <p className="mt-1.5 inline-block rounded-lg bg-[var(--bg-tint-teal)] px-2.5 py-1 text-sm font-extrabold text-[#0b4f43] dark:text-[#6ee7b7]">{formatRupees(form.annual_income)}</p>
                  )}
                  <p className={HELP_CLASS}>{t('form.annualIncomeHelp')}</p>
                  <FieldError>{errors.annual_income}</FieldError>
                </div>

                <div>
                  <label htmlFor="caste" className={LABEL_CLASS}>
                    {t('form.caste')}
                  </label>
                  <select
                    id="caste"
                    value={form.caste}
                    onChange={(e) => updateField('caste', e.target.value)}
                    className={INPUT_CLASS}
                  >
                    {['General', 'OBC', 'SC', 'ST', 'EWS', 'VJNT', 'SBC', 'EBC', 'DNT'].map((c) => (
                      <option key={c} value={c}>
                        {t(`form.casteOptions.${c}`)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className={SECTION_CLASS}>
                <span className={LABEL_CLASS}>{t('form.disabilityStatus')}</span>
                <div className="mt-2.5 flex flex-wrap gap-2.5">
                  {[
                    { id: 'no', label: t('form.pwdNo') },
                    { id: 'yes', label: t('form.pwdYes') },
                    { id: 'prefer_not_to_say', label: t('form.pwdPreferNot') },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateField('disability_status', opt.id)}
                      className={`min-h-[48px] rounded-xl border-2 px-5 py-2 text-sm font-extrabold ${
                        form.disability_status === opt.id ? CHIP_ON : CHIP_OFF
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {form.disability_status === 'yes' && (
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label htmlFor="disability_type" className="block text-xs font-bold text-[var(--text-primary)]">
                        {t('form.disabilityType')}
                      </label>
                      <select
                        id="disability_type"
                        value={form.disability_type}
                        onChange={(e) => updateField('disability_type', e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="">{t('form.select')}</option>
                        {['locomotor', 'visual', 'hearing', 'speech', 'intellectual', 'mental_illness', 'multiple', 'other'].map((d) => (
                          <option key={d} value={d}>{t(`form.disabilityTypes.${d}`)}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="disability_percentage" className="block text-xs font-bold text-[var(--text-primary)]">
                        {t('form.disabilityPercentage')}
                      </label>
                      <input
                        id="disability_percentage"
                        type="number"
                        min="1"
                        max="100"
                        value={form.disability_percentage}
                        onChange={(e) => updateField('disability_percentage', e.target.value)}
                        placeholder="40"
                        className={INPUT_CLASS}
                      />
                      <FieldError>{errors.disability_percentage}</FieldError>
                    </div>
                    <div>
                      <label htmlFor="has_udid" className="block text-xs font-bold text-[var(--text-primary)]">
                        {t('form.hasUdid')}
                      </label>
                      <select
                        id="has_udid"
                        value={form.has_udid}
                        onChange={(e) => updateField('has_udid', e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="yes">{t('form.yes')}</option>
                        <option value="no">{t('form.no')}</option>
                        <option value="unknown">{t('form.unknown')}</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                <span className={LABEL_CLASS}>{t('form.householdTitle')}</span>
                <CheckRow checked={form.is_bpl} onChange={(v) => updateField('is_bpl', v)} label={t('form.isBpl')} help={t('form.isBplHelp')} />
                {form.gender === 'female' && Number(form.age) >= 18 && (
                  <CheckRow checked={form.is_widow} onChange={(v) => updateField('is_widow', v)} label={t('form.isWidow')} />
                )}
              </div>
            </>
          )}

          {currentStep === 'student' && (
            <div className="space-y-4">
              <h2 className="text-lg font-extrabold text-[var(--text-primary)]">{t('form.studentSection')}</h2>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="education_level" className={LABEL_CLASS}>
                    {t('form.educationLevel')}
                  </label>
                  <select
                    id="education_level"
                    value={form.education_level}
                    onChange={(e) => updateField('education_level', e.target.value)}
                    className={INPUT_CLASS}
                  >
                    {['class_9_10', 'class_11_12', 'iti_diploma', 'ug', 'pg', 'phd', 'professional'].map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {t(`form.eduLevels.${lvl}`)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="course_stream" className={LABEL_CLASS}>
                    {t('form.courseStream')}
                  </label>
                  <select
                    id="course_stream"
                    value={form.course_stream}
                    onChange={(e) => updateField('course_stream', e.target.value)}
                    className={INPUT_CLASS}
                  >
                    {['general', 'science', 'engineering', 'medical', 'agriculture', 'other'].map((st) => (
                      <option key={st} value={st}>
                        {t(`form.streams.${st}`)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="last_exam_percentage" className={LABEL_CLASS}>
                    {t('form.lastExamPercent')}
                  </label>
                  <input
                    id="last_exam_percentage"
                    type="text"
                    inputMode="decimal"
                    maxLength={5}
                    value={form.last_exam_percentage}
                    onChange={(e) => updateField('last_exam_percentage', e.target.value.replace(/[^0-9.]/g, ''))}
                    placeholder="78.5"
                    className={INPUT_CLASS}
                  />
                  <FieldError>{errors.last_exam_percentage}</FieldError>
                </div>

                <div>
                  <label htmlFor="last_exam_percentile" className={LABEL_CLASS}>
                    {t('form.lastExamPercentile')}
                  </label>
                  <input
                    id="last_exam_percentile"
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={form.last_exam_percentile}
                    onChange={(e) => updateField('last_exam_percentile', e.target.value)}
                    placeholder="85"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label htmlFor="institution_type" className={LABEL_CLASS}>
                    {t('form.institutionType')}
                  </label>
                  <select
                    id="institution_type"
                    value={form.institution_type}
                    onChange={(e) => updateField('institution_type', e.target.value)}
                    className={INPUT_CLASS}
                  >
                    {['government', 'recognized_private', 'premier_notified', 'unrecognized'].map((it) => (
                      <option key={it} value={it}>
                        {t(`form.institutionOptions.${it}`)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="hostel_status" className={LABEL_CLASS}>
                    {t('form.hostelStatus')}
                  </label>
                  <select
                    id="hostel_status"
                    value={form.hostel_status}
                    onChange={(e) => updateField('hostel_status', e.target.value)}
                    className={INPUT_CLASS}
                  >
                    <option value="day_scholar">{t('form.dayScholar')}</option>
                    <option value="hosteller">{t('form.hosteller')}</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                <label className={CHECK_ROW_CLASS}>
                  <input
                    type="checkbox"
                    checked={Boolean(form.is_minority)}
                    onChange={(e) => updateField('is_minority', e.target.checked)}
                    className={CHECKBOX_CLASS}
                  />
                  <span>{t('form.isMinority')}</span>
                </label>

                <label className={CHECK_ROW_CLASS}>
                  <input
                    type="checkbox"
                    checked={Boolean(form.existing_scholarship)}
                    onChange={(e) => updateField('existing_scholarship', e.target.checked)}
                    className={CHECKBOX_CLASS}
                  />
                  <span>{t('form.existingScholarship')}</span>
                </label>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label className={`${CHECK_ROW_CLASS} text-xs`}>
                    <input
                      type="checkbox"
                      checked={Boolean(form.ward_of_ex_serviceman)}
                      onChange={(e) => updateField('ward_of_ex_serviceman', e.target.checked)}
                      className={CHECKBOX_CLASS}
                    />
                    <span>{t('form.wardOfExServiceman')}</span>
                  </label>
                  <label className={`${CHECK_ROW_CLASS} text-xs`}>
                    <input
                      type="checkbox"
                      checked={Boolean(form.is_orphan_or_covid_ward)}
                      onChange={(e) => updateField('is_orphan_or_covid_ward', e.target.checked)}
                      className={CHECKBOX_CLASS}
                    />
                    <span>{t('form.isOrphanOrCovidWard')}</span>
                  </label>
                </div>

                {form.gender === 'female' && (
                  <CheckRow checked={form.is_single_girl_child} onChange={(v) => updateField('is_single_girl_child', v)} label={t('form.isSingleGirlChild')} help={t('form.isSingleGirlChildHelp')} />
                )}
                {['class_9_10', 'class_11_12'].includes(form.education_level) && (
                  <>
                    <CheckRow checked={form.qualified_nmms_exam} onChange={(v) => updateField('qualified_nmms_exam', v)} label={t('form.qualifiedNmms')} help={t('form.qualifiedNmmsHelp')} />
                    <CheckRow checked={form.in_notified_top_class_school} onChange={(v) => updateField('in_notified_top_class_school', v)} label={t('form.topClassSchool')} />
                  </>
                )}
              </div>
            </div>
          )}

          {currentStep === 'farmer' && (
            <div className="space-y-4">
              <h2 className="text-lg font-extrabold text-[var(--text-primary)]">{t('form.farmerSection')}</h2>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <label className={CHECK_ROW_CLASS}>
                  <input
                    type="checkbox"
                    checked={Boolean(form.owns_land)}
                    onChange={(e) => updateField('owns_land', e.target.checked)}
                    className={CHECKBOX_CLASS}
                  />
                  <span>{t('form.ownsLand')}</span>
                </label>

                <label className={CHECK_ROW_CLASS}>
                  <input
                    type="checkbox"
                    checked={Boolean(form.tenant_farmer)}
                    onChange={(e) => updateField('tenant_farmer', e.target.checked)}
                    className={CHECKBOX_CLASS}
                  />
                  <span>{t('form.tenantFarmer')}</span>
                </label>

                {form.owns_land && (
                  <div>
                    <label htmlFor="land_size_hectares" className={LABEL_CLASS}>
                      {t('form.landSize')}
                    </label>
                    <div className="mt-1.5 flex gap-2">
                      <input
                        id="land_size_hectares"
                        type="text"
                        inputMode="decimal"
                        maxLength={8}
                        value={landInput}
                        onChange={(e) => {
                          const v = e.target.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
                          setLandInput(v);
                          const n = Number(v);
                          const ha = v === '' || !Number.isFinite(n) ? '' : landUnit === 'acre' ? Math.round(n * 0.4047 * 1000) / 1000 : landUnit === 'guntha' ? Math.round(n * 0.010117 * 1000) / 1000 : n;
                          updateField('land_size_hectares', ha === '' ? '' : String(ha));
                        }}
                        placeholder={landUnit === 'guntha' ? '40' : '2.5'}
                        className="min-h-[48px] w-full flex-1 rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2.5 text-base font-medium hover:border-[var(--border-strong)] focus:border-[#0b4f43] dark:focus:border-[#28a389]"
                      />
                      <select
                        aria-label={t('form.landUnit')}
                        value={landUnit}
                        onChange={(e) => {
                          const unit = e.target.value;
                          setLandUnit(unit);
                          const n = Number(landInput);
                          if (landInput !== '' && Number.isFinite(n)) {
                            const ha = unit === 'acre' ? n * 0.4047 : unit === 'guntha' ? n * 0.010117 : n;
                            updateField('land_size_hectares', String(Math.round(ha * 1000) / 1000));
                          }
                        }}
                        className="min-h-[48px] w-36 rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2.5 text-base font-medium hover:border-[var(--border-strong)] focus:border-[#0b4f43] dark:focus:border-[#28a389]"
                      >
                        <option value="acre">{t('form.units.acre')}</option>
                        <option value="hectare">{t('form.units.hectare')}</option>
                        <option value="guntha">{t('form.units.guntha')}</option>
                      </select>
                    </div>
                    {form.land_size_hectares !== '' && landUnit !== 'hectare' && (
                      <p className="mt-1.5 text-xs font-bold text-[#0b4f43] dark:text-[#6ee7b7]">= {form.land_size_hectares} {t('form.units.hectare')}</p>
                    )}
                    <FieldError>{errors.land_size_hectares}</FieldError>
                    <p className={HELP_CLASS}>{t('form.landSizeHelp')}</p>
                  </div>
                )}

                <div>
                  <label htmlFor="irrigation_status" className={LABEL_CLASS}>
                    {t('form.irrigationStatus')}
                  </label>
                  <select
                    id="irrigation_status"
                    value={form.irrigation_status}
                    onChange={(e) => updateField('irrigation_status', e.target.value)}
                    className={INPUT_CLASS}
                  >
                    {['rainfed', 'canal_well', 'micro'].map((ir) => (
                      <option key={ir} value={ir}>
                        {t(`form.irrigationOptions.${ir}`)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label className={CHECK_ROW_CLASS}>
                  <input
                    type="checkbox"
                    checked={Boolean(form.has_aadhaar_bank)}
                    onChange={(e) => updateField('has_aadhaar_bank', e.target.checked)}
                    className={CHECKBOX_CLASS}
                  />
                  <span>{t('form.hasAadhaarBank')}</span>
                </label>
                <label className={CHECK_ROW_CLASS}>
                  <input
                    type="checkbox"
                    checked={Boolean(form.has_land_records)}
                    onChange={(e) => updateField('has_land_records', e.target.checked)}
                    className={CHECKBOX_CLASS}
                  />
                  <span>{t('form.hasLandRecords')}</span>
                </label>
              </div>

              <div>
                <span className={LABEL_CLASS}>{t('form.cropTypes')}</span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {['foodgrains', 'oilseeds', 'horticulture', 'commercial', 'dairy_livestock'].map((crop) => (
                    <button
                      key={crop}
                      type="button"
                      onClick={() => toggleArrayField('crop_types', crop)}
                      aria-pressed={form.crop_types.includes(crop)}
                      className={`min-h-[44px] rounded-xl border-2 px-3.5 py-2 text-xs font-extrabold ${
                        form.crop_types.includes(crop) ? CHIP_ON : CHIP_OFF
                      }`}
                    >
                      {t(`form.crops.${crop}`)}
                    </button>
                  ))}
                </div>
              </div>

              <CheckRow checked={form.is_fisher} onChange={(v) => updateField('is_fisher', v)} label={t('form.isFisher')} />

              <div className={SECTION_CLASS}>
                <span className={LABEL_CLASS}>{t('form.exclusionsTitle')}</span>
                <p className={HELP_CLASS}>{t('form.exclusionsHelp')}</p>
                <div className="mt-3 grid grid-cols-1 gap-2">
                  {[
                    ['is_income_tax_payer', 'exIncomeTax'],
                    ['is_pensioner_10k_plus', 'exPensioner'],
                    ['is_registered_professional', 'exProfessional'],
                    ['holds_constitutional_post', 'exConstitutional'],
                    ['is_institutional_landholder', 'exInstitutional'],
                  ].map(([field, key]) => (
                    <CheckRow key={field} small checked={form[field]} onChange={(v) => updateField(field, v)} label={t(`form.${key}`)} />
                  ))}
                </div>
              </div>

              <div>
                <span className={LABEL_CLASS}>{t('form.farmerNeeds')}</span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {[
                    'income_support',
                    'crop_insurance',
                    'credit',
                    'solar_pump',
                    'irrigation',
                    'equipment',
                    'horticulture',
                    'livestock',
                    'pension',
                    'pwd_livelihood',
                  ].map((need) => (
                    <button
                      key={need}
                      type="button"
                      onClick={() => toggleArrayField('farmer_needs', need)}
                      aria-pressed={form.farmer_needs.includes(need)}
                      className={`min-h-[44px] rounded-xl border-2 px-3.5 py-2 text-xs font-extrabold ${
                        form.farmer_needs.includes(need)
                          ? 'border-[#c25710] bg-[#c25710] text-white dark:border-[#f08c3a] dark:bg-[#f08c3a] dark:text-black'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:border-[#c25710]'
                      }`}
                    >
                      {t(`form.needsOptions.${need}`)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {currentStep === 'consent' && (
            <div className="space-y-4">
              <div className="flex gap-3 rounded-2xl border-2 border-[#0b4f43]/30 bg-[var(--bg-tint-teal)] p-5 text-sm dark:border-[#28a389]/40">
                <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-[#0b4f43] dark:text-[#6ee7b7]" aria-hidden="true" />
                <div>
                  <p className="font-bold text-[var(--text-primary)]">{t('app.privacyNotice')}</p>
                  <p className="mt-2 text-xs font-medium text-[var(--text-secondary)]">{t('app.e2eeTooltip')}</p>
                </div>
              </div>
              <label
                className={`flex min-h-[56px] cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 text-sm font-bold ${
                  form.consent
                    ? 'border-[#0b4f43] bg-[var(--bg-tint-teal)] dark:border-[#28a389]'
                    : errors.consent
                    ? 'border-red-600 bg-[var(--bg-page)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-page)] hover:border-[#0b4f43]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={Boolean(form.consent)}
                  onChange={(e) => updateField('consent', e.target.checked)}
                  className={`mt-0.5 ${CHECKBOX_CLASS}`}
                />
                <span>{t('form.consentLabel')}</span>
              </label>
              {errors.consent && (
                <FieldError>{errors.consent}</FieldError>
              )}
            </div>
          )}
        </div>

        {/* Navigation buttons */}
        <div className="soft-divider mt-8 flex items-center justify-between gap-4 border-t-2 pt-6">
          <button
            type="button"
            onClick={handleBack}
            disabled={stepIndex === 0}
            className="inline-flex min-h-[50px] items-center gap-1.5 rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-page)] px-5 py-2 text-sm font-extrabold hover:border-[var(--border-strong)] disabled:opacity-40"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('app.back')}</span>
          </button>

          <button
            type="button"
            onClick={handleNext}
            className="crisp-btn-primary inline-flex min-h-[52px] items-center gap-2 rounded-xl px-7 py-2.5 text-base font-extrabold"
          >
            {stepIndex === steps.length - 1 ? (
              <>
                <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{t('app.submit')}</span>
              </>
            ) : (
              <>
                <span>{t('app.next')}</span>
                <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
        </div>
      </div>
    </div>
  );
}
