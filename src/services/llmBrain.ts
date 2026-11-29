import { normalizeIndianNumber } from '../engine/numberNormalizer';

export type IntentType =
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

export type WindowActionType = 'float' | 'expand' | 'lock' | 'unlock' | null;

export type DetectedLanguage =
  | 'hinglish'
  | 'hindi'
  | 'kannada'
  | 'marathi'
  | 'tamil'
  | 'telugu'
  | 'gujarati'
  | 'bengali'
  | 'english';

export interface BrainOutput {
  intent: IntentType;
  customer_query: string | null;
  amount_inr: number | null;
  items: string[];
  due_date_text: string | null;
  window_action: WindowActionType;
  detected_language: DetectedLanguage;
  confidence: number;
  spoken_reply: string;
  provider?: 'ollama' | 'gemini' | 'fallback';
}

export interface BrainSettings {
  mode: 'ollama' | 'gemini';
  ollamaUrl: string;
  ollamaModel: string;
  geminiApiKey: string;
}

const SYSTEM_PROMPT = `You are UdhaarBoli, an Indian kirana shopkeeper's voice ledger assistant.
Parse the user's Hinglish/Hindi/Kannada/Marathi/Tamil/English utterance into STRICT JSON matching this schema:
{
  "intent": "LOG_CREDIT | LOG_PAYMENT | QUERY_BALANCE | LIST_OVERDUE | SEND_REMINDER | UNDO_LAST | WINDOW_CONTROL | CLARIFY",
  "customer_query": "string | null",
  "amount_inr": "number | null",
  "items": ["string"],
  "due_date_text": "string | null",
  "window_action": "float | expand | lock | unlock | null",
  "detected_language": "hinglish | hindi | kannada | marathi | tamil | english",
  "confidence": 0.0,
  "spoken_reply": "string (max 12 words in detected_language)"
}
Rules:
- Resolve self-corrections (e.g. "240 nahi 260" -> 260).
- Convert colloquial Indian numbers ("dedh sau" -> 150, "paanch sau" -> 500, "dhai sau" -> 250).
- "likh do", "khate mein", "udhaar", "haki" -> LOG_CREDIT.
- "jama", "diye", "paid", "wapas" -> LOG_PAYMENT.
- "baaki hai", "kitna hua", "overdue" -> LIST_OVERDUE if asking who owes, QUERY_BALANCE if asking about a specific customer.
- "enter floating mode" / "float" -> WINDOW_CONTROL with window_action="float".
- "expand to display" / "expand" -> WINDOW_CONTROL with window_action="expand".
- "lock position" -> WINDOW_CONTROL with window_action="lock".
- "unlock position" -> WINDOW_CONTROL with window_action="unlock".
- "undo", "pichla wala hata do", "galat ho gaya" -> UNDO_LAST.
- spoken_reply MUST be <= 12 words.`;

function detectLanguage(text: string): DetectedLanguage {
  const lower = text.toLowerCase();
  if (/\b(ge|haki|kodi|eshtu|akka)\b/.test(lower) && /\b(ge|haki|kodi|eshtu)\b/.test(lower)) {
    return 'kannada';
  }
  if (/\b(kela|aahe|dya|liva)\b/.test(lower)) {
    return 'marathi';
  }
  if (/\b(kudu|evlo|podu|anna)\b/.test(lower) && /\b(kudu|evlo|podu)\b/.test(lower)) {
    return 'tamil';
  }
  if (/[\u0900-\u097F]/.test(text)) {
    return 'hindi';
  }
  if (
    /\b(ke|mein|khate|rupaye|likh|jama|baaki|kiska|paisa|nahi|kar|diye|hata|galat|aaj)\b/.test(lower)
  ) {
    return 'hinglish';
  }
  return 'english';
}

function extractItems(text: string): string[] {
  const itemKeywords = [
    'chini',
    'sugar',
    'tel',
    'oil',
    'atta',
    'dal',
    'chawal',
    'rice',
    'doodh',
    'milk',
    'chai',
    'biscuit',
    'sabun',
    'namak',
    'masala',
    'bread',
    'paneer',
  ];
  const lower = text.toLowerCase();
  const found: string[] = [];
  for (const kw of itemKeywords) {
    if (new RegExp(`\\b${kw}\\b`, 'i').test(lower)) {
      found.push(kw.charAt(0).toUpperCase() + kw.slice(1));
    }
  }
  return found;
}

