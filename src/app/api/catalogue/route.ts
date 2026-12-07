import { NextResponse } from "next/server";
import { getPublicCatalogue } from "@/db/database";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const catalogue = getPublicCatalogue();
    return NextResponse.json(catalogue);
  } catch (error) {
    console.error("Failed to fetch public catalogue:", error);
    return NextResponse.json(
      { error: "Unable to load service catalogue." },
      { status: 500 }
    );
  }
}
