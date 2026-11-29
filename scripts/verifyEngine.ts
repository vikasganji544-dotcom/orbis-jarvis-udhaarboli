import assert from 'node:assert/strict';
import { normalizeIndianNumber } from '../src/engine/numberNormalizer';
import { matchCustomer } from '../src/engine/fuzzyMatcher';
import { createSeedData } from '../src/engine/seedCustomers';
import { parseWithFallback } from '../src/services/llmBrain';

const { customers } = createSeedData();

// 1. Self-correction test: 240 -> 260
const selfCorr = normalizeIndianNumber(
  'Ramesh Verma ke khate mein 240 nahi nahi 260 rupaye likh do, do kilo chini aur ek tel'
);
assert.equal(selfCorr.amount, 260, 'Expected self-correction 240 -> 260');
assert.equal(selfCorr.hadCorrection, true, 'Expected hadCorrection to be true');

// 2. Colloquial Indian number tests
assert.equal(normalizeIndianNumber('sawa sau rupaye').amount, 125);
assert.equal(normalizeIndianNumber('Sunita didi ne dedh sau rupaye jama kar diye').amount, 150);
assert.equal(normalizeIndianNumber('paune do sau').amount, 175);
assert.equal(normalizeIndianNumber('dhai sau').amount, 250);
assert.equal(normalizeIndianNumber('saade teen sau').amount, 350);
assert.equal(normalizeIndianNumber('Ramesh ne paanch sau diye').amount, 500);

// 3. Duplicate name collision test ("Ramesh")
const rameshMatch = matchCustomer('Ramesh', customers);
assert.equal(rameshMatch.status, 'ambiguous', 'Expected Ramesh to trigger collision');
if (rameshMatch.status === 'ambiguous') {
  const names = rameshMatch.candidates.map((c) => c.customer.name);
  assert.ok(names.includes('Ramesh Verma'), 'Collision should include Ramesh Verma');
  assert.ok(names.includes('Ramesh Yadav'), 'Collision should include Ramesh Yadav');
}

// 4. Honorific stripping + exact match tests
const sunitaMatch = matchCustomer('Sunita didi', customers);
assert.equal(sunitaMatch.status, 'matched');
if (sunitaMatch.status === 'matched') {
  assert.equal(sunitaMatch.customer.name, 'Sunita Devi');
}

const lakshmiMatch = matchCustomer('Lakshmi akka', customers);
assert.equal(lakshmiMatch.status, 'matched');
if (lakshmiMatch.status === 'matched') {
  assert.equal(lakshmiMatch.customer.name, 'Lakshmi Akka');
}

// 5. Fallback parser tests for all 6 demo utterances + window controls
const u1 = parseWithFallback('Ramesh Verma ke khate mein 240 nahi nahi 260 rupaye likh do, do kilo chini aur ek tel');
assert.equal(u1.intent, 'LOG_CREDIT');
assert.equal(u1.amount_inr, 260);

const u2 = parseWithFallback('Sunita didi ne dedh sau rupaye jama kar diye');
assert.equal(u2.intent, 'LOG_PAYMENT');
assert.equal(u2.amount_inr, 150);

const u3 = parseWithFallback('Ramesh ne paanch sau diye');
assert.equal(u3.intent, 'LOG_PAYMENT');
assert.equal(u3.amount_inr, 500);

const u4 = parseWithFallback('Lakshmi akka account ge 200 haki');
assert.equal(u4.intent, 'LOG_CREDIT');
assert.equal(u4.amount_inr, 200);
assert.equal(u4.detected_language, 'kannada');

const u5 = parseWithFallback('Suresh bhai ke khate mein 25000 rupaye likh do');
assert.equal(u5.intent, 'LOG_CREDIT');
assert.equal(u5.amount_inr, 25000);

const u6 = parseWithFallback('Aaj kiska paisa baaki hai?');
assert.equal(u6.intent, 'LIST_OVERDUE');

const w1 = parseWithFallback('Enter floating mode');
assert.equal(w1.intent, 'WINDOW_CONTROL');
assert.equal(w1.window_action, 'float');

const w2 = parseWithFallback('Lock position');
assert.equal(w2.intent, 'WINDOW_CONTROL');
assert.equal(w2.window_action, 'lock');

console.log('ALL PHASE 2 ENGINE & PARSER CHECKS PASSED!');
