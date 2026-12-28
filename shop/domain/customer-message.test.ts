import { expect, it } from "vitest";
import { customerMessage } from "./customer-message";

const input = { customer: "Sample Customer", shopName: "Test Shop", title: "Brick stamp", quantity: 2, finalPrice: 123_456, currencySymbol: "₱" };

it("matches the agreed text (US4 AC2)", () => {
  expect(customerMessage(input)).toBe(
    "Hi Sample Customer! Here's your quote from Test Shop:\n\nBrick stamp\nQuantity: 2\nTotal: ₱1,234.56\n\nJust reply here if you'd like to go ahead. Thank you!");
});
it("cannot leak costs or notes, even if handed them (SC-004)", () => {
  const leaky = { ...input, total: 98_765, markupBp: 7_700, notes: "charge more", production: 88_811 };
  const text = customerMessage(leaky);
  for (const secret of ["987.65", "77", "charge more", "888.11", "cost", "markup", "profit"]) expect(text.toLowerCase()).not.toContain(secret);
});
