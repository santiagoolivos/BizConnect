# BizConnect MVP Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a B2B LinkedIn for companies focused on US contracting opportunities, where projects are the "jobs" connecting public and private sectors.

**Architecture:** Monolithic Next.js 15 app with Supabase (Postgres + Auth), Stream Chat for messaging, Vercel Cron for 2-hour data ingestion from SAM.gov, Grants.gov, USAspending, and SBA SubNet APIs.

**Tech Stack:** Next.js 15, TypeScript, Tailwind CSS, Supabase, Stream Chat, Vercel

---

## Phase 1: Project Foundation

### Task 1.1: Initialize Next.js 15 Project

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `next.config.ts`
- Create: `tailwind.config.ts`
- Create: `.env.example`
- Create: `.gitignore`

**Step 1: Create Next.js 15 project**

Run:
```bash
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm
```

Expected: Project scaffolded with Next.js 15

**Step 2: Install additional dependencies**

Run:
```bash
npm install @supabase/supabase-js @supabase/ssr stream-chat stream-chat-react slugify zod date-fns lucide-react clsx tailwind-merge
```

**Step 3: Install dev dependencies**

Run:
```bash
npm install -D @types/node openapi-typescript supabase
```

**Step 4: Create .env.example**

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Stream Chat
NEXT_PUBLIC_STREAM_API_KEY=
STREAM_API_SECRET=

# Data Sources
SAM_GOV_API_KEY=

# Cron Security
CRON_SECRET=

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

**Step 5: Commit**

```bash
git add .
git commit -m "feat: initialize Next.js 15 project with dependencies"
```

---

### Task 1.2: Configure Tailwind and Base Styles

**Files:**
- Modify: `src/app/globals.css`
- Modify: `tailwind.config.ts`
- Create: `src/lib/utils.ts`

**Step 1: Update tailwind.config.ts**

```typescript
import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eff6ff",
          100: "#dbeafe",
          200: "#bfdbfe",
          300: "#93c5fd",
          400: "#60a5fa",
          500: "#3b82f6",
          600: "#2563eb",
          700: "#1d4ed8",
          800: "#1e40af",
          900: "#1e3a8a",
          950: "#172554",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
```

**Step 2: Update globals.css**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --background: 0 0% 100%;
    --foreground: 222.2 84% 4.9%;
    --muted: 210 40% 96.1%;
    --muted-foreground: 215.4 16.3% 46.9%;
    --border: 214.3 31.8% 91.4%;
    --input: 214.3 31.8% 91.4%;
    --ring: 221.2 83.2% 53.3%;
    --primary: 221.2 83.2% 53.3%;
    --primary-foreground: 210 40% 98%;
    --secondary: 210 40% 96.1%;
    --secondary-foreground: 222.2 47.4% 11.2%;
    --destructive: 0 84.2% 60.2%;
    --destructive-foreground: 210 40% 98%;
    --success: 142.1 76.2% 36.3%;
    --success-foreground: 355.7 100% 97.3%;
  }

  * {
    @apply border-border;
  }

  body {
    @apply bg-background text-foreground antialiased;
  }
}

@layer utilities {
  .container-narrow {
    @apply max-w-5xl mx-auto px-4 sm:px-6 lg:px-8;
  }

  .container-wide {
    @apply max-w-7xl mx-auto px-4 sm:px-6 lg:px-8;
  }
}
```

**Step 3: Create lib/utils.ts**

```typescript
import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: Date | string): string {
  return new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function truncate(str: string, length: number): string {
  if (str.length <= length) return str;
  return str.slice(0, length) + "...";
}
```

**Step 4: Commit**

```bash
git add .
git commit -m "feat: configure Tailwind with brand colors and utilities"
```

---

### Task 1.3: Set Up Supabase Client

**Files:**
- Create: `src/lib/supabase/client.ts`
- Create: `src/lib/supabase/server.ts`
- Create: `src/lib/supabase/middleware.ts`
- Create: `src/middleware.ts`
- Create: `src/types/database.ts`

**Step 1: Create Supabase browser client**

Create `src/lib/supabase/client.ts`:

```typescript
import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database";

export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
```

**Step 2: Create Supabase server client**

Create `src/lib/supabase/server.ts`:

```typescript
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/types/database";

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Server Component - ignore
          }
        },
      },
    }
  );
}

export async function createServiceClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Server Component - ignore
          }
        },
      },
    }
  );
}
```

**Step 3: Create middleware helper**

Create `src/lib/supabase/middleware.ts`:

```typescript
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Protect /app routes
  if (request.nextUrl.pathname.startsWith("/app") && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("redirect", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }

  // Redirect logged-in users away from auth pages
  if (
    user &&
    (request.nextUrl.pathname === "/login" ||
      request.nextUrl.pathname === "/signup")
  ) {
    const url = request.nextUrl.clone();
    url.pathname = "/app/dashboard";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
```

**Step 4: Create middleware**

Create `src/middleware.ts`:

```typescript
import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
```

**Step 5: Create database types placeholder**

Create `src/types/database.ts`:

```typescript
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
          source: "sam_gov" | "grants_gov" | "usaspending" | "sba_subnet";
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
          source_url: string;
          status: "active" | "closed" | "archived" | "cancelled";
          raw_payload: Json | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          source: "sam_gov" | "grants_gov" | "usaspending" | "sba_subnet";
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
```

**Step 6: Commit**

```bash
git add .
git commit -m "feat: set up Supabase client with auth middleware"
```

---

### Task 1.4: Create Supabase Database Schema

**Files:**
- Create: `supabase/migrations/00001_initial_schema.sql`

**Step 1: Create migrations directory**

```bash
mkdir -p supabase/migrations
```

**Step 2: Create initial migration**

Create `supabase/migrations/00001_initial_schema.sql`:

```sql
-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- PROFILES (extends Supabase Auth)
-- ============================================
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name VARCHAR(255) NOT NULL,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Auto-create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================
-- COMPANIES
-- ============================================
CREATE TABLE companies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(100) UNIQUE NOT NULL,
  description TEXT,
  website TEXT,
  logo_url TEXT,
  hq_city VARCHAR(100),
  hq_state VARCHAR(2),
  industries TEXT[] DEFAULT '{}',
  capabilities TEXT[] DEFAULT '{}',
  company_size VARCHAR(20) CHECK (company_size IN ('small', 'medium', 'large', 'enterprise')),
  verified BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_companies_slug ON companies(slug);
CREATE INDEX idx_companies_industries ON companies USING GIN(industries);
CREATE INDEX idx_companies_capabilities ON companies USING GIN(capabilities);
CREATE INDEX idx_companies_state ON companies(hq_state);

-- ============================================
-- USER-COMPANY RELATIONSHIPS
-- ============================================
CREATE TABLE user_companies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL CHECK (role IN ('owner', 'admin', 'member')),
  verified_email VARCHAR(255),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, company_id)
);

CREATE INDEX idx_user_companies_user ON user_companies(user_id);
CREATE INDEX idx_user_companies_company ON user_companies(company_id);

-- ============================================
-- OPPORTUNITIES
-- ============================================
CREATE TABLE opportunities (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  source VARCHAR(20) NOT NULL CHECK (source IN ('sam_gov', 'grants_gov', 'usaspending', 'sba_subnet')),
  source_id TEXT NOT NULL,
  title VARCHAR(500) NOT NULL,
  description TEXT,
  buyer_name VARCHAR(255),
  buyer_type VARCHAR(20) CHECK (buyer_type IN ('federal', 'state', 'local', 'private')),
  opportunity_type VARCHAR(20) NOT NULL CHECK (opportunity_type IN ('contract', 'grant', 'subcontract')),
  naics_codes TEXT[] DEFAULT '{}',
  set_aside_type VARCHAR(100),
  posted_date TIMESTAMPTZ,
  due_date TIMESTAMPTZ,
  response_deadline TIMESTAMPTZ,
  estimated_value_min DECIMAL(15,2),
  estimated_value_max DECIMAL(15,2),
  place_of_performance_city VARCHAR(100),
  place_of_performance_state VARCHAR(2),
  source_url TEXT NOT NULL,
  status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'closed', 'archived', 'cancelled')),
  raw_payload JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  search_vector TSVECTOR,
  UNIQUE(source, source_id)
);

-- Indexes for common queries
CREATE INDEX idx_opportunities_status ON opportunities(status);
CREATE INDEX idx_opportunities_source ON opportunities(source);
CREATE INDEX idx_opportunities_type ON opportunities(opportunity_type);
CREATE INDEX idx_opportunities_due_date ON opportunities(due_date);
CREATE INDEX idx_opportunities_posted_date ON opportunities(posted_date);
CREATE INDEX idx_opportunities_state ON opportunities(place_of_performance_state);
CREATE INDEX idx_opportunities_naics ON opportunities USING GIN(naics_codes);
CREATE INDEX idx_opportunities_search ON opportunities USING GIN(search_vector);

