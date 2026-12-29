"use client";

import { Link } from "@/shop/components/link";
import { useRouter } from "next/navigation";
import { SHOP } from "@/shop/address";
import { useState, useTransition } from "react";
import { logPrintAction } from "@/shop/api/saves";
import { callAction } from "@/shop/components/call-action";
import { Duration } from "@/shop/components/duration";
import { Field } from "@/shop/components/field";
import { Notice } from "@/shop/components/notice";
import { FilamentRows, type SpoolChoice } from "@/shop/components/quotes/filament-rows";
import { SupplyRows, type SupplyChoice } from "@/shop/components/quotes/supply-rows";
import { Section } from "@/shop/components/section";
import { MissingSpools, SlicedFilePicker, type ChosenFile } from "@/shop/components/sliced-file/sliced-file-picker";
import { Button } from "@/shop/components/ui/button";
import { formatAmount, formatGrams } from "@/shop/domain/units";
import type { QuoteDetail } from "@/shop/api/types";
import { fillPrint, followPieces, newPrintValues, readPrint, type PrintFormValues, type TypedOver } from "./print-form-values";

type Props = {
  /** Null for a test print or gift. */
  order: { id: number; quote: Pick<QuoteDetail, "printMinutes" | "filaments" | "supplies">; piecesLeft: number } | null;
  spools: SpoolChoice[];
  supplies: SupplyChoice[];
  today: string;
  /** Where to go after saving or closing. */
  back: string;
};

