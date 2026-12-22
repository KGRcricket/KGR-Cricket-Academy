import { AppShell } from "@/components/app-shell";
import { SetupNotice } from "@/components/setup-notice";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";
import { signOut } from "../login/actions";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  if (!supabaseUrl || !supabaseKey) return <SetupNotice />;
  const session = await requireRole("viewer");
  const supabase = await createClient();
  const { data: settings } = await supabase.from("academy_settings").select("academy_name").maybeSingle();

  return (
    <AppShell
      academyName={settings?.academy_name ?? "Cricket Academy"}
      userName={session.profile.full_name || session.email || "User"}
      role={session.profile.role}
      signOut={signOut}
    >
      {children}
    </AppShell>
  );
}
