import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Minimize2,
  X,
  Settings,
  PictureInPicture2,
  FlaskConical,
  SendHorizontal,
  Undo2,
  Wifi,
  WifiOff,
  Mic,
  MicOff,
  Play,
  Square,
} from 'lucide-react';
import { JarvisOrb, type OrbState } from './components/JarvisOrb';
import { DemoTestBar } from './components/DemoTestBar';
import { LanguageVoiceToolbar } from './components/LanguageVoiceToolbar';
import {
  DomainPanel,
  type PendingDisambiguation,
  type PendingOutlier,
  type RightTab,
} from './components/DomainPanel';
import { SettingsModal, type AppSettings } from './components/SettingsModal';
import {
  addLedgerEntry,
  exportLedgerSnapshot,
  getTodayStats,
  loadLedgerState,
  markReminderSent,
  resetDemoData,
  updateCustomerDetails,
  updateLedgerEntry,
  voidLastLedgerEntry,
  voidLedgerEntryById,
  type LedgerState,
} from './engine/ledgerStore';
import { matchCustomer } from './engine/fuzzyMatcher';
import { normalizeIndianNumber } from './engine/numberNormalizer';
import { getReplies } from './engine/i18nReplies';
import type { Customer } from './engine/seedCustomers';
import { parseUtterance, type BrainOutput, type DetectedLanguage } from './services/llmBrain';
import { processAudioInBrowser } from './services/geminiWebAudio';
import { NativeMicRecorder, WisprFlowVoiceInput } from './services/voiceInput';
import { speakReply } from './services/voiceOutput';
import {
  INDIAN_VOICE_PRESETS,
  getNeuralVoiceId,
  mapDetectedToLangKey,
  type IndianLangKey,
  type SelectedLanguage,
  type VoiceRate,
} from './services/indianVoices';
import type { WindowMode } from './types/window';

const SETTINGS_KEY = 'udhaarboli_settings_v1';
const isElectron = typeof window !== 'undefined' && Boolean(window.jarvisWindow);

function loadInitialSettings(): AppSettings {
  const envGemini = import.meta.env.VITE_GEMINI_API_KEY || '';
  const envOllamaUrl = import.meta.env.VITE_OLLAMA_URL || 'http://localhost:11434';
  const envOllamaModel = import.meta.env.VITE_OLLAMA_MODEL || 'qwen2.5:3b';
  const envVoiceUrl = import.meta.env.VITE_VOICESTUDIO_URL || 'http://localhost:3900/v1/audio/speech';

  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      const selectedLanguage: SelectedLanguage = parsed.selectedLanguage ?? 'auto';
      const voiceGender = parsed.voiceGender ?? 'female';
      const voiceRate: VoiceRate = parsed.voiceRate ?? 1.1;
      const initialVoiceLang: IndianLangKey =
        selectedLanguage === 'auto' ? 'hi' : selectedLanguage;
      return {
        brain: {
          mode: parsed.brain?.mode ?? 'ollama',
          ollamaUrl: parsed.brain?.ollamaUrl ?? envOllamaUrl,
          ollamaModel: parsed.brain?.ollamaModel ?? envOllamaModel,
          geminiApiKey: parsed.brain?.geminiApiKey ?? envGemini,
        },
        voiceOut: {
          voiceStudioUrl: parsed.voiceOut?.voiceStudioUrl ?? envVoiceUrl,
          voiceId: getNeuralVoiceId(initialVoiceLang, voiceGender),
          rate: voiceRate,
          muted: parsed.voiceOut?.muted ?? false,
        },
        voiceLang: parsed.voiceLang ?? 'en-IN',
        selectedLanguage,
        voiceGender,
        voiceRate,
        geminiVoiceModel: parsed.geminiVoiceModel ?? 'gemini-4-hydrogen',
        micDeviceId: parsed.micDeviceId ?? '',
        useWisprFlow: parsed.useWisprFlow ?? false,
        wisprFlowApiKey: parsed.wisprFlowApiKey ?? '',
      };
    }
  } catch {
    // Ignore
  }

  return {
    brain: {
      mode: 'ollama',
      ollamaUrl: envOllamaUrl,
      ollamaModel: envOllamaModel,
      geminiApiKey: envGemini,
    },
    voiceOut: {
      voiceStudioUrl: envVoiceUrl,
      voiceId: getNeuralVoiceId('hi', 'female'),
      rate: 1.1,
      muted: false,
    },
    voiceLang: 'en-IN',
    selectedLanguage: 'auto',
    voiceGender: 'female',
    voiceRate: 1.1,
    geminiVoiceModel: 'gemini-4-hydrogen',
    micDeviceId: '',
    useWisprFlow: false,
    wisprFlowApiKey: '',
  };
}

