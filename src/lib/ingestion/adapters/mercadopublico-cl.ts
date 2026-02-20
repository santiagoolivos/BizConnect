import type { Json } from "@/types/database";
import type { IngestionAdapter, OpportunityInsert } from "../types";

/**
 * MercadoPublico.cl Scraper
 * Scrapes active tender listings from Chile's public procurement platform.
 * Uses the internal search API that the website's JavaScript calls.
 *
 * Search endpoint: POST /BuscarLicitacion/Home/Buscar
 * Requires session cookies from loading the initial iframe page.
 */

const SEARCH_URL = "https://www.mercadopublico.cl/BuscarLicitacion/Home/Buscar";
const INIT_URL = "https://www.mercadopublico.cl/BuscarLicitacion?IsFirstTableDesign=True";
const DETAIL_BASE = "https://www.mercadopublico.cl/Procurement/Modules/RFB/DetailsAcquisition.aspx?idlicitacion=";

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

export class MercadoPublicoAdapter implements IngestionAdapter {
  source = "mercadopublico_cl" as const;
  private cookies: string = "";

  async fetchOpportunities(): Promise<OpportunityInsert[]> {
    const opportunities: OpportunityInsert[] = [];

    try {
      // Step 1: Initialize session (get cookies)
      await this.initSession();

      // Step 2: Fetch published opportunities (estado=5), multiple pages
      const maxPages = 5; // 20 results per page = up to 100 opportunities
      for (let page = 0; page < maxPages; page++) {
        const pageResults = await this.fetchPage(page);
        if (pageResults.length === 0) break;
        opportunities.push(...pageResults);
        console.log(
          `[MercadoPublico.cl] Page ${page + 1}: ${pageResults.length} opportunities`
        );
      }

      console.log(
        `[MercadoPublico.cl] Total: ${opportunities.length} opportunities scraped`
      );
    } catch (error) {
      console.error("[MercadoPublico.cl] Error:", error);
    }

    return opportunities;
  }

  /**
   * Initialize session by loading the search page to get cookies.
   */
  private async initSession(): Promise<void> {
    const response = await fetch(INIT_URL, {
      method: "POST",
      headers: {
        "User-Agent": USER_AGENT,
        "Content-Type": "application/x-www-form-urlencoded",
        Referer: "https://www.mercadopublico.cl/Home/BusquedaLicitacion",
      },
      body: "QSearch=&QOrigen=",
      redirect: "manual",
    });

    // Extract Set-Cookie headers
    const setCookies = response.headers.getSetCookie?.() || [];
    this.cookies = setCookies
      .map((c: string) => c.split(";")[0])
      .join("; ");

    // If no getSetCookie, try the raw header
    if (!this.cookies) {
      const rawCookie = response.headers.get("set-cookie") || "";
      this.cookies = rawCookie
        .split(",")
        .map((c: string) => c.split(";")[0].trim())
        .filter((c: string) => c.includes("="))
        .join("; ");
    }

    console.log(
      `[MercadoPublico.cl] Session initialized (cookies: ${this.cookies ? "yes" : "no"})`
    );
  }

  /**
   * Fetch a single page of search results.
   */
  private async fetchPage(page: number): Promise<OpportunityInsert[]> {
    const body = JSON.stringify({
      textoBusqueda: "",
      idEstado: "5", // 5 = Publicadas
      codigoRegion: "-1",
      idTipoLicitacion: "-1",
      fechaInicio: "",
      fechaFin: "",
      registrosPorPagina: 20,
      idTipoFecha: "1", // Este mes
      idOrden: "2", // Últimas publicadas
      compradores: [],
      garantias: [],
      rubros: [],
      proveedores: [],
      montoEstimadoTipo: "",
      esPublicoMontoEstimado: "1",
      pagina: page,
    });

    const response = await fetch(SEARCH_URL, {
      method: "POST",
      headers: {
        "User-Agent": USER_AGENT,
        "Content-Type": "application/json; charset=utf-8",
        "X-Requested-With": "XMLHttpRequest",
        Accept: "*/*",
        Origin: "https://www.mercadopublico.cl",
        Referer: "https://www.mercadopublico.cl/BuscarLicitacion?IsFirstTableDesign=True",
        Cookie: this.cookies,
      },
      body,
    });

    if (!response.ok) {
      console.warn(`[MercadoPublico.cl] Search returned ${response.status}`);
      return [];
    }

    const html = await response.text();
    return this.parseResults(html);
  }

  /**
   * Parse HTML search results into opportunities.
   */
  private parseResults(html: string): OpportunityInsert[] {
    const opportunities: OpportunityInsert[] = [];

    // Split by each card block
    const cards = html.split('class="lic-bloq-wrap');

    for (let i = 1; i < cards.length; i++) {
      try {
        const card = cards[i];
        const opp = this.parseCard(card);
        if (opp) {
          opportunities.push(opp);
        }
      } catch (error) {
        // Skip malformed cards
        console.warn("[MercadoPublico.cl] Failed to parse card:", error);
      }
    }

    return opportunities;
  }

