import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, expectNothingCutOff, saveSettings, seedOrder, seedSpool, SHOP, test, type Shop } from "./setup";

const settings = SHOP + "/settings";
const section = (page: Page) => page.getByRole("region", { name: "Backup" });

async function download(page: Page) {
  const waiting = page.waitForEvent("download");
  await section(page).getByRole("link", { name: "Download backup" }).click();
  const file = await waiting;
  return { name: file.suggestedFilename(), text: await readFile(await file.path(), "utf8") };
}
/** The same person, with an empty shop. */
async function emptyShop(shop: Shop) {
  for (const collection of ["settings", "customers", "spools", "stock_movements", "supplies", "supply_movements", "quotes", "orders", "prints", "payments", "counters"]) await shop.test("clear", { collection });
  await shop.test("prepare");
}
const choose = async (page: Page, text: string) => {
  await section(page).getByLabel("Backup file").setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(text) });
  await section(page).getByRole("button", { name: "Restore this file" }).click();
};

test("US5 AC1, AC3: download everything, then restore it into an empty shop", async ({ page, shop }) => {
  const { quote, spool } = await seedOrder(shop);
  await saveSettings(shop, { shopName: "Sample Shop" });
  await page.goto(settings);
  await expect(section(page).getByLabel("Backup file")).toHaveCount(0); // not while there are records
  const { name, text } = await download(page);
  expect(name).toMatch(/^3d-print-shop-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const before = await shop.read("quote", `/quotes/${quote}`);

  await emptyShop(shop);
  await page.reload();
  await expect(page.getByLabel("Shop name")).toHaveValue("My 3D Print Shop");
  await choose(page, text);
  await expect(section(page).getByText("found no differences")).toBeVisible();
  await expect(section(page).getByLabel("Restored").getByText("₱620.00")).toBeVisible();
  await expect(page.getByLabel("Shop name")).toHaveValue("Sample Shop");
  await expect(section(page).getByRole("button", { name: /Choose/ })).toHaveCount(0);
  await expectNothingCutOff(page);
  expect(await shop.read("quote", `/quotes/${quote}`)).toEqual(before);
  expect((await shop.read("spool", `/filament/${spool}`)).spool.gramsLeft).toBe(50_000);
});

test("a wrong file is refused, and the right one still works", async ({ page, shop }) => {
  await seedSpool(shop);
  await page.goto(settings);
  const { text } = await download(page);
  await emptyShop(shop);
  await page.reload();
  await choose(page, text.replace('"price":80000', '"price":80001'));
  await expect(section(page).getByRole("alert")).toContainText("changed or damaged");
  await choose(page, "a photo, for example");
  await expect(section(page).getByRole("alert")).toContainText("can't be read as a backup");
  await expectNothingCutOff(page);
  expect((await shop.read("filament", "/filament")).spools).toEqual([]);
  await choose(page, text);
  await expect(section(page).getByText("found no differences")).toBeVisible();
});

test("a restore whose answer got lost can be tried again", async ({ page, shop }) => {
  await seedSpool(shop);
  await page.goto(settings);
  const { text } = await download(page);
  await emptyShop(shop);
  await page.reload();
  await shop.test("trouble", { lost: true });
  await choose(page, text);
  await expect(section(page).getByRole("alert")).toContainText("won't be restored twice");
  await shop.test("trouble");
  await section(page).getByRole("button", { name: "Restore this file" }).click();
  await expect(section(page).getByText("found no differences")).toBeVisible();
  expect((await shop.read("filament", "/filament")).spools).toHaveLength(1);
});

test("a download that fails says so, and a signed-out one asks to sign in", async ({ page, shop, context }) => {
  await page.goto(settings);
  await shop.test("trouble", { down: "/backup" });
  await section(page).getByRole("link", { name: "Download backup" }).click();
  await expect(section(page).getByRole("alert")).toContainText("couldn't be made");
  await context.clearCookies();
  await section(page).getByRole("link", { name: "Download backup" }).click();
  await expect(page).toHaveURL(/sign-in\?next=%2Fsettings/);
});

test("US5 AC2: shows the last automatic copy, and warns when it is late, failed or off", async ({ page, shop }) => {
  const now = Date.now(), days = (n: number) => new Date(now - n * 86_400_000).toISOString();
  const good = (n: number) => ({ _id: days(n).slice(0, 10), madeAt: days(n), problem: null });
  const shows = async (rows: object[], text: string, on = true) => {
    await shop.test("copies", { rows, on });
    await page.goto(settings);
    await expect(section(page).getByText(text)).toBeVisible();
    await expectNothingCutOff(page);
  };
  await shows([], "are off", false);
  await shows([], "start when the shop has its first record");
  await seedSpool(shop);
  await shows([], "within about an hour");
  await shows([good(1)], "Last automatic copy:");
  await shows([good(3)], "more than 2 days old");
  await shows([good(1), { _id: days(0).slice(0, 10), madeAt: null, problem: "Storage: save, 500" }], "The last good one is from");
});
