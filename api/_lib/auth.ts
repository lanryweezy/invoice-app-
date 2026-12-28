import type { VercelRequest, VercelResponse } from '@vercel/node';
import * as admin from 'firebase-admin';

export function ensureFirebaseAdmin(): admin.app.App | null {
  if (!admin.apps.length) {
    try {
      const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT;
      if (serviceAccount) {
        admin.initializeApp({ credential: admin.credential.cert(JSON.parse(serviceAccount)) });
      } else {
        admin.initializeApp({ credential: admin.credential.applicationDefault() });
      }
    } catch (error) {
      console.error('[api/_lib/auth] Failed to initialize Firebase Admin:', error);
      return null;
    }
  }
  return admin.apps[0] || null;
}

export function setCorsHeaders(res: VercelResponse): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-API-Key, Mcp-Session-Id');
}

/**
 * Authenticates an API or MCP request using either:
 * 1) A Firebase ID Token in `Authorization: Bearer <idToken>`
 * 2) An InvoiceApp CLI / API Token in `X-API-Key: <token>` or `Authorization: Bearer <token>`
 *    matched against Firestore `users/{uid}/cliToken/current`.
 */
export async function authenticateRequest(req: VercelRequest): Promise<{ uid: string; authType: 'firebase' | 'api-key' } | null> {
  const app = ensureFirebaseAdmin();
  if (!app) return null;

  const xApiKey = typeof req.headers['x-api-key'] === 'string' ? req.headers['x-api-key'].trim() : '';
  const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization.trim() : '';
  const bearer = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';

  const candidate = xApiKey || bearer;
  if (!candidate) return null;

  // 1. Try Firebase ID token (JWTs contain two dots)
  if (!xApiKey && candidate.split('.').length === 3) {
    try {
      const decoded = await admin.auth().verifyIdToken(candidate);
      return { uid: decoded.uid, authType: 'firebase' };
    } catch {
      // Fall through to CLI/API token lookup
    }
  }

  // 2. Try InvoiceApp CLI / API token in Firestore
  try {
    const db = admin.firestore();
    const snap = await db.collectionGroup('cliToken').where('token', '==', candidate).limit(1).get();
    if (!snap.empty) {
      const tokenDoc = snap.docs[0];
      const userDoc = tokenDoc.ref.parent.parent;
      if (userDoc?.id) {
        tokenDoc.ref.set({ lastUsed: new Date().toISOString() }, { merge: true }).catch(() => {});
        return { uid: userDoc.id, authType: 'api-key' };
      }
    }
  } catch (err) {
    console.error('[api/_lib/auth] API key verification failed:', err);
  }

  return null;
}
