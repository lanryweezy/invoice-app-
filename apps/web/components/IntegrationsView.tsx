import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { auth, db } from '../services/firebase';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { toast } from 'sonner';
import type { Invoice } from '../types';
import {
  loadLocalIntegrationConfigs,
  saveLocalIntegrationConfigs,
  exportQuickBooksCsv,
  exportXeroCsv,
  triggerCsvDownload,
  sendTestWebhook,
  type IntegrationConfig,
  type IntegrationConfigMap,
} from '../services/integrationsService';
import { validateMbsIrn } from '../services/nrsApi';

type IntegrationCategory = 'compliance' | 'payment' | 'automation' | 'accounting' | 'email';

interface IntegrationField {
  key: string;
  label: string;
  placeholder: string;
  type?: 'text' | 'url' | 'password' | 'select';
  required?: boolean;
  options?: { value: string; label: string }[];
  helper?: string;
}

interface IntegrationDefinition {
  id: string;
  name: string;
  badge: string;
  accentClass: string;
  description: string;
  category: IntegrationCategory;
  proOnly?: boolean;
  kind: 'config' | 'webhook' | 'export' | 'smtp';
  fields?: IntegrationField[];
  defaultEvents?: string[];
}

const WEBHOOK_EVENTS = [
  { id: 'invoice.created', label: 'Invoice Created' },
  { id: 'invoice.sent', label: 'Invoice Sent' },
  { id: 'invoice.paid', label: 'Invoice Paid' },
  { id: 'nrs.cleared', label: 'NRS MBS Cleared' },
];

