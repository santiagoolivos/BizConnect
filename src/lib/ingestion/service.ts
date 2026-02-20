import { createClient } from "@supabase/supabase-js";
import type { IngestionAdapter, IngestionResult, OpportunityInsert, OpportunitySource } from "./types";
import {
  SamGovAdapter,
  GrantsGovAdapter,
  USASpendingAdapter,
  TenderScraperAdapter,
  MercadoPublicoAdapter,
} from "./adapters";

export class IngestionService {
  // Using any type for supabase to avoid complex type issues with RLS-protected tables
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private supabase: any;
  private adapters: IngestionAdapter[];

  constructor() {
    // Use service role key for ingestion (bypasses RLS)
    this.supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    this.adapters = [
      new SamGovAdapter(),
      new GrantsGovAdapter(),
      new USASpendingAdapter(),
      new TenderScraperAdapter(),
      new MercadoPublicoAdapter(), // Chile
    ];
  }

  async runAll(): Promise<IngestionResult[]> {
    console.log("[IngestionService] Starting full ingestion run...");
    const results: IngestionResult[] = [];

    for (const adapter of this.adapters) {
      const result = await this.runAdapter(adapter);
      results.push(result);
    }

    console.log("[IngestionService] Completed full ingestion run");
    return results;
  }

  async runSource(source: OpportunitySource): Promise<IngestionResult> {
    const adapter = this.adapters.find((a) => a.source === source);
    if (!adapter) {
      throw new Error(`Unknown source: ${source}`);
    }
    return this.runAdapter(adapter);
  }

  private async runAdapter(adapter: IngestionAdapter): Promise<IngestionResult> {
    const result: IngestionResult = {
      source: adapter.source,
      fetched: 0,
      inserted: 0,
      updated: 0,
      errors: [],
    };

    const logId = await this.createLog(adapter.source);

    try {
      console.log(`[IngestionService] Running ${adapter.source}...`);

      const opportunities = await adapter.fetchOpportunities();
      result.fetched = opportunities.length;

      if (opportunities.length > 0) {
        const { inserted, updated, errors } = await this.upsertOpportunities(opportunities);
        result.inserted = inserted;
        result.updated = updated;
        result.errors = errors;
      }

      await this.updateLog(logId, "success", result);
      console.log(`[IngestionService] ${adapter.source}: ${result.inserted} inserted, ${result.updated} updated`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      result.errors.push(errorMessage);
      await this.updateLog(logId, "failed", result, errorMessage);
      console.error(`[IngestionService] ${adapter.source} failed:`, error);
    }

    return result;
  }

  private async upsertOpportunities(
    opportunities: OpportunityInsert[]
  ): Promise<{ inserted: number; updated: number; errors: string[] }> {
    let inserted = 0;
    let updated = 0;
    const errors: string[] = [];

    // Deduplicate by source+source_id (keep last occurrence)
    const seen = new Map<string, OpportunityInsert>();
    for (const opp of opportunities) {
      seen.set(`${opp.source}::${opp.source_id}`, opp);
    }
    const deduped = Array.from(seen.values());

    if (deduped.length < opportunities.length) {
      console.log(`[IngestionService] Deduped: ${opportunities.length} → ${deduped.length}`);
    }

    // Process in batches using upsert
    const batchSize = 50;
    for (let i = 0; i < deduped.length; i += batchSize) {
      const batch = deduped.slice(i, i + batchSize);

      // Use upsert with onConflict to handle insert/update automatically
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const records = batch.map((opp) => ({
        source: opp.source,
        source_id: opp.source_id,
        title: opp.title,
        description: opp.description ?? null,
        buyer_name: opp.buyer_name ?? null,
        buyer_type: opp.buyer_type ?? null,
        opportunity_type: opp.opportunity_type,
        naics_codes: opp.naics_codes ?? [],
        set_aside_type: opp.set_aside_type ?? null,
        posted_date: opp.posted_date ?? null,
        due_date: opp.due_date ?? null,
        response_deadline: opp.response_deadline ?? null,
        estimated_value_min: opp.estimated_value_min ?? null,
        estimated_value_max: opp.estimated_value_max ?? null,
        place_of_performance_city: opp.place_of_performance_city ?? null,
        place_of_performance_state: opp.place_of_performance_state ?? null,
        country: opp.country ?? "US",
        source_url: opp.source_url,
        status: opp.status ?? "active",
        raw_payload: opp.raw_payload ?? null,
      })) as any[];

      const { error, data } = await this.supabase
        .from("opportunities")
        .upsert(records, {
          onConflict: "source,source_id",
          ignoreDuplicates: false,
        })
        .select("id");

      if (error) {
        console.error(`[IngestionService] Batch upsert error:`, error.message, error.details, error.hint);
        errors.push(`Batch upsert error: ${error.message} | ${error.details || ""} | ${error.hint || ""}`);
      } else {
        // Count as inserted (upsert doesn't differentiate)
        inserted += data?.length || 0;
      }
    }

    return { inserted, updated, errors };
  }

  private async createLog(source: OpportunitySource): Promise<string> {
    const { data } = await this.supabase
      .from("ingestion_logs")
      .insert({
        source,
        status: "running",
        records_fetched: 0,
        records_inserted: 0,
        records_updated: 0,
        records_archived: 0,
      })
      .select("id")
      .single();

    return data?.id || "";
  }

  private async updateLog(
    logId: string,
    status: "success" | "partial" | "failed",
    result: IngestionResult,
    errorMessage?: string
  ): Promise<void> {
    if (!logId) return;

    await this.supabase
      .from("ingestion_logs")
      .update({
        status,
        completed_at: new Date().toISOString(),
        records_fetched: result.fetched,
        records_inserted: result.inserted,
        records_updated: result.updated,
        error_message: errorMessage || null,
        metadata: result.errors.length > 0 ? { errors: result.errors } : null,
      })
      .eq("id", logId);
  }
}

// Singleton instance
let ingestionService: IngestionService | null = null;

export function getIngestionService(): IngestionService {
  if (!ingestionService) {
    ingestionService = new IngestionService();
  }
  return ingestionService;
}
