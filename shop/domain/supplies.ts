import { costOfOne, formatAmount, formatMoney, type SupplyUnit } from "./units";

// Amounts are hundredths of a piece or meter. Unlike a spool, there can be more than one pack.
type Change = { ok: true; change: number } | { ok: false; message: string };

/** These checks return what is wrong, or null when all is well. */
export const checkFirstCount = (left: number): string | null => (left <= 0 ? "Enter more than 0" : null);
export const checkWhole = (amount: number, unit: SupplyUnit): string | null => (unit === "piece" && amount % 100 !== 0 ? "Use a whole number" : null);

export const purchaseChange = (packs: number, packSize: number) => packs * packSize;

export function checkUse({ amount, left, unit }: { amount: number; left: number; unit: SupplyUnit }): Change {
  if (amount <= 0) return { ok: false, message: "Enter more than 0" };
  if (amount > left) return { ok: false, message: `Only ${formatAmount(left, unit)} ${left === 100 && unit === "piece" ? "is" : "are"} left` };
  return { ok: true, change: -amount };
}

export function checkCount(counted: number, left: number): Change {
  if (counted < 0) return { ok: false, message: "Can't be below zero" };
  if (counted === left) return { ok: false, message: "That is already the recorded amount" };
  return { ok: true, change: counted - left };
}

/** Groups that differ only in capitals are one group, shown as first written. Items without a group come last. */
export function groupSupplies<T extends { group: string | null }>(items: readonly T[]): { group: string | null; items: T[] }[] {
  const groups = new Map<string, { group: string | null; items: T[] }>();
  for (const item of items) {
    const key = item.group?.toLocaleLowerCase("en") ?? "";
    const found = groups.get(key);
    if (found) found.items.push(item);
    else groups.set(key, { group: item.group, items: [item] });
  }
  return [...groups].sort(([a], [b]) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b, "en"))).map(([, group]) => group);
}

export const costLabel = (supply: { packPrice: number; packSize: number; unit: SupplyUnit }, currencySymbol: string) =>
  `${formatMoney(costOfOne(supply.packPrice, supply.packSize), currencySymbol)} ${supply.unit === "piece" ? "each" : "per meter"}`;
