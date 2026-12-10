import { describe, expect, it } from "vitest";
import { dayBefore, trend } from "./ranking";

describe("Rangliste", () => {
  it("Trend gegenüber dem vorherigen Stand", () => {
    expect(trend(3, 5)).toEqual({ dir: "up", diff: 2 });
    expect(trend(5, 3)).toEqual({ dir: "down", diff: 2 });
    expect(trend(4, 4)).toEqual({ dir: "same", diff: 0 });
    expect(trend(4, undefined)).toEqual({ dir: "new", diff: 0 });
  });
  it("Vortag über Monats- und Jahresgrenzen", () => {
    expect(dayBefore("2026-11-21")).toBe("2026-11-20");
    expect(dayBefore("2026-03-01")).toBe("2026-02-28");
    expect(dayBefore("2027-01-01")).toBe("2026-12-31");
  });
});
