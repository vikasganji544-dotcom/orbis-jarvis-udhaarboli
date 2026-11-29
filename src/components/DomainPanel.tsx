import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Send,
  Users,
  Clock,
  Receipt,
  CheckCircle2,
  ChevronRight,
  X,
} from 'lucide-react';
import type { Customer, LedgerEntry, LedgerItem } from '../engine/seedCustomers';
import { buildUpiLink, buildWhatsAppReminderText, buildWhatsAppWebUrl } from '../engine/upiLinks';
import { CustomerDetailView } from './CustomerDetailView';

export type RightTab = 'recent' | 'customers' | 'reminders';

export interface PendingDisambiguation {
  intent: 'LOG_CREDIT' | 'LOG_PAYMENT' | 'QUERY_BALANCE' | 'SEND_REMINDER';
  amount: number | null;
  items: string[];
  rawTranscript: string;
  candidates: Customer[];
}

export interface PendingOutlier {
  customer: Customer;
  intent: 'LOG_CREDIT' | 'LOG_PAYMENT';
  amount: number;
  items: string[];
  rawTranscript: string;
}

interface DomainPanelProps {
  customers: Customer[];
  entries: LedgerEntry[];
  aajUdhaar: number;
  aajJama: number;
  activeTab: RightTab;
  onTabChange: (tab: RightTab) => void;
  pendingDisambiguation: PendingDisambiguation | null;
  onResolveDisambiguation: (customer: Customer) => void;
  onCancelDisambiguation: () => void;
  pendingOutlier: PendingOutlier | null;
  onConfirmOutlier: () => void;
  onCancelOutlier: () => void;
  onMarkReminderSent: (customerId: string) => void;
  onUpdateCustomer: (customerId: string, patch: { name: string; phone: string }) => void;
  onAddManualEntry: (input: {
    customerId: string;
    type: 'CREDIT' | 'PAYMENT';
    amount: number;
    lineItems: LedgerItem[];
    note?: string;
    dueDateText?: string;
  }) => void;
  onUpdateEntry: (
    entryId: string,
    patch: {
      type: 'CREDIT' | 'PAYMENT';
      amount: number;
      lineItems: LedgerItem[];
      note?: string;
      dueDateText?: string;
    }
  ) => void;
  onVoidEntry: (entryId: string) => void;
  recentVoidedEntryId: string | null;
}

