export interface LineItemInput {
  description: string;
  quantity: number;
  price: number;
  unitOfMeasure?: string;
  taxCategory?: 'Standard' | 'ZeroRated' | 'Exempt';
  hsnCode?: string;
}

export interface TaxCalculationInput {
  subtotal?: number;
  lineItems?: LineItemInput[];
  vatRate?: number;
  whtRate?: number;
  discountRate?: number;
  discountType?: 'percentage' | 'fixed';
  shippingAmount?: number;
  amountPaid?: number;
  vatInclusive?: boolean;
  currency?: string;
}

export interface TaxCalculationResult {
  currency: string;
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  vatRate: number;
  vatAmount: number;
  whtRate: number;
  whtAmount: number;
  shippingAmount: number;
  total: number;
  amountPaid: number;
  balanceDue: number;
  totalInWords: string;
  balanceDueInWords: string;
}

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const SCALES = ['', 'Thousand', 'Million', 'Billion', 'Trillion'];

const CURRENCY_UNITS: Record<string, [string, string, string, string]> = {
  NGN: ['Naira', 'Naira', 'Kobo', 'Kobo'],
  USD: ['Dollar', 'Dollars', 'Cent', 'Cents'],
  EUR: ['Euro', 'Euros', 'Cent', 'Cents'],
  GBP: ['Pound', 'Pounds', 'Penny', 'Pence'],
};

function convertHundreds(n: number): string {
  const parts: string[] = [];
  const hundred = Math.floor(n / 100);
  const rem = n % 100;
  if (hundred > 0) parts.push(`${ONES[hundred]} Hundred`);
  if (rem > 0) {
    if (hundred > 0) parts.push('and');
    if (rem < 20) parts.push(ONES[rem]);
    else {
      const ten = Math.floor(rem / 10);
      const one = rem % 10;
      parts.push(one > 0 ? `${TENS[ten]}-${ONES[one]}` : TENS[ten]);
    }
  }
  return parts.join(' ');
}

function integerToWords(n: number): string {
  if (n === 0) return 'Zero';
  const groups: string[] = [];
  let rem = Math.floor(n);
  let idx = 0;
  while (rem > 0 && idx < SCALES.length) {
    const chunk = rem % 1000;
    if (chunk > 0) {
      const words = convertHundreds(chunk);
      groups.unshift(SCALES[idx] ? `${words} ${SCALES[idx]}` : words);
    }
    rem = Math.floor(rem / 1000);
    idx += 1;
  }
  return groups.join(', ');
}

export function amountToWords(amount: number, currency: string = 'NGN'): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  const cents = Math.round(safe * 100);
  const whole = Math.floor(cents / 100);
  const frac = cents % 100;
  const code = (currency || 'NGN').toUpperCase();
  const units = CURRENCY_UNITS[code] || [code, code, 'Cent', 'Cents'];
  const major = `${integerToWords(whole)} ${whole === 1 ? units[0] : units[1]}`;
  if (frac === 0) return `${major} Only`;
  const minor = `${integerToWords(frac)} ${frac === 1 ? units[2] : units[3]}`;
  return `${major}, ${minor} Only`;
}

function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

