"use client";

import { useState } from "react";
import Link from "next/link";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type RowData,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowUpDownIcon, ChevronLeftIcon, ChevronRightIcon, SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type { ColumnDef };

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- signature must match the library's
  interface ColumnMeta<TData extends RowData, TValue> {
    /** On small screens each row becomes a card; this column is its heading. */
    cardTitle?: boolean;
    /** Names and other free text: long ones go on two lines, so the table is not wider than the page. Headings do this too. */
    wrap?: boolean;
  }
}

/**
 * Searchable, sortable, paginated table (TanStack Table v8). Where the list has less
 * than 56rem of room (phones, tablets) each row is shown as a card (same markup,
 * restyled) or, with `listItem`, as a short row, so nobody has to scroll sideways.
 * Column definitions must be created in a client component.
 */
export function DataTable<T>({
  columns,
  data,
  searchPlaceholder = "Search…",
  emptyMessage = "Nothing here yet.",
  pageSize = 25,
  toolbar,
  rowClassName,
  listItem,
}: {
  columns: ColumnDef<T, unknown>[];
  data: T[];
  searchPlaceholder?: string | false;
  emptyMessage?: string;
  pageSize?: number;
  toolbar?: React.ReactNode;
  rowClassName?: (row: T) => string | undefined;
  /** On small screens, show one short row per item instead of a card. Tapping it opens the page with the full details. */
  listItem?: (row: T) => { href: string; content: React.ReactNode };
}) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState("");

  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table v8 is not React-Compiler aware
  const table = useReactTable({
    data,
    columns,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize } },
  });

  const rows = table.getRowModel().rows;
  const total = table.getFilteredRowModel().rows.length;

  return (
    <div className="@container/list grid min-w-0 gap-3">
      {searchPlaceholder !== false || toolbar ? (
        <div className="flex flex-wrap items-center gap-2 @max-4xl/list:contents">
          {searchPlaceholder !== false ? (
            <div className="relative w-full sm:w-80">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={globalFilter}
                onChange={(e) => setGlobalFilter(e.target.value)}
                placeholder={searchPlaceholder}
                className="pl-10"
                aria-label="Search table"
              />
            </div>
          ) : null}
          {toolbar ? <div className="flex flex-wrap items-center gap-2 @max-4xl/list:order-last @4xl/list:ml-auto">{toolbar}</div> : null}
        </div>
      ) : null}

      {listItem && rows.length ? (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card @4xl/list:hidden">
          {rows.map((row) => {
            const item = listItem(row.original);
            return (
              <li key={row.id} className={rowClassName?.(row.original)}>
                <Link href={item.href} className="flex min-h-17 items-center gap-2.5 px-3 py-2.5 outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset active:bg-muted sm:px-4">
                  {item.content}
                  <ChevronRightIcon className="-mr-1 size-5 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}

      <div className={cn("@4xl/list:overflow-x-auto @4xl/list:rounded-xl @4xl/list:border @4xl/list:bg-card", listItem && rows.length && "@max-4xl/list:hidden")}>
        <Table className="@max-4xl/list:block">
          <TableHeader className="@max-4xl/list:hidden">
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id}>
                {hg.headers.map((header) => (
                  <TableHead key={header.id} className="px-3 text-muted-foreground">
                    {header.isPlaceholder ? null : header.column.getCanSort() ? (
                      <button
                        type="button"
                        className="inline-flex min-h-10 items-center gap-1 hover:text-foreground"
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        <ArrowUpDownIcon className="size-3 opacity-50" />
                      </button>
                    ) : (
                      flexRender(header.column.columnDef.header, header.getContext())
                    )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody className="@max-4xl/list:grid @max-4xl/list:gap-3 @max-2xl/list:grid-cols-1 @2xl/list:@max-4xl/list:grid-cols-2">
            {rows.length ? (
              rows.map((row) => (
                <TableRow key={row.id} className={cn("@max-4xl/list:flex @max-4xl/list:flex-col @max-4xl/list:rounded-xl @max-4xl/list:border! @max-4xl/list:bg-card @max-4xl/list:p-4", rowClassName?.(row.original))}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      data-label={typeof cell.column.columnDef.header === "string" ? cell.column.columnDef.header : ""}
                      className={cn(
                        // Links get a finger-sized area on phones without moving anything.
                        "px-3 py-3 @max-4xl/list:wrap-anywhere @max-4xl/list:px-0 @max-4xl/list:whitespace-normal @max-4xl/list:empty:hidden",
                        (cell.column.columnDef.meta?.wrap || cell.column.columnDef.meta?.cardTitle) && "@4xl/list:min-w-32 @4xl/list:whitespace-normal",
                        cell.column.columnDef.meta?.cardTitle
                          ? "@max-4xl/list:order-first @max-4xl/list:pt-0 @max-4xl/list:text-lg"
                          : cell.column.columnDef.header
                            ? "@max-4xl/list:[&_a]:-my-2.5 @max-4xl/list:[&_a]:py-2.5 @max-4xl/list:flex @max-4xl/list:items-start @max-4xl/list:justify-between @max-4xl/list:gap-6 @max-4xl/list:py-1.5 @max-4xl/list:text-right @max-4xl/list:[&>*]:min-w-0 @max-4xl/list:before:shrink-0 @max-4xl/list:before:text-left @max-4xl/list:before:text-muted-foreground @max-4xl/list:before:content-[attr(data-label)]"
                            : "@max-4xl/list:pt-3 @max-4xl/list:pb-0",
                      )}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow className="@max-4xl/list:col-span-full @max-4xl/list:rounded-xl @max-4xl/list:border! @max-4xl/list:bg-card">
                <TableCell colSpan={columns.length} className="h-24 whitespace-normal text-center text-muted-foreground">
                  {emptyMessage}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {table.getPageCount() > 1 ? (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            {total} in list · page {table.getState().pagination.pageIndex + 1} of {table.getPageCount()}
          </span>
          <div className="flex gap-1">
            <Button variant="outline" size="icon" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} aria-label="Previous page">
              <ChevronLeftIcon />
            </Button>
            <Button variant="outline" size="icon" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} aria-label="Next page">
              <ChevronRightIcon />
            </Button>
          </div>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">{total} in list</p>
      )}
    </div>
  );
}
