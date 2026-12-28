import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'crypto';
import * as admin from 'firebase-admin';
import { authenticateRequest, ensureFirebaseAdmin, setCorsHeaders } from '../_lib/auth';
import {
  calculateNigerianTaxes,
  generateNrsIrn,
  type LineItemInput,
} from '../_lib/invoiceEngine';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') return res.status(204).end();

  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use GET or POST /api/v1/invoices.' });
  }

  const authInfo = await authenticateRequest(req);
  if (!authInfo) {
    return res.status(401).json({
      error: 'Unauthorized. Pass your InvoiceApp API key in `X-API-Key` or `Authorization: Bearer <token>`. Generate a key at https://www.invoiceapp.ng/cli.',
    });
  }

  const app = ensureFirebaseAdmin();
  if (!app) {
    return res.status(503).json({ error: 'Database service unavailable' });
  }
  const db = admin.firestore();

  if (req.method === 'GET') {
    const limitParam = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
    const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : '';

    try {
      const snap = await db.collection('users').doc(authInfo.uid).collection('invoices').limit(limitParam).get();
      let invoices = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as Array<Record<string, unknown>>;

      if (statusFilter) {
        invoices = invoices.filter((inv) => String(inv.status || '').toLowerCase() === statusFilter);
      }

      invoices.sort((a, b) => String(b.issueDate || '').localeCompare(String(a.issueDate || '')));
      return res.status(200).json({
        ok: true,
        count: invoices.length,
        invoices,
      });
    } catch (err) {
      console.error('[api/v1/invoices] GET failed:', err);
      return res.status(500).json({ error: 'Failed to list invoices' });
    }
  }

  // POST /api/v1/invoices — create and store a structured Nigerian invoice
  const body = (req.body || {}) as {
    invoiceNumber?: string;
    issueDate?: string;
    dueDate?: string;
    currency?: string;
    status?: 'Draft' | 'Sent' | 'Paid' | 'Overdue';
    documentType?: 'Tax Invoice' | 'Pro-forma' | 'Quote' | 'Receipt';
    taxRate?: number;
    whtRate?: number;
    discountRate?: number;
    discountType?: 'percentage' | 'fixed';
    shippingAmount?: number;
    amountPaid?: number;
    notes?: string;
    terms?: string;
    user?: { name?: string; email?: string; address?: string; tin?: string; cacNumber?: string; bankName?: string; accountNumber?: string; paymentLink?: string };
    client?: { name: string; email?: string; address?: string; tin?: string; cacNumber?: string };
    lineItems?: LineItemInput[];
    createPortalLink?: boolean;
  };

  if (!body.client?.name || !Array.isArray(body.lineItems) || body.lineItems.length === 0) {
    return res.status(400).json({
      error: 'Required fields: `client.name` and non-empty `lineItems` array.',
    });
  }

  const today = new Date().toISOString().slice(0, 10);
  const defaultDue = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const invoiceNumber =
    (body.invoiceNumber || '').trim() ||
    `INV-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  const totals = calculateNigerianTaxes({
    lineItems: body.lineItems,
    vatRate: body.taxRate !== undefined ? body.taxRate : 7.5,
    whtRate: body.whtRate || 0,
    discountRate: body.discountRate || 0,
    discountType: body.discountType || 'percentage',
    shippingAmount: body.shippingAmount || 0,
    amountPaid: body.amountPaid || 0,
    currency: body.currency || 'NGN',
  });

  // Hydrate missing supplier info from user's saved Firestore profile if available
  let savedUserProfile: Record<string, string> = {};
  try {
    const userDoc = await db.collection('users').doc(authInfo.uid).get();
    if (userDoc.exists && userDoc.data()?.invoiceUser) {
      savedUserProfile = userDoc.data()!.invoiceUser as Record<string, string>;
    }
  } catch {
    // Non-blocking fallback
  }

  const portalToken = body.createPortalLink !== false ? crypto.randomBytes(9).toString('hex') : undefined;
  const docId = invoiceNumber.replace(/[/\\]/g, '_');

  const invoiceRecord = {
    id: docId,
    invoiceNumber,
    issueDate: body.issueDate || today,
    dueDate: body.dueDate || defaultDue,
    currency: totals.currency,
    status: body.status || 'Sent',
    documentType: body.documentType || 'Tax Invoice',
    taxRate: totals.vatRate,
    whtRate: totals.whtRate,
    discountRate: body.discountRate || 0,
    discountType: body.discountType || 'percentage',
    shippingAmount: totals.shippingAmount,
    subtotal: totals.subtotal,
    discountAmount: totals.discountAmount,
    tax: totals.vatAmount,
    whtAmount: totals.whtAmount,
    total: totals.total,
    amountPaid: totals.amountPaid,
    notes: body.notes || '',
    terms: body.terms || '',
    user: {
      name: body.user?.name || savedUserProfile.name || 'My Business',
      email: body.user?.email || savedUserProfile.email || '',
      address: body.user?.address || savedUserProfile.address || '',
      tin: body.user?.tin || savedUserProfile.tin || '',
      cacNumber: body.user?.cacNumber || savedUserProfile.cacNumber || '',
      bankName: body.user?.bankName || savedUserProfile.bankName || '',
      accountNumber: body.user?.accountNumber || savedUserProfile.accountNumber || '',
      paymentLink: body.user?.paymentLink || savedUserProfile.paymentLink || '',
    },
    client: {
      name: body.client.name,
      email: body.client.email || '',
      address: body.client.address || '',
      tin: body.client.tin || '',
      cacNumber: body.client.cacNumber || '',
    },
    lineItems: body.lineItems.map((li, idx) => ({
      id: `api-${Date.now()}-${idx}`,
      description: li.description,
      quantity: Number(li.quantity) || 1,
      price: Number(li.price) || 0,
      unitOfMeasure: li.unitOfMeasure || 'PCS',
      taxCategory: li.taxCategory || 'Standard',
      ...(li.hsnCode ? { hsnCode: li.hsnCode } : {}),
    })),
    nrsIrnPreview: generateNrsIrn(invoiceNumber, 'DEMO0001', body.issueDate || today),
    ...(portalToken ? { portalToken } : {}),
    createdVia: 'api-v1',
    createdAt: new Date().toISOString(),
  };

  try {
    await db.collection('users').doc(authInfo.uid).collection('invoices').doc(docId).set(invoiceRecord, { merge: true });

    if (portalToken) {
      await db.collection('portalLinks').doc(portalToken).set({
        token: portalToken,
        invoiceNumber,
        invoice: invoiceRecord,
        createdAt: new Date().toISOString(),
        paymentConfirmedByClient: false,
      });
    }

    return res.status(201).json({
      ok: true,
      invoice: invoiceRecord,
      totals,
      portalUrl: portalToken ? `https://www.invoiceapp.ng/portal/${portalToken}` : null,
    });
  } catch (err) {
    console.error('[api/v1/invoices] POST failed:', err);
    return res.status(500).json({ error: 'Failed to save invoice' });
  }
}