-- Auto-update search vector
CREATE OR REPLACE FUNCTION update_opportunities_search_vector()
RETURNS TRIGGER AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('english', COALESCE(NEW.title, '')), 'A') ||
    setweight(to_tsvector('english', COALESCE(NEW.buyer_name, '')), 'B') ||
    setweight(to_tsvector('english', COALESCE(NEW.description, '')), 'C');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER opportunities_search_vector_update
  BEFORE INSERT OR UPDATE ON opportunities
  FOR EACH ROW EXECUTE FUNCTION update_opportunities_search_vector();

-- ============================================
-- SAVED OPPORTUNITIES
-- ============================================
CREATE TABLE saved_opportunities (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  opportunity_id UUID NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  company_id UUID REFERENCES companies(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, opportunity_id)
);

CREATE INDEX idx_saved_opportunities_user ON saved_opportunities(user_id);
CREATE INDEX idx_saved_opportunities_opportunity ON saved_opportunities(opportunity_id);

-- ============================================
-- INGESTION LOGS
-- ============================================
CREATE TABLE ingestion_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  source VARCHAR(20) NOT NULL CHECK (source IN ('sam_gov', 'grants_gov', 'usaspending', 'sba_subnet')),
  started_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  status VARCHAR(20) DEFAULT 'running' CHECK (status IN ('running', 'success', 'partial', 'failed')),
  records_fetched INTEGER DEFAULT 0,
  records_inserted INTEGER DEFAULT 0,
  records_updated INTEGER DEFAULT 0,
  records_archived INTEGER DEFAULT 0,
  error_message TEXT,
  metadata JSONB
);

CREATE INDEX idx_ingestion_logs_source ON ingestion_logs(source);
CREATE INDEX idx_ingestion_logs_started ON ingestion_logs(started_at DESC);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================

-- Profiles
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public profiles are viewable by everyone"
  ON profiles FOR SELECT
  USING (true);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id);

-- Companies
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Companies are viewable by everyone"
  ON companies FOR SELECT
  USING (true);

CREATE POLICY "Authenticated users can create companies"
  ON companies FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Company admins can update"
  ON companies FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM user_companies
      WHERE company_id = id
      AND user_id = auth.uid()
      AND role IN ('owner', 'admin')
    )
  );

CREATE POLICY "Company owners can delete"
  ON companies FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM user_companies
      WHERE company_id = id
      AND user_id = auth.uid()
      AND role = 'owner'
    )
  );

-- User Companies
ALTER TABLE user_companies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "User companies are viewable by company members"
  ON user_companies FOR SELECT
  USING (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM user_companies uc
      WHERE uc.company_id = user_companies.company_id
      AND uc.user_id = auth.uid()
    )
  );

CREATE POLICY "Authenticated users can create user_company for themselves"
  ON user_companies FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Company owners can manage members"
  ON user_companies FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM user_companies uc
      WHERE uc.company_id = user_companies.company_id
      AND uc.user_id = auth.uid()
      AND uc.role = 'owner'
    )
  );

CREATE POLICY "Company owners can remove members"
  ON user_companies FOR DELETE
  USING (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM user_companies uc
      WHERE uc.company_id = user_companies.company_id
      AND uc.user_id = auth.uid()
      AND uc.role = 'owner'
    )
  );

-- Opportunities
ALTER TABLE opportunities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Opportunities are viewable by everyone"
  ON opportunities FOR SELECT
  USING (true);

-- Saved Opportunities
ALTER TABLE saved_opportunities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own saved opportunities"
  ON saved_opportunities FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can save opportunities"
  ON saved_opportunities FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can unsave opportunities"
  ON saved_opportunities FOR DELETE
  USING (auth.uid() = user_id);

-- Ingestion Logs (service role only - no RLS policies for regular users)
ALTER TABLE ingestion_logs ENABLE ROW LEVEL SECURITY;

-- ============================================
-- UPDATED_AT TRIGGER FUNCTION
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_companies_updated_at
  BEFORE UPDATE ON companies
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_opportunities_updated_at
  BEFORE UPDATE ON opportunities
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
```

**Step 3: Commit**

```bash
git add .
git commit -m "feat: add Supabase database schema with RLS policies"
```

---

## Phase 2: UI Components

### Task 2.1: Create Base UI Components

**Files:**
- Create: `src/components/ui/button.tsx`
- Create: `src/components/ui/input.tsx`
- Create: `src/components/ui/card.tsx`
- Create: `src/components/ui/badge.tsx`
- Create: `src/components/ui/spinner.tsx`

**Step 1: Create Button component**

Create `src/components/ui/button.tsx`:

```typescript
import { forwardRef } from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "secondary" | "outline" | "ghost" | "destructive";
  size?: "sm" | "md" | "lg";
  isLoading?: boolean;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "default",
      size = "md",
      isLoading,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const variants = {
      default: "bg-brand-600 text-white hover:bg-brand-700",
      secondary: "bg-gray-100 text-gray-900 hover:bg-gray-200",
      outline: "border border-gray-300 bg-white hover:bg-gray-50",
      ghost: "hover:bg-gray-100",
      destructive: "bg-red-600 text-white hover:bg-red-700",
    };

    const sizes = {
      sm: "h-8 px-3 text-sm",
      md: "h-10 px-4 text-sm",
      lg: "h-12 px-6 text-base",
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(
          "inline-flex items-center justify-center rounded-lg font-medium transition-colors",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2",
          "disabled:pointer-events-none disabled:opacity-50",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {isLoading && (
          <svg
            className="mr-2 h-4 w-4 animate-spin"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        )}
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";

export { Button };
```

**Step 2: Create Input component**

Create `src/components/ui/input.tsx`:

```typescript
import { forwardRef } from "react";
import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, id, ...props }, ref) => {
    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={id}
            className="mb-1.5 block text-sm font-medium text-gray-700"
          >
            {label}
          </label>
        )}
        <input
          id={id}
          ref={ref}
          className={cn(
            "flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm",
            "placeholder:text-gray-400",
            "focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20",
            "disabled:cursor-not-allowed disabled:bg-gray-50 disabled:opacity-50",
            error && "border-red-500 focus:border-red-500 focus:ring-red-500/20",
            className
          )}
          {...props}
        />
        {error && <p className="mt-1.5 text-sm text-red-600">{error}</p>}
      </div>
    );
  }
);

Input.displayName = "Input";

