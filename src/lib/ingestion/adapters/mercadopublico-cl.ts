import type { Json } from "@/types/database";
import type { IngestionAdapter, OpportunityInsert } from "../types";

// API de MercadoPublico.cl - Chile
// Documentación: https://api.mercadopublico.cl/modules/api.aspx
// Para obtener un ticket: enviar email a api@chilecompra.cl

const MERCADOPUBLICO_API_URL = "https://api.mercadopublico.cl/servicios/v1/publico/licitaciones.json";

export class MercadoPublicoAdapter implements IngestionAdapter {
  source = "mercadopublico_cl" as const;
  private ticket: string;

  constructor() {
    this.ticket = process.env.MERCADOPUBLICO_API_KEY || "";
  }

  async fetchOpportunities(): Promise<OpportunityInsert[]> {
    if (!this.ticket) {
      console.warn("[MercadoPublico.cl] No API ticket configured. Request one at api@chilecompra.cl");
      return [];
    }

    const opportunities: OpportunityInsert[] = [];

    try {
      // Fetch today's opportunities
      const today = new Date();
      const dateStr = this.formatDate(today);

      const url = `${MERCADOPUBLICO_API_URL}?fecha=${dateStr}&ticket=${this.ticket}`;

      const response = await fetch(url, {
        headers: {
          "Accept": "application/json",
        },
      });

      if (!response.ok) {
        // Try yesterday if today has no data yet
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = this.formatDate(yesterday);

        const retryUrl = `${MERCADOPUBLICO_API_URL}?fecha=${yesterdayStr}&ticket=${this.ticket}`;
        const retryResponse = await fetch(retryUrl, {
          headers: { "Accept": "application/json" },
        });

        if (!retryResponse.ok) {
          throw new Error(`MercadoPublico API error: ${response.status}`);
        }

        const data = await retryResponse.json();
        return this.processResponse(data);
      }

      const data = await response.json();
      return this.processResponse(data);
    } catch (error) {
      console.error("[MercadoPublico.cl] Error fetching opportunities:", error);
      return [];
    }
  }

  private formatDate(date: Date): string {
    // Format: ddMMyyyy
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();
    return `${day}${month}${year}`;
  }

  private processResponse(data: Record<string, unknown>): OpportunityInsert[] {
    const opportunities: OpportunityInsert[] = [];
    const listings = (data.Listado as Array<Record<string, unknown>>) || [];

    console.log(`[MercadoPublico.cl] Processing ${listings.length} opportunities`);

    for (const raw of listings) {
      try {
        opportunities.push(this.transformOpportunity(raw));
      } catch (error) {
        console.error("[MercadoPublico.cl] Error transforming opportunity:", error);
      }
    }

    return opportunities;
  }

  private transformOpportunity(raw: Record<string, unknown>): OpportunityInsert {
    const codigoExterno = String(raw.CodigoExterno || "");
    const nombre = String(raw.Nombre || "Sin título");
    const descripcion = String(raw.Descripcion || "");

    // Extract buyer info
    const comprador = raw.Comprador as Record<string, unknown> | undefined;
    const nombreOrganismo = comprador?.NombreOrganismo
      ? String(comprador.NombreOrganismo)
      : "Organismo Público";

    // Extract dates
    const fechas = raw.Fechas as Record<string, unknown> | undefined;
    const fechaPublicacion = fechas?.FechaPublicacion
      ? String(fechas.FechaPublicacion)
      : new Date().toISOString();
    const fechaCierre = fechas?.FechaCierre
      ? String(fechas.FechaCierre)
      : null;

    // Extract value
    const montoEstimado = raw.MontoEstimado
      ? Number(raw.MontoEstimado)
      : null;

    // Determine opportunity type based on TipoLicitacion
    const tipoLicitacion = String(raw.Tipo || "L1");
    let opportunityType: "contract" | "grant" | "subcontract" = "contract";
    if (tipoLicitacion.includes("convenio") || tipoLicitacion.toLowerCase().includes("grant")) {
      opportunityType = "grant";
    }

    // Estado (state) maps to status
    const estado = String(raw.Estado || "").toLowerCase();
    let status: "active" | "closed" | "archived" | "cancelled" = "active";
    if (estado.includes("cerrad") || estado.includes("adjudicad")) {
      status = "closed";
    } else if (estado.includes("desiert") || estado.includes("revocad")) {
      status = "cancelled";
    }

    return {
      source: this.source,
      source_id: codigoExterno,
      title: nombre,
      description: descripcion,
      buyer_name: nombreOrganismo,
      buyer_type: "state", // Chilean public sector
      opportunity_type: opportunityType,
      naics_codes: [], // Chile doesn't use NAICS
      set_aside_type: null,
      posted_date: fechaPublicacion,
      due_date: fechaCierre,
      response_deadline: fechaCierre,
      estimated_value_min: montoEstimado,
      estimated_value_max: montoEstimado,
      place_of_performance_city: null,
      place_of_performance_state: null,
      country: "CL",
      source_url: `https://www.mercadopublico.cl/Procurement/Modules/RFB/DetailsAcquisition.aspx?qs=oL2yQgiVE3B${codigoExterno}`,
      status,
      raw_payload: raw as Json,
    };
  }
}
