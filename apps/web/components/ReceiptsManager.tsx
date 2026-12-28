import React, { useState, useMemo } from 'react';
import type { Receipt } from '../types';
import { EyeIcon } from './Icons';
import { numberFormatter } from '../utils/formatters';
import { toast } from 'sonner';

interface ReceiptsManagerProps {
  receipts: Receipt[];
  onViewReceipt: (receipt: Receipt) => void;
  onRemoveReceipt: (id: string) => void;
}

export const ReceiptsManager: React.FC<ReceiptsManagerProps & { isPro?: boolean; onUpgrade?: () => void }> = ({
  receipts,
  onViewReceipt,
  onRemoveReceipt,
  isPro,
  onUpgrade,
}) => {
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredReceipts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return receipts;
    return receipts.filter(
      (r) =>
        (r.id || '').toLowerCase().includes(q) ||
        (r.invoiceNumber || '').toLowerCase().includes(q) ||
        (r.invoice?.client?.name || '').toLowerCase().includes(q) ||
        (r.paymentMethod || '').toLowerCase().includes(q)
    );
  }, [receipts, search]);

  const handleShareReceiptWhatsApp = (receipt: Receipt) => {
    const currency = receipt.invoice?.currency || 'NGN';
    const business = receipt.invoice?.user?.name || 'our business';
    const client = receipt.invoice?.client?.name || 'Valued Client';
    const amount = `${currency} ${numberFormatter.format(receipt.amountPaid || 0)}`;
    const lines = [
      `Payment Receipt #${receipt.id}`,
      `Hello ${client},`,
      '',
      `We confirm receipt of ${amount} for Invoice #${receipt.invoiceNumber}.`,
      `Date: ${receipt.paymentDate}`,
      `Method: ${receipt.paymentMethod}`,
      receipt.transactionReference ? `Reference: ${receipt.transactionReference}` : null,
      '',
      `Thank you for your business,`,
      business,
    ].filter((line): line is string => line !== null);

    window.open(`https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener,noreferrer');
    toast.success(`Opened WhatsApp confirmation for ${receipt.id}`);
  };

  return (
    <div className="p-6 sm:p-8 bg-white rounded-xl shadow-sm border border-slate-200 relative overflow-hidden">
      {!isPro && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-4 bg-white/50 backdrop-blur-[2px] rounded-2xl">
          <div className="bg-white p-6 rounded-xl shadow-lg border border-teal-100 text-center max-w-sm mx-auto">
            <p className="text-lg font-bold text-slate-900 mb-2">Official Payment Receipts</p>
            <p className="text-sm text-slate-500 mb-4">
              Automatically generate, archive, and share payment receipts on WhatsApp starting on Starter (NGN 990/mo).
            </p>
            <button
              onClick={onUpgrade}
              type="button"
              className="px-4 py-3 bg-teal-600 text-white rounded-xl text-sm font-bold w-full hover:bg-teal-700 shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2"
            >
              Unlock Starter / Pro
            </button>
          </div>
        </div>
      )}

      <div className={!isPro ? 'pointer-events-none' : ''}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Receipts</h2>
            <p className="text-sm text-slate-500 mt-1">
              Manage and share payment receipts automatically created when an invoice is marked Paid.
            </p>
          </div>
          {receipts.length > 0 && (
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search receipt, invoice, or client..."
              className="w-full sm:w-64 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          )}
        </div>

        {receipts.length === 0 ? (
          <div className="bg-gradient-to-b from-slate-50 to-white border border-dashed border-slate-200 rounded-2xl p-12 text-center flex flex-col items-center shadow-sm">
            <div className="w-16 h-16 bg-teal-50 rounded-full flex items-center justify-center mb-5">
              <svg className="w-8 h-8 text-teal-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h3 className="text-xl font-extrabold text-slate-800 mb-2">No receipts generated yet</h3>
            <p className="text-slate-500 mb-8 max-w-sm text-center leading-relaxed text-sm">
              Receipts provide proof of payment for your clients. Mark any invoice as Paid to generate one automatically.
            </p>
            <button
              onClick={() => {
                window.location.href = '/editor';
              }}
              className="bg-slate-900 text-white px-6 py-3 rounded-xl font-bold shadow-lg shadow-slate-900/20 hover:bg-slate-800 transition-all focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 flex items-center gap-2 text-sm"
            >
              Go to Invoice Editor
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </button>
          </div>
        ) : filteredReceipts.length === 0 ? (
          <div className="text-center py-10 text-sm text-slate-400">No receipts match "{search}".</div>
        ) : (
          <div className="space-y-3">
            {filteredReceipts.map((receipt) => (
              <div
                key={receipt.id}
                className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-5 bg-slate-50 border border-slate-200 rounded-xl hover:border-teal-200 transition-colors gap-4"
              >
                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <h3 className="font-bold text-slate-900">{receipt.id}</h3>
                    <span className="px-2 py-0.5 text-xs font-medium bg-emerald-100 text-emerald-800 rounded-full">
                      Paid
                    </span>
                  </div>
                  <p className="text-sm text-slate-600">
                    Invoice #{receipt.invoiceNumber} - Client: {receipt.invoice?.client?.name || 'Unknown'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {receipt.paymentDate} - {receipt.paymentMethod} -{' '}
                    <strong className="text-slate-900">
                      {receipt.invoice?.currency || 'NGN'} {numberFormatter.format(receipt.amountPaid)}
                    </strong>
                    {receipt.transactionReference ? ` (Ref: ${receipt.transactionReference})` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleShareReceiptWhatsApp(receipt)}
                    className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors text-xs font-bold"
                  >
                    WhatsApp Receipt
                  </button>
                  <button
                    type="button"
                    onClick={() => onViewReceipt(receipt)}
                    className="flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 hover:text-teal-600 transition-colors text-xs font-semibold"
                  >
                    <EyeIcon className="w-4 h-4" /> View PDF
                  </button>
                  {confirmDeleteId === receipt.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onRemoveReceipt(receipt.id);
                          setConfirmDeleteId(null);
                          toast.info(`Deleted receipt ${receipt.id}`);
                        }}
                        className="px-2.5 py-1.5 bg-red-600 text-white text-xs font-bold rounded-lg"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1.5 bg-slate-200 text-slate-700 text-xs font-bold rounded-lg"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(receipt.id)}
                      className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                      title="Delete receipt"
                      aria-label="Delete receipt"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
