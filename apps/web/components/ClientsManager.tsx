import React, { useMemo, useState } from 'react';
import type { Client, Invoice, User } from '../types';
import { numberFormatter } from '../utils/formatters';
import { getBalanceDue } from '../utils/paymentChaser';
import { isInvoiceOverdue } from './InvoiceHistoryDrawer';
import { toast } from 'sonner';

export interface ClientLedgerEntry {
  key: string;
  client: Client;
  isSaved: boolean;
  invoiceCount: number;
  totalBilled: number;
  totalPaid: number;
  balanceDue: number;
  overdueCount: number;
  currency: string;
  unpaidInvoices: Invoice[];
}

export function buildClientLedger(savedClients: Client[], invoices: Invoice[]): ClientLedgerEntry[] {
  const map = new Map<string, ClientLedgerEntry>();

  for (const c of savedClients) {
    const name = (c.name || '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    map.set(key, {
      key,
      client: { ...c, name },
      isSaved: true,
      invoiceCount: 0,
      totalBilled: 0,
      totalPaid: 0,
      balanceDue: 0,
      overdueCount: 0,
      currency: 'NGN',
      unpaidInvoices: [],
    });
  }

  for (const inv of invoices) {
    const name = (inv.client?.name || '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    let entry = map.get(key);
    if (!entry) {
      entry = {
        key,
        client: {
          name,
          email: inv.client?.email || '',
          address: inv.client?.address || '',
          tin: inv.client?.tin,
          cacNumber: inv.client?.cacNumber,
        },
        isSaved: false,
        invoiceCount: 0,
        totalBilled: 0,
        totalPaid: 0,
        balanceDue: 0,
        overdueCount: 0,
        currency: inv.currency || 'NGN',
        unpaidInvoices: [],
      };
      map.set(key, entry);
    }

    const total = Number(inv.total) || 0;
    const balance = inv.status === 'Paid' ? 0 : getBalanceDue(inv);
    const paid = inv.status === 'Paid' ? total : Math.min(Number(inv.amountPaid) || 0, total);

    entry.invoiceCount += 1;
    entry.totalBilled += total;
    entry.totalPaid += paid;
    entry.balanceDue += balance;
    entry.currency = inv.currency || entry.currency;

    if (inv.status !== 'Paid' && balance > 0) {
      entry.unpaidInvoices.push(inv);
      if (isInvoiceOverdue(inv)) {
        entry.overdueCount += 1;
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => b.balanceDue - a.balanceDue || a.client.name.localeCompare(b.client.name));
}

export function buildClientStatementText(entry: ClientLedgerEntry, sender?: Partial<User>): string {
  const biz = sender?.name || 'our business';
  const lines: string[] = [
    `Statement of Account - ${entry.client.name}`,
    `From: ${biz}`,
    '',
  ];

  if (entry.unpaidInvoices.length === 0) {
    lines.push('Current Balance Due: 0.00 (All invoices settled).');
    lines.push(`Total Billed to Date: ${entry.currency} ${numberFormatter.format(entry.totalBilled)}`);
  } else {
    lines.push(`Outstanding Invoices (${entry.unpaidInvoices.length}):`);
    for (const inv of entry.unpaidInvoices) {
      const bal = getBalanceDue(inv);
      const tag = isInvoiceOverdue(inv) ? ' [OVERDUE]' : '';
      lines.push(`- #${inv.invoiceNumber} (Due ${inv.dueDate || 'N/A'}): ${inv.currency} ${numberFormatter.format(bal)}${tag}`);
    }
    lines.push('');
    lines.push(`Total Balance Due: ${entry.currency} ${numberFormatter.format(entry.balanceDue)}`);
    if (sender?.bankName && sender?.accountNumber) {
      lines.push('');
      lines.push('Bank Transfer Details:');
      lines.push(`Bank: ${sender.bankName}`);
      lines.push(`Account: ${sender.accountNumber}`);
      if (sender.name) lines.push(`Name: ${sender.name}`);
    }
  }

  lines.push('');
  lines.push('Thank you for your continued business.');
  return lines.join('\n');
}

interface ClientsManagerProps {
  savedClients: Client[];
  invoices: Invoice[];
  businessUser: User;
  onSaveClient: (client: Client) => void;
  onRemoveClient: (name: string) => void;
  onCreateInvoiceForClient: (client: Client) => void;
}

const EMPTY_CLIENT: Client = { name: '', email: '', address: '', tin: '', cacNumber: '' };

export const ClientsManager: React.FC<ClientsManagerProps> = ({
  savedClients,
  invoices,
  businessUser,
  onSaveClient,
  onRemoveClient,
  onCreateInvoiceForClient,
}) => {
  const [search, setSearch] = useState('');
  const [onlyOutstanding, setOnlyOutstanding] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState<Client>(EMPTY_CLIENT);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  const ledger = useMemo(() => buildClientLedger(savedClients, invoices), [savedClients, invoices]);

  const summary = useMemo(() => {
    let totalReceivable = 0;
    let clientsWithBalance = 0;
    for (const row of ledger) {
      if (row.balanceDue > 0) {
        totalReceivable += row.balanceDue;
        clientsWithBalance += 1;
      }
    }
    return { totalClients: ledger.length, clientsWithBalance, totalReceivable };
  }, [ledger]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ledger.filter((row) => {
      if (onlyOutstanding && row.balanceDue <= 0) return false;
      if (!q) return true;
      return (
        row.client.name.toLowerCase().includes(q) ||
        (row.client.email || '').toLowerCase().includes(q) ||
        (row.client.tin || '').toLowerCase().includes(q)
      );
    });
  }, [ledger, search, onlyOutstanding]);

  const handleSubmitClient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim()) {
      toast.error('Client name is required');
      return;
    }
    onSaveClient({
      name: draft.name.trim(),
      email: (draft.email || '').trim(),
      address: (draft.address || '').trim(),
      tin: (draft.tin || '').trim() || undefined,
      cacNumber: (draft.cacNumber || '').trim() || undefined,
    });
    setDraft(EMPTY_CLIENT);
    setShowForm(false);
  };

  const handleWhatsAppStatement = (entry: ClientLedgerEntry) => {
    const text = buildClientStatementText(entry, businessUser);
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    toast.success(`Opened WhatsApp statement for ${entry.client.name}`);
  };

  const handleCopyStatement = async (entry: ClientLedgerEntry) => {
    try {
      await navigator.clipboard.writeText(buildClientStatementText(entry, businessUser));
      toast.success(`Copied statement for ${entry.client.name}`);
    } catch {
      toast.error('Could not copy statement to clipboard');
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Clients Directory</h2>
          <p className="text-sm text-slate-500 mt-1">
            Track balances per client, send Statements of Account on WhatsApp, and start pre-filled invoices in one tap.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setDraft(EMPTY_CLIENT);
            setShowForm((prev) => !prev);
          }}
          className="px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold rounded-xl transition-colors shrink-0"
        >
          {showForm ? 'Close Form' : '+ Add Client'}
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Clients</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{summary.totalClients}</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Clients Owing</p>
          <p className="text-2xl font-black text-amber-600 mt-1">{summary.clientsWithBalance}</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Receivable</p>
          <p className="text-2xl font-black text-teal-600 mt-1">NGN {numberFormatter.format(summary.totalReceivable)}</p>
        </div>
      </div>

      {/* Inline Add/Edit Form */}
      {showForm && (
        <form onSubmit={handleSubmitClient} className="bg-white p-5 rounded-2xl border border-teal-200 shadow-sm space-y-4">
          <p className="text-sm font-bold text-slate-900">Save Client Profile</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="Client / Company Name *"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <input
              type="email"
              placeholder="Accounts Email (optional)"
              value={draft.email}
              onChange={(e) => setDraft({ ...draft, email: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <input
              type="text"
              placeholder="Tax ID / TIN (e.g. 12345678-0001)"
              value={draft.tin || ''}
              onChange={(e) => setDraft({ ...draft, tin: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <input
              type="text"
              placeholder="CAC Number (e.g. RC 1234567)"
              value={draft.cacNumber || ''}
              onChange={(e) => setDraft({ ...draft, cacNumber: e.target.value })}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <input
            type="text"
            placeholder="Business Address"
            value={draft.address}
            onChange={(e) => setDraft({ ...draft, address: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg"
            >
              Save Client
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search client by name, email, or TIN..."
          className="flex-1 px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
        />
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setOnlyOutstanding(false)}
            className={`px-3 py-2 text-xs font-bold rounded-xl ${
              !onlyOutstanding ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            All ({ledger.length})
          </button>
          <button
            type="button"
            onClick={() => setOnlyOutstanding(true)}
            className={`px-3 py-2 text-xs font-bold rounded-xl ${
              onlyOutstanding ? 'bg-amber-600 text-white' : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            Balance Due ({summary.clientsWithBalance})
          </button>
        </div>
      </div>

      {/* Client Cards */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-200 rounded-2xl p-12 text-center">
          <p className="text-base font-bold text-slate-800 mb-1">
            {ledger.length === 0 ? 'No clients yet' : 'No matching clients'}
          </p>
          <p className="text-sm text-slate-500">
            {ledger.length === 0
              ? 'Add your first client above or create an invoice in the editor to see clients here automatically.'
              : 'Try adjusting your search or filter.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((entry) => (
            <div
              key={entry.key}
              className="bg-white p-5 rounded-2xl border border-slate-200 hover:border-teal-200 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-bold text-slate-900 text-base truncate">{entry.client.name}</h3>
                  {entry.client.tin && (
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-100">
                      TIN: {entry.client.tin}
                    </span>
                  )}
                  {entry.overdueCount > 0 && (
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                      {entry.overdueCount} Overdue
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  {entry.client.email || 'No email'} {entry.client.address ? `- ${entry.client.address}` : ''}
                </p>
                <div className="flex flex-wrap gap-4 pt-1 text-xs">
                  <span className="text-slate-500">
                    Invoices: <strong className="text-slate-800">{entry.invoiceCount}</strong>
                  </span>
                  <span className="text-slate-500">
                    Billed: <strong className="text-slate-800">{entry.currency} {numberFormatter.format(entry.totalBilled)}</strong>
                  </span>
                  <span className="text-slate-500">
                    Balance Due:{' '}
                    <strong className={entry.balanceDue > 0 ? 'text-amber-700' : 'text-emerald-700'}>
                      {entry.currency} {numberFormatter.format(entry.balanceDue)}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onCreateInvoiceForClient(entry.client)}
                  className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg transition-colors"
                >
                  New Invoice
                </button>
                <button
                  type="button"
                  onClick={() => handleWhatsAppStatement(entry)}
                  className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold rounded-lg transition-colors"
                >
                  WhatsApp Statement
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyStatement(entry)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors"
                >
                  Copy
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraft(entry.client);
                    setShowForm(true);
                  }}
                  className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors"
                >
                  Edit
                </button>
                {entry.isSaved && (
                  confirmDeleteKey === entry.key ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onRemoveClient(entry.client.name);
                          setConfirmDeleteKey(null);
                          toast.info(`Removed client "${entry.client.name}"`);
                        }}
                        className="px-2 py-1 bg-red-600 text-white text-[11px] font-bold rounded-lg"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteKey(null)}
                        className="px-2 py-1 bg-slate-200 text-slate-700 text-[11px] font-bold rounded-lg"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteKey(entry.key)}
                      className="px-2.5 py-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 text-xs font-semibold rounded-lg transition-colors"
                    >
                      Remove
                    </button>
                  )
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
