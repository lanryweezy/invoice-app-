export interface ComparisonPage {
  slug: string;
  competitorName: string;
  title: string;
  description: string;
  h1: string;
  eyebrow: string;
  intro: string;
  verdict: string;
  rows: Array<{ feature: string; invoiceApp: string; competitor: string }>;
  faqs: Array<{ q: string; a: string }>;
}

export const comparisonPages: ComparisonPage[] = [
  {
    slug: 'wave-alternative-nigeria',
    competitorName: 'Wave Accounting',
    title: 'Best Wave Alternative in Nigeria (2026) — Free Naira Invoice App | InvoiceApp.ng',
    description:
      'Looking for a Wave alternative in Nigeria? InvoiceApp.ng works locally with NGN pricing, 7.5% VAT, WHT deductions, Amount in Words, Paystack/Moniepoint, WhatsApp PDF sharing, and NRS MBS support.',
    h1: 'The Best Wave Alternative Built for Nigeria',
    eyebrow: 'Wave Alternative Nigeria',
    intro:
      'Wave stopped supporting new accounts in Nigeria and focuses on North American tax rules. InvoiceApp.ng gives Nigerian freelancers and SMEs a fast, free local alternative built around 7.5% VAT, Withholding Tax, Naira pricing, and WhatsApp delivery.',
    verdict:
      'If you invoice Nigerian clients in NGN (or international clients in USD/GBP/EUR) and need local bank transfers, Paystack/Moniepoint links, and NRS MBS readiness, InvoiceApp.ng replaces Wave with zero USD card friction.',
    rows: [
      { feature: 'Available to Nigerian businesses', invoiceApp: 'Built specifically for Nigeria', competitor: 'Restricted / US & Canada focus' },
      { feature: 'Pricing currency', invoiceApp: 'Free (NGN 0) / Starter NGN 990 / Pro NGN 5,000', competitor: 'USD billing ($16+/mo Pro)' },
      { feature: 'Nigerian 7.5% VAT + WHT (2%/5%/10%)', invoiceApp: 'Automatic built-in math', competitor: 'Manual tax setup, no WHT deduction' },
      { feature: 'Naira Amount in Words on PDFs', invoiceApp: 'Automatic on invoices & receipts', competitor: 'Not supported' },
      { feature: 'WhatsApp PDF Share & Payment Chaser', invoiceApp: '1-tap native WhatsApp flow', competitor: 'Email-only workflow' },
      { feature: 'Paystack, Moniepoint & Transfer Proof Upload', invoiceApp: 'Built-in Client Portal + proof viewer', competitor: 'Not supported' },
      { feature: 'NRS MBS e-Invoicing (UBL 2.1, IRN, QR)', invoiceApp: 'Supported out of the box', competitor: 'Not supported' },
    ],
    faqs: [
      {
        q: 'Why do Nigerian businesses need an alternative to Wave?',
        a: 'Wave restricts signups and payment processing outside the US and Canada, does not support Nigerian Withholding Tax (WHT), lacks Paystack/Moniepoint workflows, and does not generate NRS MBS UBL 2.1 e-invoice fields.',
      },
      {
        q: 'Can I use InvoiceApp.ng for free like Wave?',
        a: 'Yes. Creating and downloading unlimited A4 PDF invoices with 7.5% VAT, WHT, Amount in Words, and WhatsApp sharing is free forever on InvoiceApp.ng. Paid plans start at NGN 990/month for cloud sync and automated receipts.',
      },
      {
        q: 'Can I still invoice foreign clients in USD, GBP, or EUR?',
        a: 'Yes. InvoiceApp.ng supports NGN, USD, GBP, and EUR with automatic currency formatting and Amount in Words.',
      },
    ],
  },
  {
    slug: 'zoho-invoice-alternative-nigeria',
    competitorName: 'Zoho Invoice',
    title: 'Zoho Invoice Alternative in Nigeria — Simpler, WhatsApp-First & NRS Ready | InvoiceApp.ng',
    description:
      'Compare InvoiceApp.ng vs Zoho Invoice for Nigerian SMEs. Get faster 60-second invoicing, 7.5% VAT + WHT, Naira Amount in Words, WhatsApp PDF sharing, and NRS MBS readiness.',
    h1: 'A Faster Zoho Invoice Alternative for Nigerian SMEs',
    eyebrow: 'Zoho Invoice Alternative Nigeria',
    intro:
      'Zoho Invoice is feature-heavy and takes dozens of settings screens before you can send a clean Nigerian invoice. InvoiceApp.ng opens straight into a live invoice editor with 7.5% VAT, WHT, Nigerian bank details, and WhatsApp sharing ready on day one.',
    verdict:
      'Choose InvoiceApp.ng if you want zero-setup invoicing tailored for Nigerian tax rules, WhatsApp client communication, and NRS MBS e-invoicing without paying for an oversized foreign ERP suite.',
    rows: [
      { feature: 'Time to first PDF invoice', invoiceApp: 'Under 60 seconds, no signup required', competitor: 'Account signup + multi-step org setup' },
      { feature: 'Nigerian WHT (2% / 5% / 10%) & 7.5% VAT', invoiceApp: '1-click dropdowns + NRS TaxPro Max CSV', competitor: 'Requires custom tax/TDS configuration' },
      { feature: 'WhatsApp PDF Sharing & Client Statements', invoiceApp: 'Built-in 1-tap WhatsApp buttons', competitor: 'Email-first workflow' },
      { feature: 'Client Bank Transfer Proof Upload', invoiceApp: 'Built-in portal screenshot & NIP ref upload', competitor: 'Not built for Nigerian NIP transfers' },
      { feature: 'Naira Amount in Words on PDFs', invoiceApp: 'Automatic legal wording', competitor: 'Requires custom template code' },
      { feature: 'NRS MBS UBL 2.1, IRN & Credit Note 381', invoiceApp: 'Native Nigerian NRS workflow', competitor: 'No native NRS MBS clearance' },
    ],
    faqs: [
      {
        q: 'How is InvoiceApp.ng different from Zoho Invoice in Nigeria?',
        a: 'InvoiceApp.ng is purpose-built for Nigeria: it includes automatic 7.5% VAT and WHT deductions, Moniepoint/OPay/Paystack payment options, WhatsApp PDF & Statement sharing, bank transfer proof uploads, and NRS MBS UBL 2.1 support.',
      },
      {
        q: 'Do I need to create an account to test InvoiceApp.ng?',
        a: 'No. You can open /editor immediately, draft your invoice, and download a crisp A4 PDF without signing up. Sign in with Google only when you want cloud sync across devices.',
      },
    ],
  },
  {
    slug: 'excel-word-vs-invoiceapp-nigeria',
    competitorName: 'Excel & Word Templates',
    title: 'Excel & Word Invoice Templates vs InvoiceApp.ng — Free Nigerian Upgrade | InvoiceApp.ng',
    description:
      'Stop fighting broken Excel formulas and misaligned Word tables. Switch to InvoiceApp.ng for automatic 7.5% VAT, WHT, Amount in Words, sequential numbering, and instant A4 PDFs.',
    h1: 'Why Nigerian Businesses Are Ditching Excel & Word Invoices',
    eyebrow: 'Excel vs InvoiceApp.ng',
    intro:
      'Manual Word and Excel invoices break on mobile phones, hide formula typos that cost you VAT/WHT money, and leave you guessing which clients actually paid. InvoiceApp.ng automates every calculation and tracks every balance in one place.',
    verdict:
      'Keep the speed of a free template while gaining automatic tax math, clean A4 PDF formatting, Client Statements, and overdue tracking.',
    rows: [
      { feature: 'A4 PDF formatting on phones & laptops', invoiceApp: 'Always crisp 1:1 A4 export', competitor: 'Tables clip & shift across devices' },
      { feature: '7.5% VAT, WHT & Deposit Balance Due', invoiceApp: 'Calculated automatically with zero typos', competitor: 'Broken formulas & manual edits' },
      { feature: 'Naira Amount in Words', invoiceApp: 'Auto-generated from live total', competitor: 'Typed by hand (prone to mismatch)' },
      { feature: 'Tracking Unpaid & Overdue Clients', invoiceApp: 'Cashflow strip + Clients ledger + 1-tap chaser', competitor: 'Scattered folders of .docx files' },
      { feature: 'Official Payment Receipts', invoiceApp: 'Auto-generated when marked Paid', competitor: 'Must rebuild a second document' },
      { feature: 'NRS E-Invoicing Readiness', invoiceApp: 'UBL 2.1 payload, TIN validation & IRN/QR', competitor: 'Not compliant with structured e-invoicing' },
    ],
    faqs: [
      {
        q: 'Is InvoiceApp.ng really faster than editing a Word invoice template?',
        a: 'Yes. Your business details, bank account, saved clients, and Products/Services Catalog autofill automatically, so creating a repeat invoice takes less than 30 seconds on mobile or desktop.',
      },
      {
        q: 'Can I back up my invoices locally like Excel files?',
        a: 'Yes. You can export your invoices and expenses to CSV (including QuickBooks, Xero, and NRS TaxPro Max formats) or download a complete JSON workspace backup anytime.',
      },
    ],
  },
  {
    slug: 'invoice-generator-free-nigeria',
    competitorName: 'Generic Free Invoice Makers',
    title: 'Best Free Invoice App in Nigeria (2026) — Compare Features & Pricing | InvoiceApp.ng',
    description:
      'Compare the best free invoice apps in Nigeria for freelancers, contractors, and SMEs. See why InvoiceApp.ng leads on VAT 7.5%, WHT, WhatsApp PDF sharing, and NRS MBS.',
    h1: 'Best Free Invoice App in Nigeria for Freelancers & SMEs',
    eyebrow: '2026 Nigeria Comparison',
    intro:
      'Most free online invoice generators are built for US or UK businesses: they default to USD, ignore Nigerian Withholding Tax, lack WhatsApp workflows, and put paywalls in front of basic PDF downloads. InvoiceApp.ng is built from the ground up for Nigeria.',
    verdict:
      'Start free with unlimited A4 PDFs, WhatsApp sharing, 7.5% VAT, and WHT — and scale affordably in Naira (NGN 990/mo Starter or NGN 5,000/mo Pro) as your business grows.',
    rows: [
      { feature: 'Unlimited Free A4 PDF Downloads', invoiceApp: 'Yes — free forever', competitor: 'Often capped at 3–5 invoices/mo' },
      { feature: 'Default Nigerian Naira (NGN) & 7.5% VAT', invoiceApp: 'Pre-configured out of the box', competitor: 'Defaults to USD / Sales Tax' },
      { feature: 'Withholding Tax (2% / 5% / 10%)', invoiceApp: 'Built-in WHT deduction line', competitor: 'Missing' },
      { feature: 'Quick Mode for Mobile Phones', invoiceApp: 'Dedicated Quick Mode + Full Mode', competitor: 'Cramped desktop tables on mobile' },
      { feature: 'Moniepoint, OPay, Paystack & NIP Banks', invoiceApp: 'All 70+ Nigerian banks pre-loaded', competitor: 'Generic IBAN/SWIFT fields' },
      { feature: 'NRS MBS e-Invoicing & Credit Note 381', invoiceApp: 'Built for Nigeria NRS standards', competitor: 'Not supported' },
    ],
    faqs: [
      {
        q: 'What makes an invoice app truly Nigeria-ready?',
        a: 'A Nigeria-ready invoice app must handle 7.5% VAT, 2%/5%/10% WHT, Naira Amount in Words, 10-digit NUBAN bank account validation, WhatsApp PDF delivery, mobilization deposits (50%–70%), and NRS MBS UBL 2.1 structure.',
      },
      {
        q: 'Does InvoiceApp.ng work offline when Nigerian mobile data drops?',
        a: 'Yes. InvoiceApp.ng works as a Progressive Web App (PWA) with local draft persistence and automatic sync when you reconnect.',
      },
    ],
  },
];
