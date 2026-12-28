import { expect, SHOP, test } from "./setup";

const PUBLIC = ["/", "/blog", "/privacy-policy", "/terms-of-service", "/coming-soon", "/robots.txt", "/sitemap.xml"];

test("the public pages don't mention the shop", async ({ request }) => {
  for (const address of PUBLIC) {
    const response = await request.get(address);
    expect(response.status(), address).toBe(200);
    expect((await response.text()).toLowerCase(), address).not.toContain("3d-print-shop");
    expect(response.headers()["x-robots-tag"], address).toBeUndefined();
  }
});

test("an unknown address still shows the site's own not-found page", async ({ request }) => {
  for (const address of ["/no-such-page", "/a/b/c", "/3D-Print-Shop-x"]) {
    const response = await request.get(address);
    expect(response.status(), address).toBe(404);
    expect(await response.text(), address).toContain("<footer");
  }
});

test("shop pages ask search engines and other sites to stay out", async ({ request }) => {
  for (const address of ["", "/quotes", "/sign-in", "/no-such-page"]) {
    const response = await request.get(SHOP + address, { maxRedirects: 0 });
    expect(response.headers()).toMatchObject({ "x-robots-tag": "noindex, nofollow", "x-frame-options": "DENY", "referrer-policy": "same-origin" });
    expect(response.headers()["cache-control"]).toMatch(/no-store|no-cache/);
  }
});

test("any spelling of the address opens the shop", async ({ page }) => {
  for (const [typed, opened] of [["/3d-print-shop", `${SHOP}/quotes`], ["/3D-PRINT-SHOP/orders?view=unpaid", `${SHOP}/orders?view=unpaid`]] as const) {
    await page.goto(typed);
    await expect(page).toHaveURL(opened);
  }
});
