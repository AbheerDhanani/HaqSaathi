import express from 'express';
import { createRateLimiter } from '../middleware/rateLimiter.js';
import { generateGeminiJson, getGeminiKey } from '../services/gemini.js';
import { loadSchemeById } from '../services/schemeLoader.js';

const router = express.Router();
const limiter = createRateLimiter({ windowMs: 60_000, max: 8, message: 'Too many document checks. Please wait a minute and try again.' });

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];

export const DOCUMENT_TYPES = {
  aadhaar: 'Aadhaar card (masked Aadhaar preferred)',
  income_certificate: 'Income certificate (Tahsildar / competent authority)',
  caste_certificate: 'Caste certificate',
  caste_validity: 'Caste validity certificate',
  domicile_certificate: 'Domicile / residence certificate',
  marksheet: 'Marksheet / mark memo',
  fee_receipt: 'College fee receipt / admission letter',
  bank_passbook: 'Bank passbook first page',
  land_record: 'Land record (7/12 extract, 8-A, Khatauni / RoR)',
  disability_certificate: 'Disability certificate / UDID card',
  ration_card: 'Ration card',
  photo: 'Passport-size photograph',
  other: 'Other document',
};

const LANG_NAMES = { en: 'English', hi: 'Hindi', mr: 'Marathi' };

function sniffMime(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length > 12 && buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}

/** Removes ID-like numbers from model text so Aadhaar/account numbers can never be echoed back. */
export function redactNumbers(value) {
  if (typeof value !== 'string') return value;
  return value
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, 'XXXX XXXX XXXX')
    .replace(/\b\d{6,}\b/g, (m) => 'X'.repeat(m.length));
}

const SEVERITIES = ['high', 'medium', 'low'];
const VERDICTS = ['ready', 'needs_attention', 'not_ready'];

function cleanReport(raw, expectedType, scheme = null) {
  const str = (v, max = 300) => (typeof v === 'string' ? redactNumbers(v).trim().slice(0, max) : '');
  const list = (v, max = 8) => (Array.isArray(v) ? v.map((x) => str(x, 200)).filter(Boolean).slice(0, max) : []);
  const issues = (Array.isArray(raw?.issues) ? raw.issues : [])
    .map((i) => ({
      severity: SEVERITIES.includes(i?.severity) ? i.severity : 'medium',
      message: str(i?.message, 300),
      fix: str(i?.fix, 300),
    }))
    .filter((i) => i.message)
    .slice(0, 8);
  const detected = Object.keys(DOCUMENT_TYPES).includes(raw?.detected_type) ? raw.detected_type : 'other';
  let verdict = VERDICTS.includes(raw?.verdict) ? raw.verdict : 'needs_attention';
  if (raw?.is_document === false) verdict = 'not_ready';
  if (issues.some((i) => i.severity === 'high') && verdict === 'ready') verdict = 'needs_attention';
  return {
    verdict,
    isDocument: raw?.is_document !== false,
    detectedType: detected,
    matchesExpected: expectedType === 'other' ? true : detected === expectedType,
    readability: ['good', 'fair', 'poor'].includes(raw?.readability) ? raw.readability : 'fair',
    nameCheck: ['match', 'mismatch', 'not_found', 'not_checked'].includes(raw?.name_check) ? raw.name_check : 'not_checked',
    expiry: ['valid', 'expired', 'expiring_soon', 'no_expiry', 'unknown'].includes(raw?.expiry_status) ? raw.expiry_status : 'unknown',
    fieldsFound: list(raw?.fields_found, 12),
    missingFields: list(raw?.missing_fields, 8),
    issues,
    tips: list(raw?.tips, 5),
    summary: str(raw?.summary, 400),
    schemeFit: scheme ? (['valid', 'not_valid', 'unclear'].includes(raw?.scheme_fit) ? raw.scheme_fit : 'unclear') : 'not_checked',
    schemeFitReason: scheme ? str(raw?.scheme_fit_reason, 400) : '',
    schemeName: scheme ? str(scheme.name?.en || scheme.id, 160) : '',
  };
}

