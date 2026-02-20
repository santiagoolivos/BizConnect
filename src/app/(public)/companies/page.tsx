import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, CardTitle, CardContent, Button, Input } from "@/components/ui";
import Link from "next/link";
import type { Tables } from "@/types/database";

interface SearchParams {
  q?: string;
  industry?: string;
  page?: string;
}

type Company = Tables<"companies">;

export default async function PublicCompaniesPage({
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
    .from("companies")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (params.q) {
    query = query.ilike("name", `%${params.q}%`);
  }

  if (params.industry) {
    query = query.contains("industries", [params.industry]);
  }

  const { data, count } = await query;
  const companies = data as Company[] | null;

  const totalPages = Math.ceil((count || 0) / limit);

  return (
    <div className="container-wide py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Company Directory</h1>
        <p className="text-muted-foreground mt-1">
          Find contractors, teaming partners, and potential clients
        </p>
      </div>

      <div className="flex gap-4 mb-6">
        <form className="flex-1 flex gap-2" action="/companies">
          <Input
            name="q"
            placeholder="Search companies..."
            defaultValue={params.q}
            className="max-w-md"
          />
          <Button type="submit">Search</Button>
        </form>
      </div>

      {companies && companies.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {companies.map((company) => (
            <Card key={company.id}>
              <CardHeader>
                <CardTitle className="text-lg">{company.name}</CardTitle>
                {company.hq_city && company.hq_state && (
                  <p className="text-sm text-muted-foreground">
                    {company.hq_city}, {company.hq_state}
                  </p>
                )}
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {company.description || "No description available"}
                </p>
                {company.industries && company.industries.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-3">
                    {company.industries.slice(0, 3).map((ind: string) => (
                      <span
                        key={ind}
                        className="text-xs bg-secondary text-secondary-foreground px-2 py-0.5 rounded"
                      >
                        {ind}
                      </span>
                    ))}
                  </div>
                )}
                <div className="mt-4">
                  <Link href={`/companies/${company.slug}`}>
                    <Button variant="outline" size="sm" className="w-full">
                      View profile
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">
              No companies found. Be the first to create a profile!
            </p>
            <Link href="/signup" className="mt-4 inline-block">
              <Button>Create your company profile</Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {totalPages > 1 && (
        <div className="flex justify-center gap-2 pt-8">
          {page > 1 && (
            <Link
              href={`/companies?page=${page - 1}${params.q ? `&q=${params.q}` : ""}`}
            >
              <Button variant="outline">Previous</Button>
            </Link>
          )}
          <span className="flex items-center px-4">
            Page {page} of {totalPages}
          </span>
          {page < totalPages && (
            <Link
              href={`/companies?page=${page + 1}${params.q ? `&q=${params.q}` : ""}`}
            >
              <Button variant="outline">Next</Button>
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
