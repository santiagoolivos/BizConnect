export async function register() {
  // Only run on server startup, not in edge runtime
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Run initial data ingestion on startup
    await runStartupIngestion();
  }
}

async function runStartupIngestion() {
  // Skip in development if you want faster startup
  // Remove this check if you always want data on startup
  const skipStartupIngestion = process.env.SKIP_STARTUP_INGESTION === "true";

  if (skipStartupIngestion) {
    console.log("[Startup] Skipping startup ingestion (SKIP_STARTUP_INGESTION=true)");
    return;
  }

  // Check if we have required env vars
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.log("[Startup] Missing Supabase credentials, skipping startup ingestion");
    return;
  }

  console.log("[Startup] Running initial data ingestion...");

  try {
    // Dynamic import to avoid issues with module resolution at build time
    const { getIngestionService } = await import("@/lib/ingestion");
    const service = getIngestionService();

    // Run ingestion in background (don't block startup)
    service.runAll().then((results) => {
      const totalInserted = results.reduce((sum, r) => sum + r.inserted, 0);
      const totalUpdated = results.reduce((sum, r) => sum + r.updated, 0);
      console.log(`[Startup] Ingestion complete: ${totalInserted} inserted, ${totalUpdated} updated`);
    }).catch((error) => {
      console.error("[Startup] Ingestion failed:", error);
    });

    console.log("[Startup] Ingestion started in background...");
  } catch (error) {
    console.error("[Startup] Failed to start ingestion:", error);
  }
}
