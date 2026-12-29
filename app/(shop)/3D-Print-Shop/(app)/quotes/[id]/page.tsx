import type { Metadata } from "next";
import { load, numberFrom } from "@/shop/api/backend";
import { Link } from "@/shop/components/link";
import { PageHeader } from "@/shop/components/page-header";
import { QuoteEditor } from "@/shop/components/quotes/quote-form";
import { QuoteView } from "@/shop/components/quotes/quote-view";
import { RatesReminder } from "@/shop/components/quotes/rates-reminder";
import { StatusBadge } from "@/shop/components/quotes/status-badge";
import { Badge } from "@/shop/components/ui/badge";
import { customerMessage } from "@/shop/domain/customer-message";
import { quoteNumber } from "@/shop/domain/dates";

export const metadata: Metadata = { title: "Quote" };

export default async function QuotePage({ params }: PageProps<"/3D-Print-Shop/quotes/[id]">) {
  const { id } = await params;
  const { quote, order, form, shopName, ratesToCheck } = await load("quote", `/quotes/${numberFrom(id)}`);
  const message = customerMessage({
    customer: quote.customer.name, shopName, title: quote.title, quantity: quote.quantity, finalPrice: quote.finalPrice, currencySymbol: quote.currencySymbol,
  });
  return (
    <>
      <Link href="/quotes" className="mb-2 inline-block text-sm text-muted-foreground hover:underline">← Quotes</Link>
      <PageHeader title={quote.title}>
        <span className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">{quoteNumber(quote.id)} <StatusBadge status={quote.status} />{quote.addedBy && <Badge variant="outline">Added by Claude</Badge>}</span>
      </PageHeader>
      <RatesReminder count={ratesToCheck.length} />
      {form ? <QuoteEditor {...form} saved={{ quote, message }} /> : <QuoteView quote={quote} message={message} order={order} />}
    </>
  );
}
