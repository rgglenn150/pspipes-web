import type { Metadata } from "next";
import { load } from "@/shop/api/backend";
import { Link } from "@/shop/components/link";
import { EmptyState } from "@/shop/components/empty-state";
import { FilterLinks } from "@/shop/components/filter-links";
import { PageHeader } from "@/shop/components/page-header";
import { SearchBox } from "@/shop/components/search-box";
import { AddSupply } from "@/shop/components/supplies/add-supply";
import { SupplyList } from "@/shop/components/supplies/supply-list";
import { Button } from "@/shop/components/ui/button";

export const metadata: Metadata = { title: "Supplies" };

const VIEWS = [{ label: "In use", view: undefined }, { label: "Low only", view: "low" }, { label: "Archived", view: "archived" }] as const;

export default async function SuppliesPage({ searchParams }: PageProps<"/3D-Print-Shop/supplies">) {
  const params = await searchParams;
  const search = typeof params.q === "string" ? params.q.slice(0, 120) : "";
  const view = VIEWS.find((v) => v.view === params.view)?.view;
  const archived = view === "archived";
  const { supplies, inUse, groups, currencySymbol } = await load("supplies", "/supplies", { search, archived: archived ? "1" : undefined, low: view === "low" ? "1" : undefined });
  const add = <AddSupply currencySymbol={currencySymbol} groups={groups} />;
  const href = (next?: string) => {
    const query = new URLSearchParams({ ...(search && { q: search }), ...(next && { view: next }) }).toString();
    return query ? `/supplies?${query}` : "/supplies";
  };

  return (
    <>
      <PageHeader title="Supplies">{!archived && inUse > 0 && add}</PageHeader>
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchBox action="/supplies" search={search} label="Search name or group" placeholder="Name or group" keep={{ view }} />
          <FilterLinks label="Show supplies" options={VIEWS.map((v) => ({ label: v.label, href: href(v.view), active: v.view === view }))} />
        </div>
        {supplies.length > 0 ? (
          <SupplyList supplies={supplies} currencySymbol={currencySymbol} />
        ) : search.trim() ? (
          <EmptyState title="No supplies match" action={<Button asChild variant="outline"><Link href="/supplies">Show all supplies</Link></Button>}>Try another name or group.</EmptyState>
        ) : archived ? (
          <EmptyState title="No archived supplies">Supplies you no longer use will be kept here.</EmptyState>
        ) : inUse > 0 ? (
          <EmptyState title="Nothing is low">Supplies with fewer left than their low level appear here.</EmptyState>
        ) : (
          <EmptyState title="Add your first supply" action={add}>
            Supplies are the parts that go into a product, such as key rings, magnets, ribbon or beads. Add them to quotes so their cost is counted.
          </EmptyState>
        )}
        {!archived && inUse > 0 && <p className="text-sm text-muted-foreground">Logging a print deducts the supplies it used. For anything else, open the item and record it.</p>}
      </div>
    </>
  );
}
