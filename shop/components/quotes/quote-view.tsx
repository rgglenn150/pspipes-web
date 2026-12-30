import { Section } from "@/shop/components/section";
import { MaterialBadge } from "@/shop/components/filament/filament-visuals";
import type { Breakdown } from "@/shop/domain/pricing";
import { formatAmount, formatDuration, formatGrams, formatMoney } from "@/shop/domain/units";
import type { QuoteDetail } from "@/shop/api/types";
import { LeftAfterCosts, PriceBreakdown } from "./price-breakdown";
import { QuoteActions } from "./quote-actions";

/** A decided quote: readable and copyable, with the numbers exactly as they were saved. */
export function QuoteView({ quote, message, order }: { quote: QuoteDetail; message: string; order: { id: number; empty: boolean } | null }) {
  const price: Breakdown = {
    filaments: quote.filaments.map((f) => f.cost), filament: quote.filamentCost, electricity: quote.electricityCost, wear: quote.wearCost, failure: quote.failureCost,
    supplies: quote.supplies.map((s) => s.cost), supply: quote.suppliesCost,
    packaging: quote.packagingCost, production: quote.productionCost, time: quote.timeCost, total: quote.totalCost, beforeRounding: quote.beforeRounding,
    suggested: quote.suggestedPrice, minimumUsed: quote.minimumUsed,
  };
  const facts: [string, React.ReactNode][] = [
    ["Customer", quote.customer.name],
    ...(quote.customer.contactLink ? [["Contact", <a key="link" href={quote.customer.contactLink} target="_blank" rel="noreferrer" className="underline underline-offset-2">{quote.customer.contactLink}</a>] as [string, React.ReactNode]] : []),
    ["Quantity", quote.quantity],
    ...quote.filaments.map((f): [string, React.ReactNode] => ["Filament",
      <span key={f.spoolId} className="flex flex-wrap items-center gap-2">
        <MaterialBadge material={f.spoolLabel} />
        {`${f.spoolLabel}, ${formatGrams(f.gramsPerPiece)} per piece`}
      </span>
    ]),
    ...quote.supplies.map((s): [string, React.ReactNode] => ["Supply", `${s.name}, ${formatAmount(s.amountPerPiece, s.unit)} per piece`]),
    ["Print time", `${formatDuration(quote.printMinutes)} per piece`],
    ["Design time", formatDuration(quote.designMinutes)],
    ["Finishing time", formatDuration(quote.finishingMinutes)],
    ...(quote.notes ? [["Notes", <span key="notes" className="whitespace-pre-wrap">{quote.notes}</span>] as [string, React.ReactNode]] : []),
  ];
  return (
    <>
      <QuoteActions id={quote.id} status={quote.status} message={message} order={order} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <Section title="Details" description={`This quote was ${quote.status}, so it can't be changed.`}>
          <dl className="grid gap-3 text-sm">
            {facts.map(([label, value], index) => (
              <div key={index} className="grid gap-0.5 sm:grid-cols-[9rem_1fr]"><dt className="text-muted-foreground">{label}</dt><dd className="min-w-0 wrap-anywhere">{value}</dd></div>
            ))}
          </dl>
        </Section>
        <Section title="Price">
          <PriceBreakdown price={price} rates={quote} symbol={quote.currencySymbol} filamentLabels={quote.filaments.map((f) => f.spoolLabel)} supplyLabels={quote.supplies.map((s) => s.name)} />
          <p className="flex items-baseline justify-between gap-4 font-medium"><span>Final price</span><span className="tabular-nums">{formatMoney(quote.finalPrice, quote.currencySymbol)}</span></p>
          <LeftAfterCosts left={quote.finalPrice - quote.totalCost} symbol={quote.currencySymbol} />
        </Section>
      </div>
    </>
  );
}
