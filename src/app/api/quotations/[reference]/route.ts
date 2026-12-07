import { NextRequest, NextResponse } from "next/server";
import { getQuotationByReference, saveQuotationFeedback } from "@/db/database";
import { isPublicQuoteReference } from "@/lib/format";
import { toPublicQuotation } from "@/lib/public-quotation";
import { FeedbackSubmissionSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ reference: string }> }
) {
  const { reference } = await context.params;
  if (!isPublicQuoteReference(reference)) {
    return NextResponse.json(
      { error: "Quotation reference not found." },
      { status: 404 }
    );
  }
  const quotation = getQuotationByReference(reference);
  if (!quotation) {
    return NextResponse.json(
      { error: "Quotation reference not found." },
      { status: 404 }
    );
  }

  return NextResponse.json({ quotation: toPublicQuotation(quotation) });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ reference: string }> }
) {
  try {
    const { reference } = await context.params;
    if (!isPublicQuoteReference(reference)) {
      return NextResponse.json(
        { error: "Quotation reference not found." },
        { status: 404 }
      );
    }
    const body = await req.json();
    const parsed = FeedbackSubmissionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please select an option for your feedback." },
        { status: 400 }
      );
    }

    const feedback = saveQuotationFeedback(
      reference,
      parsed.data.easeRating,
      parsed.data.comment
    );

    if (!feedback) {
      return NextResponse.json(
        { error: "Quotation reference not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ feedback });
  } catch (error) {
    console.error("Feedback error:", error);
    return NextResponse.json(
      { error: "Unable to save feedback." },
      { status: 500 }
    );
  }
}
