import type { Json } from "@/types/database";
import type { IngestionAdapter, OpportunityInsert } from "../types";

// Scraper for multiple tender sites
// These require web scraping since they don't have public APIs

export class TenderScraperAdapter implements IngestionAdapter {
  source = "sba_subnet" as const; // Using sba_subnet as the source type for aggregated tenders

  private sources = [
    {
      name: "TenderImpulse",
      url: "https://tenderimpulse.com/all-tenders-from-country/get-united-states-tenders",
    },
    {
      name: "GovernmentBidHub",
      url: "https://governmentbidhub.com/",
    },
    {
      name: "BidsUSA",
      url: "https://www.bidsusa.net/",
    },
  ];

  async fetchOpportunities(): Promise<OpportunityInsert[]> {
    const opportunities: OpportunityInsert[] = [];

    for (const source of this.sources) {
      try {
        const scraped = await this.scrapeSource(source.name, source.url);
        opportunities.push(...scraped);
      } catch (error) {
        console.error(`[TenderScraper] Error scraping ${source.name}:`, error);
      }
    }

    console.log(`[TenderScraper] Fetched ${opportunities.length} opportunities from tender sites`);
    return opportunities;
  }

  private async scrapeSource(name: string, url: string): Promise<OpportunityInsert[]> {
    const opportunities: OpportunityInsert[] = [];

    try {
      const response = await fetch(url, {
        headers: {
          "User-Agent": "BizConnect/1.0 (Opportunity Aggregator)",
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        },
      });

      if (!response.ok) {
        console.warn(`[TenderScraper] ${name} returned ${response.status}`);
        return [];
      }

      const html = await response.text();
      const parsed = this.parseHTML(html, name, url);
      opportunities.push(...parsed);

      console.log(`[TenderScraper] Scraped ${parsed.length} from ${name}`);
    } catch (error) {
      console.error(`[TenderScraper] Failed to scrape ${name}:`, error);
    }

    return opportunities;
  }

  private parseHTML(html: string, sourceName: string, sourceUrl: string): OpportunityInsert[] {
    const opportunities: OpportunityInsert[] = [];

    // Simple regex-based extraction for common tender patterns
    // This is a basic implementation - in production you'd use a proper HTML parser

    // Look for tender/bid titles and links
    const titlePattern = /<(?:h[1-6]|a|div|span)[^>]*class="[^"]*(?:title|heading|bid|tender)[^"]*"[^>]*>([^<]+)</gi;
    const matches = html.matchAll(titlePattern);

    let count = 0;
    for (const match of matches) {
      if (count >= 50) break; // Limit per source

      const title = match[1]?.trim();
      if (title && title.length > 10 && title.length < 500) {
        opportunities.push({
          source: this.source,
          source_id: `${sourceName.toLowerCase()}-${this.hashString(title)}`,
          title: title,
          description: `Opportunity from ${sourceName}`,
          buyer_name: sourceName,
          buyer_type: "federal",
          opportunity_type: "subcontract",
          naics_codes: [],
          posted_date: new Date().toISOString(),
          source_url: sourceUrl,
          country: "US",
          status: "active",
          raw_payload: { source: sourceName, scraped_at: new Date().toISOString() } as Json,
        });
        count++;
      }
    }

    // Also try to find structured data
    const jsonLdPattern = /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi;
    const jsonMatches = html.matchAll(jsonLdPattern);

    for (const match of jsonMatches) {
      try {
        const data = JSON.parse(match[1]);
        if (Array.isArray(data)) {
          for (const item of data) {
            if (item.name && item["@type"]?.includes("Offer")) {
              opportunities.push(this.transformStructuredData(item, sourceName, sourceUrl));
            }
          }
        } else if (data.name) {
          opportunities.push(this.transformStructuredData(data, sourceName, sourceUrl));
        }
      } catch {
        // Invalid JSON, skip
      }
    }

    return opportunities;
  }

  private transformStructuredData(
    data: Record<string, unknown>,
    sourceName: string,
    sourceUrl: string
  ): OpportunityInsert {
    const seller = data.seller as Record<string, unknown> | undefined;
    return {
      source: this.source,
      source_id: `${sourceName.toLowerCase()}-${this.hashString(String(data.name || data.identifier || ""))}`,
      title: String(data.name || "Untitled Opportunity"),
      description: String(data.description || ""),
      buyer_name: String(seller?.name || sourceName),
      buyer_type: "private",
      opportunity_type: "subcontract",
      naics_codes: [],
      posted_date: String(data.datePosted || new Date().toISOString()),
      due_date: data.validThrough ? String(data.validThrough) : null,
      estimated_value_min: data.price ? Number(data.price) : null,
      source_url: String(data.url || sourceUrl),
      country: "US",
      status: "active",
      raw_payload: data as Json,
    };
  }

  private hashString(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(36);
  }
}
