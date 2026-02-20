import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui";
import Link from "next/link";
import type { Tables } from "@/types/database";

type Profile = Tables<"profiles">;

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const userId = user?.id ?? "";

  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();

  const profile = data as Profile | null;

  const { count: savedCount } = await supabase
    .from("saved_opportunities")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId);

  const { count: companiesCount } = await supabase
    .from("user_companies")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId);

  return (
    <div className="container-wide py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">
          Welcome back, {profile?.full_name || "User"}
        </h1>
        <p className="text-muted-foreground mt-1">
          Here&apos;s an overview of your activity
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Saved Opportunities</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-bold">{savedCount || 0}</p>
            <Link
              href="/app/opportunities/saved"
              className="text-sm text-primary hover:underline mt-2 inline-block"
            >
              View all saved
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Your Companies</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-bold">{companiesCount || 0}</p>
            <Link
              href="/app/companies"
              className="text-sm text-primary hover:underline mt-2 inline-block"
            >
              Manage companies
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Link
              href="/app/opportunities"
              className="block text-sm text-primary hover:underline"
            >
              Browse opportunities
            </Link>
            <Link
              href="/app/companies/new"
              className="block text-sm text-primary hover:underline"
            >
              Add a company
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
