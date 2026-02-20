import type { Json } from "@/types/database";
import type { IngestionAdapter, OpportunityInsert } from "../types";

// Grants.gov Search API
const GRANTS_GOV_API_URL = "https://www.grants.gov/grantsws/rest/opportunities/search/";

export class GrantsGovAdapter implements IngestionAdapter {
  source = "grants_gov" as const;

  async fetchOpportunities(): Promise<OpportunityInsert[]> {
    const opportunities: OpportunityInsert[] = [];

    try {
      // Try the REST API with GET request
      const params = new URLSearchParams({
        oppStatuses: "forecasted|posted",
        sortBy: "openDate|desc",
        rows: "100",
      });

      const response = await fetch(`${GRANTS_GOV_API_URL}?${params}`, {
        method: "GET",
        headers: {
          "Accept": "application/json",
        },
      });

      if (!response.ok) {
        console.warn(`[Grants.gov] API returned ${response.status}, skipping...`);
        return [];
      }

      const data = await response.json();
      const rawOpportunities = data.oppHits || data.opportunities || [];

      for (const raw of rawOpportunities) {
        opportunities.push(this.transformOpportunity(raw));
      }

      console.log(`[Grants.gov] Fetched ${opportunities.length} opportunities`);
    } catch (error) {
      console.error("[Grants.gov] Error fetching opportunities:", error);
      return [];
    }

    return opportunities;
  }

  private transformOpportunity(raw: Record<string, unknown>): OpportunityInsert {
    const opportunityId = String(raw.opportunityId || raw.id || "");
    return {
      source: this.source,
      source_id: opportunityId,
      title: String(raw.opportunityTitle || raw.title || "Untitled Grant"),
      description: String(raw.description || raw.synopsis || ""),
      buyer_name: String(raw.agencyName || raw.agency || ""),
      buyer_type: "federal",
      opportunity_type: "grant",
      naics_codes: [],
      set_aside_type: null,
      posted_date: String(raw.openDate || raw.postDate || new Date().toISOString()),
      due_date: raw.closeDate ? String(raw.closeDate) : null,
      response_deadline: raw.closeDate ? String(raw.closeDate) : null,
      estimated_value_min: raw.estimatedFunding ? Number(raw.estimatedFunding) : null,
      estimated_value_max: raw.estimatedFunding ? Number(raw.estimatedFunding) : null,
      country: "US",
      source_url: `https://www.grants.gov/search-results-detail/${opportunityId}`,
      status: "active",
      raw_payload: raw as Json,
    };
  }
}
