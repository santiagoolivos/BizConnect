# BizConnect MVP Design Document

**Date:** 2026-02-19
**Status:** Approved
**Version:** 1.0

## Executive Summary

BizConnect is a B2B "LinkedIn for Companies" focused on the United States, where companies discover and follow active contracting opportunities (RFPs/solicitations/projects) and connect with other companies. The platform bridges public sector (federal, state, local government) and private sector opportunities, treating "projects" as the equivalent of "jobs" in traditional LinkedIn.

## Vision

Create a professional network where:
- **Projects = Jobs**: Contracting opportunities, grants, and subcontracts are the "job postings"
- **Companies = Professionals**: Companies have profiles, capabilities, and track records
- **Connections = Business Relationships**: Companies discover, message, and partner with each other
- **Public + Private**: Bridge government contracting with private sector opportunities

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 15 (App Router) + TypeScript |
| Database | Supabase (PostgreSQL + Auth + RLS) |
| Styling | Tailwind CSS |
| Messaging | Stream Chat (external service) |
| Hosting | Vercel (free tier) |
| Cron | Vercel Cron (2-hour intervals) |
| Search | PostgreSQL full-text search (tsvector) |

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         VERCEL                                  │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    Next.js 15 App                        │   │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │   │
│  │  │ Public Pages │  │ App (Auth'd) │  │  API Routes  │   │   │
│  │  │  - Landing   │  │  - Dashboard │  │  - /api/cron │   │   │
│  │  │  - SEO pages │  │  - Opps      │  │  - /api/v1   │   │   │
│  │  │  - Company   │  │  - Companies │  │              │   │   │
│  │  │    profiles  │  │  - Messages  │  │              │   │   │
│  │  └──────────────┘  └──────────────┘  └──────────────┘   │   │
│  └─────────────────────────────────────────────────────────┘   │
│                              │                                  │
│  ┌───────────────────────────┴───────────────────────────┐     │
│  │                    Vercel Cron                         │     │
│  │              (triggers /api/cron/ingest)               │     │
│  └────────────────────────────────────────────────────────┘     │
└─────────────────────────────────────────────────────────────────┘
           │                    │                    │
           ▼                    ▼                    ▼
    ┌──────────┐         ┌──────────┐         ┌──────────┐
    │ Supabase │         │  Stream  │         │ External │
    │  - Auth  │         │   Chat   │         │   APIs   │
    │  - DB    │         │(Messaging)│        │ SAM.gov  │
    │  - RLS   │         └──────────┘         │ Grants   │
    └──────────┘                              │ USAspend │
                                              │ SBA      │
                                              └──────────┘
```

---

## Database Schema

### Core Tables

```sql
-- User profiles (extends Supabase Auth)
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name VARCHAR(255) NOT NULL,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Companies
CREATE TABLE companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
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

-- User-Company relationships (many-to-many)
CREATE TABLE user_companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL CHECK (role IN ('owner', 'admin', 'member')),
  verified_email VARCHAR(255),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, company_id)
);

-- Opportunities (the "jobs/projects")
CREATE TABLE opportunities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source VARCHAR(20) NOT NULL CHECK (source IN ('sam_gov', 'grants_gov', 'usaspending', 'sba_subnet')),
  source_id TEXT NOT NULL,
  title VARCHAR(500) NOT NULL,
  description TEXT,
  buyer_name VARCHAR(255),
  buyer_type VARCHAR(20) CHECK (buyer_type IN ('federal', 'state', 'local', 'private')),
  opportunity_type VARCHAR(20) CHECK (opportunity_type IN ('contract', 'grant', 'subcontract')),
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

-- Full-text search index
CREATE INDEX opportunities_search_idx ON opportunities USING GIN(search_vector);

-- Saved opportunities
CREATE TABLE saved_opportunities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  opportunity_id UUID REFERENCES opportunities(id) ON DELETE CASCADE,
  company_id UUID REFERENCES companies(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, opportunity_id)
);