  /**
   * Parse a single result card HTML into an OpportunityInsert.
   */
  private parseCard(card: string): OpportunityInsert | null {
    // Extract ID: <span class="clearfix"> 621-79-LR26</span>
    const idMatch = card.match(
      /id-licitacion[\s\S]*?<span[^>]*class="clearfix"[^>]*>\s*([^<]+)</i
    );
    const id = idMatch?.[1]?.trim();
    if (!id) return null;

    // Extract title from <h2>
    const titleMatch = card.match(/<h2[^>]*>([^<]+)<\/h2>/i);
    const title = titleMatch?.[1]?.trim() || "Sin título";

    // Extract description from <p class="text-weight-light">
    const descMatch = card.match(
      /lic-block-body[\s\S]*?<p[^>]*class="text-weight-light"[^>]*>([\s\S]*?)<\/p>/i
    );
    const description = this.decodeHtmlEntities(descMatch?.[1]?.trim() || "");

    // Extract amount from campo-numerico-punto-coma
    const amountMatch = card.match(
      /campo-numerico-punto-coma[^>]*>([^<]+)</i
    );
    const amountStr = amountMatch?.[1]?.trim().replace(/\./g, "").replace(/,/g, ".");
    const amount = amountStr ? parseFloat(amountStr) : null;

    // Extract publication date (DD/MM/YYYY)
    const pubDateMatch = card.match(
      /Fecha de publicaci[^<]*<\/(?:strong|p)>\s*<span[^>]*>([^<]+)/i
    );
    const pubDate = this.parseChileanDate(pubDateMatch?.[1]?.trim());

    // Extract closing date
    const closeDateMatch = card.match(
      /Fecha de cierre[^<]*<\/(?:strong|p)>\s*<span[^>]*>([^<]+)/i
    );
    const closeDate = this.parseChileanDate(closeDateMatch?.[1]?.trim());

    // Extract buyer (organism name)
    const buyerMatch = card.match(
      /lic-bloq-footer[\s\S]*?<strong>([^<]+)<\/strong>/i
    );
    const buyer = buyerMatch?.[1]?.trim() || "Organismo Público";

    // Extract detail URL
    const urlMatch = card.match(
      /DetailsAcquisition\.aspx\?idlicitacion=([^'"&]+)/i
    );
    const detailId = urlMatch?.[1]?.trim() || id;

    // Extract tipo (L1, LE, LP, LR, etc.)
    const tipoMatch = card.match(
      /estado-lic[\s\S]*?<strong>\s*<span>([^<]+)/i
    );
    const tipo = tipoMatch?.[1]?.trim() || "";

    // Extract status text
    const statusMatch = card.match(
      /estado-texto[^>]*>([^<]+)/i
    );
    const statusText = statusMatch?.[1]?.trim().toLowerCase() || "";

    let status: "active" | "closed" | "archived" | "cancelled" = "active";
    if (statusText.includes("cerrad") || statusText.includes("adjudicad")) {
      status = "closed";
    } else if (statusText.includes("desiert") || statusText.includes("revocad")) {
      status = "cancelled";
    }

    return {
      source: this.source,
      source_id: id,
      title: title,
      description: description || null,
      buyer_name: buyer,
      buyer_type: "state",
      opportunity_type: "contract",
      naics_codes: [],
      set_aside_type: tipo ? `Tipo ${tipo}` : null,
      posted_date: pubDate,
      due_date: closeDate,
      response_deadline: closeDate,
      estimated_value_min: amount,
      estimated_value_max: amount,
      place_of_performance_city: null,
      place_of_performance_state: null,
      country: "CL",
      source_url: `${DETAIL_BASE}${detailId}`,
      status,
      raw_payload: {
        id,
        title,
        description,
        amount: amountStr || null,
        buyer,
        tipo,
        statusText,
        pubDate,
        closeDate,
        scraped_at: new Date().toISOString(),
      } as unknown as Json,
    };
  }

  /**
   * Parse Chilean date format DD/MM/YYYY to ISO string.
   */
  private parseChileanDate(dateStr?: string): string | null {
    if (!dateStr) return null;
    const parts = dateStr.split("/");
    if (parts.length !== 3) return null;
    const [day, month, year] = parts;
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}T00:00:00.000Z`;
  }

  /**
   * Decode common HTML entities.
   */
  private decodeHtmlEntities(str: string): string {
    return str
      .replace(/&#193;/g, "Á")
      .replace(/&#201;/g, "É")
      .replace(/&#205;/g, "Í")
      .replace(/&#211;/g, "Ó")
      .replace(/&#218;/g, "Ú")
      .replace(/&#209;/g, "Ñ")
      .replace(/&#225;/g, "á")
      .replace(/&#233;/g, "é")
      .replace(/&#237;/g, "í")
      .replace(/&#243;/g, "ó")
      .replace(/&#250;/g, "ú")
      .replace(/&#241;/g, "ñ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, " ");
  }
}
