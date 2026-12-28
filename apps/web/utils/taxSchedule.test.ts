import { describe, it, expect, beforeEach } from 'vitest';
import {
  getNigerianVatDeadline,
  exportNrsTaxScheduleCsv,
  buildWorkspaceBackup,
  restoreWorkspaceBackup,
} from './taxSchedule';
import type { Invoice } from '../types';

const sampleInvoice: Invoice = {
  invoiceNumber: 'INV-2026-088',
  issueDate: '2026-12-05',
  dueDate: '2026-12-19',
  currency: 'NGN',
  status: 'Paid',
  taxRate: 7.5,
  whtRate: 5,
  discountRate: 0,
  discountType: 'fixed',
  shippingAmount: 0,
  notes: '',
  terms: '',
  subtotal: 200000,
  tax: 15000,
  whtAmount: 10000,
  total: 205000,
  nrsIrn: 'INV2026088-DEMO0001-20261205',
  user: {
    name: 'Street Heart Technologies',
    email: 'billing@streetheart.ng',
    address: 'Lagos',
    bankName: 'GTBank',
    accountNumber: '0123456789',
  },
  client: {
    name: '+Formula Ltd',
    email: 'ap@formula.ng',
    address: 'Abuja',
    tin: '12345678-0001',
  },
  lineItems: [{ id: '1', description: 'Consulting', quantity: 1, price: 200000 }],
};

describe('taxSchedule & workspace backup', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('computes statutory 21st VAT deadline when date is before the 21st', () => {
    const info = getNigerianVatDeadline(new Date(2026, 11, 10)); // Dec 10, 2026
    expect(info.dueIsoDate).toBe('2026-12-21');
    expect(info.daysRemaining).toBe(11);
    expect(info.filingMonthLabel).toContain('November');
  });

  it('rolls VAT deadline to next month 21st when date is after the 21st', () => {
    const info = getNigerianVatDeadline(new Date(2026, 11, 27)); // Dec 27, 2026
    expect(info.dueIsoDate).toBe('2027-01-21');
    expect(info.daysRemaining).toBe(25);
    expect(info.filingMonthLabel).toContain('December');
  });

  it('exports NRS TaxPro Max VAT/WHT CSV and neutralizes formula injection', () => {
    const csv = exportNrsTaxScheduleCsv([sampleInvoice]);
    expect(csv).toContain('InvoiceDate,InvoiceNumber,NRS_IRN,CustomerName,CustomerTIN');
    expect(csv).toContain("'+Formula Ltd");
    expect(csv).toContain('INV2026088-DEMO0001-20261205');
    expect(csv).toContain('15000.00');
    expect(csv).toContain('10000.00');
  });

  it('exports and restores workspace backup cleanly while ignoring unknown keys', () => {
    localStorage.setItem('invoiceHistory', JSON.stringify([sampleInvoice]));
    localStorage.setItem('invoiceapp_catalog_v1', JSON.stringify([{ id: 'c1', description: 'Logo', price: 50000 }]));

    const backup = buildWorkspaceBackup();
    expect(backup.app).toBe('InvoiceApp.ng');
    expect(Object.keys(backup.data)).toContain('invoiceHistory');
    expect(Object.keys(backup.data)).toContain('invoiceapp_catalog_v1');

    localStorage.clear();
    const tampered = { ...backup, data: { ...backup.data, maliciousKey: 'ignore-me' } };
    const { restoredKeys } = restoreWorkspaceBackup(JSON.stringify(tampered));

    expect(restoredKeys).toContain('invoiceHistory');
    expect(restoredKeys).toContain('invoiceapp_catalog_v1');
    expect(restoredKeys).not.toContain('maliciousKey');
    expect(localStorage.getItem('maliciousKey')).toBeNull();
    expect(JSON.parse(localStorage.getItem('invoiceHistory') || '[]')).toHaveLength(1);
  });

  it('rejects invalid backup files', () => {
    expect(() => restoreWorkspaceBackup(JSON.stringify({ app: 'OtherApp', data: {} }))).toThrow();
  });
});
