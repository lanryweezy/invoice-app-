import { describe, it, expect, beforeEach } from 'vitest';
import {
  getBalanceDue,
  detectChaserTone,
  buildPaymentChaserMessage,
  buildWhatsAppChaserUrl,
} from './paymentChaser';
import type { Invoice } from '../types';

const baseInvoice: Invoice = {
  invoiceNumber: 'INV-2027-015',
  issueDate: '2026-12-10',
  dueDate: '2026-12-20',
  currency: 'NGN',
  status: 'Sent',
  taxRate: 7.5,
  whtRate: 5,
  discountRate: 0,
  discountType: 'fixed',
  shippingAmount: 0,
  notes: '',
  terms: '',
  total: 500000,
  amountPaid: 300000,
  user: {
    name: 'Kolawole Engineering Ltd',
    email: 'billing@kolawole.ng',
    address: 'Lekki, Lagos',
    bankName: 'GTBank',
    accountNumber: '0123456789',
  },
  client: {
    name: 'Chief Adewale',
    email: 'adewale@client.ng',
    address: 'Abuja',
  },
  lineItems: [
    { id: '1', description: 'Solar Inverter Setup', quantity: 1, price: 500000 },
  ],
};

describe('paymentChaser', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('computes balance due accurately when a partial deposit is paid', () => {
    expect(getBalanceDue(baseInvoice)).toBe(200000);
    expect(getBalanceDue({ ...baseInvoice, amountPaid: 0 })).toBe(500000);
    expect(getBalanceDue({ ...baseInvoice, amountPaid: 600000 })).toBe(0);
  });

  it('detects overdue, due_today, and gentle tones from dueDate', () => {
    expect(detectChaserTone('2026-12-20', new Date('2026-12-27T12:00:00Z'))).toBe('overdue');
    expect(detectChaserTone('2026-12-27', new Date('2026-12-27T12:00:00Z'))).toBe('due_today');
    expect(detectChaserTone('2026-12-30', new Date('2026-12-27T12:00:00Z'))).toBe('gentle');
  });

  it('builds a polite Nigerian WhatsApp chaser message with balance, deposit breakdown, bank, and portal link', () => {
    const msg = buildPaymentChaserMessage(baseInvoice, 'overdue');
    expect(msg).toContain('Chief Adewale');
    expect(msg).toContain('INV-2027-015');
    expect(msg).toContain('NGN 200,000');
    expect(msg).toContain('Deposit Paid: NGN 300,000');
    expect(msg).toContain('GTBank - 0123456789');
    expect(msg).toContain('https://www.invoiceapp.ng/portal/');
  });

  it('returns an encoded wa.me URL', () => {
    const url = buildWhatsAppChaserUrl(baseInvoice, 'due_today');
    expect(url.startsWith('https://wa.me/?text=')).toBe(true);
    expect(decodeURIComponent(url)).toContain('due today');
  });
});
