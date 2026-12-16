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
    console.error("[api/nrs] Failed to initialize Firebase Admin", error);
  }
}

type NrsAction =
  | "validate_irn"
  | "validate_invoice"
  | "sign_invoice"
  | "confirm_invoice"
  | "update_payment"
  | "resources";

const ALLOWED_RESOURCES = new Set([
  "hsn",
  "service-codes",
  "tax-categories",
  "currencies",
  "states",
  "lgas",
  "invoice-types",
]);

const REQUEST_TIMEOUT_MS = 15_000;

function getMbsConfig() {
  const isSandbox = process.env.NRS_SANDBOX !== "false";
  const baseUrl = (
    process.env.NRS_MBS_BASE_URL ||
    (isSandbox ? "https://sandbox.einvoice.nrs.gov.ng/api/v1" : "https://einvoice.nrs.gov.ng/api/v1")
  ).replace(/\/+$/, "");

  return {
    isSandbox,
    baseUrl,
    apiKey: process.env.NRS_API_KEY || "",
    apiSecret: process.env.NRS_API_SECRET || "",
    serviceId: process.env.NRS_SERVICE_ID || "DEMO0001",
    businessId: process.env.NRS_BUSINESS_ID || "",
    publicKeyPem: process.env.NRS_PUBLIC_KEY_PEM || "",
  };
}

function buildEncryptedQrPayload(irn: string, publicKeyPem: string): {
  rawPayload: string;
  encryptedPayload: string;
  encrypted: boolean;
} {
  const unixTs = Math.floor(Date.now() / 1000);
  const rawPayload = `${irn}.${unixTs}`;

  if (!publicKeyPem) {
    return { rawPayload, encryptedPayload: rawPayload, encrypted: false };
  }

  try {
    const normalizedPem = publicKeyPem.replace(/\\n/g, "\n");
    const encryptedBuffer = crypto.publicEncrypt(
      {
        key: normalizedPem,
        padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
        oaepHash: "sha256",
      },
      Buffer.from(rawPayload, "utf8")
    );
    return {
      rawPayload,
      encryptedPayload: encryptedBuffer.toString("base64"),
      encrypted: true,
    };
  } catch (err) {
    console.error("[api/nrs] RSA QR encryption failed, falling back to raw payload:", err);
    return { rawPayload, encryptedPayload: rawPayload, encrypted: false };
  }
}

