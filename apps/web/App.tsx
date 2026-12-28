import { getDecodedPathname } from "./utils/routing";
import { toast } from 'sonner';

import { useLocation, useNavigate, useParams, Routes, Route, Navigate, useSearchParams, Link, NavLink } from 'react-router-dom';
import React, { useState, useCallback, useMemo, useEffect, Suspense, useRef } from 'react';

import { InvoiceForm } from './components/InvoiceForm';
import { ActionButtons } from './components/ActionButtons';
import { EmailModal } from './components/EmailModal';
import { useInvoice } from './hooks/useInvoice';
import { getTodayISODate } from './utils/date';
import { generateEmailTemplate, type EmailTemplateType } from './utils/emailGenerator';
import { generateSequentialInvoiceNumber } from './utils/invoiceSequence';
import type { Invoice, TemplateId, Client } from './types';
import { TemplateSelector } from './components/TemplateSelector';
import { EditIcon, EyeIcon } from './components/Icons';

import { trackEvent, collectSessionDetails } from './utils/analytics';
import { Helmet } from 'react-helmet-async';
import { useSubscription } from './hooks/useSubscription';
import { useExpenses } from './hooks/useExpenses';
import { AuthModal } from './components/AuthModal';
import { GoogleOneTap } from './components/GoogleOneTap';
import { useReceipts } from './hooks/useReceipts';
import { useCatalog } from './hooks/useCatalog';
import { dispatchIntegrationEvent } from './services/integrationsService';
import { auth } from './services/firebase';
import { CommandPaletteProvider } from './components/CommandPaletteProvider';
import { getProFeatureContent } from './services/proFeatureRegistry';

// Lazy-loaded routes and modals to minimize initial JS bundle
const InvoicePreview = React.lazy(() => import('./components/InvoicePreview').then(m => ({ default: m.InvoicePreview })));
const AccountingDashboard = React.lazy(() => import('./components/AccountingDashboard').then(m => ({ default: m.AccountingDashboard })));
const RecurringManager = React.lazy(() => import('./components/RecurringManager').then(m => ({ default: m.RecurringManager })));
const ReceiptsManager = React.lazy(() => import('./components/ReceiptsManager').then(m => ({ default: m.ReceiptsManager })));
const ReceiptPreview = React.lazy(() => import('./components/ReceiptPreview').then(m => ({ default: m.ReceiptPreview })));
const IntegrationsView = React.lazy(() => import('./components/IntegrationsView').then(m => ({ default: m.IntegrationsView })));
const CLIAccessView = React.lazy(() => import('./components/CLIAccessView').then(m => ({ default: m.CLIAccessView })));
const PublicProfile = React.lazy(() => import('./components/PublicProfile').then(m => ({ default: m.PublicProfile })));
const TemplatePage = React.lazy(() => import('./components/TemplatePage').then(m => ({ default: m.TemplatePage })));
const PrivacyPage = React.lazy(() => import('./components/PrivacyPage').then(m => ({ default: m.PrivacyPage })));
const TermsPage = React.lazy(() => import('./components/TermsPage').then(m => ({ default: m.TermsPage })));
const SupportPage = React.lazy(() => import('./components/SupportPage').then(m => ({ default: m.SupportPage })));
const SettingsModal = React.lazy(() => import('./components/SettingsModal').then(m => ({ default: m.SettingsModal })));
const PricingModal = React.lazy(() => import('./components/PricingModal').then(m => ({ default: m.PricingModal })));
const PaymentModal = React.lazy(() => import('./components/PaymentModal').then(m => ({ default: m.PaymentModal })));
const PrivacyModal = React.lazy(() => import('./components/PrivacyModal').then(m => ({ default: m.PrivacyModal })));
const TermsModal = React.lazy(() => import('./components/TermsModal').then(m => ({ default: m.TermsModal })));
const SmtpSettingsModal = React.lazy(() => import('./components/SmtpSettingsModal').then(m => ({ default: m.SmtpSettingsModal })));
const ClientPortalView = React.lazy(() => import('./components/ClientPortalView').then(m => ({ default: m.ClientPortalView })));
const InvoiceHistoryDrawer = React.lazy(() => import('./components/InvoiceHistoryDrawer').then(m => ({ default: m.InvoiceHistoryDrawer })));
const NrsClearanceModal = React.lazy(() => import('./components/NrsClearanceModal').then(m => ({ default: m.NrsClearanceModal })));
const ClientsManager = React.lazy(() => import('./components/ClientsManager').then(m => ({ default: m.ClientsManager })));

import { getPortalLink, fetchPortalLink, confirmPortalPayment } from './utils/portalLinks';
import { buildPaymentChaserMessage, buildWhatsAppChaserUrl } from './utils/paymentChaser';
import { getSEOTemplate } from './data/seoTemplates';
import { getLastAuthHint } from './utils/authMemory';

import { numberFormatter } from './utils/formatters';

const PublicProfileRoute: React.FC = () => {
  const { username = '' } = useParams<{ username: string }>();
  return <PublicProfile username={username} />;
};

const TemplatePageRoute: React.FC<{ onGoHome: () => void }> = ({ onGoHome }) => {
  const { slug = '' } = useParams<{ slug: string }>();
  return <TemplatePage slug={slug} onGoHome={onGoHome} />;
};