export default function App() {
  const [ledger, setLedger] = useState<LedgerState>(() => loadLedgerState());
  const [settings, setSettings] = useState<AppSettings>(() => loadInitialSettings());
  const [windowMode, setWindowMode] = useState<WindowMode>('display');
  const [isLocked, setIsLocked] = useState(false);

  const [orbState, setOrbState] = useState<OrbState>('idle');
  const [micVolume, setMicVolume] = useState(0);
  const [detectedLang, setDetectedLang] = useState<DetectedLanguage>('hinglish');
  const [transcriptLine, setTranscriptLine] = useState('Ready for your command...');
  const [replyLine, setReplyLine] = useState('Sharma Kirana ledger ready.');
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [lastRecordingUrl, setLastRecordingUrl] = useState<string | null>(null);
  const [isReplaying, setIsReplaying] = useState(false);
  const [floatStatus, setFloatStatus] = useState('');
  const [webOrbPos, setWebOrbPos] = useState<{ x: number; y: number }>(() => ({
    x: typeof window !== 'undefined' ? Math.max(24, window.innerWidth - 240) : 600,
    y: typeof window !== 'undefined' ? Math.max(24, window.innerHeight - 260) : 400,
  }));
  const floatStatusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const replayAudioRef = useRef<HTMLAudioElement | null>(null);
  const [manualInput, setManualInput] = useState('');

  const [activeTab, setActiveTab] = useState<RightTab>('recent');
  const [showDemoBar, setShowDemoBar] = useState(true);
  const [showSettings, setShowSettings] = useState(false);

  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineQueue, setOfflineQueue] = useState<string[]>([]);

  const [pendingDisambiguation, setPendingDisambiguation] = useState<PendingDisambiguation | null>(
    null
  );
  const [pendingOutlier, setPendingOutlier] = useState<PendingOutlier | null>(null);

  const [undoVisible, setUndoVisible] = useState(false);
  const [recentVoidedId, setRecentVoidedId] = useState<string | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const micRecorderRef = useRef(new NativeMicRecorder());
  const wisprRef = useRef(new WisprFlowVoiceInput('ws://localhost:8000/ws', settings.wisprFlowApiKey));
  const isSpeakingRef = useRef(false);

  // Single source of truth for active language
  const effectiveLang: IndianLangKey = useMemo(() => {
    if (settings.selectedLanguage !== 'auto') {
      return settings.selectedLanguage;
    }
    return mapDetectedToLangKey(detectedLang);
  }, [detectedLang, settings.selectedLanguage]);

  const replies = useMemo(() => getReplies(effectiveLang), [effectiveLang]);

  const handleSaveSettings = (next: AppSettings) => {
    const langKey: IndianLangKey =
      next.selectedLanguage === 'auto' ? mapDetectedToLangKey(detectedLang) : next.selectedLanguage;
    const synced: AppSettings = {
      ...next,
      voiceOut: {
        ...next.voiceOut,
        voiceId: getNeuralVoiceId(langKey, next.voiceGender),
        rate: next.voiceRate,
      },
    };
    setSettings(synced);
    wisprRef.current = new WisprFlowVoiceInput('ws://localhost:8000/ws', synced.wisprFlowApiKey);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(synced));
    } catch {
      // Ignore
    }
  };

  const triggerFloatStatus = useCallback((text: string) => {
    setFloatStatus(text);
    if (floatStatusTimerRef.current) clearTimeout(floatStatusTimerRef.current);
    floatStatusTimerRef.current = setTimeout(() => {
      setFloatStatus('');
    }, 4500);
  }, []);

  // Speak helper — non-blocking, uses effectiveLang Neural voice, pauses mic while speaking
  const say = useCallback(
    async (text: string, reopenListenAfter = false, overrideLang?: IndianLangKey) => {
      micRecorderRef.current.stop();
      wisprRef.current.stop();
      setMicVolume(0);
      isSpeakingRef.current = true;

      const langToUse = overrideLang ?? effectiveLang;
      const voiceId = getNeuralVoiceId(langToUse, settings.voiceGender);

      await speakReply(
        text,
        {
          ...settings.voiceOut,
          voiceId,
          rate: settings.voiceRate,
        },
        () => setOrbState('speaking'),
        () => {
          isSpeakingRef.current = false;
          setOrbState(pendingDisambiguation || pendingOutlier ? 'clarifying' : 'idle');
          if (reopenListenAfter) {
            setTimeout(() => startListening(), 250);
          }
        }
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      effectiveLang,
      pendingDisambiguation,
      pendingOutlier,
      settings.voiceGender,
      settings.voiceOut,
      settings.voiceRate,
    ]
  );

  // Test Voice plays preview audio ONLY — never overwrites the active transaction ticker
  const handleTestVoice = useCallback(() => {
    const preset = INDIAN_VOICE_PRESETS[effectiveLang] ?? INDIAN_VOICE_PRESETS.hi;
    void say(preset.testGreeting, false, effectiveLang);
  }, [effectiveLang, say]);

  // Window controls
  const switchWindowMode = useCallback(async (mode: WindowMode) => {
    if (window.jarvisWindow) {
      const state = await window.jarvisWindow.setMode(mode);
      setWindowMode(state.mode);
      setIsLocked(state.locked);
    } else {
      setWindowMode(mode);
    }
  }, []);

  // Show 10s Undo pill
  const triggerUndoPill = useCallback(() => {
    setUndoVisible(true);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    undoTimerRef.current = setTimeout(() => {
      setUndoVisible(false);
    }, 10000);
  }, []);

  // Commit a ledger write immediately (non-blocking TTS)
  const commitWrite = useCallback(
    (
      customer: Customer,
      type: 'CREDIT' | 'PAYMENT',
      amount: number,
      items: string[],
      rawTranscript: string,
      customReply?: string,
      langOverride?: IndianLangKey
    ) => {
      const { nextState } = addLedgerEntry(ledger, {
        customerId: customer.id,
        type,
        amount,
        items,
        rawTranscript,
      });
      setLedger(nextState);
      setActiveTab('recent');
      triggerUndoPill();

      const dict = getReplies(langOverride ?? effectiveLang);
      const reply =
        customReply?.trim() ||
        (type === 'CREDIT'
          ? dict.creditLogged(customer.name, amount)
          : dict.paymentLogged(customer.name, amount));
      setReplyLine(reply);
      triggerFloatStatus(`${type === 'CREDIT' ? '+' : '-'}₹${amount} ${customer.name}`);
      void say(reply, false, langOverride);
    },
    [effectiveLang, ledger, say, triggerFloatStatus, triggerUndoPill]
  );

  // Undo last entry
  const handleUndoLast = useCallback(
    (langOverride?: IndianLangKey) => {
      const { nextState, voidedEntry } = voidLastLedgerEntry(ledger);
      setLedger(nextState);
      setUndoVisible(false);
      const dict = getReplies(langOverride ?? effectiveLang);
      if (voidedEntry) {
        setRecentVoidedId(voidedEntry.id);
        setTimeout(() => setRecentVoidedId(null), 5000);
        const reply = dict.undoDone(voidedEntry.customerName, voidedEntry.amount);
        setReplyLine(reply);
        void say(reply, false, langOverride);
      } else {
        const reply = dict.nothingToUndo();
        setReplyLine(reply);
        void say(reply, false, langOverride);
      }
    },
    [effectiveLang, ledger, say]
  );

  const { aajUdhaar, aajJama } = useMemo(() => getTodayStats(ledger), [ledger]);

  // Shared guardrail & action executor for both text and Gemini native audio
  const handleBrainResult = useCallback(
    async (parsed: BrainOutput, text: string) => {
      setDetectedLang(parsed.detected_language);
      const turnLang: IndianLangKey =
        settings.selectedLanguage !== 'auto'
          ? settings.selectedLanguage
          : mapDetectedToLangKey(parsed.detected_language);
      const dict = getReplies(turnLang);

      // Anti-hallucination NO_SPEECH guard
      if (parsed.intent === 'NO_SPEECH' || !text.trim()) {
        setOrbState('idle');
        setTranscriptLine(dict.didntCatch());
        return;
      }

      // Handle verbal confirmation if an outlier card is currently open
      if (pendingOutlier) {
        if (/\b(haan|ha|yes|confirm|theek|ok|kar\s+do)\b/i.test(text)) {
          const target = pendingOutlier;
          setPendingOutlier(null);
          commitWrite(
            target.customer,
            target.intent === 'LOG_CREDIT' ? 'CREDIT' : 'PAYMENT',
            target.amount,
            target.items,
            target.rawTranscript,
            undefined,
            turnLang
          );
          return;
        }
        if (/\b(nahi|no|cancel|mat\s+karo|ruko)\b/i.test(text)) {
          setPendingOutlier(null);
          setOrbState('idle');
          const msg = dict.cancelled();
          setReplyLine(msg);
          void say(msg, false, turnLang);
          return;
        }
      }

      // Handle verbal disambiguation if cards are open
      if (pendingDisambiguation) {
        const picked = pendingDisambiguation.candidates.find((c) => {
          const parts = c.name.toLowerCase().split(' ');
          return parts.some((p) => text.toLowerCase().includes(p) && p !== 'ramesh');
        });
        if (picked) {
          const pending = pendingDisambiguation;
          setPendingDisambiguation(null);
          if (pending.amount && (pending.intent === 'LOG_CREDIT' || pending.intent === 'LOG_PAYMENT')) {
            commitWrite(
              picked,
              pending.intent === 'LOG_CREDIT' ? 'CREDIT' : 'PAYMENT',
              pending.amount,
              pending.items,
              pending.rawTranscript,
              undefined,
              turnLang
            );
            return;
          }
        }
      }

      // Window Control Commands
      if (parsed.intent === 'WINDOW_CONTROL' && parsed.window_action) {
        if (parsed.window_action === 'float') {
          await switchWindowMode('float');
        } else if (parsed.window_action === 'expand') {
          await switchWindowMode('display');
        } else if (parsed.window_action === 'lock') {
          if (window.jarvisWindow) {
            setIsLocked(await window.jarvisWindow.setLocked(true));
          } else {
            setIsLocked(true);
          }
        } else if (parsed.window_action === 'unlock') {
          if (window.jarvisWindow) {
            setIsLocked(await window.jarvisWindow.setLocked(false));
          } else {
            setIsLocked(false);
          }
        }
        setReplyLine(parsed.spoken_reply);
        void say(parsed.spoken_reply, false, turnLang);
        return;
      }

      // Undo
      if (parsed.intent === 'UNDO_LAST') {
        handleUndoLast(turnLang);
        return;
      }

      // Daily Summary ("Check today's balance", "Aaj ka total udhaar kitna hai?")
      if (parsed.intent === 'DAILY_SUMMARY') {
        setActiveTab('recent');
        const reply = dict.dailySummary(aajUdhaar, aajJama);
        setReplyLine(reply);
        void say(reply, false, turnLang);
        return;
      }

      // List Overdue
      if (parsed.intent === 'LIST_OVERDUE') {
        setActiveTab('reminders');
        const overdueCount = ledger.customers.filter((c) => c.balanceDue > 0).length;
        const reply =
          parsed.provider === 'gemini' && parsed.spoken_reply
            ? parsed.spoken_reply
            : dict.overdueCount(overdueCount);
        setReplyLine(reply);
        void say(reply, false, turnLang);
        return;
      }

      // Customer-targeted intents
      if (
        parsed.intent === 'LOG_CREDIT' ||
        parsed.intent === 'LOG_PAYMENT' ||
        parsed.intent === 'QUERY_BALANCE' ||
        parsed.intent === 'SEND_REMINDER'
      ) {
        const query = parsed.customer_query || text;
        const match = matchCustomer(query, ledger.customers);

        if (match.status === 'ambiguous') {
          setOrbState('clarifying');
          setPendingDisambiguation({
            intent: parsed.intent,
            amount: parsed.amount_inr,
            items: parsed.items,
            rawTranscript: text,
            candidates: match.candidates.map((c) => c.customer),
          });
          const names = match.candidates.map((c) => c.customer.name.split(' ')[1] || c.customer.name);
          const prompt = dict.disambiguate(query.split(' ')[0], names[0], names[1]);
          setReplyLine(prompt);
          void say(prompt, true, turnLang);
          return;
        }

        if (match.status === 'not_found') {
          setOrbState('clarifying');
          const msg = dict.customerNotFound();
          setReplyLine(msg);
          void say(msg, false, turnLang);
          return;
        }

        const customer = match.customer;

        if (parsed.intent === 'QUERY_BALANCE') {
          setActiveTab('customers');
          const msg = dict.balanceQuery(customer.name, customer.balanceDue);
          setReplyLine(msg);
          void say(msg, false, turnLang);
          return;
        }

        if (parsed.intent === 'SEND_REMINDER') {
          setActiveTab('reminders');
          const msg = dict.reminderReady(customer.name);
          setReplyLine(msg);
          void say(msg, false, turnLang);
          return;
        }

        // Guardrail: double-check self-correction & colloquial number normalization
        const norm = normalizeIndianNumber(text);
        const resolvedAmount =
          norm.hadCorrection && norm.amount !== null
            ? norm.amount
            : parsed.amount_inr && parsed.amount_inr > 0
            ? parsed.amount_inr
            : norm.amount;

        if (!resolvedAmount || resolvedAmount <= 0) {
          setOrbState('clarifying');
          const msg = dict.missingAmount(customer.name);
          setReplyLine(msg);
          void say(msg, false, turnLang);
          return;
        }

        // Outlier Gate (> ₹10,000)
        if (resolvedAmount > 10000) {
          setOrbState('clarifying');
          setPendingOutlier({
            customer,
            intent: parsed.intent,
            amount: resolvedAmount,
            items: parsed.items,
            rawTranscript: text,
          });
          const msg = dict.outlierConfirm(resolvedAmount);
          setReplyLine(msg);
          void say(msg, true, turnLang);
          return;
        }

        commitWrite(
          customer,
          parsed.intent === 'LOG_CREDIT' ? 'CREDIT' : 'PAYMENT',
          resolvedAmount,
          parsed.items,
          text,
          parsed.provider === 'gemini' ? parsed.spoken_reply : undefined,
          turnLang
        );
        return;
      }

      // Clarify fallback
      setOrbState('clarifying');
      const fallbackMsg =
        parsed.provider === 'gemini' && parsed.spoken_reply
          ? parsed.spoken_reply
          : dict.unknownCommand();
      setReplyLine(fallbackMsg);
      void say(fallbackMsg, false, turnLang);
    },
    [
      aajJama,
      aajUdhaar,
      commitWrite,
      handleUndoLast,
      ledger.customers,
      pendingDisambiguation,
      pendingOutlier,
      say,
      settings.selectedLanguage,
      switchWindowMode,
    ]
  );

  // Text pipeline (Demo bar, manual input, Wispr Flow text)
  const processUtterance = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text) return;

      setTranscriptLine(text);

      if (!isOnline && settings.brain.mode === 'gemini') {
        setOfflineQueue((q) => [...q, text]);
      }

      const t0 = performance.now();
      setOrbState('processing');
      const parsed = await parseUtterance(text, settings.brain);
      setLatencyMs(Math.round(performance.now() - t0));
      await handleBrainResult(parsed, text);
    },
    [handleBrainResult, isOnline, settings.brain]
  );

  // Native Mic -> Gemini Audio (Electron IPC or Browser REST fallback)
  const processAudioClip = useCallback(
    async (audioBase64: string, mimeType: string) => {
      const t0 = performance.now();
      setOrbState('processing');
      setTranscriptLine('Processing voice...');

      const selected = settings.selectedLanguage;
      const preset = selected !== 'auto' ? INDIAN_VOICE_PRESETS[selected] : null;

      const payload = {
        audioBase64,
        mimeType,
        customers: ledger.customers.map((c) => ({ name: c.name, balanceDue: c.balanceDue })),
        model: settings.geminiVoiceModel,
        apiKeyOverride: settings.brain.geminiApiKey,
        preferredLanguage: selected,
        preferredScriptPrompt: preset?.scriptPrompt ?? 'detected language',
      };

      const response = window.jarvisWindow?.processAudioWithGemini
        ? await window.jarvisWindow.processAudioWithGemini(payload)
        : await processAudioInBrowser(payload);

      setLatencyMs(Math.round(performance.now() - t0));

      if (!response.ok || !response.result) {
        setOrbState('clarifying');
        setTranscriptLine(response.message || 'Voice processing failed.');
        setReplyLine('Check Gemini API key in Settings or .env');
        return;
      }

      const res = response.result;
      const confidence = typeof res.confidence === 'number' ? res.confidence : 0;
      if (res.intent === 'NO_SPEECH' || !res.transcript?.trim() || confidence < 0.55) {
        setOrbState('idle');
        setTranscriptLine("Didn't catch that — tap orb and speak clearly.");
        return;
      }

      const transcript = res.transcript.trim();
      setTranscriptLine(transcript);

      await handleBrainResult(
        {
          intent: res.intent,
          customer_query: res.customer_query,
          amount_inr: res.amount_inr,
          items: res.items ?? [],
          due_date_text: res.due_date_text,
          window_action: res.window_action,
          detected_language: res.detected_language || 'hinglish',
          confidence: res.confidence ?? 0.9,
          spoken_reply: res.spoken_reply || 'Done.',
          provider: 'gemini',
        },
        transcript
      );
    },
    [
      handleBrainResult,
      ledger.customers,
      replies,
      settings.brain.geminiApiKey,
      settings.geminiVoiceModel,
      settings.selectedLanguage,
    ]
  );

  // Voice listening control
  const startListening = useCallback(() => {
    if (isSpeakingRef.current) return;

    if (!isElectron && !settings.brain.geminiApiKey.trim() && !settings.useWisprFlow) {
      setOrbState('idle');
      setTranscriptLine(
        'API key not set — add a Gemini key in Settings for live voice, or use the Demo chips & text bar.'
      );
      setReplyLine('Local parser & Demo chips ready.');
      return;
    }

    if (settings.useWisprFlow) {
      if (!wisprRef.current.isSupported()) {
        setReplyLine('Wispr Flow unavailable.');
        return;
      }
      setOrbState('listening');
      setTranscriptLine('Listening (Wispr)...');
      wisprRef.current.start(settings.voiceLang, {
        onInterim: (interim) => setTranscriptLine(interim),
        onFinal: (finalText) => processUtterance(finalText),
        onError: (err) => {
          setReplyLine(err);
          setOrbState('idle');
        },
        onEnd: () => setOrbState((prev) => (prev === 'listening' ? 'idle' : prev)),
      });
      return;
    }

    if (!micRecorderRef.current.isSupported()) {
      setReplyLine('Microphone unavailable. Use Demo Bar or text input.');
      return;
    }

    setOrbState('listening');
    setTranscriptLine('Listening...');

    micRecorderRef.current.start({
      deviceId: settings.micDeviceId || undefined,
      onVolume: (rms) => setMicVolume(rms),
      onAudioReady: (base64, mimeType, wavBlob) => {
        setMicVolume(0);
        setLastRecordingUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(wavBlob);
        });
        processAudioClip(base64, mimeType);
      },
      onIgnored: (reason) => {
        setMicVolume(0);
        setTranscriptLine(reason || 'No voice detected — check mic in Settings');
        setOrbState('idle');
      },
      onError: (err) => {
        setMicVolume(0);
        setReplyLine(err);
        setOrbState('idle');
      },
      onEnd: () => {
        setMicVolume(0);
        setOrbState((prev) => (prev === 'listening' ? 'idle' : prev));
      },
    });
  }, [
    processAudioClip,
    processUtterance,
    settings.brain.geminiApiKey,
    settings.micDeviceId,
    settings.useWisprFlow,
    settings.voiceLang,
  ]);

  const stopListening = useCallback(() => {
    micRecorderRef.current.stop();
    wisprRef.current.stop();
    setMicVolume(0);
  }, []);

  const toggleListen = useCallback(() => {
    if (orbState === 'listening') {
      stopListening();
    } else if (!isSpeakingRef.current) {
      startListening();
    }
  }, [orbState, startListening, stopListening]);

  const toggleLock = useCallback(async () => {
    const next = !isLocked;
    if (window.jarvisWindow) {
      const confirmed = await window.jarvisWindow.setLocked(next);
      setIsLocked(confirmed);
    } else {
      setIsLocked(next);
    }
  }, [isLocked]);

  // Global hotkey listener from Electron
  useEffect(() => {
    if (!window.jarvisWindow) return;
    return window.jarvisWindow.onGlobalHotkey(() => {
      toggleListen();
    });
  }, [toggleListen]);

  // Online/offline listeners
  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Flush offline queue when online
  useEffect(() => {
    if (isOnline && offlineQueue.length > 0) {
      const next = [...offlineQueue];
      setOfflineQueue([]);
      next.forEach((cmd) => {
        processUtterance(cmd);
      });
    }
  }, [isOnline, offlineQueue, processUtterance]);

  const topLeftLangBadge =
    settings.selectedLanguage === 'auto'
      ? detectedLang.toUpperCase()
      : INDIAN_VOICE_PRESETS[settings.selectedLanguage].label;

  // FLOATING WIDGET MODE
  if (windowMode === 'float') {
    if (!isElectron) {
      // In-browser Floating Orb Widget Preview over a sample billing/Tally backdrop
      return (
        <div className="relative h-screen w-screen bg-[#0c0c10] text-zinc-200 overflow-hidden select-none">
          {/* Sample Billing / Tally Backdrop */}
          <div className="h-full w-full p-8 opacity-75 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <div className="text-xs uppercase tracking-widest text-indigo-400 font-semibold">
                  Sample Billing / Tally Counter Backdrop
                </div>
                <h2 className="text-lg font-semibold text-zinc-100">
                  Sharma Kirana — Daily Sales &amp; Udhaar Register
                </h2>
              </div>
              <button
                type="button"
                onClick={() => switchWindowMode('display')}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer"
              >
                Expand to Workspace
              </button>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#111114] overflow-hidden">
              <div className="grid grid-cols-4 px-4 py-2.5 text-xs font-medium text-zinc-400 border-b border-white/10 bg-zinc-900/50">
                <span>Voucher #</span>
                <span>Party Name</span>
                <span>Particulars</span>
                <span className="text-right">Amount (₹)</span>
              </div>
              {ledger.entries.slice(0, 6).map((entry, idx) => (
                <div
                  key={entry.id}
                  className="grid grid-cols-4 px-4 py-2.5 text-xs border-b border-white/5 last:border-b-0"
                >
                  <span className="text-zinc-500 font-mono">INV-{1042 + idx}</span>
                  <span className="text-zinc-200 font-medium">{entry.customerName}</span>
                  <span className="text-zinc-400 truncate">
                    {entry.items.length > 0 ? entry.items.join(', ') : entry.rawTranscript}
                  </span>
                  <span
                    className={`text-right font-semibold tabular-nums ${
                      entry.type === 'CREDIT' ? 'text-amber-400' : 'text-emerald-400'
                    }`}
                  >
                    ₹{entry.amount.toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Draggable, Lockable Floating Orb Overlay */}
          <div
            className="fixed z-50"
            style={{ left: `${webOrbPos.x}px`, top: `${webOrbPos.y}px` }}
          >
            <JarvisOrb
              state={orbState}
              size="compact"
              isLocked={isLocked}
              volume={micVolume}
              statusText={floatStatus}
              onToggleListen={toggleListen}
              onToggleLock={toggleLock}
              onExpand={() => switchWindowMode('display')}
              onOpenVoiceSettings={async () => {
                await switchWindowMode('display');
                setShowSettings(true);
              }}
              onWebDrag={(dx, dy) => {
                setWebOrbPos((prev) => ({
                  x: Math.max(0, Math.min(window.innerWidth - 200, prev.x + dx)),
                  y: Math.max(0, Math.min(window.innerHeight - 220, prev.y + dy)),
                }));
              }}
            />
          </div>
        </div>
      );
    }

    return (
      <div className="w-[200px] h-[220px] flex items-center justify-center bg-transparent overflow-hidden">
        <JarvisOrb
          state={orbState}
          size="compact"
          isLocked={isLocked}
          volume={micVolume}
          statusText={floatStatus}
          onToggleListen={toggleListen}
          onToggleLock={toggleLock}
          onExpand={() => switchWindowMode('display')}
          onOpenVoiceSettings={async () => {
            await switchWindowMode('display');
            setShowSettings(true);
          }}
        />
      </div>
    );
  }

  // DISPLAY MODE (1100x720 Electron or h-screen w-screen Web Mode)
  return (
    <div
      className={`flex flex-col bg-[#09090B] text-zinc-100 overflow-hidden ${
        isElectron ? 'w-full h-full rounded-2xl border border-white/15 shadow-2xl' : 'h-screen w-screen'
      }`}
    >
      {/* Draggable Top Bar */}
      <header className="drag-region h-11 px-4 flex items-center justify-between bg-[#09090B] border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-indigo-400 shadow-[0_0_10px_rgba(129,140,248,0.8)]" />
          <span className="text-sm font-semibold tracking-tight text-zinc-100">UdhaarBoli</span>

          {/* Gemini Voice Live / Offline Badge */}
          <span
            className={`no-drag flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${
              isOnline
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                : 'bg-amber-500/15 text-amber-300 border-amber-500/40'
            }`}
          >
            {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
            {isOnline
              ? settings.useWisprFlow
                ? 'Wispr Flow STT'
                : isElectron
                ? 'Gemini Voice Live'
                : settings.brain.geminiApiKey.trim()
                ? 'Gemini Web Live'
                : 'Local Browser Mode'
              : 'Offline Mode — Local'}
          </span>

          {/* Unified Active Language Badge */}
          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wider bg-zinc-900 text-zinc-300 border border-white/10">
            {topLeftLangBadge}
          </span>
        </div>

        {/* Language & Neural Voice Toolbar + Window Controls */}
        <div className="no-drag flex items-center gap-1.5">
          <LanguageVoiceToolbar
            language={settings.selectedLanguage}
            gender={settings.voiceGender}
            rate={settings.voiceRate}
            onChangeLanguage={(lang) => handleSaveSettings({ ...settings, selectedLanguage: lang })}
            onToggleGender={() =>
              handleSaveSettings({
                ...settings,
                voiceGender: settings.voiceGender === 'female' ? 'male' : 'female',
              })
            }
            onCycleRate={() => {
              const order: VoiceRate[] = [1.0, 1.1, 1.15];
              const next = order[(order.indexOf(settings.voiceRate) + 1) % order.length];
              handleSaveSettings({ ...settings, voiceRate: next });
            }}
            onTestVoice={handleTestVoice}
          />

          <button
            type="button"
            onClick={() => setShowDemoBar((v) => !v)}
            title="Toggle Demo Test Bar"
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              showDemoBar
                ? 'bg-indigo-500/20 text-indigo-200 border-indigo-400/40'
                : 'bg-zinc-900 text-zinc-400 border-white/10 hover:text-zinc-200'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5" />
            Demo
          </button>

          <button
            type="button"
            onClick={() => switchWindowMode('float')}
            title="Enter Floating Orb Mode"
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-white/10 transition-colors cursor-pointer"
          >
            <PictureInPicture2 className="w-3.5 h-3.5" />
            Float
          </button>

          <button
            type="button"
            onClick={() => setShowSettings(true)}
            title="Settings"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>

          {isElectron && (
            <>
              <button
                type="button"
                onClick={() => window.jarvisWindow?.minimize()}
                title="Minimize"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Minimize2 className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => window.jarvisWindow?.close()}
                title="Close"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/15 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </header>

      {/* Collapsible Demo Test Bar */}
      <DemoTestBar visible={showDemoBar} onRunUtterance={processUtterance} />

      {/* Main 50/50 Split Workspace */}
      <main className="flex-1 grid grid-cols-2 min-h-0 overflow-hidden">
        {/* Left Panel (50% — Orb + Transcript + Undo + Manual Fallback) */}
        <section className="h-full flex flex-col justify-between p-6 bg-[#09090B]">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Sharma Kirana · Counter Copilot</span>
            <span className="capitalize text-zinc-400">{orbState}</span>
          </div>

          <div className="flex flex-col items-center justify-center gap-6 my-auto">
            <JarvisOrb
              state={orbState}
              size="large"
              volume={micVolume}
              onToggleListen={toggleListen}
            />

            {/* 2-line Live Transcript Ticker + Replay & Latency Pill */}
            <div className="w-full max-w-md text-center space-y-1.5 px-2">
              <div className="flex items-center justify-center gap-2">
                <p className="text-sm text-zinc-200 font-medium line-clamp-2 min-h-[2.5rem]">
                  “{transcriptLine}”
                </p>
                {(lastRecordingUrl || latencyMs !== null) && (
                  <div className="shrink-0 flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-900 border border-white/10 text-[10px] font-mono text-zinc-400 tabular-nums">
                    {lastRecordingUrl && (
                      <button
                        type="button"
                        title={isReplaying ? 'Stop replay' : 'Replay last recording'}
                        onClick={() => {
                          if (isReplaying && replayAudioRef.current) {
                            replayAudioRef.current.pause();
                            replayAudioRef.current.currentTime = 0;
                            setIsReplaying(false);
                            return;
                          }
                          const audio = new Audio(lastRecordingUrl);
                          replayAudioRef.current = audio;
                          setIsReplaying(true);
                          audio.onended = () => setIsReplaying(false);
                          audio.onerror = () => setIsReplaying(false);
                          audio.play().catch(() => setIsReplaying(false));
                        }}
                        className="text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer"
                      >
                        {isReplaying ? (
                          <Square className="w-2.5 h-2.5 fill-current" />
                        ) : (
                          <Play className="w-2.5 h-2.5 fill-current" />
                        )}
                      </button>
                    )}
                    {latencyMs !== null && <span>{(latencyMs / 1000).toFixed(2)}s</span>}
                  </div>
                )}
              </div>
              <p className="text-xs text-emerald-400/90 min-h-[1.25rem]">{replyLine}</p>
            </div>

            {/* 10-second Undo Pill */}
            {undoVisible && (
              <button
                type="button"
                onClick={() => handleUndoLast()}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 text-xs font-medium transition-colors cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Undo Last Entry (10s)
              </button>
            )}
          </div>

          {/* Bottom Manual Text-Input Fallback Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!manualInput.trim()) return;
              const val = manualInput;
              setManualInput('');
              processUtterance(val);
            }}
            className="flex items-center gap-2"
          >
            <button
              type="button"
              onClick={toggleListen}
              title={orbState === 'listening' ? 'Stop listening' : 'Start voice'}
              className={`p-2.5 rounded-xl border transition-colors cursor-pointer ${
                orbState === 'listening'
                  ? 'bg-teal-500/20 border-teal-400/60 text-teal-300'
                  : 'bg-[#111114] border-white/10 text-zinc-300 hover:bg-zinc-900'
              }`}
            >
              {orbState === 'listening' ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <input
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="Type command (e.g. 'Ramesh Verma 260 likh do' or 'Enter floating mode')..."
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#111114] border border-white/10 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-400"
            />
            <button
              type="submit"
              className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition-colors cursor-pointer"
            >
              <SendHorizontal className="w-4 h-4" />
            </button>
          </form>
        </section>

        {/* Right Panel (50% — Domain Artifact Panel) */}
        <DomainPanel
          customers={ledger.customers}
          entries={ledger.entries}
          aajUdhaar={aajUdhaar}
          aajJama={aajJama}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          pendingDisambiguation={pendingDisambiguation}
          onResolveDisambiguation={(customer) => {
            if (!pendingDisambiguation) return;
            const pending = pendingDisambiguation;
            setPendingDisambiguation(null);
            if (
              pending.amount &&
              (pending.intent === 'LOG_CREDIT' || pending.intent === 'LOG_PAYMENT')
            ) {
              commitWrite(
                customer,
                pending.intent === 'LOG_CREDIT' ? 'CREDIT' : 'PAYMENT',
                pending.amount,
                pending.items,
                pending.rawTranscript
              );
            } else {
              setOrbState('idle');
              const msg = replies.balanceQuery(customer.name, customer.balanceDue);
              setReplyLine(msg);
              void say(msg);
            }
          }}
          onCancelDisambiguation={() => {
            setPendingDisambiguation(null);
            setOrbState('idle');
            setReplyLine(replies.cancelled());
          }}
          pendingOutlier={pendingOutlier}
          onConfirmOutlier={() => {
            if (!pendingOutlier) return;
            const target = pendingOutlier;
            setPendingOutlier(null);
            commitWrite(
              target.customer,
              target.intent === 'LOG_CREDIT' ? 'CREDIT' : 'PAYMENT',
              target.amount,
              target.items,
              target.rawTranscript
            );
          }}
          onCancelOutlier={() => {
            setPendingOutlier(null);
            setOrbState('idle');
            setReplyLine(replies.cancelled());
          }}
          onMarkReminderSent={(customerId) => {
            setLedger((prev) => markReminderSent(prev, customerId));
          }}
          onUpdateCustomer={(customerId, patch) => {
            setLedger((prev) => updateCustomerDetails(prev, customerId, patch));
          }}
          onAddManualEntry={(input) => {
            const { nextState } = addLedgerEntry(ledger, {
              customerId: input.customerId,
              type: input.type,
              amount: input.amount,
              lineItems: input.lineItems,
              note: input.note,
              dueDateText: input.dueDateText,
              rawTranscript: 'Manual entry',
            });
            setLedger(nextState);
          }}
          onUpdateEntry={(entryId, patch) => {
            setLedger((prev) => updateLedgerEntry(prev, entryId, patch));
          }}
          onVoidEntry={(entryId) => {
            setLedger((prev) => voidLedgerEntryById(prev, entryId));
          }}
          recentVoidedEntryId={recentVoidedId}
        />
      </main>

      {/* Settings Modal */}
      <SettingsModal
        open={showSettings}
        settings={settings}
        onClose={() => setShowSettings(false)}
        onSave={handleSaveSettings}
        onTestVoice={handleTestVoice}
        onResetDemoData={() => {
          setLedger(resetDemoData());
          setPendingDisambiguation(null);
          setPendingOutlier(null);
          setUndoVisible(false);
          setReplyLine('Demo data reset to initial 6 customers.');
        }}
        onExportSnapshot={() => {
          const json = exportLedgerSnapshot(ledger);
          const blob = new Blob([json], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `udhaarboli-ledger-${new Date().toISOString().slice(0, 10)}.json`;
          a.click();
          URL.revokeObjectURL(url);
        }}
      />
    </div>
  );
}
