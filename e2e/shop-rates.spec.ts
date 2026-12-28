import { enterStamp, expect, expectNothingCutOff, line, seedSpool, SHOP, test } from "./setup";

test("US2 AC1, AC2, AC4: starting rates, a changed rate, and the reminder", async ({ page, shop }) => {
  await seedSpool(shop);
  await page.goto(SHOP + "/quotes/new");
  await expect(page.getByText("5 rates are still guesses")).toBeVisible();
  await page.getByRole("link", { name: "Check your rates" }).click();

  const starting: [string, string][] = [["Electricity", "17"], ["Printer power (P1S)", "0.13"], ["Printer wear", "6"], ["Failure allowance", "10"], ["Markup", "100"], ["Your time", "150"], ["Minimum price", "100"], ["Round price up to", "10"], ["Packaging per piece", "0"], ["Low-stock level", "200"]];
  for (const [label, value] of starting) await expect(page.getByLabel(label, { exact: true })).toHaveValue(value);
  await expect(page.getByText("check this", { exact: true })).toHaveCount(5);
  await expectNothingCutOff(page);

  await page.getByLabel("Electricity").fill("20");
  await page.getByRole("button", { name: "Save rates" }).click();
  await expect(page.getByText("Saved. New quotes will use this.")).toBeVisible();
  await expect(page.getByText("check this", { exact: true })).toHaveCount(0);

  await page.goto(SHOP + "/quotes/new");
  await expect(page.getByRole("heading", { name: "New quote" })).toBeVisible();
  await expect(page.getByText("still guesses")).toBeHidden();
  await enterStamp(page);
  await expect(line(page, "Electricity")).toHaveText("₱17.51");
});

test("US2 AC3: bad rates are not saved", async ({ page, shop }) => {
  await page.goto(SHOP + "/settings");
  await page.getByLabel("Electricity").fill("-5");
  await page.getByLabel("Markup").fill("lots");
  await page.getByLabel("Failure allowance").fill("150");
  await page.getByRole("button", { name: "Save rates" }).click();
  await expect(page.getByText("Can't be below zero")).toBeVisible();
  await expect(page.getByText("Enter a number")).toBeVisible();
  await page.getByLabel("Electricity").fill("17");
  await page.getByLabel("Markup").fill("100");
  await page.getByRole("button", { name: "Save rates" }).click();
  await expect(page.getByText("Can't be more than 100%")).toBeVisible(); // this one is refused by the server
  expect((await shop.read("settings", "/settings")).settings).toMatchObject({ electricityPerKwh: 1_700, markupBp: 10_000, failureBp: 1_000, ratesToCheck: { length: 5 } });
});

test("the shop's name appears in the menu, and saving it leaves the reminders", async ({ page }) => {
  await page.goto(SHOP + "/settings");
  await page.getByLabel("Shop name").fill("Test Shop");
  await page.getByRole("button", { name: "Save shop details" }).click();
  await expect(page.getByText("Test Shop").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText("check this", { exact: true })).toHaveCount(5);
});
