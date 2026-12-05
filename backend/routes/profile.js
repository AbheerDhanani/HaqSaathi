import express from 'express';
import { createRateLimiter } from '../middleware/rateLimiter.js';
import { generateGeminiJson, getGeminiKey } from '../services/gemini.js';
import { parseProfileText, sanitizeProfilePatch, PROFILE_ENUMS } from '../../engine/profileText.js';
import { INDIAN_STATES_AND_UTS } from '../../engine/states.js';

const router = express.Router();
const limiter = createRateLimiter({ windowMs: 60_000, max: 12, message: 'Too many auto-fill requests. Please wait a minute.' });

function detectState(text) {
  const lower = text.toLowerCase();
  return INDIAN_STATES_AND_UTS.find((s) => lower.includes(s.toLowerCase())) || (text.includes('महाराष्ट्र') ? 'Maharashtra' : undefined);
}

const voiceLimiter = createRateLimiter({ windowMs: 60_000, max: 10, message: 'Too many voice requests. Please wait a minute.' });
const LANG_NAMES = { en: 'English', hi: 'Hindi', mr: 'Marathi' };

// Speak to Fill: transcribes a short WAV clip with Gemini and extracts the same fields as Quick Fill.
router.post('/profile/voice', voiceLimiter, async (req, res) => {
  const { audio, lang } = req.body || {};
  if (typeof audio !== 'string' || !/^[A-Za-z0-9+/]+=*$/.test(audio)) return res.status(400).json({ error: 'No recording received. Please try again.' });
  const bytes = Buffer.from(audio, 'base64');
  if (bytes.length < 8000) return res.status(400).json({ error: 'The recording was too short. Hold the button and speak for a few seconds.' });
  if (bytes.length > 4 * 1024 * 1024) return res.status(413).json({ error: 'The recording was too long. Please keep it under 20 seconds.' });
  if (bytes.subarray(0, 4).toString() !== 'RIFF' || bytes.subarray(8, 12).toString() !== 'WAVE') {
    return res.status(415).json({ error: 'Unsupported recording format.' });
  }
  if (!getGeminiKey()) {
    return res.status(503).json({ error: 'Voice reading needs the Gemini key on the server.', code: 'NO_AI' });
  }
  const spoken = LANG_NAMES[lang] || 'English';
  const systemPrompt = [
    'You transcribe a short voice note from an Indian student or farmer describing themselves, then extract their profile.',
    `The speaker most likely uses ${spoken}, possibly mixed with English, Hindi or Marathi.`,
    'Return ONLY JSON: {"transcript": exact words spoken in the original script, "fields": {...}}.',
    'fields keys (include a key only if clearly stated; never guess): full_name, age (integer), gender, occupation, state (full Indian state/UT name in English), district,',
    'annual_income (rupees per year integer; "1.5 lakh" = 150000), caste, education_level, course_stream, institution_type, hostel_status,',
    'last_exam_percentage (number), land_size_hectares (number; 1 acre = 0.4047 ha), irrigation_status, disability_status, preferred_language.',
    `Allowed values: ${JSON.stringify(PROFILE_ENUMS)}.`,
    'Never include Aadhaar, bank, phone or OTP numbers in either the transcript or the fields; replace such digits with X.',
    'If there is no speech, return {"transcript": "", "fields": {}}.',
  ].join(' ');
  try {
    const { json } = await generateGeminiJson({
      systemPrompt,
      parts: [{ text: 'Voice note:' }, { inlineData: { mimeType: 'audio/wav', data: audio } }],
      maxOutputTokens: 800,
      timeoutMs: 30_000,
    });
    const transcript = String(json?.transcript || '').replace(/\d{6,}/g, (m) => 'X'.repeat(m.length)).slice(0, 1000);
    if (!transcript.trim()) return res.json({ transcript: '', fields: {}, usedGemini: true });
    const local = parseProfileText(transcript);
    const state = detectState(transcript);
    if (state) local.state = state;
    const ai = sanitizeProfilePatch(json?.fields || {}, INDIAN_STATES_AND_UTS);
    return res.json({ transcript, fields: { ...local, ...ai }, usedGemini: true });
  } catch (err) {
    console.error('[profile/voice] Gemini failed:', err.status || '', String(err.message).slice(0, 200));
    return res.status(502).json({ error: 'Could not understand the recording right now. Please try again or type in Quick Fill.' });
  }
});

// Turns a free-text description ("my name is ..., I'm 20, farmer from Nashik") into form fields.
router.post('/profile/parse', limiter, async (req, res) => {
  const { text } = req.body || {};
  if (typeof text !== 'string' || !text.trim()) return res.status(400).json({ error: 'Please type a few words about yourself first.' });
  if (text.length > 1000) return res.status(400).json({ error: 'Please keep the description under 1000 characters.' });
  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(text)) {
    return res.status(400).json({ error: 'Please do not type your Aadhaar or bank account number here.' });
  }

  const local = parseProfileText(text);
  const state = detectState(text);
  if (state) local.state = state;

  if (!getGeminiKey()) return res.json({ fields: local, usedGemini: false });

  const systemPrompt = [
    'Extract an Indian welfare-scheme applicant profile from the user text (English, Hindi, Marathi or mixed).',
    'Return ONLY a JSON object. Include a key only if the text clearly states it; never guess.',
    'Keys: full_name (string, as written), age (integer years), gender, occupation, state (full Indian state/UT name in English), district (string),',
    'annual_income (rupees per year, integer; "1.5 lakh" = 150000), caste, education_level, course_stream, institution_type, hostel_status,',
    'last_exam_percentage (number), land_size_hectares (number; 1 acre = 0.4047 ha), irrigation_status, disability_status, preferred_language.',
    `Allowed values: ${JSON.stringify(PROFILE_ENUMS)}.`,
    'Never include Aadhaar, bank, phone or OTP numbers.',
  ].join(' ');

  try {
    const { json } = await generateGeminiJson({ systemPrompt, parts: [{ text: text.trim() }], maxOutputTokens: 400, timeoutMs: 15_000 });
    const ai = sanitizeProfilePatch(json, INDIAN_STATES_AND_UTS);
    // AI result wins, local parser fills anything the model left out.
    return res.json({ fields: { ...local, ...ai }, usedGemini: true });
  } catch (err) {
    console.error('[profile/parse] Gemini failed, using local parser:', err.message);
    return res.json({ fields: local, usedGemini: false });
  }
});

export default router;
