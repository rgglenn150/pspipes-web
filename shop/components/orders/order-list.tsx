import { Link } from "@/shop/components/link";
import { Badge } from "@/shop/components/ui/badge";
import { formatCalendarDate, orderNumber } from "@/shop/domain/dates";
import { isLate } from "@/shop/domain/orders";
import { formatMoney } from "@/shop/domain/units";
import type { OrderSummary } from "@/shop/api/types";
import { balanceText, StageBadge } from "./order-badges";

export function OrderList({ orders, today }: { orders: OrderSummary[]; today: string }) {
  return (
    <ul aria-label="Orders" className="divide-y overflow-hidden rounded-lg border bg-card">
      {orders.map((order) => (
        <li key={order.id}>
          <Link href={`/orders/${order.id}`} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-accent/60">
            <span className="min-w-0">
              <span className="block truncate font-medium">{order.title}</span>
              <span className="block truncate text-sm text-muted-foreground">{order.customerName}</span>
              <span className="block text-xs text-muted-foreground">
                {orderNumber(order.id)} · {order.dueDate ? `Due ${formatCalendarDate(order.dueDate)}` : "No due date"} · {order.good} of {order.quantity} printed
              </span>
            </span>
            <span className="grid shrink-0 justify-items-end gap-1 text-right">
              <span className="font-medium tabular-nums">{formatMoney(order.price, order.currencySymbol)}</span>
              {order.stage !== "cancelled" && <span className="max-w-36 text-balance text-xs text-muted-foreground">{balanceText(order.balance, order.currencySymbol)}</span>}
              <span className="flex flex-wrap justify-end gap-1">{isLate(order, today) && <Badge>Late</Badge>}<StageBadge stage={order.stage} /></span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
