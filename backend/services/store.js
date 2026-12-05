import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// RUNTIME_STORE_PATH lets tests and hosts with a mounted disk choose where the JSON store lives.
// On Vercel the code folder is read-only, so the store lives in /tmp there. /tmp is wiped whenever the
// function restarts, so sign-ins and reminder settings do not last on Vercel: use a real database for that.
const RUNTIME_DB_PATH = process.env.RUNTIME_STORE_PATH
  ? path.resolve(process.env.RUNTIME_STORE_PATH)
  : process.env.VERCEL
  ? '/tmp/haq-saathi-runtime-store.json'
  : path.resolve(__dirname, '../data/runtime-store.json');

function ensureLocalStore() {
  const dir = path.dirname(RUNTIME_DB_PATH);
  fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(RUNTIME_DB_PATH)) {
    fs.writeFileSync(
      RUNTIME_DB_PATH,
      JSON.stringify({ users: {}, magicTokens: {}, reminderLogs: [] }, null, 2),
      'utf8'
    );
  }
}

function readLocalStore() {
  ensureLocalStore();
  return JSON.parse(fs.readFileSync(RUNTIME_DB_PATH, 'utf8'));
}

function writeLocalStore(data) {
  ensureLocalStore();
  fs.writeFileSync(RUNTIME_DB_PATH, JSON.stringify(data, null, 2), 'utf8');
}

export function getUserRecord(email) {
  const store = readLocalStore();
  return store.users[email.toLowerCase()] || null;
}

export function upsertUserRecord(email, patch) {
  const key = email.toLowerCase();
  const store = readLocalStore();
  const existing = store.users[key] || {
    email: key,
    createdAt: new Date().toISOString(),
    encryptedProfile: null,
    bookmarks: [],
    matchedSchemeIds: [],
    remindersOptIn: false,
    lang: 'en',
  };
  store.users[key] = { ...existing, ...patch, updatedAt: new Date().toISOString() };
  writeLocalStore(store);
  return store.users[key];
}

export function deleteUserRecord(email) {
  const key = email.toLowerCase();
  const store = readLocalStore();
  delete store.users[key];
  writeLocalStore(store);
}

export function listOptedInUsers() {
  const store = readLocalStore();
  return Object.values(store.users).filter((u) => u.remindersOptIn === true);
}

export function saveMagicToken(token, email) {
  const store = readLocalStore();
  store.magicTokens[token] = {
    email: email.toLowerCase(),
    expiresAt: Date.now() + 15 * 60 * 1000,
  };
  writeLocalStore(store);
}

export function consumeMagicToken(token) {
  const store = readLocalStore();
  const entry = store.magicTokens[token];
  if (!entry) return null;
  delete store.magicTokens[token];
  writeLocalStore(store);
  if (Date.now() > entry.expiresAt) return null;
  return entry.email;
}

export function hasReminderBeenSent(key) {
  const store = readLocalStore();
  return store.reminderLogs.includes(key);
}

export function markReminderSent(key) {
  const store = readLocalStore();
  if (!store.reminderLogs.includes(key)) {
    store.reminderLogs.push(key);
    writeLocalStore(store);
  }
}
