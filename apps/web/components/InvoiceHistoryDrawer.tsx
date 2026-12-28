import React, { useState, useMemo, useEffect } from 'react';
import type { Invoice } from '../types';
import { numberFormatter } from '../utils/formatters';
import { createPortalLink } from '../utils/portalLinks';
import { buildWhatsAppChaserUrl, getBalanceDue, detectChaserTone } from '../utils/paymentChaser';
import { toast } from 'sonner';

interface InvoiceHistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  invoices: Invoice[];
  currentInvoiceNumber: string;
  onSelectInvoice: (invoice: Invoice) => void;
  onDuplicateInvoice: (invoice: Invoice) => void;
  onIssueCreditNote?: (invoice: Invoice) => void;
  onMarkPaid: (invoice: Invoice) => void;
}

type HistoryFilter = 'all' | 'unpaid' | 'overdue' | 'paid';

export function isInvoiceOverdue(inv: Invoice, nowMs: number = Date.now()): boolean {
  if (inv.status === 'Paid') return false;
  if (inv.status === 'Overdue') return true;
  if (!inv.dueDate) return false;
  const dueMs = Date.parse(inv.dueDate);
  if (Number.isNaN(dueMs)) return false;
  const todayStart = new Date(nowMs);
  todayStart.setHours(0, 0, 0, 0);
  return dueMs < todayStart.getTime();
}

