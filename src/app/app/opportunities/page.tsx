import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, CardTitle, CardContent, CardFooter, Button, Input } from "@/components/ui";
import Link from "next/link";
import { formatDate, formatCurrency } from "@/lib/utils";
import type { Tables } from "@/types/database";

interface SearchParams {
  q?: string;
  type?: string;
  status?: string;
  page?: string;
}

type Opportunity = Tables<"opportunities">;

export default async function OpportunitiesPage({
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
    .eq("status", params.status || "active")
    .order("posted_date", { ascending: false })
    .range(offset, offset + limit - 1);

  if (params.q) {
    query = query.textSearch("search_vector", params.q);
  }

  if (params.type) {
    query = query.eq("opportunity_type", params.type);
  }

  const { data, count } = await query;
  const opportunities = data as Opportunity[] | null;

  const totalPages = Math.ceil((count || 0) / limit);

  return (
    <div className="container-wide py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold">Opportunities</h1>
          <p className="text-muted-foreground mt-1">
            Browse and discover contracting opportunities
          </p>
        </div>
      </div>

      <div className="flex gap-4 mb-6">
        <form className="flex-1 flex gap-2" action="/app/opportunities">
          <Input
            name="q"
            placeholder="Search opportunities..."
            defaultValue={params.q}
            className="max-w-md"
          />
          <Button type="submit">Search</Button>
        </form>
        <select
          name="type"
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          defaultValue={params.type || ""}
        >
          <option value="">All types</option>
          <option value="contract">Contracts</option>
          <option value="grant">Grants</option>
          <option value="subcontract">Subcontracts</option>
        </select>
      </div>

      {opportunities && opportunities.length > 0 ? (
        <div className="space-y-4">
          {opportunities.map((opp) => (
            <Card key={opp.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-lg">{opp.title}</CardTitle>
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
                <div className="flex gap-4 mt-4 text-sm">
                  {opp.estimated_value_max && (
                    <span>
                      Value: {formatCurrency(opp.estimated_value_max)}
                    </span>
                  )}
                  {opp.due_date && (
                    <span>Due: {formatDate(opp.due_date)}</span>
                  )}
                  {opp.place_of_performance_state && (
                    <span>Location: {opp.place_of_performance_state}</span>
                  )}
                </div>
              </CardContent>
              <CardFooter className="gap-2">
                <Link href={`/app/opportunities/${opp.id}`}>
                  <Button variant="outline" size="sm">
                    View details
                  </Button>
                </Link>
                <a
                  href={opp.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button variant="ghost" size="sm">
                    Source
                  </Button>
                </a>
              </CardFooter>
            </Card>
          ))}

          {totalPages > 1 && (
            <div className="flex justify-center gap-2 pt-4">
              {page > 1 && (
                <Link
                  href={`/app/opportunities?page=${page - 1}${params.q ? `&q=${params.q}` : ""}${params.type ? `&type=${params.type}` : ""}`}
                >
                  <Button variant="outline">Previous</Button>
                </Link>
              )}
              <span className="flex items-center px-4">
                Page {page} of {totalPages}
              </span>
              {page < totalPages && (
                <Link
                  href={`/app/opportunities?page=${page + 1}${params.q ? `&q=${params.q}` : ""}${params.type ? `&type=${params.type}` : ""}`}
                >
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
              No opportunities found. Try adjusting your search criteria.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
