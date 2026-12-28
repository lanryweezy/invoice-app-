import type { VercelRequest, VercelResponse } from '@vercel/node';
import { setCorsHeaders } from '../_lib/auth';
import { calculateNigerianTaxes, type TaxCalculationInput } from '../_lib/invoiceEngine';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST /api/v1/calculate.' });
  }

  const body = (req.body || {}) as TaxCalculationInput;
  const hasLineItems = Array.isArray(body.lineItems) && body.lineItems.length > 0;
  const hasSubtotal = body.subtotal !== undefined && !Number.isNaN(Number(body.subtotal));

  if (!hasLineItems && !hasSubtotal) {
    return res.status(400).json({
      error: 'Provide either numeric `subtotal` or non-empty `lineItems` array.',
      example: {
        subtotal: 500000,
        vatRate: 7.5,
        whtRate: 5,
        amountPaid: 250000,
        currency: 'NGN',
      },
    });
  }

  const result = calculateNigerianTaxes(body);
  return res.status(200).json({
    ok: true,
    data: result,
  });
}
