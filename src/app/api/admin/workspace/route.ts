import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import {
  deleteDependencyRule,
  getAdminInternalMeta,
  getAnalyticsSummary,
  getPublicCatalogue,
  listAllQuotations,
  updateStudioSettings,
  upsertDependencyRule,
  upsertServiceFromAdmin,
} from "@/db/database";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const catalogue = getPublicCatalogue(undefined, true);
  const internalMeta = getAdminInternalMeta();
  const quotations = listAllQuotations();
  const analytics = getAnalyticsSummary();

  return NextResponse.json({
    catalogue,
    internalMeta,
    quotations,
    analytics,
  });
}

export async function PUT(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const action = body?.action;

    if (action === "update_settings") {
      const settings = updateStudioSettings(body.settings);
      return NextResponse.json({ settings });
    }

    if (action === "upsert_service") {
      const updatedService = upsertServiceFromAdmin({
        service: body.service,
        internalEstimatedHours: body.internalEstimatedHours,
        internalCostNotes: body.internalCostNotes,
      });
      return NextResponse.json({
        service: updatedService,
        internalMeta: getAdminInternalMeta(),
      });
    }

    if (action === "upsert_dependency") {
      const dependencies = upsertDependencyRule(body.rule);
      return NextResponse.json({ dependencies });
    }

    if (action === "delete_dependency") {
      const dependencies = deleteDependencyRule(body.id);
      return NextResponse.json({ dependencies });
    }

    return NextResponse.json({ error: "Unknown admin action" }, { status: 400 });
  } catch (error) {
    console.error("Admin catalogue update error:", error);
    return NextResponse.json(
      { error: "Failed to save catalogue changes." },
      { status: 500 }
    );
  }
}