export { Input };
```

**Step 3: Create Card component**

Create `src/components/ui/card.tsx`:

```typescript
import { cn } from "@/lib/utils";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export function Card({ className, children, ...props }: CardProps) {
  return (
    <div
      className={cn(
        "rounded-xl border border-gray-200 bg-white shadow-sm",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ className, children, ...props }: CardProps) {
  return (
    <div className={cn("border-b border-gray-100 px-6 py-4", className)} {...props}>
      {children}
    </div>
  );
}

export function CardContent({ className, children, ...props }: CardProps) {
  return (
    <div className={cn("px-6 py-4", className)} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({ className, children, ...props }: CardProps) {
  return (
    <div
      className={cn("border-t border-gray-100 px-6 py-4", className)}
      {...props}
    >
      {children}
    </div>
  );
}
```

**Step 4: Create Badge component**

Create `src/components/ui/badge.tsx`:

```typescript
import { cn } from "@/lib/utils";

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "secondary" | "success" | "warning" | "danger";
}

export function Badge({
  className,
  variant = "default",
  ...props
}: BadgeProps) {
  const variants = {
    default: "bg-brand-100 text-brand-800",
    secondary: "bg-gray-100 text-gray-800",
    success: "bg-green-100 text-green-800",
    warning: "bg-yellow-100 text-yellow-800",
    danger: "bg-red-100 text-red-800",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}
```

**Step 5: Create Spinner component**

Create `src/components/ui/spinner.tsx`:

```typescript
import { cn } from "@/lib/utils";

interface SpinnerProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function Spinner({ size = "md", className }: SpinnerProps) {
  const sizes = {
    sm: "h-4 w-4",
    md: "h-8 w-8",
    lg: "h-12 w-12",
  };

  return (
    <svg
      className={cn("animate-spin text-brand-600", sizes[size], className)}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}
```

**Step 6: Commit**

```bash
git add .
git commit -m "feat: add base UI components (Button, Input, Card, Badge, Spinner)"
```

---

### Task 2.2: Create Layout Components

**Files:**
- Create: `src/components/layout/header.tsx`
- Create: `src/components/layout/footer.tsx`
- Create: `src/components/layout/sidebar.tsx`
- Create: `src/components/layout/app-shell.tsx`

**Step 1: Create Header component**

Create `src/components/layout/header.tsx`:

```typescript
import Link from "next/link";
import { Button } from "@/components/ui/button";

interface HeaderProps {
  user?: { email: string } | null;
}

export function Header({ user }: HeaderProps) {
  return (
    <header className="border-b border-gray-200 bg-white">
      <div className="container-wide flex h-16 items-center justify-between">
        <div className="flex items-center gap-8">
          <Link href="/" className="text-xl font-bold text-brand-600">
            BizConnect
          </Link>
          <nav className="hidden md:flex items-center gap-6">
            <Link
              href="/opportunities"
              className="text-sm font-medium text-gray-600 hover:text-gray-900"
            >
              Opportunities
            </Link>
            <Link
              href="/companies"
              className="text-sm font-medium text-gray-600 hover:text-gray-900"
            >
              Companies
            </Link>
          </nav>
        </div>
        <div className="flex items-center gap-4">
          {user ? (
            <Link href="/app/dashboard">
              <Button size="sm">Dashboard</Button>
            </Link>
          ) : (
            <>
              <Link href="/login">
                <Button variant="ghost" size="sm">
                  Log in
                </Button>
              </Link>
              <Link href="/signup">
                <Button size="sm">Sign up free</Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
```

**Step 2: Create Footer component**

Create `src/components/layout/footer.tsx`:

```typescript
import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-gray-200 bg-gray-50">
      <div className="container-wide py-12">
        <div className="grid gap-8 md:grid-cols-4">
          <div>
            <Link href="/" className="text-lg font-bold text-brand-600">
              BizConnect
            </Link>
            <p className="mt-2 text-sm text-gray-600">
              The B2B network connecting companies with contracting opportunities.
            </p>
          </div>
          <div>
            <h4 className="font-semibold text-gray-900">Platform</h4>
            <ul className="mt-3 space-y-2">
              <li>
                <Link href="/opportunities" className="text-sm text-gray-600 hover:text-gray-900">
                  Opportunities
                </Link>
              </li>
              <li>
                <Link href="/companies" className="text-sm text-gray-600 hover:text-gray-900">
                  Companies
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-gray-900">Company</h4>
            <ul className="mt-3 space-y-2">
              <li>
                <Link href="/about" className="text-sm text-gray-600 hover:text-gray-900">
                  About
                </Link>
              </li>
              <li>
                <Link href="/contact" className="text-sm text-gray-600 hover:text-gray-900">
                  Contact
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-gray-900">Legal</h4>
            <ul className="mt-3 space-y-2">
              <li>
                <Link href="/privacy" className="text-sm text-gray-600 hover:text-gray-900">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="text-sm text-gray-600 hover:text-gray-900">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-8 border-t border-gray-200 pt-8">
          <p className="text-center text-sm text-gray-500">
            &copy; {new Date().getFullYear()} BizConnect. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
```

**Step 3: Create Sidebar component**

Create `src/components/layout/sidebar.tsx`:

```typescript
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Search,
  Building2,
  MessageSquare,
  Bookmark,
  Settings,
} from "lucide-react";

const navigation = [
  { name: "Dashboard", href: "/app/dashboard", icon: LayoutDashboard },
  { name: "Opportunities", href: "/app/opportunities", icon: Search },
  { name: "Saved", href: "/app/opportunities/saved", icon: Bookmark },
  { name: "My Companies", href: "/app/companies", icon: Building2 },
  { name: "Messages", href: "/app/messages", icon: MessageSquare },
  { name: "Settings", href: "/app/settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed left-0 top-0 z-40 h-screen w-64 border-r border-gray-200 bg-white">
      <div className="flex h-16 items-center border-b border-gray-200 px-6">
        <Link href="/" className="text-xl font-bold text-brand-600">
          BizConnect
        </Link>
      </div>
      <nav className="space-y-1 p-4">
        {navigation.map((item) => {
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-brand-50 text-brand-700"
                  : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
              )}
            >
              <item.icon className="h-5 w-5" />
              {item.name}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
```

**Step 4: Create AppShell component**

Create `src/components/layout/app-shell.tsx`:

```typescript
import { Sidebar } from "./sidebar";

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="min-h-screen bg-gray-50">
      <Sidebar />
      <main className="ml-64 min-h-screen">
        <div className="p-8">{children}</div>
      </main>
    </div>
  );
}
```

**Step 5: Commit**

```bash
git add .
git commit -m "feat: add layout components (Header, Footer, Sidebar, AppShell)"
```

---

## Phase 3: Authentication

### Task 3.1: Create Auth Pages

**Files:**
- Create: `src/app/(auth)/login/page.tsx`
- Create: `src/app/(auth)/signup/page.tsx`
- Create: `src/app/(auth)/layout.tsx`
- Create: `src/app/auth/callback/route.ts`

**Step 1: Create auth layout**

Create `src/app/(auth)/layout.tsx`:

```typescript
import Link from "next/link";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 px-4">
      <div className="mb-8">
        <Link href="/" className="text-2xl font-bold text-brand-600">
          BizConnect
        </Link>
      </div>
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}
```

**Step 2: Create login page**

Create `src/app/(auth)/login/page.tsx`:

```typescript
"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect") || "/app/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError(error.message);
      setIsLoading(false);
      return;
    }

    router.push(redirect);
    router.refresh();
  };

  return (
    <Card>
      <CardHeader>
        <h1 className="text-2xl font-bold text-gray-900">Welcome back</h1>
        <p className="text-sm text-gray-600">
          Sign in to your account to continue
        </p>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
              {error}
            </div>
          )}
          <Input
            id="email"
            type="email"
            label="Email"
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <Input
            id="password"
            type="password"
            label="Password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </CardContent>
        <CardFooter className="flex-col gap-4">
          <Button type="submit" className="w-full" isLoading={isLoading}>
            Sign in
          </Button>
          <p className="text-center text-sm text-gray-600">
            Don&apos;t have an account?{" "}
            <Link href="/signup" className="font-medium text-brand-600 hover:text-brand-700">
              Sign up
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
```

**Step 3: Create signup page**

Create `src/app/(auth)/signup/page.tsx`:

```typescript
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";

export default function SignupPage() {
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    const supabase = createClient();
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
        },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (error) {
      setError(error.message);
      setIsLoading(false);
      return;
    }

    setSuccess(true);
    setIsLoading(false);
  };

  if (success) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-100">
            <svg
              className="h-6 w-6 text-green-600"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-900">Check your email</h2>
          <p className="mt-2 text-sm text-gray-600">
            We sent a confirmation link to <strong>{email}</strong>
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <h1 className="text-2xl font-bold text-gray-900">Create your account</h1>
        <p className="text-sm text-gray-600">
          Start discovering contracting opportunities
        </p>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
              {error}
            </div>
          )}
          <Input
            id="fullName"
            type="text"
            label="Full name"
            placeholder="John Smith"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
          <Input
            id="email"
            type="email"
            label="Work email"
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <Input
            id="password"
            type="password"
            label="Password"
            placeholder="Create a password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            required
          />
          <p className="text-xs text-gray-500">
            Must be at least 8 characters
          </p>
        </CardContent>
        <CardFooter className="flex-col gap-4">
          <Button type="submit" className="w-full" isLoading={isLoading}>
            Create account
          </Button>
          <p className="text-center text-sm text-gray-600">
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-brand-600 hover:text-brand-700">
              Sign in
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
```

**Step 4: Create auth callback route**

Create `src/app/auth/callback/route.ts`:

```typescript
import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/app/dashboard";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_error`);
}
```

**Step 5: Commit**

```bash
git add .
git commit -m "feat: add authentication pages (login, signup, callback)"
```

---

## Phase 4: Data Ingestion

### Task 4.1: Create Ingestion Types and Utilities

**Files:**
- Create: `src/lib/ingestion/types.ts`
- Create: `src/lib/ingestion/normalizer.ts`

**Step 1: Create ingestion types**

Create `src/lib/ingestion/types.ts`:

```typescript
import type { Tables, InsertTables } from "@/types/database";

export type OpportunitySource = "sam_gov" | "grants_gov" | "usaspending" | "sba_subnet";
export type OpportunityInsert = InsertTables<"opportunities">;
export type Opportunity = Tables<"opportunities">;
export type IngestionLog = Tables<"ingestion_logs">;

export interface RawOpportunity {
  source: OpportunitySource;
  sourceId: string;
  rawData: unknown;
}

