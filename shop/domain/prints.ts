type Quoted = {
  printMinutes: number;
  filaments: readonly { spoolId: number; gramsPerPiece: number }[];
  supplies: readonly { supplyId: number; amountPerPiece: number }[];
};
export type SuggestedPrint = { printMinutes: number; filaments: { spoolId: number; grams: number }[]; supplies: { supplyId: number; amount: number }[] };

/** What a print should have used, going by its quote. A failed piece wastes filament and time, but no supplies were attached to it yet. */
export function suggestPrint(quote: Quoted, good: number, failed: number): SuggestedPrint {
  const pieces = good + failed;
  return {
    printMinutes: quote.printMinutes * pieces,
    filaments: quote.filaments.map((f) => ({ spoolId: f.spoolId, grams: f.gramsPerPiece * pieces })),
    supplies: good === 0 ? [] : quote.supplies.map((s) => ({ supplyId: s.supplyId, amount: s.amountPerPiece * good })),
  };
}
