import type { Page } from "@playwright/test";
import { amountLeft, enterStamp, expect, expectNothingCutOff, gramsLeft, line, saveQuote, seedOrder, seedSpool, SHOP, test } from "./setup";
import { curaGcode, gcode, sliced, unsliced } from "./sliced-files";

async function choose(page: Page, name: string, content: string | Buffer) {
  const input = page.getByLabel("Sliced file", { exact: true });
  // A person can only choose a file once the button works. Before that, the page would miss it.
  await expect.poll(() => input.evaluate((element) => Object.keys(element).some((key) => key.startsWith("__reactProps")))).toBe(true);
  await input.setInputFiles({ name, mimeType: "", buffer: Buffer.from(content) });
}
const grams = (page: Page, number?: number) => page.getByLabel(number ? `Grams ${number}` : "Grams", { exact: true });
const spool = (page: Page, number?: number) => page.getByLabel(number ? `Filament ${number}` : "Filament", { exact: true });
const pieces = (page: Page) => page.getByLabel("Pieces this file makes");
const time = async (page: Page, hours: string, minutes: string) => {
  const group = page.getByRole("group", { name: "Print time" });
  await expect(group.getByLabel("Hours")).toHaveValue(hours);
  await expect(group.getByLabel("Minutes")).toHaveValue(minutes);
};
const ring = (i: number) => `ring_${i}.stl`;
/** The spec's worked example: 10 key rings on one plate, 124 g and 7 h 30 min. */
const keyRings = sliced({ seconds: 27_000, objects: Array.from({ length: 10 }, (_, i) => ring(i)), filaments: [{ grams: "124.00" }] });
const twoColors = sliced({ seconds: 5_352, filaments: [{ grams: "18.40" }, { color: "#FF6A13", grams: "0.58" }] });

