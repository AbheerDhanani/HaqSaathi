import { INDIAN_STATES_AND_UTS } from './states.js';

const LANG_MAP = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
};

export function isSpeechRecognitionSupported() {
  return typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function isSpeechSynthesisSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function startVoiceRecognition({ lang = 'en', onResult, onError, onEnd }) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    onError?.('unsupported');
    return null;
  }
  const recognition = new SpeechRecognition();
  recognition.lang = LANG_MAP[lang] || 'en-IN';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript || '';
    onResult?.(transcript);
  };
  recognition.onerror = (event) => {
    onError?.(event.error || 'recognition_error');
  };
  recognition.onend = () => {
    onEnd?.();
  };

  try {
    recognition.start();
    return recognition;
  } catch (err) {
    onError?.(err?.message || 'start_failed');
    return null;
  }
}

export function speakText(text, lang = 'en', onEnd) {
  if (!isSpeechSynthesisSupported()) return false;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const shortLang = (lang || 'en').split('-')[0].toLowerCase();
    const targetLang = LANG_MAP[shortLang] || (lang.includes('-') ? lang : `${shortLang}-IN`);
    utterance.lang = targetLang;
    const voices = window.speechSynthesis.getVoices() || [];
    const match =
      voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(shortLang));
    if (match) utterance.voice = match;
    utterance.rate = 0.96;
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function stopSpeaking() {
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function isAudioRecordingSupported() {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  );
}

function pickRecordingMimeType() {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || '';
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

export async function startAudioRecorder({
  onStop,
  onError,
  onLevel,
  maxDurationMs = 25000,
  silenceAutoStopMs = 1600,
} = {}) {
  if (!isAudioRecordingSupported()) {
    onError?.('unsupported');
    return null;
  }

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
  } catch (err) {
    // Retry with plain { audio: true } in case constraints are unsupported
    if (err?.name === 'OverconstrainedError' || err?.name === 'ConstraintNotSatisfiedError') {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (retryErr) {
        err = retryErr;
      }
    }
    if (!stream) {
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
        onError?.('permission_denied');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        onError?.('no_mic_found');
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        onError?.('mic_busy');
      } else {
        onError?.(err?.message || 'mic_error');
      }
      return null;
    }
  }

  const preferredMime = pickRecordingMimeType();
  let recorder;
  try {
    recorder = preferredMime
      ? new MediaRecorder(stream, { mimeType: preferredMime })
      : new MediaRecorder(stream);
  } catch {
    try {
      recorder = new MediaRecorder(stream);
    } catch (err) {
      stream.getTracks().forEach((track) => track.stop());
      onError?.(err?.message || 'recorder_init_failed');
      return null;
    }
  }

  const chunks = [];
  const startedAt = Date.now();
  let cancelled = false;
  let timerId = null;
  let monitorId = null;
  let audioCtx = null;

  const releaseResources = () => {
    if (timerId) {
      clearTimeout(timerId);
      timerId = null;
    }
    if (monitorId) {
      clearInterval(monitorId);
      monitorId = null;
    }
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    stream.getTracks().forEach((track) => track.stop());
    onLevel?.(0);
  };

  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) chunks.push(event.data);
  };

  recorder.onerror = (event) => {
    releaseResources();
    if (!cancelled) onError?.(event?.error?.message || 'recording_error');
  };

  recorder.onstop = async () => {
    releaseResources();
    if (cancelled) return;
    try {
      const mimeType = recorder.mimeType || preferredMime || 'audio/webm';
      const blob = new Blob(chunks, { type: mimeType });
      if (blob.size < 200) {
        onError?.('empty_audio');
        return;
      }
      const audioBase64 = await blobToBase64(blob);
      onStop?.({
        audioBase64,
        mimeType,
        durationMs: Date.now() - startedAt,
      });
    } catch (err) {
      onError?.(err?.message || 'encode_failed');
    }
  };

  timerId = setTimeout(() => {
    if (recorder.state === 'recording') recorder.stop();
  }, maxDurationMs);

  try {
    recorder.start(250);
  } catch (err) {
    releaseResources();
    onError?.(err?.message || 'start_failed');
    return null;
  }

  // Optional live mic level + automatic silence-after-speech stop
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.fftSize);
      let heardSpeech = false;
      let lastSpeechAt = Date.now();

      monitorId = setInterval(() => {
        if (recorder.state !== 'recording') return;
        analyser.getByteTimeDomainData(dataArray);
        let maxDev = 0;
        for (let i = 0; i < dataArray.length; i += 1) {
          const dev = Math.abs(dataArray[i] - 128);
          if (dev > maxDev) maxDev = dev;
        }
        const level = Math.min(1, maxDev / 48);
        onLevel?.(level);

        if (maxDev >= 7) {
          heardSpeech = true;
          lastSpeechAt = Date.now();
        } else if (
          silenceAutoStopMs > 0 &&
          heardSpeech &&
          Date.now() - startedAt > 1200 &&
          Date.now() - lastSpeechAt >= silenceAutoStopMs
        ) {
          recorder.stop();
        }
      }, 120);
    }
  } catch {
    // Continue manual stop mode if AudioContext isn't available
  }

  return {
    stop: () => {
      if (recorder.state === 'recording') recorder.stop();
    },
    cancel: () => {
      cancelled = true;
      if (recorder.state === 'recording') recorder.stop();
      else releaseResources();
    },
  };
}

export async function fileToAudioPayload(file) {
  const audioBase64 = await blobToBase64(file);
  return {
    audioBase64,
    mimeType: file.type || 'audio/wav',
  };
}

