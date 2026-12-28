import { Plus } from "lucide-react";
import type { Metadata } from "next";
import { load } from "@/shop/api/backend";
import { Link } from "@/shop/components/link";
import { EmptyState } from "@/shop/components/empty-state";
import { FilterLinks } from "@/shop/components/filter-links";
import { PageHeader } from "@/shop/components/page-header";
import { QuoteList } from "@/shop/components/quotes/quote-list";
import { STATUS_LABEL } from "@/shop/components/quotes/status-badge";
import { SearchBox } from "@/shop/components/search-box";
import { Button } from "@/shop/components/ui/button";
import { QUOTE_STATUSES } from "@/shop/domain/quote-status";

export const metadata: Metadata = { title: "Quotes" };

export default async function QuotesPage({ searchParams }: PageProps<"/3D-Print-Shop/quotes">) {
  const params = await searchParams;
  const search = typeof params.q === "string" ? params.q.slice(0, 120) : "";
  const status = QUOTE_STATUSES.find((s) => s === params.status);
  const { quotes, timeZone } = await load("quotes", "/quotes", { search, status });
  const filtered = search.trim() !== "" || status !== undefined;
  const href = (next?: string) => {
    const query = new URLSearchParams({ ...(search && { q: search }), ...(next && { status: next }) }).toString();
    return query ? `/quotes?${query}` : "/quotes";
  };
  const newQuote = <Button asChild><Link href="/quotes/new"><Plus aria-hidden /> New quote</Link></Button>;

  return (
    <>
      <PageHeader title="Quotes">{(quotes.length > 0 || filtered) && newQuote}</PageHeader>
      {quotes.length === 0 && !filtered ? (
        <EmptyState title="Make your first quote" action={newQuote}>Enter the grams and print time from your slicer to see the cost and a suggested price.</EmptyState>
      ) : (
        <div className="grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SearchBox action="/quotes" search={search} label="Search customer or title" placeholder="Customer or title" keep={{ status }} />
            <FilterLinks
              label="Filter by status"
              options={[{ label: "All", href: href(), active: !status }, ...QUOTE_STATUSES.map((s) => ({ label: STATUS_LABEL[s], href: href(s), active: s === status }))]}
            />
          </div>
          {quotes.length > 0 ? (
            <QuoteList quotes={quotes} timeZone={timeZone} />
          ) : (
            <EmptyState title="No quotes match" action={<Button asChild variant="outline"><Link href="/quotes">Show all quotes</Link></Button>}>Try another name, title or status.</EmptyState>
          )}
        </div>
      )}
    </>
  );
}