/** Starts filled in from the quote. Changing the pieces updates the amounts, until the owner types over them. */
export function PrintForm({ order, spools, supplies, today, back }: Props) {
  const router = useRouter();
  const quote = order?.quote ?? null;
  const [requestKey] = useState(() => crypto.randomUUID());
  const [values, setValues] = useState(() => newPrintValues({ today, quote, pieces: order?.piecesLeft ?? 1, spools }));
  const [typed, setTyped] = useState<TypedOver>({ filaments: false, time: false, supplies: false });
  const [tried, setTried] = useState(false);
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set());
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [tooLow, setTooLow] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();

  const change = (changes: Partial<PrintFormValues>, over: Partial<TypedOver> = {}) => {
    const nowTyped = { ...typed, ...over };
    setTyped(nowTyped);
    setValues((all) => {
      const next = { ...all, ...changes };
      return "good" in changes || "failed" in changes ? followPieces(next, quote, nowTyped) : next;
    });
    setServerErrors({});
    setFailure(null);
    setTooLow(null);
  };
  const [from, setFrom] = useState<ChosenFile | null>(null);
  const fillIn = (next: ChosenFile) => {
    setFrom(next);
    setTyped((all) => ({ ...all, filaments: true, time: true }));
    setValues((all) => fillPrint(all, next, spools, from));
    setServerErrors({});
    setFailure(null);
    setTooLow(null);
  };
  const print = readPrint(values, order === null, (id) => supplies.find((s) => s.id === id)?.unit);
  const shown = (name: string) => serverErrors[name] ?? (tried || touched.has(name) ? print.errors[name] : undefined);
  const touch = (name: string) => setTouched((all) => new Set(all).add(name));

  const used = [
    ...spools.map((s) => ({ key: `f${s.id}`, name: s.label, left: s.gramsLeft, used: print.filaments.reduce((sum, f) => (f.spoolId === s.id ? sum + f.grams : sum), 0), show: formatGrams })),
    ...supplies.map((s) => ({ key: `s${s.id}`, name: s.name, left: s.amountLeft, used: print.supplies.reduce((sum, p) => (p.supplyId === s.id ? sum + p.amount : sum), 0), show: (n: number) => formatAmount(n, s.unit) })),
  ].filter((u) => u.used > 0);

  function submit(countIsWrong: boolean) {
    setTried(true);
    if (Object.keys(print.errors).length > 0) return setFailure("Not saved yet. Please check the marked fields.");
    startSaving(async () => {
      const { good, failed, printMinutes, filaments, supplies: parts } = print;
      const result = await callAction(() => logPrintAction({
        requestKey, orderId: order?.id ?? null, title: order ? null : values.title, printedOn: values.printedOn, good, failed, printMinutes, wentWrong: values.wentWrong, filaments, supplies: parts, countIsWrong,
      }));
      if (result.ok) return router.replace(`${SHOP}${back}`, { scroll: false });
      setServerErrors(result.fields ?? {});
      setTooLow(result.error === "count_too_low" ? result.message : null);
      setFailure(result.error === "count_too_low" ? null : result.message);
    });
  }

  if (spools.length === 0) {
    return <Section title="Log a print"><p className="text-sm text-muted-foreground">You need a spool in use first. <Link href="/filament" className="underline underline-offset-2">Go to Filament</Link>.</p></Section>;
  }
  return (
    <Section title="Log a print" description={order ? "Filled in from the quote. Change only what was different." : "For tests, gifts and prints without an order."}>
      <form noValidate className="grid gap-5" onSubmit={(event) => { event.preventDefault(); submit(false); }}>
        {!order && <Field label="What did you print?" placeholder="Test cube" value={values.title} onValueChange={(title) => change({ title })} onBlur={() => touch("title")} error={shown("title")} />}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Field label="Good pieces" inputMode="numeric" value={values.good} onValueChange={(good) => change({ good })} onBlur={() => touch("good")} error={shown("good")} />
          <Field label="Failed pieces" inputMode="numeric" value={values.failed} onValueChange={(failed) => change({ failed })} onBlur={() => touch("failed")} error={shown("failed")} />
          <Field label="Printed on" type="date" max={today} value={values.printedOn} onValueChange={(printedOn) => change({ printedOn })} error={shown("printedOn")} />
        </div>
        {print.failed > 0 && <Field label="What went wrong? (optional)" placeholder="Came off the plate" value={values.wentWrong} onValueChange={(wentWrong) => change({ wentWrong })} error={shown("wentWrong")} />}
        <SlicedFilePicker value={from} onChange={fillIn}>
          {from && <MissingSpools from={from} spoolIds={values.filaments.map((f) => f.spoolId)} />}
        </SlicedFilePicker>
        <div className="grid gap-2">
          <FilamentRows
            rows={values.filaments} spools={spools} gramsName="grams" errorFor={shown} onLeave={touch}
            // Picking another spool keeps following the pieces. Typing grams, or adding or removing a row, does not.
            onChange={(filaments) => change({ filaments }, { filaments: typed.filaments || filaments.length !== values.filaments.length || filaments.some((f, index) => f.grams !== values.filaments[index]?.grams) })}
          />
          <p className="text-xs text-muted-foreground">For the whole print. Use the slicer&apos;s total, which includes color changes.</p>
        </div>
        <Duration
          label="Print time" className="sm:max-w-xs" hours={values.hours} minutes={values.minutes} error={shown("printMinutes")}
          onChange={(hours, minutes) => change({ hours, minutes }, { time: true })} onLeave={() => touch("printMinutes")}
        />
        <div className="grid gap-2">
          <p className="text-sm font-medium">Supplies used</p>
          <SupplyRows rows={values.supplies} choices={supplies} amountLabel="Used" amountName="amount" errorFor={shown} onLeave={touch} onChange={(rows) => change({ supplies: rows }, { supplies: true })} />
        </div>
        {used.length > 0 && (
          <div className="rounded-md bg-muted px-3 py-2.5 text-sm">
            <p className="font-medium">Will be deducted</p>
            <ul aria-label="Will be deducted" className="mt-1 grid gap-0.5">
              {used.map((u) => <li key={u.key} className="wrap-anywhere">{u.name}: {u.show(u.used)}, leaving {u.show(Math.max(u.left - u.used, 0))}</li>)}
            </ul>
          </div>
        )}
        {tooLow && (
          <Notice kind="warning">
            <p>This print used more than the app has recorded. {tooLow}. If the print is right, the count was wrong: it will be corrected, and end at zero.</p>
            <Button type="button" size="sm" variant="outline" className="mt-2" disabled={saving} onClick={() => submit(true)}>Correct the count and log it</Button>
          </Notice>
        )}
        {failure && <Notice kind="error">{failure}</Notice>}
        <div className="flex gap-2">
          <Button type="submit" disabled={saving || tooLow !== null}>{saving ? "Saving…" : "Save print"}</Button>
          <Button asChild variant="ghost"><Link href={back} scroll={false}>Close</Link></Button>
        </div>
      </form>
    </Section>
  );
}
