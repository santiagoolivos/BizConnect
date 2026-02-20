import type { InsertTables } from "@/types/database";

export type OpportunitySource = "sam_gov" | "grants_gov" | "usaspending" | "sba_subnet" | "mercadopublico_cl";

export type OpportunityInsert = InsertTables<"opportunities">;

export interface IngestionResult {
  source: OpportunitySource;
  fetched: number;
  inserted: number;
  updated: number;
  errors: string[];
}

export interface IngestionAdapter {
  source: OpportunitySource;
  fetchOpportunities(): Promise<OpportunityInsert[]>;
}

export interface RawSamGovOpportunity {
  noticeId: string;
  title: string;
  description?: string;
  department?: string;
  subtier?: string;
  office?: string;
  postedDate?: string;
  responseDeadLine?: string;
  type?: string;
  naicsCode?: string;
  setAside?: string;
  placeOfPerformance?: {
    city?: string;
    state?: string;
  };
  uiLink?: string;
}

export interface RawGrantsGovOpportunity {
  opportunityId: string;
  opportunityTitle: string;
  description?: string;
  agencyName?: string;
  openDate?: string;
  closeDate?: string;
  opportunityCategory?: string;
  fundingInstrumentType?: string;
  estimatedFunding?: number;
}

export interface RawUSASpendingAward {
  generated_unique_award_id: string;
  award_description?: string;
  recipient_name?: string;
  awarding_agency_name?: string;
  total_obligation?: number;
  period_of_performance_start_date?: string;
  period_of_performance_current_end_date?: string;
  naics_code?: string;
  place_of_performance_city_name?: string;
  place_of_performance_state_code?: string;
}

export interface RawTenderOpportunity {
  id: string;
  title: string;
  description?: string;
  buyer?: string;
  publishDate?: string;
  deadline?: string;
  value?: number;
  location?: string;
  url?: string;
}
