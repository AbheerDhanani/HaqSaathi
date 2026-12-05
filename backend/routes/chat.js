import express from 'express';
import { loadAllSchemes } from '../services/schemeLoader.js';
import { createRateLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();
const chatRateLimit = createRateLimiter({
  windowMs: 60_000,
  max: 15,
  message: 'Too many chat messages. Please wait a minute and try again.',
});

const MAX_QUESTION_LENGTH = 600;
const MAX_AUDIO_BASE64_LENGTH = 5_500_000;

const LANG_NAMES = {
  en: 'English',
  mr: 'Marathi (मराठी)',
  hi: 'Hindi (हिन्दी)',
};

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/wav',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/aac',
]);

function normalizeAudioMimeType(rawMime) {
  if (typeof rawMime !== 'string') return '';
  const base = rawMime.split(';')[0].trim().toLowerCase();
  if (base === 'audio/x-wav' || base === 'audio/wave') return 'audio/wav';
  if (base === 'audio/x-m4a' || base === 'audio/m4a') return 'audio/mp4';
  if (base === 'audio/mp3') return 'audio/mpeg';
  return base;
}

function getSensitiveWarning(lang) {
  if (lang === 'mr') {
    return 'सुरक्षेसाठी कृपया आधार क्रमांक, बँक खाते क्रमांक किंवा OTP येथे टाकू नका.';
  }
  if (lang === 'hi') {
    return 'सुरक्षा के लिए कृपया आधार नंबर, बैंक खाता नंबर या OTP यहाँ न लिखें।';
  }
  return 'For your safety, never enter your Aadhaar number, bank account details, or OTP here.';
}

function containsSensitiveDigits(text) {
  // Block 12-digit Aadhaar-like numbers or 6-digit OTP mentions with digits
  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(text)) return true;
  if (/\b(otp|pin|cvv|account number)\b.*\b\d{4,16}\b/i.test(text)) return true;
  return false;
}

