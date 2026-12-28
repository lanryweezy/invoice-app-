import type { Invoice } from '../types';
import { getTodayISODate } from './date';

export interface VatDeadlineInfo {
  dueDateLabel: string;
  dueIsoDate: string;
  daysRemaining: number;
  filingMonthLabel: string;
}

/**
 * Nigerian NRS statutory VAT remittance is due on or before the 21st day
 * of the month following the month of transaction.
 */
export function getNigerianVatDeadline(now: Date = new Date()): VatDeadlineInfo {
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();

  // If today is on or before the 21st, the upcoming deadline is the 21st of this month (for last month's VAT).
  // Otherwise, it's the 21st of next month (for this month's VAT).
  const targetDue = day <= 21 ? new Date(year, month, 21) : new Date(year, month + 1, 21);
  const filingMonthDate = new Date(targetDue.getFullYear(), targetDue.getMonth() - 1, 1);

  const todayMidnight = new Date(year, month, day).getTime();
  const daysRemaining = Math.max(0, Math.round((targetDue.getTime() - todayMidnight) / 86400000));

  const pad = (n: number) => String(n).padStart(2, '0');
  const dueIsoDate = `${targetDue.getFullYear()}-${pad(targetDue.getMonth() + 1)}-${pad(targetDue.getDate())}`;

  return {
    dueDateLabel: targetDue.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }),
    dueIsoDate,
    daysRemaining,
    filingMonthLabel: filingMonthDate.toLocaleDateString('en-NG', { month: 'long', year: 'numeric' }),
  };
}

function escapeCsvCell(value: string | number | undefined | null): string {
  let sanitized = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(sanitized)) {
    sanitized = `'${sanitized}`;
  }
  if (sanitized.includes(',') || sanitized.includes('"') || sanitized.includes('\n')) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

/**
 * Generates an NRS TaxPro Max compatible Output VAT & WHT Schedule CSV.
 */
export function exportNrsTaxScheduleCsv(invoices: Invoice[]): string {
  const header = [
    'InvoiceDate',
    'InvoiceNumber',
    'NRS_IRN',
    'CustomerName',
    'CustomerTIN',
    'Currency',
    'TaxableAmount',
    'VAT_Rate_Pct',
    'Output_VAT',
    'WHT_Rate_Pct',
    'WHT_Credit',
    'GrossTotal',
    'Status',
  ].join(',');

  const rows = invoices.map((inv) => {
    const subtotal = Number(inv.subtotal) || inv.lineItems.reduce((s, li) => s + (Number(li.quantity) || 0) * (Number(li.price) || 0), 0);
    const vat = Number(inv.tax) || 0;
    const wht = Number(inv.whtAmount) || 0;
    const total = Number(inv.total) || 0;
    return [
      escapeCsvCell(inv.issueDate),
      escapeCsvCell(inv.invoiceNumber),
      escapeCsvCell(inv.nrsIrn || ''),
      escapeCsvCell(inv.client?.name || ''),
      escapeCsvCell(inv.client?.tin || ''),
      escapeCsvCell(inv.currency || 'NGN'),
      subtotal.toFixed(2),
      Number(inv.taxRate || 0).toFixed(2),
      vat.toFixed(2),
      Number(inv.whtRate || 0).toFixed(2),
      wht.toFixed(2),
      total.toFixed(2),
      escapeCsvCell(inv.status),
    ].join(',');
  });

  return [header, ...rows].join('\n');
}

const BACKUP_KEYS = [
  'invoiceHistory',
  'invoiceSavedClients',
  'invoiceBusinessProfiles',
  'invoiceRecurring',
  'invoiceapp_catalog_v1',
  'invoiceapp_expenses',
  'invoiceapp_receipts',
  'invoiceUser',
] as const;

export interface WorkspaceBackupPayload {
  version: 1;
  exportedAt: string;
  app: 'InvoiceApp.ng';
  data: Record<string, unknown>;
}

export function buildWorkspaceBackup(): WorkspaceBackupPayload {
  const data: Record<string, unknown> = {};
  for (const key of BACKUP_KEYS) {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        data[key] = JSON.parse(raw);
      }
    } catch {
      // Skip corrupted local keys
    }
  }
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    app: 'InvoiceApp.ng',
    data,
  };
}

export function restoreWorkspaceBackup(rawJson: string): { restoredKeys: string[] } {
  const parsed = JSON.parse(rawJson) as Partial<WorkspaceBackupPayload>;
  if (!parsed || parsed.app !== 'InvoiceApp.ng' || !parsed.data || typeof parsed.data !== 'object') {
    throw new Error('Invalid InvoiceApp backup file.');
  }

  const allowed = new Set<string>(BACKUP_KEYS);
  const restoredKeys: string[] = [];

  for (const [key, value] of Object.entries(parsed.data)) {
    if (!allowed.has(key)) continue;
    localStorage.setItem(key, JSON.stringify(value));
    restoredKeys.push(key);
  }

  if (restoredKeys.length === 0) {
    throw new Error('Backup file contained no recognizable InvoiceApp data.');
  }

  return { restoredKeys };
}

export function downloadJsonFile(payload: unknown, filenamePrefix: string): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filenamePrefix}_${getTodayISODate()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
