import type { Json } from "@/types/database";
import type { IngestionAdapter, OpportunityInsert, RawSamGovOpportunity } from "../types";

const SAM_GOV_API_URL = "https://api.sam.gov/opportunities/v2/search";

export class SamGovAdapter implements IngestionAdapter {
  source = "sam_gov" as const;
  private apiKey: string;

  constructor() {
    this.apiKey = process.env.SAM_GOV_API_KEY || "";
  }

  async fetchOpportunities(): Promise<OpportunityInsert[]> {
    if (!this.apiKey) {
      console.warn("[SAM.gov] No API key configured, skipping...");
      return [];
    }

    const opportunities: OpportunityInsert[] = [];

    try {
      // Fetch active opportunities from the last 30 days
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const params = new URLSearchParams({
        api_key: this.apiKey,
        postedFrom: thirtyDaysAgo.toISOString().split("T")[0],
        postedTo: new Date().toISOString().split("T")[0],
        limit: "100",
        offset: "0",
      });

      const response = await fetch(`${SAM_GOV_API_URL}?${params}`, {
        headers: {
          "Accept": "application/json",
        },
      });

      if (!response.ok) {
        throw new Error(`SAM.gov API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      const rawOpportunities: RawSamGovOpportunity[] = data.opportunitiesData || [];

      for (const raw of rawOpportunities) {
        opportunities.push(this.transformOpportunity(raw));
      }

      console.log(`[SAM.gov] Fetched ${opportunities.length} opportunities`);
    } catch (error) {
      console.error("[SAM.gov] Error fetching opportunities:", error);
    }

    return opportunities;
  }

  private transformOpportunity(raw: RawSamGovOpportunity): OpportunityInsert {
    return {
      source: this.source,
      source_id: raw.noticeId,
      title: raw.title || "Untitled Opportunity",
      description: raw.description || null,
      buyer_name: raw.department || raw.subtier || raw.office || null,
      buyer_type: "federal",
      opportunity_type: "contract",
      naics_codes: raw.naicsCode ? [raw.naicsCode] : [],
      set_aside_type: raw.setAside || null,
      posted_date: raw.postedDate || null,
      response_deadline: raw.responseDeadLine || null,
      due_date: raw.responseDeadLine || null,
      place_of_performance_city: raw.placeOfPerformance?.city || null,
      place_of_performance_state: raw.placeOfPerformance?.state || null,
      country: "US",
      source_url: raw.uiLink || `https://sam.gov/opp/${raw.noticeId}/view`,
      status: "active",
      raw_payload: raw as unknown as Json,
    };
  }
}
