"use client";

import { useRouter } from "next/navigation";
import { SHOP } from "@/shop/address";
import { useId, useState, useTransition } from "react";
import { saveQuoteAction } from "@/shop/api/saves";
import { callAction } from "@/shop/components/call-action";
import { Duration } from "@/shop/components/duration";
import { Field } from "@/shop/components/field";
import { Notice } from "@/shop/components/notice";
import { Section } from "@/shop/components/section";
import { MissingSpools, SlicedFilePicker, type ChosenFile } from "@/shop/components/sliced-file/sliced-file-picker";
import { Button } from "@/shop/components/ui/button";
import { Label } from "@/shop/components/ui/label";
import { Textarea } from "@/shop/components/ui/textarea";
import { looksUnusual, pickRates, priceQuote, type Breakdown, type CopiedRates } from "@/shop/domain/pricing";
import { totalOf } from "@/shop/domain/sliced-file";
import { findShortages, findSupplyShortages } from "@/shop/domain/stock";
import { formatAmount, formatDuration, formatGrams, formatMoney, parseWhole } from "@/shop/domain/units";
import type { QuoteDetail } from "@/shop/api/types";
import { CustomerPicker } from "./customer-picker";
import { FilamentRows, type SpoolChoice } from "./filament-rows";
import { LeftAfterCosts, PriceBreakdown } from "./price-breakdown";
import { QuoteActions } from "./quote-actions";
import { fillQuote, newQuoteValues, readQuote, savedQuoteValues, type QuoteFormValues, type QuoteSource } from "./quote-form-values";
import { SupplyRows, type SupplyChoice } from "./supply-rows";

type Props = {
  spools: SpoolChoice[];
  supplies: SupplyChoice[];
  currentRates: CopiedRates;
  defaultPackaging: number;
  /** The saved quote being edited, with the message for its customer. */
  saved?: { quote: QuoteDetail; message: string };
};

/** Remounts the form after each save, so it always starts from what is stored. */
export function QuoteEditor(props: Props) {
  const [justSaved, setJustSaved] = useState(false);
  const [from, setFrom] = useState<QuoteSource | null>(null);
  return <QuoteForm key={props.saved?.quote.updatedAt.getTime() ?? "new"} {...props} justSaved={justSaved} setJustSaved={setJustSaved} from={from} setFrom={setFrom} />;
}

