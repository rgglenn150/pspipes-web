import { divideHalfUp } from "./units";

/** Units are described in units.ts. Grams, print time and packaging are for one piece; design and finishing time are for the whole quote. */
export type QuoteInputs = {
  quantity: number;
  printMinutes: number;
  designMinutes: number;
  finishingMinutes: number;
  packagingPerPiece: number;
};

export type Rates = {
  electricityPerKwh: number;
  printerWatts: number;
  wearPerHour: number;
  failureBp: number;
  markupBp: number;
  timePerHour: number;
  minimumPrice: number;
  roundingStep: number;
};

/** The part of the settings, or of a saved quote, that a quote copies. */
export type CopiedRates = Rates & { currencySymbol: string };

export function pickRates(source: CopiedRates): CopiedRates {
  const { electricityPerKwh, printerWatts, wearPerHour, failureBp, markupBp, timePerHour, minimumPrice, roundingStep, currencySymbol } = source;
  return { electricityPerKwh, printerWatts, wearPerHour, failureBp, markupBp, timePerHour, minimumPrice, roundingStep, currencySymbol };
}

export type FilamentUse = { gramsPerPiece: number; spoolPrice: number; spoolNetWeight: number };

/** Hundredths of a piece or meter for one printed piece, and the pack it comes from. */
export type SupplyUse = { amountPerPiece: number; packPrice: number; packSize: number };

export type Breakdown = {
  /** Cost of each filament, in the order given. */
  filaments: number[];
  filament: number;
  electricity: number;
  wear: number;
  failure: number;
  /** Cost of each supply, in the order given. */
  supplies: number[];
  supply: number;
  packaging: number;
  production: number;
  time: number;
  total: number;
  beforeRounding: number;
  suggested: number;
  minimumUsed: boolean;
};

function toNumber(value: bigint): number {
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError("The price is too large to calculate");
  return Number(value);
}

type Filament = { grams: bigint; spoolPrice: number; spoolNetWeight: number };
type Supply = { amount: bigint; packPrice: number; packSize: number };
type RunningRates = Pick<Rates, "electricityPerKwh" | "printerWatts" | "wearPerHour">;
const sum = (costs: readonly bigint[]) => costs.reduce((total, cost) => total + cost, 0n);

/** The lines that quotes and prints share, for the whole job. Each one is rounded to the centavo. */
function costLines(minutes: bigint, rates: RunningRates, filaments: readonly Filament[], supplies: readonly Supply[]) {
  const filamentCosts = filaments.map((f) => divideHalfUp(f.grams * BigInt(f.spoolPrice), BigInt(f.spoolNetWeight)));
  const supplyCosts = supplies.map((s) => divideHalfUp(s.amount * BigInt(s.packPrice), BigInt(s.packSize)));
  return {
    filamentCosts,
    filament: sum(filamentCosts),
    // minutes × watts ÷ 60 ÷ 1,000 = kWh
    electricity: divideHalfUp(minutes * BigInt(rates.printerWatts) * BigInt(rates.electricityPerKwh), 60_000n),
    wear: divideHalfUp(minutes * BigInt(rates.wearPerHour), 60n),
    supplyCosts,
    supply: sum(supplyCosts),
  };
}

export type PrintCost = { filaments: number[]; filament: number; electricity: number; wear: number; supplies: number[]; supply: number; total: number };

/** What a finished print really cost. There is no failure allowance, because failed prints are logged themselves. */
export function pricePrint(
  minutes: number,
  rates: RunningRates,
  filaments: readonly { grams: number; spoolPrice: number; spoolNetWeight: number }[],
  supplies: readonly { amount: number; packPrice: number; packSize: number }[],
): PrintCost {
  const lines = costLines(BigInt(minutes), rates, filaments.map((f) => ({ ...f, grams: BigInt(f.grams) })), supplies.map((s) => ({ ...s, amount: BigInt(s.amount) })));
  return {
    filaments: lines.filamentCosts.map(toNumber),
    filament: toNumber(lines.filament),
    electricity: toNumber(lines.electricity),
    wear: toNumber(lines.wear),
    supplies: lines.supplyCosts.map(toNumber),
    supply: toNumber(lines.supply),
    total: toNumber(lines.filament + lines.electricity + lines.wear + lines.supply),
  };
}

/**
 * Round each line, add them, mark up the production cost only, add the owner's time,
 * raise to the minimum price if lower, then round up to the step.
 */
export function priceQuote(inputs: QuoteInputs, rates: Rates, filaments: readonly FilamentUse[], supplies: readonly SupplyUse[] = []): Breakdown {
  const quantity = BigInt(inputs.quantity);
  const { filamentCosts, filament, electricity, wear, supplyCosts, supply } = costLines(
    BigInt(inputs.printMinutes) * quantity,
    rates,
    filaments.map((f) => ({ ...f, grams: BigInt(f.gramsPerPiece) * quantity })),
    supplies.map((s) => ({ ...s, amount: BigInt(s.amountPerPiece) * quantity })),
  );
  // Supplies are added after printing, so a failed print does not waste them.
  const failure = divideHalfUp((filament + electricity + wear) * BigInt(rates.failureBp), 10_000n);
  const packaging = BigInt(inputs.packagingPerPiece) * quantity;
  const production = filament + electricity + wear + failure + supply + packaging;
  const time = divideHalfUp(BigInt(inputs.designMinutes + inputs.finishingMinutes) * BigInt(rates.timePerHour), 60n);

  const beforeRounding = production + divideHalfUp(production * BigInt(rates.markupBp), 10_000n) + time;
  const minimum = BigInt(rates.minimumPrice);
  const minimumUsed = beforeRounding < minimum;
  const step = BigInt(rates.roundingStep);
  const base = minimumUsed ? minimum : beforeRounding;
  const suggested = ((base + step - 1n) / step) * step;

  return {
    filaments: filamentCosts.map(toNumber),
    filament: toNumber(filament),
    electricity: toNumber(electricity),
    wear: toNumber(wear),
    failure: toNumber(failure),
    supplies: supplyCosts.map(toNumber),
    supply: toNumber(supply),
    packaging: toNumber(packaging),
    production: toNumber(production),
    time: toNumber(time),
    total: toNumber(production + time),
    beforeRounding: toNumber(beforeRounding),
    suggested: toNumber(suggested),
    minimumUsed,
  };
}

const UNUSUAL_WEIGHT = 500_000; // 5 kg
const UNUSUAL_TIME = 200 * 60; // 200 hours

/** Slips such as 23806 instead of 238.06 g (FR-020). It only asks; it never blocks. */
export const looksUnusual = (gramsPerPiece: number, printMinutes: number) => ({
  weight: gramsPerPiece > UNUSUAL_WEIGHT,
  time: printMinutes > UNUSUAL_TIME,
});
