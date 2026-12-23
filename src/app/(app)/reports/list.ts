/** Every report, in menu order. */
export const REPORTS = [
  { key: "monthly-fees", label: "Monthly fees", description: "Every student's fee for one month, with totals." },
  { key: "outstanding", label: "Who owes fees", description: "Students who still owe money, and which months are unpaid." },
  { key: "collections", label: "Money received", description: "Payments received between two dates, by type and by day." },
  { key: "discounts", label: "Discounts", description: "Approved discounts. Choose months to see only those." },
  { key: "stock-balance", label: "Stock now", description: "How much of each item is in stock, and what it is worth." },
  { key: "stock-movements", label: "Stock history", description: "Stock received, given, sold and corrected between two dates." },
] as const;
