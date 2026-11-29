import {
  createSeedData,
  type Customer,
  type LedgerEntry,
  type LedgerItem,
} from './seedCustomers';

export interface LedgerState {
  customers: Customer[];
  entries: LedgerEntry[];
}

const STORAGE_KEY = 'udhaarboli_ledger_v1';

let memoryFallback: LedgerState | null = null;

function hasLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

function recalculateCustomers(customers: Customer[], entries: LedgerEntry[]): Customer[] {
  const balances = new Map<string, number>();
  const lastActivity = new Map<string, number>();

  // Chronological order for accurate balance floor at 0
  const chronological = [...entries].sort((a, b) => a.createdAt - b.createdAt);
  for (const entry of chronological) {
    if (entry.voided) continue;
    const prev = balances.get(entry.customerId) ?? 0;
    const delta = entry.type === 'CREDIT' ? entry.amount : -entry.amount;
    balances.set(entry.customerId, Math.max(0, prev + delta));
    const prevTs = lastActivity.get(entry.customerId) ?? 0;
    if (entry.createdAt > prevTs) {
      lastActivity.set(entry.customerId, entry.createdAt);
    }
  }

  return customers.map((c) => ({
    ...c,
    balanceDue: balances.has(c.id) ? balances.get(c.id)! : 0,
    lastActivityAt: lastActivity.get(c.id) ?? c.lastActivityAt,
  }));
}

export function loadLedgerState(): LedgerState {
  if (hasLocalStorage()) {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as LedgerState;
        if (Array.isArray(parsed.customers) && Array.isArray(parsed.entries)) {
          return parsed;
        }
      }
    } catch {
      // Fall through to seed
    }
  } else if (memoryFallback) {
    return memoryFallback;
  }

  const seed = createSeedData();
  saveLedgerState(seed);
  return seed;
}

export function saveLedgerState(state: LedgerState): void {
  if (hasLocalStorage()) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  } else {
    memoryFallback = state;
  }
}

export function resetDemoData(): LedgerState {
  const seed = createSeedData();
  saveLedgerState(seed);
  return seed;
}

export function addLedgerEntry(
  state: LedgerState,
  input: {
    customerId: string;
    type: 'CREDIT' | 'PAYMENT';
    amount: number;
    items?: string[];
    lineItems?: LedgerItem[];
    note?: string;
    dueDateText?: string | null;
    rawTranscript: string;
  }
): { nextState: LedgerState; entry: LedgerEntry; updatedCustomer: Customer } {
  const customer = state.customers.find((c) => c.id === input.customerId);
  if (!customer) {
    throw new Error(`Customer not found: ${input.customerId}`);
  }

  const now = Date.now();
  const lineItems =
    input.lineItems && input.lineItems.length > 0
      ? input.lineItems
      : (input.items ?? []).map((name, idx) => ({
          id: `li-${now}-${idx}`,
          name,
          qty: '1',
          price: 0,
        }));

  const entry: LedgerEntry = {
    id: `entry-${now}-${Math.random().toString(36).slice(2, 7)}`,
    customerId: customer.id,
    customerName: customer.name,
    type: input.type,
    amount: Math.round(input.amount),
    items: input.items ?? lineItems.map((li) => (li.qty ? `${li.name} ${li.qty}` : li.name)),
    lineItems,
    note: input.note,
    dueDateText: input.dueDateText ?? null,
    rawTranscript: input.rawTranscript,
    createdAt: now,
  };

  const nextEntries = [entry, ...state.entries];
  const nextCustomers = recalculateCustomers(state.customers, nextEntries);
  const updatedCustomer = nextCustomers.find((c) => c.id === customer.id)!;

  const nextState: LedgerState = {
    customers: nextCustomers,
    entries: nextEntries,
  };

  saveLedgerState(nextState);
  return { nextState, entry, updatedCustomer };
}

