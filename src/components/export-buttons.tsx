"use client";

import { DownloadIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export type ExportColumn<T> = { key: keyof T & string; label: string };
type Cell = string | number | boolean | null | undefined;

function toRecords<T>(rows: T[], columns: ExportColumn<T>[]) {
  return rows.map((row) => {
    const out: Record<string, Cell> = {};
    for (const c of columns) out[c.label] = row[c.key] as Cell;
    return out;
  });
}

/** Client-side CSV (Papa Parse) and Excel (SheetJS CE) export — no server cost. */
export function ExportButtons<T>({
  rows,
  columns,
  filename,
  sheetName = "Report",
}: {
  rows: T[];
  columns: ExportColumn<T>[];
  filename: string;
  sheetName?: string;
}) {
  async function exportCsv() {
    const Papa = (await import("papaparse")).default;
    const csv = Papa.unparse(toRecords(rows, columns), { columns: columns.map((c) => c.label) });
    // BOM so Excel opens UTF-8 (₹, Indian names) correctly.
    download(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }), `${filename}.csv`);
  }

  async function exportXlsx() {
    try {
      const XLSX = await import("xlsx");
      const ws = XLSX.utils.json_to_sheet(toRecords(rows, columns), { header: columns.map((c) => c.label) });
      ws["!cols"] = columns.map((c) => ({ wch: Math.max(c.label.length + 2, 12) }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
      XLSX.writeFile(wb, `${filename}.xlsx`);
    } catch {
      toast.error("Could not create the Excel file.");
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" size="sm" onClick={exportCsv} disabled={!rows.length}>
        <DownloadIcon /> Download CSV
      </Button>
      <Button variant="outline" size="sm" onClick={exportXlsx} disabled={!rows.length}>
        <DownloadIcon /> Download Excel
      </Button>
    </div>
  );
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
