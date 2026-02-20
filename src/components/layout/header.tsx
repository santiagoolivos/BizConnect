"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";
import type { User } from "@supabase/supabase-js";

interface HeaderProps {
  user: User | null;
}

const publicNavItems = [
  { href: "/opportunities", label: "Opportunities" },
  { href: "/companies", label: "Companies" },
];

const privateNavItems = [
  { href: "/app/dashboard", label: "Dashboard" },
  { href: "/app/opportunities", label: "Opportunities" },
  { href: "/app/companies", label: "Companies" },
];

export function Header({ user }: HeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const isAppRoute = pathname.startsWith("/app");
  const navItems = isAppRoute ? privateNavItems : publicNavItems;

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container-wide flex h-16 items-center justify-between">
        <div className="flex items-center gap-8">
          <Link href={user ? "/app/dashboard" : "/"} className="flex items-center gap-2">
            <span className="text-xl font-bold text-primary">BizConnect</span>
          </Link>
          <nav className="hidden md:flex items-center gap-6">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "text-sm font-medium transition-colors hover:text-primary",
                  pathname === item.href
                    ? "text-primary"
                    : "text-muted-foreground"
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-4">
          {user ? (
            <>
              <Link href="/app/settings">
                <Button variant="ghost" size="sm">
                  Settings
                </Button>
              </Link>
              <Button variant="outline" size="sm" onClick={handleSignOut}>
                Sign out
              </Button>
            </>
          ) : (
            <>
              <Link href="/login">
                <Button variant="ghost" size="sm">
                  Sign in
                </Button>
              </Link>
              <Link href="/signup">
                <Button size="sm">Get started</Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
