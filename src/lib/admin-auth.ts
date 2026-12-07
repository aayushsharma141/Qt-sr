import crypto from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE_NAME = "qt_admin_session";
const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function getAdminPasscode(): string | undefined {
  return process.env.ADMIN_PASSCODE || (
    process.env.NODE_ENV === "production" ? undefined : "studio2026"
  );
}

function getSessionSecret(): string | undefined {
  return process.env.ADMIN_SESSION_SECRET || (
    process.env.NODE_ENV === "production"
      ? undefined
      : "smart-quotation-builder-dev-secret-change-before-production"
  );
}

/**
 * Production must never silently fall back to known development credentials.
 * Require a passphrase of at least 16 characters and a signing secret of at
 * least 32 characters before enabling admin authentication.
 */
export function isAdminAuthConfigured(): boolean {
  if (process.env.NODE_ENV !== "production") return true;
  const passcode = getAdminPasscode();
  const secret = getSessionSecret();
  return Boolean(passcode && passcode.length >= 16 && secret && secret.length >= 32);
}

export function createSessionToken(): string {
  const secret = getSessionSecret();
  if (!secret || !isAdminAuthConfigured()) {
    throw new Error("Admin authentication is not configured securely.");
  }

  const issuedAt = Date.now().toString();
  const hmac = crypto
    .createHmac("sha256", secret)
    .update(`admin:${issuedAt}`)
    .digest("hex");
  return `${issuedAt}.${hmac}`;
}

export function verifySessionToken(token?: string | null): boolean {
  if (!token || !isAdminAuthConfigured()) return false;
  const secret = getSessionSecret();
  if (!secret) return false;

  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [issuedAt, signature] = parts;
  if (!/^\d{10,16}$/.test(issuedAt) || !/^[a-f0-9]{64}$/i.test(signature)) {
    return false;
  }

  const ageMs = Date.now() - Number(issuedAt);
  if (!Number.isFinite(ageMs) || ageMs < 0 || ageMs > SESSION_MAX_AGE_MS) {
    return false;
  }

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`admin:${issuedAt}`)
    .digest();
  const supplied = Buffer.from(signature, "hex");
  return supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
}

export function verifyAdminPasscodeInput(input: string): boolean {
  const expected = getAdminPasscode();
  if (!expected || !isAdminAuthConfigured()) return false;

  // Hashing both inputs gives timingSafeEqual fixed-length buffers.
  const expectedDigest = crypto.createHash("sha256").update(expected, "utf8").digest();
  const suppliedDigest = crypto.createHash("sha256").update(input, "utf8").digest();
  return crypto.timingSafeEqual(suppliedDigest, expectedDigest);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  if (!isAdminAuthConfigured()) return false;
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}
