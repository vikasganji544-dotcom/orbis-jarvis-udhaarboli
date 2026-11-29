export interface VoiceOutputSettings {
  voiceStudioUrl: string;
  voiceId: string;
  rate?: number;
  muted?: boolean;
}

let sharedAudio: HTMLAudioElement | null = null;
let currentAudioUrl: string | null = null;

function stopCurrentPlayback(): void {
  if (sharedAudio) {
    try {
      sharedAudio.pause();
      sharedAudio.currentTime = 0;
      sharedAudio.onended = null;
      sharedAudio.onerror = null;
    } catch {
      // Ignore
    }
  }
  if (currentAudioUrl) {
    URL.revokeObjectURL(currentAudioUrl);
    currentAudioUrl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

function getSharedAudio(): HTMLAudioElement {
  if (!sharedAudio) {
    sharedAudio = new Audio();
  }
  return sharedAudio;
}

function clampToTwelveWords(text: string): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words.slice(0, 12).join(' ');
}

function speakWithWebSynthesis(text: string, rate = 1.1, voiceId = 'hi-IN-SwaraNeural'): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve();
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const targetLocale = voiceId.split('-').slice(0, 2).join('-'); // e.g. kn-IN, hi-IN, en-IN
      const preferred =
        voices.find((v) => v.lang.toLowerCase() === targetLocale.toLowerCase()) ||
        voices.find((v) => /en-IN|hi-IN/i.test(v.lang)) ||
        voices.find((v) => /India|Hindi|Lekha|Rishi|Heera/i.test(v.name));

      if (preferred) {
        utterance.voice = preferred;
        utterance.lang = preferred.lang;
      } else {
        utterance.lang = targetLocale || 'en-IN';
      }

      utterance.rate = rate;
      utterance.pitch = 1.0;
      utterance.onend = () => resolve();
      utterance.onerror = () => resolve();
      window.speechSynthesis.speak(utterance);
    } catch {
      resolve();
    }
  });
}

function playBase64Mp3(base64: string, mimeType = 'audio/mpeg'): Promise<void> {
  return new Promise((resolve) => {
    const audio = getSharedAudio();
    const dataUrl = `data:${mimeType};base64,${base64}`;
    audio.src = dataUrl;
    audio.onended = () => resolve();
    audio.onerror = () => resolve();
    audio.play().catch(() => resolve());
  });
}

/**
 * Speaks a short (<12 words) reply using Indian Neural TTS (msedge-tts via Electron IPC)
 * with automatic fallback to browser speechSynthesis if offline.
 */
export async function speakReply(
  rawText: string,
  settings: VoiceOutputSettings,
  onStart?: () => void,
  onEnd?: () => void
): Promise<void> {
  const text = clampToTwelveWords(rawText);
  if (!text || settings.muted) {
    onEnd?.();
    return;
  }

  stopCurrentPlayback();
  onStart?.();

  // Primary: Free Indian Neural TTS via Electron msedge-tts IPC
  if (typeof window !== 'undefined' && window.jarvisWindow?.speakNeural) {
    try {
      const res = await window.jarvisWindow.speakNeural({
        text,
        voiceId: settings.voiceId || 'hi-IN-SwaraNeural',
        rate: settings.rate ?? 1.1,
      });
      if (res.ok && res.audioBase64) {
        await playBase64Mp3(res.audioBase64, res.mimeType || 'audio/mpeg');
        onEnd?.();
        return;
      }
    } catch {
      // Fall back to Web Speech Synthesis
    }
  }

  await speakWithWebSynthesis(text, settings.rate ?? 1.1, settings.voiceId);
  onEnd?.();
}
