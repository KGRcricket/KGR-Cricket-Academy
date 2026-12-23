"use client";

import { Bar, BarChart, CartesianGrid, Legend, Tooltip, XAxis, YAxis } from "recharts";
import { formatMoney, formatMonth } from "@/lib/format";

export type TrendPoint = { month: string; expected: number; collected: number };

const SERIES = [
  { key: "expected", label: "Expected", color: "var(--series-expected)" },
  { key: "collected", label: "Received", color: "var(--series-collected)" },
] as const;

/** Compact ₹ for the axis: ₹1.2L, ₹45K. */
function shortMoney(value: number) {
  if (value >= 100000) return `₹${(value / 100000).toFixed(value % 100000 === 0 ? 0 : 1)}L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}K`;
  return `₹${value}`;
}

/**
 * Six-month expected vs collected bar chart.
 * Series colours are set here (validated blue/orange pair, separate light & dark steps)
 * because the theme's --chart-* variables are greyscale.
 */
export function TrendChart({ data }: { data: TrendPoint[] }) {
  const rows = data.map((d) => ({ ...d, label: formatMonth(d.month) }));
  const summary = rows
    .map((r) => `${r.label}: expected ${formatMoney(r.expected)}, received ${formatMoney(r.collected)}`)
    .join("; ");

  return (
    <figure
      className="grid gap-2 [--series-collected:#eb6834] [--series-expected:#2a78d6] dark:[--series-collected:#d95926] dark:[--series-expected:#3987e5]"
      aria-label={`Fees expected and received, last 6 months. ${summary}`}
    >
      <div className="h-64 w-full">
        <BarChart data={rows} responsive style={{ width: "100%", height: "100%" }} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 13 }} />
          <YAxis
            width={52}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 13 }}
            tickFormatter={(v: number) => shortMoney(v)}
          />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.5 }}
            formatter={(value, name) => [formatMoney(Number(value)), name]}
            contentStyle={{
              background: "var(--popover)",
              color: "var(--popover-foreground)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              fontSize: 13,
            }}
            labelStyle={{ color: "var(--popover-foreground)", fontWeight: 600 }}
            itemStyle={{ color: "var(--popover-foreground)" }}
          />
          <Legend
            verticalAlign="top"
            align="right"
            iconType="square"
            iconSize={10}
            formatter={(name) => <span className="text-foreground">{name}</span>}
            wrapperStyle={{ fontSize: 13, color: "var(--muted-foreground)", paddingBottom: 8 }}
          />
          {SERIES.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={28} />
          ))}
        </BarChart>
      </div>
      <figcaption className="sr-only">{summary}</figcaption>
    </figure>
  );
}
