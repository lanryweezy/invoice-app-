import type { VercelRequest, VercelResponse } from "@vercel/node";
import crypto from "crypto";
import * as admin from "firebase-admin";

if (!admin.apps.length) {
  try {
    const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (serviceAccount) {
      admin.initializeApp({ credential: admin.credential.cert(JSON.parse(serviceAccount)) });
    } else {
      admin.initializeApp({ credential: admin.credential.applicationDefault() });
    }
  } catch (error) {
    console.error("[api/webhook-test] Failed to initialize Firebase Admin", error);
  }
}

const REQUEST_TIMEOUT_MS = 10_000;

function isAllowedWebhookUrl(rawUrl: string): { ok: boolean; reason?: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, reason: "Invalid URL format" };
  }

  if (parsed.protocol !== "https:") {
    return { ok: false, reason: "Webhook URL must use HTTPS" };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  ) {
    return { ok: false, reason: "Private or local network URLs are not allowed" };
  }

  return { ok: true };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing authorization token" });
  }

  let uid = "";
  try {
    const decoded = await admin.auth().verifyIdToken(authHeader.slice(7));
    uid = decoded.uid;
  } catch {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const { url, provider, secret, event, invoiceData } = (req.body || {}) as {
    url?: string;
    provider?: string;
    secret?: string;
    event?: string;
    invoiceData?: Record<string, unknown>;
  };

  if (!url || typeof url !== "string") {
    return res.status(400).json({ error: "Webhook URL is required" });
  }

  const check = isAllowedWebhookUrl(url.trim());
  if (!check.ok) {
    return res.status(400).json({ error: check.reason });
  }

  const eventName = event || "invoice.test";
  const timestamp = new Date().toISOString();
  const dataBlock = invoiceData || {
    invoiceNumber: "INV-TEST-001",
    status: "Paid",
    currency: "NGN",
    subtotal: 150000,
    vat: 11250,
    total: 161250,
    clientName: "Sample Nigerian Client Ltd",
    nrsIrn: "INVTEST001-DEMO0001-20261216",
  };

  // Slack incoming webhooks expect a `text` field; Zapier/Make/custom accept structured JSON
  const payload =
    provider === "slack"
      ? {
          text:
            eventName === "invoice.test"
              ? `[InvoiceApp.ng] Test notification connected successfully (${timestamp}).`
              : `[InvoiceApp.ng] ${eventName}: Invoice #${String(dataBlock.invoiceNumber || '')} (${String(dataBlock.currency || 'NGN')} ${Number(dataBlock.total || 0).toLocaleString()}) — Client: ${String(dataBlock.clientName || 'N/A')}`,
        }
      : {
          event: eventName,
          timestamp,
          source: "invoiceapp.ng",
          userId: uid,
          data: dataBlock,
        };

  const bodyString = JSON.stringify(payload);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "User-Agent": "InvoiceApp-Webhooks/1.0",
    "X-InvoiceApp-Event": eventName,
    "X-InvoiceApp-Timestamp": timestamp,
  };

  if (secret && typeof secret === "string" && secret.trim()) {
    const sig = crypto.createHmac("sha256", secret.trim()).update(bodyString).digest("hex");
    headers["X-InvoiceApp-Signature"] = `sha256=${sig}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const start = Date.now();

  try {
    const upstream = await fetch(url.trim(), {
      method: "POST",
      headers,
      body: bodyString,
      signal: controller.signal,
    });
    const latencyMs = Date.now() - start;

    return res.status(200).json({
      success: upstream.ok,
      statusCode: upstream.status,
      latencyMs,
      message: upstream.ok
        ? `Delivered (${upstream.status}) in ${latencyMs}ms`
        : `Endpoint responded with HTTP ${upstream.status}`,
    });
  } catch (error) {
    const isTimeout = error instanceof Error && error.name === "AbortError";
    return res.status(isTimeout ? 504 : 502).json({
      success: false,
      error: isTimeout ? "Webhook request timed out after 10s" : "Could not reach webhook endpoint",
    });
  } finally {
    clearTimeout(timeout);
  }
}