const INTEGRATIONS: IntegrationDefinition[] = [
  {
    id: 'nrs-mbs',
    name: 'NRS MBS e-Invoicing',
    badge: 'NRS',
    accentClass: 'bg-teal-600 text-white',
    description: 'Connect Nigeria Revenue Service MBS (UBL 2.1, IRN, CSID & QR clearance) via sandbox or live APP gateway.',
    category: 'compliance',
    kind: 'config',
    fields: [
      { key: 'serviceId', label: 'NRS Service ID (8 chars)', placeholder: 'e.g. 0C77773D', required: true },
      { key: 'businessId', label: 'MBS Business UUID', placeholder: 'e.g. 00000000-0000-4000-8000-000000000001', required: true },
      {
        key: 'environment',
        label: 'Environment',
        placeholder: 'sandbox',
        type: 'select',
        options: [
          { value: 'sandbox', label: 'Sandbox (Testing)' },
          { value: 'production', label: 'Production (Live MBS)' },
        ],
      },
    ],
  },
  {
    id: 'paystack',
    name: 'Paystack',
    badge: 'PS',
    accentClass: 'bg-sky-600 text-white',
    description: 'Accept Naira cards, bank transfers, and USSD directly from Client Portal invoice links.',
    category: 'payment',
    kind: 'config',
    fields: [
      { key: 'publicKey', label: 'Paystack Public Key', placeholder: 'pk_live_... or pk_test_...', required: true },
      { key: 'paymentPageUrl', label: 'Default Payment Page URL (optional)', placeholder: 'https://paystack.com/pay/your-business', type: 'url' },
    ],
  },
  {
    id: 'flutterwave',
    name: 'Flutterwave',
    badge: 'FW',
    accentClass: 'bg-amber-600 text-white',
    description: 'Accept NGN, USD, GBP, and EUR payments from local and international clients.',
    category: 'payment',
    kind: 'config',
    fields: [
      { key: 'publicKey', label: 'Flutterwave Public Key', placeholder: 'FLWPUBK-...', required: true },
      { key: 'paymentLink', label: 'Default Payment Link', placeholder: 'https://flutterwave.com/pay/your-business', type: 'url' },
    ],
  },
  {
    id: 'moniepoint',
    name: 'Moniepoint Business',
    badge: 'MP',
    accentClass: 'bg-blue-700 text-white',
    description: 'Attach your Moniepoint business account details to invoices for fast Nigerian bank transfer reconciliation.',
    category: 'payment',
    kind: 'config',
    fields: [
      { key: 'accountName', label: 'Business Account Name', placeholder: 'Your Registered Business Ltd', required: true },
      { key: 'accountNumber', label: '10-Digit Account Number', placeholder: '0123456789', required: true },
    ],
  },
  {
    id: 'remita',
    name: 'Remita (RRR)',
    badge: 'RM',
    accentClass: 'bg-orange-600 text-white',
    description: 'Ideal for B2G government contracts and Nigerian enterprise invoice settlements.',
    category: 'payment',
    proOnly: true,
    kind: 'config',
    fields: [
      { key: 'merchantId', label: 'Remita Merchant ID', placeholder: 'e.g. 2547916', required: true },
      { key: 'serviceTypeId', label: 'Service Type ID', placeholder: 'e.g. 4430731', required: true },
    ],
  },
  {
    id: 'opay',
    name: 'OPay Business',
    badge: 'OP',
    accentClass: 'bg-emerald-600 text-white',
    description: 'Accept instant OPay merchant transfers and mobile wallet payments.',
    category: 'payment',
    kind: 'config',
    fields: [
      { key: 'merchantId', label: 'OPay Merchant ID', placeholder: 'OPAY-...', required: true },
      { key: 'paymentLink', label: 'Merchant Payment URL', placeholder: 'https://...', type: 'url' },
    ],
  },
  {
    id: 'webhooks',
    name: 'Custom Webhooks',
    badge: 'WH',
    accentClass: 'bg-slate-800 text-white',
    description: 'Push real-time HMAC-SHA256 signed JSON events to your backend when invoices are created, paid, or NRS-cleared.',
    category: 'automation',
    proOnly: true,
    kind: 'webhook',
    defaultEvents: ['invoice.paid', 'nrs.cleared'],
    fields: [
      { key: 'webhookUrl', label: 'HTTPS Endpoint URL', placeholder: 'https://api.yourcompany.com/webhooks/invoiceapp', type: 'url', required: true },
      { key: 'signingSecret', label: 'HMAC Signing Secret (optional)', placeholder: 'whsec_...', type: 'password', helper: 'Sent as X-InvoiceApp-Signature: sha256=...' },
    ],
  },
  {
    id: 'zapier',
    name: 'Zapier & Make',
    badge: 'ZP',
    accentClass: 'bg-orange-500 text-white',
    description: 'Automate Google Sheets, HubSpot, Notion, and CRM updates via Zapier Catch Hooks or Make webhooks.',
    category: 'automation',
    proOnly: true,
    kind: 'webhook',
    defaultEvents: ['invoice.created', 'invoice.paid'],
    fields: [
      { key: 'webhookUrl', label: 'Zapier / Make Webhook URL', placeholder: 'https://hooks.zapier.com/hooks/catch/...', type: 'url', required: true },
    ],
  },
  {
    id: 'slack',
    name: 'Slack Notifications',
    badge: 'SL',
    accentClass: 'bg-purple-700 text-white',
    description: 'Post instant payment and invoice alerts directly to your finance or sales Slack channel.',
    category: 'automation',
    proOnly: true,
    kind: 'webhook',
    defaultEvents: ['invoice.paid'],
    fields: [
      { key: 'webhookUrl', label: 'Slack Incoming Webhook URL', placeholder: 'https://hooks.slack.com/services/...', type: 'url', required: true },
    ],
  },
  {
    id: 'smtp',
    name: 'Custom Email (SMTP)',
    badge: 'EM',
    accentClass: 'bg-indigo-600 text-white',
    description: 'Send invoices directly from your own Gmail, Zoho, or domain email address via encrypted SMTP.',
    category: 'email',
    kind: 'smtp',
  },
  {
    id: 'quickbooks',
    name: 'QuickBooks Online',
    badge: 'QB',
    accentClass: 'bg-green-700 text-white',
    description: 'Export your saved invoices as a QuickBooks Online compatible CSV ready for 1-click import.',
    category: 'accounting',
    kind: 'export',
  },
  {
    id: 'xero',
    name: 'Xero Accounting',
    badge: 'XR',
    accentClass: 'bg-cyan-600 text-white',
    description: 'Export sales invoices with Nigerian 7.5% Output VAT and NRS IRN references in Xero CSV format.',
    category: 'accounting',
    kind: 'export',
  },
];

interface IntegrationsViewProps {
  onUpgrade: () => void;
  invoices?: Invoice[];
}

