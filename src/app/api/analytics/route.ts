import { NextRequest, NextResponse } from "next/server";
import { recordAnalyticsEvent } from "@/db/database";
import { AnalyticsEventType } from "@/lib/types";

const ALLOWED_EVENTS = new Set<AnalyticsEventType>([
  "catalogue_view",
  "service_detail_open",
  "service_select",
  "service_remove",
  "tier_change",
  "package_apply",
  "quote_review_open",
  "quote_submit",
]);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body?.eventType || !ALLOWED_EVENTS.has(body.eventType)) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    recordAnalyticsEvent({
      eventType: body.eventType,
      serviceId: typeof body.serviceId === "string" ? body.serviceId : undefined,
      tierKey: typeof body.tierKey === "string" ? body.tierKey : undefined,
      packageId: typeof body.packageId === "string" ? body.packageId : undefined,
      quotationId:
        typeof body.quotationId === "string" ? body.quotationId : undefined,
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
