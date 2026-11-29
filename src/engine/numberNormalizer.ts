export interface NumberNormalizationResult {
  amount: number | null;
  hadCorrection: boolean;
  matchedPhrase: string | null;
}

const COLLOQUIAL_PHRASES: Array<{ pattern: RegExp; value: number }> = [
  // Fractional hundreds
  { pattern: /\bsawa\s+sau\b/i, value: 125 },
  { pattern: /\bdedh\s+sau\b/i, value: 150 },
  { pattern: /\bpaune\s+do\s+sau\b/i, value: 175 },
  { pattern: /\bdhai\s+sau\b/i, value: 250 },
  { pattern: /\badaai\s+sau\b/i, value: 250 },
  { pattern: /\bsaade\s+teen\s+sau\b/i, value: 350 },
  { pattern: /\bsaade\s+char\s+sau\b/i, value: 450 },
  { pattern: /\bsaade\s+paanch\s+sau\b/i, value: 550 },
  { pattern: /\bsaade\s+che\s+sau\b/i, value: 650 },
  { pattern: /\bsaade\s+saat\s+sau\b/i, value: 750 },
  { pattern: /\bsaade\s+aath\s+sau\b/i, value: 850 },
  { pattern: /\bsaade\s+nau\s+sau\b/i, value: 950 },
  { pattern: /\bpaune\s+teen\s+sau\b/i, value: 275 },
  { pattern: /\bpaune\s+char\s+sau\b/i, value: 375 },
  { pattern: /\bpaune\s+paanch\s+sau\b/i, value: 475 },

  // Fractional thousands
  { pattern: /\bsawa\s+hazaar\b/i, value: 1250 },
  { pattern: /\bdedh\s+hazaar\b/i, value: 1500 },
  { pattern: /\bdhai\s+hazaar\b/i, value: 2500 },
  { pattern: /\bsaade\s+teen\s+hazaar\b/i, value: 3500 },

  // Exact hundreds
  { pattern: /\bek\s+sau\b/i, value: 100 },
  { pattern: /\bdo\s+sau\b/i, value: 200 },
  { pattern: /\bteen\s+sau\b/i, value: 300 },
  { pattern: /\bchar\s+sau\b/i, value: 400 },
  { pattern: /\bpaanch\s+sau\b/i, value: 500 },
  { pattern: /\bpanch\s+sau\b/i, value: 500 },
  { pattern: /\bche\s+sau\b/i, value: 600 },
  { pattern: /\bsaat\s+sau\b/i, value: 700 },
  { pattern: /\baath\s+sau\b/i, value: 800 },
  { pattern: /\bnau\s+sau\b/i, value: 900 },

  // Thousands
  { pattern: /\bek\s+hazaar\b/i, value: 1000 },
  { pattern: /\bdo\s+hazaar\b/i, value: 2000 },
  { pattern: /\bteen\s+hazaar\b/i, value: 3000 },
  { pattern: /\bpaanch\s+hazaar\b/i, value: 5000 },
  { pattern: /\bdas\s+hazaar\b/i, value: 10000 },

  // Common tens
  { pattern: /\bpachas\b/i, value: 50 },
  { pattern: /\bsau\b/i, value: 100 },
  { pattern: /\bhazaar\b/i, value: 1000 },
];

const CORRECTION_MARKERS =
  /\b(?:nahi\s+nahi|nahi|sorry|matlab|galat|actually|cancel|balke|no\s+no|no)\b/i;

function extractTokenizedAmounts(text: string): Array<{ value: number; index: number; raw: string }> {
  const found: Array<{ value: number; index: number; raw: string }> = [];
  const usedRanges: Array<[number, number]> = [];

  const overlaps = (start: number, end: number) =>
    usedRanges.some(([s, e]) => start < e && end > s);

  for (const { pattern, value } of COLLOQUIAL_PHRASES) {
    const globalPattern = new RegExp(pattern.source, 'gi');
    let match: RegExpExecArray | null;
    while ((match = globalPattern.exec(text)) !== null) {
      const start = match.index;
      const end = start + match[0].length;
      if (!overlaps(start, end)) {
        usedRanges.push([start, end]);
        found.push({ value, index: start, raw: match[0] });
      }
    }
  }

  // Numeric digits (ignore 10-digit phone numbers)
  const digitRegex = /(?:₹|rs\.?\s*)?(\d{1,7}(?:,\d{2,3})*(?:\.\d{1,2})?)/gi;
  let digitMatch: RegExpExecArray | null;
  while ((digitMatch = digitRegex.exec(text)) !== null) {
    const start = digitMatch.index;
    const end = start + digitMatch[0].length;
    const cleanNum = Number(digitMatch[1].replace(/,/g, ''));
    if (!Number.isFinite(cleanNum) || cleanNum <= 0) continue;
    // Skip phone-like numbers
    if (digitMatch[1].replace(/,/g, '').length >= 10) continue;
    if (!overlaps(start, end)) {
      usedRanges.push([start, end]);
      found.push({ value: cleanNum, index: start, raw: digitMatch[0] });
    }
  }

  found.sort((a, b) => a.index - b.index);
  return found;
}

/**
 * Normalizes colloquial Indian numbers (e.g. "dedh sau" -> 150, "paanch sau" -> 500)
 * and resolves mid-sentence self-corrections (e.g. "240 nahi nahi 260" -> 260).
 */
export function normalizeIndianNumber(text: string): NumberNormalizationResult {
  if (!text || !text.trim()) {
    return { amount: null, hadCorrection: false, matchedPhrase: null };
  }

  // Check if there is a self-correction marker splitting the utterance
  const parts = text.split(CORRECTION_MARKERS);
  if (parts.length > 1) {
    // Look for amounts after the last correction marker first
    for (let i = parts.length - 1; i >= 0; i--) {
      const partAmounts = extractTokenizedAmounts(parts[i]);
      if (partAmounts.length > 0) {
        // Check if an earlier part also had an amount (confirms self-correction)
        const earlierHadAmount = parts
          .slice(0, i)
          .some((p) => extractTokenizedAmounts(p).length > 0);
        return {
          amount: partAmounts[0].value,
          hadCorrection: earlierHadAmount,
          matchedPhrase: partAmounts[0].raw,
        };
      }
    }
  }

  const allAmounts = extractTokenizedAmounts(text);
  if (allAmounts.length === 0) {
    return { amount: null, hadCorrection: false, matchedPhrase: null };
  }

  // Prefer larger currency-like amounts over small item quantities like "do kilo" (digits usually > 10)
  const currencyCandidate = allAmounts.find((a) => a.value >= 10) ?? allAmounts[0];
  return {
    amount: currencyCandidate.value,
    hadCorrection: false,
    matchedPhrase: currencyCandidate.raw,
  };
}
