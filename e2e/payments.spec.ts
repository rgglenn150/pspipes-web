import { expect, expectNothingCutOff, seedOrder, SHOP, test } from "./setup";

test("US3 AC1 to AC7: down payment, balance, extra, a mistake, and money given back", async ({ page, shop }) => {
  const s = await seedOrder(shop);
  await seedOrder(shop, { title: "Other order" });
  await page.goto(SHOP + `/orders/${s.order}`);
  await expect(page.getByLabel("Amount")).toHaveValue("620");
  await page.getByLabel("Amount").fill("300");
  await page.getByLabel("How (optional)").fill("GCash");
  await page.getByRole("button", { name: "Record payment" }).click();
  await expect(page.getByText("Partly paid, ₱320.00 to go")).toBeVisible();
  const payments = page.getByRole("list", { name: "Payments" }).getByRole("listitem");
  await expect(payments).toHaveText([/Received, GCash.*₱300\.00/]);
  await expectNothingCutOff(page);

  await expect(page.getByLabel("Amount")).toHaveValue("320");
  await page.getByLabel("Amount").fill("400");
  await expect(page.getByText("₱80.00 more than what is owed")).toBeVisible();
  await page.getByRole("button", { name: "Record payment" }).click();
  await expect(page.getByText("Paid, ₱80.00 extra")).toBeVisible();
  await payments.first().getByRole("button", { name: /Cancel/ }).click();
  await page.getByLabel("Reason").fill("typed wrong");
  await page.getByRole("button", { name: "Cancel payment", exact: true }).click();
  await expect(payments.first()).toContainText("Cancelled: typed wrong");
  await expect(page.getByText("Partly paid, ₱320.00 to go")).toBeVisible();

  await page.goto(SHOP + "/orders");
  await expect(page.getByText("₱940.00")).toBeVisible();
  await page.goto(SHOP + `/orders/${s.order}`);
  await page.getByRole("button", { name: "Record payment" }).click();
  await expect(page.getByText("Paid. Price ₱620.00")).toBeVisible();
  await page.goto(SHOP + "/orders?view=unpaid");
  await expect(page.getByRole("list", { name: "Orders" }).getByRole("listitem")).toHaveText([/Other order/]);

  await page.goto(SHOP + `/orders/${s.order}`);
  await page.getByRole("button", { name: "Cancel order" }).click();
  await page.getByRole("button", { name: "Yes, cancel order" }).click();
  await expect(page.getByText("kept from a cancelled order")).toBeVisible();
  await page.getByRole("button", { name: "Given back" }).click();
  await page.getByLabel("Amount").fill("500");
  await page.getByRole("button", { name: "Record money given back" }).click();
  await expect(payments.first()).toHaveText(/Given back.*−₱500\.00/);
  await expect(page.getByText("₱120.00", { exact: true })).toBeVisible();
});
