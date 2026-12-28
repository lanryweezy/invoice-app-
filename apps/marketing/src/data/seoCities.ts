export interface NigerianCityPage {
  slug: string;
  city: string;
  state: string;
  businessHubs: string;
  title: string;
  description: string;
  h1: string;
  intro: string;
  localSectors: string[];
  featuredTemplateSlugs: string[];
}

export const nigerianCityPages: NigerianCityPage[] = [
  {
    slug: 'lagos',
    city: 'Lagos',
    state: 'Lagos State',
    businessHubs: 'Victoria Island, Lekki, Ikeja, Yaba & Surulere',
    title: 'Free Invoice App in Lagos, Nigeria — VAT, WHT & NRS Ready | InvoiceApp.ng',
    description:
      'Create clean A4 PDF invoices for Lagos businesses and freelancers across Lekki, VI, Ikeja, and Yaba. Built-in 7.5% VAT, WHT, Amount in Words, Paystack/Moniepoint, and WhatsApp sharing.',
    h1: 'The Free Invoice App for Lagos Businesses & Freelancers',
    intro:
      'Whether you run a tech agency in Yaba, a fashion house in Lekki, an engineering firm on Victoria Island, or a supply business in Ikeja, InvoiceApp.ng helps you send corporate-grade PDF invoices and collect faster on WhatsApp.',
    localSectors: ['Tech & Software Agencies', 'Fashion & Bespoke Tailoring', 'Solar & EPC Contractors', 'Short-let & Real Estate Managers', 'Events & Catering Vendors'],
    featuredTemplateSlugs: [
      'freelance-developer-invoice-nigeria',
      'fashion-design-tailoring-invoice-lagos',
      'solar-installation-invoice-template-lagos',
      'digital-marketing-agency-invoice-lagos',
    ],
  },
  {
    slug: 'abuja',
    city: 'Abuja',
    state: 'FCT Abuja',
    businessHubs: 'Wuse II, Maitama, Garki, Gwarinpa & Central Business District',
    title: 'Free Invoice App in Abuja (FCT) — Corporate, MDA & NRS Ready | InvoiceApp.ng',
    description:
      'Generate professional invoices and receipts in Abuja with TIN, CAC, 7.5% VAT, 5%/10% WHT, Amount in Words, and NRS MBS UBL 2.1 fields for FCT contractors and consultants.',
    h1: 'Corporate & Contractor Invoice App for Abuja (FCT)',
    intro:
      'Abuja procurement teams, NGOs, real estate firms, and government contractors require exact TIN/CAC fields, Amount in Words, and itemized VAT and WHT deductions. InvoiceApp.ng generates compliant A4 PDFs in under a minute.',
    localSectors: ['Government & NGO Contractors', 'Management & Legal Consultants', 'Real Estate & Construction Firms', 'Bookkeeping & Tax Advisers', 'Hospitality & Beauty Services'],
    featuredTemplateSlugs: [
      'construction-invoice-nigeria',
      'law-firm-legal-invoice-nigeria',
      'real-estate-agent-invoice-template-abuja',
      'freelance-bookkeeping-invoice-template-abuja',
    ],
  },
  {
    slug: 'port-harcourt',
    city: 'Port Harcourt',
    state: 'Rivers State',
    businessHubs: 'GRA Phase 2, Trans-Amadi, Eleme & Rumuola',
    title: 'Free Invoice App in Port Harcourt — Oil & Gas, VAT & WHT Ready | InvoiceApp.ng',
    description:
      'Built for Port Harcourt oil and gas servicing contractors, logistics companies, and SMEs. Automatic 7.5% VAT, WHT deductions, Amount in Words, and NRS MBS readiness.',
    h1: 'Invoice App for Port Harcourt Contractors & SMEs',
    intro:
      'From Trans-Amadi oil and gas servicing vendors to GRA creative studios and corporate caterers, InvoiceApp.ng produces structured invoices with PO references, 7.5% VAT, WHT credits, and instant WhatsApp PDF delivery.',
    localSectors: ['Oil & Gas Servicing Contractors', 'Marine & Interstate Logistics', 'Corporate Catering & Events', 'Design & Media Studios', 'Facility Management & Cleaning'],
    featuredTemplateSlugs: [
      'oil-and-gas-contractor-invoice-nigeria',
      'construction-invoice-nigeria',
      'catering-services-invoice-port-harcourt',
      'graphic-design-invoice-template-port-harcourt',
    ],
  },
  {
    slug: 'ibadan',
    city: 'Ibadan',
    state: 'Oyo State',
    businessHubs: 'Bodija, Ring Road, Dugbe, Akobo & Jericho',
    title: 'Free Invoice App in Ibadan, Oyo State — PDF, VAT & WhatsApp | InvoiceApp.ng',
    description:
      'Fast, free invoicing for Ibadan logistics operators, solar installers, schools, clinics, and SMEs. Download A4 PDFs, track deposits, and chase overdue invoices on WhatsApp.',
    h1: 'Free Invoice & Receipt App for Ibadan Businesses',
    intro:
      'Ibadan SMEs across Bodija, Ring Road, and Dugbe use InvoiceApp.ng to replace handwritten receipt booklets with clean A4 PDFs, automated payment receipts, and 1-tap WhatsApp Client Statements.',
    localSectors: ['Interstate Logistics & Delivery', 'Solar Sales & Maintenance', 'Private Schools & Academies', 'Clinics & Diagnostic Labs', 'Wholesale & Retail Suppliers'],
    featuredTemplateSlugs: [
      'logistics-delivery-service-invoice-ibadan',
      'solar-system-maintenance-invoice-ibadan',
      'school-fees-invoice-nigeria',
      'payment-receipt-template-nigeria',
    ],
  },
  {
    slug: 'kano',
    city: 'Kano',
    state: 'Kano State',
    businessHubs: 'Sabon Gari, Bompai, Nasarawa GRA & Kantin Kwari',
    title: 'Free Invoice App in Kano, Nigeria — Wholesale, Haulage & VAT | InvoiceApp.ng',
    description:
      'Create clean wholesale, haulage, and commercial invoices in Kano with 7.5% VAT, mobilization deposit tracking, Moniepoint/NIP bank details, and instant WhatsApp PDF sharing.',
    h1: 'Free Invoice App for Kano Wholesalers, Traders & Haulage',
    intro:
      'Track credit sales, partial deposits, and interstate haulage invoices across Kano with zero paperwork headaches. Send Client Statements of Account directly on WhatsApp and export TaxPro Max VAT schedules in one click.',
    localSectors: ['Wholesale Trade & Textiles', 'Interstate Freight & Haulage', 'Agro-Processing & Supply', 'Manufacturing & Bompai Industrial SMEs', 'Medical & Pharmaceutical Supply'],
    featuredTemplateSlugs: [
      'logistics-invoice-nigeria',
      'vat-invoice-template-nigeria',
      'proforma-invoice-template-nigeria',
      'payment-receipt-template-nigeria',
    ],
  },
  {
    slug: 'enugu',
    city: 'Enugu',
    state: 'Enugu State',
    businessHubs: 'Independence Layout, New Haven, GRA & Ogui',
    title: 'Free Invoice App in Enugu, Nigeria — SMEs, Freelancers & Clinics | InvoiceApp.ng',
    description:
      'Free Nigerian invoice and payment receipt generator for Enugu businesses, freelancers, hotels, and contractors. Includes 7.5% VAT, WHT, Amount in Words, and WhatsApp sharing.',
    h1: 'Free Invoice & Receipt App for Enugu Businesses',
    intro:
      'Businesses across Independence Layout, New Haven, and Enugu GRA rely on fast mobile invoicing. Draft invoices in Quick Mode on your phone, collect deposits via bank transfer or Paystack, and issue official PDF receipts instantly.',
    localSectors: ['Tech Freelancers & Agencies', 'Hotels & Hospitality', 'Clinics & Healthcare', 'Construction & Real Estate', 'Cleaning & Facility Services'],
    featuredTemplateSlugs: [
      'freelance-developer-invoice-nigeria',
      'hotel-hospitality-invoice-nigeria',
      'medical-clinic-invoice-nigeria',
      'cleaning-service-invoice-nigeria',
    ],
  },
];
