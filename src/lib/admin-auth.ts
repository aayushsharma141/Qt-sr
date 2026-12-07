import crypto from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE_NAME = "qt_admin_session";

function getAdminPasscode(): string {
  return process.env.ADMIN_PASSCODE || "studio2026";
}

function getSessionSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET ||
    "smart-quotation-builder-dev-secret-change-in-production"
  );
}

export function createSessionToken(): string {
  const issuedAt = Date.now().toString();
  const hmac = crypto
    .createHmac("sha256", getSessionSecret())
    .update(`admin:${issuedAt}`)
    .digest("hex");
  return `${issuedAt}.${hmac}`;
}

export function verifySessionToken(token?: string | null): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [issuedAt, signature] = parts;
  const ageMs = Date.now() - Number(issuedAt);
  // 7-day validity
  if (!Number.isFinite(ageMs) || ageMs < 0 || ageMs > 7 * 24 * 60 * 60 * 1000) {
    return false;
  }
  const expected = crypto
    .createHmac("sha256", getSessionSecret())
    .update(`admin:${issuedAt}`)
    .digest("hex");

  try {
    return crypto.timingSafeEqual(
      Buffer.from(signature, "hex"),
      Buffer.from(expected, "hex")
    );
  } catch {
    return false;
  }
}

export function verifyAdminPasscodeInput(input: string): boolean {
  const expected = getAdminPasscode();
  return input === expected;
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}
