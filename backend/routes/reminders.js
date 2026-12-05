import express from 'express';
import { upsertUserRecord } from '../services/store.js';
import { sendDeadlineSummary, verifyUnsubscribeToken } from '../services/reminderJob.js';
import { getEmailProvider, isEmailConfigured } from '../services/email.js';
import { requireUser } from './auth.js';
import { createRateLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();
const testLimiter = createRateLimiter({ windowMs: 10 * 60_000, max: 3, message: 'Too many test emails. Try again in 10 minutes.' });

router.get('/reminders/status', (req, res) => {
  res.json({ emailConfigured: isEmailConfigured(), provider: getEmailProvider() });
});

// Sends the signed-in user an email with their upcoming deadlines right now.
router.post('/reminders/send-now', requireUser, testLimiter, async (req, res) => {
  try {
    const result = await sendDeadlineSummary(req.userEmail);
    if (!result.delivered) {
      return res.status(503).json({
        error: 'Email sending is not set up on the server yet. Add RESEND_API_KEY (or SENDGRID_API_KEY) and EMAIL_FROM to the backend .env.',
      });
    }
    return res.json({ sent: true, upcomingCount: result.upcomingCount });
  } catch (err) {
    return res.status(502).json({ error: err.message });
  }
});

router.get('/reminders/unsubscribe', (req, res) => {
  const email = verifyUnsubscribeToken(String(req.query.token || ''));
  if (!email) {
    return res.status(400).send('Invalid or expired unsubscribe link.');
  }
  upsertUserRecord(email, { remindersOptIn: false });
  return res.send(
    '<html><body style="font-family:sans-serif;padding:2rem"><h2>Unsubscribed</h2><p>You will no longer receive Haq Saathi deadline alert emails.</p></body></html>'
  );
});

export default router;
