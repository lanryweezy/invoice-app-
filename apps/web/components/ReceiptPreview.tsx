import React, { useRef, useEffect, useState } from 'react';
import type { Receipt, TemplateId } from '../types';
import { DownloadIcon, MailIcon, WhatsAppIcon, XIcon } from './Icons';
import { numberFormatter } from '../utils/formatters';
import { amountToWords } from '../utils/amountInWords';
import { toast } from 'sonner';

interface ReceiptPreviewProps {
  receipt: Receipt;
  template: TemplateId;
  onClose: () => void;
}

export const ReceiptPreview: React.FC<ReceiptPreviewProps> = ({ receipt, onClose }) => {
  const receiptRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const invoice = receipt.invoice;
  const currency = invoice?.currency || 'NGN';
  const amountWords = amountToWords(receipt.amountPaid || 0, currency);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  const handleDownload = async () => {
    if (!receiptRef.current || busy) return;
    setBusy(true);
    try {
      const { exportElementToPdf } = await import('../utils/pdfGenerator');
      await exportElementToPdf(receiptRef.current, {
        filename: `Receipt_${receipt.id}.pdf`,
        quality: 0.98,
        scale: 2,
      });
      toast.success(`Downloaded Receipt_${receipt.id}.pdf`);
    } catch (error) {
      console.error('Failed to generate PDF', error);
      toast.error('Failed to generate receipt PDF');
    } finally {
      setBusy(false);
    }
  };

  const handleShareWhatsApp = async () => {
    const summaryText = [
      `Payment Receipt #${receipt.id}`,
      `Received from: ${invoice.client.name || 'Client'}`,
      `Invoice: #${receipt.invoiceNumber}`,
      `Amount Paid: ${currency} ${numberFormatter.format(receipt.amountPaid)}`,
      `Date: ${receipt.paymentDate} (${receipt.paymentMethod})`,
      receipt.transactionReference ? `Ref: ${receipt.transactionReference}` : null,
      `Issued by: ${invoice.user.name || 'InvoiceApp.ng'}`,
    ]
      .filter((line): line is string => line !== null)
      .join('\n');

    if (receiptRef.current && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      setBusy(true);
      try {
        const { shareElementAsPdfFile } = await import('../utils/pdfGenerator');
        const res = await shareElementAsPdfFile(receiptRef.current, {
          filename: `Receipt_${receipt.id}.pdf`,
          quality: 0.98,
          scale: 2,
          title: `Receipt ${receipt.id}`,
          text: summaryText,
        });
        if (res === 'shared') {
          toast.success('Receipt PDF shared');
          return;
        }
        if (res === 'cancelled') return;
      } catch {
        // Fall through to wa.me text share
      } finally {
        setBusy(false);
      }
    }

    window.open(`https://wa.me/?text=${encodeURIComponent(summaryText)}`, '_blank', 'noopener,noreferrer');
    toast.success('Opened WhatsApp receipt message');
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-preview-title"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b border-slate-100 flex flex-wrap justify-between items-center gap-2 bg-slate-50">
          <h2 id="receipt-preview-title" className="text-lg font-bold text-slate-900">
            Receipt {receipt.id}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleShareWhatsApp}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg transition-colors text-xs font-bold disabled:opacity-50"
            >
              <WhatsAppIcon className="w-4 h-4" /> WhatsApp
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleDownload}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-teal-600 text-white hover:bg-teal-700 rounded-lg transition-colors text-xs font-bold disabled:opacity-50"
            >
              <DownloadIcon className="w-4 h-4" /> {busy ? 'Working...' : 'Download PDF'}
            </button>
            <button
              type="button"
              onClick={() => {
                window.location.href = `mailto:${encodeURIComponent(invoice.client.email || '')}?subject=${encodeURIComponent(
                  `Receipt ${receipt.id} from ${invoice.user.name}`
                )}&body=${encodeURIComponent(
                  `Please find attached payment receipt ${receipt.id} for Invoice #${invoice.invoiceNumber} (${currency} ${numberFormatter.format(receipt.amountPaid)}).`
                )}`;
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg transition-colors text-xs font-bold"
            >
              <MailIcon className="w-4 h-4" /> Email
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt preview"
              className="p-1.5 text-slate-400 hover:text-slate-600 transition-colors rounded-lg"
            >
              <XIcon className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-4 sm:p-8 bg-slate-100 flex-1">
          <div
            ref={receiptRef}
            className="bg-white p-8 sm:p-10 max-w-2xl mx-auto shadow-sm border border-slate-200 min-h-[800px] relative"
          >
            {/* Status Stamp */}
            <div className="absolute top-10 right-10 opacity-10 transform rotate-12 pointer-events-none">
              <span className="text-6xl font-bold text-teal-600 border-8 border-teal-600 rounded-lg p-4 tracking-widest uppercase">
                PAID
              </span>
            </div>

            {/* Header */}
            <div className="flex justify-between items-start mb-10 border-b-2 border-slate-100 pb-8">
              <div className="flex items-start gap-4">
                {invoice.user.logo && (
                  <img src={invoice.user.logo} alt="Logo" className="h-16 w-auto object-contain" />
                )}
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">{invoice.user.name}</h2>
                  <p className="text-slate-500 text-sm mt-1">{invoice.user.address}</p>
                  <p className="text-slate-500 text-sm">
                    {invoice.user.email}
                    {invoice.user.phoneNumber ? ` - ${invoice.user.phoneNumber}` : ''}
                  </p>
                  {(invoice.user.tin || invoice.user.cacNumber) && (
                    <p className="text-xs font-semibold text-slate-500 mt-1">
                      {invoice.user.tin ? `TIN: ${invoice.user.tin}` : ''}
                      {invoice.user.tin && invoice.user.cacNumber ? ' | ' : ''}
                      {invoice.user.cacNumber ? `CAC: ${invoice.user.cacNumber}` : ''}
                    </p>
                  )}
                </div>
              </div>
              <div className="text-right">
                <h1 className="text-3xl font-bold text-teal-600 tracking-tight uppercase">Receipt</h1>
                <p className="text-slate-600 font-semibold mt-2">{receipt.id}</p>
                <p className="text-slate-500 text-sm mt-1">Date: {receipt.paymentDate}</p>
              </div>
            </div>

            {/* Client Info & Payment Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-10">
              <div>
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Received From</h3>
                <p className="font-bold text-slate-800 text-lg">{invoice.client.name}</p>
                <p className="text-slate-600 text-sm mt-1 whitespace-pre-wrap">{invoice.client.address}</p>
                <p className="text-slate-600 text-sm">{invoice.client.email}</p>
              </div>
              <div className="bg-teal-50 p-5 rounded-xl border border-teal-100">
                <h3 className="text-xs font-bold text-teal-700 uppercase tracking-wider mb-2">Payment Details</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Invoice Ref:</span>
                    <span className="font-medium text-slate-800">{receipt.invoiceNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Method:</span>
                    <span className="font-medium text-slate-800">{receipt.paymentMethod}</span>
                  </div>
                  {receipt.transactionReference && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">Transaction ID:</span>
                      <span className="font-mono text-xs font-medium text-slate-800">{receipt.transactionReference}</span>
                    </div>
                  )}
                  <div className="pt-2 mt-2 border-t border-teal-200/60 flex justify-between items-center">
                    <span className="font-bold text-teal-900">Amount Paid:</span>
                    <span className="text-xl font-bold text-teal-700">
                      {currency} {numberFormatter.format(receipt.amountPaid)}
                    </span>
                  </div>
                  <p className="text-[11px] text-teal-900/80 pt-1 italic">
                    In words: <span className="font-semibold not-italic">{amountWords}</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Invoice Items Summary */}
            <div className="mb-10">
              <h3 className="text-sm font-bold text-slate-800 mb-4 border-b border-slate-200 pb-2">Items Covered</h3>
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-slate-500 border-b border-slate-100">
                    <th className="py-2 font-medium">Description</th>
                    <th className="py-2 font-medium text-right w-20">Qty</th>
                    <th className="py-2 font-medium text-right w-32">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.lineItems.map((item) => (
                    <tr key={item.id} className="border-b border-slate-50 text-slate-700">
                      <td className="py-3">{item.description || 'Item'}</td>
                      <td className="py-3 text-right">{item.quantity}</td>
                      <td className="py-3 text-right">
                        {currency} {numberFormatter.format(item.quantity * Number(item.price || 0))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Footer message */}
            <div className="mt-16 text-center text-slate-500 text-sm">
              <p className="font-medium text-slate-700 mb-1">Thank you for your business.</p>
              <p>This is an official payment receipt generated via InvoiceApp.ng.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
