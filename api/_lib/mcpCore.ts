import {
  amountToWords,
  buildEditorAndWhatsAppLinks,
  buildNrsUblPayload,
  calculateNigerianTaxes,
  generateNrsIrn,
  lookupNigeriaWhtRates,
  validateNigerianTin,
  validateNrsIrn,
  type LineItemInput,
} from './invoiceEngine';

export const MCP_PROTOCOL_VERSION = '2025-03-26';
export const SERVER_INFO = {
  name: 'invoiceapp-nigeria-mcp',
  version: '1.0.0',
  title: 'InvoiceApp.ng — Nigerian Invoicing, Tax & NRS MBS MCP Server',
};

export const MCP_TOOLS = [
  {
    name: 'calculate_nigerian_invoice_tax',
    description:
      'Calculate Nigerian invoice totals including 7.5% VAT (exclusive or inclusive), Withholding Tax (2%/5%/10% WHT deducted on pre-VAT net subtotal), mobilization deposits, Balance Due, and legal Amount in Words.',
    inputSchema: {
      type: 'object',
      properties: {
        subtotal: { type: 'number', description: 'Invoice subtotal amount before VAT (or VAT-inclusive total if vatInclusive=true).' },
        lineItems: {
          type: 'array',
          description: 'Optional itemized line items (overrides subtotal if provided).',
          items: {
            type: 'object',
            properties: {
              description: { type: 'string' },
              quantity: { type: 'number' },
              price: { type: 'number' },
            },
            required: ['description', 'quantity', 'price'],
          },
        },
        vatRate: { type: 'number', description: 'VAT rate percentage (defaults to 7.5 for Nigeria).' },
        whtRate: { type: 'number', description: 'Withholding Tax percentage (0, 2, 5, or 10).' },
        discountRate: { type: 'number', description: 'Discount value (% or fixed).' },
        discountType: { type: 'string', enum: ['percentage', 'fixed'] },
        shippingAmount: { type: 'number' },
        amountPaid: { type: 'number', description: 'Upfront deposit or partial payment already received.' },
        vatInclusive: { type: 'boolean', description: 'Set true if subtotal already includes VAT.' },
        currency: { type: 'string', description: 'NGN, USD, GBP, or EUR (default NGN).' },
      },
    },
  },
  {
    name: 'convert_amount_to_words',
    description: 'Convert a numeric monetary amount into formal Nigerian legal wording (Naira & Kobo, Dollars & Cents, Pounds & Pence, or Euros & Cents) for invoices, cheques, and receipts.',
    inputSchema: {
      type: 'object',
      properties: {
        amount: { type: 'number', description: 'Numeric amount to convert.' },
        currency: { type: 'string', description: 'Currency code: NGN, USD, GBP, or EUR (default NGN).' },
      },
      required: ['amount'],
    },
  },
  {
    name: 'validate_nigerian_tin_and_irn',
    description: 'Validate Nigerian Tax Identification Number (TIN) formatting and generate or validate an NRS Merchant-Buyer Solution (MBS) Invoice Reference Number (IRN) and QR payload.',
    inputSchema: {
      type: 'object',
      properties: {
        tin: { type: 'string', description: 'Nigerian TIN (e.g. 12345678-0001 or 10-digit JTB TIN).' },
        invoiceNumber: { type: 'string', description: 'Invoice number to generate an NRS IRN (e.g. INV-2026-042).' },
        serviceId: { type: 'string', description: 'NRS Service ID (default DEMO0001).' },
        issueDate: { type: 'string', description: 'Issue date in YYYY-MM-DD format.' },
        irn: { type: 'string', description: 'Optional existing IRN to validate.' },
      },
    },
  },
  {
    name: 'generate_nrs_ubl_invoice',
    description: 'Build a structured Nigeria Revenue Service (NRS) MBS UBL 2.1 JSON payload for a Commercial Invoice (type 380) or Credit Note (type 381), complete with IRN, QR payload, and Amount in Words.',
    inputSchema: {
      type: 'object',
      properties: {
        invoiceNumber: { type: 'string' },
        issueDate: { type: 'string' },
        dueDate: { type: 'string' },
        invoiceTypeCode: { type: 'string', enum: ['380', '381', '384', '389'] },
        invoiceKind: { type: 'string', enum: ['B2B', 'B2C', 'B2G'] },
        currency: { type: 'string' },
        vatRate: { type: 'number' },
        whtRate: { type: 'number' },
        serviceId: { type: 'string' },
        supplier: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            tin: { type: 'string' },
            email: { type: 'string' },
            address: { type: 'string' },
          },
          required: ['name', 'tin'],
        },
        customer: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            tin: { type: 'string' },
            email: { type: 'string' },
            address: { type: 'string' },
          },
          required: ['name'],
        },
        lineItems: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              description: { type: 'string' },
              quantity: { type: 'number' },
              price: { type: 'number' },
              unitOfMeasure: { type: 'string' },
              hsnCode: { type: 'string' },
            },
            required: ['description', 'quantity', 'price'],
          },
        },
      },
      required: ['invoiceNumber', 'supplier', 'customer', 'lineItems'],
    },
  },
  {
    name: 'lookup_nigeria_wht_rates',
    description: 'Search Nigeria resident and non-resident Withholding Tax (WHT) rates (2%, 5%, 10%, and NGN 25M small business exemption) by transaction or service category.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Optional keyword filter (e.g. construction, consultancy, rent, supply, small business).' },
      },
    },
  },
  {
    name: 'create_invoice_link',
    description: 'Generate a pre-filled InvoiceApp.ng Editor URL and a ready-to-send WhatsApp message link for a Nigerian Tax Invoice, Pro-forma, Quote, or Payment Receipt.',
    inputSchema: {
      type: 'object',
      properties: {
        subtotal: { type: 'number' },
        whtRate: { type: 'number' },
        currency: { type: 'string' },
        description: { type: 'string' },
        docType: { type: 'string', enum: ['Tax Invoice', 'Pro-forma', 'Quote', 'Receipt'] },
        clientName: { type: 'string' },
        businessName: { type: 'string' },
      },
      required: ['subtotal'],
    },
  },
  {
    name: 'list_user_invoices',
    description: 'List saved invoices from the authenticated user’s InvoiceApp.ng cloud account (requires Authorization: Bearer <API_KEY> or X-API-Key header).',
    inputSchema: {
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['Draft', 'Sent', 'Paid', 'Overdue'] },
        limit: { type: 'number', description: 'Max number of invoices to return (1-50, default 20).' },
      },
    },
  },
  {
    name: 'create_user_invoice',
    description: 'Create and save a live invoice + Client Portal link in the authenticated user’s InvoiceApp.ng account (requires Authorization: Bearer <API_KEY> or X-API-Key header).',
    inputSchema: {
      type: 'object',
      properties: {
        invoiceNumber: { type: 'string' },
        clientName: { type: 'string' },
        clientEmail: { type: 'string' },
        clientTin: { type: 'string' },
        currency: { type: 'string' },
        vatRate: { type: 'number' },
        whtRate: { type: 'number' },
        dueDate: { type: 'string' },
        lineItems: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              description: { type: 'string' },
              quantity: { type: 'number' },
              price: { type: 'number' },
            },
            required: ['description', 'quantity', 'price'],
          },
        },
      },
      required: ['clientName', 'lineItems'],
    },
  },
];