function selectRelevantSchemes(schemes, query, userResults = []) {
  const q = query.toLowerCase();
  const matchedIds = new Set(
    (Array.isArray(userResults) ? userResults : []).slice(0, 12).map((r) => r.id || r.schemeId)
  );
  const tokens = q.split(/\s+/).filter((t) => t.length > 2);

  const scored = schemes.map((s) => {
    let score = matchedIds.has(s.id) ? 3 : 0;
    const text = [
      s.id,
      s.name?.en,
      s.name?.hi,
      s.name?.mr,
      s.description?.en,
      s.description?.hi,
      s.description?.mr,
      s.category,
      (s.sub_categories || []).join(' '),
      s.state,
      ...(s.documents_required || []).map((d) => `${d.en || ''} ${d.hi || ''} ${d.mr || ''}`),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    for (const token of tokens) {
      if (text.includes(token)) score += 4;
    }
    return { scheme: s, score };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((x) => x.scheme);
}

function buildDeterministicRagReply(question, lang, relevantSchemes, userResults) {
  const header =
    lang === 'mr'
      ? 'तुमच्या पात्रता निकालांवर आणि अधिकृत योजना माहितीनुसार:'
      : lang === 'hi'
      ? 'आपके पात्रता परिणामों और आधिकारिक योजना जानकारी के अनुसार:'
      : 'Based on your deterministic eligibility results and verified scheme guidelines:';

  const lines = relevantSchemes.slice(0, 3).map((s) => {
    const name = s.name?.[lang] || s.name?.en;
    const matchInfo = (userResults || []).find((r) => (r.id || r.schemeId) === s.id);
    const statusText = matchInfo ? ` [${matchInfo.group || matchInfo.status}]` : '';
    const docs = (s.documents_required || [])
      .slice(0, 3)
      .map((d) => d[lang] || d.en)
      .join(', ');
    return `• ${name}${statusText}\n  ${s.how_to_apply?.[lang] || s.how_to_apply?.en}\n  Papers: ${docs}\n  Official portal: ${s.official_url}`;
  });

  const footer =
    lang === 'mr'
      ? 'टीप: अंतिम पात्रता व रकमेची खात्री नेहमी अधिकृत सरकारी पोर्टलवरच करा. कृपया आधार क्रमांक, बँक तपशील किंवा OTP कधीही शेअर करू नका.'
      : lang === 'hi'
      ? 'नोट: अंतिम पात्रता और राशि की पुष्टि हमेशा आधिकारिक सरकारी पोर्टल पर करें। कभी भी आधार नंबर, बैंक विवरण या OTP साझा न करें।'
      : 'Note: Haq Saathi Helper does not override deterministic eligibility rules. Always confirm final eligibility, benefit amounts, and deadlines on the official portal. Never share Aadhaar numbers, bank details, or OTPs.';

  return {
    reply: [header, ...lines, footer].join('\n\n'),
    sources: relevantSchemes.slice(0, 3).map((s) => ({
      title: s.name?.[lang] || s.name?.en,
      url: s.official_url,
    })),
    grounded: false,
    usedGemini: false,
  };
}

function sanitizeHistory(history) {
  if (!Array.isArray(history)) return [];
  return history
    .slice(-8)
    .filter(
      (item) =>
        item &&
        (item.role === 'user' || item.role === 'assistant' || item.role === 'model') &&
        typeof item.text === 'string' &&
        item.text.trim() &&
        !containsSensitiveDigits(item.text)
    )
    .map((item) => ({
      role: item.role === 'user' ? 'user' : 'model',
      parts: [{ text: item.text.trim().slice(0, 600) }],
    }));
}

async function callGemini({
  apiKey,
  model,
  systemPrompt,
  contents,
  useGrounding = false,
  generationConfig = {},
  timeoutMs = 30_000,
}) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const payload = {
    contents,
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: 700,
      ...generationConfig,
    },
  };
  if (systemPrompt) {
    payload.systemInstruction = { parts: [{ text: systemPrompt }] };
  }
  if (useGrounding) {
    payload.tools = [{ googleSearch: {} }];
  }

  let lastNetworkErr = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        const err = new Error(`Gemini API HTTP ${response.status}: ${errBody.slice(0, 300)}`);
        err.status = response.status;
        throw err;
      }

      return response.json();
    } catch (err) {
      if (err?.status || attempt === 1) throw err;
      lastNetworkErr = err;
    }
  }
  throw lastNetworkErr;
}

function buildContextPayload(relevantSchemes, resultsSummary, lang) {
  return {
    userDeterministicResults: (Array.isArray(resultsSummary) ? resultsSummary : []).slice(0, 10),
    relevantSchemes: relevantSchemes.map((s) => ({
      id: s.id,
      name: s.name?.[lang] || s.name?.en,
      ministry: s.ministry,
      benefit: s.benefit,
      application_window: s.application_window,
      documents_required: (s.documents_required || []).map((d) => d[lang] || d.en),
      how_to_apply: s.how_to_apply?.[lang] || s.how_to_apply?.en,
      official_url: s.official_url,
      last_verified_date: s.last_verified_date,
    })),
  };
}

function getModelAttempts(configuredModel, allowGrounding) {
  return [
    ...(allowGrounding ? [{ model: configuredModel, useGrounding: true }] : []),
    { model: configuredModel, useGrounding: false },
    ...(configuredModel !== 'gemini-3.5-flash-lite'
      ? [{ model: 'gemini-3.5-flash-lite', useGrounding: false }]
      : []),
    ...(configuredModel !== 'gemini-flash-lite-latest'
      ? [{ model: 'gemini-flash-lite-latest', useGrounding: false }]
      : []),
  ];
}

