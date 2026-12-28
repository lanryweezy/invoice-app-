import type { Invoice } from '../types';
import { generateSecureId } from './crypto';
import { trackEvent } from './analytics';
import { getErrorMessage } from './error';
import { auth, db, doc, getDoc, setDoc } from '../services/firebase';

const STORAGE_KEY = 'invoiceapp_portal_links';

export interface StoredPortalLink {
  invoiceNumber: string;
  clientName: string;
  clientEmail: string;
  total: number;
  currency: Invoice['currency'];
  status: Invoice['status'];
  createdAt: string;
  ownerUid?: string;
  paymentConfirmedByClient?: boolean;
  paymentConfirmedAt?: string;
  paymentReference?: string;
  paymentProofImage?: string;
  invoice?: Invoice;
}

export function generatePortalToken(): string {
  return generateSecureId(64).toLowerCase();
}

export function createPortalLink(invoice: Invoice): string {
  const token = invoice.portalToken || generatePortalToken();
  const baseUrl = 'https://www.invoiceapp.ng';

  const record: StoredPortalLink = {
    invoiceNumber: invoice.invoiceNumber,
    clientName: invoice.client.name,
    clientEmail: invoice.client.email,
    total: invoice.total || 0,
    currency: invoice.currency,
    status: invoice.status,
    createdAt: new Date().toISOString(),
    invoice: { ...invoice, portalToken: token },
  };

  const links = getStoredLinks();
  links[token] = record;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(links));
  } catch (error) {
    console.error('Failed to save portal link locally', { error: getErrorMessage(error) });
  }

  // Sync to Firestore in the background so clients can open the link on any phone/device
  const currentUser = auth?.currentUser;
  if (currentUser && db) {
    const cloudRecord: StoredPortalLink = {
      ...record,
      ownerUid: currentUser.uid,
    };
    setDoc(doc(db, 'portalLinks', token), cloudRecord, { merge: true }).catch((err) => {
      console.warn('[portalLinks] Background Firestore sync failed:', getErrorMessage(err));
    });
  }

  return `${baseUrl}/portal/${token}`;
}

export function getPortalLink(token: string): StoredPortalLink | null {
  const links = getStoredLinks();
  return links[token] || null;
}

/**
 * Resolves a portal link locally first, then falls back to Firestore
 * so links shared via WhatsApp/Email open reliably on any client device.
 */
export async function fetchPortalLink(token: string): Promise<StoredPortalLink | null> {
  const local = getPortalLink(token);
  if (local?.invoice) return local;

  if (!token || !db) return local;
  try {
    const snap = await getDoc(doc(db, 'portalLinks', token));
    if (snap.exists()) {
      return snap.data() as StoredPortalLink;
    }
  } catch (error) {
    console.warn('[portalLinks] Firestore lookup failed:', getErrorMessage(error));
  }
  return local;
}

export async function confirmPortalPayment(
  token: string,
  proof?: { paymentReference?: string; paymentProofImage?: string }
): Promise<void> {
  const confirmedAt = new Date().toISOString();
  const payload = {
    paymentConfirmedByClient: true,
    paymentConfirmedAt: confirmedAt,
    ...(proof?.paymentReference ? { paymentReference: proof.paymentReference } : {}),
    ...(proof?.paymentProofImage ? { paymentProofImage: proof.paymentProofImage } : {}),
  };

  const links = getStoredLinks();
  if (links[token]) {
    links[token] = {
      ...links[token],
      ...payload,
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(links));
    } catch {
      // Ignore storage error
    }
  }

  if (token && db) {
    try {
      await setDoc(doc(db, 'portalLinks', token), payload, { merge: true });
    } catch (error) {
      console.warn('[portalLinks] Cloud payment confirmation update failed:', getErrorMessage(error));
    }
  }
}

function getStoredLinks(): Record<string, StoredPortalLink> {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch (error) {
    console.error('Failed to load portal links from storage', { event: 'portal_links.load.failed', error: getErrorMessage(error) });
    try { trackEvent('portal_links_load_failed', { error: String(error) }); } catch {}
    return {};
  }
}
