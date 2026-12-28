"use client";

import { Plus, X } from "lucide-react";
import { useId } from "react";
import { Field } from "@/shop/components/field";
import { Button } from "@/shop/components/ui/button";
import { Label } from "@/shop/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/shop/components/ui/native-select";
import { formatGrams } from "@/shop/domain/units";

export type SpoolChoice = { id: number; label: string; price: number; netWeight: number; gramsLeft: number; archived: boolean };
export type FilamentRowValue = { key: number; spoolId: string; grams: string };
type Props = {
  rows: FilamentRowValue[];
  spools: SpoolChoice[];
  /** The last part of the grams field's name in errors. */
  gramsName: "gramsPerPiece" | "grams";
  errorFor: (name: string) => string | undefined;
  onChange: (rows: FilamentRowValue[]) => void;
  onLeave: (name: string) => void;
};

export function FilamentRows({ rows, spools, gramsName, errorFor, onChange, onLeave }: Props) {
  return (
    <div className="grid gap-3">
      {rows.map((row, index) => (
        <FilamentRow
          key={row.key}
          number={rows.length > 1 ? index + 1 : null}
          value={row}
          spools={spools}
          spoolError={errorFor(`filaments.${index}.spoolId`)}
          gramsError={errorFor(`filaments.${index}.${gramsName}`)}
          onChange={(changes) => onChange(rows.map((other) => (other.key === row.key ? { ...other, ...changes } : other)))}
          onLeave={(name) => onLeave(`filaments.${index}.${name === "grams" ? gramsName : name}`)}
          onRemove={rows.length > 1 ? () => onChange(rows.filter((other) => other.key !== row.key)) : undefined}
        />
      ))}
      <Button type="button" variant="ghost" size="sm" className="justify-self-start" onClick={() => onChange([...rows, { key: Math.max(...rows.map((f) => f.key)) + 1, spoolId: "", grams: "" }])}>
        <Plus aria-hidden /> Add another filament
      </Button>
    </div>
  );
}

type FilamentRowProps = {
  number: number | null;
  value: { spoolId: string; grams: string };
  spools: SpoolChoice[];
  spoolError?: string;
  gramsError?: string;
  onChange: (changes: { spoolId?: string; grams?: string }) => void;
  onLeave: (name: "spoolId" | "grams") => void;
  onRemove?: () => void;
};

function FilamentRow({ number, value, spools, spoolError, gramsError, onChange, onLeave, onRemove }: FilamentRowProps) {
  const id = useId();
  const suffix = number ? ` ${number}` : "";
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 sm:grid-cols-[minmax(0,1fr)_7.5rem_auto]">
      <div className="col-span-2 grid gap-1.5 sm:col-span-1 [&_[data-slot=native-select-wrapper]]:w-full">
        <Label htmlFor={id}>Filament{suffix}</Label>
        <NativeSelect
          id={id} value={value.spoolId} onChange={(event) => onChange({ spoolId: event.target.value })} onBlur={() => onLeave("spoolId")}
          aria-invalid={spoolError ? true : undefined} aria-describedby={spoolError && `${id}-error`} className="truncate bg-card py-1 text-base md:text-sm"
        >
          <NativeSelectOption value="" disabled>Pick a spool</NativeSelectOption>
          {spools.map((spool) => (
            <NativeSelectOption key={spool.id} value={spool.id}>{spool.label}, {formatGrams(spool.gramsLeft)} left{spool.archived ? " (archived)" : ""}</NativeSelectOption>
          ))}
        </NativeSelect>
        {spoolError && <p id={`${id}-error`} className="text-sm text-destructive">{spoolError}</p>}
      </div>
      <Field label={`Grams${suffix}`} inputMode="decimal" suffix="g" value={value.grams} onValueChange={(grams) => onChange({ grams })} onBlur={() => onLeave("grams")} error={gramsError} />
      {onRemove ? <Button type="button" variant="ghost" size="icon" className="mt-5" onClick={onRemove} aria-label={`Remove filament${suffix}`}><X aria-hidden /></Button> : <span />}
    </div>
  );
}
