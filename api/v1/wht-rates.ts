import type { VercelRequest, VercelResponse } from '@vercel/node';
import { setCorsHeaders } from '../_lib/auth';
import { lookupNigeriaWhtRates } from '../_lib/invoiceEngine';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed. Use GET /api/v1/wht-rates.' });
  }

  const q = typeof req.query.q === 'string' ? req.query.q : undefined;
  const rates = lookupNigeriaWhtRates(q);

  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  return res.status(200).json({
    ok: true,
    jurisdiction: 'Nigeria',
    standardVatRate: 7.5,
    smallBusinessExemption: {
      annualTurnoverThresholdNgn: 25000000,
      monthlyTransactionThresholdNgn: 2000000,
      tinRequired: true,
    },
    count: rates.length,
    rates,
  });
}
