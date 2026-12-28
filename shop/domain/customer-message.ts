import { formatMoney } from "./units";

/** Takes only what the customer may see, so costs and notes cannot slip in. */
export function customerMessage(quote: {
  customer: string;
  shopName: string;
  title: string;
  quantity: number;
  finalPrice: number;
  currencySymbol: string;
}): string {
  return [
    `Hi ${quote.customer}! Here's your quote from ${quote.shopName}:`,
    "",
    quote.title,
    `Quantity: ${quote.quantity}`,
    `Total: ${formatMoney(quote.finalPrice, quote.currencySymbol)}`,
    "",
    "Just reply here if you'd like to go ahead. Thank you!",
  ].join("\n");
}
