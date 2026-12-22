import { describe, expect, it } from "vitest";
import { formatDate, formatMoney, formatMonth, phoneForWhatsApp, shiftMonth, toMonthStart, todayISO } from "./format";

describe("format helpers", () => {
  it("formats rupees with Indian grouping", () => {
    expect(formatMoney(123456)).toBe("₹1,23,456");
    expect(formatMoney("1500.5")).toBe("₹1,500.50");
    expect(formatMoney(null)).toBe("₹0");
  });

  it("uses the academy timezone for today", () => {
    // 20:00 UTC on 31 Jan is already 1 Feb in India.
    expect(todayISO(new Date("2026-01-31T20:00:00Z"))).toBe("2026-02-01");
  });

  it("normalises and shifts months", () => {
    expect(toMonthStart("2026-03")).toBe("2026-03-01");
    expect(toMonthStart("2026-03-17")).toBe("2026-03-01");
    expect(toMonthStart("2026-13")).toBeNull();
    expect(toMonthStart("junk")).toBeNull();
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-12-01", 1)).toBe("2027-01");
  });

  it("prints months and dates", () => {
    expect(formatMonth("2026-03-01")).toBe("Mar 2026");
    expect(formatDate("2026-03-07")).toBe("07 Mar 2026");
  });

  it("builds WhatsApp numbers", () => {
    expect(phoneForWhatsApp("98765 43210")).toBe("919876543210");
    expect(phoneForWhatsApp("+91 98765-43210")).toBe("919876543210");
  });
});
