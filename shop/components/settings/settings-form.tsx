"use client";

import { useState, useTransition } from "react";
import { saveSettingsAction } from "@/shop/api/saves";
import { callAction } from "@/shop/components/call-action";
import { Field } from "@/shop/components/field";
import { Notice } from "@/shop/components/notice";
import { Section } from "@/shop/components/section";
import { Button } from "@/shop/components/ui/button";
import { parseGrams, parseKilowatts, parseMoney, parsePercent, plainNumber, type Parsed } from "@/shop/domain/units";
import type { Settings } from "@/shop/api/types";
import type { SettingsInput } from "@/shop/api/types";

const KINDS = {
  money: { parse: parseMoney, places: 2 },
  percent: { parse: parsePercent, places: 2 },
  kilowatts: { parse: parseKilowatts, places: 3 },
  grams: { parse: parseGrams, places: 2 },
} satisfies Record<string, { parse: (text: string) => Parsed; places: number }>;

type RateName = Exclude<keyof SettingsInput, "shopName" | "currencySymbol">;
type RateField = { name: RateName; label: string; kind: keyof typeof KINDS; per?: string; hint: string };

const rateFields = (printerName: string): RateField[] => [
  { name: "electricityPerKwh", label: "Electricity", kind: "money", per: "per kWh", hint: "From your electric bill" },
  { name: "printerWatts", label: `Printer power (${printerName})`, kind: "kilowatts", per: "kW", hint: "Average while printing. A plug-in power meter can measure it" },
  { name: "wearPerHour", label: "Printer wear", kind: "money", per: "per hour", hint: "Printer price and repairs, spread over the hours it lasts" },
  { name: "failureBp", label: "Failure allowance", kind: "percent", per: "%", hint: "Extra to cover prints that fail" },
  { name: "markupBp", label: "Markup", kind: "percent", per: "%", hint: "Added to the production cost, not to your time" },
  { name: "timePerHour", label: "Your time", kind: "money", per: "per hour", hint: "For design and finishing work" },
  { name: "minimumPrice", label: "Minimum price", kind: "money", hint: "No quote is suggested below this" },
  { name: "roundingStep", label: "Round price up to", kind: "money", hint: "10 turns 541 into 550" },
  { name: "packagingPerPiece", label: "Packaging per piece", kind: "money", hint: "Filled in on new quotes. You can change it in each one" },
  { name: "lowStockLevel", label: "Low-stock level", kind: "grams", per: "g", hint: "Spools with less than this are marked low" },
];

function useSave() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [saving, startSaving] = useTransition();
  const save = (input: SettingsInput) =>
    startSaving(async () => {
      const result = await callAction(() => saveSettingsAction(input));
      setErrors(result.ok ? {} : (result.fields ?? {}));
      setNotice(result.ok ? { kind: "success", text: "Saved. New quotes will use this." } : { kind: "error", text: result.message });
    });
  const refuse = (found: Record<string, string>) => {
    setErrors(found);
    setNotice({ kind: "error", text: "Nothing was saved. Please check the marked fields." });
  };
  return { errors, notice, saving, save, refuse, clearNotice: () => setNotice(null) };
}

export function ShopForm({ settings }: { settings: Settings }) {
  const [shopName, setShopName] = useState(settings.shopName);
  const [currencySymbol, setCurrencySymbol] = useState(settings.currencySymbol);
  const { errors, notice, saving, save, clearNotice } = useSave();
  return (
    <Section title="Shop">
      <form noValidate className="grid gap-4" onChange={clearNotice} onSubmit={(event) => { event.preventDefault(); save({ shopName, currencySymbol }); }}>
        <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
          <Field label="Shop name" value={shopName} onValueChange={setShopName} error={errors.shopName} hint="Shown in the message to your customer" />
          <Field label="Currency symbol" value={currencySymbol} onValueChange={setCurrencySymbol} error={errors.currencySymbol} />
        </div>
        {notice && <Notice kind={notice.kind}>{notice.text}</Notice>}
        <Button type="submit" disabled={saving} className="justify-self-start">{saving ? "Saving…" : "Save shop details"}</Button>
      </form>
    </Section>
  );
}

export function RatesForm({ settings }: { settings: Settings }) {
  const fields = rateFields(settings.printerName);
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.name, plainNumber(settings[f.name], KINDS[f.kind].places)])));
  const { errors, notice, saving, save, refuse, clearNotice } = useSave();
  const toCheck = settings.ratesToCheck.length;

  function submit() {
    const input: SettingsInput = {};
    const found: Record<string, string> = {};
    for (const f of fields) {
      const parsed = KINDS[f.kind].parse(values[f.name] ?? "");
      if (parsed.ok) input[f.name] = parsed.value;
      else found[f.name] = parsed.message;
    }
    if (Object.keys(found).length > 0) refuse(found);
    else save(input);
  }

  return (
    <Section title="Rates" description="Saved quotes keep the rates they were made with. Changes here affect new quotes only.">
      <form noValidate className="grid gap-5" onChange={clearNotice} onSubmit={(event) => { event.preventDefault(); submit(); }}>
        <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
          {fields.map((f) => (
            <Field
              key={f.name}
              label={f.label}
              value={values[f.name] ?? ""}
              onValueChange={(value) => setValues((all) => ({ ...all, [f.name]: value }))}
              inputMode="decimal"
              prefix={f.kind === "money" ? settings.currencySymbol : undefined}
              suffix={f.per}
              hint={f.hint}
              mark={settings.ratesToCheck.includes(f.name) ? "check this" : undefined}
              error={errors[f.name]}
            />
          ))}
        </div>
        {toCheck > 0 && (
          <Notice kind="warning">
            {toCheck === 1 ? "The rate marked “check this” is a guess." : `The ${toCheck} rates marked “check this” are guesses.`} Look at each one before you save. Saving confirms them all.
          </Notice>
        )}
        {notice && <Notice kind={notice.kind}>{notice.text}</Notice>}
        <Button type="submit" disabled={saving} className="justify-self-start">{saving ? "Saving…" : "Save rates"}</Button>
      </form>
    </Section>
  );
}