async function runGeminiWithFallbacks({
  apiKey,
  configuredModel,
  systemPrompt,
  contents,
  allowGrounding = true,
  generationConfig = {},
}) {
  const attempts = getModelAttempts(configuredModel, allowGrounding);
  let lastErr = null;
  for (const attempt of attempts) {
    try {
      const data = await callGemini({
        apiKey,
        model: attempt.model,
        systemPrompt,
        contents,
        useGrounding: attempt.useGrounding,
        generationConfig,
      });
      const candidate = data?.candidates?.[0];
      const text =
        candidate?.content?.parts?.map((p) => p.text).filter(Boolean).join('\n') || '';
      if (!text) continue;
      return { data, candidate, text, model: attempt.model };
    } catch (err) {
      lastErr = err;
      if (err.status === 401 || err.status === 403) break;
    }
  }
  throw lastErr || new Error('Gemini API returned empty output');
}

function parseJsonObject(rawText) {
  if (typeof rawText !== 'string') return null;
  const trimmed = rawText.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const match = trimmed.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch {
      return null;
    }
  }
}

function pcmL16ToWavBase64(pcmBase64, sampleRate = 24000, channels = 1, bitsPerSample = 16) {
  const pcmBuf = Buffer.from(pcmBase64, 'base64');
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmBuf.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmBuf.length, 40);
  return Buffer.concat([header, pcmBuf]).toString('base64');
}

async function transcribeAndDetectAudio({ apiKey, configuredModel, audioBase64, mimeType, fallbackLang }) {
  const prompt = [
    'Listen carefully to the user audio.',
    '1) Transcribe what the user said in its original spoken language and script (use Devanagari for Hindi/Marathi).',
    '2) Detect the primary spoken language as an ISO 639-1 code (such as en, hi, mr, ta, te, bn, gu, kn, ml, pa) and its English name (such as English, Hindi, Marathi).',
    '   IMPORTANT: If the speaker speaks Hindi or Hinglish (even with English scheme names like "PM Kisan" or "scholarship"), set languageCode to "hi" and languageName to "Hindi". If Marathi, set "mr" and "Marathi". Only use "en" when the user actually speaks in English.',
    '3) Provide 3 to 6 short English search keywords summarizing the scheme/topic asked about so a local scheme database can be searched.',
    '4) If the audio is silent or unintelligible, set isEmpty to true and transcript to empty string.',
    `If language is genuinely impossible to determine, default to ${LANG_NAMES[fallbackLang] || 'English'} (${fallbackLang || 'en'}).`,
    'Return ONLY JSON with keys: transcript, languageCode, languageName, englishKeywords, isEmpty.',
  ].join(' ');

  const { text } = await runGeminiWithFallbacks({
    apiKey,
    configuredModel,
    allowGrounding: false,
    contents: [
      {
        role: 'user',
        parts: [
          { inlineData: { mimeType, data: audioBase64 } },
          { text: prompt },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.1,
      maxOutputTokens: 350,
      responseMimeType: 'application/json',
    },
  });

  const parsed = parseJsonObject(text) || {};
  return {
    transcript: typeof parsed.transcript === 'string' ? parsed.transcript.trim() : '',
    languageCode:
      typeof parsed.languageCode === 'string' && parsed.languageCode.trim()
        ? parsed.languageCode.trim().toLowerCase().slice(0, 8)
        : fallbackLang || 'en',
    languageName:
      typeof parsed.languageName === 'string' && parsed.languageName.trim()
        ? parsed.languageName.trim()
        : LANG_NAMES[fallbackLang] || 'English',
    englishKeywords: typeof parsed.englishKeywords === 'string' ? parsed.englishKeywords.trim() : '',
    isEmpty: Boolean(parsed.isEmpty),
  };
}

async function synthesizeGeminiSpeech({ apiKey, text }) {
  const cleanSpeech = (text || '').trim();
  if (!cleanSpeech || !apiKey) return null;

  const configuredTts = (process.env.GEMINI_TTS_MODEL || 'gemini-2.5-flash-preview-tts').trim();
  const ttsModels = Array.from(
    new Set([
      configuredTts,
      'gemini-2.5-flash-preview-tts',
      'gemini-3.1-flash-tts-preview',
      'gemini-3.8-flash-tts',
      'gemini-3.8-flash-lite-tts',
    ])
  );

  for (const ttsModel of ttsModels) {
    try {
      const data = await callGemini({
        apiKey,
        model: ttsModel,
        contents: [{ role: 'user', parts: [{ text: cleanSpeech }] }],
        generationConfig: {
          temperature: 0.2,
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: 'Kore',
              },
            },
          },
        },
        timeoutMs: 25_000,
      });

      const parts = data?.candidates?.[0]?.content?.parts || [];
      const audioPart = parts.find((p) => p.inlineData?.data);
      if (!audioPart) continue;

      const rawMime = (audioPart.inlineData.mimeType || 'audio/wav').toLowerCase();
      let audioBase64 = audioPart.inlineData.data;
      let audioMimeType = rawMime;

      if (rawMime.startsWith('audio/l16') || rawMime.includes('pcm')) {
        const rateMatch = rawMime.match(/rate=(\d+)/);
        const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
        audioBase64 = pcmL16ToWavBase64(audioBase64, sampleRate);
        audioMimeType = 'audio/wav';
      }

      return { audioBase64, audioMimeType, ttsModel };
    } catch (err) {
      if (err.status === 401 || err.status === 403) break;
    }
  }
  return null;
}