test.describe("a quote", () => {
  test("US1 AC1 to AC4, SC-001 to SC-003: the worked example, the same as typed by hand", async ({ page, shop }) => {
    const green = await seedSpool(shop);
    await page.goto(SHOP + "/quotes/new");
    await page.waitForLoadState("networkidle");
    const sent: string[] = [];
    page.on("request", (request) => sent.push(request.url()));
    await choose(page, "Key ring.gcode.3mf", keyRings);
    await expect(grams(page)).toHaveValue("12.4");
    await time(page, "", "45");
    await expect(pieces(page)).toHaveValue("10");
    await expect(page.getByLabel("Quantity")).toHaveValue("1");
    await expect(page.getByLabel("Title")).toHaveValue("Key ring");
    await expect(spool(page)).toHaveValue(String(green));
    const file = page.getByRole("group", { name: "From the sliced file" });
    await expect(file).toContainText("Key ring.gcode.3mf");
    await expect(file).toContainText("Whole file: 124 g, 7 h 30 min");
    await expect(file.getByRole("listitem")).toHaveText("PLA #00AE42: 124 g");
    expect(sent).toEqual([]);
    await expectNothingCutOff(page);

    await page.getByLabel("Quantity").fill("20");
    const total = await line(page, "Total cost").textContent(), price = await page.getByLabel("Suggested price").textContent();
    await saveQuote(page, { title: "Key ring" });
    await expect(line(page, "Total cost")).toHaveText(total!);

    await page.goto(SHOP + "/quotes/new");
    await grams(page).fill("12.4");
    await page.getByRole("group", { name: "Print time" }).getByLabel("Minutes").fill("45");
    await page.getByLabel("Quantity").fill("20");
    await expect(line(page, "Total cost")).toHaveText(total!);
    await expect(page.getByLabel("Suggested price")).toHaveText(price!);
  });

  test("US1 AC2, AC4: pieces are worked out from the file each time, and typed numbers count", async ({ page, shop }) => {
    await seedSpool(shop);
    await page.goto(SHOP + "/quotes/new");
    await page.getByLabel("Quantity").fill("4");
    await choose(page, "Set.gcode.3mf", sliced({ seconds: 3_600, filaments: [{ grams: "10" }] }));
    await expect(grams(page)).toHaveValue("10");
    await time(page, "1", "");
    await pieces(page).fill("3");
    await expect(grams(page)).toHaveValue("3.34");
    await time(page, "", "20");
    await expect(page.getByLabel("Quantity")).toHaveValue("4");
    await grams(page).fill("5");
    await expect(line(page, "Filament")).toHaveText("₱16.00");
    for (const wrong of ["", "0", "1.5"]) {
      await pieces(page).fill(wrong);
      await expect(pieces(page)).toHaveAttribute("aria-invalid", "true");
      await expect(grams(page)).toHaveValue("");
      await expect(page.getByLabel("Suggested price")).toBeHidden();
    }
    await pieces(page).fill("1");
    await expect(grams(page)).toHaveValue("10");
  });

  test("US1 AC5 to AC7: spools that fit, two filaments, and plain G-code", async ({ page, shop }) => {
    const green = await seedSpool(shop), orange = await seedSpool(shop, { color: "Orange" }), tpu = await seedSpool(shop, { material: "TPU", color: "Black" });
    await page.goto(SHOP + "/quotes/new");
    await choose(page, "Two.gcode.3mf", twoColors);
    await expect(grams(page, 1)).toHaveValue("18.4");
    await expect(grams(page, 2)).toHaveValue("0.58");
    await time(page, "1", "30");
    await expect(spool(page, 1)).toHaveValue("");
    await expect(page.getByText("Pick the spool for PLA #00AE42 and PLA #FF6A13")).toBeVisible();
    await spool(page, 1).selectOption(String(green));
    await spool(page, 2).selectOption(String(orange));
    await expect(page.getByText("Pick the spool for")).toBeHidden();
    await pieces(page).fill("2"); // picked spools stay
    await expect(spool(page, 1)).toHaveValue(String(green));
    await expect(spool(page, 2)).toHaveValue(String(orange));
    await expectNothingCutOff(page);

    await choose(page, "Two.gcode", gcode({ time: "1h 29m 12s", weights: "18.40,0.58", used: "1,2", types: "PLA;TPU", colors: "#00AE42;#111111" }));
    await expect(page.getByLabel("Title")).toHaveValue("Two");
    await expect(grams(page, 1)).toHaveValue("18.4");
    await time(page, "1", "30");
    await expect(spool(page, 1)).toHaveValue(String(green));
    await expect(spool(page, 2)).toHaveValue(String(tpu)); // orange PLA no longer fits
    await choose(page, "Clip.gcode.3mf", sliced({ seconds: 60, filaments: [{ type: "PETG", grams: "1" }] }));
    await expect(spool(page)).toHaveValue("");
    await expect(page.getByText("Pick the spool for PETG")).toBeVisible();
    await expect(page.getByLabel("Title")).toHaveValue("Clip"); // the name of the last file, not the first
  });

  test("several plates: nothing is filled in until they are chosen", async ({ page, shop }) => {
    await seedSpool(shop);
    await page.goto(SHOP + "/quotes/new");
    await choose(page, "Box.gcode.3mf", sliced({ index: 1, seconds: 3_600, filaments: [{ grams: "10" }] }, { index: 2, seconds: 1_800, filaments: [{ grams: "5" }] }));
    await expect(page.getByText("Which ones?")).toBeVisible();
    await expect(grams(page)).toHaveValue("");
    await page.getByLabel("Plate 1: 10 g, 1 h").check();
    await expect(grams(page)).toHaveValue("10");
    await page.getByLabel("Plate 2: 5 g, 30 min").check();
    await expect(pieces(page)).toHaveValue("2");
    await expect(grams(page)).toHaveValue("7.5");
    await time(page, "", "45");
    await page.getByLabel("Plate 1").uncheck();
    await expect(grams(page)).toHaveValue("5");
    await page.getByLabel("Plate 2").uncheck();
    await expect(grams(page)).toHaveValue("");
    await expect(spool(page)).toHaveValue(/\d+/);
    await expectNothingCutOff(page);
  });

  test("US1 AC8: in a draft only filaments, time and the estimate's note change, once saved", async ({ page, shop }) => {
    const green = await seedSpool(shop);
    const { id } = await shop.save("POST", "/quotes", {
      customer: { name: "Sample Customer", contactLink: null }, title: "Hook", notes: "Blue if possible\nEstimate, not sliced yet: 0.20 mm Standard, PLA.", quantity: 5, printMinutes: 30, designMinutes: 60, finishingMinutes: 15,
      packagingPerPiece: 500, filaments: [{ spoolId: green, gramsPerPiece: 900 }], supplies: [], finalPrice: 99_900, rates: "current",
    });
    await page.goto(SHOP + `/quotes/${id}`);
    await choose(page, "Other name.gcode.3mf", keyRings);
    await expect(grams(page)).toHaveValue("12.4");
    await expect(page.getByLabel("Title")).toHaveValue("Hook");
    await expect(page.getByLabel("Notes")).toHaveValue("Blue if possible");
    const read = async () => (await shop.read("quote", `/quotes/${id}`)).quote;
    expect(await read()).toMatchObject({ printMinutes: 30, filaments: [{ gramsPerPiece: 900 }] });
    await page.getByRole("button", { name: /^Save/ }).click();
    await expect.poll(async () => (await read()).printMinutes).toBe(45);
    expect(await read()).toMatchObject({ title: "Hook", notes: "Blue if possible", quantity: 5, designMinutes: 60, finishingMinutes: 15, packagingPerPiece: 500, finalPrice: 99_900, filaments: [{ spoolId: green, gramsPerPiece: 1_240 }] });
  });

  test("US2: other files are refused with a reason, and the form stays as it was", async ({ page, shop }) => {
    await seedSpool(shop);
    await page.goto(SHOP + "/quotes/new");
    await enterStamp(page);
    await page.getByLabel("Title").fill("Brick stamp");
    const files: [string, string | Buffer, RegExp][] = [
      ["Hook.stl", "solid hook", /only holds the shape.*Export plate sliced file/], ["Hook.3mf", unsliced(), /isn't sliced yet.*Export plate sliced file/],
      ["Hook.gcode", curaGcode, /isn't from Bambu Studio.*type the numbers/], ["Broken.gcode.3mf", keyRings.subarray(0, 300), /can't be read/],
    ];
    for (const [name, content, reason] of files) {
      await choose(page, name, content);
      await expect(page.getByRole("alert").filter({ hasText: name })).toHaveText(reason);
      await expect(grams(page)).toHaveValue("238.06");
      await time(page, "6", "44");
      await expect(page.getByLabel("Title")).toHaveValue("Brick stamp");
      await expect(pieces(page)).toBeHidden();
    }
    await expectNothingCutOff(page);
    await choose(page, "<b>Hook</b>.gcode.3mf", keyRings); // a name is only ever text
    await expect(page.getByRole("group", { name: "From the sliced file" })).toContainText("<b>Hook</b>.gcode.3mf");
    await expect(page.getByText("can't be read")).toBeHidden();
    await expect(page.getByLabel("Title")).toHaveValue("Brick stamp");
  });

  test("only the last chosen file counts, also when the first takes longer to read", async ({ page, shop }) => {
    await seedSpool(shop);
    await page.addInitScript(() => {
      const read = Blob.prototype.text;
      Blob.prototype.text = async function () { const text = await read.call(this); if (text.includes("total filament weight [g] : 99")) await new Promise((done) => setTimeout(done, 1_000)); return text; };
    });
    await page.goto(SHOP + "/quotes/new");
    const file = (weights: string) => gcode({ time: "10m 0s", weights, used: "1", types: "PLA", colors: "#00AE42" });
    await choose(page, "Slow.gcode", file("99"));
    await choose(page, "Fast.gcode", file("7"));
    await expect(grams(page)).toHaveValue("7");
    await page.waitForTimeout(1_300);
    await expect(grams(page)).toHaveValue("7");
    await expect(page.getByLabel("Title")).toHaveValue("Fast");
  });
});

test.describe("a print", () => {
  test("US3 AC1, AC2: the whole file is deducted", async ({ page, shop }) => {
    const green = await seedSpool(shop);
    await page.goto(SHOP + "/orders/prints?log=1");
    await choose(page, "Two.gcode.3mf", keyRings);
    await expect(grams(page)).toHaveValue("124");
    await time(page, "7", "30");
    await expect(page.getByLabel("What did you print?")).toHaveValue("Two");
    await expect(page.getByLabel("Good pieces")).toHaveValue("1");
    await expect(pieces(page)).toBeHidden();
    await expectNothingCutOff(page);
    await page.getByLabel("What did you print?").fill("Key rings");
    await choose(page, "Again.gcode.3mf", sliced({ seconds: 5_352, filaments: [{ grams: "18.40" }] }));
    await time(page, "1", "29"); // the nearest minute, not rounded up
    await expect(page.getByLabel("What did you print?")).toHaveValue("Key rings");
    await page.getByRole("button", { name: "Save print" }).click();
    await expect.poll(() => gramsLeft(shop, green)).toBe(98_160);
  });

  test("US3 AC3: for an order, pieces and supplies stay", async ({ page, shop }) => {
    const s = await seedOrder(shop);
    await seedSpool(shop, { color: "Orange" });
    await page.goto(SHOP + `/orders/${s.order}`);
    await page.getByRole("link", { name: "Log a print" }).click();
    await expect(grams(page)).toHaveValue("120");
    await choose(page, "Plate.gcode.3mf", keyRings);
    await expect(grams(page)).toHaveValue("124");
    await expect(spool(page)).toHaveValue(String(s.spool)); // the quote's spool, though two fit
    await expect(page.getByLabel("Good pieces")).toHaveValue("10");
    await expect(page.getByLabel("Used 1")).toHaveValue("10");
    await page.getByLabel("Good pieces").fill("9");
    await page.getByLabel("Failed pieces").fill("1");
    await expect(grams(page)).toHaveValue("124");
    await expect(page.getByLabel("Used 1")).toHaveValue("9");
    await page.getByRole("button", { name: "Save print" }).click();
    await expect.poll(() => gramsLeft(shop, s.spool)).toBe(37_600);
    expect(await amountLeft(shop, s.ring)).toBe(24_100);
  });
});
