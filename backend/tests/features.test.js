// Tests for the document checker, Quick Fill parser, and deadline/sign-in emails.
// External services (Resend, Gemini) are replaced by a local mock HTTP server.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'haq-test-'));
process.env.RUNTIME_STORE_PATH = path.join(tmp, 'store.json');
// Fixture scheme with an open application window (real data may have every dated window closed).
const schemesDir = path.join(tmp, 'schemes');
fs.mkdirSync(schemesDir);
const realDir = new URL('../../data/schemes/', import.meta.url);
for (const f of fs.readdirSync(realDir)) fs.copyFileSync(new URL(f, realDir), path.join(schemesDir, f));
const fixture = JSON.parse(fs.readFileSync(new URL('pm-kisan.json', realDir), 'utf8'));
fixture.id = 'test-open-scheme';
fixture.application_window = { open_date: '2026-01-01', close_date: '2027-03-31', status: 'open' };
fs.writeFileSync(path.join(schemesDir, 'test-open-scheme.json'), JSON.stringify(fixture));
process.env.SCHEMES_DIR = schemesDir;
process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'test-secret';
process.env.APP_BASE_URL = 'http://localhost:4000';
delete process.env.RESEND_API_KEY;
delete process.env.SENDGRID_API_KEY;
delete process.env.GEMINI_API_KEY;
delete process.env.EMAIL_PROVIDER;

// ---- mock Resend + Gemini ----
const sentEmails = [];
let resendMode = 'ok';
let geminiReply = null;
let lastGeminiBody = null;
const mock = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    if (req.url === '/emails') {
      if (resendMode === 'fail') {
        res.writeHead(403, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ message: 'You can only send testing emails to your own email address' }));
      }
      sentEmails.push(JSON.parse(body));
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ id: `email_${sentEmails.length}` }));
    }
    if (req.url.includes(':generateContent')) {
      lastGeminiBody = JSON.parse(body);
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(geminiReply) }] } }] }));
    }
    res.writeHead(404);
    res.end();
  });
});
await new Promise((r) => mock.listen(0, r));
const mockUrl = `http://127.0.0.1:${mock.address().port}`;

