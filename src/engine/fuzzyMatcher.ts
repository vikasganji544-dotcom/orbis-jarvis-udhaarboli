import type { Customer } from './seedCustomers';

const HONORIFICS = new Set([
  'bhai',
  'bhaiya',
  'ji',
  'didi',
  'anna',
  'akka',
  'uncle',
  'aunty',
  'sir',
  'madam',
  'sahab',
  'ben',
  'amma',
]);

export function stripHonorifics(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 0 && !HONORIFICS.has(token))
    .join(' ')
    .trim();
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

export function levenshteinSimilarity(a: string, b: string): number {
  if (!a && !b) return 1;
  if (!a || !b) return 0;
  const maxLen = Math.max(a.length, b.length);
  const dist = levenshteinDistance(a, b);
  return 1 - dist / maxLen;
}

export interface CustomerMatchCandidate {
  customer: Customer;
  score: number;
}

export type FuzzyMatchResult =
  | { status: 'matched'; customer: Customer; score: number }
  | { status: 'ambiguous'; candidates: CustomerMatchCandidate[] }
  | { status: 'not_found'; candidates: CustomerMatchCandidate[] };

function scoreCustomer(query: string, customer: Customer): number {
  const cleanQuery = stripHonorifics(query);
  const cleanName = stripHonorifics(customer.name);
  const fullNameLower = customer.name.toLowerCase().trim();
  const queryLower = query.toLowerCase().trim();

  if (!cleanQuery) return 0;

  // Exact match after honorific stripping (e.g. "Sunita didi" -> "sunita" vs "Sunita Devi" first token)
  if (cleanQuery === cleanName || queryLower === fullNameLower) {
    return 1.0;
  }

  const fullSim = levenshteinSimilarity(cleanQuery, cleanName);
  const queryTokens = cleanQuery.split(/\s+/);
  const nameTokens = cleanName.split(/\s+/);

  // If single-word query matches first name (e.g. "Ramesh" vs "Ramesh Verma" & "Ramesh Yadav")
  let tokenBest = 0;
  if (queryTokens.length === 1 && nameTokens.length >= 1) {
    for (const nt of nameTokens) {
      const sim = levenshteinSimilarity(cleanQuery, nt);
      if (sim > tokenBest) tokenBest = sim;
    }
    // Weight first-name exact match at 0.90 so collisions between "Ramesh Verma" and "Ramesh Yadav"
    // both score >= 0.80 and trigger disambiguation!
    if (tokenBest >= 0.85) {
      return Math.max(fullSim, 0.9 * tokenBest);
    }
  }

  // Multi-token average best match
  if (queryTokens.length > 1) {
    let sum = 0;
    for (const qt of queryTokens) {
      let best = 0;
      for (const nt of nameTokens) {
        best = Math.max(best, levenshteinSimilarity(qt, nt));
      }
      sum += best;
    }
    const multiSim = sum / queryTokens.length;
    return Math.max(fullSim, multiSim);
  }

  return Math.max(fullSim, tokenBest * 0.85);
}

/**
 * Matches a customer query against the customer list using honorific stripping
 * and Levenshtein similarity.
 * Auto-matches ONLY if top score >= 0.80 and leads second place by >= 0.15.
 */
export function matchCustomer(query: string, customers: Customer[]): FuzzyMatchResult {
  if (!query || !query.trim() || customers.length === 0) {
    return { status: 'not_found', candidates: [] };
  }

  const scored: CustomerMatchCandidate[] = customers
    .map((customer) => ({
      customer,
      score: Number(scoreCustomer(query, customer).toFixed(4)),
    }))
    .sort((a, b) => b.score - a.score);

  const top = scored[0];
  const second = scored[1];

  if (top.score >= 0.8) {
    if (!second || top.score - second.score >= 0.15) {
      return { status: 'matched', customer: top.customer, score: top.score };
    }
    // Collision: top two (or more) are close
    const closeCandidates = scored.filter((c) => top.score - c.score < 0.15 && c.score >= 0.75);
    return {
      status: 'ambiguous',
      candidates: closeCandidates.length >= 2 ? closeCandidates.slice(0, 2) : scored.slice(0, 2),
    };
  }

  return {
    status: 'not_found',
    candidates: scored.slice(0, 3),
  };
}
