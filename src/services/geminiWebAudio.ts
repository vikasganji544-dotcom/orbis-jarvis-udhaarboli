import type { GeminiAudioRequest, GeminiAudioResponse } from '../types/window';

/**
 * Browser-direct Gemini REST fallback for Web/Docker mode when the user
 * enters a Gemini API key in Settings (no Electron IPC available).
 */
export async function processAudioInBrowser(
  payload: GeminiAudioRequest
): Promise<GeminiAudioResponse> {
  const {
    audioBase64,
    mimeType = 'audio/wav',
    customers = [],
    model = 'gemini-4-hydrogen',
    apiKeyOverride = '',
    preferredLanguage = 'auto',
    preferredScriptPrompt = 'detected language',
  } = payload;

  const apiKey = apiKeyOverride.trim();
  if (!apiKey) {
    return {
      ok: false,
      error: 'MISSING_API_KEY',
      message:
        'API key not set — add a Gemini key in Settings for live voice, or use the Demo chips & text bar.',
    };
  }

  const customerNamesList = customers.map((c) => c.name).join(', ');
  const langRule =
    preferredLanguage === 'auto'
      ? 'Detect the spoken language and write spoken_reply (max 12 words) in that same language and native script.'
      : `ALWAYS write spoken_reply (max 12 words) ONLY in ${preferredScriptPrompt} (lang=${preferredLanguage}).`;

  const prompt = `Transcribe ONLY the exact words audible in the audio clip.
If the audio contains only silence, static, background noise, or unintelligible sound, you MUST return "transcript": "", "intent": "NO_SPEECH", and "confidence": 0. Never guess or invent words.
Resolve any mid-sentence numeric self-corrections and convert spoken Indian number words to digits.
${langRule}
Return STRICT JSON:
{"transcript":"string","intent":"LOG_CREDIT|LOG_PAYMENT|QUERY_BALANCE|LIST_OVERDUE|DAILY_SUMMARY|SEND_REMINDER|UNDO_LAST|WINDOW_CONTROL|NO_SPEECH|CLARIFY","customer_query":"string|null","amount_inr":number|null,"items":["string"],"due_date_text":"string|null","window_action":"float|expand|lock|unlock|null","detected_language":"hinglish|hindi|kannada|marathi|tamil|telugu|gujarati|bengali|english","confidence":0.0,"spoken_reply":"string"}
Intent mapping:
- Credit/ledger addition -> LOG_CREDIT
- Payment/cash received -> LOG_PAYMENT
- Today's total/daily summary -> DAILY_SUMMARY
- Who owes/overdue list -> LIST_OVERDUE
- Single customer balance -> QUERY_BALANCE
- Send payment reminder -> SEND_REMINDER
- Revert/undo previous entry -> UNDO_LAST
- Window float/expand/lock/unlock -> WINDOW_CONTROL
Known customers (match only if clearly spoken in audio): ${customerNamesList}`;

  try {
    const selectedModel = model || 'gemini-4-hydrogen';
    const cleanMimeType = (mimeType || 'audio/wav').split(';')[0];
    const thinkingConfig = selectedModel.startsWith('gemini-4')
      ? { thinkingLevel: 'low' }
      : { thinkingLevel: 'minimal' };

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      selectedModel
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              {
                inline_data: {
                  mime_type: cleanMimeType,
                  data: audioBase64,
                },
              },
              { text: prompt },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.0,
          maxOutputTokens: 512,
          thinkingConfig,
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return {
        ok: false,
        error: `HTTP_${res.status}`,
        message: `Gemini API error (${res.status}): ${errText.slice(0, 160)}`,
      };
    }

    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return {
        ok: false,
        error: 'EMPTY_RESPONSE',
        message: 'Gemini returned an empty response.',
      };
    }

    return { ok: true, result: JSON.parse(rawText) };
  } catch (err) {
    return {
      ok: false,
      error: 'NETWORK_OR_PARSE_ERROR',
      message: err instanceof Error ? err.message : 'Failed to process audio with Gemini.',
    };
  }
}
