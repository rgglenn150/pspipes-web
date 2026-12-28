import { editOrder, expect, expectNothingCutOff, seedOrder, seedSpool, SHOP, test } from "./setup";

test("US1 AC1, AC3, AC5, AC10, AC12: accept, undo, accept again, set a due date, delete a mistake", async ({ page, shop }) => {
  const s = await seedOrder(shop, { accept: false });
  await page.goto(SHOP + "/orders");
  await expect(page.getByText("No orders yet")).toBeVisible();
  await page.goto(SHOP + `/quotes/${s.quote}`);
  await page.getByRole("button", { name: "Accepted" }).click();
  await expect(page.getByRole("link", { name: /Open order O-0001/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Delete/ })).toBeHidden();
  await expectNothingCutOff(page);

  await page.getByRole("button", { name: "Undo accepted" }).click();
  await expect(page.getByRole("button", { name: "Mark as sent" })).toBeVisible(); // a draft again
  await expect(page.getByLabel("Suggested price")).toHaveText("₱620.00");
  await page.goto(SHOP + "/orders");
  await expect(page.getByText("No orders yet")).toBeVisible();

  await page.goto(SHOP + `/quotes/${s.quote}`);
  await page.getByRole("button", { name: "Mark as sent" }).click();
  await page.getByRole("button", { name: "Accepted" }).click();
  await page.getByRole("link", { name: /Open order/ }).click();
  await expect(page.getByRole("heading", { name: "Clicker keychain" })).toBeVisible();
  await expect(page.getByText("Sample Customer")).toBeVisible();
  await expect(page.getByText("0 of 10")).toBeVisible();
  await expect(page.getByText("Unpaid, ₱620.00 to go")).toBeVisible();
  await page.getByLabel("Due date").fill("2027-01-05");
  await page.getByLabel("Notes").fill("Red ribbon");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByText("Due 5 Jan 2027")).toBeVisible();
  await expectNothingCutOff(page);
  await page.goto(SHOP + "/orders");
  await expect(page.getByRole("list", { name: "Orders" }).getByRole("listitem")).toHaveText([/Clicker keychain.*Due 5 Jan 2027.*0 of 10 printed/]);

  await page.goto(SHOP + `/quotes/${s.quote}`);
  await page.getByRole("button", { name: "Undo accepted" }).click();
  await page.getByRole("button", { name: "Declined" }).click();
  await page.getByRole("button", { name: "Undo declined" }).click();
  await expect(page.getByRole("button", { name: "Declined" })).toBeVisible(); // sent again
  await page.getByRole("button", { name: "Delete quote" }).click();
  await expect(page.getByText("This can't be undone")).toBeVisible();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("Make your first quote")).toBeVisible();
});

test("US1 AC2: a quote accepted before orders existed offers to create one", async ({ page, shop }) => {
  const s = await seedOrder(shop);
  await shop.test("clear", { collection: "orders" });
  await page.goto(SHOP + `/quotes/${s.quote}`);
  await page.getByRole("button", { name: "Create order" }).click();
  await expect(page.getByRole("link", { name: /Open order/ })).toBeVisible();
});

test("US1 AC4, AC6 to AC8: list order, late, stages, cancel, reopen, search", async ({ page, shop }) => {
  const none = await seedOrder(shop, { title: "No date" }), late = await seedOrder(shop, { title: "Late one", customer: "Ana Sample" }), later = await seedOrder(shop, { title: "Later one" });
  await editOrder(shop, late.order, { dueDate: "2020-01-01", notes: null });
  await editOrder(shop, later.order, { dueDate: "2099-01-01", notes: null });
  await page.goto(SHOP + "/orders");
  const items = page.getByRole("list", { name: "Orders" }).getByRole("listitem");
  await expect(items).toHaveText([/Late one.*Late/, /Later one/, /No date/]);
  await expect(page.getByText("₱1,860.00")).toBeVisible(); // still owed
  await page.getByLabel("Search customer or title").fill("ana");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(items).toHaveText([/Late one/]);

  await page.goto(SHOP + `/orders/${none.order}`);
  const stage = page.getByRole("group", { name: "Stage" });
  await stage.getByRole("button", { name: "Ready" }).click();
  await page.getByRole("button", { name: "Continue without it" }).click();
  await expect(stage.getByRole("button", { name: "Ready" })).toHaveAttribute("aria-pressed", "true");
  await stage.getByRole("button", { name: "Delivered" }).click(); // asks again (FR-021)
  await page.getByRole("button", { name: "Continue without it" }).click();
  await expect(stage.getByRole("button", { name: "Delivered" })).toHaveAttribute("aria-pressed", "true");
  await stage.getByRole("button", { name: "To do" }).click(); // marked by mistake
  await expect(stage.getByRole("button", { name: "To do" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Cancel order" }).click();
  await page.getByRole("button", { name: "Yes, cancel order" }).click();
  await expect(page.getByText("This order is cancelled")).toBeVisible();
  await expect(page.getByRole("link", { name: "Log a print" })).toBeHidden();
  await page.goto(SHOP + "/orders");
  await expect(items).toHaveCount(2);
  await page.getByRole("link", { name: "Cancelled" }).click();
  await expect(items).toHaveCount(1);
  await items.getByRole("link").click();
  await page.getByRole("button", { name: "Reopen order" }).click();
  await expect(stage).toBeVisible();
});

test("an accepted quote's message stays the same and shows no costs (FR-019)", async ({ page, shop }) => {
  const s = await seedOrder(shop, { accept: false });
  await seedSpool(shop);
  const copy = async () => {
    await page.getByRole("button", { name: "Copy for Messenger" }).click();
    await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
    return page.evaluate(() => navigator.clipboard.readText());
  };
  await page.goto(SHOP + `/quotes/${s.quote}`);
  const before = await copy();
  await page.getByRole("button", { name: "Accepted" }).click();
  await expect(page.getByRole("link", { name: /Open order/ })).toBeVisible();
  await page.reload();
  expect(await copy()).toBe(before);
  expect(before).not.toMatch(/308|cost|order/i);
});
