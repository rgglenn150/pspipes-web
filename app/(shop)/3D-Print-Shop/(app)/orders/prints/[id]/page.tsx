import type { Metadata } from "next";
import { load, numberFrom } from "@/shop/api/backend";
import { Link } from "@/shop/components/link";
import { Notice } from "@/shop/components/notice";
import { PageHeader } from "@/shop/components/page-header";
import { CancelPrint } from "@/shop/components/prints/cancel-print";
import { Section } from "@/shop/components/section";
import { Badge } from "@/shop/components/ui/badge";
import { formatCalendarDate, orderNumber } from "@/shop/domain/dates";
import { formatAmount, formatDuration, formatGrams, formatMoney } from "@/shop/domain/units";

export const metadata: Metadata = { title: "Print" };

export default async function PrintPage({ params }: PageProps<"/3D-Print-Shop/orders/prints/[id]">) {
  const { id } = await params;
  const { print } = await load("print", `/prints/${numberFrom(id)}`);
  const money = (amount: number) => formatMoney(amount, print.currencySymbol);
  const lines: { label: string; note?: React.ReactNode; amount: number }[] = [
    ...print.filaments.map((f) => ({ label: `Filament, ${formatGrams(f.grams)}`, note: <Link href={`/filament/${f.spoolId}`} className="underline underline-offset-2">{f.spoolLabel}</Link>, amount: f.cost })),
    { label: "Electricity", amount: print.electricityCost },
    { label: "Printer wear", amount: print.wearCost },
    ...print.supplies.map((s) => ({ label: `Supply, ${formatAmount(s.amount, s.unit)}`, note: <Link href={`/supplies/${s.supplyId}`} className="underline underline-offset-2">{s.name}</Link>, amount: s.cost })),
  ];
  return (
    <>
      <Link href="/orders/prints" className="mb-2 inline-block text-sm text-muted-foreground hover:underline">← Print log</Link>
      <PageHeader title={print.title}>{print.cancelledAt && <Badge variant="secondary">Cancelled</Badge>}</PageHeader>
      <div className="grid max-w-2xl gap-5">
        {print.cancelledAt && <Notice kind="warning">Cancelled: {print.cancelReason}. Its filament and supplies were put back.</Notice>}
        <Section title="Print">
          <dl className="grid gap-3 text-sm [&>div]:grid [&>div]:gap-0.5 sm:[&>div]:grid-cols-[9rem_1fr] [&_dt]:text-muted-foreground">
            {print.orderId !== null && <div><dt>Order</dt><dd><Link href={`/orders/${print.orderId}`} className="underline underline-offset-2">{orderNumber(print.orderId)}</Link></dd></div>}
            <div><dt>Printed on</dt><dd>{formatCalendarDate(print.printedOn)}</dd></div>
            <div><dt>Pieces</dt><dd>{print.good} good, {print.failed} failed</dd></div>
            <div><dt>Print time</dt><dd>{formatDuration(print.printMinutes)}</dd></div>
            {print.addedBy && <div><dt>Logged</dt><dd>Added by Claude</dd></div>}
            {print.wentWrong && <div><dt>What went wrong</dt><dd className="wrap-anywhere">{print.wentWrong}</dd></div>}
          </dl>
        </Section>
        <Section title="What it cost" description="With the prices on the day it was logged.">
          <dl aria-label="Print cost" className="grid gap-2 text-sm">
            {lines.map((line, index) => (
              <div key={index} className="flex items-baseline justify-between gap-4">
                <dt className="min-w-0">{line.label}{line.note && <span className="block wrap-anywhere text-xs text-muted-foreground">{line.note}</span>}</dt>
                <dd className="shrink-0 tabular-nums">{money(line.amount)}</dd>
              </div>
            ))}
            <div className="flex items-baseline justify-between gap-4 border-t pt-2 font-medium"><dt>Total</dt><dd className="tabular-nums">{money(print.totalCost)}</dd></div>
          </dl>
        </Section>
        <CancelPrint id={print.id} cancelled={print.cancelledAt !== null} />
      </div>
    </>
  );
}
