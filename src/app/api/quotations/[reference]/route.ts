import { NextRequest, NextResponse } from "next/server";
import { getQuotationByReference, saveQuotationFeedback } from "@/db/database";
import { FeedbackSubmissionSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ reference: string }> }
) {
  const { reference } = await context.params;
  const quotation = getQuotationByReference(reference);
  if (!quotation) {
    return NextResponse.json(
      { error: "Quotation reference not found." },
      { status: 404 }
    );
  }

  // Strip private internal admin notes before returning to public confirmation viewer
  const { adminInternalNotes: _omitted, ...publicQuotation } = quotation;
  void _omitted;
  return NextResponse.json({ quotation: publicQuotation });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ reference: string }> }
) {
  try {
    const { reference } = await context.params;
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
