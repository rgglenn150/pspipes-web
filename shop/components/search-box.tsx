import { Search } from "lucide-react";
import Form from "next/form";
import { SHOP } from "@/shop/address";
import { Button } from "@/shop/components/ui/button";
import { Input } from "@/shop/components/ui/input";

/** A search box that keeps the page's other filters. */
export function SearchBox({ action, search, label, placeholder, keep }: { action: string; search: string; label: string; placeholder: string; keep: Record<string, string | undefined> }) {
  return (
    <Form action={`${SHOP}${action}`} role="search" className="flex w-full gap-2 sm:w-80">
      <Input key={search} type="search" name="q" defaultValue={search} aria-label={label} placeholder={placeholder} className="bg-card" />
      {Object.entries(keep).map(([name, value]) => value && <input key={name} type="hidden" name={name} value={value} />)}
      <Button type="submit" variant="outline" size="icon" aria-label="Search"><Search aria-hidden /></Button>
    </Form>
  );
}
