import type { Page } from "@playwright/test";
import { expect, expectNothingCutOff, seedSupply, SHOP, test } from "./setup";

const add = async (page: Page, values: Record<string, string>, unit = "piece") => {
  await page.getByRole("button", { name: "Add a supply" }).click();
  const form = page.locator("form").filter({ has: page.getByLabel("Counted in") });
  await form.getByLabel("Counted in").selectOption(unit);
  for (const [label, value] of Object.entries(values)) await form.getByLabel(label).fill(value);
};

test("US1 AC1 to AC7: add, buy, use, correct, history and low", async ({ page }) => {
  await page.goto(SHOP + "/supplies");
  await expect(page.getByText("Supplies are the parts that go into a product")).toBeVisible();
  await add(page, { Name: "Key ring, 25 mm", Group: "Keychains", "Pieces in a pack": "100", "Price per pack": "150", "Left now": "64", "Low level": "30" });
  await expect(page.getByText("₱1.50 each")).toBeVisible(); // before saving
  await expectNothingCutOff(page);
  await page.getByRole("button", { name: "Add supply" }).click();

  const item = page.getByRole("link", { name: /Key ring/ });
  await expect(item).toContainText("64 pcs");
  await expect(item).toContainText("₱1.50 each");
  await item.click();
  const history = page.getByRole("listitem");
  await expect(history).toHaveText([/First count.*\+64 pcs/]);

  await page.getByLabel("Packs bought").fill("2");
  await page.getByLabel("Paid per pack").fill("160");
  await expect(page.getByText("Adds 200 pcs")).toBeVisible();
  await page.getByRole("button", { name: "Record purchase" }).click();
  await expect(history).toHaveText([/Bought: 2 × 100 pcs at ₱160\.00.*\+200 pcs/, /First count/]);
  await expect(page.getByText("₱1.60 each · Keychains")).toBeVisible();
  await expect(page.getByLabel("Price per pack")).toHaveValue("160");

  await page.getByRole("button", { name: "Used", exact: true }).click();
  await page.getByLabel("How many").fill("265");
  await page.getByLabel("Reason").fill("test prints");
  await page.getByRole("button", { name: "Record use" }).click();
  await expect(page.getByText("Only 264 pcs are left")).toBeVisible();
  await page.getByLabel("How many").fill("10");
  await page.getByRole("button", { name: "Record use" }).click();
  await expect(history.first()).toHaveText(/Used: test prints.*20\d\d.*−10 pcs/);

  await page.getByRole("button", { name: "Correct the count" }).click();
  await page.getByLabel("You have now").fill("250");
  await page.getByRole("button", { name: "Save count" }).click();
  await expect(page.getByText("Say why")).toBeVisible();
  await page.getByLabel("Reason").fill("counted");
  await page.getByRole("button", { name: "Save count" }).click();
  await expect(history.first()).toHaveText(/Correction: counted.*−4 pcs/);
  await expect(page.getByText("Low", { exact: true })).toBeHidden();
  await page.getByLabel("You have now").fill("29");
  await page.getByLabel("Reason").fill("counted again");
  await page.getByRole("button", { name: "Save count" }).click();
  await expect(page.getByText("Low", { exact: true })).toBeVisible();
  await expectNothingCutOff(page);
});

test("US1 AC7 to AC9: any item, listed by group, and only the low ones", async ({ page, shop }) => {
  await seedSupply(shop, { lowLevel: 20_000 });
  await page.goto(SHOP + "/supplies");
  await add(page, { Name: "Double-sided tape", Group: "Sticky things", "Meters in a pack": "10.5", "Price per pack": "84" }, "meter");
  await expect(page.getByText("₱8.00 per meter")).toBeVisible();
  await page.getByRole("button", { name: "Add supply" }).click();
  await expect(page.getByRole("link", { name: /Double-sided tape/ })).toContainText("10.5 m");
  await add(page, { Name: "Beads", "Pieces in a pack": "300", "Price per pack": "100" });
  await page.getByRole("button", { name: "Add supply" }).click();
  await expect(page.getByRole("link", { name: /Beads/ })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Keychains", "Sticky things", "No group"]);
  await page.getByRole("link", { name: "Low only" }).click();
  await expect(page.getByRole("main").getByRole("listitem")).toHaveText([/Key ring/]);
});

test("wrong entries are named and nothing is saved", async ({ page }) => {
  await page.goto(SHOP + "/supplies");
  await add(page, { "Pieces in a pack": "1.5", "Price per pack": "-1" });
  await page.getByRole("button", { name: "Add supply" }).click();
  await expect(page.getByText("Enter a name")).toBeVisible();
  await expect(page.getByText("Use a whole number")).toBeVisible();
  await expect(page.getByText("Can't be below zero")).toBeVisible();
});

test("US3 AC1 to AC4: edit, buying link, search, archive and restore", async ({ page, shop }) => {
  const id = await seedSupply(shop);
  await seedSupply(shop, { name: "Magnet 6x2", group: "Magnets" });
  await page.goto(SHOP + `/supplies/${id}`);
  await page.getByLabel("Name").fill("Split ring");
  await page.getByLabel("Price per pack").fill("120");
  await page.getByLabel("Buying link").fill("https://example.com/ring");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByText("Saved. Saved quotes keep their old price.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Split ring" })).toBeVisible();
  await expect(page.getByText("₱1.20 each · Keychains")).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  const link = page.getByRole("link", { name: "Buy again" });
  await expect(link).toHaveAttribute("href", "https://example.com/ring");
  await expect(link).toHaveAttribute("target", "_blank");

  await page.goto(SHOP + "/supplies");
  const items = page.getByRole("main").getByRole("listitem");
  await page.getByLabel("Search name or group").fill("magn");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(items).toHaveText([/Magnet 6x2/]);
  await page.getByLabel("Search name or group").fill("nothing like it");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByText("No supplies match")).toBeVisible();

  await page.goto(SHOP + `/supplies/${id}`);
  await page.getByRole("button", { name: "Archive supply" }).click();
  await expect(page.getByText("Archived", { exact: true })).toBeVisible();
  await page.goto(SHOP + "/supplies");
  await expect(items).toHaveText([/Magnet 6x2/]);
  await page.getByRole("link", { name: "Archived" }).click();
  await page.getByRole("link", { name: /Split ring/ }).click();
  await page.getByRole("button", { name: "Restore supply" }).click();
  await expect(page.getByRole("button", { name: "Archive supply" })).toBeVisible();
});
