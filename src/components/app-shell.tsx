import { AdminShell } from "@/components/shell/admin-shell";
import { DeskShell } from "@/components/shell/desk-shell";
import type { ShellProps } from "@/components/shell/parts";

/** Each role gets its own frame. Students have a separate one in app/portal. */
export function AppShell(props: ShellProps) {
  return props.role === "admin" ? <AdminShell {...props} /> : <DeskShell {...props} />;
}
