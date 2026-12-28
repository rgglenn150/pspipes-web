import type { Breakdown, Rates } from "@/shop/domain/pricing";
import { formatMoney, formatPercent } from "@/shop/domain/units";

function Line({ label, note, amount, strong }: { label: string; note?: string; amount: string; strong?: boolean }) {
  return (
    <div className={strong ? "flex items-baseline justify-between gap-4 border-t pt-2 font-medium" : "flex items-baseline justify-between gap-4"}>
      <dt className="min-w-0 wrap-anywhere">
        {label}
        {note && <span className="block text-xs font-normal text-muted-foreground">{note}</span>}
      </dt>
      <dd className="shrink-0 tabular-nums">{amount}</dd>
    </div>
  );
}

/** Every line that makes up the price, for the whole quote. */
export function PriceBreakdown({ price, rates, symbol, filamentLabels, supplyLabels }: { price: Breakdown; rates: Rates; symbol: string; filamentLabels: string[]; supplyLabels: string[] }) {
  const money = (amount: number) => formatMoney(amount, symbol);
  const markup = price.beforeRounding - price.production - price.time;
  return (
    <div className="grid gap-4">
      <dl aria-label="Price breakdown" className="grid gap-2 text-sm">
        {price.filaments.map((cost, index) => <Line key={index} label="Filament" note={filamentLabels[index]} amount={money(cost)} />)}
        <Line label="Electricity" amount={money(price.electricity)} />
        <Line label="Printer wear" amount={money(price.wear)} />
        <Line label={`Failure allowance (${formatPercent(rates.failureBp)})`} amount={money(price.failure)} />
        {price.supplies.map((cost, index) => <Line key={index} label="Supply" note={supplyLabels[index]} amount={money(cost)} />)}
        <Line label="Packaging" amount={money(price.packaging)} />
        <Line label="Production cost" amount={money(price.production)} strong />
        <Line label="Your time" amount={money(price.time)} />
        <Line label="Total cost" amount={money(price.total)} strong />
        <Line label={`Markup (${formatPercent(rates.markupBp)} of production cost)`} amount={money(markup)} />
        <Line label="Before rounding" amount={money(price.beforeRounding)} strong />
      </dl>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 rounded-md bg-muted px-3 py-2.5">
        <span className="text-sm">Suggested price</span>
        <output aria-label="Suggested price" className="min-w-0 text-2xl font-semibold tabular-nums wrap-anywhere">{money(price.suggested)}</output>
      </div>
      <p className="-mt-2 text-xs text-muted-foreground">
        {price.minimumUsed ? `The calculated price is below your minimum of ${money(rates.minimumPrice)}, so the minimum is used. ` : ""}
        Rounded up to the next {money(rates.roundingStep)}.
      </p>
    </div>
  );
}

/** What the shop keeps on top of paying for the owner's time. */
export function LeftAfterCosts({ left, symbol }: { left: number; symbol: string }) {
  return (
    <p className="flex items-baseline justify-between gap-4 text-sm">
      <span>Left after costs</span>
      <output aria-label="Left after costs" className={left < 0 ? "font-medium text-destructive tabular-nums" : "font-medium tabular-nums"}>{formatMoney(left, symbol)}</output>
    </p>
  );
}
