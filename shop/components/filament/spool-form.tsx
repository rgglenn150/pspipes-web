"use client";

import { useId, useState, useTransition } from "react";
import { addSpoolAction, editSpoolAction } from "@/shop/api/saves";
import { callAction } from "@/shop/components/call-action";
import { Field } from "@/shop/components/field";
import { Notice } from "@/shop/components/notice";
import { Button } from "@/shop/components/ui/button";
import { Label } from "@/shop/components/ui/label";
import { parseGrams, parseMoney, plainNumber } from "@/shop/domain/units";
import { cn } from "cn";
import type { Spool } from "@/shop/api/types";

type Props = { currencySymbol: string; spool?: Spool; onSaved?: () => void; onCancel?: () => void };

/** Adds a spool, or edits the details of the given one. Grams left are only asked for when adding. */
export function SpoolForm({ currencySymbol, spool, onSaved, onCancel }: Props) {
  const materials = useId();
  const hexId = useId();
  const [values, setValues] = useState({
    material: spool?.material ?? "",
    color: spool?.color ?? "",
    colorHex: spool?.colorHex ?? "",
    brand: spool?.brand ?? "",
    price: spool ? plainNumber(spool.price, 2) : "",
    netWeight: plainNumber(spool?.netWeight ?? 100_000, 2),
    gramsLeft: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [saving, startSaving] = useTransition();
  const field = (name: keyof typeof values) => ({
    value: values[name],
    onValueChange: (value: string) => setValues((all) => ({ ...all, [name]: value })),
    error: errors[name],
  });

  function submit() {
    const found: Record<string, string> = {};
    const price = parseMoney(values.price);
    const netWeight = parseGrams(values.netWeight);
    const gramsLeft = values.gramsLeft.trim() === "" ? null : parseGrams(values.gramsLeft);
    if (!price.ok) found.price = price.message;
    if (!netWeight.ok) found.netWeight = netWeight.message;
    if (gramsLeft && !gramsLeft.ok) found.gramsLeft = gramsLeft.message;
    if (values.material.trim() === "") found.material = "Enter the material, for example PLA Basic";
    if (values.color.trim() === "") found.color = "Enter the color";
    setErrors(found);
    if (Object.keys(found).length > 0 || !price.ok || !netWeight.ok || (gramsLeft && !gramsLeft.ok)) {
      setNotice({ kind: "error", text: "Nothing was saved. Please check the marked fields." });
      return;
    }
    const details = { material: values.material, color: values.color, colorHex: values.colorHex || null, brand: values.brand, price: price.value, netWeight: netWeight.value };
    startSaving(async () => {
      const result = await callAction<unknown>(() =>
        spool ? editSpoolAction(spool.id, details) : addSpoolAction({ ...details, gramsLeft: gramsLeft?.value ?? null }),
      );
      if (result.ok) {
        setNotice(spool ? { kind: "success", text: "Saved. Saved quotes keep their old price." } : null);
        onSaved?.();
      } else {
        setErrors(result.fields ?? {});
        setNotice({ kind: "error", text: result.message });
      }
    });
  }

  return (
    <form noValidate className="grid gap-4" onChange={() => setNotice(null)} onSubmit={(event) => { event.preventDefault(); submit(); }}>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Material" list={materials} placeholder="PLA Basic" {...field("material")} />
        <datalist id={materials}>
          {["PLA Basic", "PLA Matte", "PLA+", "PETG", "TPU", "ABS", "ASA"].map((name) => <option key={name} value={name} />)}
        </datalist>
        <Field label="Color" placeholder="Green" {...field("color")} />
        <div className="grid content-start gap-1.5">
          <Label htmlFor={hexId}>Spool color (optional)</Label>
          <div className="flex h-9 items-center gap-2 rounded-md border bg-transparent px-2.5 text-base shadow-xs md:text-sm">
            <input
              type="color"
              id={hexId}
              value={values.colorHex || "#94a3b8"}
              onChange={(event) => setValues((all) => ({ ...all, colorHex: event.target.value }))}
              className="size-5 cursor-pointer rounded-sm border-0 bg-transparent p-0"
            />
            <span className={cn("min-w-0 flex-1 truncate text-sm", !values.colorHex && "text-muted-foreground")}>{values.colorHex || "Not picked"}</span>
            {values.colorHex && (
              <button type="button" onClick={() => setValues((all) => ({ ...all, colorHex: "" }))} className="text-xs text-muted-foreground underline underline-offset-2">
                Clear
              </button>
            )}
          </div>
        </div>
        <Field label="Brand (optional)" {...field("brand")} />
        <Field label="Price paid" inputMode="decimal" prefix={currencySymbol} {...field("price")} />
        <Field label="Net weight" inputMode="decimal" suffix="g" hint="Filament only, when the spool is new" {...field("netWeight")} />
        {!spool && <Field label="Grams left" inputMode="decimal" suffix="g" placeholder="Full" hint="Leave blank if it's new" {...field("gramsLeft")} />}
      </div>
      {notice && <Notice kind={notice.kind}>{notice.text}</Notice>}
      <div className="flex gap-2">
        <Button type="submit" disabled={saving}>{saving ? "Saving…" : spool ? "Save details" : "Add spool"}</Button>
        {onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>}
      </div>
    </form>
  );
}