// Portal-level rules (a family of schemes), used when the user asks "is this valid for MahaDBT / NSP?".
export const PORTALS = {
  mahadbt: {
    name: 'Maharashtra MahaDBT scholarships (mahadbt2.maharashtra.gov.in)',
    rules: [
      'Applicant must be a Maharashtra resident; documents should be issued by Maharashtra authorities.',
      'Income certificate: issued by the Tahsildar (Revenue Department, Government of Maharashtra), stating annual family income, valid for the current financial year (check issue date / validity printed on it). Online Aaple Sarkar certificates with a QR code are accepted.',
      'Caste certificate: issued by a competent authority in Maharashtra (SDO / Deputy Collector). Caste validity certificate (from the Caste Scrutiny Committee) is needed for professional courses after Class 12.',
      'Domicile / nationality certificate issued in Maharashtra.',
      'Bank passbook must be Aadhaar-seeded for DBT; Aadhaar should be readable.',
      'A plain-paper self-declaration is NOT accepted as an income certificate for MahaDBT.',
    ],
  },
  nsp: {
    name: 'National Scholarship Portal schemes (scholarships.gov.in)',
    rules: [
      'Certificates can be from any Indian state, issued by the competent authority of the state where the student lives.',
      'Income certificate: issued by a revenue authority (Tahsildar / SDM / Revenue Officer) in government format, digital form or on the authority letterhead, covering the latest financial year; certificates attested only by a notary are generally not accepted.',
      'Some Ministry of Minority Affairs schemes accept a self-declaration of income in the official format; most post-matric SC/ST/OBC schemes need a certificate from the competent authority.',
      'Caste certificate from the competent state authority for SC/ST/OBC schemes; disability certificate / UDID for PwD schemes.',
      'Bank account must be in the student\'s own name and Aadhaar-seeded.',
    ],
  },
  private: {
    name: 'Private / CSR scholarships (Buddy4Study, Reliance, HDFC, Tata, Kotak, Cybage, Poonawalla and similar)',
    rules: [
      'Income proof usually accepted: government income certificate, salary slips / Form 16, or ITR. Self-declarations on plain paper and certificates from private employers are usually NOT accepted.',
      'Documents must be clear, complete, recent (latest financial year) and in the applicant\'s or parent\'s name.',
    ],
  },
};

/** Short, factual description of a scheme's rules for the document check prompt. */
function schemeContext(scheme) {
  if (scheme.portalRules) return [`Target: ${scheme.name.en}.`, 'What this portal accepts:', ...scheme.portalRules.map((r) => `- ${r}`)].join('\n');
  const lines = [`Target scheme: ${scheme.name?.en || scheme.id} (${scheme.ministry || ''}).`];
  const states = Array.isArray(scheme.state) ? scheme.state : [scheme.state];
  if (scheme.state && scheme.state !== 'all') lines.push(`Only for residents of: ${states.join(', ')}.`);
  if (Array.isArray(scheme.eligible_castes) && !scheme.eligible_castes.includes('all')) lines.push(`Only for categories: ${scheme.eligible_castes.join(', ')}.`);
  if (typeof scheme.max_annual_income === 'number') lines.push(`Family income limit: Rs ${scheme.max_annual_income} per year.`);
  const docs = (scheme.documents_required || []).map((d) => d?.en || d).filter(Boolean);
  if (docs.length) lines.push(`Documents this scheme asks for: ${docs.join('; ')}.`);
  const rules = (scheme.eligibility?.rules || []).map((r) => r?.label?.en).filter(Boolean);
  if (rules.length) lines.push(`Other conditions: ${rules.join('; ')}.`);
  return lines.join('\n');
}

function parseImagePayload(body) {
  const { image, mimeType } = body || {};
  if (typeof image !== 'string' || !image) return { error: 'No image received. Please choose a photo of your document.' };
  const m = image.match(/^data:([\w/+.-]+);base64,(.+)$/s);
  const declared = m ? m[1] : mimeType;
  const b64 = (m ? m[2] : image).replace(/\s/g, '');
  if (!/^[A-Za-z0-9+/]+=*$/.test(b64)) return { error: 'The image data is damaged. Please choose the photo again.' };
  const buf = Buffer.from(b64, 'base64');
  if (buf.length > MAX_IMAGE_BYTES) return { error: 'This photo is too large (over 5 MB). Please use a smaller photo.', status: 413 };
  if (buf.length < 2000) return { error: 'This image is too small to read. Please take a clearer photo.' };
  const sniffed = sniffMime(buf);
  if (!sniffed || !ALLOWED_MIME.includes(sniffed)) {
    return { error: 'Only JPG, PNG or WEBP photos are supported. If you have a PDF, take a screenshot or photo of it.', status: 415 };
  }
  if (declared && ALLOWED_MIME.includes(declared) && declared !== sniffed) {
    // Trust the bytes, not the label.
  }
  return { b64, mime: sniffed, bytes: buf.length };
}

router.get('/documents/types', (req, res) => {
  res.json({ types: DOCUMENT_TYPES, maxBytes: MAX_IMAGE_BYTES, aiAvailable: Boolean(getGeminiKey()) });
});

