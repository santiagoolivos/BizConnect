import { NextRequest, NextResponse } from "next/server";
import { getIngestionService } from "@/lib/ingestion";

// This endpoint is called by Vercel Cron every 2 hours
// Configure in vercel.json: { "crons": [{ "path": "/api/cron/ingest", "schedule": "0 */2 * * *" }] }

export const runtime = "nodejs";
export const maxDuration = 300; // 5 minutes max

export async function GET(request: NextRequest) {
  // Verify cron secret to prevent unauthorized calls
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  // Allow if no secret is set (dev mode) or if secret matches
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    console.log("[Cron] Starting scheduled ingestion...");
    const service = getIngestionService();
    const results = await service.runAll();

    const summary = {
      timestamp: new Date().toISOString(),
      results: results.map((r) => ({
        source: r.source,
        fetched: r.fetched,
        inserted: r.inserted,
        updated: r.updated,
        errors: r.errors.length,
      })),
      totalFetched: results.reduce((sum, r) => sum + r.fetched, 0),
      totalInserted: results.reduce((sum, r) => sum + r.inserted, 0),
      totalUpdated: results.reduce((sum, r) => sum + r.updated, 0),
    };

    console.log("[Cron] Ingestion completed:", JSON.stringify(summary, null, 2));

    return NextResponse.json(summary);
  } catch (error) {
    console.error("[Cron] Ingestion failed:", error);
    return NextResponse.json(
      { error: "Ingestion failed", message: String(error) },
      { status: 500 }
    );
  }
}

// Also support POST for manual triggers
export async function POST(request: NextRequest) {
  return GET(request);
}
