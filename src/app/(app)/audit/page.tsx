import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { requireRole } from "@/lib/auth";
import type { Json } from "@/lib/database.types";
import { createClient } from "@/lib/supabase/server";
import { AuditTable, type AuditChange, type AuditEntry } from "./audit-table";

export const metadata: Metadata = { title: "Audit log" };

const LIMIT = 200;
const IST_OFFSET = "+05:30";

const TABLES: Record<string, string> = {
  students: "Student",
  fee_records: "Fee record",
  payments: "Payment",
  discounts: "Discount",
  stock_items: "Stock item",
  stock_transactions: "Stock movement",
  training_types: "Training type",
  academy_settings: "Academy settings",
  profiles: "User",
};
const ACTIONS: Record<string, string> = { INSERT: "Added", UPDATE: "Changed", DELETE: "Deleted" };
const IGNORED_FIELDS = new Set(["updated_at"]);

const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const asObject = (v: Json | null): Record<string, Json | undefined> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, Json | undefined>) : {};

function show(v: Json | undefined): string {
  if (v === null || v === undefined || v === "") return "—";
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > 200 ? `${s.slice(0, 200)}…` : s;
}
const label = (field: string) => field.replace(/_/g, " ");

function diff(action: string, oldData: Json | null, newData: Json | null): { summary: string; changes: AuditChange[] } {
  const before = asObject(oldData);
  const after = asObject(newData);
  if (action === "UPDATE") {
    const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((k) => !IGNORED_FIELDS.has(k));
    const changes = keys
      .filter((k) => JSON.stringify(before[k] ?? null) !== JSON.stringify(after[k] ?? null))
      .map((k) => ({ field: label(k), before: show(before[k]), after: show(after[k]) }));
    return { summary: changes.length ? changes.map((c) => c.field).join(", ") : "No visible change", changes };
  }
  const data = action === "DELETE" ? before : after;
  const changes = Object.keys(data)
    .filter((k) => !IGNORED_FIELDS.has(k) && data[k] !== null && data[k] !== "")
    .map((k) => ({
      field: label(k),
      before: action === "DELETE" ? show(data[k]) : "",
      after: action === "DELETE" ? "" : show(data[k]),
    }));
  return { summary: action === "DELETE" ? "Record deleted" : "New record", changes };
}

/** "2026-03-05" (academy date) → ISO instant at the start of that day in India time. */
function startOfDay(date: string, plusDays = 0) {
  const d = new Date(`${date}T00:00:00${IST_OFFSET}`);
  d.setUTCDate(d.getUTCDate() + plusDays);
  return d.toISOString();
}

export default async function AuditPage({ searchParams }: PageProps<"/audit">) {
  await requireRole("admin");
  const sp = await searchParams;
  const table = typeof sp.table === "string" && sp.table in TABLES ? sp.table : "";
  let from = isDate(sp.from) ? sp.from : "";
  let to = isDate(sp.to) ? sp.to : "";
  if (from && to && from > to) [from, to] = [to, from];

  const supabase = await createClient();
  let query = supabase.from("audit_log").select("*").order("changed_at", { ascending: false }).limit(LIMIT);
  if (table) query = query.eq("table_name", table);
  if (from) query = query.gte("changed_at", startOfDay(from));
  if (to) query = query.lt("changed_at", startOfDay(to, 1));

  const [{ data, error }, { data: profiles }] = await Promise.all([query, supabase.from("profiles").select("id, full_name, email")]);
  const names = new Map((profiles ?? []).map((p) => [p.id, p.full_name || p.email || "Unknown user"]));

  const entries: AuditEntry[] = (data ?? []).map((r) => {
    const { summary, changes } = diff(r.action, r.old_data, r.new_data);
    return {
      id: r.id,
      changed_at: r.changed_at,
      user: r.changed_by ? (names.get(r.changed_by) ?? "Unknown user") : "System",
      table_name: r.table_name,
      table_label: TABLES[r.table_name] ?? r.table_name,
      action: r.action,
      action_label: ACTIONS[r.action] ?? r.action,
      row_id: r.row_id ?? "",
      summary,
      changes,
    };
  });

  const filtered = !!(table || from || to);
  const filename = ["audit", table || null, from || null, to ? `to-${to}` : null].filter(Boolean).join("-");

  return (
    <>
      <PageHeader
        title="Audit log"
        description={`Who changed what, and when. Shows the latest ${LIMIT} changes${filtered ? " matching the filters" : ""}. Tap a change to see before and after.`}
      />

      <form method="get" action="/audit" className="mb-4 flex flex-wrap items-end gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="table">Type of record</Label>
          <NativeSelect id="table" name="table" defaultValue={table} className="w-48">
            <NativeSelectOption value="">Everything</NativeSelectOption>
            {Object.entries(TABLES).map(([key, name]) => (
              <NativeSelectOption key={key} value={key}>
                {name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="from">From</Label>
          <Input id="from" name="from" type="date" defaultValue={from} className="w-44" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="to">To</Label>
          <Input id="to" name="to" type="date" defaultValue={to} className="w-44" />
        </div>
        <Button type="submit" size="sm" className="h-8">
          Filter
        </Button>
        {filtered ? (
          <Link href="/audit" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Clear
          </Link>
        ) : null}
      </form>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>Could not load the audit log: {error.message}</AlertDescription>
        </Alert>
      ) : (
        <AuditTable entries={entries} filename={filename} />
      )}
    </>
  );
}
