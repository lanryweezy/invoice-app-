import React, { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { toast } from 'sonner';
import type { Invoice } from '../types';
import { numberFormatter } from '../utils/formatters';
import { trackEvent } from '../utils/analytics';

export interface PortalPaymentProof {
  paymentReference?: string;
  paymentProofImage?: string;
}

interface PortalProps {
  invoice: Invoice;
  onConfirmPayment?: (proof?: PortalPaymentProof) => void;
}

function compressProofImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxWidth = 800;
        const ratio = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * ratio);
        canvas.height = Math.round(img.height * ratio);
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.65));
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

export const ClientPortalView: React.FC<PortalProps> = ({ invoice, onConfirmPayment }) => {
  const [confirmed, setConfirmed] = useState(invoice.paymentConfirmedByClient || false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [showProofForm, setShowProofForm] = useState(false);
  const [paymentReference, setPaymentReference] = useState(invoice.paymentReference || '');
  const [proofPreview, setProofPreview] = useState(invoice.paymentProofImage || '');
  const [compressing, setCompressing] = useState(false);

  React.useEffect(() => {
    trackEvent('invoice_viewed_by_client', { invoiceId: invoice.id || invoice.invoiceNumber });
  }, [invoice.id, invoice.invoiceNumber]);

  const handleProofFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload an image screenshot (PNG or JPG)');
      return;
    }
    setCompressing(true);
    try {
      const compressed = await compressProofImage(file);
      setProofPreview(compressed);
      toast.success('Transfer receipt attached');
    } catch {
      toast.error('Could not process receipt image');
    } finally {
      setCompressing(false);
    }
  };

  const handleConfirm = () => {
    setConfirmed(true);
    setPaymentSuccess(true);
    setShowProofForm(false);
    onConfirmPayment?.({
      paymentReference: paymentReference.trim() || undefined,
      paymentProofImage: proofPreview || undefined,
    });
    toast.success('Payment confirmation recorded');
  };

  const handleCopyAccount = async () => {
    if (!invoice.user.accountNumber) return;
    try {
      await navigator.clipboard.writeText(invoice.user.accountNumber);
      setCopiedAccount(true);
      toast.success('Account number copied');
      setTimeout(() => setCopiedAccount(false), 2500);
    } catch {
      toast.error('Could not copy account number');
    }
  };

  const handleDownloadPdf = async () => {
    const el = document.getElementById('portal-invoice-content');
    if (!el) return;
    setIsGeneratingPdf(true);
    try {
      const { exportElementToPdf } = await import('../utils/pdfGenerator');
      await exportElementToPdf(el, {
        filename: `Invoice-${invoice.invoiceNumber}.pdf`,
        quality: 0.95,
        scale: 2,
      });
      toast.success('Invoice PDF downloaded');
    } catch {
      toast.error('Failed to generate PDF');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const merchantPaymentUrl = invoice.user.paymentLink
    ? invoice.user.paymentLink.startsWith('http')
      ? invoice.user.paymentLink
      : `https://${invoice.user.paymentLink}`
    : '';

  const formattedTotal = `${invoice.currency} ${numberFormatter.format(invoice.total || 0)}`;

  if (paymentSuccess) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <Helmet>
          <title>Invoice #{invoice.invoiceNumber} Paid | {invoice.user.name}</title>
          <meta property="og:title" content={`Invoice #${invoice.invoiceNumber} from ${invoice.user.name}`} />
          <meta property="og:description" content={`Payment confirmed for Invoice #${invoice.invoiceNumber} (${formattedTotal}).`} />
          <meta property="og:image" content="https://www.invoiceapp.ng/og-image.jpg" />
        </Helmet>
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 text-center border border-slate-200">
          <div className="w-16 h-16 bg-teal-100 rounded-full flex items-center justify-center mx-auto mb-5">
            <svg className="w-8 h-8 text-teal-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mb-2">Payment Confirmed</h1>
          <p className="text-sm text-slate-600 mb-6">
            Thank you. {invoice.user.name} has been notified that Invoice #{invoice.invoiceNumber} ({formattedTotal}) was paid.
          </p>

          <div className="bg-slate-50 rounded-xl p-5 mb-6 border border-slate-200">
            <h2 className="text-xs font-bold text-slate-800 mb-1.5 uppercase tracking-wider">Run your own business?</h2>
            <p className="text-xs text-slate-600 mb-4">
              Send VAT-ready PDF invoices and get paid faster on WhatsApp with InvoiceApp.ng.
            </p>
            <a href="/" className="block w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-sm transition-colors">
              Create your free invoice
            </a>
          </div>

          <button
            type="button"
            onClick={() => setPaymentSuccess(false)}
            className="text-xs text-slate-500 hover:text-slate-800 font-semibold px-2 py-1"
          >
            Back to Invoice Details
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Helmet>
        <title>Invoice #{invoice.invoiceNumber} from {invoice.user.name} | InvoiceApp.ng</title>
        <meta property="og:title" content={`Invoice #${invoice.invoiceNumber} — ${formattedTotal}`} />
        <meta property="og:description" content={`View and pay Invoice #${invoice.invoiceNumber} issued by ${invoice.user.name} via InvoiceApp.ng.`} />
        <meta property="og:image" content="https://www.invoiceapp.ng/og-image.jpg" />
        <meta name="twitter:card" content="summary_large_image" />
      </Helmet>

      {/* Header */}
      <div className="bg-slate-900 text-white py-7 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-teal-500 text-white p-2 rounded-xl">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 7h6m0 4h6m-6 4h6M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <p className="text-lg font-bold leading-none">InvoiceApp</p>
              <p className="text-[10px] uppercase tracking-widest text-teal-400 font-bold mt-1">Client Portal</p>
            </div>
          </div>
          <h1 className="text-2xl font-bold">Invoice #{invoice.invoiceNumber}</h1>
          <p className="text-sm text-slate-400 mt-1">Issued by {invoice.user.name}</p>
        </div>
      </div>

      {/* Invoice Content */}
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Status Banner */}
        <div
          className={`p-4 rounded-2xl border ${
            invoice.status === 'Paid' || confirmed
              ? 'bg-teal-50 border-teal-200'
              : invoice.status === 'Overdue'
              ? 'bg-red-50 border-red-200'
              : 'bg-amber-50 border-amber-200'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p
                className={`font-bold text-sm ${
                  invoice.status === 'Paid' || confirmed
                    ? 'text-teal-800'
                    : invoice.status === 'Overdue'
                    ? 'text-red-800'
                    : 'text-amber-800'
                }`}
              >
                {invoice.status === 'Paid' || confirmed
                  ? 'Payment Confirmed'
                  : invoice.status === 'Overdue'
                  ? 'Payment Overdue'
                  : 'Payment Pending'}
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Due:{' '}
                {invoice.dueDate
                  ? new Date(invoice.dueDate).toLocaleDateString('en-NG', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })
                  : 'Upon receipt'}
              </p>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold ${
                invoice.status === 'Paid' || confirmed
                  ? 'bg-teal-200 text-teal-800'
                  : invoice.status === 'Overdue'
                  ? 'bg-red-200 text-red-800'
                  : 'bg-amber-200 text-amber-800'
              }`}
            >
              {confirmed ? 'Paid' : invoice.status}
            </span>
          </div>
        </div>

        {/* Invoice Card */}
        <div id="portal-invoice-content" className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">{invoice.user.name}</h2>
              <p className="text-sm text-slate-500">{invoice.user.address}</p>
              {invoice.user.tin && <p className="text-xs text-slate-500 mt-1">TIN: {invoice.user.tin}</p>}
              {invoice.user.cacNumber && <p className="text-xs text-slate-500">CAC: {invoice.user.cacNumber}</p>}
            </div>
            <div className="sm:text-right">
              <p className="text-xs text-slate-400 uppercase font-bold">{invoice.documentType || 'Invoice'}</p>
              <p className="text-lg font-bold text-slate-900">#{invoice.invoiceNumber}</p>
              <p className="text-xs text-slate-500">Date: {invoice.issueDate}</p>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <p className="text-xs text-slate-400 uppercase font-bold mb-1">Bill To</p>
            <p className="font-bold text-slate-900">{invoice.client.name}</p>
            <p className="text-sm text-slate-500">{invoice.client.email}</p>
            <p className="text-sm text-slate-500">{invoice.client.address}</p>
            {invoice.client.tin && <p className="text-xs text-slate-500 mt-1">TIN: {invoice.client.tin}</p>}
          </div>

          {/* Line Items */}
          <div className="border-t border-slate-100 pt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-slate-400 uppercase font-bold border-b border-slate-100">
                  <th className="text-left pb-2">Description</th>
                  <th className="text-center pb-2">Qty</th>
                  <th className="text-right pb-2">Price</th>
                  <th className="text-right pb-2">Total</th>
                </tr>
              </thead>
              <tbody>
                {invoice.lineItems.map((item) => (
                  <tr key={item.id} className="border-b border-slate-50">
                    <td className="py-3 pr-2 text-slate-900 font-medium">{item.description || 'Untitled item'}</td>
                    <td className="py-3 text-center text-slate-600">{item.quantity}</td>
                    <td className="py-3 text-right text-slate-600">
                      {invoice.currency} {numberFormatter.format(Number(item.price) || 0)}
                    </td>
                    <td className="py-3 text-right font-bold text-slate-900">
                      {invoice.currency} {numberFormatter.format(item.quantity * (Number(item.price) || 0))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="border-t border-slate-100 pt-4">
            <div className="space-y-2 text-sm max-w-xs ml-auto">
              <div className="flex justify-between">
                <span className="text-slate-500">Subtotal</span>
                <span className="font-medium">{invoice.currency} {numberFormatter.format(invoice.subtotal || 0)}</span>
              </div>
              {(invoice.discountAmount || 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Discount</span>
                  <span className="font-medium text-red-600">-{invoice.currency} {numberFormatter.format(invoice.discountAmount || 0)}</span>
                </div>
              )}
              {(invoice.tax || 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500">VAT ({invoice.taxRate}%)</span>
                  <span className="font-medium">{invoice.currency} {numberFormatter.format(invoice.tax || 0)}</span>
                </div>
              )}
              {(invoice.whtAmount || 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500">WHT ({invoice.whtRate}%)</span>
                  <span className="font-medium text-amber-600">-{invoice.currency} {numberFormatter.format(invoice.whtAmount || 0)}</span>
                </div>
              )}
              {(invoice.shipping || 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Shipping</span>
                  <span className="font-medium">{invoice.currency} {numberFormatter.format(invoice.shipping || 0)}</span>
                </div>
              )}
              {(invoice.amountPaid || 0) > 0 && (
                <>
                  <div className="flex justify-between pt-1 border-t border-slate-100">
                    <span className="text-slate-500">Invoice Total</span>
                    <span className="font-medium">{formattedTotal}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700">
                    <span>Deposit / Paid</span>
                    <span className="font-medium">-{invoice.currency} {numberFormatter.format(invoice.amountPaid || 0)}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2 mt-2">
                <span className="font-bold text-slate-900">
                  {(invoice.amountPaid || 0) > 0 ? 'Balance Due' : 'Total Due'}
                </span>
                <span className="font-black text-xl text-teal-600">
                  {invoice.currency} {numberFormatter.format(Math.max(0, (invoice.total || 0) - (invoice.amountPaid || 0)))}
                </span>
              </div>
            </div>
          </div>

          {/* Bank Details with 1-Tap Copy */}
          {invoice.user.bankName && invoice.user.accountNumber && (
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-[11px] text-slate-500 uppercase font-bold mb-1">Bank Transfer Details</p>
                <p className="text-sm font-bold text-slate-900">{invoice.user.bankName}</p>
                <p className="text-base font-mono font-bold text-teal-700 tracking-wider">{invoice.user.accountNumber}</p>
                <p className="text-xs text-slate-600">Account Name: {invoice.user.name}</p>
              </div>
              <button
                type="button"
                onClick={handleCopyAccount}
                className="px-4 py-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold rounded-lg transition-colors shrink-0"
              >
                {copiedAccount ? 'Copied!' : 'Copy Account Number'}
              </button>
            </div>
          )}

          {/* NRS MBS Clearance Metadata */}
          {(invoice.nrsIrn || invoice.nrsCsid) && (
            <div className="bg-teal-50/70 rounded-xl p-4 border border-teal-200 text-xs font-mono space-y-0.5">
              <p className="text-[10px] font-sans font-bold uppercase tracking-wider text-teal-800 mb-1">
                NRS MBS e-Invoice Clearance
              </p>
              {invoice.nrsIrn && <p className="text-slate-800">IRN: {invoice.nrsIrn}</p>}
              {invoice.nrsCsid && <p className="text-slate-700">CSID: {invoice.nrsCsid}</p>}
            </div>
          )}

          {invoice.notes && (
            <div className="border-t border-slate-100 pt-4">
              <p className="text-xs text-slate-400 uppercase font-bold mb-1">Notes</p>
              <p className="text-sm text-slate-600 whitespace-pre-wrap">{invoice.notes}</p>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3">
          {invoice.status !== 'Paid' && !confirmed && merchantPaymentUrl && (
            <a
              href={merchantPaymentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 py-3 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2 shadow-sm text-sm"
            >
              Pay {formattedTotal} Online
            </a>
          )}

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isGeneratingPdf}
            className="flex-1 py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-70 text-sm"
          >
            {isGeneratingPdf ? 'Generating PDF...' : 'Download A4 PDF'}
          </button>

          {invoice.status !== 'Paid' && !confirmed && onConfirmPayment && (
            <button
              type="button"
              onClick={() => setShowProofForm((prev) => !prev)}
              className="flex-1 py-3 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 font-bold rounded-xl transition-colors flex items-center justify-center gap-2 text-sm"
            >
              I Have Paid via Transfer
            </button>
          )}

          {confirmed && (
            <div className="flex-1 py-3 bg-teal-50 text-teal-700 font-bold rounded-xl flex items-center justify-center gap-2 border border-teal-200 text-sm">
              Payment Confirmed
            </div>
          )}
        </div>

        {/* Transfer Proof Upload Panel */}
        {showProofForm && !confirmed && (
          <div className="bg-white rounded-2xl border border-teal-200 p-5 space-y-4 shadow-sm">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Confirm Bank Transfer &amp; Attach Receipt</h3>
              <p className="text-xs text-slate-500">
                Optional: add your NIP session ID / transfer reference or upload your bank/OPay/Kuda screenshot so {invoice.user.name} can verify faster.
              </p>
            </div>
            <div>
              <label htmlFor="portal-transfer-ref" className="block text-xs font-bold text-slate-700 mb-1">
                Transfer Reference / Sender Name (optional)
              </label>
              <input
                id="portal-transfer-ref"
                type="text"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="e.g. GTB/NIP/20261227 or Adewale A."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label htmlFor="portal-proof-file" className="block text-xs font-bold text-slate-700 mb-1">
                Transfer Receipt Screenshot (optional, PNG/JPG)
              </label>
              <input
                id="portal-proof-file"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleProofFileChange}
                className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200"
              />
              {proofPreview && (
                <div className="mt-3 flex items-center gap-3">
                  <img src={proofPreview} alt="Transfer receipt preview" className="w-20 h-20 object-cover rounded-lg border border-slate-200" />
                  <button
                    type="button"
                    onClick={() => setProofPreview('')}
                    className="text-xs font-semibold text-rose-600 hover:underline"
                  >
                    Remove image
                  </button>
                </div>
              )}
            </div>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setShowProofForm(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={compressing}
                onClick={handleConfirm}
                className="px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl transition-colors disabled:opacity-50"
              >
                {compressing ? 'Processing image...' : 'Submit Payment Confirmation'}
              </button>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="mt-8 text-center pb-8 space-y-3">
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center px-5 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-full text-xs font-bold text-slate-800 transition-colors shadow-sm"
          >
            Create your own free Nigerian invoice with InvoiceApp.ng
          </a>
          <p className="text-xs text-slate-400">Powered by InvoiceApp.ng</p>
        </div>
      </div>
    </div>
  );
};
