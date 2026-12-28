"use client";

import { cn } from "cn";
import { useState, useTransition } from "react";
import { buySupplyAction, correctSupplyAction, recordUseAction } from "@/shop/api/saves";
import { callAction } from "@/shop/components/call-action";
import { Field } from "@/shop/components/field";
import { Notice } from "@/shop/components/notice";
import { Section } from "@/shop/components/section";
import { Button } from "@/shop/components/ui/button";
import { costLabel, purchaseChange } from "@/shop/domain/supplies";
import { formatAmount, parseAmount, parseMoney, parseWhole, plainNumber, type Parsed, type SupplyUnit } from "@/shop/domain/units";
import type { Result } from "@/shop/api/types";

type Props = { id: number; unit: SupplyUnit; packSize: number; packPrice: number; currencySymbol: string };
const KINDS = [{ kind: "buy", label: "Bought" }, { kind: "use", label: "Used" }, { kind: "count", label: "Correct the count" }] as const;
type Kind = (typeof KINDS)[number]["kind"];

export function SupplyMovements({ id, unit, packSize, packPrice, currencySymbol }: Props) {
  const [kind, setKind] = useState<Kind>("buy");
  const pack = { packs: "1", packSize: plainNumber(packSize, 2), packPrice: plainNumber(packPrice, 2) };
  const [values, setValues] = useState({ ...pack, amount: "", amountLeft: "", reason: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [saving, startSaving] = useTransition();
  const field = (name: keyof typeof values) => ({
    value: values[name],
    onValueChange: (value: string) => { setValues((all) => ({ ...all, [name]: value })); setNotice(null); },
    error: errors[name],
  });
  const short = unit === "piece" ? "pcs" : "m";
  const bought = { packs: parseWhole(values.packs), packSize: parseAmount(values.packSize, unit), packPrice: parseMoney(values.packPrice) };

  function choose(next: Kind) {
    setKind(next);
    setErrors({});
    setNotice(null);
    // The pack may have been edited on this page since the form was filled in.
    setValues({ ...pack, amount: "", amountLeft: "", reason: "" });
  }

  function submit() {
    const found: Record<string, string> = {};
    const read = (name: string, parsed: Parsed) => {
      if (parsed.ok) return parsed.value;
      found[name] = parsed.message;
      return 0;
    };
    let action: () => Promise<Result<null>>;
    if (kind === "buy") {
      const input = { packs: read("packs", bought.packs), packSize: read("packSize", bought.packSize), packPrice: read("packPrice", bought.packPrice) };
      action = () => buySupplyAction(id, input);
    } else if (kind === "use") {
      const input = { amount: read("amount", parseAmount(values.amount, unit)), reason: values.reason };
      action = () => recordUseAction(id, input);
    } else {
      const input = { amountLeft: read("amountLeft", parseAmount(values.amountLeft, unit)), reason: values.reason };
      action = () => correctSupplyAction(id, input);
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    startSaving(async () => {
      const result = await callAction(action);
      setErrors(result.ok ? {} : (result.fields ?? {}));
      setNotice(result.ok ? { kind: "success", text: "Recorded." } : result.fields ? null : { kind: "error", text: result.message });
      if (result.ok) setValues((all) => ({ ...all, packs: "1", amount: "", amountLeft: "", reason: "" }));
    });
  }

  return (
    <Section title="Record a change">
      <div role="group" aria-label="What happened" className="grid grid-cols-3 gap-1 rounded-md bg-muted p-1">
        {KINDS.map((option) => (
          <button
            key={option.kind} type="button" aria-pressed={kind === option.kind} onClick={() => choose(option.kind)}
            className={cn("rounded-sm px-2 py-1.5 text-sm text-muted-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", kind === option.kind && "bg-card font-medium text-foreground shadow-xs")}
          >
            {option.label}
          </button>
        ))}
      </div>
      <form noValidate className="grid gap-4" onSubmit={(event) => { event.preventDefault(); submit(); }}>
        {kind === "buy" ? (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Packs bought" inputMode="numeric" {...field("packs")} />
              <Field label={unit === "piece" ? "Pieces per pack" : "Meters per pack"} inputMode="decimal" suffix={short} {...field("packSize")} />
              <Field label="Paid per pack" inputMode="decimal" prefix={currencySymbol} {...field("packPrice")} />
            </div>
            {bought.packs.ok && bought.packSize.ok && bought.packPrice.ok && bought.packSize.value > 0 && (
              <p className="text-sm">
                Adds <strong className="font-semibold">{formatAmount(purchaseChange(bought.packs.value, bought.packSize.value), unit)}</strong>. New quotes will use{" "}
                <strong className="font-semibold">{costLabel({ packPrice: bought.packPrice.value, packSize: bought.packSize.value, unit }, currencySymbol)}</strong>.
              </p>
            )}
          </>
        ) : (
          <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
            {kind === "use" ? (
              <Field key="use" label="How many" inputMode="decimal" suffix={short} {...field("amount")} />
            ) : (
              <Field key="count" label="You have now" inputMode="decimal" suffix={short} {...field("amountLeft")} />
            )}
            <Field label="Reason" placeholder={kind === "use" ? "Order for a friend" : "Counted them"} {...field("reason")} />
          </div>
        )}
        {kind === "use" && <p className="text-xs text-muted-foreground">Logged prints are already deducted. Record only what was used for something else.</p>}
        {notice && <Notice kind={notice.kind}>{notice.text}</Notice>}
        <Button type="submit" disabled={saving} className="justify-self-start">
          {saving ? "Saving…" : kind === "buy" ? "Record purchase" : kind === "use" ? "Record use" : "Save count"}
        </Button>
      </form>
    </Section>
  );
}