-- Ingestion logs
CREATE TABLE ingestion_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source VARCHAR(20) NOT NULL,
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
```

### Row Level Security (RLS)

```sql
-- Profiles: users can read all, update own
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public profiles are viewable by everyone" ON profiles FOR SELECT USING (true);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);

-- Companies: public read, owners/admins can update
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Companies are viewable by everyone" ON companies FOR SELECT USING (true);
CREATE POLICY "Company members can update" ON companies FOR UPDATE USING (
  EXISTS (SELECT 1 FROM user_companies WHERE company_id = id AND user_id = auth.uid() AND role IN ('owner', 'admin'))
);

-- Opportunities: public read
ALTER TABLE opportunities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Opportunities are viewable by everyone" ON opportunities FOR SELECT USING (true);

-- Saved opportunities: users can manage their own
ALTER TABLE saved_opportunities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own saved" ON saved_opportunities FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own saved" ON saved_opportunities FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete own saved" ON saved_opportunities FOR DELETE USING (auth.uid() = user_id);
```

---

## Data Ingestion System

### Source Adapters

| Source | API | Auth | Frequency |
|--------|-----|------|-----------|
| SAM.gov | `api.sam.gov/opportunities/v2/search` | API Key | Every 2h |
| Grants.gov | `api.grants.gov/v2/opportunities/search` | Public | Every 2h |
| USAspending | `api.usaspending.gov/api/v2/search/spending_by_award` | Public | Every 2h |
| SBA SubNet | RSS feed / scrape | Public | Every 2h |

### Ingestion Flow

1. Vercel Cron triggers `/api/cron/ingest` every 2 hours
2. Verify `CRON_SECRET` header for security
3. Run each adapter sequentially:
   - Fetch new/updated records since last run
   - Normalize to common `Opportunity` schema
   - Upsert to database (ON CONFLICT update)
   - Store raw payload for future re-mapping
4. Archive stale opportunities (not seen in 3 runs OR past due date)
5. Log results to `ingestion_logs`

### Normalizer

Each source adapter implements:
```typescript
interface SourceAdapter {
  source: 'sam_gov' | 'grants_gov' | 'usaspending' | 'sba_subnet';
  fetchOpportunities(since?: Date): Promise<RawOpportunity[]>;
  normalize(raw: unknown): NormalizedOpportunity;
}
```

---

## Authentication & Authorization

### Auth Flow

1. **Sign Up**: Email/password or magic link via Supabase Auth
2. **Email Verification**: Required before creating company profiles
3. **Company Verification**: Domain matching (user email must match company website domain)
4. **Session Management**: Supabase handles JWT tokens, refresh automatically

### Authorization Model

| Action | Who Can Perform |
|--------|-----------------|
| View opportunities | Anyone (public) |
| View company profiles | Anyone (public) |
| Save opportunities | Authenticated users |
| Create company | Authenticated users |
| Edit company | Company owner/admin |
| Send messages | Authenticated users (open messaging) |

---

## Core Features

### A. Public Landing Page

- Hero section with value proposition
- How it works (3-step visual)
- Featured opportunities preview
- Company directory preview
- CTA to sign up (free)
- SEO-optimized pages for each US state

### B. Opportunities Directory

**Search & Filters:**
- Full-text search (title, description, buyer)
- Filters: source, status, opportunity type, buyer type, state, NAICS codes, set-aside type
- Date range: posted date, due date
- Value range: estimated min/max

**Sorting:**
- Newest first
- Due soon
- Recently updated
- Highest value

**Detail Page:**
- All normalized fields
- Raw source link
- Save/unsave action
- Share button
- Related opportunities

### C. Company Profiles

**Public Profile:**
- Name, logo, description
- HQ location
- Industries & capabilities (tags)
- Company size
- Verified badge (if domain verified)
- Contact button (opens messaging)

**Profile Management:**
- Create/edit company info
- Upload logo (Supabase Storage)
- Add team members (invite by email)
- Manage roles (owner, admin, member)

### D. Company Directory

- Search companies by name
- Filter by industry, capability, state, size
- Verified companies highlighted
- Public listing with pagination

### E. Messaging (Stream Chat)

**Features:**
- Company-to-company threads
- Real-time messaging
- Read/unread indicators
- Basic inbox UI

**Integration:**
- Stream Chat React SDK
- Server-side token generation
- Company-scoped channels

---

## UI/UX Structure

### Route Structure

```
/ (public landing)
├── /opportunities (public, searchable)
│   └── /opportunities/[id] (detail)
├── /companies (public directory)
│   └── /companies/[slug] (public profile)
├── /login
├── /signup
├── /app (protected)
│   ├── /app/dashboard
│   ├── /app/opportunities
│   │   └── /app/opportunities/saved
│   ├── /app/companies
│   │   ├── /app/companies/new
│   │   └── /app/companies/[id]/edit
│   ├── /app/messages
│   │   └── /app/messages/[channelId]
│   └── /app/settings
└── /api
    ├── /api/v1/... (public API)
    └── /api/cron/ingest