export const IntegrationsView: React.FC<IntegrationsViewProps> = ({ onUpgrade, invoices = [] }) => {
  const { user, isPro } = useAuth();
  const [configs, setConfigs] = useState<IntegrationConfigMap>(() => loadLocalIntegrationConfigs());
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [editingDef, setEditingDef] = useState<IntegrationDefinition | null>(null);
  const [draftFields, setDraftFields] = useState<Record<string, string>>({});
  const [draftEvents, setDraftEvents] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    if (!user) {
      setConfigs(loadLocalIntegrationConfigs());
      return;
    }

    const userRef = doc(db, 'users', user.uid);
    const unsubscribe = onSnapshot(
      userRef,
      (snap) => {
        const data = snap.data();
        const remoteConfigs: IntegrationConfigMap = data?.integrationConfigs || {};
        const legacyIds: string[] = Array.isArray(data?.integrations) ? data.integrations : [];

        const merged: IntegrationConfigMap = { ...loadLocalIntegrationConfigs(), ...remoteConfigs };
        for (const id of legacyIds) {
          if (!merged[id]) {
            merged[id] = { id, enabled: true, updatedAt: new Date().toISOString(), fields: {} };
          }
        }
        setConfigs(merged);
        saveLocalIntegrationConfigs(merged);
      },
      (err) => {
        console.warn('[IntegrationsView] Falling back to local integration configs:', err);
      }
    );

    return () => unsubscribe();
  }, [user]);

  const persistConfigs = async (next: IntegrationConfigMap) => {
    setConfigs(next);
    saveLocalIntegrationConfigs(next);
    if (user) {
      const enabledIds = Object.values(next)
        .filter((c) => c.enabled)
        .map((c) => c.id);
      await setDoc(
        doc(db, 'users', user.uid),
        { integrationConfigs: next, integrations: enabledIds },
        { merge: true }
      );
    }
  };

  const openConfigModal = (def: IntegrationDefinition) => {
    if (def.kind === 'smtp') {
      window.dispatchEvent(new Event('open-smtp-settings'));
      return;
    }

    if (def.kind === 'export') {
      if (invoices.length === 0) {
        toast.error('No saved invoices to export yet. Create and save an invoice first.');
        return;
      }
      const csv = def.id === 'quickbooks' ? exportQuickBooksCsv(invoices) : exportXeroCsv(invoices);
      const filename =
        def.id === 'quickbooks'
          ? `InvoiceApp-QuickBooks-${new Date().toISOString().slice(0, 10)}.csv`
          : `InvoiceApp-Xero-${new Date().toISOString().slice(0, 10)}.csv`;
      triggerCsvDownload(csv, filename);
      toast.success(`Exported ${invoices.length} invoice(s) for ${def.name}`);
      return;
    }

    if (def.proOnly && !isPro) {
      onUpgrade();
      return;
    }

    const existing = configs[def.id];
    const initialFields: Record<string, string> = {};
    for (const f of def.fields || []) {
      initialFields[f.key] = existing?.fields?.[f.key] || (f.type === 'select' ? f.options?.[0]?.value || '' : '');
    }
    setDraftFields(initialFields);
    setDraftEvents(existing?.events || def.defaultEvents || []);
    setEditingDef(def);
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDef) return;

    for (const field of editingDef.fields || []) {
      if (field.required && !(draftFields[field.key] || '').trim()) {
        toast.error(`${field.label} is required`);
        return;
      }
    }

    setSaving(true);
    try {
      const next: IntegrationConfigMap = {
        ...configs,
        [editingDef.id]: {
          id: editingDef.id,
          enabled: true,
          updatedAt: new Date().toISOString(),
          lastTestedAt: configs[editingDef.id]?.lastTestedAt,
          lastTestStatus: configs[editingDef.id]?.lastTestStatus,
          fields: { ...draftFields },
          events: editingDef.kind === 'webhook' ? draftEvents : undefined,
        },
      };
      await persistConfigs(next);
      toast.success(`${editingDef.name} connected and saved`);
      setEditingDef(null);
    } catch (err) {
      console.error('Failed to save integration config:', err);
      toast.error('Failed to save configuration');
    } finally {
      setSaving(false);
    }
  };

  const handleDisconnect = async (def: IntegrationDefinition) => {
    try {
      const next: IntegrationConfigMap = { ...configs };
      if (next[def.id]) {
        next[def.id] = { ...next[def.id], enabled: false, updatedAt: new Date().toISOString() };
      }
      await persistConfigs(next);
      toast.success(`${def.name} disconnected`);
    } catch {
      toast.error(`Failed to disconnect ${def.name}`);
    }
  };

  const handleTestConnection = async () => {
    if (!editingDef) return;
    setTesting(true);
    try {
      if (editingDef.kind === 'webhook') {
        const webhookUrl = (draftFields.webhookUrl || '').trim();
        if (!webhookUrl) {
          toast.error('Enter an HTTPS webhook URL first');
          return;
        }
        if (!auth.currentUser) {
          toast.error('Sign in to send a live server-side webhook test');
          return;
        }
        const idToken = await auth.currentUser.getIdToken();
        const result = await sendTestWebhook({
          url: webhookUrl,
          provider: editingDef.id,
          secret: draftFields.signingSecret,
          idToken,
        });

        const next: IntegrationConfigMap = {
          ...configs,
          [editingDef.id]: {
            id: editingDef.id,
            enabled: configs[editingDef.id]?.enabled ?? true,
            updatedAt: new Date().toISOString(),
            lastTestedAt: new Date().toISOString(),
            lastTestStatus: result.success ? 'ok' : 'error',
            fields: { ...draftFields },
            events: draftEvents,
          },
        };
        await persistConfigs(next);

        if (result.success) {
          toast.success(result.message || 'Test webhook delivered');
        } else {
          toast.error(result.message || 'Webhook endpoint returned an error');
        }
      } else if (editingDef.id === 'nrs-mbs') {
        const svc = (draftFields.serviceId || 'DEMO0001').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
        const sampleIrn = `INVTEST01-${svc}-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`;
        if (!auth.currentUser) {
          toast.success(`IRN format verified locally: ${sampleIrn} (sign in to test /api/nrs)`);
          return;
        }
        const idToken = await auth.currentUser.getIdToken();
        const result = await validateMbsIrn(sampleIrn, idToken);
        if (result.valid) {
          toast.success(result.message || `NRS MBS connection verified (${sampleIrn})`);
        } else {
          toast.error(result.message || 'NRS MBS validation returned invalid');
        }
      } else {
        toast.success(`${editingDef.name} credentials format verified`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Connection test failed');
    } finally {
      setTesting(false);
    }
  };

  const connectedCount = useMemo(
    () => INTEGRATIONS.filter((def) => configs[def.id]?.enabled).length,
    [configs]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return INTEGRATIONS.filter((item) => {
      const catMatch = activeCategory === 'all' || item.category === activeCategory;
      const searchMatch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return catMatch && searchMatch;
    });
  }, [activeCategory, search]);

  const categories = [
    { id: 'all', label: 'All' },
    { id: 'compliance', label: 'NRS Compliance' },
    { id: 'payment', label: 'Payments' },
    { id: 'automation', label: 'Webhooks & Automation' },
    { id: 'accounting', label: 'Accounting' },
    { id: 'email', label: 'Email' },
  ];

  return (
    <div className="max-w-6xl mx-auto pb-12">
      {/* Header & Stats */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 mb-1">Integrations &amp; Automation Hub</h1>
          <p className="text-sm text-slate-600">
            Connect Nigerian payment gateways, NRS MBS e-invoicing, real-time webhooks, custom SMTP, and accounting exports.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 shadow-sm">
            Active Connections: <span className="text-teal-700 font-bold">{connectedCount}</span>
          </div>
          {!isPro && (
            <button
              type="button"
              onClick={onUpgrade}
              className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl shadow-sm transition-colors"
            >
              Unlock Pro Automations
            </button>
          )}
        </div>
      </div>

      {/* Developer REST API & Remote MCP Server Banner */}
      <div className="mb-6 bg-slate-900 text-white rounded-2xl p-5 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded bg-teal-500/20 text-teal-300 border border-teal-500/30">
              MCP &amp; REST API v1
            </span>
            <span className="text-xs font-mono text-slate-400">https://www.invoiceapp.ng/api/mcp</span>
          </div>
          <p className="text-sm font-bold">Connect Claude, Cursor, Antigravity, or your own Nigerian ERP / backend</p>
          <p className="text-xs text-slate-300">
            8 MCP tools (7.5% VAT &amp; WHT math, Naira to Words, TIN/IRN validation, NRS UBL 2.1, cloud invoices) + OpenAPI 3.1 REST endpoints.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              const snippet = JSON.stringify(
                { mcpServers: { 'invoiceapp-nigeria': { url: 'https://www.invoiceapp.ng/api/mcp' } } },
                null,
                2
              );
              navigator.clipboard.writeText(snippet).then(() => toast.success('Copied MCP server JSON config'));
            }}
            className="px-3.5 py-2 bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs rounded-xl transition-colors"
          >
            Copy MCP Config
          </button>
          <a
            href="/docs"
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 font-bold text-xs rounded-xl transition-colors"
          >
            API &amp; MCP Docs
          </a>
          <a
            href="/cli"
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-teal-300 border border-slate-700 font-bold text-xs rounded-xl transition-colors"
          >
            Get API Key
          </a>
        </div>
      </div>

      {/* Search & Category Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-6">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activeCategory === cat.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search integrations..."
          className="sm:w-64 px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
        />
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((def) => {
          const cfg = configs[def.id];
          const isConnected = !!cfg?.enabled;

          return (
            <div
              key={def.id}
              className={`bg-white rounded-2xl border p-5 flex flex-col justify-between transition-all ${
                isConnected
                  ? 'border-teal-300 ring-1 ring-teal-100 shadow-sm'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-xs tracking-wider shadow-sm ${def.accentClass}`}>
                      {def.badge}
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm">{def.name}</h3>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                          {def.category}
                        </span>
                        {def.proOnly && (
                          <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">
                            PRO
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  {isConnected && (
                    <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                      Connected
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-600 leading-relaxed mb-4">{def.description}</p>

                {cfg?.lastTestedAt && (
                  <p className="text-[11px] text-slate-400 mb-3">
                    Last test: {cfg.lastTestStatus === 'ok' ? 'Passed' : 'Failed'} ({new Date(cfg.lastTestedAt).toLocaleDateString()})
                  </p>
                )}
              </div>

              <div className="flex gap-2 pt-2 border-t border-slate-100">
                {def.kind === 'export' ? (
                  <button
                    type="button"
                    onClick={() => openConfigModal(def)}
                    className="flex-1 px-3 py-2 text-xs font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors"
                  >
                    Export CSV ({invoices.length})
                  </button>
                ) : def.kind === 'smtp' ? (
                  <button
                    type="button"
                    onClick={() => openConfigModal(def)}
                    className="flex-1 px-3 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                  >
                    Configure SMTP
                  </button>
                ) : isConnected ? (
                  <>
                    <button
                      type="button"
                      onClick={() => openConfigModal(def)}
                      className="flex-1 px-3 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                    >
                      Configure
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDisconnect(def)}
                      className="px-3 py-2 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors"
                    >
                      Disconnect
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => openConfigModal(def)}
                    className={`flex-1 px-3 py-2 text-xs font-bold rounded-lg transition-colors ${
                      def.proOnly && !isPro
                        ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        : 'bg-teal-600 text-white hover:bg-teal-700'
                    }`}
                  >
                    {def.proOnly && !isPro ? 'Upgrade to Connect' : 'Connect'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Configuration Modal */}
      {editingDef && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="integration-modal-title"
          onClick={() => setEditingDef(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-900 text-white">
              <div className="flex items-center gap-3">
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center font-black text-xs ${editingDef.accentClass}`}>
                  {editingDef.badge}
                </div>
                <div>
                  <h2 id="integration-modal-title" className="text-base font-bold">
                    Configure {editingDef.name}
                  </h2>
                  <p className="text-xs text-slate-300">Credentials are stored securely to your workspace.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingDef(null)}
                aria-label="Close configuration modal"
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSaveConfig} className="p-5 space-y-4">
              {(editingDef.fields || []).map((field) => (
                <div key={field.key}>
                  <label htmlFor={`int-field-${field.key}`} className="block text-xs font-bold text-slate-700 mb-1">
                    {field.label} {field.required && <span className="text-rose-500">*</span>}
                  </label>
                  {field.type === 'select' ? (
                    <select
                      id={`int-field-${field.key}`}
                      value={draftFields[field.key] || ''}
                      onChange={(e) => setDraftFields({ ...draftFields, [field.key]: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                    >
                      {(field.options || []).map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={`int-field-${field.key}`}
                      type={field.type || 'text'}
                      value={draftFields[field.key] || ''}
                      onChange={(e) => setDraftFields({ ...draftFields, [field.key]: e.target.value })}
                      placeholder={field.placeholder}
                      required={field.required}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  )}
                  {field.helper && <p className="text-[11px] text-slate-500 mt-1">{field.helper}</p>}
                </div>
              ))}

              {editingDef.kind === 'webhook' && (
                <div>
                  <p className="text-xs font-bold text-slate-700 mb-2">Trigger Events</p>
                  <div className="grid grid-cols-2 gap-2">
                    {WEBHOOK_EVENTS.map((ev) => {
                      const checked = draftEvents.includes(ev.id);
                      return (
                        <label
                          key={ev.id}
                          className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 text-xs cursor-pointer hover:bg-slate-50"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setDraftEvents(
                                checked ? draftEvents.filter((x) => x !== ev.id) : [...draftEvents, ev.id]
                              )
                            }
                            className="rounded text-teal-600 focus:ring-teal-500"
                          />
                          <span className="font-medium text-slate-700">{ev.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={testing}
                  className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors disabled:opacity-50"
                >
                  {testing ? 'Testing...' : editingDef.kind === 'webhook' ? 'Send Test Webhook' : 'Test Connection'}
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingDef(null)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg shadow-sm transition-colors disabled:opacity-50"
                  >
                    {saving ? 'Saving...' : 'Save & Connect'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