export const MCP_RESOURCES = [
  {
    uri: 'invoiceapp://nigeria/wht-rates',
    name: 'Nigeria Withholding Tax (WHT) Rates Schedule',
    description: 'Structured JSON of Nigerian resident/non-resident WHT rates and NGN 25M small business exemption rules.',
    mimeType: 'application/json',
  },
  {
    uri: 'invoiceapp://nigeria/vat-rules',
    name: 'Nigeria VAT (7.5%) & Monthly TaxPro Max Rules',
    description: 'Standard 7.5% VAT rules, exemptions, Input/Output VAT, and statutory 21st remittance deadline.',
    mimeType: 'application/json',
  },
  {
    uri: 'invoiceapp://nigeria/nrs-mbs-spec',
    name: 'Nigeria NRS MBS E-Invoicing Specification Summary',
    description: 'UBL 2.1 Invoice Type Codes (380, 381), IRN format, QR payload structure, and B2B/B2C clearance summary.',
    mimeType: 'application/json',
  },
];

export const MCP_PROMPTS = [
  {
    name: 'draft_nigerian_invoice',
    description: 'Prepare a complete, tax-compliant Nigerian invoice breakdown with VAT, WHT, Amount in Words, and pre-filled InvoiceApp.ng editor link.',
    arguments: [
      { name: 'clientName', description: 'Name of the Nigerian client or company', required: true },
      { name: 'serviceDescription', description: 'Goods or services being billed', required: true },
      { name: 'amountNgn', description: 'Subtotal amount in NGN', required: true },
      { name: 'whtRate', description: 'Optional WHT rate (0, 2, 5, or 10)', required: false },
    ],
  },
  {
    name: 'explain_nigeria_vat_wht',
    description: 'Explain 7.5% VAT and Withholding Tax (WHT) calculations on a Nigerian contract clearly for a client or accountant.',
    arguments: [
      { name: 'contractAmount', description: 'Net contract value in NGN', required: true },
      { name: 'serviceCategory', description: 'Service category (e.g. construction, consultancy, rent)', required: true },
    ],
  },
];

export interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

export interface McpAccountDelegates {
  listInvoices?: (args: { status?: string; limit?: number }) => Promise<{ ok: true; data: unknown } | { ok: false; error: string }>;
  createInvoice?: (args: Record<string, unknown>) => Promise<{ ok: true; data: unknown } | { ok: false; error: string }>;
}

export async function handleMcpJsonRpc(
  rpc: JsonRpcRequest,
  delegates?: McpAccountDelegates
): Promise<{ status: number; body: Record<string, unknown> | null }> {
  const id = rpc.id !== undefined ? rpc.id : null;
  const method = rpc.method || '';
  const params = (rpc.params || {}) as Record<string, unknown>;

  if (rpc.jsonrpc !== '2.0' || !method) {
    return {
      status: 400,
      body: { jsonrpc: '2.0', id, error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request' } },
    };
  }

  if (method === 'notifications/initialized' || method === 'notifications/cancelled') {
    return { status: 202, body: null };
  }

  if (method === 'ping') {
    return { status: 200, body: { jsonrpc: '2.0', id, result: {} } };
  }

  if (method === 'initialize') {
    return {
      status: 200,
      body: {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: MCP_PROTOCOL_VERSION,
          serverInfo: SERVER_INFO,
          capabilities: {
            tools: { listChanged: false },
            resources: { subscribe: false, listChanged: false },
            prompts: { listChanged: false },
          },
          instructions:
            'Use InvoiceApp.ng MCP tools to calculate Nigerian 7.5% VAT and WHT, convert amounts into legal Naira/Kobo wording, validate Nigerian TINs, build NRS MBS UBL 2.1 payloads, generate InvoiceApp.ng editor/WhatsApp links, and manage authenticated user invoices.',
        },
      },
    };
  }

  if (method === 'tools/list') {
    return { status: 200, body: { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } } };
  }

  if (method === 'resources/list') {
    return { status: 200, body: { jsonrpc: '2.0', id, result: { resources: MCP_RESOURCES } } };
  }

  if (method === 'resources/read') {
    const uri = String(params.uri || '');
    let contentObj: unknown = null;
    if (uri === 'invoiceapp://nigeria/wht-rates') {
      contentObj = {
        jurisdiction: 'Nigeria',
        smallBusinessExemption: { turnoverMaxNgn: 25000000, monthlyTxMaxNgn: 2000000, tinRequired: true },
        rates: lookupNigeriaWhtRates(),
      };
    } else if (uri === 'invoiceapp://nigeria/vat-rules') {
      contentObj = {
        standardRatePercent: 7.5,
        filingDeadline: 'On or before the 21st day of the following month via NRS TaxPro Max',
        exemptExamples: ['Basic food items', 'Medical & pharmaceutical products', 'Educational materials & tuition', 'Exported services (0% zero-rated)'],
        whtRule: 'Always calculate WHT on the net pre-VAT subtotal, never on the VAT-inclusive total.',
      };
    } else if (uri === 'invoiceapp://nigeria/nrs-mbs-spec') {
      contentObj = {
        authority: 'Nigeria Revenue Service (NRS)',
        platform: 'Merchant-Buyer Solution (MBS)',
        schemaStandard: 'UBL 2.1 JSON',
        invoiceTypeCodes: { '380': 'Commercial Invoice', '381': 'Credit Note', '384': 'Corrected Invoice', '389': 'Self-Billed Invoice' },
        irnFormat: '{InvoiceNumber}-{ServiceID}-{YYYYMMDD}',
        qrFormat: '{IRN}.{UnixTimestamp} (RSA-OAEP encrypted when NRS public key is configured)',
      };
    } else {
      return {
        status: 200,
        body: { jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown resource URI: ${uri}` } },
      };
    }

    return {
      status: 200,
      body: {
        jsonrpc: '2.0',
        id,
        result: {
          contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(contentObj, null, 2) }],
        },
      },
    };
  }

  if (method === 'prompts/list') {
    return { status: 200, body: { jsonrpc: '2.0', id, result: { prompts: MCP_PROMPTS } } };
  }

  if (method === 'prompts/get') {
    const name = String(params.name || '');
    const args = (params.arguments || {}) as Record<string, string>;
    if (name === 'draft_nigerian_invoice') {
      return {
        status: 200,
        body: {
          jsonrpc: '2.0',
          id,
          result: {
            description: 'Draft a compliant Nigerian invoice and share link',
            messages: [
              {
                role: 'user',
                content: {
                  type: 'text',
                  text: `Use calculate_nigerian_invoice_tax and create_invoice_link to prepare a Nigerian Tax Invoice for client "${args.clientName || 'Client'}" covering "${args.serviceDescription || 'Services'}" with subtotal NGN ${args.amountNgn || '250000'} and WHT rate ${args.whtRate || '0'}%. Include 7.5% VAT, Amount in Words, and the InvoiceApp.ng editor + WhatsApp links.`,
                },
              },
            ],
          },
        },
      };
    }
    if (name === 'explain_nigeria_vat_wht') {
      return {
        status: 200,
        body: {
          jsonrpc: '2.0',
          id,
          result: {
            description: 'Explain Nigerian VAT and WHT breakdown',
            messages: [
              {
                role: 'user',
                content: {
                  type: 'text',
                  text: `Use lookup_nigeria_wht_rates and calculate_nigerian_invoice_tax to explain the 7.5% VAT, applicable WHT rate, and net cash payout for a Nigerian "${args.serviceCategory || 'consultancy'}" contract worth NGN ${args.contractAmount || '1000000'}.`,
                },
              },
            ],
          },
        },
      };
    }
    return {
      status: 200,
      body: { jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown prompt: ${name}` } },
    };
  }

  if (method === 'tools/call') {
    const toolName = String(params.name || '');
    const args = (params.arguments || {}) as Record<string, unknown>;

    const okResult = (payload: unknown) => ({
      status: 200,
      body: {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
          structuredContent: payload,
        },
      },
    });

    const errResult = (message: string) => ({
      status: 200,
      body: {
        jsonrpc: '2.0',
        id,
        result: {
          isError: true,
          content: [{ type: 'text', text: message }],
        },
      },
    });

    switch (toolName) {
      case 'calculate_nigerian_invoice_tax': {
        const calc = calculateNigerianTaxes(args as Parameters<typeof calculateNigerianTaxes>[0]);
        return okResult(calc);
      }

      case 'convert_amount_to_words': {
        const amount = Number(args.amount);
        const currency = String(args.currency || 'NGN').toUpperCase();
        if (Number.isNaN(amount)) return errResult('Parameter `amount` must be a valid number.');
        return okResult({ amount, currency, words: amountToWords(amount, currency) });
      }

      case 'validate_nigerian_tin_and_irn': {
        const tinResult = args.tin ? validateNigerianTin(String(args.tin)) : null;
        const generatedIrn = args.invoiceNumber
          ? generateNrsIrn(String(args.invoiceNumber), String(args.serviceId || 'DEMO0001'), args.issueDate ? String(args.issueDate) : undefined)
          : null;
        const irnToCheck = args.irn ? String(args.irn) : generatedIrn;
        return okResult({
          tin: tinResult,
          irn: irnToCheck,
          irnValid: irnToCheck ? validateNrsIrn(irnToCheck) : null,
          qrPayload: irnToCheck ? `${irnToCheck}.${Math.floor(Date.now() / 1000)}` : null,
        });
      }

      case 'generate_nrs_ubl_invoice': {
        const supplier = args.supplier as { name?: string; tin?: string; email?: string; address?: string } | undefined;
        const customer = args.customer as { name?: string; tin?: string; email?: string; address?: string } | undefined;
        const lineItems = args.lineItems as LineItemInput[] | undefined;
        if (!args.invoiceNumber || !supplier?.name || !supplier?.tin || !customer?.name || !Array.isArray(lineItems) || lineItems.length === 0) {
          return errResult('Required: invoiceNumber, supplier.name, supplier.tin, customer.name, and non-empty lineItems.');
        }
        const ubl = buildNrsUblPayload({
          invoiceNumber: String(args.invoiceNumber),
          issueDate: args.issueDate ? String(args.issueDate) : undefined,
          dueDate: args.dueDate ? String(args.dueDate) : undefined,
          invoiceTypeCode: (args.invoiceTypeCode as '380' | '381' | '384' | '389') || '380',
          invoiceKind: args.invoiceKind as 'B2B' | 'B2C' | 'B2G' | undefined,
          currency: args.currency ? String(args.currency) : 'NGN',
          vatRate: args.vatRate !== undefined ? Number(args.vatRate) : 7.5,
          whtRate: args.whtRate !== undefined ? Number(args.whtRate) : 0,
          serviceId: args.serviceId ? String(args.serviceId) : 'DEMO0001',
          supplier: { name: supplier.name, tin: supplier.tin, email: supplier.email, address: supplier.address },
          customer: { name: customer.name, tin: customer.tin, email: customer.email, address: customer.address },
          lineItems,
        });
        return okResult({ supplierTinCheck: validateNigerianTin(supplier.tin), ubl });
      }

      case 'lookup_nigeria_wht_rates': {
        const rates = lookupNigeriaWhtRates(args.query ? String(args.query) : undefined);
        return okResult({
          count: rates.length,
          standardVatRate: 7.5,
          smallBusinessExemption: { turnoverMaxNgn: 25000000, monthlyTxMaxNgn: 2000000, tinRequired: true },
          rates,
        });
      }

      case 'create_invoice_link': {
        const subtotal = Number(args.subtotal);
        if (Number.isNaN(subtotal) || subtotal < 0) return errResult('Parameter `subtotal` must be a non-negative number.');
        const links = buildEditorAndWhatsAppLinks({
          subtotal,
          whtRate: args.whtRate ? Number(args.whtRate) : 0,
          currency: args.currency ? String(args.currency) : 'NGN',
          description: args.description ? String(args.description) : undefined,
          docType: args.docType as 'Tax Invoice' | 'Pro-forma' | 'Quote' | 'Receipt' | undefined,
          clientName: args.clientName ? String(args.clientName) : undefined,
          businessName: args.businessName ? String(args.businessName) : undefined,
        });
        return okResult(links);
      }

      case 'list_user_invoices': {
        if (!delegates?.listInvoices) {
          return errResult('Authentication required. Pass your InvoiceApp API key in `Authorization: Bearer <token>` or `X-API-Key` header (generate one at https://www.invoiceapp.ng/cli).');
        }
        const out = await delegates.listInvoices({
          status: args.status ? String(args.status) : undefined,
          limit: args.limit ? Number(args.limit) : undefined,
        });
        return 'data' in out ? okResult(out.data) : errResult(out.error);
      }

      case 'create_user_invoice': {
        if (!delegates?.createInvoice) {
          return errResult('Authentication required. Pass your InvoiceApp API key in `Authorization: Bearer <token>` or `X-API-Key` header (generate one at https://www.invoiceapp.ng/cli).');
        }
        const out = await delegates.createInvoice(args);
        return 'data' in out ? okResult(out.data) : errResult(out.error);
      }

      default:
        return {
          status: 200,
          body: { jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown MCP tool: ${toolName}` } },
        };
    }
  }

  return {
    status: 200,
    body: { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } },
  };
}