function formatRelativeTime(epochMs: number): string {
  const diffMin = Math.floor((Date.now() - epochMs) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return 'Yesterday';
  return `${diffDays}d ago`;
}

export function DomainPanel({
  customers,
  entries,
  aajUdhaar,
  aajJama,
  activeTab,
  onTabChange,
  pendingDisambiguation,
  onResolveDisambiguation,
  onCancelDisambiguation,
  pendingOutlier,
  onConfirmOutlier,
  onCancelOutlier,
  onMarkReminderSent,
  onUpdateCustomer,
  onAddManualEntry,
  onUpdateEntry,
  onVoidEntry,
  recentVoidedEntryId,
}: DomainPanelProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);

  const selectedCustomer = selectedCustomerId
    ? customers.find((c) => c.id === selectedCustomerId) ?? null
    : null;

  const overdueCustomers = customers
    .filter((c) => c.balanceDue > 0)
    .sort((a, b) => a.lastActivityAt - b.lastActivityAt);

  const handleCopyReminder = async (customer: Customer) => {
    const upi = buildUpiLink(customer.balanceDue);
    const msg = buildWhatsAppReminderText(customer, upi);
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedId(customer.id);
      onMarkReminderSent(customer.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Ignore clipboard errors
    }
  };

  const handleOpenWhatsApp = (customer: Customer) => {
    const upi = buildUpiLink(customer.balanceDue);
    const msg = buildWhatsAppReminderText(customer, upi);
    const url = buildWhatsAppWebUrl(customer.phone, msg);
    onMarkReminderSent(customer.id);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="h-full flex flex-col bg-[#111114] border-l border-white/10 overflow-hidden">
      {/* Top KPI Strip */}
      <div className="grid grid-cols-2 gap-3 p-4 border-b border-white/10 shrink-0">
        <div className="rounded-xl bg-[#09090B] border border-amber-500/25 px-4 py-3">
          <div className="text-[11px] uppercase tracking-wider text-zinc-400">Aaj Udhaar</div>
          <div className="text-2xl font-semibold text-amber-400 mt-0.5 tabular-nums">
            ₹{aajUdhaar.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="rounded-xl bg-[#09090B] border border-emerald-500/25 px-4 py-3">
          <div className="text-[11px] uppercase tracking-wider text-zinc-400">Aaj Jama</div>
          <div className="text-2xl font-semibold text-emerald-400 mt-0.5 tabular-nums">
            ₹{aajJama.toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      {/* Contextual Overlays: Disambiguation Cards */}
      {pendingDisambiguation && (
        <div className="mx-4 mt-3 p-3.5 rounded-xl bg-amber-950/25 border border-amber-500/40 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-medium text-amber-300">
              <AlertTriangle className="w-4 h-4" />
              <span>
                Select Customer{' '}
                {pendingDisambiguation.amount ? `(₹${pendingDisambiguation.amount})` : ''}
              </span>
            </div>
            <button
              type="button"
              onClick={onCancelDisambiguation}
              className="text-zinc-400 hover:text-zinc-200 p-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {pendingDisambiguation.candidates.map((cand) => (
              <button
                key={cand.id}
                type="button"
                onClick={() => onResolveDisambiguation(cand)}
                className="text-left p-3 rounded-lg bg-[#09090B] hover:bg-amber-500/15 border border-white/10 hover:border-amber-400/50 transition-all cursor-pointer"
              >
                <div className="text-sm font-semibold text-zinc-100">{cand.name}</div>
                <div className="text-xs text-zinc-400 mt-0.5">{cand.phone}</div>
                <div className="text-xs font-medium text-amber-400 mt-1.5">
                  Due: ₹{cand.balanceDue.toLocaleString('en-IN')}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Contextual Overlays: Outlier Confirmation Card */}
      {pendingOutlier && (
        <div className="mx-4 mt-3 p-4 rounded-xl bg-red-950/30 border border-red-500/45 space-y-3 shrink-0">
          <div className="flex items-center gap-2 text-sm font-semibold text-red-300">
            <AlertTriangle className="w-4 h-4 text-red-400" />
            <span>Large Amount Confirmation (&gt; ₹10,000)</span>
          </div>
          <div className="flex items-baseline justify-between bg-[#09090B] rounded-lg px-3.5 py-2.5 border border-white/10">
            <div>
              <div className="text-sm font-medium text-zinc-100">
                {pendingOutlier.customer.name}
              </div>
              <div className="text-xs text-zinc-400">
                {pendingOutlier.intent === 'LOG_CREDIT' ? 'Adding Udhaar' : 'Logging Payment'}
              </div>
            </div>
            <div className="text-xl font-bold text-red-400 tabular-nums">
              ₹{pendingOutlier.amount.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onConfirmOutlier}
              className="flex-1 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Confirm Entry
            </button>
            <button
              type="button"
              onClick={onCancelOutlier}
              className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition-colors cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Customer Detail Drawer when a customer is selected */}
      {selectedCustomer && activeTab === 'customers' ? (
        <div className="flex-1 min-h-0">
          <CustomerDetailView
            customer={selectedCustomer}
            entries={entries}
            onBack={() => setSelectedCustomerId(null)}
            onUpdateCustomer={onUpdateCustomer}
            onAddEntry={onAddManualEntry}
            onUpdateEntry={onUpdateEntry}
            onVoidEntry={onVoidEntry}
          />
        </div>
      ) : (
        <>
          {/* Navigation Tabs */}
          <div className="flex items-center gap-1 px-4 pt-3 border-b border-white/10 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSelectedCustomerId(null);
                onTabChange('recent');
              }}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                activeTab === 'recent'
                  ? 'border-indigo-400 text-zinc-100'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              Recent
            </button>
            <button
              type="button"
              onClick={() => onTabChange('customers')}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                activeTab === 'customers'
                  ? 'border-indigo-400 text-zinc-100'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Customers ({customers.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedCustomerId(null);
                onTabChange('reminders');
              }}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                activeTab === 'reminders'
                  ? 'border-indigo-400 text-zinc-100'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              Reminders
            </button>
          </div>

          {/* Tab Content */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
            {activeTab === 'recent' &&
              entries
                .filter((e) => !e.voided || e.id === recentVoidedEntryId)
                .map((entry) => (
                  <div
                    key={entry.id}
                    className={`p-3 rounded-xl bg-[#09090B] border transition-all ${
                      entry.voided
                        ? 'border-red-500/40 opacity-60 line-through'
                        : 'border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            entry.type === 'CREDIT' ? 'bg-amber-400' : 'bg-emerald-400'
                          }`}
                        />
                        <span className="text-sm font-medium text-zinc-100">
                          {entry.customerName}
                        </span>
                      </div>
                      <span
                        className={`text-sm font-semibold tabular-nums ${
                          entry.type === 'CREDIT' ? 'text-amber-400' : 'text-emerald-400'
                        }`}
                      >
                        {entry.type === 'CREDIT' ? '+' : '-'}₹
                        {entry.amount.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="flex items-center justify-between mt-1.5 text-xs text-zinc-400">
                      <span className="truncate max-w-[260px]">
                        {entry.items.length > 0 ? entry.items.join(', ') : entry.rawTranscript}
                      </span>
                      <span>{formatRelativeTime(entry.createdAt)}</span>
                    </div>
                  </div>
                ))}

            {activeTab === 'customers' &&
              customers.map((customer) => (
                <button
                  key={customer.id}
                  type="button"
                  onClick={() => setSelectedCustomerId(customer.id)}
                  className="w-full text-left p-3 rounded-xl bg-[#09090B] hover:bg-zinc-900/90 border border-white/10 hover:border-indigo-400/40 flex items-center justify-between transition-all cursor-pointer group"
                >
                  <div>
                    <div className="text-sm font-medium text-zinc-100 group-hover:text-indigo-200 transition-colors">
                      {customer.name}
                    </div>
                    <div className="text-xs text-zinc-400 mt-0.5">
                      {customer.phone} · {formatRelativeTime(customer.lastActivityAt)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <div className="text-right">
                      <div
                        className={`text-sm font-semibold tabular-nums ${
                          customer.balanceDue > 0 ? 'text-amber-400' : 'text-emerald-400'
                        }`}
                      >
                        ₹{customer.balanceDue.toLocaleString('en-IN')}
                      </div>
                      <div className="text-[11px] text-zinc-500">
                        {customer.balanceDue > 0 ? 'Balance Due' : 'Settled'}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-600 group-hover:text-zinc-300 transition-colors" />
                  </div>
                </button>
              ))}

            {activeTab === 'reminders' &&
              overdueCustomers.map((customer) => {
                const upiLink = buildUpiLink(customer.balanceDue);
                const isOverdue =
                  Date.now() - customer.lastActivityAt >= 3 * 24 * 60 * 60 * 1000;
                return (
                  <div
                    key={customer.id}
                    className="p-3.5 rounded-xl bg-[#09090B] border border-white/10 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-zinc-100">
                            {customer.name}
                          </span>
                          {isOverdue && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-red-500/15 text-red-400 border border-red-500/30">
                              Overdue
                            </span>
                          )}
                          {customer.reminderSentAt && (
                            <span className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                              <CheckCircle2 className="w-2.5 h-2.5" />
                              Reminder Sent
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-zinc-400 mt-0.5">
                          {customer.phone} · Last activity{' '}
                          {formatRelativeTime(customer.lastActivityAt)}
                        </div>
                      </div>
                      <div className="text-base font-bold text-amber-400 tabular-nums">
                        ₹{customer.balanceDue.toLocaleString('en-IN')}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleOpenWhatsApp(customer)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-xs font-medium transition-colors cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        WhatsApp Reminder
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyReminder(customer)}
                        className="flex items-center gap-1 py-1.5 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-white/10 text-xs font-medium transition-colors cursor-pointer"
                      >
                        {copiedId === customer.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Copy
                          </>
                        )}
                      </button>
                      <a
                        href={upiLink}
                        title="Open UPI Payment Link"
                        className="flex items-center gap-1 py-1.5 px-2.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-400/30 text-xs font-medium transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        UPI
                      </a>
                    </div>
                  </div>
                );
              })}
          </div>
        </>
      )}
    </div>
  );
}
