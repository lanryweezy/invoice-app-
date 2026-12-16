import { describe, it, expect, beforeEach } from 'vitest';
import {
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
});
