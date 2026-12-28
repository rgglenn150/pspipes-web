"use client";

import { useId, useState, useTransition } from "react";
import { addSupplyAction, editSupplyAction } from "@/shop/api/saves";
import { callAction } from "@/shop/components/call-action";
import { Field } from "@/shop/components/field";
import { Notice } from "@/shop/components/notice";
import { Button } from "@/shop/components/ui/button";
import { Label } from "@/shop/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/shop/components/ui/native-select";
import { costLabel } from "@/shop/domain/supplies";
import { parseAmount, parseMoney, plainNumber, type Parsed, type SupplyUnit } from "@/shop/domain/units";
import type { Supply } from "@/shop/api/types";

type Props = { currencySymbol: string; groups: string[]; supply?: Supply; onSaved?: () => void; onCancel?: () => void };

/** Adds a supply, or edits the given one. The unit and the amount left are only asked for when adding. */
export function SupplyForm({ currencySymbol, groups, supply, onSaved, onCancel }: Props) {
  const groupList = useId();
  const unitId = useId();
  const [unit, setUnit] = useState<SupplyUnit>(supply?.unit ?? "piece");
  const [values, setValues] = useState({
    name: supply?.name ?? "",
    group: supply?.group ?? "",
    packPrice: supply ? plainNumber(supply.packPrice, 2) : "",
    packSize: supply ? plainNumber(supply.packSize, 2) : "",
    amountLeft: "",
    lowLevel: supply?.lowLevel == null ? "" : plainNumber(supply.lowLevel, 2),
    buyingLink: supply?.buyingLink ?? "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [saving, startSaving] = useTransition();
  const field = (name: keyof typeof values) => ({
    value: values[name],
    onValueChange: (value: string) => setValues((all) => ({ ...all, [name]: value })),
    error: errors[name],
  });
  const short = unit === "piece" ? "pcs" : "m";
  const packPrice = parseMoney(values.packPrice);
  const packSize = parseAmount(values.packSize, unit);

  function submit() {
    const found: Record<string, string> = {};
    const read = (name: string, parsed: Parsed) => {
      if (parsed.ok) return parsed.value;
      found[name] = parsed.message;
      return 0;
    };
    const optional = (name: "amountLeft" | "lowLevel") => (values[name].trim() === "" ? null : read(name, parseAmount(values[name], unit)));
    if (values.name.trim() === "") found.name = "Enter a name, for example Key ring";
    const details = {
      name: values.name, group: values.group, packPrice: read("packPrice", packPrice), packSize: read("packSize", packSize),
      lowLevel: optional("lowLevel"), buyingLink: values.buyingLink,
    };
    const amountLeft = supply ? null : optional("amountLeft");
    setErrors(found);
    if (Object.keys(found).length > 0) return setNotice({ kind: "error", text: "Nothing was saved. Please check the marked fields." });
    startSaving(async () => {
      const result = await callAction<unknown>(() => (supply ? editSupplyAction(supply.id, details) : addSupplyAction({ ...details, unit, amountLeft })));
      if (result.ok) {
        setNotice(supply ? { kind: "success", text: "Saved. Saved quotes keep their old price." } : null);
        onSaved?.();
      } else {
        setErrors(result.fields ?? {});
        setNotice({ kind: "error", text: result.message });
      }
    });
  }

  return (
    <form noValidate className="grid gap-4" onChange={() => setNotice(null)} onSubmit={(event) => { event.preventDefault(); submit(); }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" placeholder="Key ring, 25 mm" {...field("name")} />
        <Field label="Group (optional)" placeholder="Keychains" list={groupList} hint="Type any name. Items in the same group are listed together" {...field("group")} />
        <datalist id={groupList}>{groups.map((name) => <option key={name} value={name} />)}</datalist>
        {!supply && (
          <div className="grid content-start gap-1.5 [&_[data-slot=native-select-wrapper]]:w-full">
            <Label htmlFor={unitId}>Counted in</Label>
            <NativeSelect id={unitId} value={unit} onChange={(event) => setUnit(event.target.value === "meter" ? "meter" : "piece")} className="bg-card py-1 text-base md:text-sm">
              <NativeSelectOption value="piece">Pieces</NativeSelectOption>
              <NativeSelectOption value="meter">Meters (ribbon, tape)</NativeSelectOption>
            </NativeSelect>
            <p className="text-xs text-muted-foreground">Can&apos;t be changed later</p>
          </div>
        )}
        <Field label={unit === "piece" ? "Pieces in a pack" : "Meters in a pack"} inputMode="decimal" suffix={short} {...field("packSize")} />
        <Field label="Price per pack" inputMode="decimal" prefix={currencySymbol} {...field("packPrice")} />
        {!supply && <Field label="Left now" inputMode="decimal" suffix={short} placeholder="One full pack" hint="Leave blank if you have one unopened pack" {...field("amountLeft")} />}
        <Field label="Low level (optional)" inputMode="decimal" suffix={short} hint="Marked low when fewer are left" {...field("lowLevel")} />
        <Field label="Buying link (optional)" inputMode="url" placeholder="https://" {...field("buyingLink")} />
      </div>
      {packPrice.ok && packSize.ok && packSize.value > 0 && (
        <p className="text-sm">That&apos;s <strong className="font-semibold">{costLabel({ packPrice: packPrice.value, packSize: packSize.value, unit }, currencySymbol)}</strong>.</p>
      )}
      {notice && <Notice kind={notice.kind}>{notice.text}</Notice>}
      <div className="flex gap-2">
        <Button type="submit" disabled={saving}>{saving ? "Saving…" : supply ? "Save details" : "Add supply"}</Button>
        {onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>}
      </div>
    </form>
  );
}