export function calculateNigerianTaxes(input: TaxCalculationInput): TaxCalculationResult {
  const currency = (input.currency || 'NGN').toUpperCase();
  const vatRate = input.vatRate !== undefined ? Math.max(0, Number(input.vatRate) || 0) : 7.5;
  const whtRate = Math.max(0, Number(input.whtRate) || 0);
  const discountRate = Math.max(0, Number(input.discountRate) || 0);
  const discountType = input.discountType === 'fixed' ? 'fixed' : 'percentage';
  const shippingAmount = Math.max(0, Number(input.shippingAmount) || 0);
  const amountPaid = Math.max(0, Number(input.amountPaid) || 0);

  let rawSubtotal = 0;
  if (Array.isArray(input.lineItems) && input.lineItems.length > 0) {
    rawSubtotal = input.lineItems.reduce(
      (sum, item) => sum + (Math.max(0, Number(item.quantity) || 0) * Math.max(0, Number(item.price) || 0)),
      0
    );
  } else {
    rawSubtotal = Math.max(0, Number(input.subtotal) || 0);
  }

  let subtotal = rawSubtotal;
  if (input.vatInclusive && vatRate > 0) {
    subtotal = rawSubtotal / (1 + vatRate / 100);
  }

  const discountAmount =
    discountType === 'percentage' ? subtotal * (discountRate / 100) : Math.min(subtotal, discountRate);
  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const vatAmount = taxableAmount * (vatRate / 100);
  const whtAmount = taxableAmount * (whtRate / 100);
  const total = Math.max(0, taxableAmount + vatAmount - whtAmount + shippingAmount);
  const balanceDue = Math.max(0, total - amountPaid);

  return {
    currency,
    subtotal: round2(subtotal),
    discountAmount: round2(discountAmount),
    taxableAmount: round2(taxableAmount),
    vatRate,
    vatAmount: round2(vatAmount),
    whtRate,
    whtAmount: round2(whtAmount),
    shippingAmount: round2(shippingAmount),
    total: round2(total),
    amountPaid: round2(amountPaid),
    balanceDue: round2(balanceDue),
    totalInWords: amountToWords(round2(total), currency),
    balanceDueInWords: amountToWords(round2(balanceDue), currency),
  };
}

export function validateNigerianTin(rawTin: string): {
  valid: boolean;
  normalized: string;
  format: string;
  message: string;
} {
  const cleaned = String(rawTin || '').trim().replace(/\s+/g, '');
  if (!cleaned) {
    return { valid: false, normalized: '', format: 'none', message: 'TIN is empty.' };
  }
  if (/^\d{8}-\d{4}$/.test(cleaned)) {
    return { valid: true, normalized: cleaned, format: 'FIRS/NRS-8-4', message: 'Valid Nigerian NRS/FIRS TIN format (8-4 digits).' };
  }
  if (/^\d{10}$/.test(cleaned)) {
    return { valid: true, normalized: cleaned, format: 'JTB-10', message: 'Valid 10-digit Joint Tax Board (JTB) TIN.' };
  }
  if (/^\d{11,12}$/.test(cleaned)) {
    return { valid: true, normalized: cleaned, format: 'NIN/Corporate-11-12', message: 'Valid 11-12 digit Nigerian taxpayer identifier.' };
  }
  return {
    valid: false,
    normalized: cleaned,
    format: 'invalid',
    message: 'Invalid Nigerian TIN format. Expected 8-4 digits (e.g. 12345678-0001) or 10-digit JTB TIN.',
  };
}

export function generateNrsIrn(invoiceNumber: string, serviceId: string = 'DEMO0001', issueDate?: string): string {
  const cleanInv = String(invoiceNumber || 'INV001').replace(/[^A-Za-z0-9]/g, '').toUpperCase() || 'INV001';
  const cleanSvc = String(serviceId || 'DEMO0001').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 12) || 'DEMO0001';
  const dateStr = (issueDate && /^\d{4}-\d{2}-\d{2}$/.test(issueDate)
    ? issueDate
    : new Date().toISOString().slice(0, 10)
  ).replace(/-/g, '');
  return `${cleanInv}-${cleanSvc}-${dateStr}`;
}

export function validateNrsIrn(irn: string): boolean {
  return /^[A-Za-z0-9]+-[A-Za-z0-9]{6,12}-\d{8}$/.test(String(irn || '').trim());
}