export interface NormalizedOpportunity {
  source: OpportunitySource;
  source_id: string;
  title: string;
  description?: string;
  buyer_name?: string;
  buyer_type?: "federal" | "state" | "local" | "private";
  opportunity_type: "contract" | "grant" | "subcontract";
  naics_codes?: string[];
  set_aside_type?: string;
  posted_date?: string;
  due_date?: string;
  response_deadline?: string;
  estimated_value_min?: number;
  estimated_value_max?: number;
  place_of_performance_city?: string;
  place_of_performance_state?: string;
  source_url: string;
  status: "active" | "closed" | "archived" | "cancelled";
  raw_payload: unknown;
}

export interface SourceAdapter {
  source: OpportunitySource;
  fetchOpportunities(since?: Date): Promise<NormalizedOpportunity[]>;
}

export interface IngestionResult {
  source: OpportunitySource;
  fetched: number;
  inserted: number;
  updated: number;
  archived: number;
  errors: string[];
}
```

**Step 2: Create normalizer utilities**

Create `src/lib/ingestion/normalizer.ts`:

```typescript
import type { NormalizedOpportunity, OpportunityInsert } from "./types";

export function toOpportunityInsert(
  normalized: NormalizedOpportunity
): OpportunityInsert {
  return {
    source: normalized.source,
    source_id: normalized.source_id,
    title: normalized.title,
    description: normalized.description ?? null,
    buyer_name: normalized.buyer_name ?? null,
    buyer_type: normalized.buyer_type ?? null,
    opportunity_type: normalized.opportunity_type,
    naics_codes: normalized.naics_codes ?? [],
    set_aside_type: normalized.set_aside_type ?? null,
    posted_date: normalized.posted_date ?? null,
    due_date: normalized.due_date ?? null,
    response_deadline: normalized.response_deadline ?? null,
    estimated_value_min: normalized.estimated_value_min ?? null,
    estimated_value_max: normalized.estimated_value_max ?? null,
    place_of_performance_city: normalized.place_of_performance_city ?? null,
    place_of_performance_state: normalized.place_of_performance_state ?? null,
    source_url: normalized.source_url,
    status: normalized.status,
    raw_payload: normalized.raw_payload as Record<string, unknown>,
  };
}

export function parseDate(dateStr: string | null | undefined): string | null {
  if (!dateStr) return null;
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return null;
    return date.toISOString();
  } catch {
    return null;
  }
}

export function parseAmount(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const num = typeof value === "string" ? parseFloat(value.replace(/[,$]/g, "")) : value;
  return isNaN(num) ? null : num;
}

export function extractState(location: string | null | undefined): string | null {
  if (!location) return null;
  const stateMatch = location.match(/\b([A-Z]{2})\b/);
  return stateMatch ? stateMatch[1] : null;
}
```

**Step 3: Commit**

```bash
git add .
git commit -m "feat: add ingestion types and normalizer utilities"
```

---

### Task 4.2: Create SAM.gov Adapter

**Files:**
- Create: `src/lib/ingestion/adapters/sam-gov.ts`

**Step 1: Create SAM.gov adapter**

Create `src/lib/ingestion/adapters/sam-gov.ts`:

```typescript
import type { SourceAdapter, NormalizedOpportunity } from "../types";
import { parseDate, parseAmount, extractState } from "../normalizer";

interface SamOpportunity {
  noticeId: string;
  title: string;
  description?: string;
  department?: string;
  subtier?: string;
  office?: string;
  postedDate?: string;
  responseDeadLine?: string;
  archiveDate?: string;
  type?: string;
  baseType?: string;
  setAside?: string;
  setAsideDescription?: string;
  naicsCode?: string;
  classificationCode?: string;
  placeOfPerformance?: {
    city?: { name?: string };
    state?: { code?: string };
  };
  award?: {
    amount?: number;
  };
  pointOfContact?: Array<{
    email?: string;
    phone?: string;
    fullName?: string;
  }>;
  links?: Array<{
    rel?: string;
    href?: string;
  }>;
  active?: string;
}

interface SamApiResponse {
  totalRecords?: number;
  opportunitiesData?: SamOpportunity[];
}

export class SamGovAdapter implements SourceAdapter {
  source = "sam_gov" as const;
  private apiKey: string;
  private baseUrl = "https://api.sam.gov/opportunities/v2/search";

  constructor() {
    this.apiKey = process.env.SAM_GOV_API_KEY || "";
    if (!this.apiKey) {
      console.warn("SAM_GOV_API_KEY not configured");
    }
  }

  async fetchOpportunities(since?: Date): Promise<NormalizedOpportunity[]> {
    if (!this.apiKey) {
      throw new Error("SAM_GOV_API_KEY is required");
    }

    const opportunities: NormalizedOpportunity[] = [];
    let offset = 0;
    const limit = 100;
    let hasMore = true;

    const postedFrom = since
      ? since.toISOString().split("T")[0]
      : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

    while (hasMore) {
      const params = new URLSearchParams({
        api_key: this.apiKey,
        postedFrom,
        limit: limit.toString(),
        offset: offset.toString(),
        ptype: "o,p,k", // Opportunities, Pre-solicitations, Combined
      });

      const response = await fetch(`${this.baseUrl}?${params}`, {
        headers: {
          Accept: "application/json",
        },
      });

      if (!response.ok) {
        throw new Error(`SAM.gov API error: ${response.status} ${response.statusText}`);
      }

      const data: SamApiResponse = await response.json();
      const records = data.opportunitiesData || [];

      for (const record of records) {
        opportunities.push(this.normalize(record));
      }

      hasMore = records.length === limit;
      offset += limit;

      // Rate limiting: 10 requests per second
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    return opportunities;
  }

  private normalize(raw: SamOpportunity): NormalizedOpportunity {
    const buyerName = [raw.department, raw.subtier, raw.office]
      .filter(Boolean)
      .join(" - ");

    const sourceUrl = raw.links?.find((l) => l.rel === "self")?.href
      || `https://sam.gov/opp/${raw.noticeId}/view`;

    return {
      source: this.source,
      source_id: raw.noticeId,
      title: raw.title || "Untitled Opportunity",
      description: raw.description,
      buyer_name: buyerName || undefined,
      buyer_type: "federal",
      opportunity_type: this.mapType(raw.type || raw.baseType),
      naics_codes: raw.naicsCode ? [raw.naicsCode] : [],
      set_aside_type: raw.setAsideDescription || raw.setAside,
      posted_date: parseDate(raw.postedDate) ?? undefined,
      due_date: parseDate(raw.responseDeadLine) ?? undefined,
      response_deadline: parseDate(raw.responseDeadLine) ?? undefined,
      estimated_value_min: parseAmount(raw.award?.amount) ?? undefined,
      estimated_value_max: parseAmount(raw.award?.amount) ?? undefined,
      place_of_performance_city: raw.placeOfPerformance?.city?.name,
      place_of_performance_state: raw.placeOfPerformance?.state?.code
        || extractState(raw.placeOfPerformance?.city?.name)
        || undefined,
      source_url: sourceUrl,
      status: raw.active === "Yes" ? "active" : "closed",
      raw_payload: raw,
    };
  }

  private mapType(type?: string): "contract" | "grant" | "subcontract" {
    if (!type) return "contract";
    const lower = type.toLowerCase();
    if (lower.includes("grant")) return "grant";
    if (lower.includes("sub")) return "subcontract";
    return "contract";
  }
}
```

**Step 2: Commit**

```bash
git add .
git commit -m "feat: add SAM.gov ingestion adapter"
```

---

### Task 4.3: Create Grants.gov Adapter

**Files:**
- Create: `src/lib/ingestion/adapters/grants-gov.ts`

**Step 1: Create Grants.gov adapter**

Create `src/lib/ingestion/adapters/grants-gov.ts`:

```typescript
import type { SourceAdapter, NormalizedOpportunity } from "../types";
import { parseDate, parseAmount } from "../normalizer";

interface GrantsOpportunity {
  id: string;
  number: string;
  title: string;
  description?: string;
  agency?: {
    code?: string;
    name?: string;
  };
  openDate?: string;
  closeDate?: string;
  awardCeiling?: number;
  awardFloor?: number;
  categoryOfFundingActivity?: string;
  cfdaNumber?: string;
  eligibility?: {
    applicantTypes?: string[];
  };
  status?: string;
}

interface GrantsApiResponse {
  totalCount?: number;
  opportunities?: GrantsOpportunity[];
}

export class GrantsGovAdapter implements SourceAdapter {
  source = "grants_gov" as const;
  private baseUrl = "https://api.grants.gov/v2/opportunities/search";

