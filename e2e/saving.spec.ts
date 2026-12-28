import { amountLeft, expect, gramsLeft, seedOrder, seedSupply, SHOP, test } from "./setup";

const UNSURE = "it won't be saved twice";

test("US2 AC2, AC3: a print whose answer got lost is saved once, with its stock", async ({ page, shop }) => {
  const s = await seedOrder(shop);
  await page.goto(`${SHOP}/orders/${s.order}?log=1`);
  await page.getByLabel("Good pieces").fill("10");
  await shop.test("trouble", { lost: true });
  await page.getByRole("button", { name: "Save print" }).click();
  await expect(page.getByText(UNSURE)).toBeVisible();
  await expect(page.getByLabel("Good pieces")).toHaveValue("10");
  await shop.test("trouble");
  await page.getByRole("button", { name: "Save print" }).click();
  await expect(page.getByText("10 of 10").first()).toBeVisible();
  expect((await shop.read("prints", "/prints")).prints).toHaveLength(1);
  expect([await gramsLeft(shop, s.spool), await amountLeft(shop, s.ring), await amountLeft(shop, s.keySwitch)]).toEqual([38_000, 24_000, 1_000]);
});

test("a purchase whose answer got lost is counted once, and buying the same again counts again", async ({ page, shop }) => {
  const id = await seedSupply(shop);
  await page.goto(`${SHOP}/supplies/${id}`);
  const buy = async () => {
    await page.getByLabel("Packs bought").fill("1");
    await page.getByRole("button", { name: "Record purchase" }).click();
  };
  await shop.test("trouble", { lost: true });
  await buy();
  await expect(page.getByText(UNSURE)).toBeVisible();
  await shop.test("trouble");
  await page.getByRole("button", { name: "Record purchase" }).click();
  await expect(page.getByText("200 pcs").first()).toBeVisible();
  expect(await amountLeft(shop, id)).toBe(20_000);
  await buy();
  await expect(page.getByText("300 pcs").first()).toBeVisible();
  expect(await amountLeft(shop, id)).toBe(30_000);
});

test("US2 AC4: two devices use the same spool and both uses count", async ({ page, shop, context }) => {
  const s = await seedOrder(shop);
  const phone = await context.newPage();
  for (const device of [page, phone]) {
    await device.goto(`${SHOP}/orders/${s.order}?log=1`);
    await device.getByLabel("Good pieces").fill("5");
  }
  await Promise.all([page, phone].map((device) => device.getByRole("button", { name: "Save print" }).click()));
  for (const device of [page, phone]) await expect(device).toHaveURL(`${SHOP}/orders/${s.order}`); // the form closes once it is saved
  expect(await gramsLeft(shop, s.spool)).toBe(38_000);
  expect((await shop.read("prints", "/prints")).prints).toHaveLength(2);
});
