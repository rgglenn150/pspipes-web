import { cn } from "cn";
import { Link } from "@/shop/components/link";
import { Badge } from "@/shop/components/ui/badge";
import { formatCalendarDate, orderNumber } from "@/shop/domain/dates";
import { formatGrams, formatMoney } from "@/shop/domain/units";
import type { Print } from "@/shop/api/types";

type Row = Print & { grams?: number };

/** `inOrder` leaves out the title, because every print of an order has the same one. */
export function PrintList({ prints, inOrder = false }: { prints: Row[]; inOrder?: boolean }) {
  return (
    <ul aria-label="Prints" className={cn("divide-y text-sm", inOrder ? "border-y" : "overflow-hidden rounded-lg border bg-card")}>
      {prints.map((print) => (
        <li key={print.id}>
          <Link href={`/orders/prints/${print.id}`} className={cn("flex items-center justify-between gap-4 py-3 hover:bg-accent/60", !inOrder && "px-4")}>
            <span className={cn("min-w-0", print.cancelledAt && "text-muted-foreground line-through")}>
              {!inOrder && <span className="block truncate text-base font-medium">{print.title}</span>}
              <span className="block">{print.good} good{print.failed > 0 && `, ${print.failed} failed`}{print.grams !== undefined && ` · ${formatGrams(print.grams)}`}</span>
              <span className="block text-muted-foreground">{formatCalendarDate(print.printedOn)}{!inOrder && print.orderId !== null && ` · ${orderNumber(print.orderId)}`}{print.addedBy && " · Added by Claude"}</span>
              {print.wentWrong && <span className="block wrap-anywhere text-muted-foreground">{print.wentWrong}</span>}
            </span>
            <span className="flex shrink-0 flex-wrap items-center justify-end gap-2">
              {print.cancelledAt ? <Badge variant="secondary">Cancelled</Badge> : print.failed > 0 && <Badge variant="outline">Failed</Badge>}
              <span className="font-medium tabular-nums">{formatMoney(print.totalCost, print.currencySymbol)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