async function forwardToMbs(
  url: string,
  method: "GET" | "POST" | "PATCH",
  apiKey: string,
  apiSecret: string,
  body?: unknown
): Promise<{ status: number; data: unknown }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      ...(apiSecret ? { "x-api-secret": apiSecret } : {}),
    };

    const response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const data = await response.json().catch(() => ({ message: response.statusText }));
    return { status: response.status, data };
  } finally {
    clearTimeout(timeout);
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing or invalid authorization token" });
  }

  try {
    const token = authHeader.slice(7);
    await admin.auth().verifyIdToken(token);
  } catch {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const { action, payload, irn, resourceType } = (req.body || {}) as {
    action?: NrsAction;
    payload?: Record<string, unknown>;
    irn?: string;
    resourceType?: string;
  };

  if (!action) {
    return res.status(400).json({ error: "Missing action" });
  }

  const cfg = getMbsConfig();

  // If NRS_API_KEY is not configured yet, run deterministic sandbox simulation
  // so clients can test IRN generation, UBL validation, and QR rendering safely.
  if (!cfg.apiKey) {
    const effectiveIrn =
      irn ||
      (typeof payload?.irn === "string" ? payload.irn : "") ||
      `INV001-${cfg.serviceId}-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}`;

    if (action === "validate_irn") {
      const valid = /^[A-Za-z0-9]+-[A-Za-z0-9]{6,12}-\d{8}$/.test(effectiveIrn);
      return res.status(200).json({
        mode: "sandbox-simulation",
        valid,
        irn: effectiveIrn,
        message: valid
          ? "IRN format valid (sandbox simulation — set NRS_API_KEY for live MBS clearance)"
          : "Invalid IRN format. Expected {InvoiceNumber}-{ServiceID}-{YYYYMMDD}",
      });
    }

    if (action === "validate_invoice") {
      return res.status(200).json({
        mode: "sandbox-simulation",
        valid: true,
        irn: effectiveIrn,
        message: "UBL 2.1 payload validated in sandbox simulation mode",
      });
    }

    if (action === "sign_invoice") {
      const csid = `CSID-SIM-${crypto.randomBytes(8).toString("hex").toUpperCase()}`;
      const qr = buildEncryptedQrPayload(effectiveIrn, cfg.publicKeyPem);
      return res.status(200).json({
        mode: "sandbox-simulation",
        success: true,
        irn: effectiveIrn,
        csid,
        qrPayload: qr.encryptedPayload,
        qrEncrypted: qr.encrypted,
        clearedAt: new Date().toISOString(),
        message: "Invoice cleared in sandbox simulation mode. Configure NRS_API_KEY and NRS_SERVICE_ID for live MBS clearance.",
      });
    }

    if (action === "confirm_invoice") {
      return res.status(200).json({
        mode: "sandbox-simulation",
        irn: effectiveIrn,
        status: "CLEARED_SANDBOX",
      });
    }

    if (action === "update_payment") {
      return res.status(200).json({
        mode: "sandbox-simulation",
        irn: effectiveIrn,
        updated: true,
      });
    }

    if (action === "resources") {
      return res.status(200).json({
        mode: "sandbox-simulation",
        resourceType: resourceType || "hsn",
        items: [],
        message: "Configure NRS_API_KEY to fetch live NRS MBS reference code lists.",
      });
    }

    return res.status(400).json({ error: `Unsupported action: ${action}` });
  }

  try {
    if (action === "validate_irn") {
      const result = await forwardToMbs(
        `${cfg.baseUrl}/invoice/irn/validate`,
        "POST",
        cfg.apiKey,
        cfg.apiSecret,
        payload || { irn, business_id: cfg.businessId }
      );
      return res.status(result.status).json(result.data);
    }

    if (action === "validate_invoice") {
      const result = await forwardToMbs(
        `${cfg.baseUrl}/invoice/validate`,
        "POST",
        cfg.apiKey,
        cfg.apiSecret,
        payload
      );
      return res.status(result.status).json(result.data);
    }

    if (action === "sign_invoice") {
      const result = await forwardToMbs(
        `${cfg.baseUrl}/invoice/sign`,
        "POST",
        cfg.apiKey,
        cfg.apiSecret,
        payload
      );
      const effectiveIrn = irn || (typeof payload?.irn === "string" ? payload.irn : "");
      const qr = effectiveIrn ? buildEncryptedQrPayload(effectiveIrn, cfg.publicKeyPem) : null;
      return res.status(result.status).json({
        ...(typeof result.data === "object" && result.data !== null ? result.data : { raw: result.data }),
        ...(qr ? { qrPayload: qr.encryptedPayload, qrEncrypted: qr.encrypted } : {}),
      });
    }

    if (action === "confirm_invoice") {
      if (!irn) return res.status(400).json({ error: "Missing irn" });
      const result = await forwardToMbs(
        `${cfg.baseUrl}/invoice/confirm/${encodeURIComponent(irn)}`,
        "GET",
        cfg.apiKey,
        cfg.apiSecret
      );
      return res.status(result.status).json(result.data);
    }

    if (action === "update_payment") {
      if (!irn) return res.status(400).json({ error: "Missing irn" });
      const result = await forwardToMbs(
        `${cfg.baseUrl}/invoice/update/${encodeURIComponent(irn)}`,
        "PATCH",
        cfg.apiKey,
        cfg.apiSecret,
        payload
      );
      return res.status(result.status).json(result.data);
    }

    if (action === "resources") {
      const safeType = resourceType && ALLOWED_RESOURCES.has(resourceType) ? resourceType : "hsn";
      const result = await forwardToMbs(
        `${cfg.baseUrl}/invoice/resources/${safeType}`,
        "GET",
        cfg.apiKey,
        cfg.apiSecret
      );
      return res.status(result.status).json(result.data);
    }

    return res.status(400).json({ error: `Unsupported action: ${action}` });
  } catch (error) {
    const isTimeout = error instanceof Error && error.name === "AbortError";
    console.error("[api/nrs] Upstream MBS request failed:", error);
    return res.status(isTimeout ? 504 : 502).json({
      error: isTimeout ? "NRS MBS request timed out" : "Failed to reach NRS MBS gateway",
    });
  }
}
