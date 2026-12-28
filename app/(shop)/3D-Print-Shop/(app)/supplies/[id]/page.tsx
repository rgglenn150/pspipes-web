import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import { load, numberFrom } from "@/shop/api/backend";
import { Link } from "@/shop/components/link";
import type { SupplyMovement } from "@/shop/api/types";
import { PageHeader } from "@/shop/components/page-header";
import { HistoryText } from "@/shop/components/prints/history-text";
import { Section } from "@/shop/components/section";
import { ArchiveSupply } from "@/shop/components/supplies/archive-supply";
import { SupplyForm } from "@/shop/components/supplies/supply-form";
import { SupplyMovements } from "@/shop/components/supplies/supply-movements";
import { Badge } from "@/shop/components/ui/badge";
import { Button } from "@/shop/components/ui/button";
import { formatDateTime } from "@/shop/domain/dates";
import { costLabel } from "@/shop/domain/supplies";
import { formatAmount, formatMoney, formatSignedAmount } from "@/shop/domain/units";

export const metadata: Metadata = { title: "Supply" };

const KIND_LABEL: Record<SupplyMovement["kind"], string> = { opening: "First count", purchase: "Bought", used: "Used", correction: "Correction" };

export default async function SupplyPage({ params }: PageProps<"/3D-Print-Shop/supplies/[id]">) {
  const { id } = await params;
  const { supply, groups, currencySymbol, timeZone } = await load("supply", `/supplies/${numberFrom(id)}`);
  const archived = supply.archivedAt !== null;
  const detail = (entry: SupplyMovement) =>
    entry.kind === "purchase" && entry.packs !== null && entry.packSize !== null && entry.packPrice !== null
      ? `${entry.packs} × ${formatAmount(entry.packSize, supply.unit)} at ${formatMoney(entry.packPrice, currencySymbol)}`
      : entry.reason;
  return (
    <>
      <Link href="/supplies" className="mb-2 inline-block text-sm text-muted-foreground hover:underline">← Supplies</Link>
      <PageHeader title={supply.name}>{archived ? <Badge variant="secondary">Archived</Badge> : supply.low && <Badge>Low</Badge>}</PageHeader>
      <div className="grid max-w-3xl gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="wrap-anywhere">
            <span className="text-3xl font-semibold tabular-nums">{formatAmount(supply.amountLeft, supply.unit)}</span> left
            <span className="block text-sm text-muted-foreground">{costLabel(supply, currencySymbol)}{supply.group && ` · ${supply.group}`}</span>
          </p>
          {supply.buyingLink && (
            <Button asChild variant="outline"><a href={supply.buyingLink} target="_blank" rel="noreferrer">Buy again <ExternalLink aria-hidden /></a></Button>
          )}
        </div>
        {!archived && <SupplyMovements id={supply.id} unit={supply.unit} packSize={supply.packSize} packPrice={supply.packPrice} currencySymbol={currencySymbol} />}
        <Section title="History">
          <ol className="grid divide-y text-sm">
            {supply.history.map((entry) => (
              <li key={entry.id} className="flex items-baseline justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
                <span className="min-w-0">
                  <span className="block wrap-anywhere"><HistoryText printId={entry.printId}>{KIND_LABEL[entry.kind]}{detail(entry) && `: ${detail(entry)}`}</HistoryText></span>
                  <span className="text-muted-foreground">{formatDateTime(entry.createdAt, timeZone)}</span>
                </span>
                <span className="shrink-0 font-medium tabular-nums">{formatSignedAmount(entry.change, supply.unit)}</span>
              </li>
            ))}
          </ol>
        </Section>
        <Section title="Details" description="A new price is used in new quotes only. It doesn't change the history.">
          {/* A purchase changes the price, so the form starts again from what is stored. */}
          <SupplyForm key={supply.history.filter((entry) => entry.kind === "purchase").length} currencySymbol={currencySymbol} groups={groups} supply={supply} />
        </Section>
        <ArchiveSupply id={supply.id} archived={archived} />
      </div>
    </>
  );
}
