import type { Page } from "@playwright/test";
import { archiveSupply, buySupply, enterStamp, expect, expectNothingCutOff, line, saveQuote, seedSpool, seedSupply, SHOP, test } from "./setup";

async function enterKeychain(page: Page) {
  await page.getByLabel("Grams").fill("12");
  await page.getByRole("group", { name: "Print time" }).getByLabel("Minutes").fill("45");
  await page.getByLabel("Quantity").fill("10");
}
const addSupplyRow = async (page: Page, number: number, id: number) => {
  await page.getByRole("button", { name: number === 1 ? "Add a supply" : "Add another supply" }).click();
  await page.getByLabel(`Supply ${number}`, { exact: true }).selectOption(String(id));
};

test("US2 AC1, AC4, AC5, AC7: the clicker keychain, a shortage, the message, and a saved quote that stays the same", async ({ page, shop }) => {
  await seedSpool(shop);
  const ring = await seedSupply(shop);
  const key = await seedSupply(shop, { name: "Switch", group: "Switches", packPrice: 60_000, packSize: 5_000, amountLeft: 800 });
  await page.goto(SHOP + "/quotes/new");
  await enterKeychain(page);
  await expect(page.getByLabel("Suggested price")).toHaveText("₱350.00");
  await addSupplyRow(page, 1, ring);
  await expect(page.getByLabel("Per piece 1")).toHaveValue("1");
  await addSupplyRow(page, 2, key);
  const lines: [string, string][] = [["PLA Basic, Green", "₱96.00"], ["Electricity", "₱16.58"], ["Printer wear", "₱45.00"], ["Failure allowance", "₱15.76"], ["Key ring", "₱15.00"], ["Switch", "₱120.00"], ["Total cost", "₱308.34"], ["Before rounding", "₱616.68"]];
  for (const [label, amount] of lines) await expect(line(page, label)).toHaveText(amount);
  await expect(page.getByLabel("Suggested price")).toHaveText("₱620.00");
  await expect(page.getByText("Switch: 2 pcs missing")).toBeVisible();
  await expectNothingCutOff(page);
  await saveQuote(page, { title: "Clicker keychain" });

  await page.getByRole("button", { name: "Copy for Messenger" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  const message = await page.evaluate(() => navigator.clipboard.readText());
  expect(message).toContain("Total: ₱620.00");
  expect(message).not.toMatch(/ring|switch|308|135|cost/i);

  await buySupply(shop, ring, { packs: 1, packSize: 10_000, packPrice: 90_000 });
  await archiveSupply(shop, key);
  await page.reload();
  await expect(line(page, "Total cost")).toHaveText("₱308.34");
  await expect(page.getByLabel("Supply 2", { exact: true }).locator("option:checked")).toHaveText(/Switch.*archived/);
  await page.getByRole("button", { name: "Accepted" }).click();
  await expect(page.getByText("can't be changed")).toBeVisible();
  await expect(page.getByText("Switch, 1 pc per piece")).toBeVisible();
  await expect(line(page, "Switch")).toHaveText("₱120.00");
  await expectNothingCutOff(page);
  await page.goto(SHOP + "/quotes/new");
  await page.getByRole("button", { name: "Add a supply" }).click();
  await expect(page.getByLabel("Supply 1", { exact: true }).locator("option")).toHaveText(["Pick a supply", /Key ring/]);
});

test("US2 AC3, AC6: ribbon by the meter, and current prices only when asked", async ({ page, shop }) => {
  await seedSpool(shop);
  const ribbon = await seedSupply(shop, { name: "Ribbon", unit: "meter", packPrice: 10_000, packSize: 2_500 });
  await page.goto(SHOP + "/quotes/new");
  await enterStamp(page);
  await page.getByLabel("Quantity").fill("3");
  await addSupplyRow(page, 1, ribbon);
  await expect(page.getByLabel("Per piece 1")).toHaveValue("");
  await page.getByLabel("Per piece 1").fill("0.30");
  await expect(line(page, "Ribbon")).toHaveText("₱3.60");
  await saveQuote(page);
  await buySupply(shop, ribbon, { packs: 1, packSize: 2_500, packPrice: 20_000 });
  await page.reload();
  await page.getByLabel("Per piece 1").fill("0.60");
  await expect(line(page, "Ribbon")).toHaveText("₱7.20");
  await page.getByRole("button", { name: "Use current rates" }).click();
  await expect(line(page, "Ribbon")).toHaveText("₱14.40");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  await page.reload();
  await expect(line(page, "Ribbon")).toHaveText("₱14.40");
});

test("US2 AC2: no supplies, no change; a row can be removed; the page points to Supplies", async ({ page, shop }) => {
  await seedSpool(shop);
  await page.goto(SHOP + "/quotes/new");
  await enterStamp(page);
  await expect(page.getByLabel("Suggested price")).toHaveText("₱550.00");
  await expect(page.getByRole("link", { name: "Add them on the Supplies page" })).toBeVisible();
  const ring = await seedSupply(shop);
  await page.goto(SHOP + "/quotes/new");
  await enterStamp(page);
  await addSupplyRow(page, 1, ring);
  await page.getByLabel("Per piece 1").fill("1.5");
  await page.getByLabel("Quantity").focus();
  await expect(page.getByText("Use a whole number")).toBeVisible();
  await expect(page.getByLabel("Suggested price")).toBeHidden();
  await page.getByRole("button", { name: "Remove supply 1" }).click();
  await expect(page.getByLabel("Suggested price")).toHaveText("₱550.00");
});