export function updateCustomerDetails(
  state: LedgerState,
  customerId: string,
  patch: { name: string; phone: string }
): LedgerState {
  const cleanName = patch.name.trim();
  const cleanPhone = patch.phone.trim();
  if (!cleanName) return state;

  const nextState: LedgerState = {
    customers: state.customers.map((c) =>
      c.id === customerId ? { ...c, name: cleanName, phone: cleanPhone } : c
    ),
    entries: state.entries.map((e) =>
      e.customerId === customerId ? { ...e, customerName: cleanName } : e
    ),
  };

  saveLedgerState(nextState);
  return nextState;
}

export function updateLedgerEntry(
  state: LedgerState,
  entryId: string,
  patch: {
    type?: 'CREDIT' | 'PAYMENT';
    amount: number;
    lineItems: LedgerItem[];
    note?: string;
    dueDateText?: string | null;
  }
): LedgerState {
  const nextEntries = state.entries.map((entry) => {
    if (entry.id !== entryId) return entry;
    const itemStrings = patch.lineItems
      .filter((li) => li.name.trim())
      .map((li) => (li.qty.trim() ? `${li.name.trim()} (${li.qty.trim()})` : li.name.trim()));
    return {
      ...entry,
      type: patch.type ?? entry.type,
      amount: Math.max(0, Math.round(patch.amount)),
      lineItems: patch.lineItems.filter((li) => li.name.trim()),
      items: itemStrings,
      note: patch.note?.trim() || undefined,
      dueDateText: patch.dueDateText?.trim() || null,
    };
  });

  const nextState: LedgerState = {
    customers: recalculateCustomers(state.customers, nextEntries),
    entries: nextEntries,
  };
  saveLedgerState(nextState);
  return nextState;
}

export function voidLedgerEntryById(state: LedgerState, entryId: string): LedgerState {
  const now = Date.now();
  const nextEntries = state.entries.map((e) =>
    e.id === entryId ? { ...e, voided: true, voidedAt: now } : e
  );
  const nextState: LedgerState = {
    customers: recalculateCustomers(state.customers, nextEntries),
    entries: nextEntries,
  };
  saveLedgerState(nextState);
  return nextState;
}

export function voidLastLedgerEntry(state: LedgerState): {
  nextState: LedgerState;
  voidedEntry: LedgerEntry | null;
} {
  const targetIndex = state.entries.findIndex((e) => !e.voided);
  if (targetIndex === -1) {
    return { nextState: state, voidedEntry: null };
  }

  const target = state.entries[targetIndex];
  const now = Date.now();
  const voidedEntry: LedgerEntry = {
    ...target,
    voided: true,
    voidedAt: now,
  };

  const nextEntries = state.entries.map((e, idx) => (idx === targetIndex ? voidedEntry : e));
  const nextState: LedgerState = {
    customers: recalculateCustomers(state.customers, nextEntries),
    entries: nextEntries,
  };

  saveLedgerState(nextState);
  return { nextState, voidedEntry };
}

export function markReminderSent(state: LedgerState, customerId: string): LedgerState {
  const now = Date.now();
  const nextState: LedgerState = {
    ...state,
    customers: state.customers.map((c) =>
      c.id === customerId ? { ...c, reminderSentAt: now } : c
    ),
  };
  saveLedgerState(nextState);
  return nextState;
}

export function getTodayStats(state: LedgerState): { aajUdhaar: number; aajJama: number } {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const startMs = startOfDay.getTime();

  let aajUdhaar = 0;
  let aajJama = 0;

  for (const entry of state.entries) {
    if (entry.voided || entry.createdAt < startMs) continue;
    if (entry.type === 'CREDIT') aajUdhaar += entry.amount;
    if (entry.type === 'PAYMENT') aajJama += entry.amount;
  }

  return { aajUdhaar, aajJama };
}

export function getOverdueCustomers(state: LedgerState, minDays = 3): Customer[] {
  const cutoff = Date.now() - minDays * 24 * 60 * 60 * 1000;
  return state.customers
    .filter((c) => c.balanceDue > 0 && c.lastActivityAt <= cutoff)
    .sort((a, b) => a.lastActivityAt - b.lastActivityAt);
}

export function exportLedgerSnapshot(state: LedgerState): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      shopName: 'Sharma Kirana',
      ...state,
    },
    null,
    2
  );
}
