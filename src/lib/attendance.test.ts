import { describe, expect, it } from "vitest";
import { attendancePercent, dayOfMonth, daysInMonth, isDay, shiftDay, weekday } from "./attendance";

describe("attendance helpers", () => {
  it("works out the percentage from marked days only", () => {
    expect(attendancePercent(0, 0)).toBeNull();
    expect(attendancePercent(2, 1)).toBe(67);
    expect(attendancePercent(5, 0)).toBe(100);
  });

  it("knows month lengths and weekdays", () => {
    expect(daysInMonth("2026-02")).toBe(28);
    expect(daysInMonth("2028-02")).toBe(29);
    expect(daysInMonth("2026-12")).toBe(31);
    expect(dayOfMonth("2026-12", 3)).toBe("2026-12-03");
    expect(weekday("2026-12-21")).toBe(0); // Monday
    expect(weekday("2026-12-27")).toBe(6); // Sunday
  });

  it("moves across months and rejects dates that don't exist", () => {
    expect(shiftDay("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDay("2026-03-01", -1)).toBe("2026-02-28");
    expect(isDay("2026-02-30")).toBe(false);
    expect(isDay("2026-02-28")).toBe(true);
    expect(isDay("yesterday")).toBe(false);
  });
});
