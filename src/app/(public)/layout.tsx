import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/layout/header";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="min-h-screen flex flex-col">
      <Header user={user} />
      <main className="flex-1">{children}</main>
      <footer className="border-t">
        <div className="container-wide py-8">
          <p className="text-sm text-muted-foreground text-center">
            © 2024 BizConnect. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
