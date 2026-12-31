import { describe, expect, it } from "vitest";
import { ACTION_LABEL, byDay, changeText, HISTORY_ACTIONS, stockText } from "./history";

describe("the words of the history (007)", () => {
  it("has its own words for every action", () => {
    const labels = HISTORY_ACTIONS.map((action) => ACTION_LABEL[action]);
    expect(labels.every(Boolean)).toBe(true);
    expect(new Set(labels).size).toBe(HISTORY_ACTIONS.length);
  });
  it("shows an old and a new value, or only that a detail changed", () => {
    expect(changeText({ label: "Price", from: "₱800.00", to: "₱750.00" })).toBe("Price ₱800.00 → ₱750.00");
    expect(changeText({ label: "Notes", from: null, to: null })).toBe("Notes changed");
  });
  it("shows what was taken, put back or corrected, in its own unit", () => {
    const line = { kind: "spools", id: 1, name: "PLA, Green", unit: "gram", change: -12_400, corrected: false } as const;
    expect(stockText(line)).toBe("−124 g");
    expect(stockText({ ...line, kind: "supplies", unit: "piece", change: 1_000 })).toBe("+10 pcs");
    expect(stockText({ ...line, unit: "meter", change: 550, corrected: true })).toBe("+5.5 m, count corrected");
  });
  it("puts entries under the day it was in the shop", () => {
    const at = (id: number, time: string) => ({ id, createdAt: new Date(time) });
    const days = byDay([at(3, "2027-01-05T16:30:00Z"), at(2, "2027-01-05T15:30:00Z"), at(1, "2027-01-05T01:00:00Z")], "Asia/Manila");
    expect(days.map(({ day, entries }) => [day, entries.map((e) => e.id)])).toEqual([["6 Jan 2027", [3]], ["5 Jan 2027", [2, 1]]]);
  });
});
