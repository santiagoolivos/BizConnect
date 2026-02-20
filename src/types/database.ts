export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          avatar_url?: string | null;
          updated_at?: string;
        };
      };
      companies: {
        Row: {
          id: string;
          name: string;
          slug: string;
          description: string | null;
          website: string | null;
          logo_url: string | null;
          hq_city: string | null;
          hq_state: string | null;
          industries: string[];
          capabilities: string[];
          company_size: "small" | "medium" | "large" | "enterprise" | null;
          verified: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          description?: string | null;
          website?: string | null;
          logo_url?: string | null;
          hq_city?: string | null;
          hq_state?: string | null;
          industries?: string[];
          capabilities?: string[];
          company_size?: "small" | "medium" | "large" | "enterprise" | null;
          verified?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          slug?: string;
          description?: string | null;
          website?: string | null;
          logo_url?: string | null;
          hq_city?: string | null;
          hq_state?: string | null;
          industries?: string[];
          capabilities?: string[];
          company_size?: "small" | "medium" | "large" | "enterprise" | null;
          verified?: boolean;
          updated_at?: string;
        };
      };
      user_companies: {
        Row: {
          id: string;
          user_id: string;
          company_id: string;
          role: "owner" | "admin" | "member";
          verified_email: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          company_id: string;
          role: "owner" | "admin" | "member";
          verified_email?: string | null;
          created_at?: string;
        };
        Update: {
          role?: "owner" | "admin" | "member";
          verified_email?: string | null;
        };
      };
      opportunities: {
        Row: {
          id: string;
          source: "sam_gov" | "grants_gov" | "usaspending" | "sba_subnet" | "mercadopublico_cl";
          source_id: string;
          title: string;
          description: string | null;
          buyer_name: string | null;
          buyer_type: "federal" | "state" | "local" | "private" | null;
          opportunity_type: "contract" | "grant" | "subcontract";
          naics_codes: string[];
          set_aside_type: string | null;
          posted_date: string | null;
          due_date: string | null;
          response_deadline: string | null;
          estimated_value_min: number | null;
          estimated_value_max: number | null;
          place_of_performance_city: string | null;
          place_of_performance_state: string | null;
          country: string;
          source_url: string;
          status: "active" | "closed" | "archived" | "cancelled";
          raw_payload: Json | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          source: "sam_gov" | "grants_gov" | "usaspending" | "sba_subnet" | "mercadopublico_cl";
          source_id: string;
          title: string;
          description?: string | null;
          buyer_name?: string | null;
          buyer_type?: "federal" | "state" | "local" | "private" | null;
          opportunity_type: "contract" | "grant" | "subcontract";
          naics_codes?: string[];
          set_aside_type?: string | null;
          posted_date?: string | null;
          due_date?: string | null;
          response_deadline?: string | null;
          estimated_value_min?: number | null;
          estimated_value_max?: number | null;
          place_of_performance_city?: string | null;
          place_of_performance_state?: string | null;
          country?: string;
          source_url: string;
          status?: "active" | "closed" | "archived" | "cancelled";
          raw_payload?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          title?: string;
          description?: string | null;
          buyer_name?: string | null;
          buyer_type?: "federal" | "state" | "local" | "private" | null;
          opportunity_type?: "contract" | "grant" | "subcontract";
          naics_codes?: string[];
          set_aside_type?: string | null;
          posted_date?: string | null;
          due_date?: string | null;
          response_deadline?: string | null;
          estimated_value_min?: number | null;
          estimated_value_max?: number | null;
          place_of_performance_city?: string | null;
          place_of_performance_state?: string | null;
          country?: string;
          source_url?: string;
          status?: "active" | "closed" | "archived" | "cancelled";
          raw_payload?: Json | null;
          updated_at?: string;
        };
      };
      saved_opportunities: {
        Row: {
          id: string;
          user_id: string;
          opportunity_id: string;
          company_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          opportunity_id: string;
          company_id?: string | null;
          created_at?: string;
        };
        Update: {
          company_id?: string | null;
        };
      };
      ingestion_logs: {
        Row: {
          id: string;
          source: "sam_gov" | "grants_gov" | "usaspending" | "sba_subnet";
          started_at: string;
          completed_at: string | null;
          status: "running" | "success" | "partial" | "failed";
          records_fetched: number;
          records_inserted: number;
          records_updated: number;
          records_archived: number;
          error_message: string | null;
          metadata: Json | null;
        };
        Insert: {
          id?: string;
          source: "sam_gov" | "grants_gov" | "usaspending" | "sba_subnet";
          started_at?: string;
          completed_at?: string | null;
          status?: "running" | "success" | "partial" | "failed";
          records_fetched?: number;
          records_inserted?: number;
          records_updated?: number;
          records_archived?: number;
          error_message?: string | null;
          metadata?: Json | null;
        };
        Update: {
          completed_at?: string | null;
          status?: "running" | "success" | "partial" | "failed";
          records_fetched?: number;
          records_inserted?: number;
          records_updated?: number;
          records_archived?: number;
          error_message?: string | null;
          metadata?: Json | null;
        };
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
  };
};

export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
export type InsertTables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Insert"];
export type UpdateTables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Update"];
