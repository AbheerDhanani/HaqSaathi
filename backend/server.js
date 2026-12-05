import dotenv from 'dotenv';
import dns from 'node:dns';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

// Prefer IPv4 first on Windows to avoid intermittent Node fetch UND_ERR_CONNECT_TIMEOUT on IPv6
dns.setDefaultResultOrder('ipv4first');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load root .env regardless of whether server is started from repo root or backend/
// Tests set their own environment; never mix in the real keys from .env.
if (process.env.NODE_ENV !== 'test') {
  dotenv.config({ path: path.resolve(__dirname, '../.env') });
  dotenv.config();
}
import { blockPredictableAdminPaths } from './middleware/adminGuard.js';
import { createRateLimiter } from './middleware/rateLimiter.js';
import schemesRouter from './routes/schemes.js';
import chatRouter from './routes/chat.js';
import authRouter from './routes/auth.js';
import remindersRouter from './routes/reminders.js';
import governanceRouter from './routes/governance.js';
import documentsRouter from './routes/documents.js';
import profileRouter from './routes/profile.js';
import { runDeadlineReminderJob } from './services/reminderJob.js';

export function createApp() {
  const app = express();

  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          mediaSrc: ["'self'", 'blob:', 'data:'],
          connectSrc: ["'self'"],
          // Only force HTTPS in production; on plain-http localhost it breaks the page in Safari.
          upgradeInsecureRequests: isProd ? [] : null,
        },
      },
      hsts: isProd,
      referrerPolicy: { policy: 'no-referrer' },
    })
  );

  // FRONTEND_ORIGIN may list several origins separated by commas (e.g. Vercel preview + production).
  // Same-origin requests (the built frontend served by this server, e.g. module <script> tags that
  // send an Origin header) are always allowed.
  const allowedOrigins = new Set(
    [process.env.FRONTEND_ORIGIN || 'http://localhost:5173', process.env.APP_BASE_URL]
      .filter(Boolean)
      .flatMap((v) => v.split(','))
      .map((v) => v.trim().replace(/\/+$/, ''))
      .filter(Boolean)
  );
  app.use(
    cors((req, cb) => {
      const origin = req.headers.origin;
      const sameOrigin = origin && req.headers.host && origin.replace(/^https?:\/\//, '') === req.headers.host;
      if (!origin || sameOrigin || allowedOrigins.has(origin)) {
        return cb(null, { origin: true, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] });
      }
      const err = new Error(`Origin ${origin} is not allowed. Add it to FRONTEND_ORIGIN on the backend.`);
      err.status = 403;
      return cb(err);
    })
  );

  // Immediately block /admin, /adm, /api/admin, /api/adm with 404 Not Found
  app.use(blockPredictableAdminPaths);

  // Bigger body limits only where needed: document photos (5 MB image ~ 6.7 MB as base64)
  // and recorded voice clips. Everything else stays at 64 KB.
  const BODY_LIMITS = [
    ['/api/documents', '8mb'],
    ['/api/chat/voice', '6mb'],
    ['/api/profile/voice', '6mb'],
  ];
  const defaultJsonParser = express.json({ limit: '64kb' });
  const largeParsers = new Map(BODY_LIMITS.map(([, limit]) => [limit, express.json({ limit })]));
  app.use((req, res, next) => {
    const match = BODY_LIMITS.find(([prefix]) => req.path === prefix || req.path.startsWith(`${prefix}/`));
    return (match ? largeParsers.get(match[1]) : defaultJsonParser)(req, res, next);
  });

  // General API rate limit
  app.use('/api', createRateLimiter({ windowMs: 60_000, max: 120 }));

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', service: 'haq-saathi-api' });
  });

  app.use('/api', schemesRouter);
  app.use('/api', chatRouter);
  app.use('/api', authRouter);
  app.use('/api', remindersRouter);
  app.use('/api', governanceRouter);
  app.use('/api', documentsRouter);
  app.use('/api', profileRouter);

  // Serve built frontend in production if present
  const distDir = path.resolve(__dirname, '../frontend/dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api')) {
        return res.status(404).json({ error: 'Not found' });
      }
      return res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use((req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  // Always answer API errors with JSON (never an HTML error page the frontend cannot parse).
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const status = err.status || err.statusCode || 500;
    let message = err.expose && err.message ? err.message : 'Something went wrong on the server. Please try again.';
    if (err.type === 'entity.too.large') message = 'The upload is too large. Please use a smaller photo (under 5 MB).';
    else if (err.type === 'entity.parse.failed') message = 'The request was not valid JSON.';
    else if (status === 403 && err.message) message = err.message;
    if (status >= 500) console.error('[server] error:', err.message);
    res.status(status).json({ error: message });
  });

  return app;
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  const port = Number(process.env.PORT || 4000);
  const app = createApp();
  app.listen(port, () => {
    console.log(`Haq Saathi API listening on http://localhost:${port}`);
  });

  // Deadline reminder check: once shortly after start, then every 6 hours (each reminder is sent only once).
  const runReminders = () =>
    runDeadlineReminderJob()
      .then((r) => r.sentCount && console.log(`[ReminderJob] sent ${r.sentCount} reminder email(s)`))
      .catch((err) => console.error('[ReminderJob] failed:', err.message));
  setTimeout(runReminders, 15_000).unref();
  setInterval(runReminders, 6 * 60 * 60 * 1000).unref();
}