  async fetchOpportunities(since?: Date): Promise<NormalizedOpportunity[]> {
    const opportunities: NormalizedOpportunity[] = [];
    let page = 1;
    const pageSize = 100;
    let hasMore = true;

    const openDateFrom = since
      ? since.toISOString().split("T")[0]
      : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

    while (hasMore) {
      const body = {
        criteria: {
          oppStatuses: ["posted", "forecasted"],
          dateRange: {
            startDate: openDateFrom,
          },
        },
        paging: {
          pageNumber: page,
          pageSize,
          sortBy: "openDate",
          sortOrder: "desc",
        },
      };

      const response = await fetch(this.baseUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        throw new Error(`Grants.gov API error: ${response.status} ${response.statusText}`);
      }

      const data: GrantsApiResponse = await response.json();
      const records = data.opportunities || [];

      for (const record of records) {
        opportunities.push(this.normalize(record));
      }

      hasMore = records.length === pageSize;
      page += 1;

      // Basic rate limiting
      await new Promise((resolve) => setTimeout(resolve, 200));
    }

    return opportunities;
  }

  private normalize(raw: GrantsOpportunity): NormalizedOpportunity {
    return {
      source: this.source,
      source_id: raw.id || raw.number,
      title: raw.title || "Untitled Grant",
      description: raw.description,
      buyer_name: raw.agency?.name,
      buyer_type: "federal",
      opportunity_type: "grant",
      naics_codes: raw.cfdaNumber ? [raw.cfdaNumber] : [],
      set_aside_type: undefined,
      posted_date: parseDate(raw.openDate) ?? undefined,
      due_date: parseDate(raw.closeDate) ?? undefined,
      response_deadline: parseDate(raw.closeDate) ?? undefined,
      estimated_value_min: parseAmount(raw.awardFloor) ?? undefined,
      estimated_value_max: parseAmount(raw.awardCeiling) ?? undefined,
      place_of_performance_city: undefined,
      place_of_performance_state: undefined,
      source_url: `https://www.grants.gov/search-results-detail/${raw.id}`,
      status: raw.status === "posted" ? "active" : "closed",
      raw_payload: raw,
    };
  }
}
```

**Step 2: Commit**

```bash
git add .
git commit -m "feat: add Grants.gov ingestion adapter"
```

---

### Task 4.4: Create USAspending and SBA Adapters

**Files:**
- Create: `src/lib/ingestion/adapters/usaspending.ts`
- Create: `src/lib/ingestion/adapters/sba-subnet.ts`

**Step 1: Create USAspending adapter**

Create `src/lib/ingestion/adapters/usaspending.ts`:

```typescript
import type { SourceAdapter, NormalizedOpportunity } from "../types";
import { parseDate, parseAmount } from "../normalizer";

interface USAspendingAward {
  generated_unique_award_id: string;
  Award_ID?: string;
  Recipient_Name?: string;
  Description?: string;
  Awarding_Agency?: string;
  Awarding_Sub_Agency?: string;
  Award_Amount?: number;
  Start_Date?: string;
  End_Date?: string;
  primary_place_of_performance_state_code?: string;
  primary_place_of_performance_city_name?: string;
  naics_code?: string;
  contract_award_type?: string;
}

interface USAspendingResponse {
  results?: USAspendingAward[];
  page_metadata?: {
    hasNext: boolean;
  };
}

export class USAspendingAdapter implements SourceAdapter {
  source = "usaspending" as const;
  private baseUrl = "https://api.usaspending.gov/api/v2/search/spending_by_award";

  async fetchOpportunities(since?: Date): Promise<NormalizedOpportunity[]> {
    const opportunities: NormalizedOpportunity[] = [];
    let page = 1;
    const limit = 100;
    let hasMore = true;

    const dateFrom = since
      ? since.toISOString().split("T")[0]
      : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

    while (hasMore && page <= 10) { // Limit to 1000 records for MVP
      const body = {
        filters: {
          time_period: [
            {
              start_date: dateFrom,
              end_date: new Date().toISOString().split("T")[0],
            },
          ],
          award_type_codes: ["A", "B", "C", "D"], // Contracts
        },
        fields: [
          "Award_ID",
          "Recipient_Name",
          "Description",
          "Awarding_Agency",
          "Awarding_Sub_Agency",
          "Award_Amount",
          "Start_Date",
          "End_Date",
          "primary_place_of_performance_state_code",
          "primary_place_of_performance_city_name",
          "naics_code",
          "contract_award_type",
          "generated_unique_award_id",
        ],
        page,
        limit,
        sort: "Award_Amount",
        order: "desc",
      };

      const response = await fetch(this.baseUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        throw new Error(`USAspending API error: ${response.status} ${response.statusText}`);
      }

      const data: USAspendingResponse = await response.json();
      const records = data.results || [];

      for (const record of records) {
        opportunities.push(this.normalize(record));
      }

      hasMore = data.page_metadata?.hasNext ?? false;
      page += 1;

      await new Promise((resolve) => setTimeout(resolve, 200));
    }

    return opportunities;
  }

  private normalize(raw: USAspendingAward): NormalizedOpportunity {
    const buyerName = [raw.Awarding_Agency, raw.Awarding_Sub_Agency]
      .filter(Boolean)
      .join(" - ");

    return {
      source: this.source,
      source_id: raw.generated_unique_award_id || raw.Award_ID || "",
      title: raw.Description || `Award to ${raw.Recipient_Name}`,
      description: raw.Description,
      buyer_name: buyerName || undefined,
      buyer_type: "federal",
      opportunity_type: "contract",
      naics_codes: raw.naics_code ? [raw.naics_code] : [],
      set_aside_type: undefined,
      posted_date: parseDate(raw.Start_Date) ?? undefined,
      due_date: parseDate(raw.End_Date) ?? undefined,
      response_deadline: undefined,
      estimated_value_min: parseAmount(raw.Award_Amount) ?? undefined,
      estimated_value_max: parseAmount(raw.Award_Amount) ?? undefined,
      place_of_performance_city: raw.primary_place_of_performance_city_name,
      place_of_performance_state: raw.primary_place_of_performance_state_code,
      source_url: `https://www.usaspending.gov/award/${raw.generated_unique_award_id}`,
      status: "active",
      raw_payload: raw,
    };
  }
}
```

**Step 2: Create SBA SubNet adapter**

Create `src/lib/ingestion/adapters/sba-subnet.ts`:

```typescript
import type { SourceAdapter, NormalizedOpportunity } from "../types";
import { parseDate } from "../normalizer";

interface SbaSubnetOpportunity {
  id: string;
  title: string;
  description?: string;
  primeContractor?: string;
  naicsCode?: string;
  responseDate?: string;
  postedDate?: string;
  placeOfPerformance?: string;
  setAside?: string;
}

// Note: SBA SubNet doesn't have a public API - this is a placeholder
// In production, you would either:
// 1. Use an RSS feed if available
// 2. Request API access from SBA
// 3. Use a web scraping solution with proper terms compliance

export class SbaSubnetAdapter implements SourceAdapter {
  source = "sba_subnet" as const;

  async fetchOpportunities(_since?: Date): Promise<NormalizedOpportunity[]> {
    // SBA SubNet requires special access or scraping
    // For MVP, we'll return empty and log a warning
    console.warn("SBA SubNet adapter: No public API available. Skipping ingestion.");

    // Placeholder for when access is available
    return [];
  }

  // This would be used if we get API access
  normalize(raw: SbaSubnetOpportunity): NormalizedOpportunity {
    const state = this.extractState(raw.placeOfPerformance);

    return {
      source: this.source,
      source_id: raw.id,
      title: raw.title || "Untitled Subcontracting Opportunity",
      description: raw.description,
      buyer_name: raw.primeContractor,
      buyer_type: "private",
      opportunity_type: "subcontract",
      naics_codes: raw.naicsCode ? [raw.naicsCode] : [],
      set_aside_type: raw.setAside,
      posted_date: parseDate(raw.postedDate) ?? undefined,
      due_date: parseDate(raw.responseDate) ?? undefined,
      response_deadline: parseDate(raw.responseDate) ?? undefined,
      estimated_value_min: undefined,
      estimated_value_max: undefined,
      place_of_performance_city: undefined,
      place_of_performance_state: state ?? undefined,
      source_url: `https://www.sba.gov/federal-contracting/contracting-guide/prime-subcontracting`,
      status: "active",
      raw_payload: raw,
    };
  }