const { createApp } = await import('../server.js');
const { runDeadlineReminderJob, reminderBucket } = await import('../services/reminderJob.js');
const { normalizeEmail } = await import('../services/email.js');
const { upsertUserRecord, getUserRecord } = await import('../services/store.js');
const server = createApp().listen(0);
await new Promise((r) => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}`;

test.after(() => {
  server.close();
  mock.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});

async function post(p, body, token) {
  const res = await fetch(base + p, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  return { status: res.status, type: res.headers.get('content-type') || '', json: await res.json().catch(() => null) };
}

// A real (small) PNG built in memory: 800x600 grey with noise, so it passes the magic-byte check.
function makePng(w = 800, h = 600) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w * 3; x++) raw[y * (w * 3 + 1) + 1 + x] = (x * 7 + y * 13) % 256;
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32 ? zlib.crc32(td) >>> 0 : 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
const pngDataUrl = `data:image/png;base64,${makePng().toString('base64')}`;

test('documents: every error is JSON, never an HTML page', async () => {
  const notFound = await post('/api/documents/nope', {});
  assert.equal(notFound.status, 404);
  assert.match(notFound.type, /json/);

  const bad = await post('/api/documents/check', '{not json');
  assert.equal(bad.status, 400);
  assert.match(bad.type, /json/);

  const notImage = await post('/api/documents/check', { image: `data:image/png;base64,${Buffer.from('hello'.repeat(1000)).toString('base64')}` });
  assert.equal(notImage.status, 415);
  assert.match(notImage.json.error, /JPG, PNG or WEBP/);

  const huge = await post('/api/documents/check', { image: 'A'.repeat(9 * 1024 * 1024) });
  assert.equal(huge.status, 413);
  assert.match(huge.type, /json/);
  assert.match(huge.json.error, /too large/i);
});

test('documents: works without an AI key (photo checks only)', async () => {
  const r = await post('/api/documents/check', { image: pngDataUrl, expectedType: 'income_certificate', lang: 'en' });
  assert.equal(r.status, 200);
  assert.equal(r.json.aiChecked, false);
  assert.match(r.json.notice, /GEMINI_API_KEY/);
});

test('documents: AI report is cleaned and ID numbers are redacted', async () => {
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.GEMINI_API_BASE = mockUrl;
  geminiReply = {
    is_document: true,
    detected_type: 'aadhaar',
    readability: 'good',
    name_check: 'mismatch',
    expiry_status: 'no_expiry',
    fields_found: ['Name', 'Aadhaar number 1234 5678 9012'],
    missing_fields: [],
    issues: [{ severity: 'high', message: 'Name differs from 123456789012', fix: 'Correct it' }],
    tips: [],
    verdict: 'ready',
    summary: 'ok',
  };
  const r = await post('/api/documents/check', { image: pngDataUrl, expectedType: 'income_certificate', applicantName: 'Test <b>User</b> 99', lang: 'hi' });
  delete process.env.GEMINI_API_KEY;
  assert.equal(r.status, 200);
  assert.equal(r.json.aiChecked, true);
  const rep = r.json.report;
  assert.equal(rep.matchesExpected, false);
  assert.equal(rep.verdict, 'needs_attention', 'a high-severity issue can never be "ready"');
  assert.ok(!JSON.stringify(rep).match(/\d{6,}|\d{4} \d{4} \d{4}/), 'no ID numbers in the report');
  const sys = lastGeminiBody.systemInstruction.parts[0].text;
  assert.match(sys, /Hindi/);
  assert.match(lastGeminiBody.contents[0].parts[0].text, /Test bUser/);
  assert.ok(lastGeminiBody.contents[0].parts[1].inlineData.data.length > 1000);
});

test('quick fill: parses the sentence from the bug report', async () => {
  const r = await post('/api/profile/parse', { text: 'my name is abheer dhanani im 20 and I prefer Hindi' });
  assert.equal(r.status, 200);
  assert.equal(r.json.fields.full_name, 'Abheer Dhanani');
  assert.equal(r.json.fields.age, 20);
  assert.equal(r.json.fields.preferred_language, 'hi');
  const aadhaar = await post('/api/profile/parse', { text: 'my aadhaar is 1234 5678 9012' });
  assert.equal(aadhaar.status, 400);
});

test('email: addresses are cleaned and validated', () => {
  assert.equal(normalizeEmail('  Priya.P@Gmail.com '), 'priya.p@gmail.com');
  assert.equal(normalizeEmail('Priya <priya@gmail.com>'), 'priya@gmail.com');
  assert.equal(normalizeEmail('priya@gmail'), null);
  assert.equal(normalizeEmail('not an email'), null);
  assert.equal(normalizeEmail(12345), null);
});

test('sign-in: without a provider, dev token is returned; with Resend, a real email is sent', async () => {
  const bad = await post('/api/auth/request-link', { email: 'abc' });
  assert.equal(bad.status, 400);
  assert.equal(bad.json.field, 'email');

  const dev = await post('/api/auth/request-link', { email: 'Student.One@Example.com ' });
  assert.equal(dev.status, 200);
  assert.equal(dev.json.delivered, false);
  assert.ok(dev.json.devVerifyToken);

  process.env.RESEND_API_KEY = 're_test';
  process.env.RESEND_API_URL = `${mockUrl}/emails`;
  const real = await post('/api/auth/request-link', { email: 'student.one@example.com', lang: 'mr' });
  assert.equal(real.status, 200);
  assert.equal(real.json.delivered, true);
  assert.equal(real.json.devVerifyToken, undefined, 'token is only emailed, never returned');
  const mail = sentEmails.at(-1);
  assert.deepEqual(mail.to, ['student.one@example.com']);
  assert.match(mail.text, /loginToken=/);
  assert.match(mail.subject, /साइन-इन/);

  resendMode = 'fail';
  const failed = await post('/api/auth/request-link', { email: 'student.one@example.com' });
  resendMode = 'ok';
  assert.equal(failed.status, 502);
  assert.match(failed.json.error, /only send testing emails/);
});

test('reminders: opt-in sends a summary now, job sends each window once, send-now works', async () => {
  process.env.RESEND_API_KEY = 're_test';
  process.env.RESEND_API_URL = `${mockUrl}/emails`;
  const link = await post('/api/auth/request-link', { email: 'farmer@example.com' });
  assert.equal(link.status, 200);
  // read the token from the emailed link
  const token = sentEmails.at(-1).text.match(/loginToken=([a-f0-9]+)/)[1];
  const login = await post('/api/auth/verify-link', { token });
  assert.equal(login.status, 200);
  const session = login.json.sessionToken;

  const before = sentEmails.length;
  const optIn = await fetch(`${base}/api/auth/me`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${session}` },
    body: JSON.stringify({ remindersOptIn: true, bookmarks: ['pm-kisan'], matchedSchemeIds: [] }),
  }).then((r) => r.json());
  assert.equal(optIn.reminderEmail.delivered, true);
  assert.equal(sentEmails.length, before + 1);
  assert.match(sentEmails.at(-1).subject, /reminders are on/i);

  // A scheme closing in 10 days falls in the 15-day window -> one email, then no duplicate.
  assert.equal(reminderBucket(10), 15);
  assert.equal(reminderBucket(31), null);
  const scheme = fixture;
  upsertUserRecord('farmer@example.com', { bookmarks: [scheme.id] });
  const close = new Date(`${scheme.application_window.close_date}T00:00:00Z`);
  const tenDaysBefore = new Date(close.getTime() - 10 * 86400000);
  const r1 = await runDeadlineReminderJob(tenDaysBefore);
  const r2 = await runDeadlineReminderJob(tenDaysBefore);
  assert.equal(r1.sentCount, 1);
  assert.equal(r2.sentCount, 0);
  assert.match(sentEmails.at(-1).text, /unsubscribe/i);
  assert.match(sentEmails.at(-1).html, /<a href=/);

  const now = await post('/api/reminders/send-now', {}, session);
  assert.equal(now.status, 200);
  assert.equal(now.json.sent, true);

  // Unsubscribe link from the email turns reminders off
  const unsub = sentEmails.at(-1).text.match(/(\/api\/reminders\/unsubscribe\?token=\S+)/)[1];
  const page = await fetch(base + unsub);
  assert.equal(page.status, 200);
  assert.equal(getUserRecord('farmer@example.com').remindersOptIn, false);
});
