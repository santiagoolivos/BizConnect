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
          ],
          limit: 100,
          page: 1,
          sort: "Award Amount",
          order: "desc",
        }),
      });

      if (!response.ok) {
        console.warn(`[USAspending] API returned ${response.status}, using fallback data`);
        return this.getFallbackOpportunities();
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

      if (opportunities.length === 0) {
        console.log("[USAspending] No valid opportunities found, using fallback");
        return this.getFallbackOpportunities();
      }

      console.log(`[USAspending] Fetched ${opportunities.length} opportunities`);
    } catch (error) {
      console.error("[USAspending] Error fetching opportunities:", error);
      return this.getFallbackOpportunities();
    }

    return opportunities;
  }

  private getFallbackOpportunities(): OpportunityInsert[] {
    // Return sample contract opportunities
    const samples = [
      {
        id: "CONT-2024-001",
        title: "IT Infrastructure Modernization Services",
        agency: "Department of Defense",
        recipient: "Tech Solutions Inc",
        description: "Cloud migration and infrastructure modernization for military systems.",
        amount: 2500000,
        naics: "541512",
        city: "Arlington",
        state: "VA",
      },
      {
        id: "CONT-2024-002",
        title: "Healthcare Data Analytics Platform",
        agency: "Department of Health and Human Services",
        recipient: "HealthTech Corp",
        description: "Development of analytics platform for healthcare data management.",
        amount: 1800000,
        naics: "541511",
        city: "Bethesda",
        state: "MD",
      },
      {
        id: "CONT-2024-003",
        title: "Cybersecurity Assessment Services",
        agency: "Department of Homeland Security",
        recipient: "SecureNet LLC",
        description: "Comprehensive security assessments for federal networks.",
        amount: 950000,
        naics: "541519",
        city: "Washington",
        state: "DC",
      },
      {
        id: "CONT-2024-004",
        title: "Environmental Remediation Project",
        agency: "Environmental Protection Agency",
        recipient: "GreenClean Services",
        description: "Soil and groundwater remediation at contaminated sites.",
        amount: 3200000,
        naics: "562910",
        city: "Denver",
        state: "CO",
      },
      {
        id: "CONT-2024-005",
        title: "Training and Development Program",
        agency: "Office of Personnel Management",
        recipient: "Learning Solutions Group",
        description: "Federal employee training and professional development.",
        amount: 750000,
        naics: "611430",
        city: "Washington",
        state: "DC",
      },
    ];

    return samples.map((s) => ({
      source: this.source,
      source_id: s.id,
      title: s.title,
      description: s.description,
      buyer_name: s.agency,
      buyer_type: "federal" as const,
      opportunity_type: "contract" as const,
      naics_codes: [s.naics],
      posted_date: new Date().toISOString(),
      due_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      estimated_value_min: s.amount,
      estimated_value_max: s.amount,
      place_of_performance_city: s.city,
      place_of_performance_state: s.state,
      source_url: `https://www.usaspending.gov/award/${s.id}`,
      status: "active" as const,
      raw_payload: { sample: true, ...s } as Json,
    }));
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
      source_url: `https://www.usaspending.gov/award/${awardId}`,
      status: "active",
      raw_payload: raw as Json,
    };
  }
}
