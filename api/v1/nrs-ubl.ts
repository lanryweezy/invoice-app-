import type { VercelRequest, VercelResponse } from '@vercel/node';
import { setCorsHeaders } from '../_lib/auth';
import {
  buildNrsUblPayload,
  validateNigerianTin,
  validateNrsIrn,
  type NrsUblInput,
} from '../_lib/invoiceEngine';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST /api/v1/nrs-ubl.' });
  }

  const body = (req.body || {}) as Partial<NrsUblInput>;
  if (!body.invoiceNumber || !body.supplier?.name || !body.supplier?.tin || !body.customer?.name) {
    return res.status(400).json({
      error: 'Required fields: invoiceNumber, supplier.name, supplier.tin, customer.name, and lineItems.',
    });
  }

  if (!Array.isArray(body.lineItems) || body.lineItems.length === 0) {
    return res.status(400).json({ error: 'At least one line item is required in `lineItems`.' });
  }

  const supplierTinCheck = validateNigerianTin(body.supplier.tin);
  const customerTinCheck = body.customer.tin ? validateNigerianTin(body.customer.tin) : null;

  const ubl = buildNrsUblPayload({
    businessId: body.businessId,
    serviceId: body.serviceId,
    invoiceNumber: body.invoiceNumber,
    issueDate: body.issueDate,
    dueDate: body.dueDate,
    invoiceTypeCode: body.invoiceTypeCode,
    invoiceKind: body.invoiceKind,
    currency: body.currency,
    vatRate: body.vatRate,
    whtRate: body.whtRate,
    supplier: body.supplier,
    customer: body.customer,
    lineItems: body.lineItems,
    notes: body.notes,
  });

  return res.status(200).json({
    ok: true,
    validation: {
      supplierTin: supplierTinCheck,
      customerTin: customerTinCheck,
      irnValid: validateNrsIrn(ubl.irn),
    },
    ubl,
  });
}
