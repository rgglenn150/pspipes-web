import type { Metadata } from "next";
import { load } from "@/shop/api/backend";
import { EmptyState } from "@/shop/components/empty-state";
import { FilterLinks } from "@/shop/components/filter-links";
import { HistoryList } from "@/shop/components/history/history-list";
import { Link } from "@/shop/components/link";
import { PageHeader } from "@/shop/components/page-header";
import { Button } from "@/shop/components/ui/button";
import { HISTORY_AREAS } from "@/shop/domain/history";

export const metadata: Metadata = { title: "History" };

const LABEL = { quotes: "Quotes", orders: "Orders", prints: "Prints", payments: "Payments", filament: "Filament", supplies: "Supplies", settings: "Settings" } as const;

export default async function HistoryPage({ searchParams }: PageProps<"/3D-Print-Shop/history">) {
  const params = await searchParams;
  const area = HISTORY_AREAS.find((one) => one === params.area);
  const before = typeof params.before === "string" ? params.before : undefined;
  const { entries, older, timeZone } = await load("history", "/history", { area, before });
  const address = (search: Record<string, string>) => {
    const query = new URLSearchParams({ ...(area && { area }), ...search }).toString();
    return query ? `/history?${query}` : "/history";
  };
  // The start of the history alone is nothing to look at.
  const nothing = entries.every((entry) => entry.action === "history.began");
  return (
    <>
      <PageHeader title="History" />
      <div className="grid gap-4">
        <FilterLinks
          label="Show history of"
          options={[{ label: "All", href: "/history", active: !area }, ...HISTORY_AREAS.map((one) => ({ label: LABEL[one], href: `/history?area=${one}`, active: one === area }))]}
        />
        {!nothing || before ? (
          <HistoryList entries={entries} timeZone={timeZone} />
        ) : area ? (
          <EmptyState title="Nothing here yet">Nothing has happened in {LABEL[area].toLowerCase()} so far.</EmptyState>
        ) : (
          <EmptyState title="Nothing has happened yet">Every quote, order, print, payment and stock change will be listed here.</EmptyState>
        )}
        {(before || older) && (
          <nav aria-label="Pages" className="flex gap-2">
            {before && <Button asChild variant="outline"><Link href={address({})}>Back to newest</Link></Button>}
            {older && <Button asChild variant="outline"><Link href={address({ before: String(older) })}>Older</Link></Button>}
          </nav>
        )}
      </div>
    </>
  );
}
