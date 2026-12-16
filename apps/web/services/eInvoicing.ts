import type { Invoice, User, Client, LineItem } from '../types';
import { computeInvoiceHash, generateSecureId } from '../utils/crypto';

export interface NRSValidationError {
  field: string;
  message: string;
  severity: 'error' | 'warning';
}

export interface NRSValidationResult {
  compliant: boolean;
  errors: NRSValidationError[];
  warnings: NRSValidationError[];
  invoiceHash: string;
  timestamp: string;
}

export interface NRSInvoiceJSON {
  version: string;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  invoiceType: string;
  currency: string;
  supplier: {
    name: string;
    tin: string;
    cacNumber: string;
    address: string;
    email: string;
    phoneNumber: string;
  };
  customer: {
    name: string;
    tin: string;
    cacNumber: string;
    address: string;
    email: string;
  };
  lineItems: {
    description: string;
    quantity: number;
    unitPrice: number;
    taxCategory: string;
    unitOfMeasure: string;
    lineTotal: number;
  }[];
  totals: {
    subtotal: number;
    discountAmount: number;
    taxAmount: number;
    whtAmount: number;
    shippingAmount: number;
    totalAmount: number;
  };
  taxDetails: {
    vatRate: number;
    vatAmount: number;
    whtRate: number;
    whtAmount: number;
  };
  metadata: {
    generatedAt: string;
    generatorVersion: string;
    invoiceHash: string;
  };
}

export interface NRSSubmissionPayload {
  invoice: NRSInvoiceJSON;
  signature: string;
  submissionTimestamp: string;
  callbackUrl?: string;
}

export interface NRSSubmissionResult {
  success: boolean;
  referenceId?: string;
  submissionId?: string;
  message: string;
  timestamp: string;
}

const VAT_RATE = 0.075;
const NRS_VERSION = '1.0.0';
const GENERATOR_VERSION = '1.0.0';

function calculateVATAmount(subtotal: number, lineItems: LineItem[]): number {
  const vatable = lineItems
    .filter((item) => (item.taxCategory ?? 'Standard') === 'Standard')
    .reduce((sum, item) => {
      const qty = Number(item.quantity) || 0;
      const price = Number(item.price) || 0;
      return sum + qty * price;
    }, 0);
  return Math.round(vatable * VAT_RATE * 100) / 100;
}

function getUnitTotal(item: LineItem): number {
  const qty = Number(item.quantity) || 0;
  const price = Number(item.price) || 0;
  return Math.round(qty * price * 100) / 100;
}

function formatLineItems(items: LineItem[]) {
  return items.map((item) => ({
    description: item.description,
    quantity: Number(item.quantity) || 0,
    unitPrice: Number(item.price) || 0,
    taxCategory: item.taxCategory ?? 'Standard',
    unitOfMeasure: item.unitOfMeasure ?? 'PCS',
    lineTotal: getUnitTotal(item),
  }));
}

function computeTotals(invoice: Invoice) {
  const subtotal = invoice.subtotal ?? invoice.lineItems.reduce((s, i) => s + getUnitTotal(i), 0);
  const discountRate = Number(invoice.discountRate) || 0;
  const discountAmount = invoice.discountType === 'percentage'
    ? Math.round(subtotal * discountRate / 100 * 100) / 100
    : discountRate;
  const afterDiscount = subtotal - discountAmount;
  const taxAmount = invoice.tax ?? calculateVATAmount(afterDiscount, invoice.lineItems);
  const whtRate = Number(invoice.whtRate) || 0;
  const whtAmount = invoice.whtAmount ?? Math.round(afterDiscount * (whtRate / 100) * 100) / 100;
  const shippingAmount = Number(invoice.shippingAmount) || invoice.shipping || 0;
  const totalAmount = Math.round((afterDiscount + taxAmount - whtAmount + shippingAmount) * 100) / 100;

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    discountAmount,
    taxAmount,
    whtAmount,
    shippingAmount,
    totalAmount,
  };
}

