import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'crypto';
import * as admin from 'firebase-admin';
import { authenticateRequest, ensureFirebaseAdmin, setCorsHeaders } from './_lib/auth';
import { calculateNigerianTaxes, type LineItemInput } from './_lib/invoiceEngine';
import {
  handleMcpJsonRpc,
  MCP_PROMPTS,
  MCP_PROTOCOL_VERSION,
  MCP_RESOURCES,
  MCP_TOOLS,
  SERVER_INFO,
  type JsonRpcRequest,
  type McpAccountDelegates,
} from './_lib/mcpCore';

function buildAccountDelegates(req: VercelRequest): McpAccountDelegates {
  return {
    listInvoices: async ({ status, limit }) => {
      const authInfo = await authenticateRequest(req);
      if (!authInfo) {
        return {
          ok: false,
          error: 'Authentication required. Pass your InvoiceApp API key in `Authorization: Bearer <token>` or `X-API-Key` header (generate one at https://www.invoiceapp.ng/cli).',
        };
      }
      const app = ensureFirebaseAdmin();
      if (!app) return { ok: false, error: 'Database unavailable.' };
      const db = admin.firestore();
      const limitVal = Math.min(50, Math.max(1, limit || 20));
      const snap = await db.collection('users').doc(authInfo.uid).collection('invoices').limit(limitVal).get();
      let list = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as Array<Record<string, unknown>>;
      if (status) {
        const target = status.toLowerCase();
        list = list.filter((i) => String(i.status || '').toLowerCase() === target);
      }
      return { ok: true, data: { count: list.length, invoices: list } };
    },

    createInvoice: async (args) => {
      const authInfo = await authenticateRequest(req);
      if (!authInfo) {
        return {
          ok: false,
          error: 'Authentication required. Pass your InvoiceApp API key in `Authorization: Bearer <token>` or `X-API-Key` header (generate one at https://www.invoiceapp.ng/cli).',
        };
      }
      const clientName = String(args.clientName || '').trim();
      const lineItems = args.lineItems as LineItemInput[] | undefined;
      if (!clientName || !Array.isArray(lineItems) || lineItems.length === 0) {
        return { ok: false, error: 'Required: clientName and non-empty lineItems array.' };
      }
      const app = ensureFirebaseAdmin();
      if (!app) return { ok: false, error: 'Database unavailable.' };
      const db = admin.firestore();

      const today = new Date().toISOString().slice(0, 10);
      const defaultDue = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
      const invoiceNumber =
        String(args.invoiceNumber || '').trim() ||
        `INV-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const totals = calculateNigerianTaxes({
        lineItems,
        vatRate: args.vatRate !== undefined ? Number(args.vatRate) : 7.5,
        whtRate: args.whtRate !== undefined ? Number(args.whtRate) : 0,
        currency: args.currency ? String(args.currency) : 'NGN',
      });
      const portalToken = crypto.randomBytes(9).toString('hex');
      const docId = invoiceNumber.replace(/[/\\]/g, '_');

      let savedUserProfile: Record<string, string> = {};
      try {
        const userDoc = await db.collection('users').doc(authInfo.uid).get();
        if (userDoc.exists && userDoc.data()?.invoiceUser) {
          savedUserProfile = userDoc.data()!.invoiceUser as Record<string, string>;
        }
      } catch {
        // Fallback to empty defaults
      }

      const record = {
        id: docId,
        invoiceNumber,
        issueDate: today,
        dueDate: args.dueDate ? String(args.dueDate) : defaultDue,
        currency: totals.currency,
        status: 'Sent',
        documentType: 'Tax Invoice',
        taxRate: totals.vatRate,
        whtRate: totals.whtRate,
        subtotal: totals.subtotal,
        tax: totals.vatAmount,
        whtAmount: totals.whtAmount,
        total: totals.total,
        amountPaid: 0,
        client: {
          name: clientName,
          email: args.clientEmail ? String(args.clientEmail) : '',
          tin: args.clientTin ? String(args.clientTin) : '',
          address: '',
        },
        user: {
          name: savedUserProfile.name || 'My Business',
          email: savedUserProfile.email || '',
          address: savedUserProfile.address || '',
          tin: savedUserProfile.tin || '',
          cacNumber: savedUserProfile.cacNumber || '',
          bankName: savedUserProfile.bankName || '',
          accountNumber: savedUserProfile.accountNumber || '',
        },
        lineItems: lineItems.map((li, idx) => ({
          id: `mcp-${Date.now()}-${idx}`,
          description: li.description,
          quantity: Number(li.quantity) || 1,
          price: Number(li.price) || 0,
          unitOfMeasure: li.unitOfMeasure || 'PCS',
          taxCategory: 'Standard',
        })),
        portalToken,
        createdVia: 'mcp',
        createdAt: new Date().toISOString(),
      };

      await db.collection('users').doc(authInfo.uid).collection('invoices').doc(docId).set(record, { merge: true });
      await db.collection('portalLinks').doc(portalToken).set({
        token: portalToken,
        invoiceNumber,
        invoice: record,
        createdAt: new Date().toISOString(),
        paymentConfirmedByClient: false,
      });

      return {
        ok: true,
        data: {
          invoice: record,
          totals,
          portalUrl: `https://www.invoiceapp.ng/portal/${portalToken}`,
        },
      };
    },
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') return res.status(204).end();

  if (req.method === 'GET') {
    return res.status(200).json({
      name: SERVER_INFO.name,
      version: SERVER_INFO.version,
      title: SERVER_INFO.title,
      protocolVersion: MCP_PROTOCOL_VERSION,
      transport: 'streamable-http',
      endpoint: 'https://www.invoiceapp.ng/api/mcp',
      documentation: 'https://www.invoiceapp.ng/docs',
      openapi: 'https://www.invoiceapp.ng/openapi.json',
      tools: MCP_TOOLS.map((t) => ({ name: t.name, description: t.description })),
      resources: MCP_RESOURCES.map((r) => ({ uri: r.uri, name: r.name })),
      prompts: MCP_PROMPTS.map((p) => ({ name: p.name, description: p.description })),
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Send JSON-RPC 2.0 POST requests to /api/mcp.' });
  }

  const delegates = buildAccountDelegates(req);
  const payload = req.body;

  if (Array.isArray(payload)) {
    const responses = [];
    for (const item of payload) {
      const result = await handleMcpJsonRpc(item as JsonRpcRequest, delegates);
      if (result.body !== null) responses.push(result.body);
    }
    if (responses.length === 0) return res.status(202).end();
    return res.status(200).json(responses);
  }

  const result = await handleMcpJsonRpc((payload || {}) as JsonRpcRequest, delegates);
  if (result.body === null) return res.status(result.status).end();
  return res.status(result.status).json(result.body);
}
