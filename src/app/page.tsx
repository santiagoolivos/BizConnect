import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui";

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="min-h-screen flex flex-col">
      <Header user={user} />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="container-wide py-20 md:py-32">
          <div className="max-w-3xl">
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight">
              Connect with{" "}
              <span className="text-primary">contracting opportunities</span>
            </h1>
            <p className="mt-6 text-xl text-muted-foreground">
              BizConnect is the B2B platform that connects companies with
              government contracts, grants, and subcontracting opportunities.
              Discover, track, and win more business.
            </p>
            <div className="mt-8 flex gap-4">
              <Link href="/signup">
                <Button size="lg">Get started free</Button>
              </Link>
              <Link href="/opportunities">
                <Button variant="outline" size="lg">
                  Browse opportunities
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section className="border-t bg-muted/30">
          <div className="container-wide py-20">
            <h2 className="text-3xl font-bold text-center mb-12">
              Everything you need to grow your business
            </h2>
            <div className="grid md:grid-cols-3 gap-8">
              <div className="text-center p-6">
                <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mx-auto mb-4">
                  <svg
                    className="w-6 h-6 text-primary"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                </div>
                <h3 className="text-xl font-semibold mb-2">
                  Discover Opportunities
                </h3>
                <p className="text-muted-foreground">
                  Access opportunities from SAM.gov, Grants.gov, USAspending,
                  and SBA SubNet all in one place.
                </p>
              </div>

              <div className="text-center p-6">
                <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mx-auto mb-4">
                  <svg
                    className="w-6 h-6 text-primary"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                    />
                  </svg>
                </div>
                <h3 className="text-xl font-semibold mb-2">
                  Build Your Profile
                </h3>
                <p className="text-muted-foreground">
                  Create a company profile that showcases your capabilities,
                  certifications, and past performance.
                </p>
              </div>

              <div className="text-center p-6">
                <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mx-auto mb-4">
                  <svg
                    className="w-6 h-6 text-primary"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                    />
                  </svg>
                </div>
                <h3 className="text-xl font-semibold mb-2">
                  Connect & Collaborate
                </h3>
                <p className="text-muted-foreground">
                  Find teaming partners, subcontractors, and prime contractors
                  to pursue larger opportunities together.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Data Sources Section */}
        <section className="container-wide py-20">
          <h2 className="text-3xl font-bold text-center mb-4">
            Powered by trusted data sources
          </h2>
          <p className="text-muted-foreground text-center mb-12 max-w-2xl mx-auto">
            We aggregate opportunities from the most reliable federal and
            commercial sources, updated every 2 hours.
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 items-center justify-items-center opacity-70">
            <div className="text-center">
              <p className="font-semibold">SAM.gov</p>
              <p className="text-sm text-muted-foreground">Federal Contracts</p>
            </div>
            <div className="text-center">
              <p className="font-semibold">Grants.gov</p>
              <p className="text-sm text-muted-foreground">Federal Grants</p>
            </div>
            <div className="text-center">
              <p className="font-semibold">USAspending</p>
              <p className="text-sm text-muted-foreground">Award Data</p>
            </div>
            <div className="text-center">
              <p className="font-semibold">SBA SubNet</p>
              <p className="text-sm text-muted-foreground">Subcontracts</p>
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="border-t bg-primary text-primary-foreground">
          <div className="container-wide py-16 text-center">
            <h2 className="text-3xl font-bold mb-4">
              Ready to find your next opportunity?
            </h2>
            <p className="text-primary-foreground/80 mb-8 max-w-xl mx-auto">
              Join thousands of companies using BizConnect to discover and win
              government contracts.
            </p>
            <Link href="/signup">
              <Button size="lg" variant="secondary">
                Create free account
              </Button>
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t">
        <div className="container-wide py-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-sm text-muted-foreground">
              © 2024 BizConnect. All rights reserved.
            </p>
            <div className="flex gap-6">
              <Link
                href="/opportunities"
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                Opportunities
              </Link>
              <Link
                href="/companies"
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                Companies
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