export function generateNRSJSON(invoice: Invoice): NRSInvoiceJSON {
  const totals = computeTotals(invoice);
  const hash = computeInvoiceHash(invoice, true);

  return {
    version: NRS_VERSION,
    invoiceNumber: invoice.invoiceNumber,
    issueDate: invoice.issueDate,
    dueDate: invoice.dueDate,
    invoiceType: invoice.documentType ?? 'Tax Invoice',
    currency: invoice.currency,
    supplier: {
      name: invoice.user.name,
      tin: invoice.user.tin ?? '',
      cacNumber: invoice.user.cacNumber ?? '',
      address: invoice.user.address,
      email: invoice.user.email,
      phoneNumber: invoice.user.phoneNumber ?? '',
    },
    customer: {
      name: invoice.client.name,
      tin: invoice.client.tin ?? '',
      cacNumber: invoice.client.cacNumber ?? '',
      address: invoice.client.address,
      email: invoice.client.email,
    },
    lineItems: formatLineItems(invoice.lineItems),
    totals,
    taxDetails: {
      vatRate: VAT_RATE,
      vatAmount: totals.taxAmount,
      whtRate: invoice.whtRate,
      whtAmount: totals.whtAmount,
    },
    metadata: {
      generatedAt: new Date().toISOString(),
      generatorVersion: GENERATOR_VERSION,
      invoiceHash: hash,
    },
  };
}

export function generateNRSXML(invoice: Invoice): string {
  const json = generateNRSJSON(invoice);
  const esc = (s: string) => (s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<NRSInvoice version="' + NRS_VERSION + '">',
    '  <InvoiceNumber>' + esc(json.invoiceNumber) + '</InvoiceNumber>',
    '  <IssueDate>' + esc(json.issueDate) + '</IssueDate>',
    '  <DueDate>' + esc(json.dueDate) + '</DueDate>',
    '  <InvoiceType>' + esc(json.invoiceType) + '</InvoiceType>',
    '  <Currency>' + esc(json.currency) + '</Currency>',
    '  <Supplier>',
    '    <Name>' + esc(json.supplier.name) + '</Name>',
    '    <TIN>' + esc(json.supplier.tin) + '</TIN>',
    '    <CACNumber>' + esc(json.supplier.cacNumber) + '</CACNumber>',
    '    <Address>' + esc(json.supplier.address) + '</Address>',
    '    <Email>' + esc(json.supplier.email) + '</Email>',
    '    <PhoneNumber>' + esc(json.supplier.phoneNumber) + '</PhoneNumber>',
    '  </Supplier>',
    '  <Customer>',
    '    <Name>' + esc(json.customer.name) + '</Name>',
    '    <TIN>' + esc(json.customer.tin) + '</TIN>',
    '    <CACNumber>' + esc(json.customer.cacNumber) + '</CACNumber>',
    '    <Address>' + esc(json.customer.address) + '</Address>',
    '    <Email>' + esc(json.customer.email) + '</Email>',
    '  </Customer>',
    '  <LineItems>',
  ];

  for (const item of json.lineItems) {
    lines.push('    <LineItem>');
    lines.push('      <Description>' + esc(item.description) + '</Description>');
    lines.push('      <Quantity>' + item.quantity + '</Quantity>');
    lines.push('      <UnitPrice>' + item.unitPrice + '</UnitPrice>');
    lines.push('      <TaxCategory>' + esc(item.taxCategory) + '</TaxCategory>');
    lines.push('      <UnitOfMeasure>' + esc(item.unitOfMeasure) + '</UnitOfMeasure>');
    lines.push('      <LineTotal>' + item.lineTotal + '</LineTotal>');
    lines.push('    </LineItem>');
  }

  lines.push('  </LineItems>');
  lines.push('  <Totals>');
  lines.push('    <Subtotal>' + json.totals.subtotal + '</Subtotal>');
  lines.push('    <DiscountAmount>' + json.totals.discountAmount + '</DiscountAmount>');
  lines.push('    <TaxAmount>' + json.totals.taxAmount + '</TaxAmount>');
  lines.push('    <WHTAmount>' + json.totals.whtAmount + '</WHTAmount>');
  lines.push('    <ShippingAmount>' + json.totals.shippingAmount + '</ShippingAmount>');
  lines.push('    <TotalAmount>' + json.totals.totalAmount + '</TotalAmount>');
  lines.push('  </Totals>');
  lines.push('  <TaxDetails>');
  lines.push('    <VATRate>' + json.taxDetails.vatRate + '</VATRate>');
  lines.push('    <VATAmount>' + json.taxDetails.vatAmount + '</VATAmount>');
  lines.push('    <WHTRate>' + json.taxDetails.whtRate + '</WHTRate>');
  lines.push('    <WHTAmount>' + json.taxDetails.whtAmount + '</WHTAmount>');
  lines.push('  </TaxDetails>');
  lines.push('  <Metadata>');
  lines.push('    <GeneratedAt>' + esc(json.metadata.generatedAt) + '</GeneratedAt>');
  lines.push('    <GeneratorVersion>' + esc(json.metadata.generatorVersion) + '</GeneratorVersion>');
  lines.push('    <InvoiceHash>' + esc(json.metadata.invoiceHash) + '</InvoiceHash>');
  lines.push('  </Metadata>');
  lines.push('</NRSInvoice>');

  return lines.join('\n');
}

