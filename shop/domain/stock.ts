import { formatGrams } from "./units";

export const gramsLeft = (changes: readonly number[]) => changes.reduce((sum, change) => sum + change, 0);

export const isLow = (left: number, lowLevel: number) => left < lowLevel;

/** These checks return what is wrong, or null when all is well. */
export function checkOpening(left: number, netWeight: number): string | null {
  if (left <= 0) return "Enter more than 0 g";
  if (left > netWeight) return `Can't be more than the full spool (${formatGrams(netWeight)})`;
  return null;
}

export const checkDetails = (netWeight: number, left: number): string | null =>
  netWeight < left ? `Can't be less than the ${formatGrams(left)} still on the spool` : null;

export function checkCorrection(input: { newLeft: number; left: number; netWeight: number }):
  | { ok: true; change: number }
  | { ok: false; message: string } {
  const { newLeft, left, netWeight } = input;
  if (newLeft < 0) return { ok: false, message: "Can't be below zero" };
  if (newLeft > netWeight) return { ok: false, message: `Can't be more than the full spool (${formatGrams(netWeight)})` };
  if (newLeft === left) return { ok: false, message: "That is already the recorded weight" };
  return { ok: true, change: newLeft - left };
}

type Need = { id: number; perPiece: number };
type Missing = { needed: number; left: number; short: number };

/** Something picked twice is counted once, with its amounts added together. */
function findMissing(needs: readonly Need[], quantity: number, leftById: ReadonlyMap<number, number>): (Missing & { id: number })[] {
  const needed = new Map<number, number>();
  for (const need of needs) needed.set(need.id, (needed.get(need.id) ?? 0) + need.perPiece * quantity);
  return [...needed].flatMap(([id, amount]) => {
    const left = leftById.get(id) ?? 0;
    return amount > left ? [{ id, needed: amount, left, short: amount - left }] : [];
  });
}

export type Shortage = Missing & { spoolId: number };
export const findShortages = (
  filaments: readonly { spoolId: number; gramsPerPiece: number }[],
  quantity: number,
  leftBySpool: ReadonlyMap<number, number>,
): Shortage[] =>
  findMissing(filaments.map((f) => ({ id: f.spoolId, perPiece: f.gramsPerPiece })), quantity, leftBySpool).map(({ id, ...missing }) => ({ spoolId: id, ...missing }));

export type SupplyShortage = Missing & { supplyId: number };
export const findSupplyShortages = (
  supplies: readonly { supplyId: number; amountPerPiece: number }[],
  quantity: number,
  leftBySupply: ReadonlyMap<number, number>,
): SupplyShortage[] =>
  findMissing(supplies.map((s) => ({ id: s.supplyId, perPiece: s.amountPerPiece })), quantity, leftBySupply).map(({ id, ...missing }) => ({ supplyId: id, ...missing }));

export const spoolLabel = (spool: { material: string; color: string; brand: string | null }) =>
  `${spool.material}, ${spool.color}${spool.brand ? ` (${spool.brand})` : ""}`;
