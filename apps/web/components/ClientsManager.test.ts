import { describe, it, expect } from 'vitest';
import { buildClientLedger, buildClientStatementText } from './ClientsManager';
import type { Client, Invoice } from '../types';

const makeInv = (overrides: Partial<Invoice>): Invoice => ({
  invoiceNumber: 'INV-1',
  issueDate: '2026-12-01',
  dueDate: '2026-12-10',
  currency: 'NGN',
  status: 'Sent',
  taxRate: 7.5,
  whtRate: 0,
  discountRate: 0,
  discountType: 'fixed',
  shippingAmount: 0,
  notes: '',
  terms: '',
  total: 100000,
  user: { name: 'Street Heart Ltd', email: 'a@b.ng', address: 'Lagos', bankName: 'GTBank', accountNumber: '0123456789' },
  client: { name: 'Dangote Cement', email: 'ap@dangote.ng', address: 'Lagos', tin: '12345678-0001' },
  lineItems: [{ id: '1', description: 'Work', quantity: 1, price: 100000 }],
  ...overrides,
});

describe('ClientsManager ledger & statement', () => {
  it('rolls up saved clients and invoice history accurately including partial deposits', () => {
    const saved: Client[] = [
      { name: 'Dangote Cement', email: 'ap@dangote.ng', address: 'Lagos', tin: '12345678-0001' },
      { name: 'Zero Balance Client', email: 'z@b.ng', address: 'Abuja' },
    ];
    const invoices: Invoice[] = [
      makeInv({ invoiceNumber: 'INV-10', status: 'Sent', total: 200000, amountPaid: 50000 }),
      makeInv({ invoiceNumber: 'INV-11', status: 'Paid', total: 100000 }),
      makeInv({
        invoiceNumber: 'INV-12',
        status: 'Sent',
        total: 80000,
        client: { name: 'Unsaved Client Ltd', email: 'u@c.ng', address: 'Kano' },
      }),
    ];

    const ledger = buildClientLedger(saved, invoices);
    expect(ledger).toHaveLength(3);
    // Sorted by balanceDue descending
    expect(ledger[0].client.name).toBe('Dangote Cement');
    expect(ledger[0].totalBilled).toBe(300000);
    expect(ledger[0].totalPaid).toBe(150000);
    expect(ledger[0].balanceDue).toBe(150000);
    expect(ledger[0].unpaidInvoices).toHaveLength(1);

    expect(ledger[1].client.name).toBe('Unsaved Client Ltd');
    expect(ledger[1].isSaved).toBe(false);
    expect(ledger[1].balanceDue).toBe(80000);

    expect(ledger[2].client.name).toBe('Zero Balance Client');
    expect(ledger[2].balanceDue).toBe(0);
  });

  it('builds a clean WhatsApp Statement of Account with bank transfer details', () => {
    const ledger = buildClientLedger([], [makeInv({ invoiceNumber: 'INV-55', total: 250000, amountPaid: 100000 })]);
    const text = buildClientStatementText(ledger[0], {
      name: 'Street Heart Ltd',
      bankName: 'Moniepoint MFB',
      accountNumber: '8012345678',
    });

    expect(text).toContain('Statement of Account - Dangote Cement');
    expect(text).toContain('#INV-55');
    expect(text).toContain('NGN 150,000');
    expect(text).toContain('Moniepoint MFB');
    expect(text).toContain('8012345678');
  });
});
