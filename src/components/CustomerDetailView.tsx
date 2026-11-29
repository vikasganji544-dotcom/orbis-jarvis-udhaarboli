import { useState } from 'react';
import {
  ArrowLeft,
  Pencil,
  Check,
  X,
  Plus,
  Trash2,
  Calendar,
  StickyNote,
} from 'lucide-react';
import type { Customer, LedgerEntry, LedgerItem } from '../engine/seedCustomers';

interface CustomerDetailViewProps {
  customer: Customer;
  entries: LedgerEntry[];
  onBack: () => void;
  onUpdateCustomer: (customerId: string, patch: { name: string; phone: string }) => void;
  onAddEntry: (input: {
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
}

function formatDateTime(epochMs: number): string {
  return new Date(epochMs).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getEntryItems(entry: LedgerEntry): LedgerItem[] {
  if (entry.lineItems && entry.lineItems.length > 0) {
    return entry.lineItems;
  }
  return (entry.items ?? []).map((name, idx) => ({
    id: `${entry.id}-li-${idx}`,
    name,
    qty: '1',
    price: 0,
  }));
}

export function CustomerDetailView({
  customer,
  entries,
  onBack,
  onUpdateCustomer,
  onAddEntry,
  onUpdateEntry,
  onVoidEntry,
}: CustomerDetailViewProps) {
  // Customer header edit state
  const [editingCustomer, setEditingCustomer] = useState(false);
  const [draftName, setDraftName] = useState(customer.name);
  const [draftPhone, setDraftPhone] = useState(customer.phone);

  // Add Entry form state
  const [addingEntry, setAddingEntry] = useState(false);
  const [newType, setNewType] = useState<'CREDIT' | 'PAYMENT'>('CREDIT');
  const [newItems, setNewItems] = useState<LedgerItem[]>([
    { id: `new-${Date.now()}`, name: '', qty: '1 kg', price: 0 },
  ]);
  const [newManualTotal, setNewManualTotal] = useState<string>('');
  const [newNote, setNewNote] = useState('');
  const [newDueDate, setNewDueDate] = useState('');

  // Inline entry edit state
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editType, setEditType] = useState<'CREDIT' | 'PAYMENT'>('CREDIT');
  const [editItems, setEditItems] = useState<LedgerItem[]>([]);
  const [editTotalOverride, setEditTotalOverride] = useState<string>('');
  const [editUseManualTotal, setEditUseManualTotal] = useState(false);
  const [editNote, setEditNote] = useState('');
  const [editDueDate, setEditDueDate] = useState('');

  const customerEntries = entries.filter((e) => e.customerId === customer.id && !e.voided);

  const startEditEntry = (entry: LedgerEntry) => {
    const items = getEntryItems(entry);
    const itemSum = items.reduce((s, i) => s + (Number(i.price) || 0), 0);
    setEditingEntryId(entry.id);
    setEditType(entry.type);
    setEditItems(
      items.length > 0 ? items.map((i) => ({ ...i })) : [{ id: `li-${Date.now()}`, name: '', qty: '1', price: 0 }]
    );
    setEditUseManualTotal(items.length === 0 || itemSum !== entry.amount);
    setEditTotalOverride(String(entry.amount));
    setEditNote(entry.note || '');
    setEditDueDate(entry.dueDateText || '');
  };

  const editItemSum = editItems.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
  const computedEditTotal = editUseManualTotal ? Number(editTotalOverride) || 0 : editItemSum;

  const newItemSum = newItems.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
  const computedNewTotal = newManualTotal.trim() !== '' ? Number(newManualTotal) || 0 : newItemSum;

  return (
    <div className="h-full flex flex-col bg-[#111114] overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/10 space-y-2.5 bg-[#09090B]/70">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-100 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Customers
          </button>

          <button
            type="button"
            onClick={() => setAddingEntry((v) => !v)}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Entry
          </button>
        </div>

        <div className="flex items-start justify-between gap-3">
          {editingCustomer ? (
            <div className="flex-1 flex items-center gap-2">
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="px-2.5 py-1 rounded-lg bg-[#09090B] border border-indigo-400/50 text-sm font-semibold text-zinc-100 focus:outline-none w-40"
              />
              <input
                type="text"
                value={draftPhone}
                onChange={(e) => setDraftPhone(e.target.value)}
                className="px-2.5 py-1 rounded-lg bg-[#09090B] border border-white/15 text-xs text-zinc-200 focus:outline-none w-32"
              />
              <button
                type="button"
                onClick={() => {
                  onUpdateCustomer(customer.id, { name: draftName, phone: draftPhone });
                  setEditingCustomer(false);
                }}
                className="p-1.5 rounded-lg bg-emerald-600/20 text-emerald-300 hover:bg-emerald-600/30 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftName(customer.name);
                  setDraftPhone(customer.phone);
                  setEditingCustomer(false);
                }}
                className="p-1.5 rounded-lg bg-zinc-800 text-zinc-400 hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="text-base font-semibold text-zinc-100">{customer.name}</h3>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftName(customer.name);
                      setDraftPhone(customer.phone);
                      setEditingCustomer(true);
                    }}
                    title="Edit customer details"
                    className="p-1 rounded text-zinc-500 hover:text-zinc-200 hover:bg-white/10 cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                </div>
                <div className="text-xs text-zinc-400">{customer.phone}</div>
              </div>
            </div>
          )}

          <div className="text-right shrink-0">
            <div className="text-[10px] uppercase tracking-wider text-zinc-400">Balance Due</div>
            <div
              className={`text-lg font-bold tabular-nums ${
                customer.balanceDue > 0 ? 'text-amber-400' : 'text-emerald-400'
              }`}
            >
              ₹{customer.balanceDue.toLocaleString('en-IN')}
            </div>
          </div>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {/* Add New Entry Card */}
        {addingEntry && (
          <div className="p-3.5 rounded-xl bg-[#09090B] border border-indigo-500/40 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setNewType('CREDIT')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                    newType === 'CREDIT'
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      : 'bg-zinc-900 text-zinc-400 border border-white/10'
                  }`}
                >
                  Udhaar (Credit)
                </button>
                <button
                  type="button"
                  onClick={() => setNewType('PAYMENT')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                    newType === 'PAYMENT'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-zinc-900 text-zinc-400 border border-white/10'
                  }`}
                >
                  Jama (Payment)
                </button>
              </div>
              <button
                type="button"
                onClick={() => setAddingEntry(false)}
                className="text-zinc-500 hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {newType === 'CREDIT' && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-zinc-400">Items Purchased</div>
                {newItems.map((item, idx) => (
                  <div key={item.id} className="grid grid-cols-12 gap-1.5 items-center">
                    <input
                      type="text"
                      placeholder="Item name"
                      value={item.name}
                      onChange={(e) => {
                        const next = [...newItems];
                        next[idx] = { ...item, name: e.target.value };
                        setNewItems(next);
                      }}
                      className="col-span-5 px-2 py-1 rounded bg-zinc-900 border border-white/10 text-xs text-zinc-100"
                    />
                    <input
                      type="text"
                      placeholder="Qty"
                      value={item.qty}
                      onChange={(e) => {
                        const next = [...newItems];
                        next[idx] = { ...item, qty: e.target.value };
                        setNewItems(next);
                      }}
                      className="col-span-3 px-2 py-1 rounded bg-zinc-900 border border-white/10 text-xs text-zinc-100"
                    />
                    <input
                      type="number"
                      placeholder="₹"
                      value={item.price || ''}
                      onChange={(e) => {
                        const next = [...newItems];
                        next[idx] = { ...item, price: Number(e.target.value) || 0 };
                        setNewItems(next);
                      }}
                      className="col-span-3 px-2 py-1 rounded bg-zinc-900 border border-white/10 text-xs text-zinc-100 tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => setNewItems(newItems.filter((_, i) => i !== idx))}
                      className="col-span-1 text-zinc-500 hover:text-red-400 flex justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setNewItems([...newItems, { id: `new-${Date.now()}`, name: '', qty: '1', price: 0 }])
                  }
                  className="text-[11px] text-indigo-300 hover:text-indigo-200 flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add Item
                </button>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] text-zinc-400 mb-0.5">Total ₹ (auto or override)</label>
                <input
                  type="number"
                  placeholder={String(newItemSum)}
                  value={newManualTotal}
                  onChange={(e) => setNewManualTotal(e.target.value)}
                  className="w-full px-2 py-1.5 rounded bg-zinc-900 border border-white/10 text-xs text-zinc-100 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10px] text-zinc-400 mb-0.5">Note</label>
                <input
                  type="text"
                  placeholder="Optional note"
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  className="w-full px-2 py-1.5 rounded bg-zinc-900 border border-white/10 text-xs text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-[10px] text-zinc-400 mb-0.5">Due Date</label>
                <input
                  type="text"
                  placeholder="e.g. Sunday"
                  value={newDueDate}
                  onChange={(e) => setNewDueDate(e.target.value)}
                  className="w-full px-2 py-1.5 rounded bg-zinc-900 border border-white/10 text-xs text-zinc-100"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (computedNewTotal <= 0) return;
                onAddEntry({
                  customerId: customer.id,
                  type: newType,
                  amount: computedNewTotal,
                  lineItems: newType === 'CREDIT' ? newItems.filter((i) => i.name.trim()) : [],
                  note: newNote.trim() || undefined,
                  dueDateText: newDueDate.trim() || undefined,
                });
                setAddingEntry(false);
                setNewManualTotal('');
                setNewNote('');
                setNewDueDate('');
                setNewItems([{ id: `new-${Date.now()}`, name: '', qty: '1 kg', price: 0 }]);
              }}
              className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
            >
              Save ₹{computedNewTotal.toLocaleString('en-IN')} Entry
            </button>
          </div>
        )}

        {/* Itemized Transaction List */}
        {customerEntries.length === 0 ? (
          <div className="text-center py-8 text-xs text-zinc-500">No active transactions yet.</div>
        ) : (
          customerEntries.map((entry) => {
            const isEditing = editingEntryId === entry.id;
            const items = getEntryItems(entry);

            if (isEditing) {
              return (
                <div
                  key={entry.id}
                  className="p-3.5 rounded-xl bg-[#09090B] border border-indigo-400/50 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditType('CREDIT')}
                        className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${
                          editType === 'CREDIT'
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                            : 'bg-zinc-900 text-zinc-400 border border-white/10'
                        }`}
                      >
                        Credit
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditType('PAYMENT')}
                        className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${
                          editType === 'PAYMENT'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-zinc-900 text-zinc-400 border border-white/10'
                        }`}
                      >
                        Payment
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onVoidEntry(entry.id);
                        setEditingEntryId(null);
                      }}
                      className="flex items-center gap-1 px-2 py-0.5 rounded text-[11px] bg-red-500/15 text-red-400 hover:bg-red-500/25 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Void Entry
                    </button>
                  </div>

                  {/* Editable Items */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-zinc-400">Items Purchased</div>
                    {editItems.map((item, idx) => (
                      <div key={item.id} className="grid grid-cols-12 gap-1.5 items-center">
                        <input
                          type="text"
                          placeholder="Item"
                          value={item.name}
                          onChange={(e) => {
                            const next = [...editItems];
                            next[idx] = { ...item, name: e.target.value };
                            setEditItems(next);
                          }}
                          className="col-span-5 px-2 py-1 rounded bg-zinc-900 border border-white/10 text-xs text-zinc-100"
                        />
                        <input
                          type="text"
                          placeholder="Qty"
                          value={item.qty}
                          onChange={(e) => {
                            const next = [...editItems];
                            next[idx] = { ...item, qty: e.target.value };
                            setEditItems(next);
                          }}
                          className="col-span-3 px-2 py-1 rounded bg-zinc-900 border border-white/10 text-xs text-zinc-100"
                        />
                        <input
                          type="number"
                          placeholder="₹"
                          value={item.price || ''}
                          onChange={(e) => {
                            const next = [...editItems];
                            next[idx] = { ...item, price: Number(e.target.value) || 0 };
                            setEditItems(next);
                            setEditUseManualTotal(false);
                          }}
                          className="col-span-3 px-2 py-1 rounded bg-zinc-900 border border-white/10 text-xs text-zinc-100 tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setEditItems(editItems.filter((_, i) => i !== idx));
                            setEditUseManualTotal(false);
                          }}
                          className="col-span-1 text-zinc-500 hover:text-red-400 flex justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setEditItems([
                          ...editItems,
                          { id: `li-${Date.now()}`, name: '', qty: '1', price: 0 },
                        ])
                      }
                      className="text-[11px] text-indigo-300 hover:text-indigo-200 flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Add Item
                    </button>
                  </div>

                  {/* Total & Note/Due */}
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] text-zinc-400 mb-0.5">
                        Total ₹ {editUseManualTotal ? '(Manual)' : '(Auto)'}
                      </label>
                      <input
                        type="number"
                        value={editUseManualTotal ? editTotalOverride : editItemSum}
                        onChange={(e) => {
                          setEditUseManualTotal(true);
                          setEditTotalOverride(e.target.value);
                        }}
                        className="w-full px-2 py-1.5 rounded bg-zinc-900 border border-white/10 text-xs text-zinc-100 tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-zinc-400 mb-0.5">Note</label>
                      <input
                        type="text"
                        value={editNote}
                        onChange={(e) => setEditNote(e.target.value)}
                        className="w-full px-2 py-1.5 rounded bg-zinc-900 border border-white/10 text-xs text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-zinc-400 mb-0.5">Due Date</label>
                      <input
                        type="text"
                        value={editDueDate}
                        onChange={(e) => setEditDueDate(e.target.value)}
                        className="w-full px-2 py-1.5 rounded bg-zinc-900 border border-white/10 text-xs text-zinc-100"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateEntry(entry.id, {
                          type: editType,
                          amount: computedEditTotal,
                          lineItems: editItems,
                          note: editNote,
                          dueDateText: editDueDate,
                        });
                        setEditingEntryId(null);
                      }}
                      className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      Save Changes (₹{computedEditTotal.toLocaleString('en-IN')})
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingEntryId(null)}
                      className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={entry.id}
                className="p-3.5 rounded-xl bg-[#09090B] border border-white/10 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                        entry.type === 'CREDIT'
                          ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                          : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      }`}
                    >
                      {entry.type === 'CREDIT' ? 'Udhaar' : 'Jama'}
                    </span>
                    <span className="text-[11px] text-zinc-400">
                      {formatDateTime(entry.createdAt)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`text-sm font-bold tabular-nums ${
                        entry.type === 'CREDIT' ? 'text-amber-400' : 'text-emerald-400'
                      }`}
                    >
                      {entry.type === 'CREDIT' ? '+' : '-'}₹{entry.amount.toLocaleString('en-IN')}
                    </span>
                    <button
                      type="button"
                      onClick={() => startEditEntry(entry)}
                      title="Edit transaction & items"
                      className="p-1 rounded text-zinc-400 hover:text-zinc-100 hover:bg-white/10 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Items Purchased Table */}
                {items.length > 0 && (
                  <div className="rounded-lg bg-zinc-900/60 border border-white/5 overflow-hidden">
                    <table className="w-full text-[11px]">
                      <thead>
                        <tr className="border-b border-white/5 text-zinc-500 text-left">
                          <th className="py-1 px-2.5 font-medium">Item</th>
                          <th className="py-1 px-2 font-medium">Qty / Unit</th>
                          <th className="py-1 px-2.5 font-medium text-right">Price</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((item) => (
                          <tr key={item.id} className="border-b border-white/5 last:border-b-0 text-zinc-200">
                            <td className="py-1 px-2.5">{item.name}</td>
                            <td className="py-1 px-2 text-zinc-400">{item.qty || '—'}</td>
                            <td className="py-1 px-2.5 text-right tabular-nums">
                              {item.price > 0 ? `₹${item.price.toLocaleString('en-IN')}` : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {(entry.note || entry.dueDateText) && (
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-400 pt-0.5">
                    {entry.note && (
                      <span className="flex items-center gap-1">
                        <StickyNote className="w-3 h-3 text-zinc-500" />
                        {entry.note}
                      </span>
                    )}
                    {entry.dueDateText && (
                      <span className="flex items-center gap-1 text-amber-300/85">
                        <Calendar className="w-3 h-3" />
                        Due: {entry.dueDateText}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
