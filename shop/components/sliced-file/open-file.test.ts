import { describe, expect, it } from "vitest";
import { curaGcode, gcode, sliced, sliceInfo, unsliced, zip } from "@/e2e/sliced-files";
import { openSliced } from "./open-file";

const open = (name: string, content: string | Buffer) => openSliced(new File([typeof content === "string" ? content : new Uint8Array(content)], name));
const reason = async (name: string, content: string | Buffer) => { const read = await open(name, content); return read.ok ? "read" : read.reason; };
const green = { material: "PLA", color: "#00AE42" }, orange = { material: "PETG", color: "#FF6A13" };
const twoColors = { time: "1h 29m 12s", weights: "18.40,0.58", used: "1,2", types: "PLA;PETG", colors: "#00AE42;#FF6A13" };

describe("sliced files", () => {
  it("reads the same numbers from both kinds", async () => {
    const filaments = [{ ...green, weight: 184_000 }, { ...orange, weight: 5_800 }];
    const both = sliced({ seconds: 5_352, objects: ["a", "b"], filaments: [{ grams: "18.40" }, { type: "PETG", color: "#FF6A13", grams: "0.58" }] });
    expect(await open("Two.gcode.3mf", both)).toEqual({ ok: true, file: { name: "Two.gcode.3mf", plates: [{ plate: 1, seconds: 5_352, objects: 2, filaments }] } });
    expect(await open("Two.gcode", gcode(twoColors))).toEqual({ ok: true, file: { name: "Two.gcode", plates: [{ plate: 1, seconds: 5_352, objects: 1, filaments }] } });
    expect(await open("Two.gcode", gcode(twoColors).replaceAll("\n", "\r\n"))).toMatchObject({ ok: true, file: { plates: [{ seconds: 5_352, filaments }] } });
  });
  it("finds the material of a filament when the first one isn't used", async () => {
    expect(await open("x.gcode", gcode({ ...twoColors, weights: "0.58", used: "2" }))).toMatchObject({ ok: true, file: { plates: [{ filaments: [{ ...orange, weight: 5_800 }] }] } });
  });
  it("reads days and several plates", async () => {
    expect(await open("x.gcode", gcode({ ...twoColors, time: "1d 2h 3m 4s" }))).toMatchObject({ file: { plates: [{ seconds: 93_784 }] } });
    expect(await open("x.3mf", sliced({ seconds: 60, filaments: [{ grams: "1" }] }, { index: 2, seconds: "90.2", filaments: [{ grams: "2.5" }] }))).toMatchObject({ file: { plates: [{ plate: 1, seconds: 60 }, { plate: 2, seconds: 91 }] } });
  });
  it("reads a zip that isn't packed, or has a comment", async () => {
    const info = { "Metadata/slice_info.config": sliceInfo({ seconds: 60, filaments: [{ grams: "1" }] }) };
    expect(await reason("x.3mf", zip(info, { packed: false }))).toBe("read");
    expect(await reason("x.3mf", zip(info, { comment: "hello" }))).toBe("read");
  });
  it("reads a 100 MB file quickly, without its G-code", async () => {
    const big = Buffer.alloc(100_000_000, "G1 X1 Y1 E1\n"), info = sliceInfo({ seconds: 60, filaments: [{ grams: "1" }] });
    const files = [new File([zip({ "Metadata/plate_1.gcode": big, "Metadata/slice_info.config": info }, { packed: false })], "big.3mf"), new File([gcode(twoColors), big], "big.gcode")];
    for (const file of files) {
      const start = performance.now();
      expect((await openSliced(file)).ok).toBe(true);
      expect(performance.now() - start).toBeLessThan(1_000);
    }
  });
});

describe("everything else is refused with its reason", () => {
  it("a design", async () => expect([await reason("a.stl", "solid"), await reason("a.STEP", "ISO")]).toEqual(["shape_only", "shape_only"]));
  it("a project that isn't sliced", async () => {
    expect(await reason("a.3mf", unsliced())).toBe("not_sliced");
    expect(await reason("a.3mf", zip({ "3D/3dmodel.model": "<model/>" }))).toBe("not_sliced");
  });
  it("another slicer", async () => expect(await reason("a.gcode", curaGcode)).toBe("other_slicer"));
  it("damaged, empty or another kind", async () => {
    const good = sliced({ seconds: 60, filaments: [{ grams: "1" }] });
    expect(await reason("a.3mf", "not a zip")).toBe("unreadable");
    expect(await reason("a.3mf", "")).toBe("unreadable");
    expect(await reason("a.3mf", good.subarray(0, good.length - 40))).toBe("unreadable");
    const broken = Buffer.from(good), packedPart = broken.indexOf("Metadata/slice_info.config") + 26;
    broken.fill(0xff, packedPart, packedPart + 40);
    expect(await reason("a.3mf", broken)).toBe("unreadable");
    expect(await reason("photo.jpg", "x")).toBe("unreadable");
  });
  it("more to unpack than any real file has", async () => expect(await reason("a.3mf", zip({ "Metadata/slice_info.config": Buffer.alloc(30_000_000, " ") }))).toBe("unreadable"));
  it.each([["0", 60], ["-1", 60], ["1e9", 60], ["", 60], ["abc", 60], ["1", 0], ["1", "soon"]])("%j g in %j s", async (grams, seconds) => {
    expect(await reason("a.3mf", sliced({ seconds, filaments: [{ grams }] }))).toBe("unreadable");
  });
  it("a sliced file without filaments or material", async () => {
    expect(await reason("a.3mf", sliced({ seconds: 60, filaments: [] }))).toBe("unreadable");
    expect(await reason("a.3mf", sliced({ seconds: 60, filaments: [{ type: "", grams: "1" }] }))).toBe("unreadable");
  });
  it("G-code whose lists don't fit together", async () => {
    for (const wrong of [{ weights: "1.00" }, { used: "1,3" }, { used: "1" }, { weights: "0.00,1.00" }, { time: "soon" }, { types: "PLA" }]) expect(await reason("a.gcode", gcode({ ...twoColors, ...wrong }))).toBe("unreadable");
  });
});
