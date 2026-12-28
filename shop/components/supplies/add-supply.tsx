"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Section } from "@/shop/components/section";
import { Button } from "@/shop/components/ui/button";
import { SupplyForm } from "./supply-form";

export function AddSupply({ currencySymbol, groups }: { currencySymbol: string; groups: string[] }) {
  const [open, setOpen] = useState(false);
  if (!open) return <Button onClick={() => setOpen(true)}><Plus aria-hidden /> Add a supply</Button>;
  return (
    <Section title="Add a supply" className="w-full text-left">
      <SupplyForm currencySymbol={currencySymbol} groups={groups} onSaved={() => setOpen(false)} onCancel={() => setOpen(false)} />
    </Section>
  );
}
