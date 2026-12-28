import type { Invoice } from '../types';
import { numberFormatter } from './formatters';
import { createPortalLink } from './portalLinks';

export type ChaserTone = 'gentle' | 'due_today' | 'overdue';

export function getBalanceDue(invoice: Invoice): number {
  const total = Number(invoice.total) || 0;
  const paid = Math.max(0, Number(invoice.amountPaid) || 0);
  return Math.max(0, Math.round((total - paid) * 100) / 100);
}

export function detectChaserTone(dueDate?: string, referenceDate: Date = new Date()): ChaserTone {
  if (!dueDate) return 'gentle';
  const dueMs = Date.parse(dueDate);
  if (Number.isNaN(dueMs)) return 'gentle';

  const todayStart = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate()).getTime();
  const dueStart = new Date(new Date(dueMs).getFullYear(), new Date(dueMs).getMonth(), new Date(dueMs).getDate()).getTime();
  const diffDays = Math.round((todayStart - dueStart) / (24 * 60 * 60 * 1000));

  if (diffDays > 0) return 'overdue';
  if (diffDays === 0) return 'due_today';
  return 'gentle';
}

export function buildPaymentChaserMessage(invoice: Invoice, tone?: ChaserTone): string {
  const resolvedTone = tone || detectChaserTone(invoice.dueDate);
  const clientName = invoice.client?.name ? ` ${invoice.client.name}` : '';
  const senderName = invoice.user?.name || 'our team';
  const balance = getBalanceDue(invoice);
  const amountFormatted = `${invoice.currency || 'NGN'} ${numberFormatter.format(balance)}`;
  const portalUrl = createPortalLink(invoice);

  const lines: string[] = [];

  if (resolvedTone === 'overdue') {
    lines.push(`Good day${clientName},`);
    lines.push(
      `Following up politely on Invoice #${invoice.invoiceNumber} from ${senderName}, which was due on ${invoice.dueDate || 'the agreed date'}.`
    );
    lines.push(`Outstanding Balance: ${amountFormatted}`);
    lines.push('Kindly let us know when transfer will be completed so we can update your account and issue your receipt.');
  } else if (resolvedTone === 'due_today') {
    lines.push(`Good day${clientName},`);
    lines.push(
      `Quick reminder that Invoice #${invoice.invoiceNumber} from ${senderName} is due today (${invoice.dueDate}).`
    );
    lines.push(`Amount Due: ${amountFormatted}`);
  } else {
    lines.push(`Hello${clientName},`);
    lines.push(
      `Hope business is going well. Just checking in regarding Invoice #${invoice.invoiceNumber} from ${senderName}${invoice.dueDate ? ` (due ${invoice.dueDate})` : ''}.`
    );
    lines.push(`Amount Due: ${amountFormatted}`);
  }

  if (invoice.amountPaid && invoice.amountPaid > 0 && (invoice.total || 0) > invoice.amountPaid) {
    lines.push(
      `(Total: ${invoice.currency} ${numberFormatter.format(invoice.total || 0)} | Deposit Paid: ${invoice.currency} ${numberFormatter.format(invoice.amountPaid)})`
    );
  }

  if (invoice.user?.bankName && invoice.user?.accountNumber) {
    lines.push(`Bank Transfer: ${invoice.user.bankName} - ${invoice.user.accountNumber} (${senderName})`);
  }

  lines.push(`View invoice & confirm payment: ${portalUrl}`);
  lines.push('Thank you for your business.');

  return lines.join('\n');
}

export function buildWhatsAppChaserUrl(invoice: Invoice, tone?: ChaserTone): string {
  const text = encodeURIComponent(buildPaymentChaserMessage(invoice, tone));
  return `https://wa.me/?text=${text}`;
}
