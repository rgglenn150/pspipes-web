import { describe, expect, it } from "vitest";
import { perPiece, printed, spoolFor, titleFrom, totalOf, type SlicedPlate } from "./sliced-file";

const plate = (seconds: number, weights: number[], more: Partial<SlicedPlate> = {}): SlicedPlate => ({
  plate: 1, seconds, objects: 1, filaments: weights.map((weight, i) => ({ material: "PLA", color: ["#00AE42", "#FF6A13"][i]!, weight })), ...more,
});

describe("rounding", () => {
  // The example table in Weeboo-3D-App's spec 006. The chat tool is tested with the same numbers.
  it.each([
    [[1_240_000], 27_000, 10, [1_240], 45, [12_400], 450],
    [[100_000], 3_600, 3, [334], 20, [1_000], 60],
    [[3_100], 538, 1, [31], 9, [31], 9],
    [[184_000, 5_800], 5_352, 1, [1_840, 58], 90, [1_840, 58], 89],
  ])("%j and %i s, %i pieces", (weights, seconds, pieces, quoteGrams, quoteMinutes, printGrams, printMinutes) => {
    expect(weights.map((w) => perPiece.grams(w, pieces))).toEqual(quoteGrams);
    expect(perPiece.minutes(seconds, pieces)).toBe(quoteMinutes);
    expect(weights.map(printed.grams)).toEqual(printGrams);
    expect(printed.minutes(seconds)).toBe(printMinutes);
  });
  it("never logs nothing", () => {
    expect([printed.grams(20), printed.minutes(10)]).toEqual([1, 1]);
  });
});

describe("totalOf", () => {
  it("adds the chosen plates, and joins the same material and color", () => {
    const plates = [plate(100, [10_000], { plate: 1, objects: 3 }), plate(50, [5_000, 7_000], { plate: 2, objects: 2 }), plate(900, [90_000], { plate: 3 })];
    expect(totalOf(plates, [1, 2])).toEqual({ seconds: 150, objects: 5, filaments: [{ material: "PLA", color: "#00AE42", weight: 15_000 }, { material: "PLA", color: "#FF6A13", weight: 7_000 }] });
  });
});

it("makes a title from the file's name", () => {
  expect(["Key ring.gcode.3mf", "Key ring.3mf", "Key ring.GCODE", "v1.2.gcode"].map(titleFrom)).toEqual(["Key ring", "Key ring", "Key ring", "v1.2"]);
});

describe("spoolFor", () => {
  const spool = (id: number, label: string, archived = false) => ({ id, label, archived });
  const shop = [spool(1, "PLA+, Blue (Esun)"), spool(2, "PLA-CF, Black"), spool(3, "TPU, Black"), spool(4, "PLA Basic, Old", true)];
  it("picks the only spool that fits", () => {
    expect(spoolFor("PLA", shop, "")).toBe("1");
    expect(spoolFor("pla-cf", shop, "")).toBe("2");
  });
  it("leaves it open when several or none fit", () => {
    expect(spoolFor("PLA", [...shop, spool(5, "PLA Basic, Green")], "")).toBe("");
    expect(spoolFor("PETG", shop, "")).toBe("");
  });
  it("keeps the one already picked only if it fits", () => {
    expect(spoolFor("PLA", [...shop, spool(5, "PLA Basic, Green")], "5")).toBe("5");
    expect(spoolFor("PLA", shop, "4")).toBe("4");
    expect(spoolFor("PLA", shop, "3")).toBe("1");
    expect(spoolFor("PETG", shop, "3")).toBe("");
  });
});
