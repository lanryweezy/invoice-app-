import React, { useState, useEffect } from 'react';
import type { Invoice, NRSInvoiceKind, NRSInvoiceTypeCode } from '../types';
import {
  generateNRSIRN,
  generateNRSUBLPayload,
  validateNRSCompliance,
  buildNRSQrPayload,
} from '../services/eInvoicing';
import { signMbsInvoice } from '../services/nrsApi';
import { dispatchIntegrationEvent } from '../services/integrationsService';
import { auth } from '../services/firebase';
import { toast } from 'sonner';

interface NrsClearanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: Invoice;
  user: any;
  isPro: boolean;
  onUpdateInvoice: (key: keyof Invoice, value: any) => void;
  onUpgrade: () => void;
  onLogin: () => void;
}

export const NrsClearanceModal: React.FC<NrsClearanceModalProps> = ({
  isOpen,
  onClose,
  invoice,
  user,
  isPro,
  onUpdateInvoice,
  onUpgrade,
  onLogin,
}) => {
  const [invoiceKind, setInvoiceKind] = useState<NRSInvoiceKind>(invoice.invoiceKind || (invoice.client.tin ? 'B2B' : 'B2C'));
  const [invoiceTypeCode, setInvoiceTypeCode] = useState<NRSInvoiceTypeCode>(invoice.invoiceTypeCode || '380');
  const [serviceId, setServiceId] = useState('DEMO0001');
  const [businessId, setBusinessId] = useState('00000000-0000-4000-8000-000000000001');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const validation = validateNRSCompliance(invoice);
  const previewIrn = generateNRSIRN(invoice.invoiceNumber, serviceId, invoice.issueDate);

  const handleClearWithNrs = async () => {
    if (!validation.compliant) {
      toast.error(validation.errors[0]?.message || 'Fix NRS validation errors first');
      return;
    }

    setLoading(true);
    try {
      const updatedInvoice: Invoice = {
        ...invoice,
        invoiceKind,
        invoiceTypeCode,
      };
      const ublPayload = generateNRSUBLPayload(updatedInvoice, {
        businessId,
        serviceId,
      });

      onUpdateInvoice('invoiceKind', invoiceKind);
      onUpdateInvoice('invoiceTypeCode', invoiceTypeCode);

      if (auth.currentUser) {
        const idToken = await auth.currentUser.getIdToken();
        const result = await signMbsInvoice(ublPayload as unknown as Record<string, unknown>, idToken);
        const finalIrn = result.irn || ublPayload.irn;
        const finalCsid = result.csid || `CSID-${Date.now()}`;
        const finalQr = result.qrPayload || buildNRSQrPayload(finalIrn);
        const clearedAt = result.clearedAt || new Date().toISOString();

        onUpdateInvoice('nrsIrn', finalIrn);
        onUpdateInvoice('nrsCsid', finalCsid);
        onUpdateInvoice('nrsQrData', finalQr);
        onUpdateInvoice('nrsClearedAt', clearedAt);
        onUpdateInvoice('nrsStatus', 'Verified');
        onUpdateInvoice('nrsValidationMessage', result.message || 'Cleared with NRS MBS');

        dispatchIntegrationEvent(
          'nrs.cleared',
          {
            ...updatedInvoice,
            nrsIrn: finalIrn,
            nrsCsid: finalCsid,
            nrsQrData: finalQr,
            nrsClearedAt: clearedAt,
            nrsStatus: 'Verified',
          },
          idToken
        ).catch(() => {});

        toast.success(
          result.mode === 'sandbox-simulation'
            ? `NRS Sandbox IRN stamped: ${finalIrn}`
            : `Invoice cleared with NRS MBS: ${finalIrn}`
        );
        onClose();
      } else {
        // Unauthenticated local sandbox preview so user can inspect IRN/QR on PDF
        const finalIrn = ublPayload.irn;
        const finalCsid = `CSID-LOCAL-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
        const finalQr = buildNRSQrPayload(finalIrn);
        const clearedAt = new Date().toISOString();

        onUpdateInvoice('nrsIrn', finalIrn);
        onUpdateInvoice('nrsCsid', finalCsid);
        onUpdateInvoice('nrsQrData', finalQr);
        onUpdateInvoice('nrsClearedAt', clearedAt);
        onUpdateInvoice('nrsStatus', 'Verified');
        onUpdateInvoice('nrsValidationMessage', 'Local sandbox preview (sign in for server-side NRS MBS submission)');

        toast.success(`Stamped preview IRN ${finalIrn} onto invoice`);
        onClose();
      }
    } catch (error) {
      console.error('NRS MBS clearance failed:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to clear invoice with NRS');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nrs-clearance-title"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-900 text-white">
          <div>
            <h2 id="nrs-clearance-title" className="text-lg font-bold">
              NRS MBS e-Invoice Clearance
            </h2>
            <p className="text-xs text-slate-300">
              Generate UBL 2.1 payload, stamp IRN/CSID, and render verification QR on PDF
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close NRS modal"
            className="text-slate-400 hover:text-white p-1 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Validation Status */}
          <div
            className={`p-3 rounded-xl border text-xs ${
              validation.compliant
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <p className="font-bold mb-1">
              {validation.compliant
                ? 'Ready for NRS MBS UBL 2.1 Submission'
                : `${validation.errors.length} Compliance Issue(s) Found`}
            </p>
            {!validation.compliant && (
              <ul className="list-disc pl-4 space-y-0.5">
                {validation.errors.map((err, idx) => (
                  <li key={idx}>{err.message}</li>
                ))}
              </ul>
            )}
          </div>

          {/* Transaction Kind & Type */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="nrs-kind" className="block text-xs font-bold text-slate-700 mb-1">
                Transaction Kind
              </label>
              <select
                id="nrs-kind"
                value={invoiceKind}
                onChange={(e) => setInvoiceKind(e.target.value as NRSInvoiceKind)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="B2B">B2B (Real-time Clearance)</option>
                <option value="B2C">B2C (24h Reporting)</option>
                <option value="B2G">B2G (Government)</option>
              </select>
            </div>
            <div>
              <label htmlFor="nrs-type" className="block text-xs font-bold text-slate-700 mb-1">
                UBL Invoice Type
              </label>
              <select
                id="nrs-type"
                value={invoiceTypeCode}
                onChange={(e) => setInvoiceTypeCode(e.target.value as NRSInvoiceTypeCode)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="380">380 - Commercial Invoice</option>
                <option value="381">381 - Credit Note</option>
                <option value="384">384 - Corrected Invoice</option>
                <option value="389">389 - Self-Billed Invoice</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="nrs-service-id" className="block text-xs font-bold text-slate-700 mb-1">
                NRS Service ID
              </label>
              <input
                id="nrs-service-id"
                type="text"
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="nrs-business-id" className="block text-xs font-bold text-slate-700 mb-1">
                MBS Business UUID
              </label>
              <input
                id="nrs-business-id"
                type="text"
                value={businessId}
                onChange={(e) => setBusinessId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono">
            <span className="text-slate-500">Generated IRN: </span>
            <strong className="text-teal-700">{previewIrn}</strong>
          </div>

          {!user && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-3">
              <span>Sign in to transmit via the authenticated server-side /api/nrs proxy.</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLogin();
                }}
                className="px-3 py-1 bg-amber-600 text-white font-bold rounded-md shrink-0"
              >
                Sign In
              </button>
            </div>
          )}

          {user && !isPro && (
            <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-900 flex items-center justify-between gap-3">
              <span>Live NRS MBS clearance is a Pro feature. You can still test sandbox IRN/QR stamping.</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onUpgrade();
                }}
                className="px-3 py-1 bg-teal-600 text-white font-bold rounded-md shrink-0"
              >
                Upgrade
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleClearWithNrs}
            disabled={loading || !validation.compliant}
            className="w-full py-3 bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Clearing with NRS MBS...' : 'Clear & Stamp IRN / QR onto Invoice'}
          </button>
        </div>
      </div>
    </div>
  );
};
