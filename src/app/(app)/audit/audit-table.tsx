"use client";

import Link from "next/link";
import { DataTable, type ColumnDef } from "@/components/data-table";
import { ExportButtons } from "@/components/export-buttons";
import { formatDate } from "@/lib/format";

export type AuditChange = { field: string; before: string; after: string };
export type AuditEntry = {
  id: number;
  changed_at: string;
  user: string;
  table_name: string;
  table_label: string;
  action: string;
  action_label: string;
  row_id: string;
  summary: string;
  changes: AuditChange[];
};

const ACTION_TONE: Record<string, string> = {
  INSERT: "text-emerald-700 dark:text-emerald-400",
  UPDATE: "text-sky-700 dark:text-sky-400",
  DELETE: "text-red-700 dark:text-red-400",
};

function Details({ entry }: { entry: AuditEntry }) {
  if (!entry.changes.length) return <span className="text-muted-foreground">{entry.summary}</span>;
  const showBefore = entry.action !== "INSERT";
  const showAfter = entry.action !== "DELETE";
  return (
    <details className="max-w-[28rem] whitespace-normal">
      <summary className="cursor-pointer">
        <span className="line-clamp-2 inline">{entry.summary}</span>
      </summary>
      <table className="mt-2 w-full text-xs">
        <thead className="text-left text-muted-foreground">
          <tr>
            <th className="py-1 pr-2 font-medium">Field</th>
            {showBefore ? <th className="py-1 pr-2 font-medium">Before</th> : null}
            {showAfter ? <th className="py-1 font-medium">After</th> : null}
          </tr>
        </thead>
        <tbody>
          {entry.changes.map((c) => (
            <tr key={c.field} className="border-t align-top">
              <td className="py-1 pr-2 font-medium">{c.field}</td>
              {showBefore ? <td className="py-1 pr-2 break-all text-muted-foreground">{c.before}</td> : null}
              {showAfter ? <td className="py-1 break-all">{c.after}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

const columns: ColumnDef<AuditEntry, unknown>[] = [
  { accessorKey: "changed_at", header: "When", cell: ({ getValue }) => formatDate(getValue() as string) },
  { accessorKey: "user", header: "Who" },
  { accessorKey: "table_label", header: "What" },
  {
    accessorKey: "action_label",
    header: "Action",
    cell: ({ row }) => <span className={ACTION_TONE[row.original.action]}>{row.original.action_label}</span>,
  },
  {
    accessorKey: "row_id",
    header: "Record",
    cell: ({ row }) => {
      const id = row.original.row_id;
      const short = id.length > 12 ? `${id.slice(0, 8)}…` : id || "—";
      return row.original.table_name === "students" && id ? (
        <Link href={`/students/${id}`} className="font-mono text-xs hover:underline" title={id}>
          {short}
        </Link>
      ) : (
        <span className="font-mono text-xs" title={id}>
          {short}
        </span>
      );
    },
  },
  { accessorKey: "summary", header: "Changes", cell: ({ row }) => <Details entry={row.original} /> },
];

export function AuditTable({ entries, filename }: { entries: AuditEntry[]; filename: string }) {
  const exportRows = entries.map((e) => ({
    changed_at: formatDate(e.changed_at),
    user: e.user,
    table: e.table_label,
    action: e.action_label,
    row_id: e.row_id,
    summary: e.summary,
    details: e.changes.map((c) => `${c.field}: ${c.before || "—"} → ${c.after || "—"}`).join("; "),
  }));
  return (
    <DataTable
      columns={columns}
      data={entries}
      searchPlaceholder="Search user, record, field…"
      emptyMessage="No changes found."
      pageSize={50}
      toolbar={
        <ExportButtons
          rows={exportRows}
          filename={filename}
          sheetName="Audit log"
          columns={[
            { key: "changed_at", label: "When" },
            { key: "user", label: "Who" },
            { key: "table", label: "What" },
            { key: "action", label: "Action" },
            { key: "row_id", label: "Record ID" },
            { key: "summary", label: "Changed fields" },
            { key: "details", label: "Before → after" },
          ]}
        />
      }
    />
  );
}
