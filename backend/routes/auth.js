import crypto from 'node:crypto';
import express from 'express';
import {
  consumeMagicToken,
  deleteUserRecord,
  getUserRecord,
  saveMagicToken,
  upsertUserRecord,
} from '../services/store.js';
import { createRateLimiter } from '../middleware/rateLimiter.js';
import { timingSafeCompare } from '../middleware/adminGuard.js';
import { isEmailConfigured, normalizeEmail, sendEmail } from '../services/email.js';
import { sendDeadlineSummary } from '../services/reminderJob.js';

const router = express.Router();
const authLimiter = createRateLimiter({ windowMs: 60_000, max: 10 });

function getSigningKey() {
  return process.env.SESSION_SECRET || 'haq-saathi-dev-session-secret';
}

function signUserToken(email) {
  const payload = {
    email: email.toLowerCase(),
    iat: Date.now(),
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningKey()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyUserToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', getSigningKey()).update(encoded).digest('base64url');
  if (!timingSafeCompare(sig, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload.email || Date.now() > payload.exp) return null;
    return payload.email;
  } catch {
    return null;
  }
}

export function requireUser(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const email = verifyUserToken(token);
  if (!email) return res.status(401).json({ error: 'Sign in required' });
  req.userEmail = email;
  return next();
}

const LOGIN_COPY = {
  en: { subject: 'Your Haq Saathi sign-in link', body: (l) => `Hello,\n\nUse this link to sign in to Haq Saathi. It works once and expires in 15 minutes:\n${l}\n\nIf you did not ask for this, you can ignore this email.\n\n- Haq Saathi` },
  hi: { subject: 'आपका हक साथी साइन-इन लिंक', body: (l) => `नमस्ते,\n\nहक साथी में साइन इन करने के लिए यह लिंक खोलें। यह एक बार चलता है और 15 मिनट में समाप्त हो जाता है:\n${l}\n\nअगर आपने यह नहीं माँगा, तो इस ईमेल को अनदेखा करें।\n\n- हक साथी` },
  mr: { subject: 'तुमची हक्क साथी साइन-इन लिंक', body: (l) => `नमस्कार,\n\nहक्क साथीमध्ये साइन इन करण्यासाठी ही लिंक उघडा. ती एकदाच चालते आणि 15 मिनिटांत संपते:\n${l}\n\nतुम्ही हे मागितले नसल्यास हा ईमेल दुर्लक्षित करा.\n\n- हक्क साथी` },
};

router.post('/auth/request-link', authLimiter, async (req, res) => {
  const { email, lang = 'en' } = req.body || {};
  const cleanEmail = normalizeEmail(email);
  if (!cleanEmail) {
    return res.status(400).json({ error: 'Please enter a valid email address, for example name@gmail.com.', field: 'email' });
  }
  const safeLang = ['en', 'mr', 'hi'].includes(lang) ? lang : 'en';
  const magicToken = crypto.randomBytes(24).toString('hex');
  saveMagicToken(magicToken, cleanEmail);
  upsertUserRecord(cleanEmail, { lang: safeLang });

  const baseUrl = (process.env.APP_BASE_URL || 'http://localhost:5173').replace(/\/+$/, '');
  const link = `${baseUrl}/?loginToken=${magicToken}`;
  const copy = LOGIN_COPY[safeLang];

  let delivered = false;
  try {
    const result = await sendEmail({ to: cleanEmail, subject: copy.subject, text: copy.body(link) });
    delivered = result.delivered;
  } catch (err) {
    console.error('[auth] sign-in email failed:', err.message);
    return res.status(502).json({ error: `Could not send the sign-in email. ${err.message}` });
  }

  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  if (!delivered && isProd) {
    return res.status(503).json({ error: 'Email sending is not set up on the server yet (RESEND_API_KEY or SENDGRID_API_KEY missing).' });
  }
  return res.json({
    sent: true,
    delivered,
    // Without an email provider (local dev only), expose the token so testers can still sign in.
    ...(!delivered && !isProd ? { devVerifyToken: magicToken, devLink: link } : {}),
  });
});

router.post('/auth/verify-link', authLimiter, (req, res) => {
  const { token } = req.body || {};
  const email = consumeMagicToken(String(token || ''));
  if (!email) {
    return res.status(400).json({ error: 'Login link is invalid or expired.' });
  }
  const user = upsertUserRecord(email, {});
  const sessionToken = signUserToken(email);
  return res.json({
    sessionToken,
    user: {
      email: user.email,
      bookmarks: user.bookmarks || [],
      remindersOptIn: Boolean(user.remindersOptIn),
      lang: user.lang || 'en',
      encryptedProfile: user.encryptedProfile || null,
    },
  });
});

router.get('/auth/me', requireUser, (req, res) => {
  const user = getUserRecord(req.userEmail);
  if (!user) return res.status(404).json({ error: 'User not found' });
  return res.json({
    email: user.email,
    bookmarks: user.bookmarks || [],
    matchedSchemeIds: user.matchedSchemeIds || [],
    remindersOptIn: Boolean(user.remindersOptIn),
    lang: user.lang || 'en',
    encryptedProfile: user.encryptedProfile || null,
  });
});

router.put('/auth/me', requireUser, async (req, res) => {
  const { encryptedProfile, bookmarks, matchedSchemeIds, remindersOptIn, lang } = req.body || {};
  const patch = {};
  if (encryptedProfile !== undefined) {
    // Only accept AES-256-GCM encrypted envelope; reject raw plaintext Aadhaar/PII
    if (encryptedProfile !== null && (!encryptedProfile.ciphertext || encryptedProfile.alg !== 'AES-256-GCM')) {
      return res.status(400).json({ error: 'Profile must be encrypted client-side with AES-256-GCM.' });
    }
    patch.encryptedProfile = encryptedProfile;
  }
  if (Array.isArray(bookmarks)) patch.bookmarks = bookmarks.slice(0, 100);
  if (Array.isArray(matchedSchemeIds)) patch.matchedSchemeIds = matchedSchemeIds.slice(0, 100);
  if (typeof remindersOptIn === 'boolean') patch.remindersOptIn = remindersOptIn;
  if (['en', 'mr', 'hi'].includes(lang)) patch.lang = lang;

  const before = getUserRecord(req.userEmail);
  const updated = upsertUserRecord(req.userEmail, patch);

  // When reminders are switched on, send a confirmation email right away with the upcoming deadlines.
  let reminderEmail;
  if (patch.remindersOptIn === true && !before?.remindersOptIn) {
    try {
      const r = await sendDeadlineSummary(req.userEmail);
      reminderEmail = { delivered: r.delivered, upcomingCount: r.upcomingCount, configured: isEmailConfigured() };
    } catch (err) {
      console.error('[auth] reminder confirmation failed:', err.message);
      reminderEmail = { delivered: false, error: err.message, configured: isEmailConfigured() };
    }
  }
  return res.json({
    saved: true,
    ...(reminderEmail ? { reminderEmail } : {}),
    user: {
      email: updated.email,
      bookmarks: updated.bookmarks,
      matchedSchemeIds: updated.matchedSchemeIds,
      remindersOptIn: updated.remindersOptIn,
      lang: updated.lang,
      encryptedProfile: updated.encryptedProfile,
    },
  });
});

router.delete('/auth/me', requireUser, (req, res) => {
  deleteUserRecord(req.userEmail);
  return res.json({ deleted: true });
});

export default router;
