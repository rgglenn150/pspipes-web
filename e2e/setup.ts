import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { test as base, expect, type Page } from "@playwright/test";
import { SHOP } from "@/shop/address";
import type { NewSpoolInput, NewSupplyInput, OrderDetailsInput, Pages, PrintInput, QuoteInput, Result, SettingsInput, SpoolDetailsInput, SupplyPurchaseInput } from "@/shop/api/types";

export { SHOP };
export const PROXY_SECRET = "only-for-tests-only-for-tests-only-for-tests";
type Servers = { site: string; api: string };

async function start(command: string, args: string[], url: string, options: { cwd?: string; env: Record<string, string> }) {
  const server = spawn(command, args, { cwd: options.cwd, env: { ...process.env, ...options.env, NEXT_TELEMETRY_DISABLED: "1" }, stdio: ["ignore", "ignore", process.env.SHOW_ERRORS ? "inherit" : "ignore"] });
  const stopped = new Promise((resolve) => server.once("exit", resolve));
  for (let i = 0; ; i++) {
    if (await fetch(url).then(() => true, () => false)) break;
    if (i > 150 || server.exitCode !== null) throw new Error(`${command} ${args[0]} did not start`);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return async () => { server.kill(); await stopped; };
}

/** A shop with no records. `save` and `read` ask the backend directly, to prepare and check records. */
export class Shop {
  constructor(readonly url: string, private readonly api: string, readonly token: string) {}
  async test(what: string, body: object = {}) {
    const response = await fetch(`${this.api}/test/${what}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!response.ok) throw new Error(`/test/${what}: ${response.status}`);
  }
  private async ask<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(`${this.api}/api/3d-print-shop${path}`, { ...init, headers: { Authorization: `Bearer ${this.token}`, "Content-Type": "application/json", "Idempotency-Key": randomUUID() } });
    const result = (await response.json()) as Result<T>;
    if (!result.ok) throw new Error(`${path}: ${result.message} ${JSON.stringify(result.fields)}`);
    return result.data;
  }
  read<K extends keyof Pages>(_page: K, path: string) { return this.ask<Pages[K]>(path); }
  /** The way the tool on the owner's Mac asks. */
  byKey(key: string, method: string, path: string, body?: object) {
    return fetch(`${this.api}/api/3d-print-shop/by-key${path}`, { method, headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": randomUUID() }, body: body && JSON.stringify(body) });
  }
  save<T = { id: number }>(method: string, path: string, body: object = {}) { return this.ask<T>(path, { method, body: JSON.stringify(body) }); }
}

export const test = base.extend<{ shop: Shop; onlyLocal: void }, { servers: Servers }>({
  /** One backend and one copy of the site per worker. */
  servers: [
    async ({}, provide, info) => {
      const site = `http://localhost:${3400 + info.parallelIndex}`, api = `http://127.0.0.1:${3500 + info.parallelIndex}`;
      const stopApi = await start(process.env.SHOP_BACKEND_NODE ?? "node", [`${process.cwd()}/e2e/backend.mjs`], api, { cwd: process.env.SHOP_BACKEND_DIR, env: { PORT: String(3500 + info.parallelIndex), SITE_PROXY_SECRET: PROXY_SECRET } });
      const stopSite = await start(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(3400 + info.parallelIndex)], site, { env: { SHOP_API_URL: `${api}/api`, SITE_PROXY_SECRET: PROXY_SECRET } });
      await provide({ site, api });
      await stopSite();
      await fetch(`${api}/test/close`, { method: "POST" });
      await stopApi();
    },
    { scope: "worker" },
  ],
  /** The owner is signed in. access.spec.ts tests the sign-in page itself. */
  shop: [
    async ({ servers, context }, provide) => {
      const { token } = (await (await fetch(`${servers.api}/test/new`, { method: "POST" })).json()) as { token: string };
      await context.addCookies([{ name: "shop_session", value: token, domain: "localhost", path: SHOP, httpOnly: true, secure: true, sameSite: "Lax" }]);
      await provide(new Shop(servers.site, servers.api, token));
    },
    { auto: true },
  ],
  baseURL: async ({ servers }, provide) => provide(servers.site),
  /** Every test also checks that the shop's pages load nothing from elsewhere. */
  onlyLocal: [
    async ({ page }, provide) => {
      const outside: string[] = [];
      page.on("request", (request) => {
        const { protocol, hostname } = new URL(request.url());
        if (protocol.startsWith("http") && hostname !== "localhost") outside.push(request.url());
      });
      await provide();
      expect(outside).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export const saveSettings = (shop: Shop, input: SettingsInput) => shop.save("PATCH", "/settings", input);
export const editSpool = (shop: Shop, id: number, input: SpoolDetailsInput) => shop.save("PUT", `/filament/${id}`, input);
export const correctSpool = (shop: Shop, id: number, input: { gramsLeft: number; reason: string }) => shop.save("POST", `/filament/${id}/correct`, input);
export const archiveSpool = (shop: Shop, id: number) => shop.save("POST", `/filament/${id}/archive`);
export const buySupply = (shop: Shop, id: number, input: SupplyPurchaseInput) => shop.save("POST", `/supplies/${id}/buy`, input);
export const archiveSupply = (shop: Shop, id: number) => shop.save("POST", `/supplies/${id}/archive`);
export const editOrder = (shop: Shop, id: number, input: OrderDetailsInput) => shop.save("PATCH", `/orders/${id}`, input);
export const logPrint = (shop: Shop, input: PrintInput) => shop.save("POST", "/prints", input);
export const gramsLeft = async (shop: Shop, id: number) => (await shop.read("spool", `/filament/${id}`)).spool.gramsLeft;
export const amountLeft = async (shop: Shop, id: number) => (await shop.read("supply", `/supplies/${id}`)).supply.amountLeft;

/** The brick stamp's spool: ₱800 for 1,000 g. */
export const seedSpool = async (shop: Shop, changes: Partial<NewSpoolInput> = {}) =>
  (await shop.save("POST", "/filament", { material: "PLA Basic", color: "Green", brand: null, price: 80_000, netWeight: 100_000, gramsLeft: 100_000, ...changes })).id;

/** A key ring: ₱150 for 100 pieces, all left. */
export const seedSupply = async (shop: Shop, changes: Partial<NewSupplyInput> = {}) =>
  (await shop.save("POST", "/supplies", { name: "Key ring", group: "Keychains", unit: "piece", packPrice: 15_000, packSize: 10_000, amountLeft: null, lowLevel: null, buyingLink: null, ...changes })).id;

/** 003's worked example: 10 clicker keychains for ₱620, with 500 g, 250 key rings and 20 switches in stock. */
export async function seedOrder(shop: Shop, { title = "Clicker keychain", customer = "Sample Customer", accept = true } = {}) {
  const spool = await seedSpool(shop, { gramsLeft: 50_000 });
  const ring = await seedSupply(shop, { amountLeft: 25_000 });
  const keySwitch = await seedSupply(shop, { name: "Switch", group: "Switches", packPrice: 60_000, packSize: 5_000, amountLeft: 2_000 });
  const input: Omit<QuoteInput, "id"> = {
    customer: { name: customer, contactLink: null }, title, notes: null, quantity: 10, printMinutes: 45, designMinutes: 0, finishingMinutes: 0, packagingPerPiece: 0,
    filaments: [{ spoolId: spool, gramsPerPiece: 1_200 }], supplies: [{ supplyId: ring, amountPerPiece: 100 }, { supplyId: keySwitch, amountPerPiece: 100 }], finalPrice: null, rates: "current",
  };
  const quote = (await shop.save("POST", "/quotes", input)).id;
  if (accept) await shop.save("POST", `/quotes/${quote}/status`, { status: "accepted" });
  return { spool, ring, keySwitch, quote, order: (await shop.read("quote", `/quotes/${quote}`)).order?.id ?? 0 };
}

export const line = (page: Page, label: string | RegExp) =>
  page.getByLabel("Price breakdown").locator("div").filter({ has: page.locator("dt", { hasText: label }) }).locator("dd");

export async function enterStamp(page: Page) {
  await page.getByLabel("Grams").fill("238.06");
  const time = page.getByRole("group", { name: "Print time" });
  await time.getByLabel("Hours").fill("6");
  await time.getByLabel("Minutes").fill("44");
}

export async function saveQuote(page: Page, { customer = "Sample Customer", title = "Brick stamp" } = {}) {
  await page.getByRole("textbox", { name: "Customer" }).fill(customer);
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Save quote" }).click();
  await expect(page).toHaveURL(/\/quotes\/\d+$/);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
}

export async function expectNothingCutOff(page: Page) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(extra, "the page scrolls sideways").toBeLessThanOrEqual(0);
}
