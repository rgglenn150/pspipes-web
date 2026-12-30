import { expect, expectNothingCutOff, seedSpool, SHOP, test } from "./setup";

test("US3 AC3, AC4, AC6: opening weight, correction, history and low mark", async ({ page }) => {
  await page.goto(SHOP + "/filament");
  await expect(page.getByText("Add your first spool")).toBeVisible();
  await page.getByRole("button", { name: "Add a spool" }).click();
  await page.getByLabel("Material").fill("PLA+");
  await page.getByLabel("Color", { exact: true }).fill("Blue");
  await page.getByLabel("Price paid").fill("750.50");
  await page.getByLabel("Grams left").fill("640");
  await page.getByRole("button", { name: "Add spool" }).click();

  const spool = page.getByRole("link", { name: /PLA\+, Blue/ });
  await expect(spool).toContainText("640 g left");
  await expect(spool).not.toContainText("Low");
  await spool.click();
  await expect(page.getByRole("listitem")).toHaveText([/Opening weight.*\+640 g/]);

  await page.getByRole("button", { name: "Save weight" }).click();
  await expect(page.getByText("Enter a number")).toBeVisible();
  await page.getByLabel("Grams left now").fill("1001");
  await page.getByLabel("Reason").fill("weighed");
  await page.getByRole("button", { name: "Save weight" }).click();
  await expect(page.getByText("Can't be more than the full spool")).toBeVisible();
  await page.getByLabel("Grams left now").fill("150");
  await page.getByRole("button", { name: "Save weight" }).click();
  await expect(page.getByRole("listitem")).toHaveText([/weighed.*Correction, .*20\d\d.*−490 g/, /Opening weight/]);
  await expect(page.getByText("Low", { exact: true })).toBeVisible();
  await expectNothingCutOff(page);

  await page.getByRole("link", { name: "← Filament" }).click();
  await expect(page.getByRole("link", { name: /PLA\+, Blue/ })).toContainText("Low");
  await expectNothingCutOff(page);
});

test("US3 AC5: archive and restore", async ({ page, shop }) => {
  const id = await seedSpool(shop);
  await seedSpool(shop, { color: "Orange" });
  await page.goto(SHOP + `/filament/${id}`);
  await page.getByRole("button", { name: "Archive spool" }).click();
  await expect(page.getByText("Archived", { exact: true })).toBeVisible();
  await page.goto(SHOP + "/quotes/new");
  await expect(page.getByLabel("Filament").locator("option")).toHaveText(["Pick a spool", /Orange/]);
  await page.goto(SHOP + "/filament");
  await expect(page.getByRole("link", { name: /Green/ })).toBeHidden();
  await page.getByRole("link", { name: "Archived" }).click();
  await page.getByRole("link", { name: /Green/ }).click();
  await page.getByRole("button", { name: "Restore spool" }).click();
  await expect(page.getByRole("button", { name: "Archive spool" })).toBeVisible();
  await page.goto(SHOP + "/quotes/new");
  await expect(page.getByLabel("Filament").locator("option")).toHaveCount(3);
});

test("details can be edited, but the net weight stays above what is left", async ({ page, shop }) => {
  await page.goto(SHOP + `/filament/${await seedSpool(shop)}`);
  await page.getByLabel("Net weight").fill("900");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByText("Can't be less than the 1,000 g still on the spool")).toBeVisible();
  await page.getByLabel("Net weight").fill("1000");
  await page.getByLabel("Color", { exact: true }).fill("Lime");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByRole("heading", { name: "PLA Basic, Lime" })).toBeVisible();
});

test("picked spool color shows as a swatch in the list and details (issue 25)", async ({ page, shop }) => {
  const id = await seedSpool(shop, { color: "Mint" });
  await page.goto(SHOP + `/filament/${id}`);
  // Without a picked hex the swatch guesses from the color name.
  await expect(page.getByRole("link", { name: "← Filament" })).toBeVisible();
  await page.getByLabel("Spool color (optional)").fill("#16a34a");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByText("Saved. Saved quotes keep their old price.")).toBeVisible();

  await page.goto(SHOP + "/filament");
  const card = page.getByRole("link", { name: /Mint/ });
  await expect(card.locator("span[aria-hidden]").first()).toHaveCSS("background-color", "rgb(22, 163, 74)");
  await card.click();
  await expect(page.locator("header").filter({ hasText: "Mint" }).locator("span[aria-hidden]").first()).toHaveCSS("background-color", "rgb(22, 163, 74)");
});

test("a legend under the spools explains the filament types", async ({ page, shop }) => {
  await page.goto(SHOP + "/filament");
  await expect(page.getByText("Add your first spool")).toBeVisible();
  const legend = page.getByRole("region", { name: "Filament types" });
  await expect(legend).toBeHidden();

  await seedSpool(shop, { material: "PETG" });
  await page.reload();
  await expect(legend.getByRole("listitem")).toHaveText(["PLA", "PETG", "ABS", "ASA", "TPU", "PC", "PA", "PVA", "HIPS", "PEEK", "PET", "Resin", "Other"]);
  await expectNothingCutOff(page);
});