```

### Design System

- **Colors**: Professional blue/gray palette
- **Typography**: Inter (headings), System fonts (body)
- **Components**: Tailwind + shadcn/ui primitives
- **Responsive**: Mobile-first design
- **Dark mode**: Optional (post-MVP)

---

## External Services

| Service | Purpose | Free Tier |
|---------|---------|-----------|
| Supabase | DB, Auth, Storage | 500MB DB, 1GB storage |
| Vercel | Hosting, Cron | 100GB bandwidth |
| Stream Chat | Messaging | 10K monthly users |
| SAM.gov | Federal opportunities | Unlimited (public API) |

---

## Project Structure

```
/
├── app/
│   ├── (public)/
│   │   ├── page.tsx (landing)
│   │   ├── opportunities/
│   │   │   ├── page.tsx
│   │   │   └── [id]/page.tsx
│   │   └── companies/
│   │       ├── page.tsx
│   │       └── [slug]/page.tsx
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   └── signup/page.tsx
│   ├── app/
│   │   ├── layout.tsx (protected)
│   │   ├── dashboard/page.tsx
│   │   ├── opportunities/
│   │   ├── companies/
│   │   ├── messages/
│   │   └── settings/
│   └── api/
│       ├── v1/
│       │   ├── opportunities/
│       │   ├── companies/
│       │   └── users/
│       └── cron/
│           └── ingest/route.ts
├── components/
│   ├── ui/ (shadcn primitives)
│   ├── opportunities/
│   ├── companies/
│   ├── messaging/
│   └── layout/
├── lib/
│   ├── supabase/
│   │   ├── client.ts
│   │   ├── server.ts
│   │   └── middleware.ts
│   ├── ingestion/
│   │   ├── adapters/
│   │   ├── normalizer.ts
│   │   └── index.ts
│   ├── stream/
│   │   └── client.ts
│   └── utils/
├── openapi/
│   └── schema.yaml
├── supabase/
│   └── migrations/
├── public/
├── .env.example
├── next.config.js
├── tailwind.config.ts
├── tsconfig.json
└── package.json
```

---

## Environment Variables

```bash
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
NEXT_PUBLIC_APP_URL=
```

---

## Success Metrics

1. **Functional**: All features working, deployed on Vercel
2. **Data**: 10,000+ opportunities ingested from all 4 sources
3. **Acquisition**: 50 company sign-ups in first 30 days
4. **Engagement**: Users saving opportunities, sending messages
5. **Validation**: Qualitative feedback confirming market fit

---

## Non-Goals (Explicit Exclusions)

- Payments/subscriptions
- Proposal submission workflows
- Bid document management
- Complex tender workflows
- Manual admin operations
- Mobile native apps
- Dark mode (post-MVP)

---

## Next Steps

1. Initialize Next.js 15 project with TypeScript
2. Set up Supabase project and schema
3. Implement authentication flow
4. Build ingestion adapters
5. Create opportunities directory
6. Build company profiles
7. Integrate Stream Chat
8. Deploy to Vercel
