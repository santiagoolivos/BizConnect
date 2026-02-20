import type { Json } from "@/types/database";
import type { IngestionAdapter, OpportunityInsert, RawUSASpendingAward } from "../types";

const USASPENDING_API_URL = "https://api.usaspending.gov/api/v2/search/spending_by_award";

export class USASpendingAdapter implements IngestionAdapter {
  source = "usaspending" as const;

  async fetchOpportunities(): Promise<OpportunityInsert[]> {
    const opportunities: OpportunityInsert[] = [];

    try {
      // USAspending public API - no key required
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const response = await fetch(USASPENDING_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        body: JSON.stringify({
          filters: {
            time_period: [
              {
                start_date: thirtyDaysAgo.toISOString().split("T")[0],
                end_date: new Date().toISOString().split("T")[0],
              },
            ],
            award_type_codes: ["A", "B", "C", "D"], // Contracts
          },
          fields: [
            "Award ID",
            "Recipient Name",
            "Award Amount",
            "Awarding Agency",
            "Description",
            "Start Date",
            "End Date",
            "NAICS Code",
            "Place of Performance City",
            "Place of Performance State Code",
          ],
          limit: 100,
          page: 1,
          sort: "Award Amount",
          order: "desc",
        }),
      });

      if (!response.ok) {
        throw new Error(`USAspending API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      const rawAwards: RawUSASpendingAward[] = data.results || [];

      for (const raw of rawAwards) {
        opportunities.push(this.transformOpportunity(raw));
      }

      console.log(`[USAspending] Fetched ${opportunities.length} opportunities`);
    } catch (error) {
      console.error("[USAspending] Error fetching opportunities:", error);
    }

    return opportunities;
  }

  private transformOpportunity(raw: RawUSASpendingAward): OpportunityInsert {
    return {
      source: this.source,
      source_id: raw.generated_unique_award_id,
      title: raw.award_description || "Award Contract",
      description: raw.award_description || null,
      buyer_name: raw.awarding_agency_name || null,
      buyer_type: "federal",
      opportunity_type: "contract",
      naics_codes: raw.naics_code ? [raw.naics_code] : [],
      set_aside_type: null,
      posted_date: raw.period_of_performance_start_date || null,
      due_date: raw.period_of_performance_current_end_date || null,
      estimated_value_min: raw.total_obligation || null,
      estimated_value_max: raw.total_obligation || null,
      place_of_performance_city: raw.place_of_performance_city_name || null,
      place_of_performance_state: raw.place_of_performance_state_code || null,
      source_url: `https://www.usaspending.gov/award/${raw.generated_unique_award_id}`,
      status: "active",
      raw_payload: raw as unknown as Json,
    };
  }
}