export interface NrsUblInput {
  businessId?: string;
  serviceId?: string;
  invoiceNumber: string;
  issueDate?: string;
  dueDate?: string;
  invoiceTypeCode?: '380' | '381' | '384' | '389';
  invoiceKind?: 'B2B' | 'B2C' | 'B2G';
  currency?: string;
  vatRate?: number;
  whtRate?: number;
  supplier: { name: string; tin: string; email?: string; address?: string };
  customer: { name: string; tin?: string; email?: string; address?: string };
  lineItems: LineItemInput[];
  notes?: string;
}

export function buildNrsUblPayload(input: NrsUblInput) {
  const issueDate = input.issueDate || new Date().toISOString().slice(0, 10);
  const dueDate = input.dueDate || issueDate;
  const currency = (input.currency || 'NGN').toUpperCase();
  const irn = generateNrsIrn(input.invoiceNumber, input.serviceId || 'DEMO0001', issueDate);
  const totals = calculateNigerianTaxes({
    lineItems: input.lineItems,
    vatRate: input.vatRate !== undefined ? input.vatRate : 7.5,
    whtRate: input.whtRate || 0,
    currency,
  });

  const qrPayload = `${irn}.${Math.floor(Date.now() / 1000)}`;

  return {
    business_id: input.businessId || '00000000-0000-4000-8000-000000000001',
    irn,
    issue_date: issueDate,
    due_date: dueDate,
    invoice_type_code: input.invoiceTypeCode || '380',
    invoice_kind: input.invoiceKind || (input.customer.tin ? 'B2B' : 'B2C'),
    document_currency_code: currency,
    tax_currency_code: 'NGN',
    accounting_supplier_party: {
      party_name: input.supplier.name,
      tin: input.supplier.tin,
      email: input.supplier.email || '',
      postal_address: { street_name: input.supplier.address || 'Nigeria', country: 'NG' },
    },
    accounting_customer_party: {
      party_name: input.customer.name,
      tin: input.customer.tin || '',
      email: input.customer.email || '',
      postal_address: { street_name: input.customer.address || 'Nigeria', country: 'NG' },
    },
    tax_total: [
      {
        tax_amount: totals.vatAmount,
        tax_subtotal: [
          {
            taxable_amount: totals.taxableAmount,
            tax_amount: totals.vatAmount,
            tax_category: { id: totals.vatRate > 0 ? 'STANDARD_VAT' : 'ZERO_VAT', percent: totals.vatRate },
          },
        ],
      },
    ],
    legal_monetary_total: {
      line_extension_amount: totals.subtotal,
      tax_exclusive_amount: totals.taxableAmount,
      tax_inclusive_amount: round2(totals.taxableAmount + totals.vatAmount),
      payable_amount: totals.total,
    },
    invoice_line: input.lineItems.map((li, idx) => ({
      id: String(idx + 1),
      hsn_code: li.hsnCode || '99010000',
      invoiced_quantity: Number(li.quantity) || 1,
      unit_code: li.unitOfMeasure || 'PCS',
      line_extension_amount: round2((Number(li.quantity) || 1) * (Number(li.price) || 0)),
      item: { name: li.description, description: li.description },
      price: { price_amount: round2(Number(li.price) || 0), base_quantity: 1 },
    })),
    qr_payload: qrPayload,
    amount_in_words: totals.totalInWords,
    note: input.notes || '',
  };
}

export interface WhtRateEntry {
  category: string;
  residentCompanyRate: number;
  residentIndividualRate: number;
  nonResidentRate: number;
  notes: string;
}