// Checks one document photo for readiness. The image is processed in memory only and never stored or logged.
router.post('/documents/check', limiter, async (req, res) => {
  const body = req.body || {};
  const expectedType = Object.keys(DOCUMENT_TYPES).includes(body.expectedType) ? body.expectedType : 'other';
  const lang = ['en', 'hi', 'mr'].includes(body.lang) ? body.lang : 'en';
  const rawTarget = typeof body.schemeId === 'string' ? body.schemeId.slice(0, 80) : '';
  const portal = rawTarget.startsWith('portal:') ? PORTALS[rawTarget.slice(7)] || null : null;
  const loaded = !portal && rawTarget ? loadSchemeById(rawTarget) : null;
  // A portal is treated as a "scheme" target with its own rule list.
  const scheme = portal ? { id: rawTarget, name: { en: portal.name }, portalRules: portal.rules } : loaded;
  const parsed = parseImagePayload(body);
  if (parsed.error) return res.status(parsed.status || 400).json({ error: parsed.error });

  if (!getGeminiKey()) {
    return res.json({
      aiChecked: false,
      notice: 'AI reading is not set up on this server (GEMINI_API_KEY missing), so only the photo quality checks ran.',
      report: null,
    });
  }

  const applicantName = typeof body.applicantName === 'string' ? body.applicantName.replace(/[^\p{L}\p{M} .'-]/gu, '').trim().slice(0, 80) : '';
  const systemPrompt = [
    'You check photos of Indian documents for a government-scheme application BEFORE the user uploads them to a portal.',
    'Judge only readiness: is it the right document, is it readable, are the key fields visible, is it expired, does the name match.',
    `Write every message, fix, tip and summary in ${LANG_NAMES[lang]} using simple words a farmer or student understands.`,
    'PRIVACY RULES: never write out any ID number, Aadhaar number, VID, account number, phone number, address, date of birth or QR content.',
    'Refer to fields only by their name (e.g. "Aadhaar number is visible"). If an Aadhaar card is unmasked, add a low-severity tip suggesting a masked Aadhaar from the UIDAI site.',
    'Return ONLY JSON with keys:',
    '{"is_document": boolean, "detected_type": one of ' + JSON.stringify(Object.keys(DOCUMENT_TYPES)) + ',',
    '"readability": "good"|"fair"|"poor", "name_check": "match"|"mismatch"|"not_found"|"not_checked",',
    '"expiry_status": "valid"|"expired"|"expiring_soon"|"no_expiry"|"unknown", "fields_found": [field names], "missing_fields": [field names],',
    '"issues": [{"severity": "high"|"medium"|"low", "message": string, "fix": string}], "tips": [string],',
    '"verdict": "ready"|"needs_attention"|"not_ready", "summary": one or two sentences}.',
    'Income certificates in Maharashtra are usually valid for the financial year they are issued for; treat an older one as expired.',
    'Mark high severity for: wrong document, unreadable or cut-off text, missing signature/seal on certificates, expired certificate, name mismatch.',
    'If a target scheme is given, also decide whether THIS document is acceptable as proof for THAT scheme: add "scheme_fit": "valid"|"not_valid"|"unclear" and "scheme_fit_reason" (one or two simple sentences).',
    'valid = it is one of the documents the scheme asks for, it is readable, not expired, and nothing on it contradicts the scheme rules (for example the issuing state, the category on a caste certificate, or an income above the limit).',
    'not_valid = it is not a document the scheme asks for, or it is expired/unreadable, or it shows something that breaks the scheme rules. unclear = you cannot tell from the photo.',
    'If no target scheme is given, set scheme_fit to "unclear" and scheme_fit_reason to "".',
    'Be strict: if the document is marked SAMPLE, SPECIMEN, DEMO or looks edited/fake, set scheme_fit to "not_valid" and verdict to "not_ready" and say so.',
    'If the target only accepts documents from one state and the issuing state/district cannot be read or is a different state, use "not_valid" (different state) or "unclear" (cannot tell), never "valid".',
  ].join(' ');
  const userText = [
    `Expected document: ${DOCUMENT_TYPES[expectedType]}.`,
    applicantName ? `Applicant name to compare (ignore small spelling or initials differences, flag real mismatches): ${applicantName}.` : 'No applicant name given; set name_check to "not_checked".',
    `Today's date: ${new Date().toISOString().slice(0, 10)}.`,
    scheme ? schemeContext(scheme) : 'No target scheme given.',
  ].join('\n');

  try {
    const { json, model } = await generateGeminiJson({
      systemPrompt,
      parts: [{ text: userText }, { inlineData: { mimeType: parsed.mime, data: parsed.b64 } }],
      maxOutputTokens: 1500,
      timeoutMs: 45_000,
    });
    return res.json({ aiChecked: true, model, report: cleanReport(json, expectedType, scheme) });
  } catch (err) {
    console.error('[documents/check] AI check failed:', err.status || '', String(err.message).slice(0, 200));
    const notice =
      err.status === 401 || err.status === 403
        ? 'The AI key on the server was rejected, so only the photo quality checks ran.'
        : err.status === 429
        ? 'The AI service is busy (quota reached). Only the photo quality checks ran; try again in a minute.'
        : 'The AI document reader did not respond, so only the photo quality checks ran. Please try again.';
    return res.json({ aiChecked: false, notice, report: null });
  }
});

export default router;
