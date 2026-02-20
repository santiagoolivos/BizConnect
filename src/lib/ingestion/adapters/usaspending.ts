import type { Json } from "@/types/database";
import type { IngestionAdapter, OpportunityInsert } from "../types";

const USASPENDING_API_URL = "https://api.usaspending.gov/api/v2/search/spending_by_award/";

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
            "generated_internal_id",
          ],
          limit: 100,
          page: 1,
          sort: "Award Amount",
          order: "desc",
        }),
      });

      if (!response.ok) {
        console.warn(`[USAspending] API returned ${response.status}, skipping...`);
        return [];
      }

      const data = await response.json();
      const rawAwards = data.results || [];

      console.log(`[USAspending] API returned ${rawAwards.length} results`);

      for (const raw of rawAwards) {
        const transformed = this.transformOpportunity(raw);
        if (transformed.source_id) {
          opportunities.push(transformed);
        }
      }

      console.log(`[USAspending] Fetched ${opportunities.length} opportunities`);
    } catch (error) {
      console.error("[USAspending] Error fetching opportunities:", error);
      return [];
    }

    return opportunities;
  }

  private buildAwardUrl(raw: Record<string, unknown>, fallbackId: string): string {
    // Use generated_internal_id if available (this is the correct URL path)
    const internalId = raw["generated_internal_id"] || raw.generated_internal_id;
    if (internalId) {
      return `https://www.usaspending.gov/award/${internalId}`;
    }
    // Fallback to search page with the award ID
    return `https://www.usaspending.gov/search/?tableType=contracts&keyword=${encodeURIComponent(fallbackId)}`;
  }

  private transformOpportunity(raw: Record<string, unknown>): OpportunityInsert {
    // Handle different field name formats from the API
    const awardId = String(
      raw["Award ID"] ||
      raw.generated_unique_award_id ||
      raw["generated_unique_award_id"] ||
      `usa-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    );

    const description = String(
      raw["Description"] ||
      raw.award_description ||
      raw["award_description"] ||
      "Federal contract award"
    );

    const amount = Number(
      raw["Award Amount"] ||
      raw.total_obligation ||
      raw["total_obligation"] ||
      0
    );

    return {
      source: this.source,
      source_id: awardId,
      title: description.length > 100 ? description.substring(0, 97) + "..." : description,
      description: description,
      buyer_name: String(
        raw["Awarding Agency"] ||
        raw.awarding_agency_name ||
        raw["awarding_agency_name"] ||
        "Federal Agency"
      ),
      buyer_type: "federal",
      opportunity_type: "contract",
      naics_codes: raw["NAICS Code"] || raw.naics_code ? [String(raw["NAICS Code"] || raw.naics_code)] : [],
      set_aside_type: null,
      posted_date: String(
        raw["Start Date"] ||
        raw.period_of_performance_start_date ||
        new Date().toISOString()
      ),
      due_date: raw["End Date"] || raw.period_of_performance_current_end_date
        ? String(raw["End Date"] || raw.period_of_performance_current_end_date)
        : null,
      estimated_value_min: amount,
      estimated_value_max: amount,
      place_of_performance_city: String(
        raw["Place of Performance City"] ||
        raw.place_of_performance_city_name ||
        ""
      ) || null,
      place_of_performance_state: String(
        raw["Place of Performance State Code"] ||
        raw.place_of_performance_state_code ||
        ""
      ) || null,
      country: "US",
      source_url: this.buildAwardUrl(raw, awardId),
      status: "active",
      raw_payload: raw as Json,
    };
  }
}