export const InvoiceHistoryDrawer: React.FC<InvoiceHistoryDrawerProps> = ({
  isOpen,
  onClose,
  invoices,
  currentInvoiceNumber,
  onSelectInvoice,
  onDuplicateInvoice,
  onIssueCreditNote,
  onMarkPaid,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<HistoryFilter>('all');
  const [proofInvoice, setProofInvoice] = useState<Invoice | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);

  const cashflow = useMemo(() => {
    let collected = 0;
    let outstanding = 0;
    let overdueCount = 0;
    let unpaidCount = 0;
    let paidCount = 0;
    const primaryCurrency = invoices[invoices.length - 1]?.currency || 'NGN';

    for (const inv of invoices) {
      const total = Number(inv.total) || 0;
      const paidAmt = Number(inv.amountPaid) || 0;
      const balance = getBalanceDue(inv);

      if (inv.status === 'Paid') {
        collected += total;
        paidCount += 1;
      } else {
        collected += Math.min(paidAmt, total);
        outstanding += balance;
        unpaidCount += 1;
        if (isInvoiceOverdue(inv)) {
          overdueCount += 1;
        }
      }
    }
    return { collected, outstanding, overdueCount, unpaidCount, paidCount, primaryCurrency };
  }, [invoices]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = [...invoices].reverse().filter((inv) => {
      if (statusFilter === 'paid') return inv.status === 'Paid';
      if (statusFilter === 'overdue') return isInvoiceOverdue(inv);
      if (statusFilter === 'unpaid') return inv.status !== 'Paid';
      return true;
    });
    if (!q) return list;
    return list.filter((inv) => {
      const effectiveStatus = isInvoiceOverdue(inv) ? 'overdue' : (inv.status || '').toLowerCase();
      return (
        (inv.invoiceNumber || '').toLowerCase().includes(q) ||
        (inv.client?.name || '').toLowerCase().includes(q) ||
        effectiveStatus.includes(q)
      );
    });
  }, [invoices, search, statusFilter]);

  if (!isOpen) return null;

  const handleCopyPortalLink = async (inv: Invoice) => {
    const link = createPortalLink(inv);
    try {
      await navigator.clipboard.writeText(link);
      toast.success(`Portal link copied for #${inv.invoiceNumber}`);
    } catch {
      toast.error('Could not copy link to clipboard');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoice-history-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col border-l border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 id="invoice-history-title" className="text-lg font-bold text-slate-900">
              Invoices History
            </h2>
            <p className="text-xs text-slate-500">{invoices.length} saved invoice{invoices.length === 1 ? '' : 's'}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invoice history"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {invoices.length > 0 && (
          <div className="px-4 pt-3 pb-1 grid grid-cols-3 gap-2">
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-100">
              <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Collected</p>
              <p className="text-xs font-extrabold text-emerald-900 mt-0.5 truncate">
                {cashflow.primaryCurrency} {numberFormatter.format(cashflow.collected)}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-100">
              <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">Outstanding</p>
              <p className="text-xs font-extrabold text-amber-900 mt-0.5 truncate">
                {cashflow.primaryCurrency} {numberFormatter.format(cashflow.outstanding)}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-100">
              <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700">Overdue</p>
              <p className="text-xs font-extrabold text-rose-900 mt-0.5">
                {cashflow.overdueCount} invoice{cashflow.overdueCount === 1 ? '' : 's'}
              </p>
            </div>
          </div>
        )}

        <div className="p-4 border-b border-slate-100 space-y-2.5">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by invoice #, client, or status..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'all', label: `All (${invoices.length})` },
                { id: 'unpaid', label: `Unpaid (${cashflow.unpaidCount})` },
                { id: 'overdue', label: `Overdue (${cashflow.overdueCount})` },
                { id: 'paid', label: `Paid (${cashflow.paidCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                  statusFilter === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-sm">
              {invoices.length === 0
                ? 'No saved invoices yet. Download or email an invoice to save it here.'
                : 'No invoices match your search.'}
            </div>
          ) : (
            filtered.map((inv, idx) => {
              const isCurrent = inv.invoiceNumber === currentInvoiceNumber;
              const overdue = isInvoiceOverdue(inv);
              const displayStatus = overdue ? 'Overdue' : inv.status;
              const statusColor =
                displayStatus === 'Paid'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : displayStatus === 'Overdue'
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : displayStatus === 'Sent'
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'bg-slate-100 text-slate-700 border-slate-200';

              return (
                <div
                  key={inv.id || `${inv.invoiceNumber}-${idx}`}
                  className={`p-4 rounded-xl border transition-all ${
                    isCurrent ? 'border-teal-400 bg-teal-50/30' : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        #{inv.invoiceNumber || 'Draft'}
                        {inv.nrsIrn && (
                          <span className="ml-2 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-teal-100 text-teal-800">
                            NRS
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-600 truncate max-w-[200px]">
                        {inv.client?.name || 'Unnamed client'}
                      </p>
                    </div>
                    <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border ${statusColor}`}>
                      {displayStatus}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-500 mb-3">
                    <div>
                      <span>Due: {inv.dueDate || 'N/A'}</span>
                      {(inv.amountPaid || 0) > 0 && inv.status !== 'Paid' && (
                        <span className="ml-2 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                          Paid {inv.currency} {numberFormatter.format(inv.amountPaid || 0)}
                        </span>
                      )}
                      {inv.paymentReference && (
                        <span className="block text-[10px] text-teal-700 font-mono mt-0.5">
                          Ref: {inv.paymentReference}
                        </span>
                      )}
                    </div>
                    <span className="font-bold text-slate-900 text-sm">
                      {inv.currency} {numberFormatter.format(inv.status === 'Paid' ? (inv.total || 0) : getBalanceDue(inv))}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectInvoice(inv);
                        onClose();
                      }}
                      className="px-2.5 py-1 text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 rounded-md transition-colors"
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDuplicateInvoice(inv);
                        onClose();
                      }}
                      className="px-2.5 py-1 text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-md transition-colors"
                    >
                      Duplicate
                    </button>
                    {inv.status !== 'Paid' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const tone = detectChaserTone(inv.dueDate);
                            const url = buildWhatsAppChaserUrl(inv, tone);
                            window.open(url, '_blank', 'noopener,noreferrer');
                            toast.success(`Opened WhatsApp reminder (${tone.replace('_', ' ')})`);
                          }}
                          className="px-2.5 py-1 text-xs font-semibold bg-amber-50 text-amber-800 hover:bg-amber-100 rounded-md transition-colors"
                        >
                          Chase on WhatsApp
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onMarkPaid(inv);
                            onClose();
                          }}
                          className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-md transition-colors"
                        >
                          Mark Paid
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCopyPortalLink(inv)}
                      className="px-2.5 py-1 text-xs font-semibold bg-teal-50 text-teal-700 hover:bg-teal-100 rounded-md transition-colors"
                    >
                      Portal Link
                    </button>
                    {inv.paymentProofImage && (
                      <button
                        type="button"
                        onClick={() => setProofInvoice(inv)}
                        className="px-2.5 py-1 text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-md transition-colors"
                      >
                        View Proof
                      </button>
                    )}
                    {onIssueCreditNote && (
                      <button
                        type="button"
                        onClick={() => {
                          onIssueCreditNote(inv);
                          onClose();
                        }}
                        className="px-2.5 py-1 text-xs font-semibold bg-slate-100 text-slate-600 hover:bg-slate-200 rounded-md transition-colors"
                        title="Issue an NRS UBL 381 Credit Note referencing this invoice"
                      >
                        Credit Note
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {proofInvoice && proofInvoice.paymentProofImage && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/75 flex items-center justify-center p-4"
          onClick={() => setProofInvoice(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Transfer Proof — #{proofInvoice.invoiceNumber}</h3>
                {proofInvoice.paymentReference && (
                  <p className="text-xs font-mono text-teal-700">Ref: {proofInvoice.paymentReference}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setProofInvoice(null)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900"
              >
                Close
              </button>
            </div>
            <img
              src={proofInvoice.paymentProofImage}
              alt={`Transfer receipt for invoice ${proofInvoice.invoiceNumber}`}
              className="w-full max-h-[60vh] object-contain rounded-xl border border-slate-200 bg-slate-50"
            />
            {proofInvoice.status !== 'Paid' && (
              <button
                type="button"
                onClick={() => {
                  const target = proofInvoice;
                  setProofInvoice(null);
                  onMarkPaid(target);
                  onClose();
                }}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl"
              >
                Approve &amp; Issue Payment Receipt
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
