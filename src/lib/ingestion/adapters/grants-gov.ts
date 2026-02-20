import type { Json } from "@/types/database";
import type { IngestionAdapter, OpportunityInsert, RawGrantsGovOpportunity } from "../types";

const GRANTS_GOV_API_URL = "https://www.grants.gov/grantsws/rest/opportunities/search";

export class GrantsGovAdapter implements IngestionAdapter {
  source = "grants_gov" as const;

  async fetchOpportunities(): Promise<OpportunityInsert[]> {
    const opportunities: OpportunityInsert[] = [];

    try {
      // Grants.gov public API - no key required for basic search
      const response = await fetch(GRANTS_GOV_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        body: JSON.stringify({
          keyword: "",
          oppStatus: "posted",
          sortBy: "openDate|desc",
          rows: 100,
          startRecordNum: 0,
        }),
      });

      if (!response.ok) {
        throw new Error(`Grants.gov API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      const rawOpportunities: RawGrantsGovOpportunity[] = data.oppHits || [];

      for (const raw of rawOpportunities) {
        opportunities.push(this.transformOpportunity(raw));
      }

      console.log(`[Grants.gov] Fetched ${opportunities.length} opportunities`);
    } catch (error) {
      console.error("[Grants.gov] Error fetching opportunities:", error);
    }

    return opportunities;
  }

  private transformOpportunity(raw: RawGrantsGovOpportunity): OpportunityInsert {
    return {
      source: this.source,
      source_id: raw.opportunityId,
      title: raw.opportunityTitle || "Untitled Grant",
      description: raw.description || null,
      buyer_name: raw.agencyName || null,
      buyer_type: "federal",
      opportunity_type: "grant",
      naics_codes: [],
      set_aside_type: null,
      posted_date: raw.openDate || null,
      due_date: raw.closeDate || null,
      response_deadline: raw.closeDate || null,
      estimated_value_min: raw.estimatedFunding || null,
      estimated_value_max: raw.estimatedFunding || null,
      source_url: `https://www.grants.gov/search-results-detail/${raw.opportunityId}`,
      status: "active",
      raw_payload: raw as unknown as Json,
    };
  }
}
