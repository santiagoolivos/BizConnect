import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, CardTitle, CardContent, CardFooter, Button, Input } from "@/components/ui";
import Link from "next/link";
import { formatDate, formatCurrency } from "@/lib/utils";
import type { Tables } from "@/types/database";

interface SearchParams {
  q?: string;
  type?: string;
  country?: string;
  page?: string;
}

type Opportunity = Tables<"opportunities">;

const COUNTRIES = [
  { code: "", label: "All Countries" },
  { code: "US", label: "United States" },
  { code: "CL", label: "Chile" },
];

function getCountryFlag(code: string): string {
  const flags: Record<string, string> = {
    US: "🇺🇸",
    CL: "🇨🇱",
  };
  return flags[code] || "🌍";
}

export default async function PublicOpportunitiesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const page = parseInt(params.page || "1");
  const limit = 20;
  const offset = (page - 1) * limit;

  let query = supabase
    .from("opportunities")
    .select("*", { count: "exact" })
    .eq("status", "active")
    .order("posted_date", { ascending: false })
    .range(offset, offset + limit - 1);

  if (params.q) {
    query = query.textSearch("search_vector", params.q);
  }

  if (params.type) {
    query = query.eq("opportunity_type", params.type);
  }

  if (params.country) {
    query = query.eq("country", params.country);
  }

  const { data, count } = await query;
  const opportunities = data as Opportunity[] | null;

  const totalPages = Math.ceil((count || 0) / limit);

  // Build pagination URL with all params
  const buildUrl = (newPage: number) => {
    const urlParams = new URLSearchParams();
    urlParams.set("page", String(newPage));
    if (params.q) urlParams.set("q", params.q);
    if (params.type) urlParams.set("type", params.type);
    if (params.country) urlParams.set("country", params.country);
    return `/opportunities?${urlParams.toString()}`;
  };

  return (
    <div className="container-wide py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Browse Opportunities</h1>
        <p className="text-muted-foreground mt-1">
          Discover government contracts, grants, and subcontracting opportunities
        </p>
      </div>

      <form className="flex flex-wrap gap-4 mb-6" action="/opportunities">
        <Input
          name="q"
          placeholder="Search opportunities..."
          defaultValue={params.q}
          className="flex-1 min-w-[200px] max-w-md"
        />
        <select
          name="country"
          defaultValue={params.country || ""}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
        >
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.code ? `${getCountryFlag(c.code)} ` : ""}{c.label}
            </option>
          ))}
        </select>
        <select
          name="type"
          defaultValue={params.type || ""}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="">All types</option>
          <option value="contract">Contracts</option>
          <option value="grant">Grants</option>
          <option value="subcontract">Subcontracts</option>
        </select>
        <Button type="submit">Search</Button>
      </form>

      {opportunities && opportunities.length > 0 ? (
        <div className="space-y-4">
          {opportunities.map((opp) => (
            <Card key={opp.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{getCountryFlag(opp.country)}</span>
                      <CardTitle className="text-lg">{opp.title}</CardTitle>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      {opp.buyer_name} • {opp.source.replace("_", ".").toUpperCase()}
                    </p>
                  </div>
                  <span className="text-xs bg-secondary text-secondary-foreground px-2 py-1 rounded">
                    {opp.opportunity_type}
                  </span>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {opp.description || "No description available"}
                </p>
                <div className="flex flex-wrap gap-4 mt-4 text-sm">
                  {opp.estimated_value_max && (
                    <span>Value: {formatCurrency(opp.estimated_value_max)}</span>
                  )}
                  {opp.due_date && <span>Due: {formatDate(opp.due_date)}</span>}
                  {opp.place_of_performance_state && (
                    <span>Location: {opp.place_of_performance_state}</span>
                  )}
                </div>
              </CardContent>
              <CardFooter className="gap-2">
                <Link href="/signup">
                  <Button size="sm">Sign up to save</Button>
                </Link>
                <a
                  href={opp.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button variant="outline" size="sm">
                    View original
                  </Button>
                </a>
              </CardFooter>
            </Card>
          ))}

          {totalPages > 1 && (
            <div className="flex justify-center gap-2 pt-4">
              {page > 1 && (
                <Link href={buildUrl(page - 1)}>
                  <Button variant="outline">Previous</Button>
                </Link>
              )}
              <span className="flex items-center px-4">
                Page {page} of {totalPages}
              </span>
              {page < totalPages && (
                <Link href={buildUrl(page + 1)}>
                  <Button variant="outline">Next</Button>
                </Link>
              )}
            </div>
          )}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">
              No opportunities found. Check back soon for new listings.
            </p>
            <Link href="/signup" className="mt-4 inline-block">
              <Button>Sign up for alerts</Button>
            </Link>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
