"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Section } from "@/shop/components/section";
import { Button } from "@/shop/components/ui/button";
import { SpoolForm } from "./spool-form";

export function AddSpool({ currencySymbol }: { currencySymbol: string }) {
  const [open, setOpen] = useState(false);
  if (!open) return <Button onClick={() => setOpen(true)}><Plus aria-hidden /> Add a spool</Button>;
  return (
    <Section title="Add a spool" className="w-full text-left">
      <SpoolForm currencySymbol={currencySymbol} onSaved={() => setOpen(false)} onCancel={() => setOpen(false)} />
    </Section>
  );
}
