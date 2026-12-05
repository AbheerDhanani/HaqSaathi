import crypto from 'node:crypto';
import { loadAllSchemes } from './schemeLoader.js';
import { getUserRecord, hasReminderBeenSent, listOptedInUsers, markReminderSent } from './store.js';
import { sendEmail } from './email.js';
import { evaluateDeadline } from '../../engine/deadlines.js';

// A reminder goes out when a deadline first falls inside each window (30, 15, 7, 3, 1 days left).
export const REMINDER_DAYS = [30, 15, 7, 3, 1];

export function generateUnsubscribeToken(email) {
  const secret = process.env.SESSION_SECRET || 'haq-saathi-dev-session-secret';
  const sig = crypto.createHmac('sha256', secret).update(email.toLowerCase()).digest('base64url');
  return `${Buffer.from(email.toLowerCase()).toString('base64url')}.${sig}`;
}

export function verifyUnsubscribeToken(token) {
  if (!token || !token.includes('.')) return null;
  const [b64, sig] = token.split('.');
  try {
    const email = Buffer.from(b64, 'base64url').toString('utf8');
    const expected = generateUnsubscribeToken(email).split('.')[1];
    if (!sig || sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    return email;
  } catch {
    return null;
  }
}


function appBaseUrl() {
  return (process.env.APP_BASE_URL || 'http://localhost:5173').replace(/\/+$/, '');
}

function unsubscribeUrlFor(email) {
  return `${appBaseUrl()}/api/reminders/unsubscribe?token=${encodeURIComponent(generateUnsubscribeToken(email))}`;
}

/** Smallest reminder window that contains daysLeft (e.g. 10 days left -> 15-day window). */
export function reminderBucket(daysLeft) {
  if (daysLeft === null || daysLeft === undefined || daysLeft < 0) return null;
  const fits = REMINDER_DAYS.filter((d) => daysLeft <= d);
  return fits.length ? Math.min(...fits) : null;
}

function trackedDeadlines(user, schemeMap, referenceDate, horizonDays = Infinity) {
  const ids = new Set([...(user.bookmarks || []), ...(user.matchedSchemeIds || [])]);
  const items = [];
  for (const id of ids) {
    const scheme = schemeMap.get(id);
    if (!scheme || scheme.is_active === false) continue;
    const dl = evaluateDeadline(scheme.application_window || {}, referenceDate);
    if (!['open', 'closing_soon'].includes(dl.status) || dl.daysLeft === null) continue;
    if (dl.daysLeft > horizonDays) continue;
    items.push({ scheme, daysLeft: dl.daysLeft, closeDate: dl.closeDate });
  }
  return items.sort((a, b) => a.daysLeft - b.daysLeft);
}

const COPY = {
  en: {
    subject: (n, first) => (n === 1 ? `Deadline alert: ${first.name} closes in ${first.daysLeft} day${first.daysLeft === 1 ? '' : 's'}` : `Deadline alert: ${n} schemes closing soon`),
    summarySubject: 'Your Haq Saathi deadline reminders are on',
    hello: 'Hello,',
    intro: 'These schemes you saved or matched on Haq Saathi are closing soon:',
    introSummary: 'Deadline reminders are switched on for your saved and matched schemes. Here is what is coming up:',
    none: 'None of your saved or matched schemes has a fixed closing date right now. We will email you 30, 15, 7, 3 and 1 day(s) before any deadline.',
    line: (it) => `- ${it.name}\n  Last date: ${it.closeDate} (${it.daysLeft} day${it.daysLeft === 1 ? '' : 's'} left)\n  Apply: ${it.url}`,
    schedule: 'We will remind you 30, 15, 7, 3 and 1 day(s) before each deadline.',
    confirm: 'Always confirm final dates on the official portal.',
    unsub: 'Stop these emails:',
    undatedTitle: 'Also on your list (no fixed last date announced yet):',
    status: { ongoing: 'open all year', open: 'open now', expected: 'expected to open' },
  },
  hi: {
    subject: (n, first) => (n === 1 ? `अंतिम तिथि अलर्ट: ${first.name} (${first.daysLeft} दिन शेष)` : `अंतिम तिथि अलर्ट: ${n} योजनाएँ जल्द बंद हो रही हैं`),
    summarySubject: 'हक साथी अंतिम तिथि रिमाइंडर चालू हैं',
    hello: 'नमस्ते,',
    intro: 'हक साथी पर आपकी सहेजी गई/पात्र योजनाएँ जल्द बंद हो रही हैं:',
    introSummary: 'आपकी सहेजी गई और पात्र योजनाओं के लिए रिमाइंडर चालू हैं। आने वाली अंतिम तिथियाँ:',
    none: 'अभी आपकी किसी योजना की निश्चित अंतिम तिथि नहीं है। किसी भी अंतिम तिथि से 30, 15, 7, 3 और 1 दिन पहले हम ईमेल करेंगे।',
    line: (it) => `- ${it.name}\n  अंतिम तिथि: ${it.closeDate} (${it.daysLeft} दिन शेष)\n  आवेदन: ${it.url}`,
    schedule: 'हम हर अंतिम तिथि से 30, 15, 7, 3 और 1 दिन पहले याद दिलाएँगे।',
    confirm: 'अंतिम तिथि की पुष्टि हमेशा आधिकारिक पोर्टल पर करें।',
    unsub: 'ईमेल बंद करें:',
    undatedTitle: 'आपकी सूची में ये भी हैं (अभी अंतिम तिथि घोषित नहीं):',
    status: { ongoing: 'साल भर खुला', open: 'अभी खुला', expected: 'खुलने की संभावना' },
  },
  mr: {
    subject: (n, first) => (n === 1 ? `अंतिम तारीख सूचना: ${first.name} (${first.daysLeft} दिवस शिल्लक)` : `अंतिम तारीख सूचना: ${n} योजना लवकरच बंद होत आहेत`),
    summarySubject: 'हक्क साथी अंतिम तारीख स्मरणपत्रे सुरू झाली',
    hello: 'नमस्कार,',
    intro: 'हक्क साथीवर तुम्ही जतन केलेल्या/पात्र योजना लवकरच बंद होत आहेत:',
    introSummary: 'तुमच्या जतन केलेल्या व पात्र योजनांसाठी स्मरणपत्रे सुरू आहेत. येणाऱ्या अंतिम तारखा:',
    none: 'सध्या तुमच्या कोणत्याही योजनेची निश्चित अंतिम तारीख नाही. कोणत्याही अंतिम तारखेच्या 30, 15, 7, 3 आणि 1 दिवस आधी आम्ही ईमेल करू.',
    line: (it) => `- ${it.name}\n  अंतिम तारीख: ${it.closeDate} (${it.daysLeft} दिवस शिल्लक)\n  अर्ज: ${it.url}`,
    schedule: 'प्रत्येक अंतिम तारखेच्या 30, 15, 7, 3 आणि 1 दिवस आधी आम्ही आठवण करून देऊ.',
    confirm: 'अंतिम तारखेची खात्री नेहमी अधिकृत पोर्टलवर करा.',
    unsub: 'ईमेल बंद करा:',
    undatedTitle: 'तुमच्या यादीतील इतर योजना (अंतिम तारीख अजून जाहीर नाही):',
    status: { ongoing: 'वर्षभर सुरू', open: 'सध्या सुरू', expected: 'लवकरच सुरू होण्याची शक्यता' },
  },
};

function undatedTracked(user, schemeMap, referenceDate) {
  const ids = new Set([...(user.bookmarks || []), ...(user.matchedSchemeIds || [])]);
  const out = [];
  for (const id of ids) {
    const scheme = schemeMap.get(id);
    if (!scheme || scheme.is_active === false) continue;
    const dl = evaluateDeadline(scheme.application_window || {}, referenceDate);
    if (dl.status === 'closed' || dl.daysLeft !== null) continue;
    out.push({ scheme, status: dl.status, window: dl.typicalWindow });
  }
  return out.slice(0, 8);
}

export function buildDeadlineEmail({ items, lang = 'en', unsubscribeUrl, summary = false, undated = [] }) {
  const c = COPY[lang] || COPY.en;
  const rows = items.map((it) => ({
    name: it.scheme.name?.[lang] || it.scheme.name?.en || it.scheme.id,
    closeDate: it.closeDate,
    daysLeft: it.daysLeft,
    url: it.scheme.official_url,
  }));
  const subject = summary ? c.summarySubject : c.subject(rows.length, rows[0]);
  const body = [
    c.hello,
    summary ? c.introSummary : c.intro,
    rows.length ? rows.map(c.line).join('\n\n') : c.none,
    ...(undated.length
      ? [
          `${c.undatedTitle}\n${undated
            .map((u) => `- ${u.scheme.name?.[lang] || u.scheme.name?.en}: ${c.status[u.status] || u.status}${u.window ? ` (${u.window})` : ''}\n  ${u.scheme.official_url}`)
            .join('\n')}`,
        ]
      : []),
    ...(rows.length ? [c.schedule] : []),
    c.confirm,
    `${c.unsub} ${unsubscribeUrl}`,
    '- Haq Saathi',
  ];
  return { subject, text: body.join('\n\n') };
}

/**
 * Daily job: emails each opted-in user one digest of the deadlines that entered a new reminder window.
 * Only marks a reminder as sent after the email provider accepted it, so nothing is lost if email is not configured yet.
 */
export async function runDeadlineReminderJob(referenceDate = new Date()) {
  const users = listOptedInUsers();
  const schemeMap = new Map(loadAllSchemes().map((s) => [s.id, s]));
  let sentCount = 0;
  const errors = [];

  for (const user of users) {
    if (!user.remindersOptIn) continue;
    const due = trackedDeadlines(user, schemeMap, referenceDate)
      .map((it) => ({ ...it, bucket: reminderBucket(it.daysLeft) }))
      .filter((it) => it.bucket !== null)
      .map((it) => ({ ...it, key: `${user.email}:${it.scheme.id}:${it.closeDate}:${it.bucket}` }))
      .filter((it) => !hasReminderBeenSent(it.key));
    if (!due.length) continue;

    const msg = buildDeadlineEmail({ items: due, lang: user.lang || 'en', unsubscribeUrl: unsubscribeUrlFor(user.email) });
    try {
      const result = await sendEmail({ to: user.email, ...msg });
      if (!result.delivered) continue;
      for (const it of due) markReminderSent(it.key);
      sentCount += 1;
    } catch (err) {
      errors.push(err.message);
      console.error('[ReminderJob] send failed:', err.message);
    }
  }
  return { sentCount, errors };
}

/** Sends a user an immediate summary of upcoming deadlines (used on opt-in and by the "send test email" button). */
export async function sendDeadlineSummary(email, referenceDate = new Date()) {
  const user = getUserRecord(email);
  if (!user) throw new Error('User not found');
  const schemeMap = new Map(loadAllSchemes().map((s) => [s.id, s]));
  const items = trackedDeadlines(user, schemeMap, referenceDate, 120);
  const undated = undatedTracked(user, schemeMap, referenceDate);
  const msg = buildDeadlineEmail({ items, lang: user.lang || 'en', unsubscribeUrl: unsubscribeUrlFor(user.email), summary: true, undated });
  const result = await sendEmail({ to: user.email, ...msg });
  return { ...result, upcomingCount: items.length };
}
