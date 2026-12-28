import { expect, it } from "vitest";
import { safeNext } from "./address";

it("only ever goes to a page of the shop after signing in", () => {
  for (const good of ["/quotes", "/quotes/12", "/orders?view=unpaid&q=Ana%20B", "/orders/3?log=1", "/"]) expect(safeNext(good)).toBe(good);
  for (const bad of ["https://example.com", "//example.com", "/\\example.com", "/../blog", "/quotes//x", "/sign-in?next=/x", "/sign-out", "quotes", "", undefined, ["/quotes"]]) expect(safeNext(bad)).toBe("/quotes");
});