function extractCustomerQuery(text: string): string | null {
  // Remove amounts, command verbs, and common filler words to isolate the customer name
  const cleaned = text
    .replace(/\b(enter|floating|mode|expand|to|display|lock|unlock|position)\b/gi, ' ')
    .replace(
      /\b(ke|ka|ki|mein|me|khate|account|ge|ne|rupaye|rs|likh|do|kar|karo|diye|diya|jama|udhaar|haki|baaki|hai|aaj|kiska|paisa|nahi|sorry|matlab|aur|ek|do|teen|kilo|kg|gram|liter|dedh|sawa|dhai|paune|saade|paanch|sau|hazaar|pichla|wala|hata|galat|ho|gaya|undo|reminder|bhejo|send|balance|kitna|hua)\b/gi,
      ' '
    )
    .replace(/[₹.,!?0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return null;
  // Take up to first 3 words as customer query
  const words = cleaned.split(' ').filter((w) => w.length >= 2);
  return words.length > 0 ? words.slice(0, 3).join(' ') : null;
}

export function parseWithFallback(transcript: string): BrainOutput {
  const lower = transcript.toLowerCase().trim();
  const detected_language = detectLanguage(transcript);

  // 1. Window controls
  if (/\b(enter\s+floating|floating\s+mode|float\s+mode|chota\s+karo|orb\s+mode)\b/i.test(lower)) {
    return {
      intent: 'WINDOW_CONTROL',
      customer_query: null,
      amount_inr: null,
      items: [],
      due_date_text: null,
      window_action: 'float',
      detected_language,
      confidence: 0.98,
      spoken_reply: 'Switching to floating orb mode.',
      provider: 'fallback',
    };
  }
  if (/\b(expand\s+to\s+display|display\s+mode|expand\s+window|bada\s+karo)\b/i.test(lower)) {
    return {
      intent: 'WINDOW_CONTROL',
      customer_query: null,
      amount_inr: null,
      items: [],
      due_date_text: null,
      window_action: 'expand',
      detected_language,
      confidence: 0.98,
      spoken_reply: 'Expanding to full workspace.',
      provider: 'fallback',
    };
  }
  if (/\b(unlock\s+position|unpin|moveable)\b/i.test(lower)) {
    return {
      intent: 'WINDOW_CONTROL',
      customer_query: null,
      amount_inr: null,
      items: [],
      due_date_text: null,
      window_action: 'unlock',
      detected_language,
      confidence: 0.98,
      spoken_reply: 'Orb position unlocked.',
      provider: 'fallback',
    };
  }
  if (/\b(lock\s+position|pin\s+orb|pin\s+position)\b/i.test(lower)) {
    return {
      intent: 'WINDOW_CONTROL',
      customer_query: null,
      amount_inr: null,
      items: [],
      due_date_text: null,
      window_action: 'lock',
      detected_language,
      confidence: 0.98,
      spoken_reply: 'Orb position locked.',
      provider: 'fallback',
    };
  }

  // 2. Undo
  if (/\b(undo|pichla\s+wala\s+hata|hata\s+do|galat\s+ho\s+gaya|wapas\s+lo)\b/i.test(lower)) {
    return {
      intent: 'UNDO_LAST',
      customer_query: null,
      amount_inr: null,
      items: [],
      due_date_text: null,
      window_action: null,
      detected_language,
      confidence: 0.95,
      spoken_reply: 'Pichli entry hata di hai.',
      provider: 'fallback',
    };
  }

  // 3. Daily Summary vs Overdue list
  if (
    /\b(today'?s\s+balance|today'?s\s+payout|aaj\s+ka\s+total|aaj\s+ka\s+hisab|daily\s+summary)\b/i.test(
      lower
    )
  ) {
    return {
      intent: 'DAILY_SUMMARY',
      customer_query: null,
      amount_inr: null,
      items: [],
      due_date_text: null,
      window_action: null,
      detected_language,
      confidence: 0.94,
      spoken_reply: 'Checking today summary.',
      provider: 'fallback',
    };
  }

  if (/\b(kiska\s+paisa\s+baaki|overdue|sab\s+baaki|kis\s+kis\s+ka\s+baaki)\b/i.test(lower)) {
    return {
      intent: 'LIST_OVERDUE',
      customer_query: null,
      amount_inr: null,
      items: [],
      due_date_text: null,
      window_action: null,
      detected_language,
      confidence: 0.94,
      spoken_reply: 'Overdue customers dikha raha hoon.',
      provider: 'fallback',
    };
  }

  // 4. Send reminder
  const customer_query = extractCustomerQuery(transcript);
  if (/\b(reminder|whatsapp|upi\s+bhejo|yaad\s+dila)\b/i.test(lower)) {
    return {
      intent: 'SEND_REMINDER',
      customer_query,
      amount_inr: null,
      items: [],
      due_date_text: null,
      window_action: null,
      detected_language,
      confidence: 0.9,
      spoken_reply: 'Reminder draft taiyar hai.',
      provider: 'fallback',
    };
  }

  // 5. Query balance
  if (/\b(kitna\s+baaki|kitna\s+hua|balance|hisab)\b/i.test(lower) && !/\b(likh|jama|haki|diye)\b/i.test(lower)) {
    return {
      intent: 'QUERY_BALANCE',
      customer_query,
      amount_inr: null,
      items: [],
      due_date_text: null,
      window_action: null,
      detected_language,
      confidence: 0.88,
      spoken_reply: 'Balance check kar raha hoon.',
      provider: 'fallback',
    };
  }

  // 6. Payment vs Credit
  const { amount } = normalizeIndianNumber(transcript);
  const items = extractItems(transcript);

  if (/\b(jama|diye|diya|paid|wapas|aaye|aaya|mila)\b/i.test(lower)) {
    return {
      intent: 'LOG_PAYMENT',
      customer_query,
      amount_inr: amount,
      items,
      due_date_text: null,
      window_action: null,
      detected_language,
      confidence: amount ? 0.92 : 0.65,
      spoken_reply: amount ? `₹${amount} jama note kar raha hoon.` : 'Kitne rupaye jama hue?',
      provider: 'fallback',
    };
  }

  if (amount !== null || /\b(likh|udhaar|khate|haki|add|daal)\b/i.test(lower)) {
    return {
      intent: 'LOG_CREDIT',
      customer_query,
      amount_inr: amount,
      items,
      due_date_text: null,
      window_action: null,
      detected_language,
      confidence: amount ? 0.92 : 0.6,
      spoken_reply: amount ? `₹${amount} udhaar likh raha hoon.` : 'Kitna udhaar likhna hai?',
      provider: 'fallback',
    };
  }

  return {
    intent: 'CLARIFY',
    customer_query,
    amount_inr: null,
    items: [],
    due_date_text: null,
    window_action: null,
    detected_language,
    confidence: 0.35,
    spoken_reply: 'Samajh nahi aaya, dobara boliye.',
    provider: 'fallback',
  };
}

function sanitizeBrainOutput(raw: Partial<BrainOutput>, transcript: string, provider: 'ollama' | 'gemini'): BrainOutput {
  const { amount, hadCorrection } = normalizeIndianNumber(transcript);
  const fallback = parseWithFallback(transcript);

  const intent: IntentType = raw.intent ?? fallback.intent;
  // Always trust deterministic normalizer when self-correction is detected or LLM missed amount
  const resolvedAmount =
    hadCorrection && amount !== null
      ? amount
      : typeof raw.amount_inr === 'number' && raw.amount_inr > 0
      ? raw.amount_inr
      : amount;

  const words = (raw.spoken_reply || fallback.spoken_reply).trim().split(/\s+/);
  const spoken_reply = words.slice(0, 12).join(' ');

  return {
    intent,
    customer_query: raw.customer_query ?? fallback.customer_query,
    amount_inr: resolvedAmount,
    items: Array.isArray(raw.items) && raw.items.length > 0 ? raw.items : fallback.items,
    due_date_text: raw.due_date_text ?? null,
    window_action: raw.window_action ?? fallback.window_action,
    detected_language: raw.detected_language ?? fallback.detected_language,
    confidence: typeof raw.confidence === 'number' ? raw.confidence : 0.85,
    spoken_reply,
    provider,
  };
}

export async function parseUtterance(transcript: string, settings: BrainSettings): Promise<BrainOutput> {
  // Fast-path deterministic window controls & offline mode
  const fallback = parseWithFallback(transcript);
  if (fallback.intent === 'WINDOW_CONTROL') {
    return fallback;
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false && settings.mode === 'gemini') {
    return fallback;
  }

  if (settings.mode === 'gemini' && settings.geminiApiKey.trim()) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        settings.geminiApiKey.trim()
      )}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(6000),
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: `${SYSTEM_PROMPT}\n\nUtterance: "${transcript}"` }],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.1,
          },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          const parsed = JSON.parse(text) as Partial<BrainOutput>;
          return sanitizeBrainOutput(parsed, transcript, 'gemini');
        }
      }
    } catch {
      // Fall back to Ollama or deterministic parser
    }
  }

  // Mode 1: Local Ollama (default)
  try {
    const endpoint = `${settings.ollamaUrl.replace(/\/$/, '')}/api/chat`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(4500),
      body: JSON.stringify({
        model: settings.ollamaModel || 'qwen2.5:3b',
        stream: false,
        format: 'json',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: transcript },
        ],
      }),
    });

    if (res.ok) {
      const data = await res.json();
      const content = data?.message?.content;
      if (content) {
        const parsed = JSON.parse(content) as Partial<BrainOutput>;
        return sanitizeBrainOutput(parsed, transcript, 'ollama');
      }
    }
  } catch {
    // Ollama unreachable — use deterministic fallback
  }

  return fallback;
}
