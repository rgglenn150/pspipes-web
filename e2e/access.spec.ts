import type { Page } from "@playwright/test";
import { enterStamp, expect, expectNothingCutOff, saveSettings, seedSpool, SHOP, test } from "./setup";

const OWNER = ["owner@example.com", "owner-test-password"] as const, RIDER = ["rider@example.com", "rider-test-password"] as const;
const PAGES = ["", "/quotes", "/quotes/new", "/quotes/1", "/orders", "/orders/1", "/orders/prints", "/orders/prints/1", "/filament", "/filament/1", "/supplies", "/supplies/1", "/settings", "/no-such-page"];

/** Each test is its own visitor, as if behind Vercel, so the tests don't use up each other's tries. */
let visitors = 0;
const newVisitor = (page: Page, worker: number) => page.setExtraHTTPHeaders({ "x-real-ip": `203.0.${worker}.${++visitors}` });
async function signIn(page: Page, email: string, password: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test.beforeEach(async ({ page, context }, info) => {
  await context.clearCookies();
  await newVisitor(page, info.parallelIndex);
});

test("AC1: signed out, every page is only the sign-in page", async ({ page, shop, request }) => {
  await saveSettings(shop, { shopName: "Hidden Name" });
  for (const address of PAGES) {
    await page.goto(SHOP + address);
    await expect(page).toHaveURL(/\/3D-Print-Shop\/sign-in/);
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await expect(page.getByRole("link")).toHaveCount(0);
    expect(await page.content()).not.toContain("Hidden Name");
    // Also when a program asks for the page's data only
    const data = await request.get(SHOP + address, { headers: { RSC: "1" } });
    expect(await data.text()).not.toContain("Hidden Name");
  }
  await expectNothingCutOff(page);
});

test("AC2: signing in opens the page that was asked for", async ({ page, shop, context }) => {
  await seedSpool(shop);
  await page.goto(`${SHOP}/filament?view=archived`);
  await signIn(page, ...OWNER);
  await expect(page).toHaveURL(`${SHOP}/filament?view=archived`);
  await expect(page.getByText("No archived spools")).toBeVisible();

  const [cookie] = await context.cookies();
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax", path: SHOP });
  expect(cookie!.expires - Date.now() / 1000).toBeGreaterThan(29 * 24 * 3600);
  expect(await page.content()).not.toContain(cookie!.value);
  expect(await page.evaluate(() => document.cookie)).toBe("");
});

test("signing in never leads to another site", async ({ page }) => {
  for (const next of ["https://example.com", "//example.com", "/\\example.com", "/sign-out"]) {
    await page.context().clearCookies();
    await page.goto(`${SHOP}/sign-in?${new URLSearchParams({ next })}`);
    await signIn(page, ...OWNER);
    await expect(page).toHaveURL(`${SHOP}/quotes`);
  }
});

test("AC3: another motoclub account sees that it has no access", async ({ page, context }) => {
  await page.goto(`${SHOP}/quotes`);
  await signIn(page, ...RIDER);
  await expect(page.getByText("This account doesn't have access to the shop.")).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveValue(RIDER[0]);
  await expect(page.getByLabel("Password")).toHaveValue("");
  expect(await context.cookies()).toEqual([]);
  await expectNothingCutOff(page);
});

test("AC5: an account taken off the list is refused, for reading and for saving", async ({ page, shop }) => {
  await page.goto(`${SHOP}/settings`);
  await signIn(page, ...OWNER);
  await page.getByLabel("Shop name").fill("Not saved");
  await shop.test("remove-access");
  await page.getByRole("button", { name: "Save shop details" }).click();
  await expect(page.getByText("This account doesn't have access to the shop.")).toBeVisible();
  await page.goto(`${SHOP}/settings`);
  await expect(page).toHaveURL(`${SHOP}/sign-in?why=no-access`);
  await expect(page.getByText("This account doesn't have access to the shop.")).toBeVisible();
});

test("AC6: a wrong email and a wrong password look the same", async ({ page }) => {
  await page.goto(`${SHOP}/sign-in`);
  for (const [email, password] of [[OWNER[0], "wrong"], ["nobody@example.com", "wrong"]] as const) {
    await signIn(page, email, password);
    await expect(page.getByText("Wrong email or password.")).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveValue(email);
  }
});

test("AC7: after 10 wrong tries a visitor has to wait, and other visitors don't", async ({ page }, info) => {
  await page.goto(`${SHOP}/sign-in`);
  for (let i = 0; i < 10; i++) {
    await signIn(page, `nobody${i}@example.com`, "wrong");
    await expect(page.getByText("Wrong email or password.")).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveValue(`nobody${i}@example.com`);
  }
  await signIn(page, ...OWNER);
  await expect(page.getByText("Too many tries. Please wait 15 minutes and try again.")).toBeVisible();
  await newVisitor(page, info.parallelIndex);
  await signIn(page, ...OWNER);
  await expect(page).toHaveURL(`${SHOP}/quotes`);
});

test("AC8: signing out needs the password again, also with the Back button", async ({ page, context }) => {
  await page.goto(`${SHOP}/settings`);
  await signIn(page, ...OWNER);
  await expect(page.getByLabel("Shop name")).toBeVisible();
  await page.getByRole("button", { name: "Sign out on this device" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  expect(await context.cookies()).toEqual([]);
  await page.goBack();
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByLabel("Shop name")).toBeHidden();
});

test("a sign-in that ends while a form is open keeps what was typed", async ({ page, shop, context }) => {
  await seedSpool(shop);
  await page.goto(`${SHOP}/quotes/new`);
  await signIn(page, ...OWNER);
  await enterStamp(page);
  await page.getByRole("textbox", { name: "Customer" }).fill("Sample Customer");
  await page.getByLabel("Title").fill("Brick stamp");
  await context.clearCookies();
  await page.getByRole("button", { name: "Save quote" }).click();
  await expect(page.getByText("You're signed out, so nothing was saved.")).toBeVisible();
  await expectNothingCutOff(page);

  const other = await context.newPage();
  await other.goto(`${SHOP}/quotes`);
  await signIn(other, ...OWNER);
  await expect(other.getByText("Make your first quote")).toBeVisible();
  await expect(page.getByLabel("Title")).toHaveValue("Brick stamp");
  await page.getByRole("button", { name: "Save quote" }).click();
  await expect(page.getByText("Q-0001")).toBeVisible();
});

test("signing in while the backend is away says so", async ({ page, shop }) => {
  await page.goto(`${SHOP}/sign-in`);
  await shop.test("trouble", { down: "/" });
  await signIn(page, ...OWNER);
  await expect(page.getByText("The shop can't be reached right now. Please try again.")).toBeVisible();
});
