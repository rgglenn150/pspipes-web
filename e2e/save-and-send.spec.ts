import { archiveSpool, editSpool, enterStamp, expect, expectNothingCutOff, line, saveQuote, saveSettings, seedSpool, SHOP, test } from "./setup";

test("US4 AC1, AC2, AC8, AC5: save, copy, send, accept, then locked", async ({ page, shop }) => {
  await saveSettings(shop, { shopName: "Test Shop" });
  await seedSpool(shop);
  await page.goto(SHOP + "/quotes/new");
  await enterStamp(page);
  await page.getByLabel("Notes").fill("secret note");
  await saveQuote(page);
  await expect(page.getByText("Q-0001")).toBeVisible();
  await expectNothingCutOff(page);

  await page.getByRole("button", { name: "Copy for Messenger" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toBe("Hi Sample Customer! Here's your quote from Test Shop:\n\nBrick stamp\nQuantity: 1\nTotal: ₱550.00\n\nJust reply here if you'd like to go ahead. Thank you!");

  await page.getByRole("button", { name: "Mark as sent" }).click();
  await expect(page.getByRole("button", { name: "Mark as sent" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Delete quote" })).toBeVisible(); // 003 FR-023 replaces US4 AC9, second half
  await expect(page.getByRole("button", { name: "Declined" })).toBeVisible();
  await page.getByRole("button", { name: "Accepted" }).click();

  await expect(page.getByText("This quote was accepted, so it can't be changed.")).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Accepted", exact: true })).toBeHidden();
  await expect(line(page, "Total cost")).toHaveText("₱270.30");
  await expect(page.getByRole("button", { name: /Copy for Messenger|Copied/ })).toBeEnabled();
  await expectNothingCutOff(page);

  await page.goto(SHOP + "/quotes");
  await expect(page.getByRole("link", { name: /Brick stamp/ })).toContainText("Q-0001");
});

test("US4 AC3, AC4 and US3 AC5: an old quote keeps its rates and its archived spool until asked", async ({ page, shop }) => {
  const id = await seedSpool(shop);
  await page.goto(SHOP + "/quotes/new");
  await enterStamp(page);
  await saveQuote(page);
  await saveSettings(shop, { electricityPerKwh: 5_000, markupBp: 20_000 });
  await editSpool(shop, id, { material: "PLA Basic", color: "Green", colorHex: null, brand: null, price: 160_000, netWeight: 100_000 });
  await archiveSpool(shop, id);

  await page.reload();
  await expect(line(page, "Total cost")).toHaveText("₱270.30");
  await expect(page.getByLabel("Suggested price")).toHaveText("₱550.00");
  await expect(page.getByLabel("Filament").locator("option:checked")).toHaveText(/Green.*archived/);

  await page.getByLabel("Title").fill("Better title");
  await expect(page.getByRole("button", { name: "Copy for Messenger" })).toBeDisabled();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Better title" })).toBeVisible();
  await expect(line(page, "Total cost")).toHaveText("₱270.30");

  await page.getByRole("button", { name: "Use current rates" }).click();
  await expect(line(page, "Filament")).toHaveText("₱380.90");
  await page.getByRole("button", { name: "Keep saved rates" }).click();
  await expect(line(page, "Filament")).toHaveText("₱190.45");
  await page.getByRole("button", { name: "Use current rates" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  await page.reload();
  await expect(line(page, "Filament")).toHaveText("₱380.90");
});

test("US4 AC6, AC7: suggested customers, search and filter", async ({ page, shop }) => {
  await seedSpool(shop);
  await page.goto(SHOP + "/quotes/new");
  await enterStamp(page);
  await page.getByLabel("Contact link").fill("https://example.com/ana");
  await saveQuote(page, { customer: "Ana Sample", title: "Vase" });
  await page.getByRole("button", { name: "Mark as sent" }).click();
  await expect(page.getByText("Sent", { exact: true })).toBeVisible();

  await page.goto(SHOP + "/quotes/new");
  await enterStamp(page);
  await page.getByRole("textbox", { name: "Customer" }).fill("ana");
  await page.getByRole("list", { name: "Saved customers" }).getByRole("button", { name: /Ana Sample/ }).click();
  await expect(page.getByLabel("Contact link")).toHaveValue("https://example.com/ana");
  await expectNothingCutOff(page);
  await page.getByLabel("Title").fill("Hook");
  await page.getByRole("button", { name: "Save quote" }).click();
  await expect(page.getByRole("heading", { name: "Hook" })).toBeVisible();
  expect((await shop.read("me", "/customers?search=a") as unknown as { customers: unknown[] }).customers).toHaveLength(1);

  await page.goto(SHOP + "/quotes");
  const titles = page.getByRole("list", { name: "Quotes" }).getByRole("listitem");
  await expect(titles).toHaveText([/Hook/, /Vase/]);
  await page.getByLabel("Search customer or title").fill("vas");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(titles).toHaveText([/Vase/]);
  await page.getByRole("link", { name: "Draft", exact: true }).click();
  await expect(page.getByText("No quotes match")).toBeVisible();
  await page.getByRole("link", { name: "Show all quotes" }).click();
  await page.getByRole("link", { name: "Sent", exact: true }).click();
  await expect(titles).toHaveText([/Vase/]);
});

test("US4 AC9: a draft is deleted only after confirming", async ({ page, shop }) => {
  await seedSpool(shop);
  await page.goto(SHOP + "/quotes/new");
  await enterStamp(page);
  await saveQuote(page);
  await page.getByRole("button", { name: "Delete draft" }).click();
  await page.getByRole("button", { name: "Keep it" }).click();
  await page.getByRole("button", { name: "Delete draft" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("Make your first quote")).toBeVisible();
});

test("saving names what is missing, and entries stay when saving fails", async ({ page, shop }) => {
  await seedSpool(shop);
  await page.goto(SHOP + "/quotes/new");
  await enterStamp(page);
  await page.getByRole("button", { name: "Save quote" }).click();
  await expect(page.getByText("Enter the customer's name")).toBeVisible();
  await expect(page.getByText("Enter a title")).toBeVisible();
  await page.getByRole("textbox", { name: "Customer" }).fill("Sample Customer");
  await page.getByLabel("Title").fill("Brick stamp");
  await page.getByLabel("Contact link").fill("not a link");
  await page.getByRole("button", { name: "Save quote" }).click();
  await expect(page.getByText("Use a full link that starts with https://")).toBeVisible();
  await page.getByLabel("Contact link").fill("");

  await shop.test("trouble", { down: "/quotes" });
  await page.getByRole("button", { name: "Save quote" }).click();
  await expect(page.getByText("can't be reached right now")).toBeVisible();
  await expect(page.getByLabel("Title")).toHaveValue("Brick stamp");
  await expect(page.getByLabel("Grams")).toHaveValue("238.06");
  await shop.test("trouble");

  await page.route("**/quotes/new", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
  const stopped = page.waitForEvent("requestfailed"); // the message of the try before is still on the page
  await page.getByRole("button", { name: "Save quote" }).click();
  await stopped;
  await expect(page.getByText("can't be reached right now")).toBeVisible();
  await expect(page.getByLabel("Title")).toHaveValue("Brick stamp");
  await page.unroute("**/quotes/new");
  await page.getByRole("button", { name: "Save quote" }).click();
  await expect(page.getByText("Q-0001")).toBeVisible();
});

test("a blocked clipboard shows the message as text to select", async ({ page, shop }) => {
  await page.addInitScript(() => { navigator.clipboard.writeText = () => Promise.reject(new Error("blocked")); });
  await seedSpool(shop);
  await page.goto(SHOP + "/quotes/new");
  await enterStamp(page);
  await saveQuote(page);
  await page.getByRole("button", { name: "Copy for Messenger" }).click();
  await expect(page.getByLabel(/Your browser blocked copying/)).toHaveValue(/Total: ₱550\.00/);
});
