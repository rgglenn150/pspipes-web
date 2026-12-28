import { Link } from "@/shop/components/link";
import { formatDate, quoteNumber } from "@/shop/domain/dates";
import { formatMoney } from "@/shop/domain/units";
import type { QuoteSummary } from "@/shop/api/types";
import { StatusBadge } from "./status-badge";

export function QuoteList({ quotes, timeZone }: { quotes: QuoteSummary[]; timeZone: string }) {
  return (
    <ul aria-label="Quotes" className="divide-y overflow-hidden rounded-lg border bg-card">
      {quotes.map((quote) => (
        <li key={quote.id}>
          <Link href={`/quotes/${quote.id}`} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-accent/60">
            <span className="min-w-0">
              <span className="block truncate font-medium">{quote.title}</span>
              <span className="block truncate text-sm text-muted-foreground">{quote.customerName}</span>
              <span className="block text-xs text-muted-foreground">{quoteNumber(quote.id)} · {formatDate(quote.createdAt, timeZone)}</span>
            </span>
            <span className="grid shrink-0 justify-items-end gap-1">
              <span className="font-medium tabular-nums">{formatMoney(quote.finalPrice, quote.currencySymbol)}</span>
              <StatusBadge status={quote.status} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