function formatGeminiErrorNotice(err) {
  if (err?.status === 401 || err?.status === 403) {
    return 'Gemini API key was rejected (invalid or expired). Used verified local scheme context.';
  }
  if (err?.status === 429) {
    return 'Gemini API quota exceeded. Used verified local scheme context.';
  }
  return 'Gemini API unavailable. Used verified local scheme context.';
}

router.post('/chat', chatRateLimit, async (req, res) => {
  const { message, lang = 'en', resultsSummary = [], history = [] } = req.body || {};
  if (typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'Message is required.' });
  }
  const cleanMsg = message.trim();
  if (cleanMsg.length > MAX_QUESTION_LENGTH) {
    return res.status(400).json({
      error: `Message must be ${MAX_QUESTION_LENGTH} characters or fewer.`,
    });
  }

  if (containsSensitiveDigits(cleanMsg)) {
    return res.json({ reply: getSensitiveWarning(lang), sources: [], grounded: false });
  }

  const schemes = loadAllSchemes();
  const relevantSchemes = selectRelevantSchemes(schemes, cleanMsg, resultsSummary);
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();

  if (!apiKey) {
    const fallback = buildDeterministicRagReply(cleanMsg, lang, relevantSchemes, resultsSummary);
    return res.json({
      ...fallback,
      fallbackNotice: 'GEMINI_API_KEY is not configured; using verified local scheme context.',
    });
  }

  const configuredModel = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
  const systemPrompt = [
    'You are the Haq Saathi Helper, an Indian civic welfare assistant.',
    `Always reply in ${LANG_NAMES[lang] || 'English'}.`,
    'Answer the user’s specific question directly and concisely using simple, clear words.',
    'Answer ONLY about Indian government scholarships, farmer/rural welfare schemes, and using Haq Saathi.',
    'NEVER give a final eligibility decision or guarantee a scholarship/benefit amount yourself — always point the user to their deterministic eligibility results on Haq Saathi.',
    'NEVER ask for Aadhaar number, bank account details, or OTP.',
    'Always advise confirming final details on the official government portal.',
    'Cite official sources from the provided scheme context or Google Search grounding when discussing recent deadline updates.',
  ].join(' ');

  const contextPayload = buildContextPayload(relevantSchemes, resultsSummary, lang);

  const contents = [
    ...sanitizeHistory(history),
    {
      role: 'user',
      parts: [
        {
          text: `Verified Scheme & Eligibility Context (JSON):\n${JSON.stringify(
            contextPayload
          )}\n\nUser Question: ${cleanMsg}`,
        },
      ],
    },
  ];

  try {
    const { candidate, text: replyText, model } = await runGeminiWithFallbacks({
      apiKey,
      configuredModel,
      systemPrompt,
      contents,
      allowGrounding: true,
    });

    const groundingChunks = candidate?.groundingMetadata?.groundingChunks || [];
    const groundedSources = groundingChunks
      .filter((c) => c.web?.uri)
      .map((c) => ({ title: c.web.title || c.web.uri, url: c.web.uri }));

    const schemeSources = relevantSchemes.slice(0, 3).map((s) => ({
      title: s.name?.[lang] || s.name?.en,
      url: s.official_url,
    }));

    return res.json({
      reply: replyText,
      sources: groundedSources.length > 0 ? groundedSources : schemeSources,
      grounded: groundedSources.length > 0,
      usedGemini: true,
      model,
    });
  } catch (lastErr) {
    console.error('[chat] Gemini API failed:', lastErr?.message || lastErr);
    const fallback = buildDeterministicRagReply(cleanMsg, lang, relevantSchemes, resultsSummary);
    return res.json({
      ...fallback,
      fallbackNotice: formatGeminiErrorNotice(lastErr),
    });
  }
});

