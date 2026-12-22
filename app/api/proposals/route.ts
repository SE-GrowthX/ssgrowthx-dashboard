import { NextRequest, NextResponse } from "next/server";
import {
  countSentProposals,
  createSentProposal,
  CrmValidationError,
  listSentProposals,
} from "@/app/services/proposalService";
import { OutputValidationError } from "@/app/lib/proposalOutput";
import { discardTempJobsForSubmittedJob, isOwnerId, OWNER_COOKIE } from "@/app/services/tempJobService";

function errorResponse(error: unknown, label: string) {
  if (error instanceof CrmValidationError || error instanceof OutputValidationError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  console.error(`${label} error:`, error);
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

// GET /api/proposals?status=&profile=&from=&to=&q=   (q accepts "BID-0042")
// GET /api/proposals?countsOnly=1  → { counts }
export async function GET(req: NextRequest) {
  try {
    const p = req.nextUrl.searchParams;
    if (p.get("countsOnly") === "1") {
      return NextResponse.json({ counts: await countSentProposals() });
    }
    const result = await listSentProposals({
      status: p.get("status"),
      profile: p.get("profile"),
      from: p.get("from"),
      to: p.get("to"),
      q: p.get("q")?.trim() || null,
    });
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, "GET /api/proposals");
  }
}

// POST /api/proposals  — "Proposal Sent". Returns 409 with the existing
// records if the same job was already saved, unless `force: true`.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const { duplicates, record } = await createSentProposal(body, body.force === true);
    if (!record) {
      return NextResponse.json(
        { error: "This job was already marked as sent", duplicates },
        { status: 409 },
      );
    }

    // The bid is filed permanently in the CRM; the caller's temporary copy of this
    // job is no longer needed. Failure here must not fail the saved bid.
    const owner = req.cookies.get(OWNER_COOKIE)?.value;
    if (isOwnerId(owner)) {
      try {
        await discardTempJobsForSubmittedJob(owner, String(body.jobText));
      } catch (error) {
        console.error("Temporary job cleanup after submit failed:", error);
      }
    }
    return NextResponse.json(record, { status: 201 });
  } catch (error) {
    return errorResponse(error, "POST /api/proposals");
  }
}
