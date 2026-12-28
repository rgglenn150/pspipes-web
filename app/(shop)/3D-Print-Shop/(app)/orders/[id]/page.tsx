import { Plus } from "lucide-react";
import type { Metadata } from "next";
import { load, numberFrom } from "@/shop/api/backend";
import { Link } from "@/shop/components/link";
import { StageBadge } from "@/shop/components/orders/order-badges";
import { OrderDetails } from "@/shop/components/orders/order-details";
import { OrderStage } from "@/shop/components/orders/order-stage";
import { Payments } from "@/shop/components/orders/payments";
import { PageHeader } from "@/shop/components/page-header";
import { PrintForm } from "@/shop/components/prints/print-form";
import { PrintList } from "@/shop/components/prints/print-list";
import { Section } from "@/shop/components/section";
import { Badge } from "@/shop/components/ui/badge";
import { Button } from "@/shop/components/ui/button";
import { formatCalendarDate, orderNumber, quoteNumber } from "@/shop/domain/dates";
import { isLate, piecesToPrint } from "@/shop/domain/orders";

export const metadata: Metadata = { title: "Order" };

export default async function OrderPage({ params, searchParams }: PageProps<"/3D-Print-Shop/orders/[id]">) {
  const { id } = await params;
  const { order, today, spools, supplies } = await load("order", `/orders/${numberFrom(id)}`);
  const { quote } = order;
  const cancelled = order.stage === "cancelled";
  const logging = !cancelled && (await searchParams).log === "1";
  return (
    <>
      <Link href="/orders" className="mb-2 inline-block text-sm text-muted-foreground hover:underline">← Orders</Link>
      <PageHeader title={quote.title}>
        <span className="flex items-center gap-2 text-sm text-muted-foreground">{orderNumber(order.id)} {isLate(order, today) && <Badge>Late</Badge>}<StageBadge stage={order.stage} /></span>
      </PageHeader>
      <div className="grid max-w-3xl gap-5">
        <p className="-mt-3 text-sm wrap-anywhere text-muted-foreground">
          For {quote.customer.contactLink ? <a href={quote.customer.contactLink} target="_blank" rel="noreferrer" className="underline underline-offset-2">{quote.customer.name}</a> : quote.customer.name}
          {order.dueDate && ` · Due ${formatCalendarDate(order.dueDate)}`} · <Link href={`/quotes/${quote.id}`} className="underline underline-offset-2">Quote {quoteNumber(quote.id)}</Link>
        </p>
        <OrderStage id={order.id} stage={order.stage} good={order.good} quantity={quote.quantity} />
        {logging && (
          <PrintForm
            key={order.prints.length} order={{ id: order.id, quote, piecesLeft: piecesToPrint(quote.quantity, order.good) }} today={today} back={`/orders/${order.id}`}
            spools={spools} supplies={supplies}
          />
        )}
        <Section title="Prints">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p><span className="text-2xl font-semibold tabular-nums">{order.good} of {quote.quantity}</span> printed</p>
            {!cancelled && !logging && <Button asChild><Link href={`/orders/${order.id}?log=1`} scroll={false}><Plus aria-hidden /> Log a print</Link></Button>}
          </div>
          {order.prints.length > 0 ? <PrintList prints={order.prints} inOrder /> : <p className="text-sm text-muted-foreground">Nothing logged yet. Logging a print deducts its filament and supplies for you.</p>}
        </Section>
        <Payments orderId={order.id} price={quote.finalPrice} balance={order.balance} payments={order.payments} symbol={quote.currencySymbol} today={today} cancelled={cancelled} />
        <OrderDetails id={order.id} dueDate={order.dueDate} notes={order.notes} />
      </div>
    </>
  );
}
