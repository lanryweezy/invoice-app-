import type { Invoice } from '../types';

export interface IntegrationConfig {
  id: string;
  enabled: boolean;
  updatedAt: string;
  lastTestedAt?: string;
  lastTestStatus?: 'ok' | 'error';
  fields: Record<string, string>;
  events?: string[];
}

export type IntegrationConfigMap = Record<string, IntegrationConfig>;

const LOCAL_STORAGE_KEY = 'invoiceapp_integration_configs_v1';

export function loadLocalIntegrationConfigs(): IntegrationConfigMap {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as IntegrationConfigMap) : {};
  } catch {
    return {};
  }
}

export function saveLocalIntegrationConfigs(configs: IntegrationConfigMap): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(configs));
  } catch {
    // Ignore storage quota errors
  }
}

function escapeCsvCell(value: string | number | undefined): string {
  let str = String(value ?? '');
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Generates a QuickBooks Online compatible Invoice CSV export.
 */
export function exportQuickBooksCsv(invoices: Invoice[]): string {
  const header = [
    '*InvoiceNo',
    '*Customer',
    '*InvoiceDate',
    '*DueDate',
    'Item(Product/Service)',
    'ItemDescription',
    'ItemQuantity',
    'ItemRate',
    '*ItemAmount',
    'TaxAmount',
    'Currency',
    'Status',
  ].join(',');

  const rows: string[] = [header];
  for (const inv of invoices) {
    const items = inv.lineItems?.length
      ? inv.lineItems
      : [{ description: 'Invoice Total', quantity: 1, price: inv.total || 0 }];
    items.forEach((item, idx) => {
      const qty = Number(item.quantity) || 1;
      const rate = Number(item.price) || 0;
      const amount = Math.round(qty * rate * 100) / 100;
      rows.push(
        [
          escapeCsvCell(inv.invoiceNumber),
          escapeCsvCell(inv.client?.name || 'Customer'),
          escapeCsvCell(inv.issueDate),
          escapeCsvCell(inv.dueDate),
          escapeCsvCell(item.description.slice(0, 60)),
          escapeCsvCell(item.description),
          qty,
          rate,
          amount,
          idx === 0 ? inv.tax || 0 : 0,
          escapeCsvCell(inv.currency || 'NGN'),
          escapeCsvCell(inv.status),
        ].join(',')
      );
    });
  }
  return rows.join('\n');
}

/**
 * Generates a Xero-compatible Sales Invoice CSV export.
 */
export function exportXeroCsv(invoices: Invoice[]): string {
  const header = [
    '*ContactName',
    'EmailAddress',
    '*InvoiceNumber',
    'Reference',
    '*InvoiceDate',
    '*DueDate',
    '*Description',
    '*Quantity',
    '*UnitAmount',
    '*AccountCode',
    '*TaxType',
    'Currency',
  ].join(',');

  const rows: string[] = [header];
  for (const inv of invoices) {
    const items = inv.lineItems?.length
      ? inv.lineItems
      : [{ description: 'Invoice Total', quantity: 1, price: inv.total || 0 }];
    for (const item of items) {
      rows.push(
        [
          escapeCsvCell(inv.client?.name || 'Customer'),
          escapeCsvCell(inv.client?.email || ''),
          escapeCsvCell(inv.invoiceNumber),
          escapeCsvCell(inv.nrsIrn || inv.invoiceNumber),
          escapeCsvCell(inv.issueDate),
          escapeCsvCell(inv.dueDate),
          escapeCsvCell(item.description),
          Number(item.quantity) || 1,
          Number(item.price) || 0,
          '200',
          inv.taxRate > 0 ? 'Output VAT (7.5%)' : 'Tax Exempt',
          escapeCsvCell(inv.currency || 'NGN'),
        ].join(',')
      );
    }
  }
  return rows.join('\n');
}

export function triggerCsvDownload(csvContent: string, filename: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function sendTestWebhook(params: {
  url: string;
  provider: string;
  secret?: string;
  idToken: string;
}): Promise<{ success: boolean; statusCode?: number; latencyMs?: number; message?: string; error?: string }> {
  const response = await fetch('/api/webhook-test', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.idToken}`,
    },
    body: JSON.stringify({
      url: params.url,
      provider: params.provider,
      secret: params.secret,
      event: 'invoice.test',
    }),
  });

  const data = await response.json().catch(() => ({ error: response.statusText }));
  if (!response.ok) {
    throw new Error(data.error || `Webhook test failed (${response.status})`);
  }
  return data;
}

const WEBHOOK_PROVIDERS = ['webhooks', 'zapier', 'slack'] as const;

/**
 * Dispatches a live invoice lifecycle event to all enabled webhook integrations
 * (Custom Webhooks, Zapier/Make, Slack) subscribed to `eventName`.
 * Runs asynchronously in the background and never blocks UI actions.
 */
export async function dispatchIntegrationEvent(
  eventName: 'invoice.created' | 'invoice.sent' | 'invoice.paid' | 'nrs.cleared',
  invoice: Invoice,
  idToken: string | null | undefined
): Promise<number> {
  if (!idToken) return 0;
  const configs = loadLocalIntegrationConfigs();
  const targets = WEBHOOK_PROVIDERS
    .map((id) => configs[id])
    .filter(
      (cfg): cfg is IntegrationConfig =>
        Boolean(
          cfg &&
            cfg.enabled &&
            cfg.fields?.webhookUrl &&
            (!cfg.events || cfg.events.length === 0 || cfg.events.includes(eventName))
        )
    );

  if (targets.length === 0) return 0;

  const invoiceData = {
    invoiceNumber: invoice.invoiceNumber,
    status: invoice.status,
    currency: invoice.currency,
    subtotal: invoice.subtotal || 0,
    vat: invoice.tax || 0,
    total: invoice.total || 0,
    amountPaid: invoice.amountPaid || 0,
    clientName: invoice.client?.name || '',
    clientEmail: invoice.client?.email || '',
    dueDate: invoice.dueDate,
    nrsIrn: invoice.nrsIrn || null,
    nrsCsid: invoice.nrsCsid || null,
  };

  const results = await Promise.allSettled(
    targets.map((cfg) =>
      fetch('/api/webhook-test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          url: cfg.fields.webhookUrl,
          provider: cfg.id,
          secret: cfg.fields.signingSecret,
          event: eventName,
          invoiceData,
        }),
      })
    )
  );

  return results.filter((r) => r.status === 'fulfilled' && r.value.ok).length;
}