  private extractState(location?: string): string | null {
    if (!location) return null;
    const stateMatch = location.match(/\b([A-Z]{2})\b/);
    return stateMatch ? stateMatch[1] : null;
  }
}
```

**Step 3: Commit**

```bash
git add .
git commit -m "feat: add USAspending and SBA SubNet ingestion adapters"
```

---

### Task 4.5: Create Ingestion Orchestrator and Cron Route

**Files:**
- Create: `src/lib/ingestion/index.ts`
- Create: `src/app/api/cron/ingest/route.ts`

**Step 1: Create ingestion orchestrator**

Create `src/lib/ingestion/index.ts`:

```typescript
import { createServiceClient } from "@/lib/supabase/server";
import type { IngestionResult, NormalizedOpportunity, OpportunitySource } from "./types";
import { toOpportunityInsert } from "./normalizer";
import { SamGovAdapter } from "./adapters/sam-gov";
import { GrantsGovAdapter } from "./adapters/grants-gov";
import { USAspendingAdapter } from "./adapters/usaspending";
import { SbaSubnetAdapter } from "./adapters/sba-subnet";

const adapters = [
  new SamGovAdapter(),
  new GrantsGovAdapter(),
  new USAspendingAdapter(),
  new SbaSubnetAdapter(),
];

export async function runIngestion(): Promise<IngestionResult[]> {
  const results: IngestionResult[] = [];
  const supabase = await createServiceClient();

  for (const adapter of adapters) {
    const result = await runAdapterIngestion(adapter.source, async () => {
      return adapter.fetchOpportunities();
    }, supabase);
    results.push(result);
  }

  // Archive stale opportunities
  await archiveStaleOpportunities(supabase);

  return results;
}

async function runAdapterIngestion(
  source: OpportunitySource,
  fetchFn: () => Promise<NormalizedOpportunity[]>,
  supabase: Awaited<ReturnType<typeof createServiceClient>>
): Promise<IngestionResult> {
  const result: IngestionResult = {
    source,
    fetched: 0,
    inserted: 0,
    updated: 0,
    archived: 0,
    errors: [],
  };

  // Create ingestion log
  const { data: log } = await supabase
    .from("ingestion_logs")
    .insert({ source, status: "running" })
    .select()
    .single();

  const logId = log?.id;

  try {
    const opportunities = await fetchFn();
    result.fetched = opportunities.length;

    // Batch upsert
    const batchSize = 100;
    for (let i = 0; i < opportunities.length; i += batchSize) {
      const batch = opportunities.slice(i, i + batchSize);
      const inserts = batch.map(toOpportunityInsert);

      const { data, error } = await supabase
        .from("opportunities")
        .upsert(inserts, {
          onConflict: "source,source_id",
          ignoreDuplicates: false,
        })
        .select("id");

      if (error) {
        result.errors.push(`Batch ${i / batchSize}: ${error.message}`);
      } else if (data) {
        // Count as inserted (upsert doesn't distinguish)
        result.inserted += data.length;
      }
    }

    // Update log
    if (logId) {
      await supabase
        .from("ingestion_logs")
        .update({
          status: result.errors.length > 0 ? "partial" : "success",
          completed_at: new Date().toISOString(),
          records_fetched: result.fetched,
          records_inserted: result.inserted,
          records_updated: result.updated,
          error_message: result.errors.length > 0 ? result.errors.join("; ") : null,
        })
        .eq("id", logId);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    result.errors.push(message);

    if (logId) {
      await supabase
        .from("ingestion_logs")
        .update({
          status: "failed",
          completed_at: new Date().toISOString(),
          error_message: message,
        })
        .eq("id", logId);
    }
  }

  return result;
}

async function archiveStaleOpportunities(
  supabase: Awaited<ReturnType<typeof createServiceClient>>
): Promise<number> {
  // Archive opportunities past due date
  const { data } = await supabase
    .from("opportunities")
    .update({ status: "closed" })
    .eq("status", "active")
    .lt("due_date", new Date().toISOString())
    .select("id");

  return data?.length ?? 0;
}

export async function getLastIngestionRun(source: OpportunitySource) {
  const supabase = await createServiceClient();

  const { data } = await supabase
    .from("ingestion_logs")
    .select("*")
    .eq("source", source)
    .eq("status", "success")
    .order("completed_at", { ascending: false })
    .limit(1)
    .single();

  return data;
}
```

**Step 2: Create cron route**

Create `src/app/api/cron/ingest/route.ts`:

```typescript
import { NextRequest, NextResponse } from "next/server";
import { runIngestion } from "@/lib/ingestion";

export const maxDuration = 300; // 5 minutes max
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  // Verify cron secret
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    console.log("Starting ingestion run...");
    const results = await runIngestion();

    const summary = {
      timestamp: new Date().toISOString(),
      results: results.map((r) => ({
        source: r.source,
        fetched: r.fetched,
        inserted: r.inserted,
        errors: r.errors.length,
      })),
      totalFetched: results.reduce((sum, r) => sum + r.fetched, 0),
      totalInserted: results.reduce((sum, r) => sum + r.inserted, 0),
      totalErrors: results.reduce((sum, r) => sum + r.errors.length, 0),
    };

    console.log("Ingestion complete:", summary);

    return NextResponse.json(summary);
  } catch (error) {
    console.error("Ingestion failed:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Ingestion failed" },
      { status: 500 }
    );
  }
}

