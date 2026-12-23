import { describe, expect, it } from "vitest";
import { cycleRange } from "./cycle-range";

const cur = { starts_on: "2019-02-16", ends_on: "2020-01-04" };

describe("Zeitraum des Zyklus", () => {
  it("bleibt gleich, wenn ein Datum in der Mitte dazukommt", () => {
    expect(cycleRange(cur, ["2019-02-16", null, "2020-01-04"], ["2019-02-16", "2019-03-15", "2020-01-04"])).toEqual(cur);
  });
  it("folgt dem ersten und letzten Spieltag", () => {
    expect(cycleRange(cur, ["2019-02-16", "2020-01-04"], ["2019-02-10", "2020-01-04"]).starts_on).toBe("2019-02-10");
    expect(cycleRange(cur, ["2019-02-16", "2020-01-04"], ["2019-02-16", "2019-12-28"]).ends_on).toBe("2019-12-28");
    expect(cycleRange(cur, ["2019-02-16", "2020-01-04"], ["2019-02-16", "2020-01-11"]).ends_on).toBe("2020-01-11");
  });
  it("behält ein späteres Ende durch das Finale", () => {
    const withFinal = { ...cur, ends_on: "2020-02-01" };
    expect(cycleRange(withFinal, ["2019-02-16", "2020-01-04"], ["2019-02-16", "2019-12-28"]).ends_on).toBe("2020-02-01");
  });
});
