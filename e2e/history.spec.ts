import type { Page } from "@playwright/test";
import { archiveSpool, editSpool, expect, expectNothingCutOff, logPrint, saveSettings, seedOrder, seedSpool, SHOP, test } from "./setup";

const entry = (page: Page, text: string | RegExp) => page.getByRole("main").getByRole("listitem").filter({ hasText: text });
const area = (page: Page, name: string) => page.getByRole("navigation", { name: "Show history of" }).getByRole("link", { name, exact: true });

test("US1 AC1: History is below Supplies in the menu, also on a small phone", async ({ page }) => {
  await page.goto(SHOP + "/quotes");
  const menu = page.getByRole("navigation", { name: "Main" }).filter({ visible: true });
  await expect(menu.getByRole("link")).toHaveText(["Quotes", "Orders", "Filament", "Supplies", "History", "Settings"]);
  await menu.getByRole("link", { name: "History" }).click();
  await expect(page.getByRole("heading", { name: "History" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "History" })).toHaveAttribute("aria-current", "page");
  await page.setViewportSize({ width: 320, height: 600 });
  await expectNothingCutOff(page);
  const boxes = await Promise.all((await menu.getByRole("link").all()).map(async (link) => link.evaluate((el) => el.scrollWidth <= el.clientWidth)));
  expect(boxes.every(Boolean), "every menu label fits").toBe(true);
});

test("US1: a quote, its order, a print and its cancellation are listed, and open their record", async ({ page, shop }) => {
  const s = await seedOrder(shop);
  const { today } = await shop.read("orders", "/orders");
  const { id } = await logPrint(shop, {
    requestKey: "one", orderId: s.order, title: null, printedOn: today, good: 10, failed: 0, printMinutes: 60, wentWrong: null,
    filaments: [{ spoolId: s.spool, grams: 12_400 }], supplies: [{ supplyId: s.ring, amount: 1_000 }], countIsWrong: false,
  });
  await shop.save("POST", `/prints/${id}/cancel`, { reason: "Wrong order" });
  await page.goto(SHOP + "/history");
  const main = page.getByRole("main").getByRole("listitem");
  await expect(main.nth(0)).toContainText("Print cancelled, materials put back");
  await expect(main.nth(0)).toContainText("Wrong order");
  await expect(main.nth(0)).toContainText("+124 g PLA Basic, Green");
  await expect(main.nth(1)).toContainText("Print logged");
  await expect(main.nth(1)).toContainText("−124 g PLA Basic, Green");
  await expect(main.nth(1)).toContainText("−10 pcs Key ring");
  await expect(main.nth(2)).toContainText("Quote accepted, order created");
  await expect(main.nth(2)).toContainText("Q-0001, Clicker keychain");
  await expect(main.nth(2)).toContainText("₱620.00");
  await expect(main.nth(3)).toContainText("Quote added");
  await expect(page.getByText("Sample Customer")).toBeHidden();
  await expectNothingCutOff(page);

  // US2 AC2: the print is also part of the filament's history
  await area(page, "Filament").click();
  await expect(area(page, "Filament")).toHaveAttribute("aria-current", "true");
  await expect(main).toHaveCount(3);
  await expect(main.nth(2)).toContainText("Spool added");
  await area(page, "Payments").click();
  await expect(page.getByText("Nothing here yet")).toBeVisible();
  await area(page, "Orders").click();
  await main.filter({ hasText: "Quote accepted" }).getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`/orders/${s.order}$`));
});

test("US1 AC5, AC7: an edit shows both prices, and a deleted quote stays without a link", async ({ page, shop }) => {
  const s = await seedOrder(shop, { accept: false });
  await editSpool(shop, s.spool, { material: "PLA Basic", color: "Green", colorHex: null, brand: null, price: 75_000, netWeight: 100_000 });
  await saveSettings(shop, { markupBp: 12_000 });
  await shop.save("DELETE", `/quotes/${s.quote}`);
  await page.goto(SHOP + "/history");
  await expect(entry(page, "Spool edited")).toContainText("Price ₱800.00 → ₱750.00");
  await expect(entry(page, "Settings changed")).toContainText("Markup 100% → 120%");
  for (const what of ["Quote deleted", "Quote added"]) {
    await expect(entry(page, what)).toContainText("Q-0001, Clicker keychain");
    await expect(entry(page, what).getByRole("link")).toHaveCount(0);
  }
  await entry(page, "Spool edited").getByRole("link").click();
  await expect(page.getByRole("heading", { name: "PLA Basic, Green" })).toBeVisible();
});

test("US1 AC9: what Claude did is marked, and the key itself is not shown", async ({ page, shop }) => {
  const spool = await seedSpool(shop);
  const { key } = await shop.save<{ key: string }>("POST", "/key");
  const { today } = await shop.read("orders", "/orders");
  const answer = await shop.byKey(key, "POST", "/prints", {
    requestKey: "chat", orderId: null, title: "Hook", printedOn: today, good: 1, failed: 0, printMinutes: 10, wentWrong: null, filaments: [{ spoolId: spool, grams: 500 }], supplies: [], countIsWrong: false,
  });
  expect(answer.ok).toBe(true);
  await page.goto(SHOP + "/history");
  await expect(entry(page, "Print logged")).toContainText("by Claude");
  await expect(entry(page, "New key for Claude made")).toBeVisible();
  await expect(entry(page, "Spool added")).not.toContainText("by Claude");
  await expect(page.getByText(key)).toBeHidden();
});

test("US2 AC3 and US3 AC2: older entries, down to where the history starts", async ({ page, shop }) => {
  const spool = await seedSpool(shop);
  for (let i = 0; i < 27; i++) {
    await archiveSpool(shop, spool);
    await shop.save("POST", `/filament/${spool}/restore`);
  }
  await page.goto(SHOP + "/history?area=filament");
  const main = page.getByRole("main").getByRole("listitem");
  await expect(main).toHaveCount(50);
  await expect(page.getByRole("link", { name: "Back to newest" })).toBeHidden();
  await page.getByRole("link", { name: "Older" }).click();
  await expect(main).toHaveCount(5);
  await expect(main.last()).toContainText("Spool added");
  await expect(page.getByRole("link", { name: "Older" })).toBeHidden();
  await expect(area(page, "Filament")).toHaveAttribute("aria-current", "true");
  await page.getByRole("link", { name: "Back to newest" }).click();
  await expect(main).toHaveCount(50);

  await area(page, "All").click();
  await expect(area(page, "All")).toHaveAttribute("aria-current", "true");
  await page.getByRole("link", { name: "Older" }).click();
  await expect(main.last()).toContainText("Full history starts here");
  await expect(main.last()).toContainText("Only part of what happened before this was kept");
});
