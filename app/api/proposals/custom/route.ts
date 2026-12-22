import { NextRequest, NextResponse } from "next/server";
import { CrmValidationError } from "@/app/services/proposalService";
import { createCustomProposal } from "@/app/services/customProposalService";

// POST /api/proposals/custom — file a proposal written or sent outside the app.
// Returns 409 with the existing records when the job was already filed, unless
// the body sets `force: true`.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const { duplicates, record } = await createCustomProposal(body, body.force === true);
    if (!record) {
      return NextResponse.json(
        { error: "This job was already filed", duplicates },
        { status: 409 },
      );
    }
    return NextResponse.json(record, { status: 201 });
  } catch (error) {
    if (error instanceof CrmValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("POST /api/proposals/custom error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