router.post('/chat/voice', chatRateLimit, async (req, res) => {
  const {
    audioBase64,
    mimeType,
    transcript: rawTranscript,
    lang = 'en',
    resultsSummary = [],
    history = [],
  } = req.body || {};

  const hasAudio = typeof audioBase64 === 'string' && audioBase64.trim().length > 0;
  const hasTranscript = typeof rawTranscript === 'string' && rawTranscript.trim().length > 0;

  if (!hasAudio && !hasTranscript) {
    return res.status(400).json({ error: 'Voice audio or transcript is required.' });
  }

  let normalizedMime = '';
  let cleanAudioB64 = '';
  if (hasAudio) {
    normalizedMime = normalizeAudioMimeType(mimeType);
    if (!ALLOWED_AUDIO_MIME_TYPES.has(normalizedMime)) {
      return res.status(400).json({ error: 'Unsupported audio format.' });
    }
    cleanAudioB64 = audioBase64.trim().replace(/^data:[^;]+;base64,/, '');
    if (cleanAudioB64.length > MAX_AUDIO_BASE64_LENGTH) {
      return res.status(400).json({ error: 'Audio clip is too large. Please keep voice messages concise.' });
    }
  }

  if (hasTranscript && rawTranscript.trim().length > MAX_QUESTION_LENGTH) {
    return res.status(400).json({
      error: `Message must be ${MAX_QUESTION_LENGTH} characters or fewer.`,
    });
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const configuredModel = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
  const schemes = loadAllSchemes();

  if (hasTranscript && containsSensitiveDigits(rawTranscript)) {
    const warn = getSensitiveWarning(lang);
    const tts = await synthesizeGeminiSpeech({ apiKey, text: warn });
    return res.json({
      voiceOnly: true,
      transcript: '',
      reply: warn,
      detectedLang: lang,
      detectedLangName: LANG_NAMES[lang] || 'English',
      audioBase64: tts?.audioBase64 || null,
      audioMimeType: tts?.audioMimeType || null,
      sources: [],
      grounded: false,
      usedGemini: Boolean(tts),
      usedGeminiTts: Boolean(tts),
    });
  }

  if (!apiKey) {
    const fallbackQuery = hasTranscript ? rawTranscript.trim() : '';
    const relevantSchemes = selectRelevantSchemes(schemes, fallbackQuery, resultsSummary);
    const fallback = buildDeterministicRagReply(fallbackQuery, lang, relevantSchemes, resultsSummary);
    return res.json({
      ...fallback,
      voiceOnly: true,
      transcript: fallbackQuery,
      detectedLang: lang,
      detectedLangName: LANG_NAMES[lang] || 'English',
      audioBase64: null,
      audioMimeType: null,
      usedGeminiTts: false,
      fallbackNotice: 'GEMINI_API_KEY is not configured; using browser voice fallback.',
    });
  }

  let userTranscript = hasTranscript ? rawTranscript.trim() : '';
  let detectedLang = lang || 'en';
  let detectedLangName = LANG_NAMES[lang] || 'English';

  try {
    let englishKeywords = '';

    if (hasAudio) {
      const stt = await transcribeAndDetectAudio({
        apiKey,
        configuredModel,
        audioBase64: cleanAudioB64,
        mimeType: normalizedMime,
        fallbackLang: lang,
      });

      if (stt.isEmpty || !stt.transcript) {
        const emptyReply =
          lang === 'mr'
            ? 'मला तुमचा आवाज स्पष्ट ऐकू आला नाही. कृपया पुन्हा बोलून विचारा.'
            : lang === 'hi'
            ? 'मुझे आपकी आवाज़ स्पष्ट सुनाई नहीं दी। कृपया फिर से बोलकर पूछें।'
            : 'I could not hear that clearly. Please tap the mic and speak your question again.';
        const tts = await synthesizeGeminiSpeech({ apiKey, text: emptyReply });
        return res.json({
          voiceOnly: true,
          transcript: '',
          reply: emptyReply,
          detectedLang: lang,
          detectedLangName: LANG_NAMES[lang] || 'English',
          audioBase64: tts?.audioBase64 || null,
          audioMimeType: tts?.audioMimeType || null,
          sources: [],
          grounded: false,
          usedGemini: true,
          usedGeminiTts: Boolean(tts),
        });
      }

      userTranscript = stt.transcript;
      detectedLang = stt.languageCode;
      detectedLangName = stt.languageName;
      englishKeywords = stt.englishKeywords;
    }

    if (containsSensitiveDigits(userTranscript)) {
      const warn = getSensitiveWarning(detectedLang);
      const tts = await synthesizeGeminiSpeech({ apiKey, text: warn });
      return res.json({
        voiceOnly: true,
        transcript: '',
        reply: warn,
        detectedLang,
        detectedLangName,
        audioBase64: tts?.audioBase64 || null,
        audioMimeType: tts?.audioMimeType || null,
        sources: [],
        grounded: false,
        usedGemini: true,
        usedGeminiTts: Boolean(tts),
      });
    }

    const searchQuery = `${userTranscript} ${englishKeywords}`.trim();
    const relevantSchemes = selectRelevantSchemes(schemes, searchQuery, resultsSummary);
    const contextLang = ['en', 'hi', 'mr'].includes(detectedLang) ? detectedLang : lang;
    const contextPayload = buildContextPayload(relevantSchemes, resultsSummary, contextLang);

    let replyText = '';
    let modelUsed = configuredModel;
    let groundedSources = [];

    if (hasAudio) {
      const voiceSystemPrompt = [
        'You are the Haq Saathi Voice Assistant, an Indian civic welfare voice helper.',
        `CRITICAL LANGUAGE RULE: The user spoke in ${detectedLangName} (${detectedLang}). You MUST reply 100% in ${detectedLangName} (${detectedLang}) only. NEVER reply in English unless the user spoke in English. Use native script (e.g. Devanagari for Hindi/Marathi) so text-to-speech pronounces it accurately.`,
        'Respond ONLY with conversational spoken text suitable for reading aloud: 2 to 4 short, clear, warm sentences.',
        'Do NOT include markdown, bullet points, asterisks, emojis, or raw full URLs (mention short portal names like scholarships.gov.in or the official PM-KISAN portal instead).',
        'Answer ONLY about Indian government scholarships, farmer/rural welfare schemes, and using Haq Saathi.',
        'NEVER make a final eligibility decision or guarantee an amount yourself — point the user to their Haq Saathi results and remind them to confirm on the official portal.',
        'NEVER ask for Aadhaar number, bank account details, or OTP.',
      ].join(' ');

      const contents = [
        ...sanitizeHistory(history),
        {
          role: 'user',
          parts: [
            {
              text: `Verified Scheme & Eligibility Context (JSON):\n${JSON.stringify(
                contextPayload
              )}\n\nSpoken User Question (${detectedLangName}): ${userTranscript}`,
            },
          ],
        },
      ];

      const result = await runGeminiWithFallbacks({
        apiKey,
        configuredModel,
        systemPrompt: voiceSystemPrompt,
        contents,
        allowGrounding: true,
        generationConfig: { maxOutputTokens: 320 },
      });
      replyText = result.text.trim();
      modelUsed = result.model;
      const groundingChunks = result.candidate?.groundingMetadata?.groundingChunks || [];
      groundedSources = groundingChunks
        .filter((c) => c.web?.uri)
        .map((c) => ({ title: c.web.title || c.web.uri, url: c.web.uri }));
    } else {
      const voiceSystemPrompt = [
        'You are the Haq Saathi Voice Assistant, an Indian civic welfare voice helper.',
        'CRITICAL LANGUAGE RULE: Detect the exact language of the user question and write your reply 100% in that SAME language and native script. Never answer in English if the user wrote/spoke in Hindi, Marathi, or another language.',
        'Keep the reply concise (2 to 4 short, clear, warm sentences) suitable for voice playback only, with no markdown, bullets, asterisks, emojis, or raw URLs.',
        'Answer ONLY about Indian government scholarships, farmer/rural welfare schemes, and using Haq Saathi.',
        'NEVER make a final eligibility decision yourself or ask for Aadhaar, bank details, or OTP.',
        'Return ONLY JSON with keys: languageCode, languageName, reply.',
      ].join(' ');

      const contents = [
        ...sanitizeHistory(history),
        {
          role: 'user',
          parts: [
            {
              text: `Verified Scheme & Eligibility Context (JSON):\n${JSON.stringify(
                contextPayload
              )}\n\nUser Question: ${userTranscript}`,
            },
          ],
        },
      ];

      const result = await runGeminiWithFallbacks({
        apiKey,
        configuredModel,
        systemPrompt: voiceSystemPrompt,
        contents,
        allowGrounding: false,
        generationConfig: {
          maxOutputTokens: 380,
          responseMimeType: 'application/json',
        },
      });
      modelUsed = result.model;
      const parsed = parseJsonObject(result.text) || {};
      replyText = (parsed.reply || result.text || '').trim();
      if (typeof parsed.languageCode === 'string' && parsed.languageCode.trim()) {
        detectedLang = parsed.languageCode.trim().toLowerCase().slice(0, 8);
      }
      if (typeof parsed.languageName === 'string' && parsed.languageName.trim()) {
        detectedLangName = parsed.languageName.trim();
      }
    }

    const tts = await synthesizeGeminiSpeech({ apiKey, text: replyText });
    const schemeSources = relevantSchemes.slice(0, 3).map((s) => ({
      title: s.name?.[contextLang] || s.name?.en,
      url: s.official_url,
    }));

    return res.json({
      voiceOnly: true,
      transcript: userTranscript,
      reply: replyText,
      detectedLang,
      detectedLangName,
      audioBase64: tts?.audioBase64 || null,
      audioMimeType: tts?.audioMimeType || null,
      sources: groundedSources.length > 0 ? groundedSources : schemeSources,
      grounded: groundedSources.length > 0,
      usedGemini: true,
      usedGeminiTts: Boolean(tts),
      model: modelUsed,
      ttsModel: tts?.ttsModel || null,
    });
  } catch (lastErr) {
    console.error('[chat/voice] Gemini voice assistant failed:', lastErr?.message || lastErr, lastErr?.cause || '');
    if (hasAudio && !userTranscript) {
      return res.status(503).json({
        error: 'Gemini voice service temporarily unavailable. Please try speaking again.',
        details: formatGeminiErrorNotice(lastErr),
      });
    }
    const fallbackLang = ['en', 'hi', 'mr'].includes(detectedLang) ? detectedLang : lang;
    const relevantSchemes = selectRelevantSchemes(schemes, userTranscript, resultsSummary);
    const fallback = buildDeterministicRagReply(userTranscript, fallbackLang, relevantSchemes, resultsSummary);
    return res.json({
      ...fallback,
      voiceOnly: true,
      transcript: userTranscript,
      detectedLang: fallbackLang,
      detectedLangName: LANG_NAMES[fallbackLang] || detectedLangName,
      audioBase64: null,
      audioMimeType: null,
      usedGeminiTts: false,
      fallbackNotice: formatGeminiErrorNotice(lastErr),
    });
  }
});

export default router;
