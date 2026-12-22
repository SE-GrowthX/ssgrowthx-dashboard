import { NextRequest, NextResponse } from "next/server";
import { deleteExpiredTempJobs } from "@/app/services/tempJobService";

// Backstop for the cleanup that already runs on every save: deletes temporary
// jobs past their 24-hour expiry. Vercel Cron calls this with
// "Authorization: Bearer <CRON_SECRET>".
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  }
  if (req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const deleted = await deleteExpiredTempJobs();
    return NextResponse.json({ deleted });
  } catch (error) {
    console.error("Temporary job cleanup failed:", error);
    return NextResponse.json({ error: "Cleanup failed" }, { status: 500 });
  }
}
