
import React, { useState } from 'react';
import { toast } from 'sonner';
import { DownloadIcon, MailIcon, WhatsAppIcon, XIcon, ShareIcon } from './Icons';
import { trackEvent } from '../utils/analytics';
import { createPortalLink } from '../utils/portalLinks';
import type { Invoice } from '../types';

interface ActionButtonsProps {
  onNewInvoice?: () => void;
  onGenerateEmail: () => void;
  onDownloadPdf: () => void;
  onSharePdfWhatsApp?: () => void;
  isMobile?: boolean;
  invoiceNumber?: string;
  totalAmount?: string;
  documentType?: string;
  onConvertToInvoice?: () => void;
  invoice?: Invoice;
  isGeneratingPdf?: boolean;
}

export const ActionButtons: React.FC<ActionButtonsProps> = ({
    onNewInvoice,
    onGenerateEmail,
    onDownloadPdf,
    onSharePdfWhatsApp,
    isMobile = false,
    invoiceNumber = '',
    totalAmount = '',
    documentType,
    onConvertToInvoice,
    invoice,
    isGeneratingPdf = false,
}) => {
    const [linkCopied, setLinkCopied] = useState(false);
    const [isShareOpen, setIsShareOpen] = useState(false);
    const shareText = `Hi, here is the invoice #${invoiceNumber} for ${totalAmount}. Built with InvoiceApp.`;
    const shareUrl = 'https://www.invoiceapp.ng/';
    const isProforma = documentType === 'Pro-forma';
    const isQuote = documentType === 'Quote';
    const canConvert = isProforma || isQuote;

    const handleShareLink = async () => {
        if (!invoice) return;
        const link = createPortalLink(invoice);
        try {
            await navigator.clipboard.writeText(link);
            setLinkCopied(true);
            trackEvent('share_link', { invoice_number: invoiceNumber });
            setTimeout(() => setLinkCopied(false), 2000);
        } catch {
            toast.error('Could not copy link automatically. Try sharing via WhatsApp.');
        }
    };

    const handleWhatsAppShare = () => {
        trackEvent('share_whatsapp', { invoice_number: invoiceNumber });
        const portalUrl = invoice ? createPortalLink(invoice) : shareUrl;
        const lines: string[] = [
            `Hello${invoice?.client?.name ? ` ${invoice.client.name}` : ''},`,
            `Here is your ${documentType || 'Invoice'} #${invoiceNumber}${invoice?.user?.name ? ` from ${invoice.user.name}` : ''}.`,
            `Amount Due: ${totalAmount}`,
        ];
        if (invoice?.dueDate) lines.push(`Due Date: ${invoice.dueDate}`);
        if (invoice?.user?.bankName && invoice?.user?.accountNumber) {
            lines.push(`Bank: ${invoice.user.bankName} - ${invoice.user.accountNumber}`);
        }
        if (invoice?.nrsIrn) lines.push(`NRS IRN: ${invoice.nrsIrn}`);
        lines.push(`View & Pay online: ${portalUrl}`);
        const text = encodeURIComponent(lines.join('\n'));
        window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
    };

    const handleXShare = () => {
        trackEvent('share_x', { invoice_number: invoiceNumber });
        const text = encodeURIComponent(shareText);
        const url = encodeURIComponent(shareUrl);
        window.open(`https://twitter.com/intent/tweet?text=${text}&url=${url}&hashtags=InvoiceApp,Nigeria,Freelance`, '_blank', 'noopener,noreferrer');
    };

    const handleNativeShare = async () => {
        if (navigator.share) {
            try {
                await navigator.share({
                    title: `Invoice #${invoiceNumber} | InvoiceApp`,
                    text: shareText,
                    url: shareUrl,
                });
                trackEvent('share_native_success', { invoice_number: invoiceNumber });
            } catch (error) {
                console.error('Error sharing:', error);
            }
        } else {
            handleXShare();
        }
    };

  if (isMobile) {
      return (
        <div className="flex gap-2">
            {onNewInvoice && (
              <button
                onClick={onNewInvoice}
                className="p-1.5 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
                title="New Invoice"
                aria-label="New Invoice"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
              </button>
            )}
            {canConvert && onConvertToInvoice && (
              <button
                onClick={onConvertToInvoice}
                className="p-1.5 text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                title={`Convert to Invoice`}
                aria-label={`Convert to Invoice`}
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
              </button>
            )}
            <div
              className="relative"
              onMouseEnter={() => setIsShareOpen(true)}
              onMouseLeave={() => setIsShareOpen(false)}
            >
              <button
                  className="p-1.5 text-slate-600 hover:text-blue-500 bg-slate-100 hover:bg-blue-50 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  title="Share options"
                  aria-label="Share options"
                  aria-haspopup="menu"
                  aria-expanded={isShareOpen}
                  onClick={() => setIsShareOpen(!isShareOpen)}
              >
                  <ShareIcon className="w-4 h-4" />
              </button>

              {isShareOpen && (
                <div className="absolute top-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg flex flex-col p-1 gap-1 z-50 min-w-[max-content]" role="menu">
                  {invoice && (
                    <button
                      role="menuitem"
                      onClick={handleShareLink}
                      className="flex items-center gap-2 p-1.5 text-slate-600 hover:text-teal-600 hover:bg-teal-50 rounded-md transition-colors text-xs whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                      title={linkCopied ? 'Link copied!' : 'Copy shareable link'}
                    >
                      {linkCopied ? (
                        <svg className="w-3 h-3 text-teal-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                      ) : (
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>
                      )}
                      Copy Link
                    </button>
                  )}
                  <button
                      role="menuitem"
                      onClick={onGenerateEmail}
                      className="flex items-center gap-2 p-1.5 text-slate-600 hover:text-teal-600 hover:bg-teal-50 rounded-md transition-colors text-xs whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                  >
                      <MailIcon className="w-3 h-3" />
                      Email
                  </button>
                  <button
                      role="menuitem"
                      onClick={() => (onSharePdfWhatsApp ? onSharePdfWhatsApp() : handleWhatsAppShare())}
                      className="flex items-center gap-2 p-1.5 text-slate-600 hover:text-green-600 hover:bg-green-50 rounded-md transition-colors text-xs whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                  >
                      <WhatsAppIcon className="w-3 h-3" />
                      WhatsApp
                  </button>
                  <button
                      role="menuitem"
                      onClick={handleXShare}
                      className="flex items-center gap-2 p-1.5 text-slate-600 hover:text-blue-500 hover:bg-blue-50 rounded-md transition-colors text-xs whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                  >
                      <XIcon className="w-3 h-3" />
                      X / Twitter
                  </button>
                </div>
              )}
            </div>
            <button
                onClick={onDownloadPdf}
                disabled={isGeneratingPdf}
                className="p-1.5 text-white bg-teal-600 hover:bg-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 active:scale-[0.98] disabled:bg-slate-400 disabled:cursor-not-allowed rounded-lg shadow-md shadow-teal-200 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-1"
                title={isGeneratingPdf ? 'Generating PDF...' : 'Download PDF'}
                aria-label="Download PDF"
            >
                {isGeneratingPdf ? (
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path></svg>
                ) : (
                  <DownloadIcon className="w-4 h-4" />
                )}
            </button>
        </div>
      )
  }

  return (
    <div className="flex gap-2 w-full lg:w-auto">
      {onNewInvoice && (
        <button
          onClick={onNewInvoice}
          className="flex-1 lg:flex-none inline-flex items-center justify-center px-3 py-1.5 border border-slate-200 text-xs font-bold rounded-lg text-slate-600 bg-white hover:bg-slate-50 hover:text-slate-900 transition-all shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
          aria-label="New Invoice"
        >
          <svg className="w-3.5 h-3.5 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          New
        </button>
      )}
      {canConvert && onConvertToInvoice && (
        <button
          onClick={onConvertToInvoice}
          className="flex-1 lg:flex-none inline-flex items-center justify-center px-3 py-1.5 border border-amber-300 text-xs font-bold rounded-lg text-amber-700 bg-amber-50 hover:bg-amber-100 hover:border-amber-400 transition-all shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          aria-label="Convert to Invoice"
        >
          <svg className="w-3.5 h-3.5 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
          Convert to Invoice
        </button>
      )}
      <div
        className="relative flex-1 lg:flex-none"
        onMouseEnter={() => setIsShareOpen(true)}
        onMouseLeave={() => setIsShareOpen(false)}
      >
        <button
          onClick={() => setIsShareOpen(!isShareOpen)}
          className="w-full inline-flex items-center justify-center px-3 py-1.5 border border-slate-200 text-xs font-bold rounded-lg text-slate-600 bg-white hover:bg-slate-50 hover:text-blue-600 hover:border-blue-200 transition-all shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          title="Share options"
          aria-label="Share options"
          aria-haspopup="menu"
          aria-expanded={isShareOpen}
        >
          <ShareIcon className="w-3.5 h-3.5 mr-1.5 text-blue-500" />
          Share
        </button>

        {isShareOpen && (
          <div className="absolute top-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg flex flex-col p-1 gap-1 z-50 min-w-[max-content] right-0 lg:left-0 lg:right-auto" role="menu">
            {invoice && (
              <button
                role="menuitem"
                onClick={handleShareLink}
                className="flex items-center gap-2 px-3 py-2 text-slate-600 hover:text-teal-600 hover:bg-teal-50 rounded-md transition-colors text-xs font-medium whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                title={linkCopied ? 'Link copied!' : 'Copy shareable link'}
              >
                {linkCopied ? (
                  <svg className="w-3.5 h-3.5 text-teal-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                ) : (
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>
                )}
                Copy Link
              </button>
            )}
            <button
              role="menuitem"
              onClick={onGenerateEmail}
              className="flex items-center gap-2 px-3 py-2 text-slate-600 hover:text-teal-600 hover:bg-teal-50 rounded-md transition-colors text-xs font-medium whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              <MailIcon className="w-3.5 h-3.5" />
              Email
            </button>
            <button
              role="menuitem"
              onClick={() => (onSharePdfWhatsApp ? onSharePdfWhatsApp() : handleWhatsAppShare())}
              className="flex items-center gap-2 px-3 py-2 text-slate-600 hover:text-green-600 hover:bg-green-50 rounded-md transition-colors text-xs font-medium whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              <WhatsAppIcon className="w-3.5 h-3.5" />
              WhatsApp
            </button>
            <button
              role="menuitem"
              onClick={handleXShare}
              className="flex items-center gap-2 px-3 py-2 text-slate-600 hover:text-blue-500 hover:bg-blue-50 rounded-md transition-colors text-xs font-medium whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              <XIcon className="w-3.5 h-3.5" />
              X / Twitter
            </button>
          </div>
        )}
      </div>
      <button
        onClick={() => (onSharePdfWhatsApp ? onSharePdfWhatsApp() : handleWhatsAppShare())}
        className="flex-1 lg:flex-none inline-flex items-center justify-center px-3 py-1.5 border border-emerald-200 text-xs font-bold rounded-lg text-emerald-700 bg-emerald-50 hover:bg-emerald-100 hover:border-emerald-300 transition-all shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 active:scale-[0.98]"
        title="Send invoice summary and portal link via WhatsApp"
        aria-label="Send via WhatsApp"
      >
        <WhatsAppIcon className="w-3.5 h-3.5 mr-1.5" />
        WhatsApp
      </button>
      <button
        onClick={onDownloadPdf}
        disabled={isGeneratingPdf}
        className="flex-1 lg:flex-none inline-flex items-center justify-center px-3 py-1.5 border border-transparent text-xs font-bold rounded-lg shadow-md shadow-teal-200 text-white bg-teal-600 hover:bg-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 active:scale-[0.98] disabled:bg-slate-400 disabled:cursor-not-allowed hover:shadow-lg transition-all"
        aria-label="Download PDF"
      >
        {isGeneratingPdf ? (
          <svg className="w-3.5 h-3.5 mr-1.5 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path></svg>
        ) : (
          <DownloadIcon className="w-3.5 h-3.5 mr-1.5" />
        )}
        {isGeneratingPdf ? 'Generating...' : 'PDF'}
      </button>
    </div>
  );
};
