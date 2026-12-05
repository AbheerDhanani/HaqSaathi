import React, { useEffect, useRef, useState } from 'react';
import {
  MessageSquare,
  Send,
  X,
  Mic,
  Square,
  Play,
  Volume2,
  AudioLines,
  RotateCcw,
  Loader2,
  Upload,
  ThumbsUp,
  ThumbsDown,
  ExternalLink,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext.jsx';
import {
  createAudioUrlFromBase64,
  fileToAudioPayload,
  isAudioRecordingSupported,
  isSpeechRecognitionSupported,
  speakText,
  startAudioRecorder,
  startVoiceRecognition,
  stopSpeaking,
} from '../utils/voice.js';
import HaqSaathiLogo from './HaqSaathiLogo.jsx';
import { apiUrl } from '../utils/api.js';

export default function ChatbotWidget({ isOpen, onToggle, onOpen, request, results = [] }) {
  const { lang, t, pickLocalized } = useI18n();
  const [messages, setMessages] = useState([
    { id: 'welcome', role: 'assistant', text: null, sources: [], feedback: null },
  ]);
  const [voiceHistory, setVoiceHistory] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceMode, setVoiceMode] = useState(false);
  const [speakingId, setSpeakingId] = useState(null);
  const [voiceStatus, setVoiceStatus] = useState('idle'); // idle | listening | thinking | speaking | error
  const [voiceError, setVoiceError] = useState('');
  const [micLevel, setMicLevel] = useState(0);
  const [lastVoiceReply, setLastVoiceReply] = useState(null);

  const recorderRef = useRef(null);
  const startingMicRef = useRef(false);
  const audioRef = useRef(null);
  const audioUrlsRef = useRef([]);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);

  const buildResultsSummary = () =>
    results.slice(0, 10).map((r) => ({
      id: r.scheme.id,
      name: pickLocalized(r.scheme.name),
      group: r.group,
      status: r.evaluation.status,
      deadline: r.deadline.status,
    }));

  const stopAllAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    stopSpeaking();
    setSpeakingId(null);
    setVoiceStatus((prev) => (prev === 'speaking' ? 'idle' : prev));
  };

  useEffect(() => {
    if (!isOpen) {
      startingMicRef.current = false;
      recorderRef.current?.cancel();
      recorderRef.current = null;
      setListening(false);
      setMicLevel(0);
      stopAllAudio();
    }
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, voiceError]);

  useEffect(() => {
    return () => {
      recorderRef.current?.cancel();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      stopSpeaking();
      audioUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      audioUrlsRef.current = [];
    };
  }, []);

  const playVoiceResponse = ({ id, audioUrl, fallbackText, detectedLang }) => {
    stopAllAudio();
    setSpeakingId(id);
    setVoiceStatus('speaking');

    const handleDone = () => {
      setSpeakingId((cur) => (cur === id ? null : cur));
      setVoiceStatus((cur) => (cur === 'speaking' ? 'idle' : cur));
    };

    if (audioUrl) {
      try {
        const audio = new Audio(audioUrl);
        audioRef.current = audio;
        audio.onended = () => {
          audioRef.current = null;
          handleDone();
        };
        audio.onerror = () => {
          audioRef.current = null;
          if (fallbackText) {
            const ok = speakText(fallbackText, detectedLang || lang, handleDone);
            if (!ok) handleDone();
          } else {
            handleDone();
          }
        };
        audio.play().catch(() => {
          if (fallbackText) {
            const ok = speakText(fallbackText, detectedLang || lang, handleDone);
            if (!ok) handleDone();
          } else {
            handleDone();
          }
        });
        return;
      } catch {
        // fall through to browser speech synthesis
      }
    }

    if (fallbackText) {
      const ok = speakText(fallbackText, detectedLang || lang, handleDone);
      if (!ok) handleDone();
    } else {
      handleDone();
    }
  };

  const sendVoicePayload = async ({ audioBase64, mimeType, transcript }) => {
    setLoading(true);
    setVoiceStatus('thinking');
    setVoiceError('');

    const combinedHistory = [
      ...messages
        .filter((m) => m.id !== 'welcome' && (m.historyText || m.text))
        .map((m) => ({ role: m.role, text: m.historyText || m.text })),
      ...voiceHistory,
    ].slice(-8);

    try {
      const res = await fetch(apiUrl('/api/chat/voice'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          mimeType,
          transcript,
          lang,
          resultsSummary: buildResultsSummary(),
          history: combinedHistory,
        }),
      });

      if (res.status === 429) {
        setVoiceStatus('error');
        setVoiceError(t('chat.rateLimited'));
        return;
      }

      if (!res.ok) throw new Error('Voice request failed');
      const data = await res.json();

      let audioUrl = null;
      if (data.audioBase64) {
        audioUrl = createAudioUrlFromBase64(data.audioBase64, data.audioMimeType || 'audio/wav');
        audioUrlsRef.current.push(audioUrl);
      }

      const replyId = `${Date.now()}-va`;
      const detectedLang = data.detectedLang || lang;
      const detectedLangName = data.detectedLangName || detectedLang.toUpperCase();
      const replyObj = {
        id: replyId,
        audioUrl,
        fallbackText: data.reply || '',
        detectedLang,
        detectedLangName,
        sources: data.sources || [],
        usedGeminiTts: Boolean(data.usedGeminiTts),
        fallbackNotice: data.fallbackNotice || null,
      };

      if (data.transcript || data.reply) {
        setVoiceHistory((prev) =>
          [
            ...prev,
            ...(data.transcript ? [{ role: 'user', text: data.transcript }] : []),
            ...(data.reply ? [{ role: 'assistant', text: data.reply }] : []),
          ].slice(-8)
        );
      }

      setLastVoiceReply(replyObj);

      if (!voiceMode) {
        setMessages((prev) => [
          ...prev,
          {
            id: `${Date.now()}-vu`,
            role: 'user',
            voiceMessage: true,
            detectedLangName,
            historyText: data.transcript || '',
          },
          {
            id: replyId,
            role: 'assistant',
            voiceOnly: true,
            audioUrl,
            fallbackText: data.reply || '',
            detectedLang,
            detectedLangName,
            historyText: data.reply || '',
            sources: data.sources || [],
            fallbackNotice: data.fallbackNotice || null,
            feedback: null,
          },
        ]);
      }

      playVoiceResponse(replyObj);
    } catch {
      setVoiceStatus('error');
      setVoiceError(t('chat.errorFriendly'));
    } finally {
      setLoading(false);
    }
  };

  const sendMessage = async (textToSend) => {
    const clean = (textToSend ?? input).trim();
    if (!clean || loading) return;
    if (clean.length > 600) return;

    const userMsg = { id: Date.now() + '-u', role: 'user', text: clean };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    const resultsSummary = buildResultsSummary();

    const history = messages
      .filter((m) => m.id !== 'welcome' && (m.historyText || m.text))
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.historyText || m.text }));

    try {
      const res = await fetch(apiUrl('/api/chat'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: clean, lang, resultsSummary, history }),
      });

      if (res.status === 429) {
        setMessages((prev) => [
          ...prev,
          { id: Date.now() + '-r', role: 'assistant', text: t('chat.rateLimited'), sources: [] },
        ]);
        return;
      }

      if (!res.ok) throw new Error('Chat request failed');
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + '-a',
          role: 'assistant',
          text: data.reply || t('chat.errorFriendly'),
          sources: data.sources || [],
          fallbackNotice: data.fallbackNotice || null,
          feedback: null,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: Date.now() + '-e', role: 'assistant', text: t('chat.errorFriendly'), sources: [] },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const startBrowserSpeechFallback = () => {
    if (!isSpeechRecognitionSupported()) return false;
    setListening(true);
    setVoiceStatus('listening');
    const recognition = startVoiceRecognition({
      lang,
      onResult: (transcript) => {
        setListening(false);
        if (transcript?.trim()) {
          sendVoicePayload({ transcript: transcript.trim() });
        } else {
          setVoiceStatus('idle');
        }
      },
      onError: (err) => {
        setListening(false);
        setVoiceStatus('error');
        setVoiceError(
          err === 'not-allowed' || err === 'service-not-allowed'
            ? t('chat.micDenied')
            : t('form.voiceUnsupported')
        );
      },
      onEnd: () => setListening(false),
    });
    return Boolean(recognition);
  };

  const handleVoiceQuestion = async () => {
    if (loading || startingMicRef.current) return;

    // Clicking while recording stops and sends the voice clip to Gemini
    if (listening && recorderRef.current) {
      recorderRef.current.stop();
      recorderRef.current = null;
      setListening(false);
      setMicLevel(0);
      return;
    }

    stopAllAudio();
    setVoiceError('');

    if (isAudioRecordingSupported()) {
      startingMicRef.current = true;
      setListening(true);
      setVoiceStatus('listening');
      try {
        const controller = await startAudioRecorder({
          onLevel: (level) => setMicLevel(level),
          onStop: ({ audioBase64, mimeType }) => {
            recorderRef.current = null;
            setListening(false);
            setMicLevel(0);
            sendVoicePayload({ audioBase64, mimeType });
          },
          onError: (errCode) => {
            recorderRef.current = null;
            setListening(false);
            setMicLevel(0);

            if (errCode !== 'permission_denied' && errCode !== 'empty_audio' && startBrowserSpeechFallback()) {
              return;
            }

            setVoiceStatus('error');
            setVoiceError(
              errCode === 'permission_denied'
                ? t('chat.micDenied')
                : errCode === 'no_mic_found'
                ? t('chat.noMicFound')
                : errCode === 'mic_busy'
                ? t('chat.micBusy')
                : errCode === 'empty_audio'
                ? t('chat.voiceEmpty')
                : t('form.voiceUnsupported')
            );
          },
        });
        if (controller) {
          recorderRef.current = controller;
        } else {
          setListening(false);
        }
      } catch {
        setListening(false);
        if (!startBrowserSpeechFallback()) {
          setVoiceStatus('error');
          setVoiceError(t('form.voiceUnsupported'));
        }
      } finally {
        startingMicRef.current = false;
      }
      return;
    }

    if (!startBrowserSpeechFallback()) {
      setVoiceStatus('error');
      setVoiceError(t('form.voiceUnsupported'));
    }
  };

  const handleAudioFileUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || loading) return;
    if (file.size > 3_500_000) {
      setVoiceStatus('error');
      setVoiceError(t('chat.audioTooLarge'));
      return;
    }
    try {
      const payload = await fileToAudioPayload(file);
      sendVoicePayload(payload);
    } catch {
      setVoiceStatus('error');
      setVoiceError(t('chat.errorFriendly'));
    }
  };

  const cancelVoiceRecording = () => {
    startingMicRef.current = false;
    recorderRef.current?.cancel();
    recorderRef.current = null;
    setListening(false);
    setMicLevel(0);
    setVoiceStatus('idle');
  };

  const toggleVoiceMode = () => {
    if (listening) cancelVoiceRecording();
    stopAllAudio();
    setVoiceError('');
    setVoiceMode((prev) => !prev);
  };

  // Header / landing / launcher buttons can open the panel directly in voice or text mode.
  useEffect(() => {
    if (!isOpen || !request) return;
    const wantVoice = request.mode === 'voice';
    if (listening) cancelVoiceRecording();
    stopAllAudio();
    setVoiceError('');
    setVoiceMode(wantVoice);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, request?.n]);

  const setFeedback = (id, val) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, feedback: val } : m)));
  };

  return (
    <div className="fixed bottom-4 right-4 z-40">
      {!isOpen ? (
        <div className="flex flex-col items-end gap-2.5">
          <button
            type="button"
            onClick={() => (onOpen ? onOpen('voice') : onToggle())}
            aria-label={t('chat.voiceLauncher')}
            title={t('chat.voiceLauncher')}
            className="inline-flex min-h-[54px] min-w-[54px] items-center justify-center gap-2.5 rounded-2xl border-2 border-[#c25710] bg-[#c25710] px-4 py-3 text-sm font-extrabold text-white shadow-lg hover:border-[#a3480c] hover:bg-[#a3480c] dark:border-[#f08c3a] dark:bg-[#f08c3a] dark:text-black sm:px-5"
          >
            <Mic className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{t('chat.voiceLauncher')}</span>
          </button>
          <button
            type="button"
            onClick={() => (onOpen ? onOpen('text') : onToggle())}
            aria-label={t('chat.buttonLabel')}
            title={t('chat.buttonLabel')}
            className="crisp-btn-primary inline-flex min-h-[54px] min-w-[54px] items-center justify-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-extrabold shadow-lg sm:px-5"
          >
            <MessageSquare className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{t('chat.buttonLabel')}</span>
          </button>
        </div>
      ) : (
        <div
          role="dialog"
          aria-label={t('chat.title')}
          className="flex h-[min(560px,calc(100vh-2rem))] w-[min(94vw,410px)] flex-col overflow-hidden rounded-3xl border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2 border-b-2 border-[#083c33] bg-[#0b4f43] px-4 py-3 text-white dark:border-[#0f3d34] dark:bg-[#1a5f51]">
            <div className="flex min-w-0 items-center gap-2.5 pr-1">
              <HaqSaathiLogo size={34} />
              <div className="min-w-0">
                <div className="truncate text-sm font-extrabold">{t('chat.title')}</div>
                <div className="truncate text-xs opacity-95">
                  {voiceMode ? t('chat.voiceAssistantSubtitle') : t('chat.subtitle')}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleVoiceMode}
                aria-pressed={voiceMode}
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold ${
                  voiceMode
                    ? 'border-amber-300 bg-amber-300 text-[#10201d]'
                    : 'border-white/30 bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                <AudioLines className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{voiceMode ? t('chat.textChatBtn') : t('chat.voiceAssistantBtn')}</span>
              </button>
              <button
                type="button"
                onClick={onToggle}
                aria-label={t('app.close')}
                className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-white/30 hover:bg-white/15"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {voiceMode ? (
            <div className="flex flex-1 flex-col items-center justify-between bg-[var(--bg-page)] p-5 text-center">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0b4f43]/30 bg-[var(--bg-tint-teal)] px-3 py-1 text-xs font-extrabold text-[#0b4f43] dark:border-[#28a389]/50 dark:text-[#6ee7b7]">
                  <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {t('chat.voiceOnlyBadge')}
                </span>
                <p className="text-sm font-medium text-[var(--text-secondary)]">
                  {t('chat.voiceSameLangHint')}
                </p>
              </div>

              <div className="flex flex-col items-center gap-4">
                <button
                  type="button"
                  disabled={loading}
                  onClick={speakingId ? stopAllAudio : handleVoiceQuestion}
                  style={
                    listening
                      ? { boxShadow: `0 0 0 ${Math.round(6 + micLevel * 18)}px rgba(225, 29, 72, 0.25)` }
                      : undefined
                  }
                  aria-label={
                    listening
                      ? t('chat.tapToSend')
                      : speakingId
                      ? t('chat.stopVoice')
                      : t('chat.tapToSpeak')
                  }
                  className={`relative flex h-28 w-28 items-center justify-center rounded-full border-[6px] shadow-lg ${
                    listening
                      ? 'border-rose-200 bg-rose-600 text-white dark:border-rose-900'
                      : speakingId
                      ? 'border-amber-200 bg-amber-500 text-[#10201d] dark:border-amber-900'
                      : loading
                      ? 'border-[var(--bg-tint-teal)] bg-[#0b4f43]/70 text-white'
                      : 'border-[var(--bg-tint-teal)] bg-[#0b4f43] text-white hover:bg-[#083c33] dark:bg-[#28a389] dark:text-black'
                  }`}
                >
                  {loading ? (
                    <Loader2 className="h-10 w-10 animate-spin" aria-hidden="true" />
                  ) : listening ? (
                    <Square className="h-9 w-9" aria-hidden="true" />
                  ) : speakingId ? (
                    <AudioLines className="h-10 w-10 animate-pulse" aria-hidden="true" />
                  ) : (
                    <Mic className="h-10 w-10" aria-hidden="true" />
                  )}
                </button>

                <div className="min-h-[40px] space-y-1">
                  <div className="text-base font-extrabold text-[var(--text-primary)]">
                    {listening
                      ? t('chat.voiceListening')
                      : loading
                      ? t('chat.voiceThinking')
                      : speakingId
                      ? `${t('chat.voiceSpeaking')} (${lastVoiceReply?.detectedLangName || lang.toUpperCase()})`
                      : t('chat.tapToSpeak')}
                  </div>
                  {voiceError && (
                    <div className="space-y-1.5 text-sm font-semibold text-rose-700 dark:text-rose-300">
                      <div>{voiceError}</div>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border-2 border-current px-3 py-1 text-xs font-extrabold hover:opacity-80"
                      >
                        <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{t('chat.uploadAudioBtn')}</span>
                      </button>
                    </div>
                  )}
                </div>

                {listening && (
                  <button
                    type="button"
                    onClick={cancelVoiceRecording}
                    className="min-h-[40px] rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-1.5 text-sm font-bold text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                  >
                    {t('chat.cancelVoice')}
                  </button>
                )}
              </div>

              <div className="flex w-full items-center justify-between gap-2 border-t-2 border-[var(--border-divider)] pt-3 text-xs">
                {lastVoiceReply ? (
                  <>
                    <span className="truncate text-[var(--text-secondary)]">
                      {t('chat.detectedLanguage')}: <strong>{lastVoiceReply.detectedLangName}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        speakingId === lastVoiceReply.id
                          ? stopAllAudio()
                          : playVoiceResponse(lastVoiceReply)
                      }
                      className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 font-extrabold text-[var(--text-primary)] hover:border-[#0b4f43] dark:hover:border-[#28a389]"
                    >
                      {speakingId === lastVoiceReply.id ? (
                        <>
                          <Square className="h-3.5 w-3.5" />
                          <span>{t('chat.stopVoice')}</span>
                        </>
                      ) : (
                        <>
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>{t('chat.replayVoice')}</span>
                        </>
                      )}
                    </button>
                  </>
                ) : (
                  <span className="w-full text-center text-xs font-medium text-[var(--text-secondary)]">
                    {t('chat.voicePrivacyHint')}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="flex-1 space-y-3 overflow-y-auto bg-[var(--bg-page)] p-4 text-sm">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-2xl border p-3.5 ${
                      m.role === 'user'
                        ? 'ml-8 rounded-br-md border-[#0b4f43] bg-[#0b4f43] text-white dark:border-[#28a389] dark:bg-[#28a389] dark:text-black'
                        : 'mr-4 rounded-bl-md border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    }`}
                  >
                    {m.voiceMessage ? (
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        <Mic className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {t('chat.voiceQuestionSent')} ({m.detectedLangName})
                        </span>
                      </div>
                    ) : m.voiceOnly ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-sm font-bold">
                            <AudioLines
                              aria-hidden="true"
                              className={`h-4 w-4 shrink-0 text-[#0b4f43] dark:text-[#6ee7b7] ${
                                speakingId === m.id ? 'animate-pulse' : ''
                              }`}
                            />
                            <span>
                              {speakingId === m.id
                                ? `${t('chat.voiceSpeaking')} (${m.detectedLangName})`
                                : `${t('chat.voiceReplyLabel')} (${m.detectedLangName})`}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              speakingId === m.id ? stopAllAudio() : playVoiceResponse(m)
                            }
                            aria-label={speakingId === m.id ? t('chat.stopVoice') : t('chat.replayVoice')}
                            className="crisp-btn-primary inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-extrabold"
                          >
                            {speakingId === m.id ? (
                              <>
                                <Square className="h-3 w-3" />
                                <span>{t('chat.stopVoice')}</span>
                              </>
                            ) : (
                              <>
                                <Play className="h-3 w-3" />
                                <span>{t('chat.replayVoice')}</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="whitespace-pre-wrap text-sm font-medium leading-relaxed">
                        {m.id === 'welcome' ? t('chat.welcome') : m.text}
                      </div>
                    )}

                    {m.fallbackNotice && (
                      <div className="mt-2 text-xs font-semibold text-[#c25710] dark:text-[#fbbf24]">
                        {m.fallbackNotice}
                      </div>
                    )}

                    {!m.voiceOnly && m.sources?.length > 0 && (
                      <div className="mt-2.5 border-t border-[var(--border-divider)] pt-2 text-xs">
                        <div className="font-extrabold">{t('chat.sourcesLabel')}:</div>
                        <ul className="mt-1 space-y-1">
                          {m.sources.map((src, i) => (
                            <li key={i}>
                              <a
                                href={src.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-bold text-[#0b4f43] underline dark:text-[#6ee7b7]"
                              >
                                <span className="max-w-[240px] truncate">{src.title}</span>
                                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {m.role === 'assistant' && m.id !== 'welcome' && (
                      <div className="mt-2.5 flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
                        {m.feedback ? (
                          <span>{t('chat.helpfulThanks')}</span>
                        ) : (
                          <>
                            <span>{t('chat.helpfulPrompt')}</span>
                            <button
                              type="button"
                              onClick={() => setFeedback(m.id, 'yes')}
                              aria-label={t('chat.helpfulYes')}
                              className="rounded-lg border border-[var(--border-subtle)] p-1.5 hover:border-[#0b4f43] hover:bg-[var(--bg-subtle)] dark:hover:border-[#28a389]"
                            >
                              <ThumbsUp className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setFeedback(m.id, 'no')}
                              aria-label={t('chat.helpfulNo')}
                              className="rounded-lg border border-[var(--border-subtle)] p-1.5 hover:border-[#0b4f43] hover:bg-[var(--bg-subtle)] dark:hover:border-[#28a389]"
                            >
                              <ThumbsDown className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                ))}
                {loading && (
                  <div
                    role="status"
                    className="mr-4 inline-flex items-center gap-2 rounded-2xl rounded-bl-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs font-bold text-[var(--text-secondary)]"
                  >
                    <Loader2 className="h-4 w-4 shrink-0 text-[#0b4f43] dark:text-[#6ee7b7]" aria-hidden="true" />
                    <span>{voiceStatus === 'thinking' ? t('chat.voiceThinking') : t('chat.thinking')}</span>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {voiceError && (
                <div role="alert" className="flex items-center justify-between gap-2 border-t-2 border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
                  <span>{voiceError}</span>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border-2 border-current px-2.5 py-0.5 font-extrabold"
                  >
                    <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t('chat.uploadAudioBtn')}</span>
                  </button>
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage();
                }}
                className="flex items-center gap-2 border-t-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
              >
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleVoiceQuestion}
                  aria-label={listening ? t('chat.tapToSend') : t('chat.mic')}
                  title={listening ? t('chat.tapToSend') : t('chat.mic')}
                  className={`flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border-2 ${
                    listening
                      ? 'border-rose-700 bg-rose-600 text-white'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-page)] hover:border-[#0b4f43] dark:hover:border-[#28a389]'
                  }`}
                >
                  {listening ? <Square className="h-5 w-5" aria-hidden="true" /> : <Mic className="h-5 w-5" aria-hidden="true" />}
                </button>
                <input
                  type="text"
                  maxLength={600}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={listening ? t('chat.voiceListening') : t('chat.placeholder')}
                  aria-label={t('chat.placeholder')}
                  className="min-h-[44px] min-w-0 flex-1 rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 text-sm font-medium hover:border-[var(--border-strong)] focus:border-[#0b4f43] dark:focus:border-[#28a389]"
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  aria-label={t('chat.send')}
                  className="crisp-btn-primary flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl disabled:opacity-40"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            </>
          )}
        </div>
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        onChange={handleAudioFileUpload}
        className="hidden"
      />
    </div>
  );
}
