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
  {
    slug: 'benin-city',
    city: 'Benin City',
    state: 'Edo State',
    businessHubs: 'GRA, Ring Road, Sapele Road & Ugbowo',
    title: 'Free Invoice App in Benin City, Edo State — PDF, VAT & WhatsApp | InvoiceApp.ng',
    description:
      'Generate professional invoices and receipts in Benin City with 7.5% VAT, WHT, Naira Amount in Words, Moniepoint/NIP bank details, and 1-tap WhatsApp PDF sharing.',
    h1: 'Free Invoice & Receipt App for Benin City Businesses',
    intro:
      'Entrepreneurs, schools, clinics, and contractors across Benin GRA, Sapele Road, and Ugbowo use InvoiceApp.ng to send clean A4 PDF invoices and issue official payment receipts in seconds.',
    localSectors: ['Schools & Academies', 'Hospitality & Events', 'Clinics & Diagnostics', 'Construction & Civil Works', 'Retail & Wholesale Trade'],
    featuredTemplateSlugs: [
      'school-fees-invoice-nigeria',
      'construction-invoice-nigeria',
      'medical-clinic-invoice-nigeria',
      'payment-receipt-template-nigeria',
    ],
  },
  {
    slug: 'warri',
    city: 'Warri',
    state: 'Delta State',
    businessHubs: 'Effurun, Enerhen, Ekpan & Refinery Road',
    title: 'Free Invoice App in Warri, Delta State — Oil & Gas, VAT & WHT Ready | InvoiceApp.ng',
    description:
      'Invoice app built for Warri and Effurun oil & gas servicing vendors, marine logistics contractors, and SMEs. Includes PO references, 7.5% VAT, 2%/5% WHT, and Amount in Words.',
    h1: 'Contractor & SME Invoice App for Warri (Delta State)',
    intro:
      'From Effurun marine servicing firms to Ekpan supply contractors, InvoiceApp.ng creates procurement-ready tax invoices with TIN, CAC, WHT deductions, and instant WhatsApp PDF delivery.',
    localSectors: ['Oil & Gas Servicing', 'Marine & Fleet Logistics', 'Engineering & Fabrication', 'Car Hire & Protocol Services', 'Corporate Supply Vendors'],
    featuredTemplateSlugs: [
      'oil-and-gas-contractor-invoice-nigeria',
      'logistics-invoice-nigeria',
      'car-rental-transport-invoice-nigeria',
      'vat-invoice-template-nigeria',
    ],
  },
  {
    slug: 'owerri',
    city: 'Owerri',
    state: 'Imo State',
    businessHubs: 'New Owerri, World Bank, Ikenegbu & Wetheral Road',
    title: 'Free Invoice App in Owerri, Imo State — Hotels, Events & SMEs | InvoiceApp.ng',
    description:
      'Free Nigerian invoice and receipt generator for Owerri hotels, event planners, fashion houses, and freelancers. Built-in 7.5% VAT, deposits, and instant WhatsApp sharing.',
    h1: 'Free Invoice & Receipt App for Owerri Businesses',
    intro:
      'Owerri hospitality venues, fashion designers, and growing SMEs across New Owerri and Ikenegbu use InvoiceApp.ng to track 50%/70% booking deposits and share clean PDF receipts on WhatsApp.',
    localSectors: ['Hotels & Short-lets', 'Events & Catering', 'Fashion & Tailoring', 'Digital & Creative Freelancers', 'Cleaning & Facility Services'],
    featuredTemplateSlugs: [
      'hotel-hospitality-invoice-nigeria',
      'fashion-designer-invoice-nigeria',
      'cleaning-service-invoice-nigeria',
      'payment-receipt-template-nigeria',
    ],
  },
  {
    slug: 'kaduna',
    city: 'Kaduna',
    state: 'Kaduna State',
    businessHubs: 'Barnawa, Ungwan Rimi, Kakuri & Ahmadu Bello Way',
    title: 'Free Invoice App in Kaduna, Nigeria — Contractors, Agro & SMEs | InvoiceApp.ng',
    description:
      'Create NRS-ready A4 PDF invoices in Kaduna with TIN, 7.5% VAT, 2%/5% WHT, mobilization deposit tracking, and TaxPro Max VAT/WHT CSV exports.',
    h1: 'Free Invoice App for Kaduna Contractors & SMEs',
    intro:
      'Serving industrial suppliers in Kakuri, consultants in Ungwan Rimi, and logistics operators along Ahmadu Bello Way with fast mobile invoicing and automated receipt tracking.',
    localSectors: ['Agro-Supply & Distribution', 'Construction & Engineering', 'Interstate Haulage', 'Private Schools & Clinics', 'Consulting & Legal Services'],
    featuredTemplateSlugs: [
      'construction-invoice-nigeria',
      'logistics-invoice-nigeria',
      'proforma-invoice-template-nigeria',
      'vat-invoice-template-nigeria',
    ],
  },
  {
    slug: 'abeokuta',
    city: 'Abeokuta',
    state: 'Ogun State',
    businessHubs: 'Ibara GRA, Oke-Ilewo, Panseke & Sagamu Industrial Corridor',
    title: 'Free Invoice App in Abeokuta & Ogun State — Manufacturing & SMEs | InvoiceApp.ng',
    description:
      'Free invoice and receipt app for Abeokuta and Ogun State industrial suppliers, schools, clinics, and freelancers. Supports 7.5% VAT, WHT, Amount in Words, and WhatsApp PDFs.',
    h1: 'Free Invoice App for Abeokuta & Ogun State Businesses',
    intro:
      'From factories and haulage fleets across Ogun State to SMEs in Ibara GRA and Oke-Ilewo, InvoiceApp.ng automates VAT/WHT billing, Client Statements, and NRS MBS readiness.',
    localSectors: ['Industrial Supply & Manufacturing', 'Logistics & Freight', 'Real Estate & Construction', 'Schools & Healthcare', 'Freelancers & Agencies'],
    featuredTemplateSlugs: [
      'vat-invoice-template-nigeria',
      'logistics-invoice-nigeria',
      'school-fees-invoice-nigeria',
      'proforma-invoice-template-nigeria',
    ],
  },
  {
    slug: 'uyo',
    city: 'Uyo',
    state: 'Akwa Ibom State',
    businessHubs: 'Ewet Housing, Shelter Afrique, Oron Road & Ikot Ekpene Road',
    title: 'Free Invoice App in Uyo, Akwa Ibom — Contractors, Tech & Hospitality | InvoiceApp.ng',
    description:
      'Create clean A4 PDF invoices and payment receipts in Uyo with 7.5% VAT, WHT deductions, Amount in Words, Moniepoint/Paystack links, and WhatsApp sharing.',
    h1: 'Free Invoice App for Uyo Businesses & Contractors',
    intro:
      'Tech founders, engineering contractors, hotels, and service vendors across Ewet Housing and Shelter Afrique use InvoiceApp.ng to send corporate-grade invoices and collect faster.',
    localSectors: ['Engineering & Construction', 'Hotels & Tourism', 'Tech & Remote Freelancers', 'Oil & Gas Support Services', 'Corporate Procurement Vendors'],
    featuredTemplateSlugs: [
      'oil-and-gas-contractor-invoice-nigeria',
      'hotel-hospitality-invoice-nigeria',
      'freelance-developer-invoice-nigeria',
      'construction-invoice-nigeria',
    ],
  },
];
