import { describe, expect, it } from "vitest";
import { attendancePercent, currentSession, dayOfMonth, daysInMonth, inSession, isDay, joinSessions, shiftDay, weekday } from "./attendance";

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

describe("sessions", () => {
  it("puts students in their session, and those without one in both", () => {
    expect((["morning", "evening", "both", null] as const).map((s) => inSession(s, "morning"))).toEqual([true, false, true, true]);
    expect((["morning", "evening", "both", null] as const).map((s) => inSession(s, "evening"))).toEqual([false, true, true, true]);
  });

  it("opens the morning until 2 pm in India, then the evening", () => {
    expect(currentSession(new Date("2026-12-23T08:29:00Z"))).toBe("morning"); // 1:59 pm
    expect(currentSession(new Date("2026-12-23T08:30:00Z"))).toBe("evening"); // 2:00 pm
    expect(currentSession(new Date("2026-12-22T19:00:00Z"))).toBe("morning"); // half past midnight
  });

  it("adds morning and evening together, month by month", () => {
    const row = { student_id: "a", month: "2026-12-01" };
    expect(
      joinSessions([
        { ...row, session: "evening", present: 1, absent: 0, marks: { "3": "present" } },
        { ...row, session: "morning", present: 1, absent: 1, marks: { "3": "absent", "4": "present" } },
        { ...row, month: "2026-11-01", session: "morning", present: 1, absent: 0, marks: { "9": "present" } },
      ]),
    ).toEqual([
      { month: "2026-12-01", present: 2, absent: 1, marks: { "3": { evening: "present", morning: "absent" }, "4": { morning: "present" } } },
      { month: "2026-11-01", present: 1, absent: 0, marks: { "9": { morning: "present" } } },
    ]);
  });
});