export function validateNRSCompliance(invoice: Invoice): NRSValidationResult {
  const errors: NRSValidationError[] = [];
  const warnings: NRSValidationError[] = [];

  const addError = (field: string, message: string) => errors.push({ field, message, severity: 'error' });
  const addWarning = (field: string, message: string) => warnings.push({ field, message, severity: 'warning' });

  if (!invoice.user.tin) {
    addError('supplier.tin', 'Supplier TIN is required for NRS compliance');
  } else if (!/^\d{10,14}$/.test(invoice.user.tin)) {
    addError('supplier.tin', 'Supplier TIN must be 10-14 digits');
  }

  if (!invoice.user.cacNumber) {
    addWarning('supplier.cacNumber', 'Supplier CAC number recommended for NRS');
  }

  if (!invoice.client.tin) {
    addError('customer.tin', 'Customer TIN is required for NRS compliance');
  } else if (!/^\d{10,14}$/.test(invoice.client.tin)) {
    addError('customer.tin', 'Customer TIN must be 10-14 digits');
  }

  if (!invoice.client.name) {
    addError('customer.name', 'Customer name is required');
  }

  if (!invoice.invoiceNumber) {
    addError('invoiceNumber', 'Invoice number is required');
  }

  if (!invoice.issueDate) {
    addError('issueDate', 'Issue date is required');
  }

  if (!invoice.dueDate) {
    addError('dueDate', 'Due date is required');
  }

  if (!invoice.lineItems || invoice.lineItems.length === 0) {
    addError('lineItems', 'At least one line item is required');
  }

  if (invoice.lineItems) {
    invoice.lineItems.forEach((item, idx) => {
      if (!item.description) {
        addError(`lineItems[${idx}].description`, 'Line item description is required');
      }
      if (!item.quantity || item.quantity <= 0) {
        addError(`lineItems[${idx}].quantity`, 'Line item quantity must be positive');
      }
      if (!item.price || item.price <= 0) {
        addError(`lineItems[${idx}].price`, 'Line item price must be positive');
      }
    });
  }

  const totals = computeTotals(invoice);
  if (totals.totalAmount <= 0) {
    addError('total', 'Invoice total must be greater than zero');
  }

  if (invoice.taxRate !== undefined && invoice.taxRate !== 7.5) {
    addWarning('taxRate', 'VAT rate should be 7.5% per NRS guidelines');
  }

  if (!invoice.user.name) {
    addError('supplier.name', 'Supplier name is required');
  }

  if (!invoice.user.address) {
    addWarning('supplier.address', 'Supplier address recommended');
  }

  const compliant = errors.length === 0;
  const status: NRSComplianceStatus = compliant ? 'Verified' : 'Failed';

  return {
    compliant,
    errors,
    warnings,
    invoiceHash: computeInvoiceHash(invoice, true),
    timestamp: new Date().toISOString(),
  };
}

export function exportStructuredData(invoice: Invoice): {
  json: NRSInvoiceJSON;
  xml: string;
  validation: NRSValidationResult;
  exports: { format: string; data: string }[];
} {
  const json = generateNRSJSON(invoice);
  const xml = generateNRSXML(invoice);
  const validation = validateNRSCompliance(invoice);

  return {
    json,
    xml,
    validation,
    exports: [
      { format: 'NRS-JSON', data: JSON.stringify(json, null, 2) },
      { format: 'NRS-XML', data: xml },
      { format: 'CSV', data: convertToCSV(json) },
    ],
  };
}

