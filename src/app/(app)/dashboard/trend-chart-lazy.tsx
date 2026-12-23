"use client";

import dynamic from "next/dynamic";

/** The chart code is large, so the page shows first and the chart fills its space a moment later. */
export const TrendChart = dynamic(() => import("./trend-chart").then((m) => m.TrendChart), {
  ssr: false,
  loading: () => <div className="h-64 w-full" />,
});
