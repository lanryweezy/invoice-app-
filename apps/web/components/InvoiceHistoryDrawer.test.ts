import { describe, it, expect } from 'vitest';
import { isInvoiceOverdue } from './InvoiceHistoryDrawer';
import type { Invoice } from '../types';

const makeInv = (overrides: Partial<Invoice> = {}): Invoice => ({
  invoiceNumber: 'INV-100',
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
  user: { name: 'Biz', email: 'a@b.ng', address: 'Lagos', bankName: 'GTBank', accountNumber: '0123456789' },
  client: { name: 'Client', email: 'c@d.ng', address: 'Abuja' },
  lineItems: [{ id: '1', description: 'Service', quantity: 1, price: 100000 }],
  ...overrides,
});

describe('isInvoiceOverdue', () => {
  const refNow = Date.parse('2026-12-20T12:00:00Z');

  it('marks unpaid past-due invoices as overdue', () => {
    expect(isInvoiceOverdue(makeInv({ status: 'Sent', dueDate: '2026-12-10' }), refNow)).toBe(true);
    expect(isInvoiceOverdue(makeInv({ status: 'Draft', dueDate: '2026-12-15' }), refNow)).toBe(true);
  });

  it('never marks Paid invoices as overdue even when past due date', () => {
    expect(isInvoiceOverdue(makeInv({ status: 'Paid', dueDate: '2026-12-01' }), refNow)).toBe(false);
  });

  it('does not mark future-dated unpaid invoices as overdue', () => {
    expect(isInvoiceOverdue(makeInv({ status: 'Sent', dueDate: '2026-12-28' }), refNow)).toBe(false);
  });
});
