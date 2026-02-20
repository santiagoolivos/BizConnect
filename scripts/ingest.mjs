#!/usr/bin/env node

/**
 * CLI script to manually run the ingestion pipeline.
 *
 * Usage:
 *   npm run ingest              # Run all sources
 *   npm run ingest -- --source sam_gov
 *   npm run ingest -- --source mercadopublico_cl
 *   npm run ingest -- --source usaspending
 *
 * This calls the local /api/cron/ingest endpoint.
 * Make sure the dev server is running (npm run dev) before executing.
 */

const args = process.argv.slice(2);
let source = null;

for (let i = 0; i < args.length; i++) {
  if (args[i] === "--source" && args[i + 1]) {
    source = args[i + 1];
    i++;
  }
}

const PORT = process.env.PORT || 3000;
const BASE_URL = `http://localhost:${PORT}`;

async function main() {
  console.log("🔄 BizConnect Ingestion CLI");
  console.log("===========================\n");

  // Check if dev server is running
  try {
    await fetch(`${BASE_URL}/api/cron/ingest`, { method: "HEAD" }).catch(() => {
      throw new Error("Dev server not reachable");
    });
  } catch {
    console.error("❌ Dev server is not running. Start it first with: npm run dev\n");
    process.exit(1);
  }

  const url = source
    ? `${BASE_URL}/api/cron/ingest?source=${source}`
    : `${BASE_URL}/api/cron/ingest`;

  console.log(`📡 Calling: ${url}`);
  console.log(source ? `📌 Source: ${source}` : "📌 Running ALL sources");
  console.log("⏳ This may take a minute...\n");

  try {
    const startTime = Date.now();
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });

    const data = await response.json();
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

    if (!response.ok) {
      console.error(`❌ Ingestion failed (${response.status}):`, data);
      process.exit(1);
    }

    console.log(`✅ Ingestion completed in ${elapsed}s\n`);
    console.log("📊 Results:");
    console.log("─────────────────────────────────────────────");

    if (data.results) {
      for (const r of data.results) {
        const status = r.errors > 0 ? "⚠️" : r.fetched > 0 ? "✅" : "⏭️";
        console.log(
          `  ${status} ${r.source.padEnd(20)} | Fetched: ${String(r.fetched).padStart(4)} | Inserted: ${String(r.inserted).padStart(4)} | Errors: ${r.errors}`
        );
      }
    }

    console.log("─────────────────────────────────────────────");
    console.log(
      `  📦 Total: ${data.totalFetched} fetched, ${data.totalInserted} inserted\n`
    );
  } catch (error) {
    console.error("❌ Error:", error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

main();