function escapeCSV(value: string): string {
  let sanitized = value;
  // Security: Prevent CSV Injection (Formula Injection)
  if (/^[=+\-@]/.test(sanitized)) {
    sanitized = "'" + sanitized;
  }
  if (sanitized.includes(',') || sanitized.includes('"') || sanitized.includes('\n')) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

function convertToCSV(json: NRSInvoiceJSON): string {
  const header = 'Description,Quantity,UnitPrice,TaxCategory,UnitOfMeasure,LineTotal';
  const rows = json.lineItems.map(
    (item) =>
      `${escapeCSV(item.description)},${item.quantity},${item.unitPrice},${escapeCSV(item.taxCategory)},${escapeCSV(item.unitOfMeasure)},${item.lineTotal}`
  );
  const totals = `,,,"TOTAL",,${json.totals.totalAmount}`;
  return [header, ...rows, totals].join('\n');
}

export async function submitToNRS(invoice: Invoice, signature?: string): Promise<NRSSubmissionResult> {
  const json = generateNRSJSON(invoice);
  const validation = validateNRSCompliance(invoice);

  if (!validation.compliant) {
    return {
      success: false,
      message: `Invoice failed NRS validation: ${validation.errors.map((e) => e.message).join('; ')}`,
      timestamp: new Date().toISOString(),
    };
  }

  const payload: NRSSubmissionPayload = {
    invoice: json,
    signature: signature ?? invoice.digitalSignature ?? '',
    submissionTimestamp: new Date().toISOString(),
  };

  const submissionId = `NRS-${invoice.invoiceNumber}-${Date.now()}-${generateSecureId(6)}`;

  return {
    success: true,
    referenceId: payload.invoice.metadata.invoiceHash,
    submissionId,
    message: 'Invoice prepared for NRS submission. awaiting server-side transmission.',
    timestamp: payload.submissionTimestamp,
  };
}

export interface NRSUBLParty {
  party_name: string;
  tin: string;
  email: string;
  telephone?: string;
  business_description?: string;
  postal_address: {
    street_name: string;
    city_name: string;
    postal_zone?: string;
    lga?: string;
    state?: string;
    country: string;
  };
}

export interface NRSUBLLineItem {
  hsn_code: string;
  product_category: string;
  invoiced_quantity: number;
  line_extension_amount: number;
  item: {
    name: string;
    description: string;
    sellers_item_identification?: string;
  };
  price: {
    price_amount: number;
    base_quantity: number;
    price_unit: string;
  };
  tax_category: 'STANDARD_VAT' | 'ZERO_RATED' | 'EXEMPT';
  vat_rate: number;
}

export interface NRSUBLInvoicePayload {
  business_id: string;
  irn: string;
  issue_date: string;
  due_date: string;
  issue_time: string;
  invoice_type_code: '380' | '381' | '384' | '389';
  invoice_kind: 'B2B' | 'B2C' | 'B2G';
  document_currency_code: string;
  tax_currency_code: string;
  accounting_supplier_party: NRSUBLParty;
  accounting_customer_party: NRSUBLParty;
  tax_total: {
    tax_amount: number;
    tax_subtotal: {
      taxable_amount: number;
      tax_amount: number;
      tax_category: {
        id: string;
        percent: number;
      };
    }[];
  }[];
  legal_monetary_total: {
    line_extension_amount: number;
    tax_exclusive_amount: number;
    tax_inclusive_amount: number;
    allowance_total_amount: number;
    charge_total_amount: number;
    payable_amount: number;
  };
  invoice_line: NRSUBLLineItem[];
}

export interface NRSMBSOptions {
  businessId: string;
  serviceId: string;
  issueTime?: string;
}

/**
 * Generates an official NRS MBS Invoice Reference Number (IRN):
 *   {AlphanumericInvoiceNumber}-{ServiceID}-{YYYYMMDD}
 */
export function generateNRSIRN(
  invoiceNumber: string,
  serviceId: string,
  issueDate: string
): string {
  const cleanInvoiceNumber = (invoiceNumber || 'INV001').replace(/[^A-Za-z0-9]/g, '').toUpperCase() || 'INV001';
  const cleanServiceId = (serviceId || '00000000').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 12);
  const dateDigits = (issueDate || new Date().toISOString().slice(0, 10)).replace(/[^0-9]/g, '').slice(0, 8);
  const finalDate = dateDigits.length === 8 ? dateDigits : new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `${cleanInvoiceNumber}-${cleanServiceId}-${finalDate}`;
}

export function isValidNRSIRN(irn: string): boolean {
  if (!irn || irn.length > 80) return false;
  return /^[A-Za-z0-9]+-[A-Za-z0-9]{6,12}-\d{8}$/.test(irn);
}

/**
 * Constructs the base payload string signed/encrypted for NRS MBS QR codes:
 *   {IRN}.{UnixTimestamp}
 */
export function buildNRSQrPayload(irn: string, unixTimestamp?: number): string {
  const ts = unixTimestamp ?? Math.floor(Date.now() / 1000);
  return `${irn}.${ts}`;
}

function mapTaxCategoryToUBL(category?: string): 'STANDARD_VAT' | 'ZERO_RATED' | 'EXEMPT' {
  if (category === 'ZeroRated') return 'ZERO_RATED';
  if (category === 'Exempt') return 'EXEMPT';
  return 'STANDARD_VAT';
}

