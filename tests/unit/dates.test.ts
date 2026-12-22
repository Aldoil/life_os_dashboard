import { describe, expect, it } from "vitest";
import {
  weekStart,
  weekEnd,
  isInLocalWeek,
  isValidIsoDate,
} from "@/lib/dates";

describe("dates (Europe/Warsaw, Monday week start)", () => {
  it("resolves the Monday start of the week for a mid-week date", () => {
    // Wednesday 2026-12-23 -> week starts Monday 2026-12-21
    const start = weekStart("2026-12-23T10:00:00");
    expect(start.getFullYear()).toBe(2026);
    expect(start.getMonth()).toBe(11); // 0-indexed December
    expect(start.getDate()).toBe(21);
    expect(start.getHours()).toBe(0);
  });

  it("resolves the Sunday end of the week", () => {
    const end = weekEnd("2026-12-23T10:00:00");
    expect(end.getDate()).toBe(27);
    expect(end.getHours()).toBe(23);
  });

  it("treats Monday itself as inside its own week, and the following Monday as outside", () => {
    expect(isInLocalWeek("2026-12-21T00:00:00", "2026-12-23T10:00:00")).toBe(true);
    expect(isInLocalWeek("2026-12-28T00:00:00", "2026-12-23T10:00:00")).toBe(false);
  });

  it("handles the Europe/Warsaw spring-forward DST transition without shifting the calendar day", () => {
    // 2026-03-29 is the EU spring-forward date; 02:00->03:00 CET->CEST.
    expect(
      isInLocalWeek("2026-03-29T12:00:00", "2026-03-25T12:00:00"),
    ).toBe(true);
  });

  describe("isValidIsoDate", () => {
    it("accepts a real calendar date", () => {
      expect(isValidIsoDate("2026-12-21")).toBe(true);
    });

    it("rejects an impossible calendar date", () => {
      expect(isValidIsoDate("2024-02-30")).toBe(false);
    });

    it("rejects non-ISO formats", () => {
      expect(isValidIsoDate("21/12/2026")).toBe(false);
      expect(isValidIsoDate("2026-12-21T00:00:00Z")).toBe(false);
    });
  });
});
