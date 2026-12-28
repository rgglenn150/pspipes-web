"use client";

import { Plus, X } from "lucide-react";
import { Link } from "@/shop/components/link";
import { useId } from "react";
import { Field } from "@/shop/components/field";
import { Button } from "@/shop/components/ui/button";
import { Label } from "@/shop/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/shop/components/ui/native-select";
import { formatAmount, type SupplyUnit } from "@/shop/domain/units";

export type SupplyChoice = { id: number; name: string; unit: SupplyUnit; packPrice: number; packSize: number; amountLeft: number; archived: boolean };
export type SupplyRow = { key: number; supplyId: string; amount: string };
type Props = { rows: SupplyRow[]; choices: SupplyChoice[]; errorFor: (name: string) => string | undefined; onChange: (rows: SupplyRow[]) => void; onLeave: (name: string) => void;
  /** What the amount means: for one piece in a quote, or for the whole print. */
  amountLabel?: string; amountName?: string;
};

export function SupplyRows({ rows, choices, errorFor, onChange, onLeave, amountLabel = "Per piece", amountName = "amountPerPiece" }: Props) {
  if (choices.length === 0) {
    return <p className="text-sm text-muted-foreground">You have no supplies yet. <Link href="/supplies" className="underline underline-offset-2">Add them on the Supplies page</Link>.</p>;
  }
  const set = (key: number, changes: Partial<SupplyRow>) => onChange(rows.map((row) => (row.key === key ? { ...row, ...changes } : row)));
  const pick = (row: SupplyRow, supplyId: string) => {
    // One of each is the usual case for pieces. Meters always need a length.
    const oneEach = row.amount === "" && choices.find((c) => String(c.id) === supplyId)?.unit === "piece";
    set(row.key, { supplyId, ...(oneEach && { amount: "1" }) });
  };
  return (
    <div className="grid gap-3">
      {rows.map((row, index) => (
        <Row
          key={row.key} row={row} number={index + 1} amountLabel={amountLabel} choices={choices}
          supplyError={errorFor(`supplies.${index}.supplyId`)} amountError={errorFor(`supplies.${index}.${amountName}`)}
          onPick={(supplyId) => pick(row, supplyId)} onAmount={(amount) => set(row.key, { amount })}
          onLeave={(name) => onLeave(`supplies.${index}.${name === "amount" ? amountName : name}`)} onRemove={() => onChange(rows.filter((other) => other.key !== row.key))}
        />
      ))}
      <Button type="button" variant="ghost" size="sm" className="justify-self-start" onClick={() => onChange([...rows, { key: Math.max(-1, ...rows.map((r) => r.key)) + 1, supplyId: "", amount: "" }])}>
        <Plus aria-hidden /> {rows.length === 0 ? "Add a supply" : "Add another supply"}
      </Button>
    </div>
  );
}

type RowProps = {
  row: SupplyRow; number: number; amountLabel: string; choices: SupplyChoice[]; supplyError?: string; amountError?: string;
  onPick: (supplyId: string) => void; onAmount: (amount: string) => void; onLeave: (name: "supplyId" | "amount") => void; onRemove: () => void;
};

function Row({ row, number, amountLabel, choices, supplyError, amountError, onPick, onAmount, onLeave, onRemove }: RowProps) {
  const id = useId();
  const unit = choices.find((c) => String(c.id) === row.supplyId)?.unit ?? "piece";
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 sm:grid-cols-[minmax(0,1fr)_7.5rem_auto]">
      <div className="col-span-2 grid gap-1.5 sm:col-span-1 [&_[data-slot=native-select-wrapper]]:w-full">
        <Label htmlFor={id}>Supply {number}</Label>
        <NativeSelect
          id={id} value={row.supplyId} onChange={(event) => onPick(event.target.value)} onBlur={() => onLeave("supplyId")}
          aria-invalid={supplyError ? true : undefined} aria-describedby={supplyError && `${id}-error`} className="truncate bg-card py-1 text-base md:text-sm"
        >
          <NativeSelectOption value="" disabled>Pick a supply</NativeSelectOption>
          {choices.map((c) => <NativeSelectOption key={c.id} value={c.id}>{c.name}, {formatAmount(c.amountLeft, c.unit)} left{c.archived ? " (archived)" : ""}</NativeSelectOption>)}
        </NativeSelect>
        {supplyError && <p id={`${id}-error`} className="text-sm text-destructive">{supplyError}</p>}
      </div>
      <Field label={`${amountLabel} ${number}`} inputMode="decimal" suffix={unit === "piece" ? "pcs" : "m"} value={row.amount} onValueChange={onAmount} onBlur={() => onLeave("amount")} error={amountError} />
      <Button type="button" variant="ghost" size="icon" className="mt-5" onClick={onRemove} aria-label={`Remove supply ${number}`}><X aria-hidden /></Button>
    </div>
  );
}
