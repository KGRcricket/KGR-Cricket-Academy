import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { SetupNotice } from "@/components/setup-notice";
import { requireRole } from "@/lib/auth";
import { BRAND_NAME } from "@/lib/brand";
import { createClient } from "@/lib/supabase/server";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";
import { signOut } from "../login/actions";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  if (!supabaseUrl || !supabaseKey) return <SetupNotice />;
  const session = await requireRole("viewer");
  const supabase = await createClient();
  const [{ data: settings }, { data: pending }] = await Promise.all([
    supabase.from("academy_settings").select("academy_name").maybeSingle(),
    supabase.from("discounts").select("id").eq("status", "pending").limit(99),
  ]);
  const role = session.profile.role;
  if (role === "student") redirect("/portal"); // requireRole already does this; it also narrows the type

  return (
    <AppShell
      academyName={settings?.academy_name ?? BRAND_NAME}
      userName={session.profile.full_name || session.email || "User"}
      role={role}
      pendingCount={pending?.length ?? 0}
      signOut={signOut}
    >
      {children}
    </AppShell>
  );
}
