import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { updateQuotationAdminReview } from "@/db/database";
import { QuotationStatus } from "@/lib/types";

const ALLOWED_STATUSES = new Set<QuotationStatus>([
  "draft",
  "submitted",
  "under_review",
  "approved",
  "rejected",
  "expired",
]);

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = await req.json();

    if (!body?.status || !ALLOWED_STATUSES.has(body.status)) {
      return NextResponse.json(
        { error: "Invalid quotation status." },
        { status: 400 }
      );
    }

    const updated = updateQuotationAdminReview(id, {
      status: body.status,
      adminConfirmedTotal:
        body.adminConfirmedTotal === "" || body.adminConfirmedTotal === null
          ? null
          : typeof body.adminConfirmedTotal === "number"
          ? Math.max(0, Math.round(body.adminConfirmedTotal))
          : undefined,
      adminTimelineNote: body.adminTimelineNote,
      adminPaymentMilestones: body.adminPaymentMilestones,
      adminScopeExclusions: body.adminScopeExclusions,
      adminInternalNotes: body.adminInternalNotes,
      changeSummary: body.changeSummary,
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Quotation record not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ quotation: updated });
  } catch (error) {
    console.error("Failed to update quotation review:", error);
    return NextResponse.json(
      { error: "Failed to update quotation." },
      { status: 500 }
    );
  }
}
