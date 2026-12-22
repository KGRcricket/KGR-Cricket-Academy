import type { Metadata } from "next";
import { SetupNotice } from "@/components/setup-notice";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";
import { signOut } from "../login/actions";
import { getPortalData } from "./data";
import { PortalShell } from "./portal-shell";

export const metadata: Metadata = { title: { default: "Student portal", template: "%s · Student portal" } };

/** Student / parent side: its own menu, look and pages. */
export default async function PortalLayout({ children }: LayoutProps<"/portal">) {
  if (!supabaseUrl || !supabaseKey) return <SetupNotice />;
  const { session, student, fees, academyName } = await getPortalData();

  return (
    <PortalShell
      academyName={academyName}
      studentName={student?.full_name ?? session.profile.full_name ?? "Student"}
      studentCode={student?.student_code ?? ""}
      dueCount={fees.filter((f) => f.outstanding > 0).length}
      signOut={signOut}
    >
      {children}
    </PortalShell>
  );
}
