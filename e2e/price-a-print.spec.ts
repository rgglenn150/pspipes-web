import { enterStamp, expect, expectNothingCutOff, line, seedSpool, SHOP, test } from "./setup";

test("US3 AC1, AC2 and US1 AC1: add the first spool from a new quote, then price the stamp", async ({ page }) => {
  await page.goto(SHOP + "/quotes/new");
  await expect(page.getByText("A quote needs a spool")).toBeVisible();
  await page.getByLabel("Material").fill("PLA Basic");
  await page.getByLabel("Color", { exact: true }).fill("Green");
  await page.getByLabel("Price paid").fill("800");
  await page.getByLabel("Grams left").fill("180");
  await page.getByRole("button", { name: "Add spool" }).click();

  await expect(page.getByLabel("Filament")).toHaveValue(/\d+/); // the only spool is already picked
  await enterStamp(page);
  const lines: [string, string][] = [["Filament", "₱190.45"], ["Electricity", "₱14.88"], ["Printer wear", "₱40.40"], ["Failure allowance", "₱24.57"], ["Total cost", "₱270.30"], ["Before rounding", "₱540.60"]];
  for (const [label, amount] of lines) await expect(line(page, label)).toHaveText(amount);
  await expect(page.getByLabel("Suggested price")).toHaveText("₱550.00");
  await expect(page.getByText("58.06 g short")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save quote" })).toBeEnabled();
  await expectNothingCutOff(page);
});

test("US1 AC2: each filament is priced from its own spool", async ({ page, shop }) => {
  await seedSpool(shop);
  const orange = await seedSpool(shop, { color: "Orange", price: 120_000, netWeight: 50_000, gramsLeft: 50_000 });
  await page.goto(SHOP + "/quotes/new");
  await page.getByLabel("Filament").selectOption({ label: "PLA Basic, Green, 1,000 g left" });
  await enterStamp(page);
  await page.getByRole("button", { name: "Add another filament" }).click();
  await page.getByLabel("Filament 2").first().selectOption(String(orange));
  await page.getByLabel("Grams 2").fill("10");
  await expect(line(page, "PLA Basic, Green")).toHaveText("₱190.45");
  await expect(line(page, "PLA Basic, Orange")).toHaveText("₱24.00");
  await expectNothingCutOff(page);
  await page.getByRole("button", { name: "Remove filament 2" }).click();
  await expect(page.getByLabel("Suggested price")).toHaveText("₱550.00");
});

test("US1 AC3, AC6: design time is counted once, whatever the quantity", async ({ page, shop }) => {
  await seedSpool(shop);
  await page.goto(SHOP + "/quotes/new");
  await enterStamp(page);
  await page.getByRole("group", { name: "Design time" }).getByLabel("Hours").fill("1");
  await expect(line(page, "Total cost")).toHaveText("₱420.30");
  await expect(page.getByLabel("Suggested price")).toHaveText("₱700.00");
  await page.getByLabel("Quantity").fill("3");
  await expect(line(page, "Your time")).toHaveText("₱150.00");
  await expect(page.getByLabel("Suggested price")).toHaveText("₱1,780.00");
});

test("US1 AC4: a tiny print costs the minimum price, and the page says why", async ({ page, shop }) => {
  await seedSpool(shop);
  await page.goto(SHOP + "/quotes/new");
  await page.getByLabel("Grams").fill("2");
  await page.getByRole("group", { name: "Print time" }).getByLabel("Minutes").fill("10");
  await expect(page.getByLabel("Suggested price")).toHaveText("₱100.00");
  await expect(page.getByText("below your minimum of ₱100.00")).toBeVisible();
});

test("US1 AC5: the owner's own price, with a warning below cost", async ({ page, shop }) => {
  await seedSpool(shop);
  await page.goto(SHOP + "/quotes/new");
  await enterStamp(page);
  await expect(page.getByLabel("Left after costs")).toHaveText("₱279.70");
  await page.getByLabel("Final price").fill("300");
  await expect(page.getByLabel("Left after costs")).toHaveText("₱29.70");
  await expect(page.getByText("below what it costs you")).toBeHidden();
  await page.getByLabel("Final price").fill("0");
  await expect(page.getByText("₱270.30 below what it costs you")).toBeVisible();
});

test("wrong or missing numbers hide the price and say what is needed; odd ones are questioned (FR-020)", async ({ page, shop }) => {
  await seedSpool(shop);
  await page.goto(SHOP + "/quotes/new");
  await expect(page.getByText("to see the price")).toBeVisible();
  await enterStamp(page);
  const minutes = page.getByRole("group", { name: "Print time" }).getByLabel("Minutes");
  await minutes.fill("60");
  await page.getByLabel("Quantity").fill("0");
  await page.getByLabel("Final price").focus();
  await expect(page.getByText("Minutes go from 0 to 59")).toBeVisible();
  await expect(page.getByText("Enter at least 1")).toBeVisible();
  await expect(page.getByLabel("Suggested price")).toBeHidden();
  await minutes.fill("44");
  await page.getByLabel("Quantity").fill("1");
  await page.getByLabel("Grams").fill("23806");
  await expect(page.getByText("23,806 g for one piece. Is that right?")).toBeVisible();
  await expect(page.getByLabel("Suggested price")).toBeVisible();
});
