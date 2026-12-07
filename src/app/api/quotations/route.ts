import { NextRequest, NextResponse } from "next/server";
import {
  createQuotationRecord,
  getPublicCatalogue,
  recordAnalyticsEvent,
} from "@/db/database";
import {
  calculateQuotationPricing,
  evaluateDependencies,
  normalizeSelections,
} from "@/lib/pricing-engine";
import { QuotationSubmissionSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = QuotationSubmissionSchema.safeParse(body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          error: firstIssue?.message || "Please check your contact and selection details.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const catalogue = getPublicCatalogue();
    const normalized = normalizeSelections(
      parsed.data.selections,
      catalogue.services
    );

    if (normalized.length === 0) {
      return NextResponse.json(
        { error: "Please select at least one active service before submitting." },
        { status: 400 }
      );
    }

    // Server-side enforcement of blocking dependencies & exclusions
    const depIssues = evaluateDependencies(normalized, catalogue);
    const blockingIssues = depIssues.filter((d) => d.blocking);
    if (blockingIssues.length > 0) {
      return NextResponse.json(
        {
          error: `Please resolve configuration dependency: ${blockingIssues[0].reason}`,
          dependencyIssues: blockingIssues,
        },
        { status: 400 }
      );
    }

    // Server-side authoritative pricing calculation
    const pricingSnapshot = calculateQuotationPricing(normalized, catalogue);

    const quotation = createQuotationRecord({
      customer: {
        customerName: parsed.data.customer.customerName,
        businessName: parsed.data.customer.businessName || undefined,
        phone: parsed.data.customer.phone,
        email: parsed.data.customer.email || undefined,
        projectType: parsed.data.customer.projectType,
        location: parsed.data.customer.location,
        additionalRequirements:
          parsed.data.customer.additionalRequirements || undefined,
      },
      selections: normalized,
      pricingSnapshot,
    });

    recordAnalyticsEvent({
      eventType: "quote_submit",
      quotationId: quotation.id,
    });

    return NextResponse.json({ quotation }, { status: 201 });
  } catch (error) {
    console.error("Quotation submission error:", error);
    return NextResponse.json(
      { error: "Unable to submit quotation right now. Please try again." },
      { status: 500 }
    );
  }
}
