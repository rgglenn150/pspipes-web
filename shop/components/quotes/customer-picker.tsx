"use client";

import { useEffect, useRef, useState } from "react";
import { suggestCustomersAction } from "@/shop/api/saves";
import { Field } from "@/shop/components/field";
import type { CustomerSuggestion } from "@/shop/api/types";

export type CustomerValue = { customerId: number | null; customerName: string; contactLink: string };
type Props = { value: CustomerValue; onChange: (value: CustomerValue) => void; errors: Record<string, string> };

export function CustomerPicker({ value, onChange, errors }: Props) {
  const [suggestions, setSuggestions] = useState<CustomerSuggestion[]>([]);
  const waiting = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(0);
  useEffect(() => () => clearTimeout(waiting.current), []);

  function type(customerName: string) {
    // Changing a picked customer's name means someone else, so the link to the saved one is dropped.
    onChange({ customerId: null, customerName, contactLink: value.customerId === null ? value.contactLink : "" });
    clearTimeout(waiting.current);
    const request = ++latest.current;
    if (customerName.trim() === "") return setSuggestions([]);
    waiting.current = setTimeout(async () => {
      // Suggestions are only a help: if they can't be loaded, the name can still be typed.
      const found = await suggestCustomersAction(customerName).catch(() => []);
      if (request === latest.current) setSuggestions(found);
    }, 150);
  }

  function pick(customer: CustomerSuggestion) {
    clearTimeout(waiting.current);
    latest.current++;
    setSuggestions([]);
    onChange({ customerId: customer.id, customerName: customer.name, contactLink: customer.contactLink ?? "" });
  }

  const saved = value.customerId !== null;
  const hint = saved ? "Saved customer" : value.customerName.trim() ? "New customer" : undefined;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="grid content-start gap-2">
        <Field label="Customer" value={value.customerName} onValueChange={type} error={errors["customer.name"]} hint={hint} />
        {suggestions.length > 0 && (
          <div className="grid gap-1 rounded-md border bg-popover p-1 shadow-sm">
            <p className="px-2 pt-1 text-xs text-muted-foreground">Already saved. Pick to use:</p>
            <ul aria-label="Saved customers" className="grid">
              {suggestions.map((customer) => (
                <li key={customer.id}>
                  <button type="button" onClick={() => pick(customer)} className="w-full rounded-sm px-2 py-1.5 text-left text-sm wrap-anywhere hover:bg-accent focus-visible:bg-accent focus-visible:outline-none">
                    {customer.name}
                    {customer.contactLink && <span className="block truncate text-xs text-muted-foreground">{customer.contactLink}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <Field
        label="Contact link (optional)"
        placeholder="https://m.me/…"
        inputMode="url"
        value={value.contactLink}
        onValueChange={(contactLink) => onChange({ ...value, contactLink })}
        readOnly={saved}
        error={errors["customer.contactLink"]}
      />
    </div>
  );
}