function QuoteForm({ spools, supplies: supplyChoices, currentRates, defaultPackaging, saved, justSaved, setJustSaved, from, setFrom }: Props & { justSaved: boolean; setJustSaved: (value: boolean) => void; from: QuoteSource | null; setFrom: (value: QuoteSource) => void }) {
  const router = useRouter();
  const notesId = useId();
  const quote = saved?.quote;
  const [start] = useState<QuoteFormValues>(() =>
    quote ? savedQuoteValues(quote) : newQuoteValues({ spoolId: spools.length === 1 ? spools[0]?.id : undefined, packaging: defaultPackaging }),
  );
  const [values, setValues] = useState(start);
  const [useCurrent, setUseCurrent] = useState(!quote);
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set());
  const [tried, setTried] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();

  const set = (changes: Partial<QuoteFormValues>) => {
    setValues((all) => ({ ...all, ...changes }));
    setServerErrors({});
    setFailure(null);
    setJustSaved(false);
  };
  const fillIn = (next: QuoteSource) => {
    setFrom(next);
    setValues((all) => fillQuote(all, next, spools, from));
    setServerErrors({});
    setFailure(null);
    setJustSaved(false);
  };
  /** The number of objects is only the first suggestion for the pieces: one object can hold several. */
  const chooseFile = (chosen: ChosenFile) => fillIn({ ...chosen, pieces: String(Math.max(1, totalOf(chosen.file.plates, chosen.plates).objects)) });
  const pieces = from && parseWhole(from.pieces);
  const unsaved = !saved || useCurrent || JSON.stringify(values) !== JSON.stringify(start);

  // What this quote is priced with: its own copied rates, or the shop's current ones.
  const rates = quote && !useCurrent ? pickRates(quote) : currentRates;
  const symbol = rates.currencySymbol;
  const priceOf = (spoolId: number) => {
    const copied = useCurrent ? undefined : quote?.filaments.find((f) => f.spoolId === spoolId);
    if (copied) return { label: copied.spoolLabel, spoolPrice: copied.spoolPrice, spoolNetWeight: copied.spoolNetWeight };
    const spool = spools.find((s) => s.id === spoolId);
    return spool && { label: spool.label, spoolPrice: spool.price, spoolNetWeight: spool.netWeight };
  };

  const packOf = (supplyId: number) =>
    (useCurrent ? undefined : quote?.supplies.find((s) => s.supplyId === supplyId)) ?? supplyChoices.find((s) => s.id === supplyId);

  const { errors, inputs, filaments, supplies, finalPrice } = readQuote(values, (id) => packOf(id)?.unit);
  const uses = filaments?.flatMap((f) => { const p = priceOf(f.spoolId); return p ? [{ ...f, ...p }] : []; }) ?? [];
  const parts = supplies?.flatMap((s) => {
    const pack = packOf(s.supplyId);
    return pack ? [{ ...s, name: pack.name, packPrice: pack.packPrice, packSize: pack.packSize }] : [];
  }) ?? [];
  let price: Breakdown | null = null;
  let tooLarge = false;
  if (inputs && uses.length > 0) {
    try {
      price = priceQuote(inputs, rates, uses, parts);
    } catch {
      tooLarge = true;
    }
  }
  const shown = (name: string) => serverErrors[name] ?? (tried || touched.has(name) ? errors[name] : undefined);
  const touch = (name: string) => () => setTouched((all) => new Set(all).add(name));

  const left = price && (finalPrice ?? price.suggested) - price.total;
  const shortages = inputs && filaments ? findShortages(filaments, inputs.quantity, new Map(spools.map((s) => [s.id, s.gramsLeft]))) : [];
  const missingSupplies = inputs && supplies ? findSupplyShortages(supplies, inputs.quantity, new Map(supplyChoices.map((s) => [s.id, s.amountLeft]))) : [];
  const unusual = [
    ...(filaments ?? []).filter((f) => looksUnusual(f.gramsPerPiece, 0).weight).map((f) => `${formatGrams(f.gramsPerPiece)} for one piece`),
    ...(inputs && looksUnusual(0, inputs.printMinutes).time ? [`${formatDuration(inputs.printMinutes)} for one piece`] : []),
  ];

  function submit() {
    setTried(true);
    if (Object.keys(errors).length > 0 || !inputs || !filaments || !supplies || tooLarge) {
      setFailure("Not saved yet. Please check the marked fields.");
      return;
    }
    startSaving(async () => {
      const result = await callAction(() =>
        saveQuoteAction({
          id: quote?.id ?? null,
          customer: values.customerId === null ? { name: values.customerName, contactLink: values.contactLink } : { id: values.customerId },
          title: values.title, notes: values.notes, ...inputs, filaments, supplies, finalPrice, rates: useCurrent ? "current" : "keep",
        }),
      );
      if (!result.ok) {
        setServerErrors(result.fields ?? {});
        setFailure(result.message);
      } else if (quote) {
        setJustSaved(true);
      } else {
        router.push(`${SHOP}/quotes/${result.data.id}`);
      }
    });
  }

  return (
    <>
      {saved && quote && <QuoteActions id={quote.id} status={quote.status} message={saved.message} unsaved={unsaved} />}
      <form noValidate onSubmit={(event) => { event.preventDefault(); submit(); }} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="grid min-w-0 gap-5">
          <Section title="Print" description="Copy these from the slicer, or choose the sliced file. They are for one piece.">
            <SlicedFilePicker value={from} onChange={chooseFile}>
              <Field
                label="Pieces this file makes" inputMode="numeric" className="sm:max-w-xs" value={from?.pieces ?? ""} onValueChange={(typed) => from && fillIn({ ...from, pieces: typed })}
                error={pieces?.ok === false ? pieces.message : pieces?.value === 0 ? "Enter at least 1" : undefined} hint="Not how many the customer wants. That is Quantity, below."
              />
              {from && <MissingSpools from={from} spoolIds={values.filaments.map((f) => f.spoolId)} />}
            </SlicedFilePicker>
            <FilamentRows rows={values.filaments} spools={spools} gramsName="gramsPerPiece" errorFor={shown} onChange={(filaments) => set({ filaments })} onLeave={(name) => touch(name)()} />
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Duration
                label="Print time" className="col-span-2" hours={values.hours} minutes={values.minutes} error={shown("printMinutes")}
                onChange={(hours, minutes) => set({ hours, minutes })} onLeave={touch("printMinutes")}
              />
              <Field label="Quantity" inputMode="numeric" value={values.quantity} onValueChange={(quantity) => set({ quantity })} onBlur={touch("quantity")} error={shown("quantity")} />
            </div>
          </Section>

          <Section title="Supplies" description="Key rings, magnets and other parts for one piece. Skip this if there are none.">
            <SupplyRows rows={values.supplies} choices={supplyChoices} errorFor={shown} onChange={(rows) => set({ supplies: rows })} onLeave={(name) => touch(name)()} />
          </Section>

          <Section title="Your work and packaging" description="Design and finishing are counted once for the whole quote. Leave blank if there is none.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Duration
                label="Design time" hours={values.designHours} minutes={values.designMinutes} error={shown("designMinutes")}
                onChange={(designHours, designMinutes) => set({ designHours, designMinutes })} onLeave={touch("designMinutes")}
              />
              <Duration
                label="Finishing time" hours={values.finishingHours} minutes={values.finishingMinutes} error={shown("finishingMinutes")}
                onChange={(finishingHours, finishingMinutes) => set({ finishingHours, finishingMinutes })} onLeave={touch("finishingMinutes")}
              />
              <Field
                label="Packaging per piece" inputMode="decimal" prefix={symbol} value={values.packaging}
                onValueChange={(packaging) => set({ packaging })} onBlur={touch("packagingPerPiece")} error={shown("packagingPerPiece")} hint="Leave out anything you added as a supply"
              />
            </div>
          </Section>

          <Section title="Who it's for" description="Needed only to save the quote.">
            <CustomerPicker
              value={values} onChange={set}
              errors={{ ...(shown("customer.name") && { "customer.name": shown("customer.name")! }), ...(shown("customer.contactLink") && { "customer.contactLink": shown("customer.contactLink")! }) }}
            />
            <Field label="Title" placeholder="What are you making?" value={values.title} onValueChange={(title) => set({ title })} error={shown("title")} />
            <div className="grid gap-1.5">
              <Label htmlFor={notesId}>Notes (optional)</Label>
              <Textarea id={notesId} value={values.notes} onChange={(event) => set({ notes: event.target.value })} maxLength={2_000} className="bg-card" />
              <p className="text-xs text-muted-foreground">Only you see these.</p>
            </div>
          </Section>
        </div>

        <div className="grid gap-4 lg:sticky lg:top-8">
          <Section title="Price">
            {price ? (
              <PriceBreakdown price={price} rates={rates} symbol={symbol} filamentLabels={uses.map((f) => f.label)} supplyLabels={parts.map((s) => s.name)} />
            ) : (
              <p className="text-sm text-muted-foreground">
                {tooLarge ? "These numbers are too large to calculate. Check the grams, time and quantity." : "Pick a spool, then enter its grams and the print time to see the price."}
              </p>
            )}
            {unusual.length > 0 && <Notice kind="warning">{unusual.join(" and ")}. Is that right?</Notice>}
            {shortages.map((s) => (
              <Notice key={s.spoolId} kind="warning">
                {spools.find((spool) => spool.id === s.spoolId)?.label} is {formatGrams(s.short)} short. This needs {formatGrams(s.needed)} and {formatGrams(s.left)} is left. You can still save.
              </Notice>
            ))}
            {missingSupplies.map((s) => {
              const supply = supplyChoices.find((c) => c.id === s.supplyId);
              return supply && (
                <Notice key={s.supplyId} kind="warning">
                  {supply.name}: {formatAmount(s.short, supply.unit)} missing. This needs {formatAmount(s.needed, supply.unit)} and you have {formatAmount(s.left, supply.unit)}. You can still save.
                </Notice>
              );
            })}
            <Field
              label="Final price" inputMode="decimal" prefix={symbol} value={values.finalPrice} placeholder={price ? formatMoney(price.suggested, "") : ""}
              onValueChange={(text) => set({ finalPrice: text })} onBlur={touch("finalPrice")} error={shown("finalPrice")} hint="For the whole quote. Leave blank to use the suggested price"
            />
            {left !== null && !errors.finalPrice && <LeftAfterCosts left={left} symbol={symbol} />}
            {left !== null && left < 0 && !errors.finalPrice && <Notice kind="warning">This price is {formatMoney(-left, symbol)} below what it costs you.</Notice>}
            {quote && (
              <div className="grid justify-items-start gap-2 border-t pt-4 text-sm">
                <p className="text-muted-foreground">{useCurrent ? "Priced with your current rates and prices." : "Priced with the rates saved in this quote."}</p>
                <Button type="button" size="sm" variant="outline" onClick={() => { setUseCurrent(!useCurrent); setJustSaved(false); }}>
                  {useCurrent ? "Keep saved rates" : "Use current rates"}
                </Button>
              </div>
            )}
          </Section>
          {failure && <Notice kind="error">{failure}</Notice>}
          {justSaved && !unsaved && <Notice kind="success">Changes saved.</Notice>}
          <Button type="submit" size="lg" disabled={saving || (saved && !unsaved)}>{saving ? "Saving…" : quote ? "Save changes" : "Save quote"}</Button>
        </div>
      </form>
    </>
  );
}