const ClientPortalRoute: React.FC<{
  savedInvoices: Invoice[];
  currentInvoice: Invoice;
  onConfirmPayment: (inv: Invoice, token: string, proof?: { paymentReference?: string; paymentProofImage?: string }) => void;
}> = ({ savedInvoices, currentInvoice, onConfirmPayment }) => {
  const { token = '' } = useParams<{ token: string }>();
  const [loadingPortal, setLoadingPortal] = useState(true);
  const [resolvedInvoice, setResolvedInvoice] = useState<Invoice | undefined>(() => {
    const stored = getPortalLink(token);
    return (
      stored?.invoice ||
      savedInvoices.find((i) => i.portalToken === token || (stored?.invoiceNumber && i.invoiceNumber === stored.invoiceNumber)) ||
      (currentInvoice.portalToken === token ? currentInvoice : undefined)
    );
  });

  useEffect(() => {
    let active = true;
    if (resolvedInvoice) {
      setLoadingPortal(false);
      return;
    }
    fetchPortalLink(token)
      .then((record) => {
        if (!active) return;
        if (record?.invoice) {
          setResolvedInvoice({
            ...record.invoice,
            paymentConfirmedByClient: record.paymentConfirmedByClient || record.invoice.paymentConfirmedByClient,
          });
        }
      })
      .finally(() => {
        if (active) setLoadingPortal(false);
      });
    return () => {
      active = false;
    };
  }, [token, resolvedInvoice]);

  if (loadingPortal) {
    return (
      <div className="min-h-full flex items-center justify-center bg-slate-50 p-6 text-sm text-slate-500">
        Loading invoice...
      </div>
    );
  }

  if (!resolvedInvoice) {
    return (
      <div className="min-h-full flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-sm">
          <h2 className="text-xl font-bold text-slate-900 mb-2">Invoice Link Not Found</h2>
          <p className="text-sm text-slate-500 mb-6">
            This client portal link may have expired or was not synced to the cloud. Ask the sender to sign in and re-share the link.
          </p>
          <a href="/editor" className="inline-block px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold rounded-lg">
            Create an Invoice
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto">
      <ClientPortalView
        invoice={resolvedInvoice}
        onConfirmPayment={(proof) => onConfirmPayment(resolvedInvoice, token, proof)}
      />
    </div>
  );
};

const App: React.FC = () => {
  const navigate = useNavigate();
  const {
    invoice,
    setInvoice,
    updateInvoice,
    addLineItem,
    removeLineItem,
    updateLineItem,
    calculateTotals,
    savedInvoices,
    saveInvoice,
    savedClients,
    saveClient,
    removeClient,
    businessProfiles,
    saveBusinessProfile,
    recurringInvoices,
    saveRecurringInvoice,
    removeRecurringInvoice,
    toggleRecurringActive,
    resetInvoice
  } = useInvoice();
  const { expenses, addExpense, removeExpense } = useExpenses();
  const { receipts, addReceipt, removeReceipt } = useReceipts();
  const { catalog, saveCatalogItem, removeCatalogItem } = useCatalog();

  const fireIntegrationEvent = useCallback(
    async (eventName: 'invoice.created' | 'invoice.sent' | 'invoice.paid' | 'nrs.cleared', inv: Invoice) => {
      if (!auth.currentUser) return;
      try {
        const idToken = await auth.currentUser.getIdToken();
        await dispatchIntegrationEvent(eventName, inv, idToken);
      } catch {
        // Non-blocking background webhook dispatch
      }
    },
    []
  );
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const [previewScale, setPreviewScale] = useState(1);

  const [generatedEmail, setGeneratedEmail] = useState('');
  const [emailTemplate, setEmailTemplate] = useState<EmailTemplateType>('formal');
  const [smtpSettings, setSmtpSettings] = useState<{ host: string; port: string; user: string; pass: string; fromEmail: string; fromName: string } | null>(null);
  const [isSmtpModalOpen, setIsSmtpModalOpen] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [viewingReceipt, setViewingReceipt] = useState<any>(null);

  // Subscription hooks
  const { user, plan, isStarter, isPro, loading, loginWithGoogle, loginWithEmail, signUpWithEmail, logout, upgradeToPro } = useSubscription();
  const [isPricingModalOpen, setIsPricingModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState(false);
  const [isTermsModalOpen, setIsTermsModalOpen] = useState(false);
  const [pricingModalContent, setPricingModalContent] = useState({ title: 'Upgrade to Pro', message: 'Unlock advanced features to supercharge your business.' });

  // NRS Compliance, History & Mobile Nav State
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isNrsModalOpen, setIsNrsModalOpen] = useState(false);
  const [isMobileMoreOpen, setIsMobileMoreOpen] = useState(false);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    if (type === 'error') {
      toast.error(message);
    } else {
      toast.success(message);
    }
  }, []);

  // Offline Sync State
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);

  // Check for auth, template, or calculator query params on load
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    let handled = false;

    if (urlParams.get('auth') === '1') {
      setIsAuthModalOpen(true);
      handled = true;
    }

    const templateSlug = urlParams.get('template');
    if (templateSlug) {
      const seoTpl = getSEOTemplate(templateSlug);
      if (seoTpl) {
        const inferredDocType = templateSlug.includes('proforma')
          ? 'Pro-forma'
          : templateSlug.includes('receipt')
          ? 'Receipt'
          : 'Tax Invoice';
        setInvoice((prev) => ({
          ...prev,
          currency: 'NGN',
          taxRate: 7.5,
          documentType: inferredDocType,
          status: inferredDocType === 'Receipt' ? 'Paid' : 'Draft',
          lineItems: seoTpl.defaultLineItems.map((item, idx) => ({
            id: `tpl-${Date.now()}-${idx}`,
            description: item.description,
            quantity: item.quantity,
            price: item.price,
            taxCategory: 'Standard',
          })),
        }));
        showToast(`Loaded ${seoTpl.industry} template`);
        handled = true;
      }
    }

    const subtotalParam = urlParams.get('subtotal');
    const whtParam = urlParams.get('wht');
    const currencyParam = (urlParams.get('currency') || 'NGN').toUpperCase();
    const validCurrency = (['NGN', 'USD', 'GBP', 'EUR'].includes(currencyParam) ? currencyParam : 'NGN') as Invoice['currency'];
    const descParam = urlParams.get('description')?.trim() || 'Professional Services / Contract Deliverable';
    const docTypeParam = urlParams.get('docType');
    const validDocType =
      docTypeParam === 'Receipt' || docTypeParam === 'Pro-forma' || docTypeParam === 'Quote' || docTypeParam === 'Tax Invoice'
        ? docTypeParam
        : undefined;

    if (subtotalParam && !Number.isNaN(Number(subtotalParam)) && Number(subtotalParam) > 0) {
      const amount = Number(subtotalParam);
      const wht = whtParam && !Number.isNaN(Number(whtParam)) ? Number(whtParam) : 0;
      setInvoice((prev) => ({
        ...prev,
        currency: validCurrency,
        taxRate: validDocType === 'Receipt' ? 0 : 7.5,
        whtRate: wht,
        ...(validDocType ? { documentType: validDocType, status: validDocType === 'Receipt' ? 'Paid' : 'Draft' } : {}),
        lineItems: [
          {
            id: `calc-${Date.now()}`,
            description: descParam,
            quantity: 1,
            price: amount,
            taxCategory: 'Standard',
          },
        ],
      }));
      showToast(validDocType === 'Receipt' ? 'Pre-filled receipt from tool' : 'Pre-filled invoice from calculator');
      handled = true;
    }

    if (handled) {
      const newUrl = getDecodedPathname();
      window.history.replaceState({}, '', newUrl);
    }
  }, []);

  // Load SMTP settings from Firestore
  useEffect(() => {
    if (!user) { setSmtpSettings(null); return; }
    const loadSmtp = async () => {
      try {
        const { doc, getDoc } = await import('firebase/firestore');
        const { db } = await import('./services/firebase');
        const snap = await getDoc(doc(db, 'users', user.uid));
        if (snap.exists() && snap.data().smtpSettings) {
          setSmtpSettings(snap.data().smtpSettings);
        }
      } catch (error) {
        console.warn('[App] Failed to load SMTP settings:', error);
        try {
          trackEvent('smtp_settings_load_failed', { user_id: user.uid, error: String(error) });
        } catch (analyticsError) {
          console.error('[App] Failed to track SMTP load failure:', analyticsError);
        }
      }
    };
    loadSmtp();
  }, [user]);

  // Listen for SMTP settings open event from SettingsModal
  useEffect(() => {
    const handler = () => setIsSmtpModalOpen(true);
    window.addEventListener('open-smtp-settings', handler);
    return () => window.removeEventListener('open-smtp-settings', handler);
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      showToast('Back online! Syncing data...', 'success');
    };

    const handleOffline = () => {
      setIsOffline(true);
      showToast('You are offline. Changes will be saved locally.', 'error');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);
  const handleConvertToInvoice = useCallback(() => {
    if (!invoice || (invoice.documentType !== 'Pro-forma' && invoice.documentType !== 'Quote')) return;
    const newInvoiceNumber = generateSequentialInvoiceNumber();
    setInvoice(prev => ({
      ...prev,
      documentType: 'Tax Invoice' as const,
      status: 'Draft' as const,
      invoiceNumber: newInvoiceNumber,
      convertedFromProforma: true,
      proformaId: prev.invoiceNumber,
    }));
    showToast(`Converted to Invoice #${newInvoiceNumber}`, 'success');
  }, [invoice, setInvoice, showToast]);

  // Main view state
  const [gatedFeature, setGatedFeature] = useState<'Branches' | 'Accounting' | 'Recurring' | 'Receipts' | 'Integrations' | null>(null);
  


  // 'edit' vs 'preview' for mobile tabs
  const [activeMobileTab, setActiveMobileTab] = useState<'edit' | 'preview'>('edit');

  useEffect(() => {
    const updateScale = () => {
      if (!previewContainerRef.current) return;
      const containerWidth = previewContainerRef.current.offsetWidth;
      // A4 width is ~794px at 96dpi
      const a4Width = 794;

      const availableWidth = containerWidth - 32;
      const newScale = Math.min(availableWidth / a4Width, 1);
      setPreviewScale(newScale);
    };

    let timeoutId: ReturnType<typeof setTimeout>;

    const handleResize = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(updateScale, 50); // Debounce resize event to prevent rapid re-renders
    };

    timeoutId = setTimeout(updateScale, 10);
    window.addEventListener("resize", handleResize);

    return () => {
        clearTimeout(timeoutId);
        window.removeEventListener("resize", handleResize);
    };
  }, [activeMobileTab]);

  const [template, setTemplate] = useState<TemplateId>(() => {
    return (localStorage.getItem('invoiceTemplate') as TemplateId) || 'classic';
  });

  useEffect(() => {
    localStorage.setItem('invoiceTemplate', template);
  }, [template]);

  // Comprehensive Analytics - Session Start
  useEffect(() => {
    // We wrap this in a timeout to ensure GA script has likely loaded
    const timer = setTimeout(() => {
        const sessionDetails = collectSessionDetails();
        trackEvent('app_session_detailed_start', sessionDetails);
    }, 2000);

    return () => clearTimeout(timer);
  }, []);

  const totals = useMemo(() => calculateTotals(), [invoice.lineItems, invoice.taxRate, invoice.discountRate, invoice.shippingAmount, invoice.whtRate, invoice.discountType, calculateTotals]);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
        // Ctrl/Cmd + P: Preview/Download PDF
        if ((e.ctrlKey || e.metaKey) && e.key === 'p') {
            e.preventDefault();
            handleDownloadPdf();
        }
        // Ctrl/Cmd + E: Generate Email
        if ((e.ctrlKey || e.metaKey) && e.key === 'e') {
            e.preventDefault();
            handleGenerateEmail();
        }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [invoice, totals, activeMobileTab]);

  const handleGenerateEmail = useCallback((templateType?: EmailTemplateType) => {
    const type = templateType || emailTemplate;
    const fullInvoice: Invoice = { ...invoice, subtotal: totals.subtotal, tax: totals.tax, total: totals.total, discountAmount: totals.discountAmount, shipping: totals.shipping };
    const emailContent = generateEmailTemplate(fullInvoice, type);
    setGeneratedEmail(emailContent);
    setEmailTemplate(type);
    setIsEmailModalOpen(true);
    saveInvoice(fullInvoice);
    fireIntegrationEvent('invoice.created', fullInvoice);
    trackEvent('generate_email', { invoice_id: invoice.invoiceNumber, template: type });

    // Usage-based upgrade nudge: after 5 invoices on free plan
    if (!isPro && savedInvoices.length >= 4) {
      setTimeout(() => {
        setPricingModalContent({
          title: "You're on a roll!",
          message: `You've created ${savedInvoices.length + 1} invoices. Upgrade to Pro for unlimited clients, cloud sync, and NRS compliance tools.`
        });
        setIsPricingModalOpen(true);
      }, 1500);
    }
  }, [invoice, totals, saveInvoice, emailTemplate, isPro, savedInvoices.length]);

  const handleSaveClient = useCallback((client: Client) => {
      // Free tier restriction: max 2 clients (unlocked on Starter NGN 990/mo and Pro)
      if (!isStarter && savedClients.length >= 2 && !savedClients.some(c => c.name.toLowerCase() === client.name.trim().toLowerCase())) {
          setPricingModalContent({
              title: "Client Limit Reached",
              message: "Free accounts can save up to 2 clients. Upgrade to Starter (NGN 990/mo) for unlimited clients, cloud save, and receipts."
          });
          setIsPricingModalOpen(true);
          return;
      }

      if (saveClient(client)) {
          showToast('Client saved to list');
          trackEvent('save_client');
      } else {
          showToast('Client name is required', 'error');
      }
  }, [isStarter, savedClients, saveClient]);

  // Memoize updateInvoice handler to prevent InvoiceForm from re-rendering on every App state change
  const handleUpdateInvoice = useCallback((key: keyof Invoice, value: any) => {
      if (key === 'status' && value === 'Paid' && invoice.status !== 'Paid') {
          setIsPaymentModalOpen(true);
      }
      updateInvoice(key, value);
  }, [invoice.status, updateInvoice]);

  // Memoize saveBusinessProfile handler to prevent InvoiceForm from re-rendering on every App state change
  const handleSaveBusinessProfile = useCallback((profile: any) => {
      saveBusinessProfile(profile);
      showToast('Business profile saved!');
  }, [saveBusinessProfile, showToast]);

  const handleProFeatureClick = useCallback((featureName: 'Branches' | 'Accounting' | 'Recurring' | 'Receipts' | 'Integrations') => {
      if (!isPro) {
          setGatedFeature(featureName);
          const content = getProFeatureContent(featureName);
          setPricingModalContent({ title: content.headline, message: content.subhead });
          setIsPricingModalOpen(true);
      } else {
          navigate(`/${featureName.toLowerCase()}`);
      }
  }, [isPro, navigate]);

  const handleProFeatureRecurring = useCallback(() => {
      handleProFeatureClick('Recurring');
  }, [handleProFeatureClick]);

  const handleSaveRecurringWrapper = useCallback((inv: Invoice) => {
      if (!isPro) {
          setPricingModalContent({ title: 'Recurring Invoices', message: 'Upgrade to Pro to save and auto-generate recurring invoices.' });
          setIsPricingModalOpen(true);
          return;
      }
      if (saveRecurringInvoice) {
          saveRecurringInvoice(inv);
          showToast('Saved as recurring template!', 'success');
      }
  }, [saveRecurringInvoice, isPro]);

  const handleDownloadPdf = async () => {
    if (isGeneratingPdf) return;
    setIsGeneratingPdf(true);

    // Determine the source element
    let sourceElement = document.getElementById('invoice-preview-container');

    if (!sourceElement && activeMobileTab === 'edit' && window.innerWidth < 768) {
         showToast('Switching to preview to generate PDF...', 'success');
         setActiveMobileTab('preview');
         // Wait for React to render the DOM changes and layout to complete
         await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
         sourceElement = document.getElementById('invoice-preview-container');
    }

    if (!sourceElement) {
        showToast('Preview not available. Please switch to Preview tab.', 'error');
        setIsGeneratingPdf(false);
        return;
    }

    try {
      showToast('Generating PDF...', 'success');
      trackEvent('download_pdf_start', { invoice_id: invoice.invoiceNumber });

      const { exportElementToPdf } = await import('./utils/pdfGenerator');
      await exportElementToPdf(sourceElement, {
        filename: `Invoice-${invoice.invoiceNumber || 'draft'}.pdf`,
        quality: 0.95,
        scale: 2,
        windowWidth: 794,
      });

      const fullPdfInvoice: Invoice = { ...invoice, ...totals };
      saveInvoice(fullPdfInvoice);
      fireIntegrationEvent('invoice.created', fullPdfInvoice);
      showToast('PDF Downloaded!');
      trackEvent('download_pdf_success', { invoice_id: invoice.invoiceNumber });

      if (!user) {
          setTimeout(() => {
              setPricingModalContent({
                  title: "Don't Lose Your Invoices!",
                  message: "Sign up for a free account to save your clients and sync your invoices across all your devices."
              });
              setIsPricingModalOpen(true);
          }, 1000);
      }
    } catch (e) {
      console.error(e);
      showToast('Failed to generate PDF', 'error');
      trackEvent('download_pdf_error', { error: String(e) });
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleSharePdfWhatsApp = async () => {
    const fullInvoice: Invoice = { ...invoice, ...totals };
    saveInvoice(fullInvoice);
    fireIntegrationEvent('invoice.sent', fullInvoice);

    let sourceElement = document.getElementById('invoice-preview-container');
    if (!sourceElement && activeMobileTab === 'edit' && window.innerWidth < 768) {
      setActiveMobileTab('preview');
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      sourceElement = document.getElementById('invoice-preview-container');
    }

    if (sourceElement && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      setIsGeneratingPdf(true);
      try {
        const { shareElementAsPdfFile } = await import('./utils/pdfGenerator');
        const result = await shareElementAsPdfFile(sourceElement, {
          filename: `Invoice-${invoice.invoiceNumber || 'draft'}.pdf`,
          quality: 0.95,
          scale: 2,
          windowWidth: 794,
          title: `Invoice #${invoice.invoiceNumber} from ${invoice.user.name || 'InvoiceApp'}`,
          text: buildPaymentChaserMessage(fullInvoice, 'gentle'),
        });
        if (result === 'shared') {
          showToast('Invoice PDF shared');
          trackEvent('share_whatsapp_pdf_file', { invoice_id: invoice.invoiceNumber });
          return;
        }
        if (result === 'cancelled') return;
      } catch (e) {
        console.warn('[App] Direct PDF share failed, falling back to wa.me:', e);
      } finally {
        setIsGeneratingPdf(false);
      }
    }

    window.open(buildWhatsAppChaserUrl(fullInvoice, 'gentle'), '_blank', 'noopener,noreferrer');
    trackEvent('share_whatsapp', { invoice_number: invoice.invoiceNumber });
  };

  const editorView = (
    <div className="flex flex-col h-full w-full">
      {/* Editor Specific Command Bar */}
      <div className="flex-none z-40 bg-white/90 backdrop-blur-md border-b border-slate-200 shadow-sm transition-all px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border bg-slate-100 text-slate-800 border-slate-200">{invoice.status}</span>
              <span className="text-sm text-slate-400 font-mono">#{invoice.invoiceNumber}</span>
              <button
                type="button"
                onClick={() => setIsHistoryOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                History ({savedInvoices.length})
              </button>
              <button
                type="button"
                onClick={() => setIsNrsModalOpen(true)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-lg border transition-colors ${
                  invoice.nrsIrn
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                    : 'bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-100'
                }`}
              >
                {invoice.nrsIrn ? 'NRS Cleared' : 'NRS e-Invoice'}
              </button>
          </div>
          <div className="hidden lg:flex flex-1 justify-center">
              <TemplateSelector selectedTemplate={template} onSelectTemplate={setTemplate} />
          </div>
          <div className="flex items-center gap-2">
              <ActionButtons
                  onGenerateEmail={handleGenerateEmail}
                  onDownloadPdf={handleDownloadPdf}
                  onSharePdfWhatsApp={handleSharePdfWhatsApp}
                  isMobile={false}
                  invoiceNumber={invoice.invoiceNumber}
                  totalAmount={`${invoice.currency} ${numberFormatter.format(totals.total)}`}
                  documentType={invoice.documentType}
                  onConvertToInvoice={handleConvertToInvoice}
                  invoice={invoice}
                  isGeneratingPdf={isGeneratingPdf}
                  onNewInvoice={resetInvoice}
              />
          </div>
      </div>

      {/* Mobile Edit / Preview Tabs */}
      <div className="flex md:hidden border-b border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => setActiveMobileTab('edit')}
          className={`flex-1 py-2.5 text-sm font-semibold flex items-center justify-center gap-2 border-b-2 transition-colors ${activeMobileTab === 'edit' ? 'border-teal-600 text-teal-700 bg-teal-50/40' : 'border-transparent text-slate-500'}`}
        >
          <EditIcon className="w-4 h-4" /> Edit
        </button>
        <button
          type="button"
          onClick={() => setActiveMobileTab('preview')}
          className={`flex-1 py-2.5 text-sm font-semibold flex items-center justify-center gap-2 border-b-2 transition-colors ${activeMobileTab === 'preview' ? 'border-teal-600 text-teal-700 bg-teal-50/40' : 'border-transparent text-slate-500'}`}
        >
          <EyeIcon className="w-4 h-4" /> Preview
        </button>
      </div>

      {/* Editor Split View */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        <div className={`w-full md:w-[45%] lg:w-[40%] bg-white md:border-r border-slate-200 h-full overflow-y-auto custom-scrollbar flex-col ${activeMobileTab === 'edit' ? 'flex' : 'hidden md:flex'}`}>
          <div className="p-4 sm:p-6 lg:p-8 flex-1">
            <div className="max-w-xl mx-auto pb-8">
              <InvoiceForm
                invoice={invoice}
                updateInvoice={handleUpdateInvoice}
                addLineItem={addLineItem}
                removeLineItem={removeLineItem}
                updateLineItem={updateLineItem}
                savedClients={savedClients}
                onSaveClient={handleSaveClient}
                businessProfiles={businessProfiles}
                onSaveBusinessProfile={handleSaveBusinessProfile}
                onSaveRecurring={handleSaveRecurringWrapper}
                onSaveInvoice={saveInvoice}
                isPro={isPro}
                onProFeatureClick={handleProFeatureRecurring}
                catalog={catalog}
                onSaveCatalogItem={saveCatalogItem}
                onRemoveCatalogItem={removeCatalogItem}
              />
            </div>
          </div>
        </div>

        {/* Preview Panel */}
        <div className={`w-full md:w-[55%] lg:w-[60%] bg-slate-100 h-full overflow-y-auto relative custom-scrollbar ${activeMobileTab === 'preview' ? 'block' : 'hidden md:block'}`}>
          <div className="absolute inset-0 p-4 sm:p-8 flex flex-col items-center min-h-max" ref={previewContainerRef}>
              <div style={{ transform: `scale(${previewScale})`, transformOrigin: 'top center', transition: 'transform 0.15s ease-out', paddingBottom: '4rem', width: '210mm' }}>
                <div id="invoice-preview-container" className="bg-white text-slate-900 shadow-2xl shadow-slate-400/30 rounded-sm min-h-[297mm] w-[210mm] border border-slate-200/60">
                  <div className="p-8 md:p-12 h-full flex flex-col relative">
                    <Suspense fallback={<div className="w-full min-h-[260mm] bg-white animate-pulse flex items-center justify-center text-slate-400">Loading preview...</div>}>
                      <InvoicePreview invoice={invoice} totals={totals} template={template} isPro={isStarter} />
                    </Suspense>
                  </div>
                </div>
              </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div className="h-screen flex flex-col bg-slate-50 text-slate-800 font-sans overflow-hidden selection:bg-teal-100 selection:text-teal-900">
        <CommandPaletteProvider
          onNavigate={(view) => {
            if (view === 'blog') window.location.href = '/blog';
            else navigate(`/${view}`);
          }}
          onAction={(action) => {
            if (action === 'settings') navigate('/settings');
            if (action === 'history') setIsHistoryOpen(true);
            if (action === 'nrs') setIsNrsModalOpen(true);
            if (action === 'upgrade') {
              setPricingModalContent({ title: 'Upgrade to Starter or Pro', message: 'Unlock cloud sync, unlimited clients, receipts, accounting, and NRS MBS tools.' });
              setIsPricingModalOpen(true);
            }
          }}
        />
        <Helmet>
          <title>{invoice.invoiceNumber ? `Invoice #${invoice.invoiceNumber} | InvoiceApp.ng` : 'Free Invoice App in Nigeria | InvoiceApp.ng'}</title>
          <meta name="description" content={invoice.user.name ? `Invoice generated by ${invoice.user.name} for ${invoice.client.name || 'a client'} using InvoiceApp.ng.` : "Create professional A4 PDF invoices in seconds. The #1 free invoice app in Nigeria for freelancers, contractors, and SMEs."} />
          <link rel="canonical" href={`https://www.invoiceapp.ng${location.pathname === '/' ? '/editor' : location.pathname}`} />
        </Helmet>

        {/* Main Header */}
        <header className="flex-none bg-slate-900 border-b border-slate-800 z-50 text-white">
          <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
            <div className="flex items-center gap-3" onClick={() => navigate('/editor')} style={{cursor: 'pointer'}}>
              <div className="bg-teal-500 text-white p-2 rounded-xl shadow-lg shadow-teal-900/50 ring-1 ring-white/10">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 7h6m0 4h6m-6 4h6M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <div>
                <h1 className="text-lg font-bold text-white leading-none tracking-tight">InvoiceApp</h1>
                <div className="flex items-center gap-2 mt-1">
                    <p className="text-[10px] uppercase tracking-widest text-teal-400 font-bold leading-none">.ng {isPro ? <span className="bg-gradient-to-r from-teal-400 to-teal-300 text-slate-900 px-1.5 py-0.5 rounded text-[9px] ml-1">PRO</span> : isStarter ? <span className="bg-teal-500/20 text-teal-300 px-1.5 py-0.5 rounded text-[9px] ml-1">STARTER</span> : null}</p>
                </div>
              </div>
            </div>

            <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-1">
              {[
                { to: '/editor', label: 'Editor' },
                { to: '/clients', label: 'Clients' },
                { to: '/accounting', label: 'Accounting' },
                { to: '/recurring', label: 'Recurring' },
                { to: '/receipts', label: 'Receipts' },
                { to: '/integrations', label: 'Integrations' },
              ].map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      isActive ? 'bg-slate-800 text-teal-400' : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <button
                type="button"
                onClick={() => setIsHistoryOpen(true)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800/60 transition-colors"
              >
                Invoices ({savedInvoices.length})
              </button>
            </nav>

            <div className="flex items-center gap-2 sm:gap-4">
               {isOffline && (
                   <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-amber-500/10 text-amber-500 rounded-full text-xs font-medium border border-amber-500/20">
                       <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                       Offline Mode {pendingSyncCount > 0 && `(${pendingSyncCount} pending)`}
                   </div>
               )}
               {!user ? (
                 <div className="flex items-center gap-2">
                   {getLastAuthHint()?.provider === 'google' ? (
                     <button
                       onClick={async () => {
                         try {
                           await loginWithGoogle();
                         } catch {
                           setIsAuthModalOpen(true);
                         }
                       }}
                       className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900 bg-white hover:bg-slate-100 px-3.5 py-1.5 rounded-full transition-colors shadow-sm"
                     >
                       <svg viewBox="0 0 24 24" className="w-4 h-4" xmlns="http://www.w3.org/2000/svg">
                         <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                         <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                         <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                         <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                       </svg>
                       Sign in with Google
                     </button>
                   ) : (
                     <>
                       <button onClick={() => setIsAuthModalOpen(true)} className="text-sm font-medium text-slate-300 hover:text-white px-3 py-1.5 transition-colors">Sign In</button>
                       <button onClick={() => setIsAuthModalOpen(true)} className="text-sm font-bold text-slate-900 bg-white hover:bg-slate-100 px-4 py-1.5 rounded-full transition-colors shadow-sm">Get Started</button>
                     </>
                   )}
                 </div>
               ) : (
                 <div className="flex items-center gap-3">
                   {!isPro && (
                     <button onClick={() => setIsPricingModalOpen(true)} className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-teal-400 to-teal-500 text-slate-900 font-bold text-xs rounded-full hover:shadow-lg hover:shadow-teal-500/20 transition-all hover:-translate-y-0.5">
                       Upgrade to Pro
                     </button>
                   )}
                   <div className="flex items-center gap-3 pl-3 border-l border-slate-700">
                       <button onClick={() => navigate('/settings')} className="text-xs text-slate-400 hover:text-white transition-colors" title={user.email || ''}>{user.displayName || 'Settings'}</button>
                       <button onClick={logout} className="text-xs text-slate-400 hover:text-red-400 transition-colors">Sign Out</button>
                   </div>
                 </div>
               )}
            </div>
          </div>
        </header>

        {/* ROUTES CONTAINER */}
        <div className="flex-1 overflow-hidden relative flex flex-row h-full">
          <div className="flex-1 overflow-hidden h-full">
            <Suspense fallback={<div className="h-full w-full flex items-center justify-center text-slate-400 text-sm">Loading...</div>}>
            <Routes>
              <Route path="/" element={editorView} />
              <Route path="/editor" element={editorView} />
              <Route
                path="/clients"
                element={
                  <div className="p-4 sm:p-8 h-full overflow-y-auto">
                    <ClientsManager
                      savedClients={savedClients}
                      invoices={savedInvoices}
                      businessUser={invoice.user}
                      onSaveClient={handleSaveClient}
                      onRemoveClient={removeClient}
                      onCreateInvoiceForClient={(client) => {
                        const nextNumber = generateSequentialInvoiceNumber();
                        const today = getTodayISODate();
                        setInvoice({
                          ...invoice,
                          id: undefined,
                          invoiceNumber: nextNumber,
                          issueDate: today,
                          status: 'Draft',
                          client,
                          amountPaid: 0,
                          nrsIrn: undefined,
                          nrsCsid: undefined,
                          nrsQrData: undefined,
                          nrsClearedAt: undefined,
                          nrsStatus: 'None',
                        });
                        navigate('/editor');
                        showToast(`New Invoice #${nextNumber} started for ${client.name}`);
                      }}
                    />
                  </div>
                }
              />
              <Route
                path="/accounting"
                element={
                  <div className="p-4 sm:p-8 h-full overflow-y-auto">
                    <AccountingDashboard
                      invoices={savedInvoices}
                      expenses={expenses}
                      onAddExpense={addExpense}
                      onRemoveExpense={removeExpense}
                      isPro={isPro}
                      onUpgrade={() => {
                        setPricingModalContent({ title: 'Unlock Full Financial History', message: 'Upgrade to Pro to see your full transaction history, download detailed audit logs, and export for NRS bulk filing.' });
                        setIsPricingModalOpen(true);
                      }}
                    />
                  </div>
                }
              />
              <Route
                path="/recurring"
                element={
                  <div className="p-4 sm:p-8 h-full overflow-y-auto">
                    <RecurringManager
                      recurringInvoices={recurringInvoices}
                      isPro={isPro}
                      onUpgrade={() => {
                        setPricingModalContent({ title: 'Recurring Invoices', message: 'Upgrade to Pro to automate recurring invoices.' });
                        setIsPricingModalOpen(true);
                      }}
                      onGoToEditor={() => navigate('/')}
                      onGenerateNext={(inv) => {
                        const nextNumber = generateSequentialInvoiceNumber();
                        setInvoice({ ...inv, invoiceNumber: nextNumber, issueDate: getTodayISODate(), status: 'Draft' });
                        showToast(`Generated Invoice #${nextNumber}`, 'success');
                        navigate('/');
                      }}
                      onRemove={removeRecurringInvoice}
                      onToggleActive={toggleRecurringActive}
                    />
                  </div>
                }
              />
              <Route
                path="/receipts"
                element={
                  <div className="p-4 sm:p-8 h-full overflow-y-auto">
                    <ReceiptsManager
                      receipts={receipts}
                      onViewReceipt={setViewingReceipt}
                      onRemoveReceipt={removeReceipt}
                      isPro={isStarter}
                      onUpgrade={() => {
                        setPricingModalContent({ title: 'Unlock Automated Receipts', message: 'Upgrade to Starter (NGN 990/mo) to generate and manage payment receipts, save unlimited clients, and sync to the cloud.' });
                        setIsPricingModalOpen(true);
                      }}
                    />
                  </div>
                }
              />
              <Route
                path="/integrations"
                element={
                  <div className="p-4 sm:p-8 h-full overflow-y-auto">
                    <IntegrationsView
                      invoices={savedInvoices}
                      onUpgrade={() => {
                        setPricingModalContent({ title: 'Unlock Integrations', message: 'Upgrade to Pro to connect payment gateways, accounting software, and more.' });
                        setIsPricingModalOpen(true);
                      }}
                    />
                  </div>
                }
              />
              <Route path="/cli" element={<CLIAccessView />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/support" element={<SupportPage />} />
              <Route path="/p/:username" element={<PublicProfileRoute />} />
              <Route
                path="/portal/:token"
                element={
                  <ClientPortalRoute
                    savedInvoices={savedInvoices}
                    currentInvoice={invoice}
                    onConfirmPayment={(paidInv, portalToken, proof) => {
                      const updated: Invoice = {
                        ...paidInv,
                        status: 'Paid',
                        paymentConfirmedByClient: true,
                        paymentConfirmedAt: new Date().toISOString(),
                        ...(proof?.paymentReference ? { paymentReference: proof.paymentReference } : {}),
                        ...(proof?.paymentProofImage ? { paymentProofImage: proof.paymentProofImage } : {}),
                      };
                      confirmPortalPayment(portalToken, proof).catch(() => {});
                      saveInvoice(updated);
                      fireIntegrationEvent('invoice.paid', updated);
                      if (paidInv.invoiceNumber === invoice.invoiceNumber) {
                        setInvoice(updated);
                      }
                      addReceipt({
                        invoiceNumber: updated.invoiceNumber,
                        paymentMethod: 'Client Portal Transfer',
                        transactionReference: proof?.paymentReference || `PORTAL-${Date.now()}`,
                        paymentDate: getTodayISODate(),
                        amountPaid: updated.total || 0,
                        invoice: updated,
                      });
                      showToast(`Invoice #${updated.invoiceNumber} marked as Paid and receipt generated`);
                    }}
                  />
                }
              />
              <Route path="/templates/:slug" element={<TemplatePageRoute onGoHome={() => navigate('/')} />} />
              <Route path="/settings" element={<div className="p-8 w-full h-full overflow-y-auto"><SettingsModal isOpen={true} onClose={() => navigate('/editor')} user={user} isPro={isPro} plan={plan} logout={logout} /></div>} />
            </Routes>
            </Suspense>
          </div>
        </div>

        {/* Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden flex-none bg-white border-t border-slate-200 px-2 py-1.5 grid grid-cols-5 gap-1 z-40"
        >
          <NavLink
            to="/editor"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center py-1 rounded-lg text-[11px] font-semibold ${
                isActive ? 'text-teal-700 bg-teal-50' : 'text-slate-500'
              }`
            }
          >
            <EditIcon className="w-4 h-4 mb-0.5" />
            Editor
          </NavLink>
          <button
            type="button"
            onClick={() => setIsHistoryOpen(true)}
            className="flex flex-col items-center justify-center py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-slate-900"
          >
            <svg className="w-4 h-4 mb-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            History
          </button>
          <NavLink
            to="/receipts"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center py-1 rounded-lg text-[11px] font-semibold ${
                isActive ? 'text-teal-700 bg-teal-50' : 'text-slate-500'
              }`
            }
          >
            <svg className="w-4 h-4 mb-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" />
            </svg>
            Receipts
          </NavLink>
          <NavLink
            to="/accounting"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center py-1 rounded-lg text-[11px] font-semibold ${
                isActive ? 'text-teal-700 bg-teal-50' : 'text-slate-500'
              }`
            }
          >
            <svg className="w-4 h-4 mb-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            Accounts
          </NavLink>
          <button
            type="button"
            onClick={() => setIsMobileMoreOpen(true)}
            className="flex flex-col items-center justify-center py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-slate-900"
          >
            <svg className="w-4 h-4 mb-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
            More
          </button>
        </nav>

        {/* Mobile More Drawer */}
        {isMobileMoreOpen && (
          <div
            className="lg:hidden fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end"
            role="dialog"
            aria-modal="true"
            aria-label="More navigation options"
            onClick={() => setIsMobileMoreOpen(false)}
          >
            <div
              className="w-full bg-white rounded-t-2xl p-5 space-y-2 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <span className="text-sm font-bold text-slate-900">More Tools</span>
                <button
                  type="button"
                  onClick={() => setIsMobileMoreOpen(false)}
                  className="text-xs font-semibold text-slate-500 px-2 py-1"
                >
                  Close
                </button>
              </div>
              <button
                type="button"
                onClick={() => { setIsMobileMoreOpen(false); navigate('/clients'); }}
                className="w-full text-left px-4 py-3 rounded-xl hover:bg-slate-50 text-slate-800 text-sm font-semibold"
              >
                Clients Directory &amp; Statements
              </button>
              <button
                type="button"
                onClick={() => { setIsMobileMoreOpen(false); setIsNrsModalOpen(true); }}
                className="w-full text-left px-4 py-3 rounded-xl bg-teal-50 text-teal-800 text-sm font-bold"
              >
                NRS MBS e-Invoice Clearance
              </button>
              <button
                type="button"
                onClick={() => { setIsMobileMoreOpen(false); navigate('/recurring'); }}
                className="w-full text-left px-4 py-3 rounded-xl hover:bg-slate-50 text-slate-800 text-sm font-semibold"
              >
                Recurring Invoices
              </button>
              <button
                type="button"
                onClick={() => { setIsMobileMoreOpen(false); navigate('/integrations'); }}
                className="w-full text-left px-4 py-3 rounded-xl hover:bg-slate-50 text-slate-800 text-sm font-semibold"
              >
                Integrations &amp; Webhooks
              </button>
              <button
                type="button"
                onClick={() => { setIsMobileMoreOpen(false); navigate('/settings'); }}
                className="w-full text-left px-4 py-3 rounded-xl hover:bg-slate-50 text-slate-800 text-sm font-semibold"
              >
                Account &amp; Profile Settings
              </button>
              <button
                type="button"
                onClick={() => { setIsMobileMoreOpen(false); setIsPricingModalOpen(true); }}
                className="w-full text-left px-4 py-3 rounded-xl bg-slate-900 text-white text-sm font-bold"
              >
                Plans &amp; Upgrade (from NGN 990/mo)
              </button>
            </div>
          </div>
        )}

        {/* Global Modals */}
        <GoogleOneTap />
        <EmailModal
          isOpen={isEmailModalOpen}
          onClose={() => setIsEmailModalOpen(false)}
          emailContent={generatedEmail}
          onTemplateChange={(type) => handleGenerateEmail(type)}
          activeTemplate={emailTemplate}
          recipientEmail={invoice.client.email}
          smtpSettings={smtpSettings}
          onOpenSmtpSettings={() => { setIsEmailModalOpen(false); setIsSmtpModalOpen(true); }}
        />
        <AuthModal
          isOpen={isAuthModalOpen}
          onClose={() => setIsAuthModalOpen(false)}
          onLoginWithGoogle={loginWithGoogle}
          onLoginWithEmail={loginWithEmail}
          onSignUpWithEmail={signUpWithEmail}
        />
        <Suspense fallback={null}>
          {isPricingModalOpen && (
            <PricingModal
              isOpen={isPricingModalOpen}
              onClose={() => setIsPricingModalOpen(false)}
              onUpgrade={upgradeToPro}
              onLogin={() => { setIsPricingModalOpen(false); setIsAuthModalOpen(true); }}
              user={user}
              currentPlan={plan}
              title={pricingModalContent.title}
              message={pricingModalContent.message}
            />
          )}
          {isPrivacyModalOpen && <PrivacyModal isOpen={isPrivacyModalOpen} onClose={() => setIsPrivacyModalOpen(false)} />}
          {isTermsModalOpen && <TermsModal isOpen={isTermsModalOpen} onClose={() => setIsTermsModalOpen(false)} />}
          {isSmtpModalOpen && (
            <SmtpSettingsModal
              isOpen={isSmtpModalOpen}
              onClose={() => setIsSmtpModalOpen(false)}
              user={user}
              isPro={isPro}
              onSmtpSaved={setSmtpSettings}
              onUpgrade={() => {
                setIsSmtpModalOpen(false);
                setPricingModalContent({ title: 'Unlock Direct Email', message: 'Send invoices straight from your inbox to your clients with no copy-pasting.' });
                setIsPricingModalOpen(true);
              }}
            />
          )}
          {isPaymentModalOpen && (
            <PaymentModal
              isOpen={isPaymentModalOpen}
              onClose={() => setIsPaymentModalOpen(false)}
              invoice={invoice}
              totalAmount={totals.total}
              onSubmit={(paymentDetails) => {
                const previousPaid = Math.max(0, Number(invoice.amountPaid) || 0);
                const newCumulativePaid = previousPaid + (Number(paymentDetails.amountPaid) || 0);
                const fullyPaid = newCumulativePaid >= totals.total;
                const updatedInv: Invoice = {
                  ...invoice,
                  ...totals,
                  status: fullyPaid ? 'Paid' : 'Sent',
                  amountPaid: newCumulativePaid,
                  ...(paymentDetails.transactionReference ? { paymentReference: paymentDetails.transactionReference } : {}),
                };
                setInvoice(updatedInv);
                saveInvoice(updatedInv);
                if (fullyPaid) {
                  fireIntegrationEvent('invoice.paid', updatedInv);
                }
                addReceipt({
                  invoiceNumber: invoice.invoiceNumber,
                  ...paymentDetails,
                  invoice: updatedInv,
                });
                setIsPaymentModalOpen(false);
                showToast(fullyPaid ? 'Full payment recorded and receipt generated' : 'Partial payment recorded and receipt generated');
                navigate('/receipts');
              }}
            />
          )}
          {viewingReceipt && (
            <ReceiptPreview
              receipt={viewingReceipt}
              template={template}
              onClose={() => setViewingReceipt(null)}
            />
          )}
          {isHistoryOpen && (
            <InvoiceHistoryDrawer
              isOpen={isHistoryOpen}
              onClose={() => setIsHistoryOpen(false)}
              invoices={savedInvoices}
              currentInvoiceNumber={invoice.invoiceNumber}
              onSelectInvoice={(inv) => {
                setInvoice(inv);
                navigate('/editor');
                showToast(`Opened Invoice #${inv.invoiceNumber}`);
              }}
              onDuplicateInvoice={(inv) => {
                const nextNum = generateSequentialInvoiceNumber();
                setInvoice({
                  ...inv,
                  id: undefined,
                  invoiceNumber: nextNum,
                  issueDate: getTodayISODate(),
                  status: 'Draft',
                  nrsIrn: undefined,
                  nrsCsid: undefined,
                  nrsQrData: undefined,
                  nrsClearedAt: undefined,
                  nrsStatus: 'None',
                });
                navigate('/editor');
                showToast(`Duplicated as Invoice #${nextNum}`);
              }}
              onIssueCreditNote={(inv) => {
                const cnNumber = `CN-${(inv.invoiceNumber || '001').replace(/^CN-/i, '')}`;
                setInvoice({
                  ...inv,
                  id: undefined,
                  invoiceNumber: cnNumber,
                  issueDate: getTodayISODate(),
                  status: 'Draft',
                  invoiceTypeCode: '381',
                  notes: `Credit Note (UBL 381) reversing Invoice #${inv.invoiceNumber}${inv.nrsIrn ? ` (Original IRN: ${inv.nrsIrn})` : ''}.`,
                  nrsIrn: undefined,
                  nrsCsid: undefined,
                  nrsQrData: undefined,
                  nrsClearedAt: undefined,
                  nrsStatus: 'None',
                });
                navigate('/editor');
                showToast(`Created NRS UBL 381 Credit Note #${cnNumber}`);
              }}
              onMarkPaid={(inv) => {
                setInvoice({ ...inv, status: 'Paid' });
                setIsPaymentModalOpen(true);
              }}
            />
          )}
          {isNrsModalOpen && (
            <NrsClearanceModal
              isOpen={isNrsModalOpen}
              onClose={() => setIsNrsModalOpen(false)}
              invoice={{ ...invoice, ...totals }}
              user={user}
              isPro={isPro}
              onUpdateInvoice={updateInvoice}
              onUpgrade={() => {
                setPricingModalContent({
                  title: 'Unlock NRS MBS e-Invoicing',
                  message: 'Upgrade to Pro for live NRS MBS clearance, IRN/CSID stamping, and bulk tax filing.',
                });
                setIsPricingModalOpen(true);
              }}
              onLogin={() => setIsAuthModalOpen(true)}
            />
          )}
        </Suspense>
      </div>
    </>
  );
};




export default App;
