import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  createSessionToken,
  isAdminAuthenticated,
  isAdminAuthConfigured,
  verifyAdminPasscodeInput,
} from "@/lib/admin-auth";
import {
  clearLoginAttempts,
  getLoginRateLimit,
  recordFailedLogin,
} from "@/lib/login-rate-limit";

function getClientKey(req: NextRequest): string {
  // Prefer the address supplied by the trusted reverse proxy.
  const realIp = req.headers.get("x-real-ip")?.trim();
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return realIp || forwarded || "unresolved-client";
}

export async function GET() {
  const authenticated = await isAdminAuthenticated();
  return NextResponse.json({ authenticated });
}

export async function POST(req: NextRequest) {
  if (!isAdminAuthConfigured()) {
    return NextResponse.json(
      { error: "Admin login is disabled: production secrets are not configured." },
      { status: 503 }
    );
  }

  const clientKey = getClientKey(req);
  const currentLimit = getLoginRateLimit(clientKey);
  if (currentLimit.blocked) {
    return NextResponse.json(
      { error: "Too many failed login attempts. Try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(currentLimit.retryAfterSeconds) },
      }
    );
  }

  try {
    const body = await req.json();
    const passcode = typeof body?.passcode === "string" ? body.passcode : "";

    if (!verifyAdminPasscodeInput(passcode)) {
      const nextLimit = recordFailedLogin(clientKey);
      if (nextLimit.blocked) {
        return NextResponse.json(
          { error: "Too many failed login attempts. Try again later." },
          {
            status: 429,
            headers: { "Retry-After": String(nextLimit.retryAfterSeconds) },
          }
        );
      }
      return NextResponse.json(
        { error: "Invalid passcode. Please check your studio admin passcode." },
        { status: 401 }
      );
    }

    clearLoginAttempts(clientKey);
    const token = createSessionToken();
    const res = NextResponse.json({ authenticated: true });
    res.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });
    return res;
  } catch {
    return NextResponse.json(
      { error: "Unable to process login." },
      { status: 400 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false });
  res.cookies.delete(ADMIN_COOKIE_NAME);
  return res;
}