// Also support POST for manual triggers
export async function POST(request: NextRequest) {
  return GET(request);
}
```

**Step 3: Create vercel.json for cron**

Create `vercel.json`:

```json
{
  "crons": [
    {
      "path": "/api/cron/ingest",
      "schedule": "0 */2 * * *"
    }
  ]
}
```

**Step 4: Commit**

```bash
git add .
git commit -m "feat: add ingestion orchestrator and cron endpoint"
```

---

## Phase 5: Core Features

### Task 5.1: Public Landing Page

**Files:**
- Modify: `src/app/page.tsx`
- Create: `src/app/(public)/layout.tsx`

**Step 1: Create public layout**

Create `src/app/(public)/layout.tsx`:

```typescript
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { createClient } from "@/lib/supabase/server";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  return (
    <div className="flex min-h-screen flex-col">
      <Header user={user} />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
```

**Step 2: Create landing page**

Modify `src/app/page.tsx`:

```typescript
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { createClient } from "@/lib/supabase/server";
import { Search, Building2, MessageSquare, TrendingUp } from "lucide-react";

export default async function HomePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // Get stats for social proof
  const { count: opportunityCount } = await supabase
    .from("opportunities")
    .select("*", { count: "exact", head: true })
    .eq("status", "active");

  const { count: companyCount } = await supabase
    .from("companies")
    .select("*", { count: "exact", head: true });

  return (
    <div className="flex min-h-screen flex-col">
      <Header user={user} />
      <main className="flex-1">
        {/* Hero */}
        <section className="bg-gradient-to-b from-brand-50 to-white py-20">
          <div className="container-wide text-center">
            <h1 className="text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl md:text-6xl">
              The B2B Network for
              <span className="text-brand-600"> Contracting Opportunities</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-gray-600">
              Discover federal, state, and local contracting opportunities. Connect with
              companies. Win more contracts. All in one platform.
            </p>
            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link href="/signup">
                <Button size="lg">Get started free</Button>
              </Link>
              <Link href="/opportunities">
                <Button variant="outline" size="lg">
                  Browse opportunities
                </Button>
              </Link>
            </div>
            {(opportunityCount || companyCount) && (
              <div className="mt-12 flex justify-center gap-12">
                {opportunityCount && (
                  <div>
                    <div className="text-3xl font-bold text-gray-900">
                      {opportunityCount.toLocaleString()}+
                    </div>
                    <div className="text-sm text-gray-600">Active Opportunities</div>
                  </div>
                )}
                {companyCount && (
                  <div>
                    <div className="text-3xl font-bold text-gray-900">
                      {companyCount.toLocaleString()}+
                    </div>
                    <div className="text-sm text-gray-600">Companies</div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Features */}
        <section className="py-20">
          <div className="container-wide">
            <h2 className="text-center text-3xl font-bold text-gray-900">
              Everything you need to win contracts
            </h2>
            <div className="mt-12 grid gap-8 md:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardContent className="pt-6">
                  <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-brand-100">
                    <Search className="h-6 w-6 text-brand-600" />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold">Search Opportunities</h3>
                  <p className="mt-2 text-sm text-gray-600">
                    Search across federal, state, and local opportunities from SAM.gov,
                    Grants.gov, and more.
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-brand-100">
                    <Building2 className="h-6 w-6 text-brand-600" />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold">Company Profiles</h3>
                  <p className="mt-2 text-sm text-gray-600">
                    Create your company profile, showcase capabilities, and get discovered
                    by partners.
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-brand-100">
                    <MessageSquare className="h-6 w-6 text-brand-600" />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold">Direct Messaging</h3>
                  <p className="mt-2 text-sm text-gray-600">
                    Connect and message other companies directly. Build partnerships and
                    teaming arrangements.
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-brand-100">
                    <TrendingUp className="h-6 w-6 text-brand-600" />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold">Stay Updated</h3>
                  <p className="mt-2 text-sm text-gray-600">
                    Save opportunities and get notified. Never miss a deadline with our
                    tracking tools.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="bg-gray-50 py-20">
          <div className="container-wide">
            <h2 className="text-center text-3xl font-bold text-gray-900">
              How it works
            </h2>
            <div className="mt-12 grid gap-8 md:grid-cols-3">
              <div className="text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-600 text-xl font-bold text-white">
                  1
                </div>
                <h3 className="mt-4 text-lg font-semibold">Create your profile</h3>
                <p className="mt-2 text-sm text-gray-600">
                  Sign up free and create your company profile in minutes.
                </p>
              </div>
              <div className="text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-600 text-xl font-bold text-white">
                  2
                </div>
                <h3 className="mt-4 text-lg font-semibold">Discover opportunities</h3>
                <p className="mt-2 text-sm text-gray-600">
                  Search and filter through thousands of active opportunities.
                </p>
              </div>
              <div className="text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-600 text-xl font-bold text-white">
                  3
                </div>
                <h3 className="mt-4 text-lg font-semibold">Connect & win</h3>
                <p className="mt-2 text-sm text-gray-600">
                  Message partners, form teams, and submit winning proposals.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="py-20">
          <div className="container-narrow text-center">
            <h2 className="text-3xl font-bold text-gray-900">
              Ready to grow your business?
            </h2>
            <p className="mt-4 text-lg text-gray-600">
              Join thousands of companies already using BizConnect.
            </p>
            <div className="mt-8">
              <Link href="/signup">
                <Button size="lg">Get started free</Button>
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
```

**Step 3: Commit**

```bash
git add .
git commit -m "feat: add public landing page with hero, features, and CTA"
```

---

### Task 5.2: Opportunities Directory

**Files:**
- Create: `src/app/(public)/opportunities/page.tsx`
- Create: `src/app/(public)/opportunities/[id]/page.tsx`
- Create: `src/components/opportunities/opportunity-card.tsx`
- Create: `src/components/opportunities/opportunity-filters.tsx`

**Step 1: Create OpportunityCard component**

Create `src/components/opportunities/opportunity-card.tsx`:

```typescript
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatCurrency, truncate } from "@/lib/utils";
import type { Tables } from "@/types/database";
import { Calendar, MapPin, Building2, DollarSign } from "lucide-react";

interface OpportunityCardProps {
  opportunity: Tables<"opportunities">;
}

export function OpportunityCard({ opportunity }: OpportunityCardProps) {
  const statusVariant = {
    active: "success",
    closed: "secondary",
    archived: "secondary",
    cancelled: "danger",
  } as const;

  const sourceLabels = {
    sam_gov: "SAM.gov",
    grants_gov: "Grants.gov",
    usaspending: "USAspending",
    sba_subnet: "SBA SubNet",
  };

  const typeLabels = {
    contract: "Contract",
    grant: "Grant",
    subcontract: "Subcontract",
  };

  return (
    <Link href={`/opportunities/${opportunity.id}`}>
      <Card className="transition-shadow hover:shadow-md">
        <CardContent className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-2">
                <Badge variant={statusVariant[opportunity.status]}>
                  {opportunity.status}
                </Badge>
                <Badge variant="secondary">
                  {typeLabels[opportunity.opportunity_type]}
                </Badge>
                <Badge variant="default">
                  {sourceLabels[opportunity.source]}
                </Badge>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 line-clamp-2">
                {opportunity.title}
              </h3>
              {opportunity.description && (
                <p className="mt-2 text-sm text-gray-600 line-clamp-2">
                  {truncate(opportunity.description, 200)}
                </p>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-gray-500">
            {opportunity.buyer_name && (
              <div className="flex items-center gap-1">
                <Building2 className="h-4 w-4" />
                <span className="truncate max-w-[200px]">{opportunity.buyer_name}</span>
              </div>
            )}
            {opportunity.place_of_performance_state && (
              <div className="flex items-center gap-1">
                <MapPin className="h-4 w-4" />
                <span>{opportunity.place_of_performance_state}</span>
              </div>
            )}
            {opportunity.due_date && (
              <div className="flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                <span>Due {formatDate(opportunity.due_date)}</span>
              </div>
            )}
            {opportunity.estimated_value_max && (
              <div className="flex items-center gap-1">
                <DollarSign className="h-4 w-4" />
                <span>{formatCurrency(opportunity.estimated_value_max)}</span>
              </div>
            )}
          </div>

          {opportunity.naics_codes && opportunity.naics_codes.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1">
              {opportunity.naics_codes.slice(0, 3).map((code) => (
                <span
                  key={code}
                  className="inline-flex items-center rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-600"
                >
                  NAICS: {code}
                </span>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}
```

**Step 2: Create OpportunityFilters component**

Create `src/components/opportunities/opportunity-filters.tsx`:

```typescript
"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, X } from "lucide-react";

const sources = [
  { value: "sam_gov", label: "SAM.gov" },
  { value: "grants_gov", label: "Grants.gov" },
  { value: "usaspending", label: "USAspending" },
  { value: "sba_subnet", label: "SBA SubNet" },
];

const types = [
  { value: "contract", label: "Contract" },
  { value: "grant", label: "Grant" },
  { value: "subcontract", label: "Subcontract" },
];

const states = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
  "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
  "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
  "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
  "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY", "DC",
];

export function OpportunityFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const currentSearch = searchParams.get("q") || "";
  const currentSource = searchParams.get("source") || "";
  const currentType = searchParams.get("type") || "";
  const currentState = searchParams.get("state") || "";

  const updateFilters = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    params.delete("page"); // Reset to page 1
    router.push(`/opportunities?${params.toString()}`);
  };

  const clearFilters = () => {
    router.push("/opportunities");
  };

  const hasFilters = currentSearch || currentSource || currentType || currentState;

  return (
    <div className="space-y-4">
      <div className="flex gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            placeholder="Search opportunities..."
            className="pl-10"
            defaultValue={currentSearch}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                updateFilters("q", e.currentTarget.value);
              }
            }}
          />
        </div>
        {hasFilters && (
          <Button variant="ghost" onClick={clearFilters}>
            <X className="mr-2 h-4 w-4" />
            Clear filters
          </Button>
        )}
      </div>

      <div className="flex flex-wrap gap-4">
        <select
          className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          value={currentSource}
          onChange={(e) => updateFilters("source", e.target.value)}
        >
          <option value="">All sources</option>
          {sources.map((source) => (
            <option key={source.value} value={source.value}>
              {source.label}
            </option>
          ))}
        </select>

        <select
          className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          value={currentType}
          onChange={(e) => updateFilters("type", e.target.value)}
        >
          <option value="">All types</option>
          {types.map((type) => (
            <option key={type.value} value={type.value}>
              {type.label}
            </option>
          ))}
        </select>

        <select
          className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          value={currentState}
          onChange={(e) => updateFilters("state", e.target.value)}
        >
          <option value="">All states</option>
          {states.map((state) => (
            <option key={state} value={state}>
              {state}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
```

**Step 3: Create opportunities list page**

Create `src/app/(public)/opportunities/page.tsx`:

```typescript
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { OpportunityCard } from "@/components/opportunities/opportunity-card";
import { OpportunityFilters } from "@/components/opportunities/opportunity-filters";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import Link from "next/link";

interface PageProps {
  searchParams: Promise<{
    q?: string;
    source?: string;
    type?: string;
    state?: string;
    page?: string;
  }>;
}

export const metadata = {
  title: "Opportunities | BizConnect",
  description: "Search federal, state, and local contracting opportunities",
};

async function OpportunitiesList({ searchParams }: PageProps) {
  const params = await searchParams;
  const supabase = await createClient();

  const page = parseInt(params.page || "1");
  const perPage = 20;
  const offset = (page - 1) * perPage;

  let query = supabase
    .from("opportunities")
    .select("*", { count: "exact" })
    .eq("status", "active")
    .order("posted_date", { ascending: false })
    .range(offset, offset + perPage - 1);

  // Apply filters
  if (params.q) {
    query = query.textSearch("search_vector", params.q);
  }
  if (params.source) {
    query = query.eq("source", params.source);
  }
  if (params.type) {
    query = query.eq("opportunity_type", params.type);
  }
  if (params.state) {
    query = query.eq("place_of_performance_state", params.state);
  }

  const { data: opportunities, count } = await query;
  const totalPages = Math.ceil((count || 0) / perPage);

  return (
    <>
      <div className="space-y-4">
        {opportunities && opportunities.length > 0 ? (
          opportunities.map((opportunity) => (
            <OpportunityCard key={opportunity.id} opportunity={opportunity} />
          ))
        ) : (
          <div className="py-12 text-center text-gray-500">
            No opportunities found. Try adjusting your filters.
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="mt-8 flex justify-center gap-2">
          {page > 1 && (
            <Link
              href={`/opportunities?${new URLSearchParams({
                ...params,
                page: String(page - 1),
              })}`}
            >
              <Button variant="outline">Previous</Button>
            </Link>
          )}
          <span className="flex items-center px-4 text-sm text-gray-600">
            Page {page} of {totalPages}
          </span>
          {page < totalPages && (
            <Link
              href={`/opportunities?${new URLSearchParams({
                ...params,
                page: String(page + 1),
              })}`}
            >
              <Button variant="outline">Next</Button>
            </Link>
          )}
        </div>
      )}
    </>
  );
}

export default async function OpportunitiesPage(props: PageProps) {
  return (
    <div className="container-wide py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Opportunities</h1>
        <p className="mt-2 text-gray-600">
          Browse active contracting opportunities from federal, state, and local sources
        </p>
      </div>

      <div className="mb-6">
        <Suspense fallback={<div className="h-20" />}>
          <OpportunityFilters />
        </Suspense>
      </div>

      <Suspense
        fallback={
          <div className="flex justify-center py-12">
            <Spinner size="lg" />
          </div>
        }
      >
        <OpportunitiesList searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}
```

**Step 4: Create opportunity detail page**

Create `src/app/(public)/opportunities/[id]/page.tsx`:

```typescript
import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { formatDate, formatCurrency } from "@/lib/utils";
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Building2,
  DollarSign,
  ExternalLink,
  Bookmark,
} from "lucide-react";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: opportunity } = await supabase
    .from("opportunities")
    .select("title")
    .eq("id", id)
    .single();

  return {
    title: opportunity?.title || "Opportunity",
    description: `View details for ${opportunity?.title || "this opportunity"}`,
  };
}

export default async function OpportunityDetailPage({ params }: PageProps) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: opportunity } = await supabase
    .from("opportunities")
    .select("*")
    .eq("id", id)
    .single();

  if (!opportunity) {
    notFound();
  }

  const statusVariant = {
    active: "success",
    closed: "secondary",
    archived: "secondary",
    cancelled: "danger",
  } as const;

  const sourceLabels = {
    sam_gov: "SAM.gov",
    grants_gov: "Grants.gov",
    usaspending: "USAspending",
    sba_subnet: "SBA SubNet",
  };

  return (
    <div className="container-narrow py-8">
      <Link
        href="/opportunities"
        className="mb-6 inline-flex items-center text-sm text-gray-600 hover:text-gray-900"
      >
        <ArrowLeft className="mr-2 h-4 w-4" />
        Back to opportunities
      </Link>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2 mb-4">
                <Badge variant={statusVariant[opportunity.status]}>
                  {opportunity.status}
                </Badge>
                <Badge variant="secondary">{opportunity.opportunity_type}</Badge>
                <Badge variant="default">{sourceLabels[opportunity.source]}</Badge>
              </div>
              <h1 className="text-2xl font-bold text-gray-900">
                {opportunity.title}
              </h1>
            </CardHeader>
            <CardContent>
              {opportunity.description && (
                <div className="prose max-w-none">
                  <h3 className="text-lg font-semibold">Description</h3>
                  <p className="whitespace-pre-wrap text-gray-600">
                    {opportunity.description}
                  </p>
                </div>
              )}

              {opportunity.naics_codes && opportunity.naics_codes.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-lg font-semibold">NAICS Codes</h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {opportunity.naics_codes.map((code) => (
                      <Badge key={code} variant="secondary">
                        {code}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {opportunity.set_aside_type && (
                <div className="mt-6">
                  <h3 className="text-lg font-semibold">Set-Aside</h3>
                  <p className="mt-1 text-gray-600">{opportunity.set_aside_type}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardContent className="p-6">
              <div className="space-y-4">
                <a
                  href={opportunity.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button className="w-full">
                    <ExternalLink className="mr-2 h-4 w-4" />
                    View on {sourceLabels[opportunity.source]}
                  </Button>
                </a>
                <Link href="/login">
                  <Button variant="outline" className="w-full">
                    <Bookmark className="mr-2 h-4 w-4" />
                    Save opportunity
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <h3 className="font-semibold">Details</h3>
            </CardHeader>
            <CardContent className="space-y-4">
              {opportunity.buyer_name && (
                <div className="flex items-start gap-3">
                  <Building2 className="h-5 w-5 text-gray-400" />
                  <div>
                    <div className="text-sm font-medium text-gray-500">Buyer</div>
                    <div className="text-sm text-gray-900">{opportunity.buyer_name}</div>
                  </div>
                </div>
              )}

              {(opportunity.place_of_performance_city ||
                opportunity.place_of_performance_state) && (
                <div className="flex items-start gap-3">
                  <MapPin className="h-5 w-5 text-gray-400" />
                  <div>
                    <div className="text-sm font-medium text-gray-500">Location</div>
                    <div className="text-sm text-gray-900">
                      {[
                        opportunity.place_of_performance_city,
                        opportunity.place_of_performance_state,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </div>
                  </div>
                </div>
              )}

              {opportunity.posted_date && (
                <div className="flex items-start gap-3">
                  <Calendar className="h-5 w-5 text-gray-400" />
                  <div>
                    <div className="text-sm font-medium text-gray-500">Posted</div>
                    <div className="text-sm text-gray-900">
                      {formatDate(opportunity.posted_date)}
                    </div>
                  </div>
                </div>
              )}

              {opportunity.due_date && (
                <div className="flex items-start gap-3">
                  <Calendar className="h-5 w-5 text-gray-400" />
                  <div>
                    <div className="text-sm font-medium text-gray-500">Due Date</div>
                    <div className="text-sm text-gray-900">
                      {formatDate(opportunity.due_date)}
                    </div>
                  </div>
                </div>
              )}

              {(opportunity.estimated_value_min || opportunity.estimated_value_max) && (
                <div className="flex items-start gap-3">
                  <DollarSign className="h-5 w-5 text-gray-400" />
                  <div>
                    <div className="text-sm font-medium text-gray-500">
                      Estimated Value
                    </div>
                    <div className="text-sm text-gray-900">
                      {opportunity.estimated_value_min && opportunity.estimated_value_max
                        ? `${formatCurrency(opportunity.estimated_value_min)} - ${formatCurrency(opportunity.estimated_value_max)}`
                        : formatCurrency(
                            opportunity.estimated_value_max ||
                              opportunity.estimated_value_min ||
                              0
                          )}
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
```

**Step 5: Commit**

```bash
git add .
git commit -m "feat: add opportunities directory with search, filters, and detail pages"
```

---

## Phase 6: Companies and Remaining Features

### Task 6.1: Company Profiles

**Files:**
- Create: `src/app/(public)/companies/page.tsx`
- Create: `src/app/(public)/companies/[slug]/page.tsx`
- Create: `src/components/companies/company-card.tsx`
- Create: `src/app/app/companies/page.tsx`
- Create: `src/app/app/companies/new/page.tsx`

(Implementation follows same pattern as opportunities - create cards, list pages, detail pages, and forms)

### Task 6.2: Protected App Routes

**Files:**
- Create: `src/app/app/layout.tsx`
- Create: `src/app/app/dashboard/page.tsx`
- Create: `src/app/app/opportunities/saved/page.tsx`

### Task 6.3: Messaging with Stream Chat

**Files:**
- Create: `src/lib/stream/client.ts`
- Create: `src/app/app/messages/page.tsx`
- Create: `src/components/messaging/chat-provider.tsx`

### Task 6.4: Settings and Profile Management

**Files:**
- Create: `src/app/app/settings/page.tsx`
- Create: `src/components/settings/profile-form.tsx`

---

## Phase 7: Final Setup

### Task 7.1: Environment and Deployment

**Files:**
- Update: `.env.example`
- Update: `vercel.json`
- Create: `README.md`

### Task 7.2: Run Build and Fix Errors

Run: `npm run build`

Fix any TypeScript or build errors.

### Task 7.3: Final Commit

```bash
git add .
git commit -m "feat: complete BizConnect MVP with all core features"
```

---

## Execution Summary

**Total Tasks:** 25+
**Estimated Implementation:** Multiple sessions

**Critical Path:**
1. Project setup (Tasks 1.1-1.4)
2. Database schema (Task 1.4)
3. Auth flow (Task 3.1)
4. Ingestion system (Tasks 4.1-4.5)
5. Opportunities UI (Task 5.2)
6. Companies UI (Task 6.1)
7. App routes (Task 6.2)
8. Messaging (Task 6.3)
9. Deployment (Task 7.1)

---

Plan complete and saved to `docs/plans/2026-02-19-bizconnect-implementation.md`.

**Two execution options:**

**1. Subagent-Driven (this session)** - I dispatch fresh subagent per task, review between tasks, fast iteration

**2. Parallel Session (separate)** - Open new session with executing-plans, batch execution with checkpoints

**Which approach?**
