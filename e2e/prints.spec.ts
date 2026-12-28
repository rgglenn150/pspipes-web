import type { Page } from "@playwright/test";
import { amountLeft, correctSpool, expect, expectNothingCutOff, gramsLeft, logPrint, saveSettings, seedOrder, seedSpool, SHOP, test } from "./setup";

const save = (page: Page) => page.getByRole("button", { name: "Save print" }).click();
const total = (page: Page) => page.getByLabel("Print cost").locator("div").filter({ hasText: /^Total/ });

test("US2 AC1 to AC4, AC8, AC9 and US1 AC9, AC11: the worked example", async ({ page, shop }) => {
  const s = await seedOrder(shop);
  const left = async () => [await gramsLeft(shop, s.spool), await amountLeft(shop, s.ring), await amountLeft(shop, s.keySwitch)];
  await page.goto(SHOP + `/orders/${s.order}`);
  await page.getByRole("button", { name: "Ready", exact: true }).click();
  await expect(page.getByText("Only 0 of 10 are logged as printed")).toBeVisible();
  await page.getByRole("link", { name: "Log a print" }).click();
  await expect(page.getByRole("alertdialog")).toBeHidden();

  const filled = async (good: string, grams: string, hours: string, minutes: string) => {
    await expect(page.getByLabel("Good pieces")).toHaveValue(good);
    await expect(page.getByLabel("Grams")).toHaveValue(grams);
    await expect(page.getByLabel("Hours")).toHaveValue(hours);
    await expect(page.getByLabel("Minutes")).toHaveValue(minutes);
  };
  await filled("10", "120", "7", "30");
  await expect(page.getByLabel("Used 1")).toHaveValue("10");
  await expect(page.getByLabel("Used 2")).toHaveValue("10");
  await expect(page.getByRole("list", { name: "Will be deducted" }).getByRole("listitem")).toHaveText(["PLA Basic, Green: 120 g, leaving 380 g", "Key ring: 10 pcs, leaving 240 pcs", "Switch: 10 pcs, leaving 10 pcs"]);
  await expectNothingCutOff(page);

  await page.getByLabel("Good pieces").fill("0");
  await page.getByLabel("Failed pieces").fill("10");
  await filled("0", "120", "7", "30"); // failed pieces use filament and time, but no supplies
  await expect(page.getByLabel("Used 1")).toBeHidden();
  await page.getByLabel("Grams").fill("50");
  await page.getByLabel("Hours").fill("3");
  await page.getByLabel("Minutes").fill("0");
  await page.getByLabel("What went wrong").fill("Came off the plate");
  await save(page);
  await expect(page.getByRole("list", { name: "Prints" }).getByRole("listitem")).toHaveText([/0 good, 10 failed.*Came off the plate.*₱64\.63/]);
  await expect(page.getByText("0 of 10")).toBeVisible();
  expect(await left()).toEqual([45_000, 25_000, 2_000]);

  await page.getByRole("link", { name: "Log a print" }).click();
  await filled("10", "120", "7", "30");
  await save(page);
  await expect(page.getByText("10 of 10")).toBeVisible();
  expect(await left()).toEqual([33_000, 24_000, 1_000]);
  await page.getByRole("button", { name: "Mark as ready" }).click();
  await expect(page.getByRole("button", { name: "Ready", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expectNothingCutOff(page);

  await page.goto(SHOP + `/supplies/${s.ring}`);
  await expect(page.getByRole("listitem").first()).toHaveText(/Used: O-0001, Clicker keychain.*−10 pcs/);
  await page.goto(SHOP + `/filament/${s.spool}`);
  await expect(page.getByRole("listitem").first()).toHaveText(/O-0001, Clicker keychain.*Print.*−120 g/);
  await saveSettings(shop, { electricityPerKwh: 9_900 });
  await page.getByRole("link", { name: "O-0001, Clicker keychain" }).first().click();
  await expect(total(page)).toHaveText("Total₱292.58");
  await expectNothingCutOff(page);

  await page.getByRole("button", { name: "Cancel this print" }).click();
  await page.getByRole("button", { name: "Cancel print", exact: true }).click();
  await expect(page.getByText("Say why")).toBeVisible();
  await page.getByLabel("Reason").fill("logged twice");
  await page.getByRole("button", { name: "Cancel print", exact: true }).click();
  await expect(page.getByText("Cancelled: logged twice")).toBeVisible();
  expect(await left()).toEqual([45_000, 25_000, 2_000]);
  await page.goto(SHOP + `/orders/${s.order}`);
  await expect(page.getByText("0 of 10")).toBeVisible();
  await expect(page.getByRole("list", { name: "Prints" })).toContainText("Cancelled");
  await page.goto(SHOP + `/quotes/${s.quote}`);
  await expect(page.getByText("so accepting it can't be undone")).toBeVisible();
  await expect(page.getByRole("button", { name: /Undo/ })).toBeHidden();
});

test("US2 AC5 to AC7, AC10: the rest of an order, two spools, and a count that was too low", async ({ page, shop }) => {
  const s = await seedOrder(shop);
  await logPrint(shop, { requestKey: "a", orderId: s.order, title: null, printedOn: "2026-01-01", good: 8, failed: 0, printMinutes: 360, wentWrong: null, filaments: [{ spoolId: s.spool, grams: 9_600 }], supplies: [], countIsWrong: false });
  const orange = await seedSpool(shop, { color: "Orange", gramsLeft: 2_000 });
  await correctSpool(shop, s.spool, { gramsLeft: 1_000, reason: "weighed" });
  await page.goto(SHOP + `/orders/${s.order}?log=1`);
  await expect(page.getByLabel("Good pieces")).toHaveValue("2");
  await expect(page.getByLabel("Grams")).toHaveValue("24");
  await page.getByLabel("Grams").fill("12");
  await page.getByLabel("Failed pieces").fill("1");
  await expect(page.getByLabel("Grams")).toHaveValue("12"); // typed over, so it stays
  await expect(page.getByLabel("Hours")).toHaveValue("2"); // still follows the pieces
  await page.getByRole("button", { name: "Add another filament" }).click();
  await page.getByLabel("Filament 2", { exact: true }).selectOption(String(orange));
  await page.getByLabel("Grams 2").fill("5");
  await save(page);
  await expect(page.getByText("PLA Basic, Green: 2 g too low")).toBeVisible();
  expect(await gramsLeft(shop, orange)).toBe(2_000); // nothing saved yet
  await expectNothingCutOff(page);
  await page.getByRole("button", { name: "Correct the count and log it" }).click();
  await expect(page.getByText("10 of 10")).toBeVisible();
  expect(await gramsLeft(shop, orange)).toBe(1_500);
  await page.goto(SHOP + `/filament/${s.spool}`);
  await expect(page.getByRole("listitem").nth(0)).toHaveText(/−12 g/);
  await expect(page.getByRole("listitem").nth(1)).toHaveText(/Count was too low.*\+2 g/);
  await page.getByRole("link", { name: "O-0001, Clicker keychain" }).first().click();
  await page.getByRole("button", { name: "Cancel this print" }).click();
  await page.getByLabel("Reason").fill("wrong spool");
  await page.getByRole("button", { name: "Cancel print", exact: true }).click();
  await expect(page.getByText("Cancelled: wrong spool")).toBeVisible();
  expect(await gramsLeft(shop, s.spool)).toBe(1_000);
});

test("US4 AC1 to AC3: test prints and the print log", async ({ page, shop }) => {
  const s = await seedOrder(shop);
  await logPrint(shop, { requestKey: "a", orderId: s.order, title: null, printedOn: "2026-01-01", good: 0, failed: 10, printMinutes: 180, wentWrong: "Came off the plate", filaments: [{ spoolId: s.spool, grams: 5_000 }], supplies: [], countIsWrong: false });
  await page.goto(SHOP + "/orders");
  await page.getByRole("link", { name: "Print log" }).click();
  await page.getByRole("link", { name: "Log another print" }).click();
  await save(page);
  await expect(page.getByText("Enter what you printed")).toBeVisible();
  await expect(page.getByText("Enter the print time")).toBeVisible();
  await page.getByLabel("What did you print?").fill("Test cube");
  await page.getByLabel("Grams").fill("10");
  await page.getByLabel("Hours").fill("1");
  await save(page);
  const prints = page.getByRole("list", { name: "Prints" }).getByRole("listitem");
  await expect(prints).toHaveText([/Test cube.*1 good · 10 g.*₱16\.21/, /Clicker keychain.*0 good, 10 failed · 50 g.*O-0001.*₱64\.63/]);
  expect(await gramsLeft(shop, s.spool)).toBe(44_000);
  await expectNothingCutOff(page);
  await page.getByRole("link", { name: "Failed only" }).click();
  await expect(prints).toHaveText([/Came off the plate/]);
});
