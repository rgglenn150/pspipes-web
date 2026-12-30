import { enterStamp, expect, expectNothingCutOff, saveQuote, seedOrder, seedSpool, seedSupply, SHOP, test } from "./setup";

test("every page explains itself when empty", async ({ page }) => {
  const pages: [string, string][] = [["/quotes", "Make your first quote"], ["/quotes/new", "Add a spool first"], ["/filament", "Add your first spool"], ["/filament?view=archived", "No archived spools"], ["/supplies", "Add your first supply"], ["/supplies?view=archived", "No archived supplies"], ["/supplies/99", "Nothing here"], ["/orders", "No orders yet"], ["/orders/prints", "No prints logged yet"], ["/orders/prints?show=failed", "No failed prints"], ["/orders/prints?log=1", "You need a spool in use first"], ["/orders/99", "Nothing here"], ["/orders/prints/99", "Nothing here"], ["/history", "Nothing has happened yet"], ["/history?area=payments", "Nothing here yet"], ["/settings", "Shop name"], ["/quotes/99", "Nothing here"], ["/filament/x", "Nothing here"]];
  for (const [address, text] of pages) {
    await page.goto(SHOP + address);
    await expect(page.getByText(text)).toBeVisible();
    await expectNothingCutOff(page);
  }
});

test("long names and large amounts are not cut off", async ({ page, shop }) => {
  const id = await seedSpool(shop, { material: "Superlongmaterialnamewithoutanyspacesatall", color: "Iridescentblueandgreenandpurple", brand: "Averylongbrandnamewithoutspaces", price: 99_999_999 });
  await page.goto(SHOP + "/quotes/new");
  await enterStamp(page);
  await page.getByLabel("Quantity").fill("9999");
  await expect(page.getByLabel("Suggested price")).toBeVisible();
  await expectNothingCutOff(page);
  await saveQuote(page, { customer: "C".repeat(120), title: "T".repeat(120) });
  await expectNothingCutOff(page);
  await page.getByRole("button", { name: "Accepted" }).click();
  await expect(page.getByText("can't be changed")).toBeVisible();
  await expectNothingCutOff(page);
  for (const address of ["/quotes", "/filament", `/filament/${id}`]) {
    await page.goto(SHOP + address);
    await expect(page.getByRole("heading").first()).toBeVisible();
    await expectNothingCutOff(page);
  }
});

test("a slow page shows that it is loading", async ({ page }) => {
  await page.goto(SHOP + "/quotes");
  await page.waitForLoadState("networkidle");
  for (const [name, title] of [["Orders", "No orders yet"], ["Filament", "Add your first spool"], ["Supplies", "Add your first supply"], ["History", "Nothing has happened yet"], ["Settings", "Shop name"], ["Quotes", "Make your first quote"]] as const) {
    let release = () => {};
    const held = new Promise<void>((resolve) => { release = resolve; });
    await page.route(/_rsc=/, async (route) => { await held; await route.continue(); });
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name, exact: true }).filter({ visible: true }).click();
    await expect(page.getByText("Loading…")).toBeAttached();
    await expectNothingCutOff(page);
    release();
    await expect(page.getByText(title)).toBeVisible();
    await page.unroute(/_rsc=/);
  }
});

test("a page that fails says so and can be tried again", async ({ page, shop }) => {
  for (const [address, path, back] of [["/quotes", "/quotes", "Make your first quote"], ["/filament", "/filament", "Add your first spool"], ["/quotes/new", "/quotes/form", "Add a spool first"], ["/supplies", "/supplies", "Add your first supply"], ["/orders", "/orders", "No orders yet"], ["/orders/prints", "/prints", "No prints logged yet"], ["/history", "/history", "Nothing has happened yet"], ["/settings", "/settings", "Shop name"]] as const) {
    await shop.test("trouble", { down: path });
    await page.goto(SHOP + address);
    await expect(page.getByText("This page couldn't be opened")).toBeVisible();
    await expectNothingCutOff(page);
    await shop.test("trouble");
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByText(back)).toBeVisible();
  }
});

test("when the backend is away, the shop says so and comes back", async ({ page, shop }) => {
  await shop.test("trouble", { down: "/" });
  await page.goto(SHOP + "/quotes");
  await expect(page.getByText("The shop can't be reached right now")).toBeVisible();
  await expectNothingCutOff(page);
  await shop.test("trouble");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Make your first quote")).toBeVisible();
});

test("long supply names and large amounts are not cut off", async ({ page, shop }) => {
  await seedSpool(shop);
  const id = await seedSupply(shop, { name: "S".repeat(80), group: "G".repeat(40), packPrice: 999_999_999, packSize: 100, amountLeft: 99_999_900, lowLevel: 100_000_000, buyingLink: "https://example.com/" + "x".repeat(300) });
  for (const address of ["/supplies", `/supplies/${id}`]) {
    await page.goto(SHOP + address);
    await expect(page.getByText("S".repeat(80))).toBeVisible();
    await expectNothingCutOff(page);
  }
  await page.goto(SHOP + "/quotes/new");
  await enterStamp(page);
  await page.getByRole("button", { name: "Add a supply" }).click();
  await page.getByLabel("Supply 1", { exact: true }).selectOption(String(id));
  await page.getByLabel("Quantity").fill("999");
  await expectNothingCutOff(page);
});

test("orders and prints with long names are not cut off", async ({ page, shop }) => {
  const s = await seedOrder(shop, { title: "T".repeat(120), customer: "C".repeat(120) });
  await page.goto(SHOP + `/orders/${s.order}?log=1`);
  await expectNothingCutOff(page);
  await page.getByLabel("Good pieces").fill("100");
  await page.getByLabel("Failed pieces").fill("1");
  await page.getByLabel("What went wrong").fill("W".repeat(200));
  await page.getByRole("button", { name: "Save print" }).click();
  await expect(page.getByText(/A full spool holds/)).toBeVisible();
  await expectNothingCutOff(page);
  await page.getByLabel("Grams").fill("999");
  await page.getByRole("button", { name: "Save print" }).click();
  await expect(page.getByText(/used more than the app has recorded/)).toBeVisible();
  await expectNothingCutOff(page);
  await page.getByRole("button", { name: "Correct the count and log it" }).click();
  await expect(page.getByText("100 of 10")).toBeVisible();
  for (const address of [`/orders/${s.order}`, "/orders", "/orders/prints", "/orders/prints/1", "/history", `/supplies/${s.ring}`, `/filament/${s.spool}`]) {
    await page.goto(SHOP + address);
    await expect(page.getByRole("heading").first()).toBeVisible();
    await expectNothingCutOff(page);
  }
});