export function createAudioUrlFromBase64(audioBase64, mimeType = 'audio/wav') {
  const binary = atob(audioBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

/**
 * Parses spoken answers like "Age 20 Maharashtra OBC income 150000" or Hindi/Marathi equivalents.
 */
export function parseSpokenProfile(transcript) {
  const text = (transcript || '').toLowerCase();
  const patch = {};

  const ageMatch = text.match(/(?:age|vay|वय|umra|उम्र)\s*(?:is|hai|आहे)?\s*(\d{1,2})/i);
  if (ageMatch) patch.age = Number(ageMatch[1]);

  const incomeLakh = text.match(/(?:income|utpanna|उत्पन्न|aay|आय)\s*(?:is|hai|आहे)?\s*(\d+(?:\.\d+)?)\s*(?:lakh|lakhs|लाख)/i);
  const incomeNum = text.match(/(?:income|utpanna|उत्पन्न|aay|आय)\s*(?:is|hai|आहे)?\s*(\d{4,8})/i);
  if (incomeLakh) patch.annual_income = Math.round(Number(incomeLakh[1]) * 100000);
  else if (incomeNum) patch.annual_income = Number(incomeNum[1]);

  const pctMatch = text.match(/(\d{2}(?:\.\d+)?)\s*(?:%|percent|टक्के|प्रतिशत)/i);
  if (pctMatch) patch.last_exam_percentage = Number(pctMatch[1]);

  if (/\b(female|woman|girl|mahila|महिला|मुलगी)\b/i.test(text)) patch.gender = 'female';
  else if (/\b(male|man|boy|purush|पुरुष)\b/i.test(text)) patch.gender = 'male';

  if (/\b(sc|scheduled caste|अनुसूचित जाती|अनुसूचित जाति)\b/i.test(text)) patch.caste = 'SC';
  else if (/\b(st|scheduled tribe|अनुसूचित जमाती|अनुसूचित जनजाति)\b/i.test(text)) patch.caste = 'ST';
  else if (/\b(obc|ओबीसी)\b/i.test(text)) patch.caste = 'OBC';
  else if (/\b(ews|ईडब्ल्यूएस)\b/i.test(text)) patch.caste = 'EWS';
  else if (/\b(vjnt|nt)\b/i.test(text)) patch.caste = 'VJNT';
  else if (/\b(sbc)\b/i.test(text)) patch.caste = 'SBC';
  else if (/\b(ebc)\b/i.test(text)) patch.caste = 'EBC';
  else if (/\b(general|open|खुला|सामान्य)\b/i.test(text)) patch.caste = 'General';

  if (/\b(student|vidyarthi|विद्यार्थी|छात्र)\b/i.test(text) && /\b(farmer|shetkari|शेतकरी|किसान)\b/i.test(text)) {
    patch.occupation = 'both';
  } else if (/\b(farmer|shetkari|शेतकरी|किसान)\b/i.test(text)) {
    patch.occupation = 'farmer';
  } else if (/\b(student|vidyarthi|विद्यार्थी|छात्र)\b/i.test(text)) {
    patch.occupation = 'student';
  }

  for (const state of INDIAN_STATES_AND_UTS) {
    if (text.includes(state.toLowerCase())) {
      patch.state = state;
      break;
    }
  }
  if (!patch.state && (text.includes('महाराष्ट्र') || text.includes('maharashtra'))) {
    patch.state = 'Maharashtra';
  }

  return patch;
}

// ---------- Recording for AI transcription (works in Chrome, Safari, Edge and Firefox) ----------

export function isRecordingSupported() {
  return typeof window !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia) && typeof window.MediaRecorder !== 'undefined';
}

function encodeWav(samples, sampleRate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeStr = (off, str) => { for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i)); };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Uint8Array(buffer);
}

function toBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  return btoa(binary);
}

/** Converts any recorded clip to 16 kHz mono WAV, which every AI speech model accepts. */
async function blobToWavBase64(blob) {
  const arrayBuf = await blob.arrayBuffer();
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const ctx = new Ctx();
  const decoded = await new Promise((resolve, reject) => {
    const p = ctx.decodeAudioData(arrayBuf, resolve, reject);
    if (p && typeof p.then === 'function') p.then(resolve, reject);
  });
  ctx.close?.();
  const targetRate = 16000;
  const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * targetRate), targetRate);
  const src = offline.createBufferSource();
  src.buffer = decoded;
  src.connect(offline.destination);
  src.start();
  const rendered = await offline.startRendering();
  return toBase64(encodeWav(rendered.getChannelData(0), targetRate));
}

/**
 * Starts recording from the microphone. Returns { stop() } once recording has started.
 * onDone(base64Wav) is called after stop() or after maxMs. onError(code) on failure:
 * 'not-allowed' (mic blocked), 'no-mic', 'too-short', 'decode', or a message.
 */
export async function startRecording({ maxMs = 20000, onDone, onError }) {
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (err) {
    onError?.(err?.name === 'NotAllowedError' || err?.name === 'SecurityError' ? 'not-allowed' : 'no-mic');
    return null;
  }
  const chunks = [];
  const recorder = new MediaRecorder(stream);
  const startedAt = Date.now();
  recorder.ondataavailable = (e) => e.data?.size && chunks.push(e.data);
  recorder.onstop = async () => {
    stream.getTracks().forEach((tr) => tr.stop());
    if (Date.now() - startedAt < 700 || !chunks.length) {
      onError?.('too-short');
      return;
    }
    try {
      const wav = await blobToWavBase64(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }));
      onDone?.(wav);
    } catch {
      onError?.('decode');
    }
  };
  recorder.start();
  const timer = setTimeout(() => recorder.state === 'recording' && recorder.stop(), maxMs);
  return {
    stop() {
      clearTimeout(timer);
      if (recorder.state === 'recording') recorder.stop();
    },
  };
}
