import type { Metadata } from "next";
import { load } from "@/shop/api/backend";
import { EmptyState } from "@/shop/components/empty-state";
import { AddSpool } from "@/shop/components/filament/add-spool";
import { TypeLegend } from "@/shop/components/filament/filament-visuals";
import { SpoolList } from "@/shop/components/filament/spool-list";
import { FilterLinks } from "@/shop/components/filter-links";
import { PageHeader } from "@/shop/components/page-header";

export const metadata: Metadata = { title: "Filament" };

export default async function FilamentPage({ searchParams }: PageProps<"/3D-Print-Shop/filament">) {
  const archived = (await searchParams).view === "archived";
  const { spools, currencySymbol } = await load("filament", "/filament", { archived: archived ? "1" : undefined });
  return (
    <>
      <PageHeader title="Filament">
        {!archived && spools.length > 0 && <AddSpool currencySymbol={currencySymbol} />}
      </PageHeader>
      <div className="grid gap-4">
        <FilterLinks
          label="Show spools"
          options={[{ label: "In use", href: "/filament", active: !archived }, { label: "Archived", href: "/filament?view=archived", active: archived }]}
        />
        {spools.length > 0 ? (
          <SpoolList spools={spools} currencySymbol={currencySymbol} />
        ) : archived ? (
          <EmptyState title="No archived spools">Finished spools you archive will be kept here.</EmptyState>
        ) : (
          <EmptyState title="Add your first spool" action={<AddSpool currencySymbol={currencySymbol} />}>
            Quotes need a spool to know what the filament costs and how much is left.
          </EmptyState>
        )}
        {!archived && spools.length > 0 && (
          <p className="text-sm text-muted-foreground">Logging a print deducts the filament it used. If a spool weighs less than shown here, open it and correct its weight.</p>
        )}
        {spools.length > 0 && <TypeLegend />}
      </div>
    </>
  );
}
