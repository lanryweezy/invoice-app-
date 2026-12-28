import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  dispatchIntegrationEvent,
  exportQuickBooksCsv,
  exportXeroCsv,
  loadLocalIntegrationConfigs,
  saveLocalIntegrationConfigs,
} from './integrationsService';
import type { Invoice } from '../types';

const sampleInvoice: Invoice = {
  invoiceNumber: 'INV-2026-042',
  issueDate: '2026-12-16',
  dueDate: '2026-12-30',
  currency: 'NGN',
  status: 'Paid',
  taxRate: 7.5,
  whtRate: 5,
  discountRate: 0,
  discountType: 'fixed',
  shippingAmount: 0,
  notes: '',
  terms: '',
  tax: 11250,
  total: 161250,
  nrsIrn: 'INV2026042-0C77773D-20261216',
  user: {
    name: 'Street Heart Technologies',
    email: 'billing@streetheart.ng',
    address: 'Lagos, Nigeria',
    bankName: 'GTBank',
    accountNumber: '0123456789',
  },
  client: {
    name: '=MALICIOUS() Client Ltd',
    email: 'accounts@client.ng',
    address: 'Abuja, Nigeria',
  },
  lineItems: [
    { id: '1', description: 'Cloud Consulting', quantity: 2, price: 75000, taxCategory: 'Standard' },
  ],
};

describe('integrationsService', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('persists and loads local integration configs', () => {
    saveLocalIntegrationConfigs({
      paystack: {
        id: 'paystack',
        enabled: true,
        updatedAt: '2026-12-16T00:00:00Z',
        fields: { publicKey: 'pk_test_123' },
      },
    });
    const loaded = loadLocalIntegrationConfigs();
    expect(loaded.paystack.enabled).toBe(true);
    expect(loaded.paystack.fields.publicKey).toBe('pk_test_123');
  });

  it('exports QuickBooks CSV and neutralizes CSV formula injection', () => {
    const csv = exportQuickBooksCsv([sampleInvoice]);
    expect(csv).toContain('*InvoiceNo,*Customer,*InvoiceDate');
    expect(csv).toContain("'=MALICIOUS() Client Ltd");
    expect(csv).toContain('INV-2026-042');
    expect(csv).toContain('150000');
  });

  it('exports Xero CSV with Output VAT 7.5% and NRS IRN reference', () => {
    const csv = exportXeroCsv([sampleInvoice]);
    expect(csv).toContain('*ContactName,EmailAddress,*InvoiceNumber,Reference');
    expect(csv).toContain('INV2026042-0C77773D-20261216');
    expect(csv).toContain('Output VAT (7.5%)');
  });

  it('dispatches live webhook events only to enabled subscribed providers', async () => {
    saveLocalIntegrationConfigs({
      slack: {
        id: 'slack',
        enabled: true,
        updatedAt: '2026-12-16T00:00:00Z',
        fields: { webhookUrl: 'https://hooks.slack.com/services/T00/B00/XXX' },
        events: ['invoice.paid', 'nrs.cleared'],
      },
      zapier: {
        id: 'zapier',
        enabled: true,
        updatedAt: '2026-12-16T00:00:00Z',
        fields: { webhookUrl: 'https://hooks.zapier.com/hooks/catch/123/abc' },
        events: ['invoice.created'],
      },
      webhooks: {
        id: 'webhooks',
        enabled: false,
        updatedAt: '2026-12-16T00:00:00Z',
        fields: { webhookUrl: 'https://api.example.com/hook', signingSecret: 'sec_123' },
        events: ['invoice.paid'],
      },
    });

    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetchMock);

    const delivered = await dispatchIntegrationEvent('invoice.paid', sampleInvoice, 'test-id-token');
    expect(delivered).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/webhook-test');
    const body = JSON.parse(init.body as string);
    expect(body.provider).toBe('slack');
    expect(body.event).toBe('invoice.paid');
    expect(body.invoiceData.invoiceNumber).toBe('INV-2026-042');
    expect(body.invoiceData.total).toBe(161250);

    vi.unstubAllGlobals();
  });
});
