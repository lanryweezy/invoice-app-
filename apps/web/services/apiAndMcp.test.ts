import { describe, it, expect } from 'vitest';
import {
  amountToWords,
  buildNrsUblPayload,
  calculateNigerianTaxes,
  generateNrsIrn,
  lookupNigeriaWhtRates,
  validateNigerianTin,
  validateNrsIrn,
} from '../../../api/_lib/invoiceEngine';
import { handleMcpJsonRpc, MCP_TOOLS } from '../../../api/_lib/mcpCore';

describe('API v1 invoiceEngine', () => {
  it('computes 7.5% VAT, pre-VAT WHT, partial deposits, and Amount in Words', () => {
    const res = calculateNigerianTaxes({
      subtotal: 1000000,
      vatRate: 7.5,
      whtRate: 5,
      amountPaid: 500000,
      currency: 'NGN',
    });

    expect(res.vatAmount).toBe(75000);
    expect(res.whtAmount).toBe(50000);
    expect(res.total).toBe(1025000);
    expect(res.balanceDue).toBe(525000);
    expect(res.totalInWords).toBe('One Million, Twenty-Five Thousand Naira Only');
    expect(res.balanceDueInWords).toBe('Five Hundred and Twenty-Five Thousand Naira Only');
  });

  it('extracts base subtotal accurately when vatInclusive is true', () => {
    const res = calculateNigerianTaxes({ subtotal: 107500, vatRate: 7.5, vatInclusive: true, currency: 'NGN' });
    expect(res.subtotal).toBe(100000);
    expect(res.vatAmount).toBe(7500);
    expect(res.total).toBe(107500);
  });

  it('validates Nigerian TINs and generates compliant NRS MBS UBL 2.1 payloads', () => {
    expect(validateNigerianTin('12345678-0001').valid).toBe(true);
    expect(validateNigerianTin('1234567890').valid).toBe(true);
    expect(validateNigerianTin('BAD').valid).toBe(false);

    const irn = generateNrsIrn('INV-2026-042', 'DEMO0001', '2026-12-28');
    expect(irn).toBe('INV2026042-DEMO0001-20261228');
    expect(validateNrsIrn(irn)).toBe(true);

    const ubl = buildNrsUblPayload({
      invoiceNumber: 'INV-2026-042',
      issueDate: '2026-12-28',
      invoiceTypeCode: '381',
      supplier: { name: 'Street Heart Ltd', tin: '12345678-0001' },
      customer: { name: 'Acme Nigeria Ltd', tin: '87654321-0001' },
      lineItems: [{ description: 'Cloud Retainer', quantity: 2, price: 250000 }],
    });

    expect(ubl.invoice_type_code).toBe('381');
    expect(ubl.invoice_kind).toBe('B2B');
    expect(ubl.legal_monetary_total.line_extension_amount).toBe(500000);
    expect(ubl.tax_total[0].tax_amount).toBe(37500);
    expect(ubl.amount_in_words).toBe(amountToWords(537500, 'NGN'));
  });

  it('filters Nigerian WHT rates by keyword', () => {
    const results = lookupNigeriaWhtRates('construction');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].residentCompanyRate).toBe(2);
  });
});

describe('Remote MCP Server (JSON-RPC 2.0)', () => {
  it('handles initialize and tools/list cleanly', async () => {
    const init = await handleMcpJsonRpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
    expect(init.status).toBe(200);
    expect((init.body?.result as any).protocolVersion).toBe('2025-03-26');

    const list = await handleMcpJsonRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
    expect((list.body?.result as any).tools).toHaveLength(MCP_TOOLS.length);
  });

  it('executes public MCP tools (tax calc, amount in words, WHT lookup, editor link)', async () => {
    const taxRes = await handleMcpJsonRpc({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'calculate_nigerian_invoice_tax', arguments: { subtotal: 200000, vatRate: 7.5, whtRate: 2 } },
    });
    const taxData = (taxRes.body?.result as any).structuredContent;
    expect(taxData.vatAmount).toBe(15000);
    expect(taxData.whtAmount).toBe(4000);
    expect(taxData.total).toBe(211000);

    const wordsRes = await handleMcpJsonRpc({
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: { name: 'convert_amount_to_words', arguments: { amount: 75000.5, currency: 'NGN' } },
    });
    expect((wordsRes.body?.result as any).structuredContent.words).toBe('Seventy-Five Thousand Naira, Fifty Kobo Only');

    const linkRes = await handleMcpJsonRpc({
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: { name: 'create_invoice_link', arguments: { subtotal: 300000, whtRate: 5, clientName: 'Lagos Client' } },
    });
    expect((linkRes.body?.result as any).structuredContent.editorUrl).toContain('https://www.invoiceapp.ng/editor?subtotal=300000');
  });

  it('serves Nigerian tax resources and prompts via MCP', async () => {
    const resource = await handleMcpJsonRpc({
      jsonrpc: '2.0',
      id: 6,
      method: 'resources/read',
      params: { uri: 'invoiceapp://nigeria/nrs-mbs-spec' },
    });
    const text = (resource.body?.result as any).contents[0].text;
    expect(text).toContain('Merchant-Buyer Solution');

    const prompt = await handleMcpJsonRpc({
      jsonrpc: '2.0',
      id: 7,
      method: 'prompts/get',
      params: { name: 'draft_nigerian_invoice', arguments: { clientName: 'Zenith Vendor', amountNgn: '500000' } },
    });
    expect((prompt.body?.result as any).messages[0].content.text).toContain('Zenith Vendor');
  });
});
