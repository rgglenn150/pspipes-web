import type { Metadata } from "next";
import { load } from "@/shop/api/backend";
import type { OrderView } from "@/shop/api/types";
import { Link } from "@/shop/components/link";
import { EmptyState } from "@/shop/components/empty-state";
import { FilterLinks } from "@/shop/components/filter-links";
import { OrderList } from "@/shop/components/orders/order-list";
import { PageHeader } from "@/shop/components/page-header";
import { SearchBox } from "@/shop/components/search-box";
import { Button } from "@/shop/components/ui/button";
import { formatMoney } from "@/shop/domain/units";

export const metadata: Metadata = { title: "Orders" };

const VIEWS: { view: OrderView; label: string; none: string }[] = [
  { view: "open", label: "Open", none: "Nothing to make or hand over right now." },
  { view: "unpaid", label: "Unpaid", none: "Nobody owes you anything." },
  { view: "delivered", label: "Delivered", none: "Orders you mark as delivered are kept here." },
  { view: "cancelled", label: "Cancelled", none: "Orders you cancel are kept here." },
];

export default async function OrdersPage({ searchParams }: PageProps<"/3D-Print-Shop/orders">) {
  const params = await searchParams;
  const search = typeof params.q === "string" ? params.q.slice(0, 120) : "";
  const current = VIEWS.find((v) => v.view === params.view) ?? VIEWS[0]!;
  const { orders, owed, hasOrders, currencySymbol, today } = await load("orders", "/orders", { view: current.view, search });
  const none = !hasOrders && !search.trim();
  const href = (view: OrderView) => {
    const query = new URLSearchParams({ ...(search && { q: search }), ...(view !== "open" && { view }) }).toString();
    return query ? `/orders?${query}` : "/orders";
  };

  return (
    <>
      <PageHeader title="Orders"><Button asChild variant="outline"><Link href="/orders/prints">Print log</Link></Button></PageHeader>
      {none ? (
        <EmptyState title="No orders yet" action={<Button asChild variant="outline"><Link href="/quotes">Go to quotes</Link></Button>}>
          When a customer says yes, open the quote and press Accepted. That creates the order.
        </EmptyState>
      ) : (
        <div className="grid gap-4">
          <p className="text-sm text-muted-foreground">Still owed to you: <strong className="font-semibold text-foreground tabular-nums">{formatMoney(owed, currencySymbol)}</strong></p>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SearchBox action="/orders" search={search} label="Search customer or title" placeholder="Customer or title" keep={{ view: current.view === "open" ? undefined : current.view }} />
            <FilterLinks label="Show orders" options={VIEWS.map((v) => ({ label: v.label, href: href(v.view), active: v === current }))} />
          </div>
          {orders.length > 0 ? (
            <OrderList orders={orders} today={today} />
          ) : search.trim() ? (
            <EmptyState title="No orders match" action={<Button asChild variant="outline"><Link href="/orders">Show open orders</Link></Button>}>Try another name, title or list.</EmptyState>
          ) : (
            <EmptyState title={`No ${current.label.toLowerCase()} orders`}>{current.none}</EmptyState>
          )}
        </div>
      )}
    </>
  );
}