/**
 * Builds an NRS MBS UBL 2.1 / Peppol BIS Billing 3.0 compliant JSON invoice payload.
 */
export function generateNRSUBLPayload(
  invoice: Invoice,
  options: NRSMBSOptions
): NRSUBLInvoicePayload {
  const totals = computeTotals(invoice);
  const irn = invoice.nrsIrn && isValidNRSIRN(invoice.nrsIrn)
    ? invoice.nrsIrn
    : generateNRSIRN(invoice.invoiceNumber, options.serviceId, invoice.issueDate);

  const issueTime = options.issueTime || new Date().toISOString().slice(11, 19);
  const invoiceTypeCode = invoice.invoiceTypeCode || (invoice.documentType === 'Receipt' ? '380' : '380');
  const invoiceKind = invoice.invoiceKind || (invoice.client.tin ? 'B2B' : 'B2C');

  const taxableAmount = Math.max(0, Math.round((totals.subtotal - totals.discountAmount) * 100) / 100);
  const taxInclusiveAmount = Math.round((taxableAmount + totals.taxAmount + totals.shippingAmount) * 100) / 100;

  return {
    business_id: options.businessId,
    irn,
    issue_date: invoice.issueDate,
    due_date: invoice.dueDate,
    issue_time: issueTime,
    invoice_type_code: invoiceTypeCode,
    invoice_kind: invoiceKind,
    document_currency_code: invoice.currency || 'NGN',
    tax_currency_code: 'NGN',
    accounting_supplier_party: {
      party_name: invoice.user.name,
      tin: invoice.user.tin || '',
      email: invoice.user.email,
      telephone: invoice.user.phoneNumber || '',
      postal_address: {
        street_name: invoice.user.address || '',
        city_name: invoice.user.city || 'Lagos',
        postal_zone: invoice.user.postalZone || '',
        lga: invoice.user.lga || '',
        state: invoice.user.state || '',
        country: invoice.user.country || 'NG',
      },
    },
    accounting_customer_party: {
      party_name: invoice.client.name,
      tin: invoice.client.tin || '',
      email: invoice.client.email,
      postal_address: {
        street_name: invoice.client.address || '',
        city_name: invoice.client.city || 'Lagos',
        postal_zone: invoice.client.postalZone || '',
        lga: invoice.client.lga || '',
        state: invoice.client.state || '',
        country: invoice.client.country || 'NG',
      },
    },
    tax_total: [
      {
        tax_amount: totals.taxAmount,
        tax_subtotal: [
          {
            taxable_amount: taxableAmount,
            tax_amount: totals.taxAmount,
            tax_category: {
              id: 'STANDARD_VAT',
              percent: invoice.taxRate ?? 7.5,
            },
          },
        ],
      },
    ],
    legal_monetary_total: {
      line_extension_amount: totals.subtotal,
      tax_exclusive_amount: taxableAmount,
      tax_inclusive_amount: taxInclusiveAmount,
      allowance_total_amount: totals.discountAmount,
      charge_total_amount: totals.shippingAmount,
      payable_amount: totals.totalAmount,
    },
    invoice_line: invoice.lineItems.map((item, idx) => {
      const qty = Number(item.quantity) || 0;
      const unitPrice = Number(item.price) || 0;
      const lineTotal = getUnitTotal(item);
      const ublTaxCat = mapTaxCategoryToUBL(item.taxCategory);
      return {
        hsn_code: item.hsnCode || '998314', // Default professional/IT services HSN
        product_category: item.taxCategory || 'Standard',
        invoiced_quantity: qty,
        line_extension_amount: lineTotal,
        item: {
          name: item.description.slice(0, 80),
          description: item.description,
          sellers_item_identification: item.id || `ITEM-${idx + 1}`,
        },
        price: {
          price_amount: unitPrice,
          base_quantity: 1,
          price_unit: `${invoice.currency || 'NGN'} per ${item.unitOfMeasure || 'PCS'}`,
        },
        tax_category: ublTaxCat,
        vat_rate: ublTaxCat === 'STANDARD_VAT' ? (invoice.taxRate ?? 7.5) : 0,
      };
    }),
  };
}

export function generateNRSInvoiceData(invoice: Invoice) {
  return {
    nrsJSON: generateNRSJSON(invoice),
    nrsXML: generateNRSXML(invoice),
    validation: validateNRSCompliance(invoice),
    hash: computeInvoiceHash(invoice, true),
    timestamp: new Date().toISOString(),
  };
}

type NRSComplianceStatus = 'None' | 'Pending' | 'Verified' | 'Failed';
