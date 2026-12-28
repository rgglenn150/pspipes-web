import { Plus } from "lucide-react";
import type { Metadata } from "next";
import { load } from "@/shop/api/backend";
import { Link } from "@/shop/components/link";
import { EmptyState } from "@/shop/components/empty-state";
import { FilterLinks } from "@/shop/components/filter-links";
import { PageHeader } from "@/shop/components/page-header";
import { PrintForm } from "@/shop/components/prints/print-form";
import { PrintList } from "@/shop/components/prints/print-list";
import { Button } from "@/shop/components/ui/button";

export const metadata: Metadata = { title: "Print log" };

export default async function PrintLogPage({ searchParams }: PageProps<"/3D-Print-Shop/orders/prints">) {
  const params = await searchParams;
  const failedOnly = params.show === "failed";
  const logging = params.log === "1";
  const { prints, today, spools, supplies } = await load("prints", "/prints", { failed: failedOnly ? "1" : undefined });
  const logAnother = <Button asChild><Link href="/orders/prints?log=1"><Plus aria-hidden /> Log another print</Link></Button>;
  return (
    <>
      <Link href="/orders" className="mb-2 inline-block text-sm text-muted-foreground hover:underline">← Orders</Link>
      <PageHeader title="Print log">{!logging && (prints.length > 0 || failedOnly) && logAnother}</PageHeader>
      <div className="grid gap-4">
        {logging && <PrintForm order={null} spools={spools} supplies={supplies} today={today} back="/orders/prints" />}
        {(prints.length > 0 || failedOnly) && (
          <FilterLinks label="Show prints" options={[{ label: "All", href: "/orders/prints", active: !failedOnly }, { label: "Failed only", href: "/orders/prints?show=failed", active: failedOnly }]} />
        )}
        {prints.length > 0 ? (
          <PrintList prints={prints} />
        ) : failedOnly ? (
          <EmptyState title="No failed prints">Prints with failed pieces are listed here, with what went wrong.</EmptyState>
        ) : !logging && (
          <EmptyState title="No prints logged yet" action={logAnother}>Log prints for an order on its own page. Use this page for tests, gifts and other prints.</EmptyState>
        )}
      </div>
    </>
  );
}
