export type WindowMode = 'display' | 'float';

export interface WindowState {
  mode: WindowMode;
  locked: boolean;
}

export interface GeminiAudioRequest {
  audioBase64: string;
  mimeType: string;
  customers: Array<{ name: string; balanceDue: number }>;
  model?: string;
  apiKeyOverride?: string;
  preferredLanguage?: string;
  preferredScriptPrompt?: string;
}

export type GeminiIntent =
  | 'LOG_CREDIT'
  | 'LOG_PAYMENT'
  | 'QUERY_BALANCE'
  | 'LIST_OVERDUE'
  | 'DAILY_SUMMARY'
  | 'SEND_REMINDER'
  | 'UNDO_LAST'
  | 'WINDOW_CONTROL'
  | 'NO_SPEECH'
  | 'CLARIFY';

export interface GeminiAudioPayload {
  transcript: string;
  intent: GeminiIntent;
  customer_query: string | null;
  amount_inr: number | null;
  items: string[];
  due_date_text: string | null;
  window_action: 'float' | 'expand' | 'lock' | 'unlock' | null;
  detected_language: 'hinglish' | 'hindi' | 'kannada' | 'marathi' | 'tamil' | 'telugu' | 'gujarati' | 'bengali' | 'english';
  confidence: number;
  spoken_reply: string;
}

export interface GeminiAudioResponse {
  ok: boolean;
  result?: GeminiAudioPayload;
  error?: string;
  message?: string;
}

export interface NeuralTtsRequest {
  text: string;
  voiceId: string;
  rate?: number;
}

export interface NeuralTtsResponse {
  ok: boolean;
  audioBase64?: string;
  mimeType?: string;
  message?: string;
}

export interface JarvisWindowAPI {
  setMode: (mode: WindowMode) => Promise<WindowState>;
  setLocked: (locked: boolean) => Promise<boolean>;
  dragMove: (dx: number, dy: number) => void;
  minimize: () => Promise<void>;
  close: () => Promise<void>;
  getState: () => Promise<WindowState>;
  onGlobalHotkey: (callback: () => void) => () => void;
  processAudioWithGemini: (payload: GeminiAudioRequest) => Promise<GeminiAudioResponse>;
  speakNeural: (payload: NeuralTtsRequest) => Promise<NeuralTtsResponse>;
}

declare global {
  interface Window {
    jarvisWindow?: JarvisWindowAPI;
  }
}
