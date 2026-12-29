import type { Page } from "@playwright/test";
import { expect, expectNothingCutOff, logPrint, seedSpool, SHOP, test, type Shop } from "./setup";

const settings = SHOP + "/settings";
const section = (page: Page) => page.getByRole("region", { name: "Claude's key" });
const shown = (page: Page) => section(page).getByLabel("Key", { exact: true });
const start = (shop: Shop, key: string) => shop.byKey(key, "GET", "/start");

async function make(page: Page) {
  await section(page).getByRole("button", { name: "Make a key" }).click();
  await expect(shown(page)).toHaveValue(/^shop_[\w-]{43}$/);
  return shown(page).inputValue();
}

test("US3 AC1, AC4: a key is shown once, with how to store it, and then only when it was used", async ({ page, shop }) => {
  await page.goto(settings);
  await expect(section(page).getByText("There is no key")).toBeVisible();
  const key = await make(page);
  await expect(section(page).getByLabel("Command")).toHaveValue("security add-generic-password -U -s weeboo-shop -a key -w");
  await expect(section(page).getByText("Never paste the key in a chat")).toBeVisible();
  await section(page).getByRole("button", { name: "Copy key" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(key);
  await section(page).getByRole("button", { name: "Copy command" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("-s weeboo-shop");
  await expectNothingCutOff(page);

  await page.reload();
  await expect(section(page).getByText("Not used yet")).toBeVisible();
  await expect(shown(page)).toHaveCount(0);
  expect((await page.content()).includes(key)).toBe(false);
  expect((await start(shop, key)).status).toBe(200);
  await page.reload();
  await expect(section(page).getByText("Last used")).toBeVisible();
  await expectNothingCutOff(page);
});

test("US3 AC3: switching off asks first, and works at once", async ({ page, shop }) => {
  await page.goto(settings);
  const key = await make(page);
  await section(page).getByRole("button", { name: "Switch off" }).click();
  await page.getByRole("button", { name: "Keep it" }).click();
  expect((await start(shop, key)).status).toBe(200);
  await section(page).getByRole("button", { name: "Switch off" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Switch off" }).click();
  await expect(section(page).getByText("There is no key")).toBeVisible();
  await expect(shown(page)).toHaveCount(0);
  expect((await start(shop, key)).status).toBe(401);
});

test("a new key replaces the old one, after asking", async ({ page, shop }) => {
  await page.goto(settings);
  const first = await make(page);
  await page.reload();
  await section(page).getByRole("button", { name: "Make a new key" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Make a new key" }).click();
  await expect(shown(page)).toHaveValue(/^shop_/);
  const second = await shown(page).inputValue();
  expect(second).not.toBe(first);
  expect([(await start(shop, first)).status, (await start(shop, second)).status]).toEqual([401, 200]);
});

test("when the shop can't be reached it says so, and trying again works", async ({ page, shop }) => {
  await page.goto(settings);
  await shop.test("trouble", { lost: true });
  await section(page).getByRole("button", { name: "Make a key" }).click();
  await expect(section(page).getByRole("alert")).toContainText("can't be reached");
  await expect(shown(page)).toHaveCount(0);
  await shop.test("trouble");
  await section(page).getByRole("button", { name: /^Make a/ }).click();
  await expect(shown(page)).toHaveValue(/^shop_/);
  expect((await start(shop, await shown(page).inputValue())).status).toBe(200);
});

test("US3 AC5: prints and quotes from Claude say so, and the owner's don't", async ({ page, shop }) => {
  const spool = await seedSpool(shop);
  const { today } = await shop.read("prints", "/prints");
  const print = { requestKey: "chat", orderId: null, title: "Hook by chat", printedOn: today, good: 1, failed: 0, printMinutes: 112, wentWrong: null, filaments: [{ spoolId: spool, grams: 3_760 }], supplies: [], countIsWrong: false };
  await logPrint(shop, { ...print, requestKey: "screen", title: "Hook on screen" });
  const { key } = await shop.save<{ key: string }>("POST", "/key");
  expect((await shop.byKey(key, "POST", "/prints", print)).status).toBe(200);
  const quote = await shop.byKey(key, "POST", "/quotes", {
    title: "Hook", notes: null, quantity: 1, printMinutes: 112, designMinutes: 0, finishingMinutes: 0, packagingPerPiece: 0, filaments: [{ spoolId: spool, gramsPerPiece: 3_760 }], supplies: [], finalPrice: null, shownPrice: 10_000,
  });
  const { data } = (await quote.json()) as { data: { id: number } };

  await page.goto(SHOP + "/orders/prints");
  const rows = page.getByRole("list", { name: "Prints" }).getByRole("listitem");
  await expect(rows.filter({ hasText: "Hook by chat" })).toContainText("Added by Claude");
  await expect(rows.filter({ hasText: "Hook on screen" })).not.toContainText("Claude");
  await expectNothingCutOff(page);
  await rows.filter({ hasText: "Hook by chat" }).getByRole("link").click();
  await expect(page.getByText("Added by Claude")).toBeVisible();

  await page.goto(`${SHOP}/quotes/${data.id}`);
  await expect(page.getByText("Added by Claude")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Customer" })).toHaveValue("To be filled in");
  await expectNothingCutOff(page);
  await shop.save("POST", `/quotes/${data.id}/status`, { status: "declined" });
  await page.reload();
  await expect(page.getByText("Added by Claude")).toBeVisible();
});

test("a backend from before keys shows no key section", async ({ page, shop }) => {
  await shop.test("without-key");
  await page.goto(settings);
  await expect(page.getByRole("region", { name: "Backup" })).toBeVisible();
  await expect(section(page)).toHaveCount(0);
});