export const NIGERIA_WHT_RATES: WhtRateEntry[] = [
  {
    category: 'Construction of Roads, Bridges, Buildings & Power Plants',
    residentCompanyRate: 2,
    residentIndividualRate: 2,
    nonResidentRate: 5,
    notes: 'Reduced 2% resident rate for civil works and construction contracts.',
  },
  {
    category: 'Supply of Goods & General Contracts',
    residentCompanyRate: 2,
    residentIndividualRate: 2,
    nonResidentRate: 5,
    notes: 'Exempt for qualifying small businesses (annual turnover <= NGN 25M, monthly transaction <= NGN 2M) with valid TIN.',
  },
  {
    category: 'Co-location & Telecommunication Tower Services',
    residentCompanyRate: 2,
    residentIndividualRate: 2,
    nonResidentRate: 5,
    notes: 'Passive telecom infrastructure and tower co-location.',
  },
  {
    category: 'Professional, Consultancy, Technical & Management Services',
    residentCompanyRate: 5,
    residentIndividualRate: 5,
    nonResidentRate: 10,
    notes: 'Applies to legal, accounting, software, engineering, and management consulting.',
  },
  {
    category: 'Commission, Brokerage & Agency Fees',
    residentCompanyRate: 5,
    residentIndividualRate: 5,
    nonResidentRate: 10,
    notes: 'Sales commissions, real estate brokerage, and agency retainers.',
  },
  {
    category: 'Rent, Equipment Hire & Leases',
    residentCompanyRate: 10,
    residentIndividualRate: 10,
    nonResidentRate: 10,
    notes: 'Commercial property leases, plant hire, and vehicle charters.',
  },
  {
    category: 'Dividends, Interest & Royalties',
    residentCompanyRate: 10,
    residentIndividualRate: 10,
    nonResidentRate: 10,
    notes: '7.5% may apply to treaty-country non-residents under a Double Taxation Agreement.',
  },
  {
    category: 'Directors Fees',
    residentCompanyRate: 10,
    residentIndividualRate: 10,
    nonResidentRate: 15,
    notes: 'Board sitting allowances and annual directors remuneration.',
  },
  {
    category: 'Small Business Exempt Supply (<= NGN 25M Turnover)',
    residentCompanyRate: 0,
    residentIndividualRate: 0,
    nonResidentRate: 0,
    notes: 'Requires valid Nigerian TIN; transactions <= NGN 2M/month are exempt under Nigeria WHT Regulations.',
  },
];

export function lookupNigeriaWhtRates(query?: string): WhtRateEntry[] {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return NIGERIA_WHT_RATES;
  return NIGERIA_WHT_RATES.filter(
    (entry) => entry.category.toLowerCase().includes(q) || entry.notes.toLowerCase().includes(q)
  );
}

export function buildEditorAndWhatsAppLinks(params: {
  subtotal: number;
  whtRate?: number;
  currency?: string;
  description?: string;
  docType?: 'Tax Invoice' | 'Pro-forma' | 'Quote' | 'Receipt';
  clientName?: string;
  businessName?: string;
}) {
  const base = 'https://www.invoiceapp.ng/editor';
  const qs = new URLSearchParams();
  qs.set('subtotal', String(Math.max(0, Number(params.subtotal) || 0)));
  if (params.whtRate) qs.set('wht', String(params.whtRate));
  if (params.currency) qs.set('currency', params.currency.toUpperCase());
  if (params.description) qs.set('description', params.description);
  if (params.docType) qs.set('docType', params.docType);

  const editorUrl = `${base}?${qs.toString()}`;
  const totals = calculateNigerianTaxes({
    subtotal: params.subtotal,
    vatRate: params.docType === 'Receipt' ? 0 : 7.5,
    whtRate: params.whtRate || 0,
    currency: params.currency || 'NGN',
  });

  const waText = [
    `Hello${params.clientName ? ` ${params.clientName}` : ''},`,
    `Here is your ${params.docType || 'Invoice'}${params.businessName ? ` from ${params.businessName}` : ''}.`,
    `Amount: ${totals.currency} ${totals.total.toLocaleString('en-NG', { minimumFractionDigits: 2 })} (${totals.totalInWords})`,
    `Open / edit online: ${editorUrl}`,
  ].join('\n');

  return {
    editorUrl,
    whatsappShareUrl: `https://wa.me/?text=${encodeURIComponent(waText)}`,
    totals,
  };
}
